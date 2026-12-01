import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { Public } from '../common/decorators';

const startedAt = Date.now();

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  liveness() {
    return {
      status: 'ok',
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async readiness() {
    const [database, cache] = await Promise.all([this.prisma.isHealthy(), this.redis.health()]);
    const healthy = database;
    return {
      status: healthy ? 'ready' : 'degraded',
      checks: {
        database: database ? 'up' : 'down',
        cache: cache ? 'up' : 'memory-fallback',
      },
      timestamp: new Date().toISOString(),
    };
  }
}
