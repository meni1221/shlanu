import { Type } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * The two keys a browser generates for one device.
 *
 * They are the client's half of the encrypted channel: the server can write a
 * message the push service will hold, but only this device can read it. Losing
 * them means the subscription has to be created again.
 */
export class PushKeysDto {
  @ApiProperty({ description: 'The device public key (Base64 URL).' })
  @IsString()
  @MinLength(16, { message: 'מפתח ההצפנה חסר' })
  @MaxLength(255)
  @Matches(/^[A-Za-z0-9_-]+={0,2}$/, { message: 'מפתח ההצפנה אינו תקין' })
  p256dh: string;

  @ApiProperty({ description: 'The device auth secret (Base64 URL).' })
  @IsString()
  @MinLength(8, { message: 'סוד האימות חסר' })
  @MaxLength(255)
  @Matches(/^[A-Za-z0-9_-]+={0,2}$/, { message: 'סוד האימות אינו תקין' })
  auth: string;
}

export class SubscribeDto {
  @ApiProperty({
    example: 'https://fcm.googleapis.com/fcm/send/f1Ab...',
    description: 'The push service URL the browser handed out for this device.',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(2048, { message: 'כתובת ה-push ארוכה מדי' })
  @Matches(/^https:\/\//, { message: 'כתובת ה-push חייבת להיות https' })
  endpoint: string;

  @ApiProperty({ type: PushKeysDto })
  @ValidateNested()
  @Type(() => PushKeysDto)
  keys: PushKeysDto;
}

/** Removing a device only needs the endpoint it was registered under. */
export class UnsubscribeDto {
  @ApiProperty({ example: 'https://fcm.googleapis.com/fcm/send/f1Ab...' })
  @IsString()
  @MinLength(20)
  @MaxLength(2048)
  endpoint: string;
}
