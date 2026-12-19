// Shopping-list item shape.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_EXAMPLES } from '../constants';

export class ShoppingItemDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.babyLogId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.shoppingItemName })
  name: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.shoppingQuantity, nullable: true })
  quantity?: string | null;

  @ApiProperty({ example: false })
  isBought: boolean;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.eveningAt, nullable: true })
  boughtAt?: string | null;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.userId, nullable: true })
  createdByUserId?: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}
