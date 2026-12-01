import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { Permissions, Public } from '../common/decorators';
import { countOf } from '../common/utils';

class PageViewDto {
  @IsString()
  @MaxLength(300)
  path!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referrer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  device?: string;
}

class AnalyticsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

@ApiTags('Public — Analytics')
@Controller('public/analytics')
export class PublicAnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Post('pageview')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async pageview(@Body() dto: PageViewDto) {
    const path = dto.path.split('?')[0].slice(0, 300);
    if (!path.startsWith('/')) return { recorded: false };

    let referrerHost: string | null = null;
    if (dto.referrer) {
      try {
        const url = new URL(dto.referrer);
        referrerHost = url.hostname.slice(0, 120);
      } catch {
        referrerHost = null;
      }
    }

    await this.prisma.analyticsEvent.create({
      data: {
        path,
        referrerHost,
        device: dto.device?.slice(0, 40) ?? null,
      },
    });
    return { recorded: true };
  }
}

@ApiTags('Administration — Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Permissions('analytics:read')
  async summary(@Query() query: AnalyticsQueryDto) {
    const days = query.days ?? 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [total, topPages, referrers, devices, events] = await this.prisma.$transaction([
      this.prisma.analyticsEvent.count({ where: { createdAt: { gte: since } } }),
      this.prisma.analyticsEvent.groupBy({
        by: ['path'],
        _count: { _all: true },
        where: { createdAt: { gte: since } },
        orderBy: { _count: { path: 'desc' } },
        take: 10,
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['referrerHost'],
        _count: { _all: true },
        where: { createdAt: { gte: since }, referrerHost: { not: null } },
        orderBy: { _count: { referrerHost: 'desc' } },
        take: 10,
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['device'],
        _count: { _all: true },
        where: { createdAt: { gte: since }, device: { not: null } },
        orderBy: { _count: { device: 'desc' } },
      }),
      this.prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const daily = new Map<string, number>();
    for (let index = days - 1; index >= 0; index--) {
      daily.set(new Date(Date.now() - index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), 0);
    }
    for (const event of events) {
      const key = event.createdAt.toISOString().slice(0, 10);
      if (daily.has(key)) daily.set(key, (daily.get(key) ?? 0) + 1);
    }

    return {
      rangeDays: days,
      totalViews: total,
      topPages: topPages.map((row) => ({ path: row.path, views: countOf(row) })),
      referrers: referrers.map((row) => ({ host: row.referrerHost ?? 'direct', views: countOf(row) })),
      devices: devices.map((row) => ({ device: row.device ?? 'unknown', views: countOf(row) })),
      trend: [...daily.entries()].map(([date, views]) => ({ date, views })),
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async prune(): Promise<void> {
    const cutoff = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
    await this.prisma.analyticsEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
  }
}
