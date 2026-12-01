import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface SettingInput {
  key: string;
  value: unknown;
  group?: string;
  isPublic?: boolean;
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async list() {
    const settings = await this.prisma.siteSetting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    return settings;
  }

  async get<T = unknown>(key: string, fallback: T): Promise<T> {
    const cached = await this.redis.getJson<T>(`settings:value:${key}`);
    if (cached !== null) return cached;
    const setting = await this.prisma.siteSetting.findUnique({ where: { key } });
    if (!setting) return fallback;
    const value = setting.value as T;
    await this.redis.setJson(`settings:value:${key}`, value, 120);
    return value;
  }

  async getPublic(): Promise<Record<string, unknown>> {
    const cached = await this.redis.getJson<Record<string, unknown>>('settings:public');
    if (cached) return cached;
    const settings = await this.prisma.siteSetting.findMany({ where: { isPublic: true } });
    const result = settings.reduce<Record<string, unknown>>((accumulator, setting) => {
      accumulator[setting.key] = setting.value;
      return accumulator;
    }, {});
    await this.redis.setJson('settings:public', result, 60);
    return result;
  }

  async upsert(dto: SettingInput, updatedByEmail?: string) {
    if (!/^[a-z0-9]+(\.[a-z0-9-]+)+$/i.test(dto.key)) {
      throw new BadRequestException('Setting keys must use dot notation, for example organization.name.');
    }
    const setting = await this.prisma.siteSetting.upsert({
      where: { key: dto.key },
      create: {
        key: dto.key,
        value: dto.value as Prisma.InputJsonValue,
        group: dto.group ?? dto.key.split('.')[0] ?? 'general',
        isPublic: dto.isPublic ?? false,
        updatedByEmail,
      },
      update: {
        value: dto.value as Prisma.InputJsonValue,
        group: dto.group,
        isPublic: dto.isPublic,
        updatedByEmail,
      },
    });
    await this.invalidate(dto.key);
    return setting;
  }

  async bulkUpsert(settings: SettingInput[], updatedByEmail?: string) {
    const results = [];
    for (const setting of settings) {
      results.push(await this.upsert(setting, updatedByEmail));
    }
    return results;
  }

  async remove(key: string) {
    await this.prisma.siteSetting.delete({ where: { key } }).catch(() => undefined);
    await this.invalidate(key);
    return { message: 'Setting removed.' };
  }

  private async invalidate(key: string): Promise<void> {
    await this.redis.del('settings:public', `settings:value:${key}`);
  }
}
