import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { MediaService } from './media.service';
import { Permissions, RawResponse } from '../common/decorators';
import { CurrentUser } from '../common/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

class MediaQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  type?: string;
}

class UpdateMediaDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  alt?: string;
}

@ApiTags('Administration — Media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get()
  @Permissions('media:read')
  list(@Query() query: MediaQueryDto) {
    return this.media.list(query);
  }

  @Post()
  @Permissions('media:write')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        alt: { type: 'string', maxLength: 300 },
      },
      required: ['file'],
    },
  })
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('alt') alt: string | undefined,
    @CurrentUser('id') userId: string,
  ) {
    return this.media.upload(file, alt, userId);
  }

  @Get(':id')
  @Permissions('media:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.get(id);
  }

  @Patch(':id')
  @Permissions('media:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMediaDto) {
    return this.media.update(id, dto);
  }

  @Get(':id/download')
  @Permissions('media:read')
  @RawResponse()
  async download(@Param('id', ParseUUIDPipe) id: string, @Res() response: Response) {
    const result = await this.media.download(id);
    if (result.type === 'redirect') {
      response.redirect(result.url);
      return;
    }
    const fallback = result.filename.replace(/[^\w.\- ]/g, '_');
    response.setHeader('Content-Type', result.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(result.filename)}`,
    );
    response.send(result.buffer);
  }

  @Delete(':id')
  @Permissions('media:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.remove(id);
  }
}
