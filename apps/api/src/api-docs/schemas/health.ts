// Health-check shape.

import { ApiProperty } from '@nestjs/swagger';
import { SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class HealthDto {
  @ApiProperty({ enum: SCHEMA_ENUMS.healthStatuses, example: SCHEMA_EXAMPLES.healthStatus })
  status: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  timestamp: string;

  @ApiProperty({ example: 123 })
  uptimeSeconds: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.healthServices })
  services: { database: string };
}
