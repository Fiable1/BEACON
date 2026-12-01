import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditLogsService } from './audit-logs.service';
import { Permissions } from '../common/decorators';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { IsOptional, IsString } from 'class-validator';

class AuditLogQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  actorId?: string;

  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}

@ApiTags('Administration — Audit logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  @Permissions('audit:read')
  list(@Query() query: AuditLogQueryDto) {
    return this.auditLogs.list(query);
  }
}
