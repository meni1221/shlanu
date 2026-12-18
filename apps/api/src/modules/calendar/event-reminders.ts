/**
 * Pure reminder logic for calendar events, kept apart from the service so the
 * timing rules are unit-testable without a database.
 */

/** The reminder offsets a family can pick, in minutes before the event. */
export const REMINDER_OPTIONS_MINUTES = [15, 60, 1440] as const;

/**
 * How long after an event started a late reminder is still worth sending.
 * Past this the moment has gone; sending "in an hour" for yesterday's event
 * after a long outage would only confuse.
 */
export const REMINDER_GRACE_MS = 30 * 60_000;

export interface RemindableEvent {
  startsAt: Date;
  reminderMinutes: number | null;
  reminderSentAt: Date | null;
}

/** When the reminder for an event falls due, or null when there is none. */
export const reminderDueAt = (event: RemindableEvent): Date | null =>
  event.reminderMinutes === null
    ? null
    : new Date(event.startsAt.getTime() - event.reminderMinutes * 60_000);

/**
 * Whether the reminder should go out on this run: configured, not sent yet,
 * its moment has arrived, and the event has not long since started.
 */
export const isReminderDue = (event: RemindableEvent, now: Date): boolean => {
  if (event.reminderSentAt !== null) return false;
  const dueAt = reminderDueAt(event);
  if (dueAt === null || dueAt.getTime() > now.getTime()) return false;
  return event.startsAt.getTime() >= now.getTime() - REMINDER_GRACE_MS;
};

/** "בעוד שעה", "בעוד 15 דקות", "מחר" — how the reminder phrases the wait. */
export const reminderLeadLabel = (reminderMinutes: number): string => {
  if (reminderMinutes >= 1440) return 'מחר';
  if (reminderMinutes >= 60) return 'בעוד שעה';
  return `בעוד ${reminderMinutes} דקות`;
};

export interface ReminderMessageEvent extends RemindableEvent {
  title: string;
  location: string | null;
  isAllDay: boolean;
  timezone: string;
}

/** The Hebrew notification a family member receives for one event. */
export const buildReminderMessage = (
  event: ReminderMessageEvent,
): { title: string; message: string } => {
  const lead = reminderLeadLabel(event.reminderMinutes ?? 60);
  const time = event.isAllDay
    ? ''
    : ` בשעה ${new Intl.DateTimeFormat('he-IL', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: event.timezone,
      }).format(event.startsAt)}`;
  const place = event.location ? ` · ${event.location}` : '';
  return {
    title: `תזכורת: ${event.title}`,
    message: `${lead}${time}${place}`,
  };
};
