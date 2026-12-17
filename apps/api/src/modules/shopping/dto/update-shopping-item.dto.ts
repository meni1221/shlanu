import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateShoppingItemDto {
  @ApiPropertyOptional({ example: 'חלב 3%' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'צריך לכתוב מה לקנות' })
  @MaxLength(120, { message: 'שם הפריט ארוך מדי' })
  name?: string;

  @ApiPropertyOptional({ example: '2', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'הכמות ארוכה מדי' })
  quantity?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'מצב הקנייה אינו תקין' })
  isBought?: boolean;
}
