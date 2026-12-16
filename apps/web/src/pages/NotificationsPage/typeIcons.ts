import type { ComponentType } from 'react';
import {
  IconBell,
  IconCalendar,
  IconChecklist,
  IconCoin,
  IconInfoCircle,
  IconSunrise,
} from '@tabler/icons-react';
const TYPE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  TASK_ASSIGNED: IconChecklist,
  TASK_DUE_SOON: IconChecklist,
  EVENT_REMINDER: IconCalendar,
  DAILY_DIGEST: IconSunrise,
  EXPENSE_ADDED: IconCoin,
  WEEKLY_SUMMARY: IconInfoCircle,
};

/** Icon for a notification type, falling back to the plain bell. */
export const notificationIcon = (type: string): ComponentType<{ className?: string }> => {
  return TYPE_ICONS[type] ?? IconBell;
};
