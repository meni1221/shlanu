import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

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
}
