import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SeoService } from '../seo/seo.service';
import { paginate, paginationMeta, sanitizeRichText, slugify } from '../common/utils';
import { CreatePageDto, PageQueryDto, UpdatePageDto } from './dto/pages.dto';

const pageInclude = {
  sections: { orderBy: { order: 'asc' as const } },
  seo: { include: { ogImage: true } },
} satisfies Prisma.PageInclude;

@Injectable()
export class PagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly seo: SeoService,
  ) {}

  async list(query: PageQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.PageWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.page.findMany({
        where,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
        include: { _count: { select: { sections: true } }, seo: { select: { title: true } } },
      }),
      this.prisma.page.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async getAdmin(id: string) {
    const page = await this.prisma.page.findFirst({ where: { id, deletedAt: null }, include: pageInclude });
    if (!page) throw new NotFoundException('Page not found.');
    return page;
  }

  async getPublic(slug: string) {
    const cacheKey = `page:public:${slug}`;
    const cached = await this.redis.getJson<unknown>(cacheKey);
    if (cached) return cached;
    const page = await this.prisma.page.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: {
        sections: { where: { isVisible: true }, orderBy: { order: 'asc' } },
        seo: { include: { ogImage: true } },
      },
    });
    if (!page) throw new NotFoundException('Page not found.');
    await this.redis.setJson(cacheKey, page, 60);
    return page;
  }

  async create(dto: CreatePageDto) {
    const slug = slugify(dto.slug || dto.title);
    if (!slug) throw new BadRequestException('A valid page slug is required.');
    const existing = await this.prisma.page.findUnique({ where: { slug } });
    if (existing) throw new ConflictException('A page with that slug already exists.');

    const status = dto.status ?? 'DRAFT';
    const page = await this.prisma.page.create({
      data: {
        slug,
        title: dto.title.trim(),
        eyebrow: dto.eyebrow?.trim(),
        heroTitle: dto.heroTitle?.trim(),
        heroSubtitle: dto.heroSubtitle?.trim(),
        body: sanitizeRichText(dto.body),
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        sections: dto.sections?.length
          ? {
              create: dto.sections.map((section, index) => ({
                key: section.key,
                type: section.type ?? 'text',
                heading: section.heading?.trim(),
                body: sanitizeRichText(section.body),
                items: section.items === undefined ? undefined : (section.items as Prisma.InputJsonValue),
                order: section.order ?? index,
                isVisible: section.isVisible ?? true,
              })),
            }
          : undefined,
      },
      include: pageInclude,
    });
    if (dto.seo) await this.seo.upsertForPage(page.id, dto.seo);
    await this.invalidate(slug);
    return this.getAdmin(page.id);
  }

  async update(id: string, dto: UpdatePageDto) {
    const existing = await this.prisma.page.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Page not found.');

    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = slugify(dto.slug);
      if (!slug) throw new BadRequestException('A valid page slug is required.');
      if (slug !== existing.slug) {
        const duplicate = await this.prisma.page.findUnique({ where: { slug } });
        if (duplicate) throw new ConflictException('A page with that slug already exists.');
      }
    }

    const status = dto.status ?? existing.status;
    const publishNow = status === 'PUBLISHED' && !existing.publishedAt;

    await this.prisma.$transaction(async (tx) => {
      await tx.page.update({
        where: { id },
        data: {
          slug,
          title: dto.title?.trim(),
          eyebrow: dto.eyebrow === undefined ? undefined : dto.eyebrow.trim(),
          heroTitle: dto.heroTitle === undefined ? undefined : dto.heroTitle.trim(),
          heroSubtitle: dto.heroSubtitle === undefined ? undefined : dto.heroSubtitle.trim(),
          body: dto.body === undefined ? undefined : sanitizeRichText(dto.body),
          status,
          publishedAt: publishNow ? new Date() : status === 'DRAFT' ? null : existing.publishedAt,
        },
      });

      if (dto.sections) {
        await tx.pageSection.deleteMany({ where: { pageId: id } });
        if (dto.sections.length) {
          await tx.pageSection.createMany({
            data: dto.sections.map((section, index) => ({
              pageId: id,
              key: section.key,
              type: section.type ?? 'text',
              heading: section.heading?.trim(),
              body: sanitizeRichText(section.body),
              items: section.items === undefined ? undefined : (section.items as Prisma.InputJsonValue),
              order: section.order ?? index,
              isVisible: section.isVisible ?? true,
            })),
          });
        }
      }
    });

    if (dto.seo) await this.seo.upsertForPage(id, dto.seo);
    await this.invalidate(existing.slug);
    await this.invalidate(slug);
    return this.getAdmin(id);
  }

  async setStatus(id: string, status: 'PUBLISHED' | 'DRAFT') {
    const existing = await this.prisma.page.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Page not found.');
    await this.prisma.page.update({
      where: { id },
      data: {
        status,
        publishedAt: status === 'PUBLISHED' ? existing.publishedAt ?? new Date() : null,
      },
    });
    await this.invalidate(existing.slug);
    return this.getAdmin(id);
  }

  async remove(id: string) {
    const existing = await this.prisma.page.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Page not found.');
    await this.prisma.page.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    await this.invalidate(existing.slug);
    return { message: 'Page archived.' };
  }

  private async invalidate(slug: string): Promise<void> {
    await this.redis.del(`page:public:${slug}`);
  }
}
