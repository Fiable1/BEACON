import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { ContactController, PublicContactController } from './contact.controller';
import { ContactService } from './contact.service';

@Module({
  imports: [SettingsModule],
  controllers: [ContactController, PublicContactController],
  providers: [ContactService],
  exports: [ContactService],
})
export class ContactModule {}
