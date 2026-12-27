import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * The `credential` Google Identity Services hands to the page after the user
 * picks an account: a signed JWT, not a password. It is verified server-side
 * against the project's client ID, so a forged value cannot create a session.
 */
export class GoogleLoginDto {
  @ApiProperty({ description: 'The ID token from Google Identity Services.' })
  @IsString()
  @MinLength(20, { message: 'אסימון Google חסר או קצר מדי' })
  @MaxLength(4096, { message: 'אסימון Google ארוך מדי' })
  credential: string;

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
