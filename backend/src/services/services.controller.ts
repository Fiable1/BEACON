import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ServicesService } from './services.service';
import { Permissions, Public } from '../common/decorators';
import { CreateServiceDto, ReorderDto, ServiceQueryDto, UpdateServiceDto } from './dto/services.dto';

@ApiTags('Administration — Services')
@ApiBearerAuth()
@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  @Permissions('services:read')
  list(@Query() query: ServiceQueryDto) {
    return this.services.listAdmin(query);
  }

  @Patch('reorder')
  @Permissions('services:write')
  reorder(@Body() dto: ReorderDto) {
    return this.services.reorder(dto);
  }

  @Get(':id')
  @Permissions('services:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.services.getAdmin(id);
  }

  @Post()
  @Permissions('services:write')
  create(@Body() dto: CreateServiceDto) {
    return this.services.create(dto);
  }

  @Patch(':id')
  @Permissions('services:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceDto) {
    return this.services.update(id, dto);
  }

  @Post(':id/publish')
  @Permissions('content:publish')
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.services.setStatus(id, 'PUBLISHED');
  }

  @Post(':id/unpublish')
  @Permissions('content:publish')
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.services.setStatus(id, 'DRAFT');
  }

  @Delete(':id')
  @Permissions('services:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.services.remove(id);
  }
}

@ApiTags('Public — Services')
@Public()
@Controller('public/services')
export class PublicServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  list() {
    return this.services.listPublic();
  }

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.services.getPublic(slug);
  }
}
