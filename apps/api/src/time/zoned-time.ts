/**
 * Calendar arithmetic in a family's timezone.
 *
 * Timestamps are stored in UTC, but "today" and "seven in the morning" are
 * questions about the clock on the wall where the family lives. `Intl` answers
 * what that clock reads at an instant; the offset it implies turns a wall-clock
 * date back into the UTC instant the database stores.
 *
 * Both the budget cycle and the morning digest ask those questions, so the
 * arithmetic lives here once.
 */

export const DEFAULT_TIME_ZONE = 'Asia/Jerusalem';

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
  const existing = formatters.get(timeZone);
  if (existing) return existing;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  formatters.set(timeZone, formatter);
  return formatter;
};

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** What the wall clock in `timeZone` reads at that instant. */
export const zonedParts = (date: Date, timeZone: string): ZonedParts => {
  const values: Record<string, string> = {};

  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  // Some ICU builds print midnight as hour 24 of the previous day.
  const hour = Number(values.hour) % 24;

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour,
    minute: Number(values.minute),
    second: Number(values.second),
  };
};

/** How far the zone is ahead of UTC at that instant, in milliseconds. */
export const zoneOffsetMs = (date: Date, timeZone: string): number => {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    date.getUTCMilliseconds()
  );

  return asUtc - date.getTime();
};

/** The UTC instant that is midnight of `year-month-day` in `timeZone`. */
export const zonedMidnight = (
  year: number,
  month: number,
  day: number,
  timeZone: string
): Date => {
  const guess = new Date(Date.UTC(year, month - 1, day));
  const firstPass = new Date(guess.getTime() - zoneOffsetMs(guess, timeZone));

  // A second pass fixes the one night a year when the first guess lands on the
  // other side of a DST switch and therefore used the wrong offset.
  return new Date(guess.getTime() - zoneOffsetMs(firstPass, timeZone));
};

/** The hour of the day, 0–23, where the family lives. */
export const zonedHour = (date: Date, timeZone: string): number =>
  zonedParts(date, timeZone).hour;

export interface ZonedDay {
  /** First instant of the local day, inclusive. */
  start: Date;
  /** First instant of the next local day, exclusive. */
  end: Date;
}

/** The local calendar day around an instant, as a UTC range to query with. */
export const zonedDayBounds = (date: Date, timeZone: string): ZonedDay => {
  const today = zonedParts(date, timeZone);
  const tomorrow = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));

  return {
    start: zonedMidnight(today.year, today.month, today.day, timeZone),
    end: zonedMidnight(
      tomorrow.getUTCFullYear(),
      tomorrow.getUTCMonth() + 1,
      tomorrow.getUTCDate(),
      timeZone
    ),
  };
};
