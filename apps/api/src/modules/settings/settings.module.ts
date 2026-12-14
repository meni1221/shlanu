import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { AccountService } from './account.service';

@Module({
  controllers: [SettingsController],
  providers: [SettingsService, AccountService],
})
export class SettingsModule {}
