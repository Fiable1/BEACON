import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

type JobProcessor = (job: Job) => Promise<unknown>;

/**
 * BullMQ wrapper. When Redis is not configured (or queues are disabled),
 * `enabled` is false and callers fall back to inline execution.
 */
@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly queues = new Map<string, Queue>();
  private readonly workers: Worker[] = [];
  private readonly connection: IORedis | null = null;
  readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    const redisUrl = this.config.get<string>('REDIS_URL');
    const queueEnabled = this.config.get<boolean>('QUEUE_ENABLED') ?? false;
    this.enabled = Boolean(redisUrl && queueEnabled);
    if (this.enabled && redisUrl) {
      this.connection = new IORedis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy: (times) => Math.min(times * 1000, 10000),
      });
      this.connection.on('error', (error: Error) => {
        this.logger.warn(`Queue Redis error: ${error.message}`);
      });
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.enabled) {
      this.logger.log('BullMQ queues enabled');
    } else {
      this.logger.warn('BullMQ disabled — asynchronous jobs will run inline');
    }
  }

  getQueue(name: string): Queue | null {
    if (!this.enabled || !this.connection) return null;
    const existing = this.queues.get(name);
    if (existing) return existing;
    const queue = new Queue(name, { connection: this.connection });
    this.queues.set(name, queue);
    return queue;
  }

  async add(name: string, jobName: string, data: Record<string, unknown>): Promise<boolean> {
    const queue = this.getQueue(name);
    if (!queue) return false;
    try {
      await queue.add(jobName, data, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 200,
        removeOnFail: 500,
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to enqueue ${name}/${jobName}: ${(error as Error).message}`);
      return false;
    }
  }

  createWorker(name: string, processor: JobProcessor): Worker | null {
    if (!this.enabled || !this.connection) return null;
    const worker = new Worker(name, processor, {
      connection: this.connection,
      concurrency: 4,
    });
    worker.on('failed', (job, error) => {
      this.logger.error(`Job ${name}/${job?.name ?? 'unknown'} failed: ${error.message}`);
    });
    this.workers.push(worker);
    return worker;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close().catch(() => undefined)));
    await Promise.all([...this.queues.values()].map((queue) => queue.close().catch(() => undefined)));
    if (this.connection) await this.connection.quit().catch(() => undefined);
  }
}
