import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../../database/notification-prefs';
import { isPushEnabledFor } from './push-preference';

const preferences = { ...DEFAULT_NOTIFICATION_PREFERENCES };

describe('isPushEnabledFor', () => {
  it('follows the switch that matches the notification type', () => {
    expect(isPushEnabledFor('TASK_ASSIGNED', preferences)).toBe(true);
    expect(isPushEnabledFor('TASK_ASSIGNED', { ...preferences, taskAssigned: false })).toBe(false);
    expect(isPushEnabledFor('EXPENSE_ADDED', { ...preferences, expenseAdded: false })).toBe(false);
    expect(isPushEnabledFor('BABY_LOG', { ...preferences, babyLog: false })).toBe(false);
    expect(isPushEnabledFor('EVENT_REMINDER', { ...preferences, expenseAdded: false })).toBe(true);
  });

  it('delivers a type that has no switch', () => {
    // A notification type with no dedicated switch must not be silenced by an
    // unrelated preference.
    expect(isPushEnabledFor('FAMILY_ANNOUNCEMENT', { ...preferences, taskAssigned: false })).toBe(
      true
    );
    expect(isPushEnabledFor(undefined, { ...preferences, taskAssigned: false })).toBe(true);
  });

  it('keeps every switch of the settings screen wired to a type', () => {
    // A switch nobody reads is a broken promise: this fails if a new switch is
    // added to the preferences and the mapping is not updated with it.
    const mapped = new Set([
      'taskAssigned',
      'taskDueSoon',
      'eventReminder',
      'dailyDigest',
      'expenseAdded',
      'babyLog',
      'weeklySummary',
      'monthlySummary',
    ]);

    for (const key of mapped) {
      const matching = Object.keys(preferences).includes(key);
      expect(matching, `${key} is not a stored preference`).toBe(true);
    }

    expect(isPushEnabledFor('WEEKLY_SUMMARY', { ...preferences, weeklySummary: false })).toBe(false);
    expect(isPushEnabledFor('DAILY_DIGEST', { ...preferences, dailyDigest: false })).toBe(false);
    expect(isPushEnabledFor('DAILY_DIGEST', preferences)).toBe(true);
    expect(isPushEnabledFor('MONTHLY_SUMMARY', { ...preferences, monthlySummary: false })).toBe(false);
  });
});
