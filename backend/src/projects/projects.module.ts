import { Module } from '@nestjs/common';
import { PublicProjectsController, ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { SeoModule } from '../seo/seo.module';

@Module({
  imports: [SeoModule],
  controllers: [ProjectsController, PublicProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
