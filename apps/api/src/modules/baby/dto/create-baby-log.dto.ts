import { IsString, IsOptional, IsDateString, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsRecordId } from '../../../validation/record-id';

export class CreateBabyLogDto {
  @ApiProperty({ example: 'FEEDING', enum: ['FEEDING', 'SLEEP', 'DIAPER', 'NOTE'] })
  @IsString()
  @IsIn(['FEEDING', 'SLEEP', 'DIAPER', 'NOTE'], { message: 'סוג לוג לא תקין' })
  type: 'FEEDING' | 'SLEEP' | 'DIAPER' | 'NOTE';

  @ApiPropertyOptional({ example: 'cm4x9r0tq0000v8m7h2f6b1zq' })
  @IsOptional()
  @IsRecordId({ message: 'מזהה פרופיל התינוק אינו תקין' })
  babyProfileId?: string;

  @ApiProperty({ example: '2024-12-25T10:00:00Z' })
  @IsDateString()
  occurredAt: string;

  @ApiPropertyOptional({ example: '2024-12-25T11:00:00Z' })
  @IsOptional()
  @IsDateString()
  endedAt?: string;

  @ApiPropertyOptional({ example: 'הנקה משני הצדדים' })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({ example: { amount: 120, unit: 'ml' } })
  @IsOptional()
  details?: Record<string, unknown>;
}
