import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaProvider, Prisma } from '@prisma/client';
import sharp from 'sharp';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { paginate, paginationMeta, slugify } from '../common/utils';

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const DOCUMENT_TYPES = new Set(['application/pdf']);
const ALLOWED_TYPES = new Set([...IMAGE_TYPES, ...DOCUMENT_TYPES]);

export interface UploadedFileInput {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly maxBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {
    this.maxBytes = (this.config.get<number>('UPLOAD_MAX_MB') ?? 10) * 1024 * 1024;
  }

  allowedTypes(): string[] {
    return [...ALLOWED_TYPES];
  }

  async upload(file: UploadedFileInput | undefined, alt: string | undefined, uploaderId: string) {
    if (!file) throw new BadRequestException('No file was uploaded.');
    if (file.size <= 0 || file.size > this.maxBytes) {
      throw new BadRequestException(`Files must be smaller than ${Math.round(this.maxBytes / 1024 / 1024)} MB.`);
    }
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Unsupported file type. Upload a JPEG, PNG, WebP, AVIF, GIF or PDF.');
    }
    if (!this.matchesSignature(file.buffer, file.mimetype)) {
      throw new BadRequestException('The file contents do not match the declared file type.');
    }

    const isImage = IMAGE_TYPES.has(file.mimetype);
    const originalName = file.originalname.replace(/[\u0000-\u001f]/g, '').slice(0, 180);
    let buffer = file.buffer;
    let mimeType = file.mimetype;
    let width: number | null = null;
    let height: number | null = null;
    let extension = isImage ? 'webp' : 'pdf';

    if (isImage) {
      try {
        const converted = await sharp(file.buffer, { animated: false })
          .rotate()
          .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer({ resolveWithObject: true });
        buffer = converted.data;
        width = converted.info.width;
        height = converted.info.height;
        mimeType = 'image/webp';
        extension = 'webp';
      } catch (error) {
        this.logger.warn(`Image conversion failed: ${(error as Error).message}`);
        throw new BadRequestException('The image could not be processed. Please upload a valid image file.');
      }
    }

    const now = new Date();
    const base = slugify(originalName.replace(/\.[^.]+$/, '')) || 'file';
    const key = `media/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${randomUUID()}-${base}.${extension}`;
    const uploaded = await this.storage.upload(buffer, key, mimeType);
    const checksum = createHash('sha256').update(buffer).digest('hex');

    return this.prisma.mediaAsset.create({
      data: {
        filename: key.split('/').pop() ?? key,
        originalName,
        key: uploaded.key,
        url: uploaded.url,
        provider: uploaded.provider as MediaProvider,
        mimeType,
        size: buffer.length,
        width,
        height,
        alt: alt?.trim().slice(0, 300) || null,
        checksum,
        uploadedById: uploaderId,
      },
    });
  }

  /** Stores a candidate CV uploaded through the public application form. */
  async uploadCandidateCv(file: UploadedFileInput | undefined) {
    if (!file) throw new BadRequestException('Please attach your CV as a PDF file.');
    if (file.size <= 0 || file.size > this.maxBytes) {
      throw new BadRequestException(`Your CV must be smaller than ${Math.round(this.maxBytes / 1024 / 1024)} MB.`);
    }
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Your CV must be uploaded as a PDF file.');
    }
    if (!this.matchesSignature(file.buffer, 'application/pdf')) {
      throw new BadRequestException('The CV file is not a valid PDF document.');
    }

    const originalName = file.originalname.replace(/[\u0000-\u001f]/g, '').slice(0, 180) || 'cv.pdf';
    const now = new Date();
    const key = `applications/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${randomUUID()}-cv.pdf`;
    const uploaded = await this.storage.upload(file.buffer, key, 'application/pdf');
    const checksum = createHash('sha256').update(file.buffer).digest('hex');

    return this.prisma.mediaAsset.create({
      data: {
        filename: key.split('/').pop() ?? key,
        originalName,
        key: uploaded.key,
        url: uploaded.url,
        provider: uploaded.provider as MediaProvider,
        mimeType: 'application/pdf',
        size: file.buffer.length,
        alt: 'Candidate CV',
        checksum,
        uploadedById: null,
      },
    });
  }

  async list(query: { page?: number; limit?: number; search?: string; type?: string }) {
    const { skip, take, page, limit } = paginate(query.page, query.limit);
    const where: Prisma.MediaAssetWhereInput = { deletedAt: null };
    if (query.search) {
      where.OR = [
        { originalName: { contains: query.search, mode: 'insensitive' } },
        { alt: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.type === 'image') where.mimeType = { startsWith: 'image/' };
    if (query.type === 'document') where.mimeType = 'application/pdf';
    const [items, total] = await this.prisma.$transaction([
      this.prisma.mediaAsset.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      this.prisma.mediaAsset.count({ where }),
    ]);
    return { data: items, meta: paginationMeta(total, page, limit) };
  }

  async get(id: string) {
    const media = await this.prisma.mediaAsset.findFirst({ where: { id, deletedAt: null } });
    if (!media) throw new NotFoundException('Media asset not found.');
    return media;
  }

  async update(id: string, data: { alt?: string; filename?: string }) {
    const media = await this.get(id);
    if (data.filename && data.filename !== media.filename) {
      throw new BadRequestException('Stored filenames cannot be changed. Update the alt text or upload a new file.');
    }
    return this.prisma.mediaAsset.update({
      where: { id },
      data: { alt: data.alt === undefined ? undefined : data.alt.trim().slice(0, 300) || null },
    });
  }

  async remove(id: string) {
    const media = await this.get(id);
    const [covers, gallery, applications, seo] = await this.prisma.$transaction([
      this.prisma.project.count({ where: { coverImageId: id } }),
      this.prisma.projectImage.count({ where: { mediaId: id } }),
      this.prisma.jobApplication.count({ where: { cvMediaId: id } }),
      this.prisma.seoMetadata.count({ where: { ogImageId: id } }),
    ]);
    if (covers + gallery + applications + seo > 0) {
      throw new BadRequestException('This file is in use. Remove it from the related content before deleting it.');
    }
    await this.storage.delete(media.key);
    await this.prisma.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } });
    return { message: 'Media file deleted.' };
  }

  async download(id: string): Promise<{ type: 'redirect'; url: string } | { type: 'buffer'; buffer: Buffer; filename: string; mimeType: string }> {
    const media = await this.get(id);
    if (this.storage.isS3) {
      const url = await this.storage.signedDownloadUrl(media.key);
      if (!url) throw new NotFoundException('The file is unavailable.');
      return { type: 'redirect', url };
    }
    const buffer = await this.storage.readLocal(media.key);
    if (!buffer) throw new NotFoundException('The file is unavailable.');
    return { type: 'buffer', buffer, filename: media.originalName, mimeType: media.mimeType };
  }

  private matchesSignature(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 12) return false;
    if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (mimeType === 'image/png') {
      return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }
    if (mimeType === 'image/webp') {
      return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    }
    if (mimeType === 'image/gif') {
      const header = buffer.toString('ascii', 0, 6);
      return header === 'GIF87a' || header === 'GIF89a';
    }
    if (mimeType === 'image/avif') {
      const brand = buffer.toString('ascii', 4, 12);
      return brand.includes('ftyp') && /avif|avis|mif1/i.test(brand);
    }
    if (mimeType === 'application/pdf') return buffer.toString('ascii', 0, 5) === '%PDF-';
    return false;
  }
}
