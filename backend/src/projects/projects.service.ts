import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SeoService } from '../seo/seo.service';
import { paginate, paginationMeta, sanitizeRichText, slugify } from '../common/utils';
import {
  CreateCategoryDto,
  CreateProjectDto,
  ProjectQueryDto,
  PublicProjectQueryDto,
  UpdateCategoryDto,
  UpdateProjectDto,
} from './dto/projects.dto';

const cardInclude = {
  category: true,
  coverImage: true,
  services: { include: { service: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.ProjectInclude;

const detailInclude = {
  ...cardInclude,
  gallery: { include: { media: true }, orderBy: { order: 'asc' as const } },
  seo: { include: { ogImage: true } },
} satisfies Prisma.ProjectInclude;

const adminInclude = {
  ...detailInclude,
  services: { include: { service: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.ProjectInclude;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly seo: SeoService,
  ) {}

  async listAdmin(query: ProjectQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.ProjectWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.featured !== undefined) where.featured = query.featured;
    if (query.category) where.category = { slug: query.category };
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { client: { contains: query.search, mode: 'insensitive' } },
        { summary: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        skip,
        take,
        orderBy: [{ order: 'asc' }, { updatedAt: 'desc' }],
        include: { category: true, coverImage: true, _count: { select: { gallery: true } }, seo: { select: { title: true } } },
      }),
      this.prisma.project.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async getAdmin(id: string) {
    const project = await this.prisma.project.findFirst({ where: { id, deletedAt: null }, include: adminInclude });
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  async listPublic(query: PublicProjectQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.ProjectWhereInput = { status: 'PUBLISHED', deletedAt: null };
    if (query.category) where.category = { slug: query.category };
    if (query.featured !== undefined) where.featured = query.featured;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { client: { contains: query.search, mode: 'insensitive' } },
        { summary: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        skip,
        take,
        orderBy: [{ featured: 'desc' }, { order: 'asc' }, { publishedAt: 'desc' }],
        include: cardInclude,
      }),
      this.prisma.project.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async getPublic(slug: string) {
    const key = `project:public:${slug}`;
    const cached = await this.redis.getJson<Record<string, unknown>>(key);
    if (cached) return cached;
    const project = await this.prisma.project.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: detailInclude,
    });
    if (!project) throw new NotFoundException('Project not found.');
    const related = await this.prisma.project.findMany({
      where: {
        status: 'PUBLISHED',
        deletedAt: null,
        categoryId: project.categoryId,
        NOT: { id: project.id },
      },
      take: 3,
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
      include: cardInclude,
    });
    const result = { ...project, related };
    await this.redis.setJson(key, result, 60);
    return result;
  }

  async create(dto: CreateProjectDto) {
    const slug = slugify(dto.slug || dto.title);
    if (!slug) throw new BadRequestException('A valid project slug is required.');
    const duplicate = await this.prisma.project.findUnique({ where: { slug } });
    if (duplicate) throw new ConflictException('A project with that slug already exists.');
    await this.validateRelations(dto.categoryId, dto.coverImageId ?? null, dto.gallery?.map((item) => item.mediaId), dto.serviceIds);
    const status = dto.status ?? 'DRAFT';

    const project = await this.prisma.project.create({
      data: {
        slug,
        title: dto.title.trim(),
        client: dto.client?.trim(),
        summary: dto.summary.trim(),
        description: sanitizeRichText(dto.description) ?? '',
        challenge: sanitizeRichText(dto.challenge),
        solution: sanitizeRichText(dto.solution),
        outcomes: this.cleanList(dto.outcomes),
        technologies: this.cleanList(dto.technologies),
        year: dto.year,
        featured: dto.featured ?? false,
        order: dto.order ?? 0,
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        categoryId: dto.categoryId,
        coverImageId: dto.coverImageId ?? null,
        gallery: dto.gallery?.length
          ? {
              create: dto.gallery.map((item, index) => ({
                mediaId: item.mediaId,
                caption: item.caption?.trim(),
                order: item.order ?? index,
              })),
            }
          : undefined,
        services: dto.serviceIds?.length
          ? { create: dto.serviceIds.map((serviceId) => ({ serviceId })) }
          : undefined,
      },
      include: adminInclude,
    });
    if (dto.seo) await this.seo.upsertForProject(project.id, dto.seo);
    await this.invalidate(slug);
    return this.getAdmin(project.id);
  }

  async update(id: string, dto: UpdateProjectDto) {
    const existing = await this.prisma.project.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Project not found.');
    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = slugify(dto.slug);
      if (!slug) throw new BadRequestException('A valid project slug is required.');
      if (slug !== existing.slug) {
        const duplicate = await this.prisma.project.findUnique({ where: { slug } });
        if (duplicate) throw new ConflictException('A project with that slug already exists.');
      }
    }
    await this.validateRelations(
      dto.categoryId ?? existing.categoryId,
      dto.coverImageId === undefined ? existing.coverImageId : dto.coverImageId,
      dto.gallery?.map((item) => item.mediaId),
      dto.serviceIds,
    );

    const status = dto.status ?? existing.status;
    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id },
        data: {
          slug,
          title: dto.title?.trim(),
          client: dto.client === undefined ? undefined : dto.client.trim() || null,
          summary: dto.summary?.trim(),
          description: dto.description === undefined ? undefined : sanitizeRichText(dto.description) ?? '',
          challenge: dto.challenge === undefined ? undefined : sanitizeRichText(dto.challenge),
          solution: dto.solution === undefined ? undefined : sanitizeRichText(dto.solution),
          outcomes: dto.outcomes ? this.cleanList(dto.outcomes) : undefined,
          technologies: dto.technologies ? this.cleanList(dto.technologies) : undefined,
          year: dto.year,
          featured: dto.featured,
          order: dto.order,
          status,
          publishedAt:
            status === 'PUBLISHED' ? existing.publishedAt ?? new Date() : status === 'DRAFT' ? null : existing.publishedAt,
          categoryId: dto.categoryId,
          coverImageId: dto.coverImageId === undefined ? undefined : dto.coverImageId,
        },
      });
      if (dto.gallery) {
        await tx.projectImage.deleteMany({ where: { projectId: id } });
        if (dto.gallery.length) {
          await tx.projectImage.createMany({
            data: dto.gallery.map((item, index) => ({
              projectId: id,
              mediaId: item.mediaId,
              caption: item.caption?.trim(),
              order: item.order ?? index,
            })),
          });
        }
      }
      if (dto.serviceIds) {
        await tx.projectService.deleteMany({ where: { projectId: id } });
        if (dto.serviceIds.length) {
          await tx.projectService.createMany({
            data: dto.serviceIds.map((serviceId) => ({ projectId: id, serviceId })),
          });
        }
      }
    });
    if (dto.seo) await this.seo.upsertForProject(id, dto.seo);
    await this.invalidate(existing.slug);
    await this.invalidate(slug);
    return this.getAdmin(id);
  }

  async setStatus(id: string, status: 'PUBLISHED' | 'DRAFT') {
    const existing = await this.prisma.project.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Project not found.');
    await this.prisma.project.update({
      where: { id },
      data: { status, publishedAt: status === 'PUBLISHED' ? existing.publishedAt ?? new Date() : null },
    });
    await this.invalidate(existing.slug);
    return this.getAdmin(id);
  }

  async remove(id: string) {
    const existing = await this.prisma.project.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Project not found.');
    await this.prisma.project.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    await this.invalidate(existing.slug);
    return { message: 'Project archived.' };
  }

  async listCategoriesPublic() {
    const cached = await this.redis.getJson<unknown[]>('project-categories:public');
    if (cached) return cached;
    const categories = await this.prisma.projectCategory.findMany({
      orderBy: { order: 'asc' },
      include: { _count: { select: { projects: { where: { status: 'PUBLISHED', deletedAt: null } } } } },
    });
    await this.redis.setJson('project-categories:public', categories, 60);
    return categories;
  }

  async listCategoriesAdmin() {
    return this.prisma.projectCategory.findMany({
      orderBy: { order: 'asc' },
      include: { _count: { select: { projects: true } } },
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = slugify(dto.slug || dto.name);
    const duplicate = await this.prisma.projectCategory.findUnique({ where: { slug } });
    if (duplicate) throw new ConflictException('A project category with that slug already exists.');
    const category = await this.prisma.projectCategory.create({
      data: {
        slug,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        order: dto.order ?? 0,
      },
    });
    await this.invalidateCategories();
    return category;
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.projectCategory.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Project category not found.');
    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = slugify(dto.slug);
      if (slug !== existing.slug) {
        const duplicate = await this.prisma.projectCategory.findUnique({ where: { slug } });
        if (duplicate) throw new ConflictException('A project category with that slug already exists.');
      }
    }
    const category = await this.prisma.projectCategory.update({
      where: { id },
      data: {
        slug,
        name: dto.name?.trim(),
        description: dto.description === undefined ? undefined : dto.description.trim() || null,
        order: dto.order,
      },
    });
    await this.invalidateCategories();
    return category;
  }

  async deleteCategory(id: string) {
    const category = await this.prisma.projectCategory.findUnique({
      where: { id },
      include: { _count: { select: { projects: true } } },
    });
    if (!category) throw new NotFoundException('Project category not found.');
    if (category._count.projects > 0) {
      throw new BadRequestException('Move or delete the projects in this category before deleting it.');
    }
    await this.prisma.projectCategory.delete({ where: { id } });
    await this.invalidateCategories();
    return { message: 'Project category deleted.' };
  }

  private async validateRelations(
    categoryId: string,
    coverImageId: string | null,
    galleryIds?: string[],
    serviceIds?: string[],
  ): Promise<void> {
    const category = await this.prisma.projectCategory.findUnique({ where: { id: categoryId } });
    if (!category) throw new BadRequestException('The selected project category does not exist.');

    if (coverImageId) {
      const cover = await this.prisma.mediaAsset.findFirst({ where: { id: coverImageId, deletedAt: null } });
      if (!cover) throw new BadRequestException('The selected cover image does not exist.');
    }

    if (galleryIds?.length) {
      const unique = [...new Set(galleryIds)];
      const count = await this.prisma.mediaAsset.count({ where: { id: { in: unique }, deletedAt: null } });
      if (count !== unique.length) throw new BadRequestException('One or more gallery images do not exist.');
    }

    if (serviceIds?.length) {
      const unique = [...new Set(serviceIds)];
      const count = await this.prisma.service.count({ where: { id: { in: unique }, deletedAt: null } });
      if (count !== unique.length) throw new BadRequestException('One or more linked services do not exist.');
    }
  }

  private cleanList(values?: string[]): string[] {
    return [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
  }

  private async invalidate(slug: string): Promise<void> {
    await this.redis.del(`project:public:${slug}`, 'project-categories:public');
  }

  private async invalidateCategories(): Promise<void> {
    await this.redis.del('project-categories:public');
  }
}
