import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PagesService } from './pages.service';
import { Permissions, Public } from '../common/decorators';
import { CreatePageDto, PageQueryDto, UpdatePageDto } from './dto/pages.dto';

@ApiTags('Administration — Pages')
@ApiBearerAuth()
@Controller('pages')
export class PagesController {
  constructor(private readonly pages: PagesService) {}

  @Get()
  @Permissions('content:read')
  list(@Query() query: PageQueryDto) {
    return this.pages.list(query);
  }

  @Get(':id')
  @Permissions('content:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.getAdmin(id);
  }

  @Post()
  @Permissions('content:write')
  create(@Body() dto: CreatePageDto) {
    return this.pages.create(dto);
  }

  @Patch(':id')
  @Permissions('content:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePageDto) {
    return this.pages.update(id, dto);
  }

  @Post(':id/publish')
  @Permissions('content:publish')
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.setStatus(id, 'PUBLISHED');
  }

  @Post(':id/unpublish')
  @Permissions('content:publish')
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.setStatus(id, 'DRAFT');
  }

  @Delete(':id')
  @Permissions('content:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.pages.remove(id);
  }
}

@ApiTags('Public — Pages')
@Public()
@Controller('public/pages')
export class PublicPagesController {
  constructor(private readonly pages: PagesService) {}

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.pages.getPublic(slug);
  }
}
