import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateShoppingItemDto {
  @ApiProperty({ example: 'חלב' })
  @IsString()
  @IsNotEmpty({ message: 'צריך לכתוב מה לקנות' })
  @MaxLength(120, { message: 'שם הפריט ארוך מדי' })
  name: string;

  @ApiPropertyOptional({ example: '2', description: 'Free text: "2", "חבילה", "קילו".' })
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'הכמות ארוכה מדי' })
  quantity?: string;
}
