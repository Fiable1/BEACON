import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { memoryStorage } from 'multer';
import { CareersService } from './careers.service';
import { ApplicationsService } from './applications.service';
import { Permissions, Public } from '../common/decorators';
import {
  ApplicationQueryDto,
  ApplyDto,
  CareerQueryDto,
  CreateCareerDto,
  UpdateApplicationDto,
  UpdateCareerDto,
} from './dto/careers.dto';

@ApiTags('Public — Careers')
@Public()
@Controller('public/careers')
export class PublicCareersController {
  constructor(
    private readonly careers: CareersService,
    private readonly applications: ApplicationsService,
  ) {}

  @Get()
  list() {
    return this.careers.listPublic();
  }

  @Post(':slug/apply')
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseInterceptors(
    FileInterceptor('cv', {
      storage: memoryStorage(),
      limits: { fileSize: 12 * 1024 * 1024, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['firstName', 'lastName', 'email', 'consent', 'cv'],
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        email: { type: 'string', format: 'email' },
        phone: { type: 'string' },
        location: { type: 'string' },
        portfolioUrl: { type: 'string' },
        linkedinUrl: { type: 'string' },
        coverLetter: { type: 'string' },
        consent: { type: 'boolean' },
        website: { type: 'string' },
        turnstileToken: { type: 'string' },
        cv: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Apply for a published vacancy with a PDF CV' })
  apply(
    @Param('slug') slug: string,
    @Body() dto: ApplyDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: Request,
  ) {
    const userAgent = typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : undefined;
    return this.applications.apply(slug, dto, file, request.ip, userAgent);
  }

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.careers.getPublic(slug);
  }
}

@ApiTags('Administration — Careers')
@ApiBearerAuth()
@Controller('careers')
export class CareersController {
  constructor(private readonly careers: CareersService) {}

  @Get()
  @Permissions('careers:read')
  list(@Query() query: CareerQueryDto) {
    return this.careers.listAdmin(query);
  }

  @Get(':id')
  @Permissions('careers:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.careers.getAdmin(id);
  }

  @Post()
  @Permissions('careers:write')
  create(@Body() dto: CreateCareerDto) {
    return this.careers.create(dto);
  }

  @Patch(':id')
  @Permissions('careers:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCareerDto) {
    return this.careers.update(id, dto);
  }

  @Post(':id/publish')
  @Permissions('careers:write')
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.careers.setStatus(id, 'PUBLISHED');
  }

  @Post(':id/close')
  @Permissions('careers:write')
  close(@Param('id', ParseUUIDPipe) id: string) {
    return this.careers.setStatus(id, 'CLOSED');
  }

  @Delete(':id')
  @Permissions('careers:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.careers.remove(id);
  }
}

@ApiTags('Administration — Applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  @Permissions('applications:read')
  list(@Query() query: ApplicationQueryDto) {
    return this.applications.list(query);
  }

  @Get('stats')
  @Permissions('applications:read')
  stats() {
    return this.applications.counts();
  }

  @Get('export')
  @Permissions('applications:read')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="beacon-applications.csv"')
  export(@Query() query: ApplicationQueryDto): Promise<string> {
    return this.applications.exportCsv(query);
  }

  @Get(':id')
  @Permissions('applications:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.applications.get(id);
  }

  @Patch(':id')
  @Permissions('applications:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateApplicationDto) {
    return this.applications.update(id, dto);
  }
}
