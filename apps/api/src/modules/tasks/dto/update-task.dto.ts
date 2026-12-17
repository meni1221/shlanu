import { IsString, IsOptional, IsIn, IsDateString, IsNotEmpty } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsRecordId } from '../../../validation/record-id';

export class UpdateTaskDto {
  @ApiPropertyOptional({ example: 'קניות שבועיות' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'נדרש שם למשימה' })
  title?: string;

  @ApiPropertyOptional({ example: 'לקנות מזון לשבוע' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ example: 'OPEN', enum: ['OPEN', 'IN_PROGRESS', 'COMPLETED'] })
  @IsOptional()
  @IsIn(['OPEN', 'IN_PROGRESS', 'COMPLETED'], { message: 'סטטוס לא תקין' })
  status?: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

  @ApiPropertyOptional({ example: 'HIGH', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] })
  @IsOptional()
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'], { message: 'עדיפות לא תקינה' })
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

  @ApiPropertyOptional({ example: 'בית' })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiPropertyOptional({ example: '2024-12-31T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  dueAt?: string | null;

  @ApiPropertyOptional({ example: 'cm4x9r0tq0000v8m7h2f6b1zq' })
  @IsOptional()
  @IsRecordId({ message: 'מזהה המשתמש שהוקצה אינו תקין' })
  assigneeUserId?: string | null;
}
