import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * The one-time authorization code Google Identity Services hands to the
 * register page after the consent screen. The server exchanges it for tokens;
 * the calendar scope is optional there, so a user who declines it still gets
 * an account, just without a connected calendar.
 */
export class GoogleCodeDto {
  @ApiProperty({ description: 'The authorization code from Google Identity Services.' })
  @IsString()
  @MinLength(10, { message: 'קוד Google חסר או קצר מדי' })
  @MaxLength(2048, { message: 'קוד Google ארוך מדי' })
  code: string;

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
