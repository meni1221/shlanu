// The envelope shapes every route can answer with.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_EXAMPLES } from '../constants';

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.notFoundMessage,
    description: SCHEMA_DESCRIPTIONS.errorMessage,
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.notFoundError })
  error?: string;
}

export class SuccessResponseDto {
  @ApiProperty({ example: true })
  success: boolean;
}
