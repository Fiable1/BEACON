import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RedirectType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { paginate, paginationMeta } from '../common/utils';
import { CreateRedirectDto, SeoInputDto, SeoQueryDto, UpdateRedirectDto } from './dto/seo.dto';

type SeoData = {
  title?: string | null;
  description?: string | null;
  canonicalUrl?: string | null;
  focusKeyword?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageId?: string | null;
  twitterCard?: string;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
};

@Injectable()
export class SeoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async upsertForPage(pageId: string, dto: SeoInputDto) {
    const data = await this.prepare(dto);
    return this.prisma.seoMetadata.upsert({
      where: { pageId },
      create: { pageId, ...data },
      update: data,
    });
  }

  async upsertForService(serviceId: string, dto: SeoInputDto) {
    const data = await this.prepare(dto);
    return this.prisma.seoMetadata.upsert({
      where: { serviceId },
      create: { serviceId, ...data },
      update: data,
    });
  }

  async upsertForProject(projectId: string, dto: SeoInputDto) {
    const data = await this.prepare(dto);
    return this.prisma.seoMetadata.upsert({
      where: { projectId },
      create: { projectId, ...data },
      update: data,
    });
  }

  async upsertForCareer(careerId: string, dto: SeoInputDto) {
    const data = await this.prepare(dto);
    return this.prisma.seoMetadata.upsert({
      where: { careerId },
      create: { careerId, ...data },
      update: data,
    });
  }

  async listRedirects(query: SeoQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.RedirectWhereInput = query.search
      ? {
          OR: [
            { fromPath: { contains: query.search, mode: 'insensitive' } },
            { toPath: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.redirect.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.redirect.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async createRedirect(dto: CreateRedirectDto) {
    const fromPath = this.normalizePath(dto.fromPath);
    const toPath = this.normalizeDestination(dto.toPath);
    if (fromPath === toPath) throw new BadRequestException('A redirect cannot point to itself.');
    const existing = await this.prisma.redirect.findUnique({ where: { fromPath } });
    if (existing) throw new ConflictException('A redirect already exists for that path.');

    const redirect = await this.prisma.redirect.create({
      data: {
        fromPath,
        toPath,
        type: dto.type ?? RedirectType.PERMANENT,
        isActive: dto.isActive ?? true,
        note: dto.note?.trim(),
      },
    });
    await this.redis.del('redirects:public');
    return redirect;
  }

  async updateRedirect(id: string, dto: UpdateRedirectDto) {
    const existing = await this.prisma.redirect.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Redirect not found.');
    const fromPath = dto.fromPath ? this.normalizePath(dto.fromPath) : existing.fromPath;
    const toPath = dto.toPath ? this.normalizeDestination(dto.toPath) : existing.toPath;
    if (fromPath === toPath) throw new BadRequestException('A redirect cannot point to itself.');
    if (fromPath !== existing.fromPath) {
      const duplicate = await this.prisma.redirect.findUnique({ where: { fromPath } });
      if (duplicate) throw new ConflictException('A redirect already exists for that path.');
    }
    const updated = await this.prisma.redirect.update({
      where: { id },
      data: {
        fromPath,
        toPath,
        type: dto.type,
        isActive: dto.isActive,
        note: dto.note === undefined ? undefined : dto.note.trim(),
      },
    });
    await this.redis.del('redirects:public');
    return updated;
  }

  async deleteRedirect(id: string) {
    await this.prisma.redirect.delete({ where: { id } }).catch(() => {
      throw new NotFoundException('Redirect not found.');
    });
    await this.redis.del('redirects:public');
    return { message: 'Redirect deleted.' };
  }

  async publicRedirects() {
    const cached = await this.redis.getJson<{ fromPath: string; toPath: string; type: RedirectType }[]>('redirects:public');
    if (cached) return cached;
    const redirects = await this.prisma.redirect.findMany({
      where: { isActive: true },
      select: { fromPath: true, toPath: true, type: true },
    });
    await this.redis.setJson('redirects:public', redirects, 60);
    return redirects;
  }

  async sitemapEntries() {
    const cached = await this.redis.getJson<{ path: string; updatedAt: string; priority: number }[]>('sitemap:entries');
    if (cached) return cached;

    const [pages, services, projects, careers] = await this.prisma.$transaction([
      this.prisma.page.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: { slug: true, updatedAt: true, seo: { select: { robotsIndex: true } } },
      }),
      this.prisma.service.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: { slug: true, updatedAt: true, seo: { select: { robotsIndex: true } } },
      }),
      this.prisma.project.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: { slug: true, updatedAt: true, seo: { select: { robotsIndex: true } } },
      }),
      this.prisma.career.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: { slug: true, updatedAt: true, seo: { select: { robotsIndex: true } } },
      }),
    ]);

    const entries = [
      { path: '/', updatedAt: new Date().toISOString(), priority: 1 },
      { path: '/about', updatedAt: new Date().toISOString(), priority: 0.8 },
      { path: '/services', updatedAt: new Date().toISOString(), priority: 0.9 },
      { path: '/projects', updatedAt: new Date().toISOString(), priority: 0.8 },
      { path: '/careers', updatedAt: new Date().toISOString(), priority: 0.7 },
      { path: '/contact', updatedAt: new Date().toISOString(), priority: 0.7 },
      ...pages
        .filter((page) => page.seo?.robotsIndex !== false)
        .map((page) => ({ path: `/${page.slug}`, updatedAt: page.updatedAt.toISOString(), priority: 0.6 })),
      ...services
        .filter((service) => service.seo?.robotsIndex !== false)
        .map((service) => ({ path: `/services/${service.slug}`, updatedAt: service.updatedAt.toISOString(), priority: 0.8 })),
      ...projects
        .filter((project) => project.seo?.robotsIndex !== false)
        .map((project) => ({ path: `/projects/${project.slug}`, updatedAt: project.updatedAt.toISOString(), priority: 0.7 })),
      ...careers
        .filter((career) => career.seo?.robotsIndex !== false)
        .map((career) => ({ path: `/careers/${career.slug}`, updatedAt: career.updatedAt.toISOString(), priority: 0.6 })),
    ];

    const unique = new Map(entries.map((entry) => [entry.path, entry]));
    const result = [...unique.values()];
    await this.redis.setJson('sitemap:entries', result, 300);
    return result;
  }

  private async prepare(dto: SeoInputDto): Promise<SeoData> {
    if (dto.ogImageId) {
      const image = await this.prisma.mediaAsset.findFirst({ where: { id: dto.ogImageId, deletedAt: null } });
      if (!image) throw new BadRequestException('The selected Open Graph image does not exist.');
    }
    return {
      title: dto.title === undefined ? undefined : dto.title.trim() || null,
      description: dto.description === undefined ? undefined : dto.description.trim() || null,
      canonicalUrl: dto.canonicalUrl === undefined ? undefined : dto.canonicalUrl.trim() || null,
      focusKeyword: dto.focusKeyword === undefined ? undefined : dto.focusKeyword.trim() || null,
      ogTitle: dto.ogTitle === undefined ? undefined : dto.ogTitle.trim() || null,
      ogDescription: dto.ogDescription === undefined ? undefined : dto.ogDescription.trim() || null,
      ogImageId: dto.ogImageId === undefined ? undefined : dto.ogImageId,
      twitterCard: dto.twitterCard,
      robotsIndex: dto.robotsIndex,
      robotsFollow: dto.robotsFollow,
    };
  }

  private normalizePath(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) throw new BadRequestException('A source path is required.');
    if (/^https?:\/\//i.test(trimmed)) throw new BadRequestException('Source paths must be relative, for example /old-page.');
    if (/[?#]/.test(trimmed)) throw new BadRequestException('Source paths cannot include a query string or fragment.');
    const path = `/${trimmed.replace(/^\/+/, '')}`;
    if (path.includes('..')) throw new BadRequestException('Invalid source path.');
    return path.length > 1 ? path.replace(/\/+$/, '') : path;
  }

  private normalizeDestination(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) throw new BadRequestException('A destination is required.');
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        new URL(trimmed);
      } catch {
        throw new BadRequestException('The destination URL is invalid.');
      }
      return trimmed;
    }
    const path = `/${trimmed.replace(/^\/+/, '')}`;
    if (path.includes('..')) throw new BadRequestException('Invalid destination path.');
    return path.length > 1 ? path.replace(/\/+$/, '') : path;
  }
}
