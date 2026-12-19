// Daily-digest preview and run shapes.

import { ApiProperty } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_EXAMPLES } from '../constants';

export class DigestMessageDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.digestTitle })
  title: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.digestMessage })
  message: string;
}

export class DigestRunStatsDto {
  @ApiProperty({
    example: SCHEMA_EXAMPLES.digestSkipped,
    description: SCHEMA_DESCRIPTIONS.digestSkipped,
  })
  skipped: {
    outsideHour: number;
    disabled: number;
    alreadySent: number;
    nothingToday: number;
  };

  @ApiProperty({ example: 7, description: SCHEMA_DESCRIPTIONS.digestHour })
  hour: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.digestCheckedAt })
  checkedAt: string;
}

export class DigestRunDto extends DigestRunStatsDto {
  @ApiProperty({ example: 3 })
  sent: number;

  @ApiProperty({ example: 0 })
  failed: number;
}

export class DigestPreviewDto {
  @ApiProperty({ type: DigestMessageDto, nullable: true })
  data: DigestMessageDto | null;
}
