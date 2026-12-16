import { Transform } from 'class-transformer';
import { IsIn, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type { CategoryKind } from '@shlanu/shared-types';

export class AddCategoryDto {
  @ApiProperty({ enum: ['task', 'event', 'expense'] })
  @IsIn(['task', 'event', 'expense'], { message: 'סוג קטגוריה לא תקין' })
  kind: CategoryKind;

  @ApiProperty({ example: 'גינון' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 30, { message: 'שם הקטגוריה חייב להכיל בין תו אחד ל-30 תווים' })
  name: string;
}
