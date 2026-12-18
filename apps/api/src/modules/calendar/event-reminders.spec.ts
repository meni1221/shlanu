import {
  buildReminderMessage,
  isReminderDue,
  reminderDueAt,
  reminderLeadLabel,
} from './event-reminders';

const now = new Date('2026-12-18T10:00:00Z');

describe('event reminders', () => {
  it('falls due the configured minutes before the event', () => {
    const event = {
      startsAt: new Date('2026-12-18T11:00:00Z'),
      reminderMinutes: 60,
      reminderSentAt: null,
    };
    expect(reminderDueAt(event)?.toISOString()).toBe('2026-12-18T10:00:00.000Z');
    expect(isReminderDue(event, now)).toBe(true);
  });

  it('is not due before its moment, without a reminder, or twice', () => {
    const base = { startsAt: new Date('2026-12-18T12:00:00Z'), reminderSentAt: null };
    expect(isReminderDue({ ...base, reminderMinutes: 60 }, now)).toBe(false);
    expect(isReminderDue({ ...base, reminderMinutes: null }, now)).toBe(false);
    expect(
      isReminderDue(
        {
          startsAt: new Date('2026-12-18T10:30:00Z'),
          reminderMinutes: 60,
          reminderSentAt: new Date('2026-12-18T09:35:00Z'),
        },
        now,
      ),
    ).toBe(false);
  });

  it('skips a reminder whose event started long ago', () => {
    expect(
      isReminderDue(
        {
          startsAt: new Date('2026-12-17T10:00:00Z'),
          reminderMinutes: 1440,
          reminderSentAt: null,
        },
        now,
      ),
    ).toBe(false);
  });

  it('phrases the wait and the message in Hebrew, in the event timezone', () => {
    expect(reminderLeadLabel(15)).toBe('בעוד 15 דקות');
    expect(reminderLeadLabel(60)).toBe('בעוד שעה');
    expect(reminderLeadLabel(1440)).toBe('מחר');

    const message = buildReminderMessage({
      title: 'תור לרופא',
      location: 'מרפאה',
      isAllDay: false,
      timezone: 'Asia/Jerusalem',
      startsAt: new Date('2026-12-18T09:00:00Z'),
      reminderMinutes: 60,
      reminderSentAt: null,
    });
    expect(message.title).toBe('תזכורת: תור לרופא');
    expect(message.message).toContain('בעוד שעה');
    expect(message.message).toContain('11:00');
    expect(message.message).toContain('מרפאה');
  });
});
