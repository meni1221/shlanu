import { IsEmail, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsRecordId } from '../../../validation/record-id';

export class CreateCaregiverInvitationDto {
  @ApiProperty({ example: 'cm4x9r0tq0000v8m7h2f6b1zq' })
  @IsRecordId({ message: 'מזהה פרופיל התינוק אינו תקין' })
  babyProfileId: string;

  @ApiPropertyOptional({ example: 'caregiver@example.com' })
  @IsOptional()
  @IsEmail({}, { message: 'כתובת אימייל לא תקינה' })
  email?: string;
}

export class AcceptCaregiverInvitationDto {
  @ApiProperty({ example: 'a1b2c3' })
  @IsString()
  token: string;
}
