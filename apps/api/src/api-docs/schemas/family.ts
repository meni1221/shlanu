// Family, membership and invitation shapes.

import { ApiProperty } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class FamilyDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyName })
  name: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.locales, example: SCHEMA_EXAMPLES.locale })
  defaultLocale: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';

  @ApiProperty({ enum: SCHEMA_ENUMS.currencies, example: SCHEMA_EXAMPLES.currency })
  defaultCurrency: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.timezone })
  timezone: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}

export class FamilySummaryDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyName })
  name: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.roles, example: SCHEMA_EXAMPLES.ownerRole })
  role: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.currencies, example: SCHEMA_EXAMPLES.currency })
  defaultCurrency: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.timezone })
  timezone: string;
}

export class CurrentFamilyDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyName })
  name: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.currency })
  defaultCurrency: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.locale })
  defaultLocale: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.timezone })
  timezone: string;

  @ApiProperty({ example: 2 })
  memberCount: number;
}

export class FamilyMemberDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userName })
  displayName: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userEmail })
  email: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.roles, example: SCHEMA_EXAMPLES.ownerRole })
  role: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  joinedAt: string;

  @ApiProperty({ example: true, description: SCHEMA_DESCRIPTIONS.isYou })
  isYou: boolean;
}

export class FamilyInvitationDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.invitationId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.inviteeEmail, nullable: true })
  email: string | null;

  @ApiProperty({ enum: ['EMAIL', 'QR'], example: 'EMAIL' })
  channel: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.roles, example: SCHEMA_EXAMPLES.memberRole })
  role: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.invitationStatuses, example: SCHEMA_EXAMPLES.invitationStatus })
  status: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.invitationExpiresAt })
  expiresAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;
}

export class InvitationCreatedDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.invitationId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.inviteeEmail, nullable: true })
  email: string | null;

  @ApiProperty({ enum: ['EMAIL', 'QR'], example: 'QR' })
  channel: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.roles, example: SCHEMA_EXAMPLES.memberRole })
  role: string;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.inviteUrl,
    description: SCHEMA_DESCRIPTIONS.inviteUrl,
  })
  inviteUrl: string;

  @ApiProperty({
    example: true,
    description: SCHEMA_DESCRIPTIONS.emailSent,
  })
  emailSent: boolean;

  @ApiProperty({ example: SCHEMA_EXAMPLES.invitationExpiresAt })
  expiresAt: string;
}

export class InvitationPreviewDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.inviteeEmail, description: SCHEMA_DESCRIPTIONS.inviteeEmail, nullable: true })
  email: string | null;

  @ApiProperty({ enum: ['EMAIL', 'QR'], example: 'QR' })
  channel: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.inviteFamilyName })
  familyName: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.roles, example: SCHEMA_EXAMPLES.memberRole })
  role: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.invitationStatuses, example: SCHEMA_EXAMPLES.invitationStatus })
  status: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.invitationExpiresAt })
  expiresAt: string;
}

export class AcceptInvitationResultDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;
}
