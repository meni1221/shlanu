import { describe, expect, it } from 'vitest';
import { buildDigest, type DigestInput } from './digest-summary';

const JERUSALEM = 'Asia/Jerusalem';
const NOW = new Date('2026-12-16T05:00:00Z'); // 07:00 in Jerusalem

const hoursAgo = (hours: number): Date => new Date(NOW.getTime() - hours * 60 * 60 * 1000);

const base: DigestInput = {
  now: NOW,
  timeZone: JERUSALEM,
  displayName: 'ישראל ישראלי',
  tasks: [],
  overdueCount: 0,
  events: [],
  baby: null,
};

describe('buildDigest', () => {
  it('says nothing on a day with nothing on it', () => {
    expect(buildDigest(base)).toBeNull();
  });

  it('puts the whole morning into one line', () => {
    const digest = buildDigest({
      ...base,
      tasks: [
        { title: 'לקנות חלב', dueAt: new Date('2026-12-16T10:00:00Z') },
        { title: 'לשלם ארנונה', dueAt: new Date('2026-12-16T16:00:00Z') },
      ],
      overdueCount: 1,
      events: [
        { title: 'רופא שיניים', startsAt: new Date('2026-12-16T15:30:00Z'), isAllDay: false },
      ],
      baby: { lastFeedingAt: hoursAgo(4) },
    });

    expect(digest).toEqual({
      title: 'בוקר טוב, ישראל',
      message: '2 משימות להיום · משימה אחת באיחור · ב-17:30: רופא שיניים · האכלה אחרונה לפני 4 שעות',
    });
  });

  it('counts events instead of listing them when there are several', () => {
    const digest = buildDigest({
      ...base,
      events: [
        { title: 'גן', startsAt: new Date('2026-12-16T06:00:00Z'), isAllDay: false },
        { title: 'רופא', startsAt: new Date('2026-12-16T09:00:00Z'), isAllDay: false },
        { title: 'חוג', startsAt: new Date('2026-12-16T14:00:00Z'), isAllDay: false },
      ],
    });

    expect(digest?.message).toBe('3 אירועים היום');
  });

  it('names an all-day event without a time', () => {
    const digest = buildDigest({
      ...base,
      events: [{ title: 'חופש', startsAt: new Date('2026-12-16T00:00:00Z'), isAllDay: true }],
    });

    expect(digest?.message).toBe('כל היום: חופש');
  });

  it('still speaks when the only thing left is an overdue task', () => {
    const digest = buildDigest({ ...base, overdueCount: 1 });

    expect(digest?.message).toBe('משימה אחת באיחור');
  });

  it('drops a feeding that is older than a day', () => {
    const digest = buildDigest({ ...base, baby: { lastFeedingAt: hoursAgo(30) } });

    expect(digest).toBeNull();
  });

  it('keeps the message inside the length a phone shows', () => {
    const digest = buildDigest({
      ...base,
      events: [
        { title: 'אירוע עם שם ארוך מאוד '.repeat(12), startsAt: NOW, isAllDay: false },
      ],
    });

    expect(digest?.message.length).toBe(161);
    expect(digest?.message.endsWith('…')).toBe(true);
  });
});
