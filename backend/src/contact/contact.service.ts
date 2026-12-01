import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnquiryStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SettingsService } from '../settings/settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { csvEscape, hashIp, paginate, paginationMeta, reference } from '../common/utils';
import {
  AddEnquiryNoteDto,
  CreateEnquiryDto,
  EnquiryQueryDto,
  UpdateEnquiryDto,
} from './dto/contact.dto';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateEnquiryDto, ip?: string, userAgent?: string) {
    if (dto.website?.trim()) {
      throw new BadRequestException('The enquiry could not be validated. Please try again.');
    }
    await this.verifyTurnstile(dto.turnstileToken, ip);

    let serviceName: string | null = dto.serviceLabel?.trim() || null;
    if (dto.serviceId) {
      const service = await this.prisma.service.findFirst({
        where: { id: dto.serviceId, status: 'PUBLISHED', deletedAt: null },
        select: { id: true, name: true },
      });
      if (!service) throw new BadRequestException('The selected service is not available.');
      serviceName = service.name;
    }

    const enquiry = await this.persistWithReference(async (ref) =>
      this.prisma.contactEnquiry.create({
        data: {
          reference: ref,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          company: dto.company?.trim(),
          serviceId: dto.serviceId,
          serviceLabel: serviceName,
          timeline: dto.timeline,
          message: dto.message.trim(),
          consent: dto.consent,
          ipHash: hashIp(ip),
          userAgent: userAgent?.slice(0, 500),
        },
      }),
    );

    await this.notifications.notifyAdmins({
      type: 'ENQUIRY',
      title: 'New website enquiry',
      message: `${enquiry.firstName} ${enquiry.lastName}${serviceName ? ` — ${serviceName}` : ''}`,
      link: `/admin/enquiries/${enquiry.id}`,
    });

    const recipients = await this.recipientList();
    if (recipients.length) {
      const built = this.mail.buildEnquiryEmail({
        reference: enquiry.reference,
        name: `${enquiry.firstName} ${enquiry.lastName}`,
        email: enquiry.email,
        phone: enquiry.phone,
        company: enquiry.company,
        service: serviceName,
        timeline: enquiry.timeline,
        message: enquiry.message,
      });
      await this.mail.send({ to: recipients, replyTo: enquiry.email, ...built });
    } else {
      this.logger.warn(`Enquiry ${enquiry.reference} stored, but no notification inbox is configured.`);
    }

    return {
      reference: enquiry.reference,
      message: 'Your enquiry has been received. Our team will get back to you.',
    };
  }

  async list(query: EnquiryQueryDto) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.ContactEnquiryWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.serviceId) where.serviceId = query.serviceId;
    if (query.category) where.category = query.category;
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { company: { contains: query.search, mode: 'insensitive' } },
        { reference: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.contactEnquiry.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { service: { select: { id: true, name: true, slug: true } }, _count: { select: { notes: true } } },
      }),
      this.prisma.contactEnquiry.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async get(id: string) {
    const enquiry = await this.prisma.contactEnquiry.findUnique({
      where: { id },
      include: {
        service: { select: { id: true, name: true, slug: true } },
        notes: {
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { id: true, firstName: true, lastName: true, email: true } } },
        },
      },
    });
    if (!enquiry) throw new NotFoundException('Enquiry not found.');
    return enquiry;
  }

  async update(id: string, dto: UpdateEnquiryDto) {
    await this.get(id);
    return this.prisma.contactEnquiry.update({
      where: { id },
      data: {
        status: dto.status,
        category: dto.category === undefined ? undefined : dto.category.trim() || null,
      },
    });
  }

  async addNote(id: string, dto: AddEnquiryNoteDto, authorId: string) {
    await this.get(id);
    return this.prisma.enquiryNote.create({
      data: { enquiryId: id, authorId, body: dto.body.trim() },
      include: { author: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
  }

  async exportCsv(query: EnquiryQueryDto): Promise<string> {
    const where: Prisma.ContactEnquiryWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.serviceId) where.serviceId = query.serviceId;
    const items = await this.prisma.contactEnquiry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 5000,
      include: { service: { select: { name: true } } },
    });
    const header = ['Reference', 'Created', 'Status', 'First name', 'Last name', 'Email', 'Phone', 'Company', 'Service', 'Timeline', 'Message'];
    const rows = items.map((item) => [
      item.reference,
      item.createdAt.toISOString(),
      item.status,
      item.firstName,
      item.lastName,
      item.email,
      item.phone ?? '',
      item.company ?? '',
      item.service?.name ?? item.serviceLabel ?? '',
      item.timeline ?? '',
      item.message.replace(/\s+/g, ' '),
    ]);
    return [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  }

  async counts() {
    const [newCount, total] = await this.prisma.$transaction([
      this.prisma.contactEnquiry.count({ where: { status: 'NEW' } }),
      this.prisma.contactEnquiry.count(),
    ]);
    return { new: newCount, total };
  }

  private async recipientList(): Promise<string[]> {
    const setting = await this.settings.get<string>('contact.inboxEmail', '');
    const env = this.config.get<string>('ADMIN_NOTIFICATION_EMAILS') ?? '';
    return [...new Set([setting, env].join(',').split(',').map((email) => email.trim()).filter((email) => email.includes('@')))];
  }

  private async persistWithReference<T>(operation: (reference: string) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        return await operation(reference('ENQ'));
      } catch (error) {
        if ((error as { code?: string }).code === 'P2002' && attempt < 3) continue;
        throw error;
      }
    }
    throw new ServiceUnavailableException('The enquiry could not be saved. Please try again.');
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
