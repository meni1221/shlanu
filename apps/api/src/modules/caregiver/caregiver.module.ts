import { Module } from '@nestjs/common';
import { CaregiverController } from './caregiver.controller';
import { CaregiverService } from './caregiver.service';
import { BabyModule } from '../baby/baby.module';

@Module({
  imports: [BabyModule],
  controllers: [CaregiverController],
  providers: [CaregiverService],
})
export class CaregiverModule {}
