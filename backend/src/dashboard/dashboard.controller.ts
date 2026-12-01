import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { Permissions } from '../common/decorators';
import { countOf } from '../common/utils';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';

@ApiTags('Administration — Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly mail: MailService,
  ) {}

  @Get()
  @Permissions('dashboard:read')
  async overview() {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      pages,
      services,
      projects,
      careers,
      applicationsNew,
      applicationsTotal,
      enquiriesNew,
      enquiriesTotal,
      subscribers,
      media,
      users,
      recentEnquiries,
      recentApplications,
      topPages,
      enquiryTrend,
      applicationTrend,
    ] = await this.prisma.$transaction([
      this.prisma.page.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      this.prisma.service.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      this.prisma.project.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      this.prisma.career.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      this.prisma.jobApplication.count({ where: { status: 'NEW' } }),
      this.prisma.jobApplication.count(),
      this.prisma.contactEnquiry.count({ where: { status: 'NEW' } }),
      this.prisma.contactEnquiry.count(),
      this.prisma.newsletterSubscriber.count({ where: { status: 'CONFIRMED' } }),
      this.prisma.mediaAsset.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.contactEnquiry.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          reference: true,
          firstName: true,
          lastName: true,
          company: true,
          serviceLabel: true,
          status: true,
          createdAt: true,
        },
      }),
      this.prisma.jobApplication.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          reference: true,
          firstName: true,
          lastName: true,
          status: true,
          createdAt: true,
          career: { select: { title: true } },
        },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['path'],
        _count: { _all: true },
        where: { createdAt: { gte: since } },
        orderBy: { _count: { path: 'desc' } },
        take: 5,
      }),
      this.prisma.contactEnquiry.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.jobApplication.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const daily = new Map<string, { date: string; enquiries: number; applications: number }>();
    for (let index = 6; index >= 0; index--) {
      const date = new Date(Date.now() - index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      daily.set(date, { date, enquiries: 0, applications: 0 });
    }
    for (const row of enquiryTrend) {
      const bucket = daily.get(row.createdAt.toISOString().slice(0, 10));
      if (bucket) bucket.enquiries += 1;
    }
    for (const row of applicationTrend) {
      const bucket = daily.get(row.createdAt.toISOString().slice(0, 10));
      if (bucket) bucket.applications += 1;
    }

    return {
      content: { pages, services, projects, careers, media },
      inbox: { enquiriesNew, enquiriesTotal, applicationsNew, applicationsTotal },
      audience: { subscribers, users },
      recentEnquiries,
      recentApplications,
      topPages: topPages.map((row) => ({ path: row.path, views: countOf(row) })),
      trend: [...daily.values()],
      services: await this.integrationHealth(),
    };
  }

  private async integrationHealth() {
    const [database, cache, email] = await Promise.all([
      this.prisma.isHealthy(),
      this.redis.health(),
      this.mail.health(),
    ]);
    return {
      database: database ? 'connected' : 'unavailable',
      cache: cache ? 'connected' : 'unavailable',
      email: email ? 'configured' : 'unavailable',
    };
  }
}
