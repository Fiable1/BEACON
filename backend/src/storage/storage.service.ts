import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { access, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export interface UploadResult {
  key: string;
  url: string;
  provider: 'LOCAL' | 'S3';
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: 'local' | 's3';
  private readonly uploadDir: string;
  private readonly publicApiUrl: string;
  private readonly s3: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;
  private readonly signedUrlExpires: number;

  constructor(private readonly config: ConfigService) {
    this.provider = this.config.get<'local' | 's3'>('STORAGE_PROVIDER') ?? 'local';
    this.uploadDir = resolve(process.cwd(), this.config.get<string>('UPLOAD_DIR') ?? './uploads');
    this.publicApiUrl = (this.config.get<string>('PUBLIC_API_URL') ?? 'http://localhost:4000').replace(/\/$/, '');
    this.bucket = this.config.get<string>('S3_BUCKET') ?? '';
    this.publicBaseUrl = (this.config.get<string>('S3_PUBLIC_BASE_URL') ?? '').replace(/\/$/, '');
    this.signedUrlExpires = this.config.get<number>('S3_SIGNED_URL_EXPIRES_SECONDS') ?? 300;

    if (this.provider === 's3') {
      const endpoint = this.config.get<string>('S3_ENDPOINT') || undefined;
      this.s3 = new S3Client({
        region: this.config.get<string>('S3_REGION') || 'auto',
        endpoint,
        forcePathStyle: this.config.get<boolean>('S3_FORCE_PATH_STYLE') ?? Boolean(endpoint),
        credentials: {
          accessKeyId: this.config.get<string>('S3_ACCESS_KEY_ID') ?? '',
          secretAccessKey: this.config.get<string>('S3_SECRET_ACCESS_KEY') ?? '',
        },
      });
    } else {
      this.s3 = null;
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.provider === 'local') {
      await mkdir(this.uploadDir, { recursive: true });
      this.logger.warn('Media storage is LOCAL. Use S3-compatible object storage in production.');
    } else {
      this.logger.log(`Media storage: S3 (${this.bucket})`);
    }
  }

  get isS3(): boolean {
    return this.provider === 's3';
  }

  get localDirectory(): string {
    return this.uploadDir;
  }

  localPath(key: string): string {
    const safeKey = key.replace(/\\/g, '/').replace(/\.\./g, '');
    return join(this.uploadDir, safeKey);
  }

  async upload(buffer: Buffer, key: string, contentType: string, cacheControl = 'public, max-age=31536000, immutable'): Promise<UploadResult> {
    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          CacheControl: cacheControl,
        }),
      );
      return { key, url: this.publicUrl(key), provider: 'S3' };
    }

    const path = this.localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buffer);
    return { key, url: `${this.publicApiUrl}/uploads/${key.split('/').map(encodeURIComponent).join('/')}`, provider: 'LOCAL' };
  }

  async delete(key: string): Promise<void> {
    if (this.s3) {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key })).catch((error) => {
        this.logger.warn(`Could not delete S3 object ${key}: ${(error as Error).message}`);
      });
      return;
    }
    await unlink(this.localPath(key)).catch(() => undefined);
  }

  async signedDownloadUrl(key: string): Promise<string | null> {
    if (!this.s3) return null;
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: this.signedUrlExpires },
    );
  }

  async readLocal(key: string): Promise<Buffer | null> {
    if (this.s3) return null;
    try {
      return await readFile(this.localPath(key));
    } catch {
      return null;
    }
  }

  async health(): Promise<boolean> {
    if (!this.s3) {
      try {
        await access(this.uploadDir, constants.W_OK);
        return true;
      } catch {
        return false;
      }
    }
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return true;
    } catch {
      return false;
    }
  }

  private publicUrl(key: string): string {
    const encodedKey = key.split('/').map(encodeURIComponent).join('/');
    if (this.publicBaseUrl) return `${this.publicBaseUrl}/${encodedKey}`;
    const endpoint = this.config.get<string>('S3_ENDPOINT');
    if (endpoint) return `${endpoint.replace(/\/$/, '')}/${this.bucket}/${encodedKey}`;
    const region = this.config.get<string>('S3_REGION') || 'us-east-1';
    return `https://${this.bucket}.s3.${region}.amazonaws.com/${encodedKey}`;
  }
}
