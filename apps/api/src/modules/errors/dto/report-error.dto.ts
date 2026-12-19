import { IsIn, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ANALYTICS_EVENTS } from '../../analytics/analytics-events';

/** Pages a browser error may be attributed to: the counted pages, plus other. */
export const ERROR_PAGES = [...ANALYTICS_EVENTS, 'page_other'] as const;

export type ErrorPage = (typeof ERROR_PAGES)[number];

export class ReportErrorDto {
  @ApiProperty({
    example: 'TypeError',
    description:
      'The error class name only. Messages and stacks are never accepted, so nothing personal can be stored with a count.',
  })
  @IsString({ message: 'שם השגיאה אינו תקין' })
  @MaxLength(64, { message: 'שם השגיאה ארוך מדי' })
  name!: string;

  @ApiProperty({ example: 'page_tasks', enum: ERROR_PAGES })
  @IsIn(ERROR_PAGES, { message: 'שם העמוד אינו מוכר' })
  page!: ErrorPage;
}
