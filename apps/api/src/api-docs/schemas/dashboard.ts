// The dashboard aggregate, composed of the domain shapes.

import { ApiProperty } from '@nestjs/swagger';
import { SCHEMA_EXAMPLES } from '../constants';
import { BabyLogDto, BabyProfileDto } from './baby';
import { CalendarEventDto } from './calendar';
import { ExpenseDto } from './budget';
import { NotificationDto } from './notifications';
import { TaskDto } from './tasks';

export class DashboardTasksDto {
  @ApiProperty({ type: [TaskDto] })
  today: TaskDto[];

  @ApiProperty({ type: [TaskDto] })
  overdue: TaskDto[];

  @ApiProperty({ type: [TaskDto] })
  upcoming: TaskDto[];
}

export class DashboardEventsDto {
  @ApiProperty({ type: [CalendarEventDto] })
  today: CalendarEventDto[];

  @ApiProperty({ type: [CalendarEventDto] })
  upcoming: CalendarEventDto[];
}

export class DashboardBabyDto {
  @ApiProperty({ type: [BabyLogDto] })
  recent: BabyLogDto[];

  @ApiProperty({ type: [BabyProfileDto] })
  profiles: BabyProfileDto[];
}

export class DashboardBudgetDto {
  @ApiProperty({ example: 2030 })
  monthlyExpenses: number;

  @ApiProperty({ example: 15000 })
  budgetAmount: number;

  @ApiProperty({ example: 12970 })
  remaining: number;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.categoryBreakdown,
    type: 'object',
    additionalProperties: { type: 'number' },
  })
  categoryBreakdown: Record<string, number>;

  @ApiProperty({ type: [ExpenseDto] })
  recentExpenses: ExpenseDto[];
}

export class DashboardNotificationsDto {
  @ApiProperty({ type: [NotificationDto] })
  unread: NotificationDto[];

  @ApiProperty({ example: 1 })
  unreadCount: number;
}

export class DashboardDto {
  @ApiProperty({ type: DashboardTasksDto })
  tasks: DashboardTasksDto;

  @ApiProperty({ type: DashboardEventsDto })
  events: DashboardEventsDto;

  @ApiProperty({ type: DashboardBabyDto })
  babyLogs: DashboardBabyDto;

  @ApiProperty({ type: DashboardBudgetDto })
  budget: DashboardBudgetDto;

  @ApiProperty({ type: DashboardNotificationsDto })
  notifications: DashboardNotificationsDto;
}
