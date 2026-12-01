import { Module } from '@nestjs/common';
import { AnalyticsController, PublicAnalyticsController } from './analytics.controller';

@Module({
  controllers: [AnalyticsController, PublicAnalyticsController],
})
export class AnalyticsModule {}
