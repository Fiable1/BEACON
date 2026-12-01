import { Module } from '@nestjs/common';
import { PagesController, PublicPagesController } from './pages.controller';
import { PagesService } from './pages.service';
import { SeoModule } from '../seo/seo.module';

@Module({
  imports: [SeoModule],
  controllers: [PagesController, PublicPagesController],
  providers: [PagesService],
  exports: [PagesService],
})
export class PagesModule {}
