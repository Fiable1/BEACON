import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDefined, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';
import { SettingsService } from './settings.service';
import { Permissions, Public } from '../common/decorators';
import { CurrentUser } from '../common/current-user.decorator';

class SettingDto {
  @IsString()
  @Matches(/^[a-z0-9]+(\.[a-z0-9-]+)+$/i, { message: 'Use dot notation, e.g. organization.name.' })
  key!: string;

  @IsDefined()
  value!: unknown;

  @IsOptional()
  @IsString()
  group?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

class BulkSettingsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingDto)
  settings!: SettingDto[];
}

@ApiTags('Administration — Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Permissions('settings:read')
  list() {
    return this.settings.list();
  }

  @Put()
  @Permissions('settings:write')
  update(@Body() dto: BulkSettingsDto, @CurrentUser('email') email: string) {
    return this.settings.bulkUpsert(dto.settings, email);
  }

  @Delete(':key')
  @Permissions('settings:write')
  remove(@Param('key') key: string) {
    return this.settings.remove(key);
  }
}

@ApiTags('Public — Settings')
@Controller('public/settings')
export class PublicSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get()
  getPublic() {
    return this.settings.getPublic();
  }
}
