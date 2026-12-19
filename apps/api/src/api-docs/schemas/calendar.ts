// Calendar event and Google Calendar link shapes.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class CalendarEventDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.eventId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.eventTitle })
  title: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.eventDescription })
  description?: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.eveningAt })
  startsAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.eventEndsAt })
  endsAt: string;

  @ApiProperty({ example: false })
  isAllDay: boolean;

  @ApiProperty({ example: SCHEMA_EXAMPLES.timezone })
  timezone: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.home })
  location?: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.familyCategory })
  category?: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.eventSources, example: SCHEMA_EXAMPLES.eventSource })
  source: 'SHLANU' | 'GOOGLE';

  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  createdByUserId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}

export class GoogleCalendarStatusDto {
  @ApiProperty({
    example: true,
    description: SCHEMA_DESCRIPTIONS.googleConfigured,
  })
  configured: boolean;

  @ApiProperty({ example: true })
  connected: boolean;

  @ApiProperty({ example: true, description: SCHEMA_DESCRIPTIONS.googleCanManage })
  canManage: boolean;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.googleAccountEmail,
    nullable: true,
    type: String,
    description: SCHEMA_DESCRIPTIONS.googleAccountEmail,
  })
  accountEmail: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.googleCalendarId, nullable: true, type: String })
  calendarId: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.googleLastSyncedAt, nullable: true, type: String })
  lastSyncedAt: string | null;
}

export class GoogleCalendarSyncResultDto {
  @ApiProperty({ example: 2, description: SCHEMA_DESCRIPTIONS.googlePushed })
  pushed: number;

  @ApiProperty({ example: 3, description: SCHEMA_DESCRIPTIONS.googlePulled })
  pulled: number;

  @ApiProperty({ example: 1, description: SCHEMA_DESCRIPTIONS.googleUpdated })
  updated: number;

  @ApiProperty({ example: 1, description: SCHEMA_DESCRIPTIONS.googleDeleted })
  deleted: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.googleLastSyncedAt })
  lastSyncedAt: string;
}
