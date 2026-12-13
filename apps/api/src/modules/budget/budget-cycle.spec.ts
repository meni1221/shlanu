import { resolveBudgetCycle } from './budget-cycle';

/**
 * A fixed instant, so the assertions read as dates instead of arithmetic:
 * 13 December 2026, 12:00 in Jerusalem (IST, UTC+2).
 */
const NOW = new Date('2026-12-13T10:00:00.000Z');

describe('resolveBudgetCycle', () => {
  it('starts on the 1st when the family has not chosen a day', () => {
    const cycle = resolveBudgetCycle({
      now: NOW,
      startDay: undefined,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    expect(cycle.startDay).toBe(1);
    expect(cycle.start.toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2026-12-31T22:00:00.000Z');
    expect(cycle.isManuallyReset).toBe(false);
  });

  it('uses the chosen day once the month has reached it', () => {
    const cycle = resolveBudgetCycle({
      now: NOW,
      startDay: 10,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    // Midnight on the 10th in Jerusalem is 22:00 the night before, in UTC.
    expect(cycle.start.toISOString()).toBe('2026-12-09T22:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2027-01-09T22:00:00.000Z');
  });

  it('still counts the previous cycle on the days before the chosen one', () => {
    const cycle = resolveBudgetCycle({
      now: new Date('2026-12-05T00:30:00.000Z'), // 02:30 on the 5th in Jerusalem
      startDay: 10,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    expect(cycle.start.toISOString()).toBe('2026-11-09T22:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2026-12-09T22:00:00.000Z');
  });

  it('treats a reset inside the running cycle as the new start', () => {
    const resetAt = new Date('2026-12-12T09:00:00.000Z');

    const cycle = resolveBudgetCycle({
      now: NOW,
      startDay: 1,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: resetAt,
    });

    expect(cycle.isManuallyReset).toBe(true);
    expect(cycle.start.toISOString()).toBe(resetAt.toISOString());
    // The end is unchanged: the next configured start still closes the cycle.
    expect(cycle.end.toISOString()).toBe('2026-12-31T22:00:00.000Z');
  });

  it('ignores a reset that belongs to an earlier cycle', () => {
    const cycle = resolveBudgetCycle({
      now: NOW,
      startDay: 1,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: new Date('2026-11-15T09:00:00.000Z'),
    });

    expect(cycle.isManuallyReset).toBe(false);
    expect(cycle.start.toISOString()).toBe('2026-11-30T22:00:00.000Z');
  });

  it('clamps a day that no month has into the 1–28 range', () => {
    const high = resolveBudgetCycle({
      now: NOW,
      startDay: 31,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });
    const low = resolveBudgetCycle({
      now: NOW,
      startDay: 0,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    expect(high.startDay).toBe(28);
    expect(low.startDay).toBe(1);
  });

  it('crosses the new year when the cycle starts in December', () => {
    const cycle = resolveBudgetCycle({
      now: new Date('2026-12-20T10:00:00.000Z'),
      startDay: 15,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    expect(cycle.start.toISOString()).toBe('2026-12-14T22:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2027-01-14T22:00:00.000Z');
  });

  it('applies daylight saving, so midnight is still midnight', () => {
    const cycle = resolveBudgetCycle({
      now: new Date('2026-04-01T12:00:00.000Z'),
      startDay: 1,
      timeZone: 'Asia/Jerusalem',
      manualResetAt: null,
    });

    // Summer time in Jerusalem is UTC+3, not the winter UTC+2.
    expect(cycle.start.toISOString()).toBe('2026-03-31T21:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2026-04-30T21:00:00.000Z');
  });

  it('works in another timezone, where the same instant is another day', () => {
    const cycle = resolveBudgetCycle({
      now: new Date('2026-12-13T02:00:00.000Z'), // 12 December, 21:00 in New York
      startDay: 15,
      timeZone: 'America/New_York',
      manualResetAt: null,
    });

    expect(cycle.start.toISOString()).toBe('2026-11-15T05:00:00.000Z');
    expect(cycle.end.toISOString()).toBe('2026-12-15T05:00:00.000Z');
  });
});
