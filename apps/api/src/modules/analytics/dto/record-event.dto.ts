import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ANALYTICS_EVENTS, type AnalyticsEventName } from '../analytics-events';

export class RecordEventDto {
  @ApiProperty({ example: 'page_landing', enum: ANALYTICS_EVENTS })
  @IsIn(ANALYTICS_EVENTS, { message: 'שם האירוע אינו מוכר' })
  name!: AnalyticsEventName;
}
