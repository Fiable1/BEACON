import { ApiPropertyOptional } from '@nestjs/swagger';
import { RedirectType } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class SeoInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(70)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(320)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  canonicalUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  focusKeyword?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(70)
  ogTitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(320)
  ogDescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ogImageId?: string | null;

  @ApiPropertyOptional({ enum: ['summary', 'summary_large_image'] })
  @IsOptional()
  @IsString()
  twitterCard?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  robotsIndex?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  robotsFollow?: boolean;
}

export class CreateRedirectDto {
  @IsString()
  @MaxLength(500)
  fromPath!: string;

  @IsString()
  @MaxLength(500)
  toPath!: string;

  @IsOptional()
  @IsEnum(RedirectType)
  type?: RedirectType;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class UpdateRedirectDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  fromPath?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  toPath?: string;

  @IsOptional()
  @IsEnum(RedirectType)
  type?: RedirectType;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class SeoQueryDto {
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;
}
