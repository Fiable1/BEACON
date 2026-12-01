import { Module } from '@nestjs/common';
import {
  ApplicationsController,
  CareersController,
  PublicCareersController,
} from './careers.controller';
import { CareersService } from './careers.service';
import { ApplicationsService } from './applications.service';
import { SeoModule } from '../seo/seo.module';
import { MediaModule } from '../media/media.module';

@Module({
  imports: [SeoModule, MediaModule],
  controllers: [CareersController, ApplicationsController, PublicCareersController],
  providers: [CareersService, ApplicationsService],
  exports: [CareersService, ApplicationsService],
})
export class CareersModule {}
