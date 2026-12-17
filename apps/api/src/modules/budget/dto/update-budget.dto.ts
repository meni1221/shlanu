import { IsString, IsOptional, IsNumber, IsIn, Length, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateBudgetDto {
  @ApiPropertyOptional({ example: 'תקציב מזון' })
  @IsOptional()
  @IsString()
  @Length(1, 60, { message: 'שם התקציב חייב להיות באורך 1-60 תווים' })
  name?: string;

  @ApiPropertyOptional({ example: 2500 })
  @IsOptional()
  @IsNumber({}, { message: 'סכום חייב להיות מספר תקין' })
  @Min(0, { message: 'סכום לא יכול להיות שלילי' })
  amount?: number;

  @ApiPropertyOptional({ example: 'ILS', enum: ['ILS', 'USD', 'EUR', 'GBP'] })
  @IsOptional()
  @IsIn(['ILS', 'USD', 'EUR', 'GBP'], { message: 'מטבע לא תקין' })
  currency?: 'ILS' | 'USD' | 'EUR' | 'GBP';

  @ApiPropertyOptional({ example: 'MONTHLY', enum: ['MONTHLY', 'YEARLY'] })
  @IsOptional()
  @IsIn(['MONTHLY', 'YEARLY'], { message: 'תדירות לא תקינה' })
  period?: 'MONTHLY' | 'YEARLY';

  @ApiPropertyOptional({
    example: '65f1c2a9b4d3e2a1c8f0a111',
    nullable: true,
    description: 'Optional family member this budget belongs to; null returns it to the shared budget.',
  })
  @IsOptional()
  @IsString()
  memberUserId?: string | null;
}
