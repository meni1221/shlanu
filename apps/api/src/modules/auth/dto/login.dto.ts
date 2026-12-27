import { IsEmail, IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: 'כתובת אימייל לא תקינה' })
  email: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @IsNotEmpty({ message: 'סיסמה נדרשת' })
  password: string;

  @ApiPropertyOptional({
    example: 'Asia/Jerusalem',
    description:
      'The device IANA timezone. Only the coarse country derived from it is kept, for aggregate operator statistics.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
