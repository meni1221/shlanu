import type { CalendarEvent } from '@prisma/client';
import { GOOGLE_UNTITLED_EVENT_TITLE } from './google-calendar.constants';
import type { GoogleEvent, MappedGoogleEvent } from './google-calendar.types';

/** Pure translation between local calendar rows and Google event payloads. */

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const dateOnly = (value: Date): string => value.toISOString().slice(0, 10);

/** The Google Calendar API body for one local event. */
export const toGoogleEvent = (event: CalendarEvent) => {
  const allDayStart = dateOnly(event.startsAt);
  let allDayEnd = dateOnly(event.endsAt);
  if (event.isAllDay && allDayEnd <= allDayStart) {
    allDayEnd = dateOnly(new Date(event.startsAt.getTime() + 24 * 60 * 60 * 1000));
  }

  return {
    summary: event.title,
    description: event.description ?? undefined,
    location: event.location ?? undefined,
    start: event.isAllDay
      ? { date: allDayStart }
      : { dateTime: event.startsAt.toISOString(), timeZone: event.timezone },
    end: event.isAllDay
      ? { date: allDayEnd }
      : { dateTime: event.endsAt.toISOString(), timeZone: event.timezone },
    extendedProperties: { private: { shlanuEventId: event.id } },
  };
};

/** A Google event as local columns, or null when it has no usable start. */
export const mapGoogleEvent = (
  item: GoogleEvent,
  fallbackTimeZone: string
): MappedGoogleEvent | null => {
  const start = item.start;
  if (!start?.date && !start?.dateTime) return null;

  const allDay = Boolean(start.date);
  const startsAt = allDay ? new Date(`${start.date}T00:00:00.000Z`) : new Date(start.dateTime ?? '');
  if (Number.isNaN(startsAt.getTime())) return null;

  const endDate = item.end?.date ? new Date(`${item.end.date}T00:00:00.000Z`) : null;
  const endDateTime = item.end?.dateTime ? new Date(item.end.dateTime) : null;
  let endsAt = endDate ?? endDateTime ?? new Date(startsAt.getTime() + (allDay ? DAY_MS : HOUR_MS));
  if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() < startsAt.getTime()) {
    endsAt = new Date(startsAt.getTime() + (allDay ? DAY_MS : HOUR_MS));
  }

  return {
    title: item.summary?.trim() || GOOGLE_UNTITLED_EVENT_TITLE,
    description: item.description ?? null,
    location: item.location ?? null,
    startsAt,
    endsAt,
    isAllDay: allDay,
    timezone: start.timeZone ?? fallbackTimeZone,
  };
};
