// Notification and web-push shapes.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class NotificationDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.notificationId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  recipientUserId: string;

  @ApiProperty({
    enum: SCHEMA_ENUMS.notificationTypes,
    example: SCHEMA_EXAMPLES.notificationType,
  })
  type: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.notificationTitle })
  title: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.notificationMessage })
  message: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.relatedEntityType })
  relatedEntityType?: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.taskId })
  relatedEntityId?: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  readAt?: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 })
  count: number;
}

export class MarkAllReadDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 4 })
  updated: number;
}

/** Whether the server can push, and the public key the browser subscribes with. */
export class PushConfigDto {
  @ApiProperty({
    example: true,
    description: SCHEMA_DESCRIPTIONS.pushEnabled,
  })
  enabled: boolean;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.vapidPublicKey,
    nullable: true,
    type: String,
    description: SCHEMA_DESCRIPTIONS.pushPublicKey,
  })
  publicKey: string | null;
}

/** The answer to subscribing, unsubscribing or sending a test. */
export class PushActionResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({
    example: 1,
    required: false,
    description: SCHEMA_DESCRIPTIONS.pushRemoved,
  })
  removed?: number;
}
