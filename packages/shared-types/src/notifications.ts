// Notification kinds, preferences and delivered notifications.

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_DUE_SOON'
  | 'EVENT_REMINDER'
  | 'DAILY_DIGEST'
  | 'EXPENSE_ADDED'
  | 'WEEKLY_SUMMARY'
  | 'INVITATION'
  | 'SYSTEM';

/** Which notifications a member wants to receive. */
export interface NotificationPreferences {
  taskAssigned: boolean;
  taskDueSoon: boolean;
  eventReminder: boolean;
  dailyDigest: boolean;
  expenseAdded: boolean;
  babyLog: boolean;
  weeklySummary: boolean;
  monthlySummary: boolean;
}

export interface Notification {
  id: string;
  familyId: string;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  readAt?: string;
  createdAt: string;
}
