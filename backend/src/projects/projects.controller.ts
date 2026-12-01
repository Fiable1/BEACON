import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { Permissions, Public } from '../common/decorators';
import {
  CreateCategoryDto,
  CreateProjectDto,
  ProjectQueryDto,
  PublicProjectQueryDto,
  UpdateCategoryDto,
  UpdateProjectDto,
} from './dto/projects.dto';

@ApiTags('Administration — Projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @Permissions('projects:read')
  list(@Query() query: ProjectQueryDto) {
    return this.projects.listAdmin(query);
  }

  @Get('categories')
  @Permissions('projects:read')
  categories() {
    return this.projects.listCategoriesAdmin();
  }

  @Post('categories')
  @Permissions('projects:write')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.projects.createCategory(dto);
  }

  @Patch('categories/:id')
  @Permissions('projects:write')
  updateCategory(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.projects.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @Permissions('projects:write')
  deleteCategory(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.deleteCategory(id);
  }

  @Get(':id')
  @Permissions('projects:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.getAdmin(id);
  }

  @Post()
  @Permissions('projects:write')
  create(@Body() dto: CreateProjectDto) {
    return this.projects.create(dto);
  }

  @Patch(':id')
  @Permissions('projects:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProjectDto) {
    return this.projects.update(id, dto);
  }

  @Post(':id/publish')
  @Permissions('content:publish')
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.setStatus(id, 'PUBLISHED');
  }

  @Post(':id/unpublish')
  @Permissions('content:publish')
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.setStatus(id, 'DRAFT');
  }

  @Delete(':id')
  @Permissions('projects:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.remove(id);
  }
}

@ApiTags('Public — Projects')
@Public()
@Controller('public/projects')
export class PublicProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(@Query() query: PublicProjectQueryDto) {
    return this.projects.listPublic(query);
  }

  @Get('categories')
  categories() {
    return this.projects.listCategoriesPublic();
  }

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.projects.getPublic(slug);
  }
}
