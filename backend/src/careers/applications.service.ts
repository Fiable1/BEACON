import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { MediaService, UploadedFileInput } from '../media/media.service';
import { NotificationsService } from '../notifications/notifications.service';
import { csvEscape, hashIp, paginate, paginationMeta, reference } from '../common/utils';
import { ApplicationQueryDto, ApplyDto, UpdateApplicationDto } from './dto/careers.dto';

const applicationInclude = {
  career: { select: { id: true, title: true, slug: true, department: true } },
  cvMedia: { select: { id: true, originalName: true, size: true, mimeType: true } },
} satisfies Prisma.JobApplicationInclude;

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly media: MediaService,
    private readonly notifications: NotificationsService,
  ) {}

  async apply(slug: string, dto: ApplyDto, file: UploadedFileInput | undefined, ip?: string, userAgent?: string) {
    if (dto.website?.trim()) {
      throw new BadRequestException('The application could not be validated. Please try again.');
    }
    if (!dto.consent) {
      throw new BadRequestException('Please consent to BEACON processing your application.');
    }
    await this.verifyTurnstile(dto.turnstileToken, ip);

    const career = await this.prisma.career.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      select: { id: true, title: true, deadline: true },
    });
    if (!career) throw new NotFoundException('This vacancy is no longer available.');
    if (career.deadline && career.deadline.getTime() < Date.now()) {
      throw new BadRequestException('The application deadline for this vacancy has passed.');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.jobApplication.findUnique({
      where: { careerId_email: { careerId: career.id, email } },
    });
    if (existing) {
      throw new ConflictException('An application for this role already exists with that email address.');
    }

    const cv = await this.media.uploadCandidateCv(file);

    let application;
    try {
      application = await this.prisma.jobApplication.create({
        data: {
          reference: reference('APP'),
          careerId: career.id,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email,
          phone: dto.phone?.trim(),
          location: dto.location?.trim(),
          portfolioUrl: dto.portfolioUrl?.trim(),
          linkedinUrl: dto.linkedinUrl?.trim(),
          coverLetter: dto.coverLetter?.trim(),
          cvMediaId: cv.id,
          ipHash: hashIp(ip),
          userAgent: userAgent?.slice(0, 500),
          source: 'Website',
        },
        include: applicationInclude,
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      throw new ConflictException('An application for this role already exists with that email address.');
    }

    await this.notifications.notifyAdmins({
      type: 'APPLICATION',
      title: 'New job application',
      message: `${application.firstName} ${application.lastName} — ${career.title}`,
      link: `/admin/applications/${application.id}`,
    });

    const inbox = this.inbox();
    if (inbox.length) {
      const built = this.mail.buildApplicationEmail({
        reference: application.reference,
        name: `${application.firstName} ${application.lastName}`,
        email: application.email,
        phone: application.phone,
        role: career.title,
        portfolioUrl: application.portfolioUrl,
        coverLetter: application.coverLetter,
        cvAttached: true,
      });
      await this.mail.send({ to: inbox, replyTo: application.email, ...built });
    }

    const confirmation = this.mail.buildApplicationConfirmation({
      name: application.firstName,
      role: career.title,
      reference: application.reference,
    });
    await this.mail.send({ to: [application.email], ...confirmation });

    return {
      reference: application.reference,
      message: 'Your application has been received. Our team will review it and contact you if there is a match.',
    };
  }

  async list(query: ApplicationQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.JobApplicationWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.careerId) where.careerId = query.careerId;
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { reference: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.jobApplication.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: applicationInclude,
      }),
      this.prisma.jobApplication.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async get(id: string) {
    const application = await this.prisma.jobApplication.findUnique({
      where: { id },
      include: {
        ...applicationInclude,
        career: { select: { id: true, title: true, slug: true, department: true, location: true } },
      },
    });
    if (!application) throw new NotFoundException('Application not found.');
    return application;
  }

  async update(id: string, dto: UpdateApplicationDto) {
    await this.get(id);
    return this.prisma.jobApplication.update({
      where: { id },
      data: {
        status: dto.status,
        notes: dto.notes === undefined ? undefined : dto.notes.trim() || null,
      },
      include: applicationInclude,
    });
  }

  async counts() {
    const byStatus = await this.prisma.jobApplication.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const result: Record<string, number> = {};
    for (const status of Object.values(ApplicationStatus)) result[status] = 0;
    for (const row of byStatus) result[row.status] = row._count._all;
    return result;
  }

  async exportCsv(query: ApplicationQueryDto): Promise<string> {
    const where: Prisma.JobApplicationWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.careerId) where.careerId = query.careerId;
    const items = await this.prisma.jobApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 5000,
      include: { career: { select: { title: true } } },
    });
    const header = ['Reference', 'Created', 'Status', 'First name', 'Last name', 'Email', 'Phone', 'Location', 'Role', 'Portfolio', 'LinkedIn'];
    const rows = items.map((item) => [
      item.reference,
      item.createdAt.toISOString(),
      item.status,
      item.firstName,
      item.lastName,
      item.email,
      item.phone ?? '',
      item.location ?? '',
      item.career.title,
      item.portfolioUrl ?? '',
      item.linkedinUrl ?? '',
    ]);
    return [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  }

  private inbox(): string[] {
    const value = this.config.get<string>('ADMIN_NOTIFICATION_EMAILS') ?? '';
    return [...new Set(value.split(',').map((email) => email.trim()).filter((email) => email.includes('@')))];
  }

  private async verifyTurnstile(token: string | undefined, ip?: string): Promise<void> {
    const secret = this.config.get<string>('TURNSTILE_SECRET_KEY');
    if (!secret) return;
    if (!token) throw new BadRequestException('Please complete the spam-protection check.');
    try {
      const body = new URLSearchParams({ secret, response: token });
      if (ip) body.set('remoteip', ip);
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5000),
      });
      const result = (await response.json()) as { success?: boolean };
      if (!result.success) throw new BadRequestException('The spam-protection check failed. Please try again.');
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Spam verification is temporarily unavailable. Please try again.');
    }
  }
}
