import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { csvEscape, hashToken, paginate, paginationMeta, randomToken } from '../common/utils';

export interface SubscribeInput {
  email: string;
  name?: string;
  source?: string;
}

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async subscribe(input: SubscribeInput) {
    const email = input.email.trim().toLowerCase();
    const generic = { message: 'If that address can be subscribed, a confirmation email is on its way.' };
    const existing = await this.prisma.newsletterSubscriber.findUnique({ where: { email } });
    if (existing?.status === 'CONFIRMED') return generic;

    const raw = randomToken(32);
    const expires = new Date(Date.now() + 48 * 60 * 60 * 1000);
    if (existing) {
      await this.prisma.newsletterSubscriber.update({
        where: { id: existing.id },
        data: {
          name: input.name?.trim() || existing.name,
          source: input.source?.trim() || existing.source,
          confirmTokenHash: hashToken(raw),
          confirmExpiresAt: expires,
          status: 'PENDING',
        },
      });
    } else {
      await this.prisma.newsletterSubscriber.create({
        data: {
          email,
          name: input.name?.trim(),
          source: input.source?.trim() || 'website',
          confirmTokenHash: hashToken(raw),
          confirmExpiresAt: expires,
        },
      });
    }

    const frontend = (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const confirmUrl = `${frontend}/newsletter/confirm?token=${encodeURIComponent(raw)}`;
    const built = this.mail.buildNewsletterConfirmation({ confirmUrl });
    await this.mail.send({ to: [email], ...built });
    return generic;
  }

  async confirm(token: string) {
    if (!token) throw new BadRequestException('A confirmation token is required.');
    const subscriber = await this.prisma.newsletterSubscriber.findFirst({
      where: { confirmTokenHash: hashToken(token) },
    });
    if (!subscriber) throw new NotFoundException('This confirmation link is invalid or has already been used.');
    if (subscriber.confirmExpiresAt && subscriber.confirmExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This confirmation link has expired. Please subscribe again.');
    }
    await this.prisma.newsletterSubscriber.update({
      where: { id: subscriber.id },
      data: {
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        confirmTokenHash: null,
        confirmExpiresAt: null,
      },
    });
    return { message: 'Your subscription is confirmed. Thank you.' };
  }

  async unsubscribe(token: string) {
    if (!token) throw new BadRequestException('An unsubscribe token is required.');
    const subscriber = await this.prisma.newsletterSubscriber.findFirst({
      where: { confirmTokenHash: hashToken(token) },
    });
    if (!subscriber) throw new NotFoundException('This unsubscribe link is invalid or has already been used.');
    await this.prisma.newsletterSubscriber.update({
      where: { id: subscriber.id },
      data: {
        status: 'UNSUBSCRIBED',
        unsubscribedAt: new Date(),
        confirmTokenHash: null,
        confirmExpiresAt: null,
      },
    });
    return { message: 'You have been unsubscribed from BEACON updates.' };
  }

  async list(query: { page?: number; limit?: number; search?: string; status?: string }) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.NewsletterSubscriberWhereInput = {};
    if (query.status) where.status = query.status as never;
    if (query.search) where.email = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.newsletterSubscriber.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          status: true,
          source: true,
          consentAt: true,
          confirmedAt: true,
          unsubscribedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.newsletterSubscriber.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async exportCsv(): Promise<string> {
    const items = await this.prisma.newsletterSubscriber.findMany({
      where: { status: { not: 'UNSUBSCRIBED' } },
      orderBy: { createdAt: 'desc' },
      take: 10000,
    });
    const header = ['Email', 'Name', 'Status', 'Source', 'Consent at', 'Confirmed at'];
    const rows = items.map((item) => [
      item.email,
      item.name ?? '',
      item.status,
      item.source ?? '',
      item.consentAt.toISOString(),
      item.confirmedAt?.toISOString() ?? '',
    ]);
    return [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  }

  async remove(id: string) {
    await this.prisma.newsletterSubscriber.delete({ where: { id } }).catch(() => {
      throw new NotFoundException('Subscriber not found.');
    });
    return { message: 'Subscriber removed.' };
  }
}
