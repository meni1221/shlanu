import { IsEmail, IsString, MinLength, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: 'כתובת אימייל לא תקינה' })
  email: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @MinLength(8, { message: 'סיסמה צריכה להכיל לפחות 8 תווים' })
  password: string;

  @ApiProperty({ example: 'ישראל ישראלי' })
  @IsString()
  @MinLength(2, { message: 'שם צריך להכיל לפחות 2 תווים' })
  displayName: string;

  @ApiPropertyOptional({ example: 'he', enum: ['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR'] })
  @IsOptional()
  @IsIn(['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR'], { message: 'שפה לא נתמכת' })
  preferredLocale?: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';
}
