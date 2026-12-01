import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { PermissionsService } from './permissions.service';
import { Permissions } from '../common/decorators';
import { CreateRoleDto, UpdateRoleDto } from '../users/dto/users.dto';

@ApiTags('Administration — Roles & permissions')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(
    private readonly roles: RolesService,
    private readonly permissions: PermissionsService,
  ) {}

  @Get()
  @Permissions('roles:read')
  list() {
    return this.roles.list();
  }

  @Get('permissions/catalog')
  @Permissions('roles:read')
  @ApiOperation({ summary: 'List every permission available for assignment' })
  catalog() {
    return this.permissions.list();
  }

  @Get(':id')
  @Permissions('roles:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.get(id);
  }

  @Post()
  @Permissions('roles:write')
  create(@Body() dto: CreateRoleDto) {
    return this.roles.create(dto);
  }

  @Patch(':id')
  @Permissions('roles:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete(':id')
  @Permissions('roles:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.remove(id);
  }
}
