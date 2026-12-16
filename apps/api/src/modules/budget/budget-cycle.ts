/**
 * The monthly budget cycle.
 *
 * A family's month does not have to start on the 1st: a salary that arrives on
 * the 10th makes the 10th the day the budget actually resets. The cycle is
 * therefore the most recent occurrence of `budgetStartDay`, up to the next one,
 * and a manual reset can move its start later without deleting any expenses.
 *
 * All arithmetic is done in the family's timezone. `Intl` gives the calendar
 * date where the family lives, and the offset for that instant turns midnight
 * there back into the UTC instant the database stores.
 */

import { DEFAULT_TIME_ZONE, zonedMidnight, zonedParts } from '../../time/zoned-time';

export interface BudgetCycle {
  /** The configured cycle start, before a manual reset. */
  configuredStart: Date;
  /** Where the running cycle actually starts: the later of the two. */
  start: Date;
  /** The start of the next cycle (exclusive end of this one). */
  end: Date;
  /** The day of month the family chose, clamped to 1–28. */
  startDay: number;
  /** True when a manual reset moved the start after `configuredStart`. */
  isManuallyReset: boolean;
}

export interface BudgetCycleInput {
  now: Date;
  startDay: number | undefined;
  timeZone: string | undefined;
  manualResetAt: Date | null | undefined;
}

const MIN_DAY = 1;
const MAX_DAY = 28;

const clampStartDay = (startDay: number | undefined): number => {
  if (typeof startDay !== 'number' || !Number.isFinite(startDay)) return MIN_DAY;
  return Math.min(Math.max(Math.trunc(startDay), MIN_DAY), MAX_DAY);
};

const previousMonth = (year: number, month: number): { year: number; month: number } =>
  month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };

const nextMonth = (year: number, month: number): { year: number; month: number } =>
  month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

export const resolveBudgetCycle = ({
  now,
  startDay,
  timeZone,
  manualResetAt,
}: BudgetCycleInput): BudgetCycle => {
  const zone = timeZone ?? DEFAULT_TIME_ZONE;
  const day = clampStartDay(startDay);
  const today = zonedParts(now, zone);

  const current = today.day >= day ? { year: today.year, month: today.month } : previousMonth(today.year, today.month);
  const following = nextMonth(current.year, current.month);

  const configuredStart = zonedMidnight(current.year, current.month, day, zone);
  const end = zonedMidnight(following.year, following.month, day, zone);

  const resetAt = manualResetAt && manualResetAt > configuredStart ? manualResetAt : null;

  return {
    configuredStart,
    start: resetAt ?? configuredStart,
    end,
    startDay: day,
    isManuallyReset: resetAt !== null,
  };
};
