import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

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
}
