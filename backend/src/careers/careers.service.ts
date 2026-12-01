import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SeoService } from '../seo/seo.service';
import { paginate, paginationMeta, sanitizeRichText, slugify, toDateOrNull } from '../common/utils';
import { CareerQueryDto, CreateCareerDto, UpdateCareerDto } from './dto/careers.dto';

const listInclude = {
  _count: { select: { applications: true } },
  seo: { select: { title: true } },
} satisfies Prisma.CareerInclude;

@Injectable()
export class CareersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly seo: SeoService,
  ) {}

  async listAdmin(query: CareerQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.CareerWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.department) where.department = query.department;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { department: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.career.findMany({ where, skip, take, orderBy: [{ postedAt: 'desc' }, { createdAt: 'desc' }], include: listInclude }),
      this.prisma.career.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async getAdmin(id: string) {
    const career = await this.prisma.career.findFirst({
      where: { id, deletedAt: null },
      include: { seo: { include: { ogImage: true } }, _count: { select: { applications: true } } },
    });
    if (!career) throw new NotFoundException('Vacancy not found.');
    return career;
  }

  async listPublic() {
    const cached = await this.redis.getJson<unknown[]>('careers:public');
    if (cached) return cached;
    const careers = await this.prisma.career.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: [{ postedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        department: true,
        location: true,
        employmentType: true,
        workMode: true,
        description: true,
        requirements: true,
        positions: true,
        postedAt: true,
        deadline: true,
      },
    });
    const result = careers.map((career) => ({
      ...career,
      isOpen: !career.deadline || career.deadline.getTime() >= Date.now(),
    }));
    await this.redis.setJson('careers:public', result, 30);
    return result;
  }

  async getPublic(slug: string) {
    const key = `career:public:${slug}`;
    const cached = await this.redis.getJson<Record<string, unknown>>(key);
    if (cached) return cached;
    const career = await this.prisma.career.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: { seo: { include: { ogImage: true } } },
    });
    if (!career) throw new NotFoundException('Vacancy not found.');
    const result = { ...career, isOpen: !career.deadline || career.deadline.getTime() >= Date.now() };
    await this.redis.setJson(key, result, 30);
    return result;
  }

  async create(dto: CreateCareerDto) {
    const slug = slugify(dto.slug || dto.title);
    if (!slug) throw new BadRequestException('A valid vacancy slug is required.');
    const duplicate = await this.prisma.career.findUnique({ where: { slug } });
    if (duplicate) throw new ConflictException('A vacancy with that slug already exists.');
    const status = dto.status ?? 'DRAFT';

    const career = await this.prisma.career.create({
      data: {
        slug,
        title: dto.title.trim(),
        department: dto.department.trim(),
        location: dto.location.trim(),
        employmentType: dto.employmentType,
        workMode: dto.workMode ?? 'ONSITE',
        description: sanitizeRichText(dto.description) ?? '',
        responsibilities: this.cleanList(dto.responsibilities),
        requirements: this.cleanList(dto.requirements),
        niceToHave: this.cleanList(dto.niceToHave),
        salaryRange: dto.salaryRange?.trim() || null,
        positions: dto.positions ?? 1,
        deadline: toDateOrNull(dto.deadline),
        status,
        postedAt: status === 'PUBLISHED' ? new Date() : null,
      },
      include: listInclude,
    });
    if (dto.seo) await this.seo.upsertForCareer(career.id, dto.seo);
    await this.invalidate(slug);
    return this.getAdmin(career.id);
  }

  async update(id: string, dto: UpdateCareerDto) {
    const existing = await this.prisma.career.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Vacancy not found.');
    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = slugify(dto.slug);
      if (!slug) throw new BadRequestException('A valid vacancy slug is required.');
      if (slug !== existing.slug) {
        const duplicate = await this.prisma.career.findUnique({ where: { slug } });
        if (duplicate) throw new ConflictException('A vacancy with that slug already exists.');
      }
    }

    const status = dto.status ?? existing.status;
    await this.prisma.career.update({
      where: { id },
      data: {
        slug,
        title: dto.title?.trim(),
        department: dto.department?.trim(),
        location: dto.location?.trim(),
        employmentType: dto.employmentType,
        workMode: dto.workMode,
        description: dto.description === undefined ? undefined : sanitizeRichText(dto.description) ?? '',
        responsibilities: dto.responsibilities ? this.cleanList(dto.responsibilities) : undefined,
        requirements: dto.requirements ? this.cleanList(dto.requirements) : undefined,
        niceToHave: dto.niceToHave ? this.cleanList(dto.niceToHave) : undefined,
        salaryRange: dto.salaryRange === undefined ? undefined : dto.salaryRange.trim() || null,
        positions: dto.positions,
        deadline: dto.deadline === undefined ? undefined : toDateOrNull(dto.deadline),
        status,
        postedAt:
          status === 'PUBLISHED' ? existing.postedAt ?? new Date() : status === 'DRAFT' ? null : existing.postedAt,
        closedAt: status === 'CLOSED' ? existing.closedAt ?? new Date() : status === 'PUBLISHED' ? null : existing.closedAt,
      },
    });
    if (dto.seo) await this.seo.upsertForCareer(id, dto.seo);
    await this.invalidate(existing.slug);
    await this.invalidate(slug);
    return this.getAdmin(id);
  }

  async setStatus(id: string, status: 'PUBLISHED' | 'CLOSED' | 'DRAFT') {
    const existing = await this.prisma.career.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Vacancy not found.');
    await this.prisma.career.update({
      where: { id },
      data: {
        status,
        postedAt: status === 'PUBLISHED' ? existing.postedAt ?? new Date() : existing.postedAt,
        closedAt: status === 'CLOSED' ? new Date() : status === 'PUBLISHED' ? null : existing.closedAt,
      },
    });
    await this.invalidate(existing.slug);
    return this.getAdmin(id);
  }

  async remove(id: string) {
    const existing = await this.prisma.career.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Vacancy not found.');
    await this.prisma.career.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    await this.invalidate(existing.slug);
    return { message: 'Vacancy archived.' };
  }

  private cleanList(values?: string[]): string[] {
    return [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
  }

  private async invalidate(slug: string): Promise<void> {
    await this.redis.del('careers:public', `career:public:${slug}`);
  }
}
