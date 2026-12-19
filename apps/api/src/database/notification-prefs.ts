/** The switches, in the order the settings page shows them. */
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

/**
 * The notification switches, with the defaults the app assumes.
 *
 * In Mongo these defaults lived inside the subdocument schema, so a stored
 * document that predated a switch still answered in full. Postgres stores the
 * object as JSON, which has no schema: a row written before a switch existed
 * would otherwise return `undefined` and the settings page would render that
 * switch as off. Reading through this function keeps the old promise.
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  taskAssigned: true,
  taskDueSoon: true,
  eventReminder: true,
  dailyDigest: true,
  expenseAdded: true,
  babyLog: true,
  weeklySummary: true,
  monthlySummary: true,
};

export const withNotificationDefaults = (value: unknown): NotificationPreferences => {
  const stored =
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

  const preferences = { ...DEFAULT_NOTIFICATION_PREFERENCES };

  for (const key of Object.keys(preferences) as (keyof NotificationPreferences)[]) {
    const candidate = stored[key];
    if (typeof candidate === 'boolean') {
      preferences[key] = candidate;
    }
  }

  return preferences;
};
