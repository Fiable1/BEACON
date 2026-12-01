import { Module } from '@nestjs/common';
import { PublicServicesController, ServicesController } from './services.controller';
import { ServicesService } from './services.service';
import { SeoModule } from '../seo/seo.module';

@Module({
  imports: [SeoModule],
  controllers: [ServicesController, PublicServicesController],
  providers: [ServicesService],
  exports: [ServicesService],
})
export class ServicesModule {}
