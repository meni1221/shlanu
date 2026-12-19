// The dashboard aggregate.

import type { BabyLog, BabyProfile } from './baby';
import type { CalendarEvent } from './calendar';
import type { Notification } from './notifications';
import type { Task } from './tasks';

export interface DashboardData {
  tasks: {
    today: Task[];
    overdue: Task[];
    upcoming: Task[];
  };
  events: {
    today: CalendarEvent[];
    upcoming: CalendarEvent[];
  };
  babyLogs: {
    recent: BabyLog[];
    profiles: BabyProfile[];
  };
  budget: {
    monthlyExpenses: number;
    budgetAmount: number;
    remaining: number;
    categoryBreakdown: Record<string, number>;
  };
  notifications: {
    unread: Notification[];
    unreadCount: number;
  };
}
