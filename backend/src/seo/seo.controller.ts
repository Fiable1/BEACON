import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SeoService } from './seo.service';
import { Permissions, Public } from '../common/decorators';
import { CreateRedirectDto, SeoQueryDto, UpdateRedirectDto } from './dto/seo.dto';

@ApiTags('Administration — SEO')
@ApiBearerAuth()
@Controller('seo')
export class SeoController {
  constructor(private readonly seo: SeoService) {}

  @Get('redirects')
  @Permissions('seo:read')
  listRedirects(@Query() query: SeoQueryDto) {
    return this.seo.listRedirects(query);
  }

  @Post('redirects')
  @Permissions('seo:write')
  createRedirect(@Body() dto: CreateRedirectDto) {
    return this.seo.createRedirect(dto);
  }

  @Patch('redirects/:id')
  @Permissions('seo:write')
  updateRedirect(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRedirectDto) {
    return this.seo.updateRedirect(id, dto);
  }

  @Delete('redirects/:id')
  @Permissions('seo:write')
  deleteRedirect(@Param('id', ParseUUIDPipe) id: string) {
    return this.seo.deleteRedirect(id);
  }
}

@ApiTags('Public — SEO')
@Controller('public/redirects')
export class PublicSeoController {
  constructor(private readonly seo: SeoService) {}

  @Public()
  @Get()
  redirects() {
    return this.seo.publicRedirects();
  }

  @Public()
  @Get('sitemap')
  sitemap() {
    return this.seo.sitemapEntries();
  }
}
