// Profile and notification-preference shapes.

import { ApiProperty } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class NotificationPreferencesDto {
  @ApiProperty({ example: true })
  taskAssigned: boolean;

  @ApiProperty({ example: true })
  taskDueSoon: boolean;

  @ApiProperty({ example: true })
  eventReminder: boolean;

  @ApiProperty({ example: true, description: SCHEMA_DESCRIPTIONS.dailyDigest })
  dailyDigest: boolean;

  @ApiProperty({ example: true })
  expenseAdded: boolean;

  @ApiProperty({ example: true })
  babyLog: boolean;

  @ApiProperty({ example: true })
  weeklySummary: boolean;

  @ApiProperty({ example: true, description: SCHEMA_DESCRIPTIONS.monthlySummary })
  monthlySummary: boolean;
}

export class UserProfileDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userEmail })
  email: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userName })
  displayName: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.locales, example: SCHEMA_EXAMPLES.locale })
  preferredLocale: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';

  @ApiProperty({ example: SCHEMA_EXAMPLES.timezone })
  timezone: string;

  @ApiProperty({ type: NotificationPreferencesDto })
  notificationPreferences: NotificationPreferencesDto;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;
}

export class DeleteProfileResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 12, description: SCHEMA_DESCRIPTIONS.deletedLogs })
  deletedLogs: number;
}
