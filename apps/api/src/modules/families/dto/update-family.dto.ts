import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateFamilyDto {
  @ApiPropertyOptional({ example: 'משפחת ישראלי' })
  @IsOptional()
  @IsString()
  @Length(2, 60, { message: 'שם המשפחה חייב להכיל בין 2 ל-60 תווים' })
  name?: string;

  @ApiPropertyOptional({ example: 'ILS', enum: ['ILS', 'USD', 'EUR', 'GBP'] })
  @IsOptional()
  @IsIn(['ILS', 'USD', 'EUR', 'GBP'], { message: 'מטבע לא תקין' })
  defaultCurrency?: 'ILS' | 'USD' | 'EUR' | 'GBP';

  @ApiPropertyOptional({ example: 'he', enum: ['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR'] })
  @IsOptional()
  @IsIn(['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR'], { message: 'שפה לא תקינה' })
  defaultLocale?: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';

  @ApiPropertyOptional({ example: 'Asia/Jerusalem' })
  @IsOptional()
  @IsString()
  @Length(1, 80, { message: 'אזור זמן לא תקין' })
  timezone?: string;
}
