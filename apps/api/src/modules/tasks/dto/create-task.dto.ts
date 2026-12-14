import { IsString, IsOptional, IsIn, IsDateString, IsNotEmpty } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsRecordId } from '../../../validation/record-id';

export class CreateTaskDto {
  @ApiProperty({ example: 'קניות שבועיות' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'לקנות מזון לשבוע' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'MEDIUM', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] })
  @IsOptional()
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'], { message: 'עדיפות לא תקינה' })
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

  @ApiPropertyOptional({ example: 'בית' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: '2024-12-31T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @ApiPropertyOptional({ example: 'cm4x9r0tq0000v8m7h2f6b1zq' })
  @IsOptional()
  @IsRecordId({ message: 'מזהה המשתמש שהוקצה אינו תקין' })
  assigneeUserId?: string;
}
