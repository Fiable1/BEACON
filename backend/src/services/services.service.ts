import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SeoService } from '../seo/seo.service';
import { paginate, paginationMeta, sanitizeRichText, slugify } from '../common/utils';
import { CreateServiceDto, ReorderDto, ServiceQueryDto, UpdateServiceDto } from './dto/services.dto';

const adminInclude = {
  seo: { include: { ogImage: true } },
  _count: { select: { projects: true, enquiries: true } },
} satisfies Prisma.ServiceInclude;

const publicInclude = {
  seo: { include: { ogImage: true } },
  projects: {
    where: { project: { status: 'PUBLISHED' as const, deletedAt: null } },
    include: {
      project: {
        include: {
          category: true,
          coverImage: true,
        },
      },
    },
  },
} satisfies Prisma.ServiceInclude;

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly seo: SeoService,
  ) {}

  async listAdmin(query: ServiceQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.ServiceWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.featured !== undefined) where.featured = query.featured;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
        { summary: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.service.findMany({ where, skip, take, orderBy: [{ order: 'asc' }, { name: 'asc' }], include: adminInclude }),
      this.prisma.service.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async getAdmin(id: string) {
    const service = await this.prisma.service.findFirst({ where: { id, deletedAt: null }, include: adminInclude });
    if (!service) throw new NotFoundException('Service not found.');
    return service;
  }

  async listPublic() {
    const cached = await this.redis.getJson<unknown[]>('services:public');
    if (cached) return cached;
    const services = await this.prisma.service.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      include: publicInclude,
    });
    await this.redis.setJson('services:public', services, 60);
    return services;
  }

  async getPublic(slug: string) {
    const key = `service:public:${slug}`;
    const cached = await this.redis.getJson<unknown>(key);
    if (cached) return cached;
    const service = await this.prisma.service.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: publicInclude,
    });
    if (!service) throw new NotFoundException('Service not found.');
    await this.redis.setJson(key, service, 60);
    return service;
  }

  async create(dto: CreateServiceDto) {
    const slug = slugify(dto.slug || dto.name);
    if (!slug) throw new BadRequestException('A valid service slug is required.');
    const existing = await this.prisma.service.findUnique({ where: { slug } });
    if (existing) throw new ConflictException('A service with that slug already exists.');
    const status = dto.status ?? 'DRAFT';

    const service = await this.prisma.service.create({
      data: {
        slug,
        name: dto.name.trim(),
        tagline: dto.tagline.trim(),
        summary: dto.summary.trim(),
        description: sanitizeRichText(dto.description) ?? '',
        icon: dto.icon?.trim() || 'code',
        benefits: this.cleanList(dto.benefits),
        capabilities: this.cleanList(dto.capabilities),
        deliverables: this.cleanList(dto.deliverables),
        featured: dto.featured ?? false,
        order: dto.order ?? 0,
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
      },
      include: adminInclude,
    });
    if (dto.seo) await this.seo.upsertForService(service.id, dto.seo);
    await this.invalidate(slug);
    return this.getAdmin(service.id);
  }

  async update(id: string, dto: UpdateServiceDto) {
    const existing = await this.prisma.service.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Service not found.');
    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = slugify(dto.slug);
      if (!slug) throw new BadRequestException('A valid service slug is required.');
      if (slug !== existing.slug) {
        const duplicate = await this.prisma.service.findUnique({ where: { slug } });
        if (duplicate) throw new ConflictException('A service with that slug already exists.');
      }
    }

    const status = dto.status ?? existing.status;
    await this.prisma.service.update({
      where: { id },
      data: {
        slug,
        name: dto.name?.trim(),
        tagline: dto.tagline?.trim(),
        summary: dto.summary?.trim(),
        description: dto.description === undefined ? undefined : sanitizeRichText(dto.description) ?? '',
        icon: dto.icon?.trim(),
        benefits: dto.benefits ? this.cleanList(dto.benefits) : undefined,
        capabilities: dto.capabilities ? this.cleanList(dto.capabilities) : undefined,
        deliverables: dto.deliverables ? this.cleanList(dto.deliverables) : undefined,
        featured: dto.featured,
        order: dto.order,
        status,
        publishedAt:
          status === 'PUBLISHED' ? existing.publishedAt ?? new Date() : status === 'DRAFT' ? null : existing.publishedAt,
      },
    });
    if (dto.seo) await this.seo.upsertForService(id, dto.seo);
    await this.invalidate(existing.slug);
    await this.invalidate(slug);
    return this.getAdmin(id);
  }

  async setStatus(id: string, status: 'PUBLISHED' | 'DRAFT') {
    const existing = await this.prisma.service.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Service not found.');
    await this.prisma.service.update({
      where: { id },
      data: { status, publishedAt: status === 'PUBLISHED' ? existing.publishedAt ?? new Date() : null },
    });
    await this.invalidate(existing.slug);
    return this.getAdmin(id);
  }

  async reorder(dto: ReorderDto) {
    await this.prisma.$transaction(
      dto.ids.map((id, index) => this.prisma.service.update({ where: { id }, data: { order: index } })),
    );
    await this.redis.del('services:public');
    return { message: 'Service order updated.' };
  }

  async remove(id: string) {
    const existing = await this.prisma.service.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Service not found.');
    await this.prisma.service.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    await this.invalidate(existing.slug);
    return { message: 'Service archived.' };
  }

  private cleanList(values?: string[]): string[] {
    return [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
  }

  private async invalidate(slug: string): Promise<void> {
    await this.redis.del('services:public', `service:public:${slug}`);
  }
}
