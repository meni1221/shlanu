import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { AccountService } from './account.service';
import { ExportJobsService } from './export-jobs.service';
import { JobsController } from './jobs.controller';

@Module({
  controllers: [SettingsController, JobsController],
  providers: [SettingsService, AccountService, ExportJobsService],
  exports: [SettingsService],
})
export class SettingsModule {}
