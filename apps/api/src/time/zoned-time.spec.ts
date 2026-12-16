import { describe, expect, it } from 'vitest';
import { zonedDayBounds, zonedHour, zonedMidnight } from './zoned-time';

const JERUSALEM = 'Asia/Jerusalem';

const iso = (date: Date): string => date.toISOString();

describe('zonedDayBounds', () => {
  it('turns the local day into the UTC range the database is queried with', () => {
    // 09:00 UTC on a winter day is 11:00 in Jerusalem, UTC+2.
    const { start, end } = zonedDayBounds(new Date('2026-01-15T09:00:00Z'), JERUSALEM);

    expect(iso(start)).toBe('2026-01-14T22:00:00.000Z');
    expect(iso(end)).toBe('2026-01-15T22:00:00.000Z');
  });

  it('follows daylight saving time in summer', () => {
    const { start, end } = zonedDayBounds(new Date('2026-07-15T09:00:00Z'), JERUSALEM);

    expect(iso(start)).toBe('2026-07-14T21:00:00.000Z');
    expect(iso(end)).toBe('2026-07-15T21:00:00.000Z');
  });

  it('measures the two days a year that are not 24 hours long', () => {
    // 2026: DST starts on 27 March and ends on 25 October.
    const spring = zonedDayBounds(new Date('2026-03-27T09:00:00Z'), JERUSALEM);
    const autumn = zonedDayBounds(new Date('2026-10-25T09:00:00Z'), JERUSALEM);

    expect(spring.end.getTime() - spring.start.getTime()).toBe(23 * 60 * 60 * 1000);
    expect(autumn.end.getTime() - autumn.start.getTime()).toBe(25 * 60 * 60 * 1000);
  });

  it('keeps a late-evening instant inside the day it belongs to', () => {
    // 21:30 UTC is 23:30 in Jerusalem: still the 15th, not the 16th.
    const day = zonedDayBounds(new Date('2026-01-15T21:30:00Z'), JERUSALEM);
    const afterMidnight = zonedDayBounds(new Date('2026-01-15T22:30:00Z'), JERUSALEM);

    expect(iso(day.start)).toBe('2026-01-14T22:00:00.000Z');
    expect(iso(afterMidnight.start)).toBe('2026-01-15T22:00:00.000Z');
  });
});

describe('zonedMidnight', () => {
  it('is the same instant as the start of that day', () => {
    const midnight = zonedMidnight(2026, 4, 3, JERUSALEM);
    const bounds = zonedDayBounds(new Date('2026-04-03T15:00:00Z'), JERUSALEM);

    expect(iso(midnight)).toBe(iso(bounds.start));
  });
});

describe('zonedHour', () => {
  it('reads the clock where the family lives', () => {
    expect(zonedHour(new Date('2026-12-16T05:00:00Z'), JERUSALEM)).toBe(7);
    expect(zonedHour(new Date('2026-12-16T23:30:00Z'), JERUSALEM)).toBe(1);
  });
});
