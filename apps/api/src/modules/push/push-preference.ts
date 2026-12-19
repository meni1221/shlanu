import type { NotificationPreferences } from '../../database/notification-prefs';

/**
 * The in-app notification type → the switch on the settings screen.
 *
 * The settings page promises one switch per kind of update, so a push for a
 * kind the person turned off would make the switch a lie. A type that is not
 * listed here has no switch and is always delivered.
 */
export const PREFERENCE_BY_TYPE: Record<string, keyof NotificationPreferences> = {
  TASK_ASSIGNED: 'taskAssigned',
  TASK_DUE_SOON: 'taskDueSoon',
  EVENT_REMINDER: 'eventReminder',
  DAILY_DIGEST: 'dailyDigest',
  EXPENSE_ADDED: 'expenseAdded',
  BABY_LOG: 'babyLog',
  WEEKLY_SUMMARY: 'weeklySummary',
  MONTHLY_SUMMARY: 'monthlySummary',
};

/**
 * Whether a push for this notification type should be sent to a person with
 * these switches. A type without a switch — a one-off announcement, say — is
 * not something the person opted out of, so it is delivered.
 */
export const isPushEnabledFor = (
  notificationType: string | undefined,
  preferences: NotificationPreferences
): boolean => {
  if (!notificationType) return true;

  const preference = PREFERENCE_BY_TYPE[notificationType];
  return preference ? preferences[preference] : true;
};
