// Calendar events and the Google Calendar link.

export interface CalendarEvent {
  id: string;
  familyId: string;
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  isAllDay: boolean;
  timezone: string;
  location?: string;
  category?: string;
  /** Minutes before the event to remind the family; null means no reminder. */
  reminderMinutes?: number | null;
  source?: 'SHLANU' | 'GOOGLE';
  /** True when the event is mirrored in the connected Google calendar, so deleting it here deletes it there too. */
  syncedToGoogle?: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

/** `GET /api/v1/calendar/google/status`. */
export interface GoogleCalendarStatus {
  configured: boolean;
  connected: boolean;
  canManage: boolean;
  accountEmail: string | null;
  calendarId: string | null;
  lastSyncedAt: string | null;
}

/** `POST /api/v1/calendar/google/sync`. */
export interface GoogleCalendarSyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  lastSyncedAt: string;
}
