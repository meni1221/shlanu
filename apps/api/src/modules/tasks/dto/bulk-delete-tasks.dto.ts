import { ArrayMaxSize, ArrayNotEmpty, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsRecordId } from '../../../validation/record-id';

export class BulkDeleteTasksDto {
  @ApiProperty({
    example: ['cm4x9r0tq0000v8m7h2f6b1zq'],
    description: 'Ids of the tasks to delete. Only tasks of the current family are removed.',
    type: [String],
  })
  @IsArray({ message: 'יש לבחור משימות למחיקה' })
  @ArrayNotEmpty({ message: 'יש לבחור לפחות משימה אחת למחיקה' })
  @ArrayMaxSize(100, { message: 'אפשר למחוק עד 100 משימות בבת אחת' })
  @IsRecordId({ each: true, message: 'מזהה משימה לא תקין' })
  ids: string[];
}
