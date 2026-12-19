// Baby profile and activity-log shapes.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class BabyProfileDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.babyProfileId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.babyName })
  displayName: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.babyDateOfBirth })
  dateOfBirth?: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.babyColors, example: SCHEMA_EXAMPLES.babyColor })
  color: string;

  @ApiProperty({ example: true })
  trackingEnabled: boolean;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}

export class BabyLogDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.babyLogId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.babyProfileId })
  babyProfileId: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.babyLogTypes, example: SCHEMA_EXAMPLES.babyLogType })
  type: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.babyLogAt })
  occurredAt: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.babyLogEndedAt })
  endedAt?: string;

  @ApiPropertyOptional({
    example: SCHEMA_EXAMPLES.babyLogDetails,
    type: 'object',
    additionalProperties: true,
  })
  details?: Record<string, unknown>;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.babyLogNote })
  note?: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  createdByUserId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.babyLogAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.babyLogAt })
  updatedAt: string;
}
