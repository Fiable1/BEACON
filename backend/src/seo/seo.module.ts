import { Module } from '@nestjs/common';
import { PublicSeoController, SeoController } from './seo.controller';
import { SeoService } from './seo.service';

@Module({
  controllers: [SeoController, PublicSeoController],
  providers: [SeoService],
  exports: [SeoService],
})
export class SeoModule {}
