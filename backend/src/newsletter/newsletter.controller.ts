import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { NewsletterService } from './newsletter.service';
import { Permissions, Public } from '../common/decorators';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

class SubscribeDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

class TokenDto {
  @IsString()
  @MaxLength(512)
  token!: string;
}

class SubscriberQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['PENDING', 'CONFIRMED', 'UNSUBSCRIBED'])
  status?: string;
}

@ApiTags('Public — Newsletter')
@Controller('public/newsletter')
export class PublicNewsletterController {
  constructor(private readonly newsletter: NewsletterService) {}

  @Public()
  @Post('subscribe')
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  subscribe(@Body() dto: SubscribeDto) {
    return this.newsletter.subscribe({ ...dto, source: 'website' });
  }

  @Public()
  @Post('confirm')
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  confirm(@Body() dto: TokenDto) {
    return this.newsletter.confirm(dto.token);
  }

  @Public()
  @Post('unsubscribe')
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  unsubscribe(@Body() dto: TokenDto) {
    return this.newsletter.unsubscribe(dto.token);
  }
}

@ApiTags('Administration — Newsletter')
@ApiBearerAuth()
@Controller('newsletter')
export class NewsletterController {
  constructor(private readonly newsletter: NewsletterService) {}

  @Get('subscribers')
  @Permissions('newsletter:read')
  list(@Query() query: SubscriberQueryDto) {
    return this.newsletter.list(query);
  }

  @Get('subscribers/export')
  @Permissions('newsletter:read')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="beacon-subscribers.csv"')
  export(): Promise<string> {
    return this.newsletter.exportCsv();
  }

  @Delete('subscribers/:id')
  @Permissions('newsletter:write')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.newsletter.remove(id);
  }
}
