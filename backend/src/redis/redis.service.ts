import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

/**
 * Redis-backed cache with a bounded in-memory fallback for local development.
 * The application must remain usable when Redis is temporarily unavailable.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private memory = new Map<string, MemoryEntry>();
  private errorLogged = false;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('REDIS_URL');
    if (!url) {
      this.logger.warn('REDIS_URL is not configured — using in-memory cache');
      return;
    }

    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.client.on('error', (error: Error) => {
      if (!this.errorLogged) {
        this.errorLogged = true;
        this.logger.warn(`Redis unavailable, falling back to memory: ${error.message}`);
      }
    });
    this.client.on('ready', () => {
      this.errorLogged = false;
      this.logger.log('Redis connection established');
    });

    try {
      await this.client.connect();
    } catch (error) {
      this.logger.warn(`Redis connection failed: ${(error as Error).message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  private redisReady(): boolean {
    return this.client?.status === 'ready';
  }

  async ping(): Promise<boolean> {
    if (!this.redisReady()) return false;
    try {
      return (await this.client!.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async health(): Promise<boolean> {
    return this.ping();
  }

  async get(key: string): Promise<string | null> {
    if (this.redisReady()) {
      try {
        return await this.client!.get(key);
      } catch {
        /* fall through to memory */
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds = 60): Promise<void> {
    if (this.redisReady()) {
      try {
        await this.client!.set(key, value, 'EX', Math.max(1, ttlSeconds));
        return;
      } catch {
        /* fall through to memory */
      }
    }
    this.pruneMemory();
    this.memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async getJson<T>(key: string): Promise<T | null> {
    const value = await this.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  async del(...keys: string[]): Promise<void> {
    if (!keys.length) return;
    if (this.redisReady()) {
      try {
        await this.client!.del(...keys);
      } catch {
        /* ignore */
      }
    }
    keys.forEach((key) => this.memory.delete(key));
  }

  async delByPrefix(prefix: string): Promise<void> {
    if (this.redisReady()) {
      try {
        const stream = this.client!.scanStream({ match: `${prefix}*`, count: 100 });
        const keys: string[] = [];
        for await (const batch of stream) {
          keys.push(...(batch as string[]));
        }
        if (keys.length) await this.client!.del(...keys);
      } catch {
        /* ignore */
      }
    }
    for (const key of this.memory.keys()) {
      if (key.startsWith(prefix)) this.memory.delete(key);
    }
  }

  private pruneMemory(): void {
    if (this.memory.size < 1000) return;
    const now = Date.now();
    for (const [key, entry] of this.memory) {
      if (entry.expiresAt <= now) this.memory.delete(key);
    }
  }
}
