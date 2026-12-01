import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ContactService } from './contact.service';
import { Permissions, Public } from '../common/decorators';
import { CurrentUser } from '../common/current-user.decorator';
import {
  AddEnquiryNoteDto,
  CreateEnquiryDto,
  EnquiryQueryDto,
  UpdateEnquiryDto,
} from './dto/contact.dto';

@ApiTags('Public — Contact')
@Controller('public/contact')
export class PublicContactController {
  constructor(private readonly contact: ContactService) {}

  @Public()
  @Post('enquiries')
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({ summary: 'Submit a project enquiry' })
  create(@Body() dto: CreateEnquiryDto, @Req() request: Request) {
    const userAgent = typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : undefined;
    return this.contact.create(dto, request.ip, userAgent);
  }
}

@ApiTags('Administration — Enquiries')
@ApiBearerAuth()
@Controller('enquiries')
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Get()
  @Permissions('enquiries:read')
  list(@Query() query: EnquiryQueryDto) {
    return this.contact.list(query);
  }

  @Get('stats')
  @Permissions('enquiries:read')
  stats() {
    return this.contact.counts();
  }

  @Get('export')
  @Permissions('enquiries:read')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="beacon-enquiries.csv"')
  async export(@Query() query: EnquiryQueryDto): Promise<string> {
    return this.contact.exportCsv(query);
  }

  @Get(':id')
  @Permissions('enquiries:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.contact.get(id);
  }

  @Patch(':id')
  @Permissions('enquiries:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEnquiryDto) {
    return this.contact.update(id, dto);
  }

  @Post(':id/notes')
  @Permissions('enquiries:write')
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddEnquiryNoteDto,
    @CurrentUser('id') authorId: string,
  ) {
    return this.contact.addNote(id, dto, authorId);
  }
}
