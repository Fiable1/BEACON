import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { Permissions } from '../common/decorators';
import { CurrentUser } from '../common/current-user.decorator';
import { AdminResetPasswordDto, CreateUserDto, UpdateUserDto, UserQueryDto } from './dto/users.dto';

@ApiTags('Administration — Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Permissions('users:read')
  @ApiOperation({ summary: 'List administrator accounts' })
  list(@Query() query: UserQueryDto) {
    return this.users.list(query);
  }

  @Get(':id')
  @Permissions('users:read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  @Post()
  @Permissions('users:write')
  @ApiOperation({ summary: 'Create an administrator account' })
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @Permissions('users:write')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.users.update(id, dto, actorId);
  }

  @Post(':id/reset-password')
  @Permissions('users:write')
  resetPassword(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminResetPasswordDto) {
    return this.users.resetPassword(id, dto);
  }

  @Delete(':id')
  @Permissions('users:write')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.users.remove(id, actorId);
  }
}
