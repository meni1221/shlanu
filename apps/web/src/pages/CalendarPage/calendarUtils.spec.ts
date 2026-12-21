import { describe, expect, it } from 'vitest';
import { pastEventsToday, upcomingEvents } from './calendarUtils';

const now = new Date('2026-12-20T12:00:00');

const event = (id: string, startsAt: string, endsAt: string) => ({ id, startsAt, endsAt });

describe('upcomingEvents', () => {
  it('keeps future and ongoing events, drops ones that already ended', () => {
    const events = [
      event('past', '2026-12-20T09:00:00', '2026-12-20T10:00:00'),
      event('ongoing', '2026-12-20T11:00:00', '2026-12-20T13:00:00'),
      event('future', '2026-12-21T09:00:00', '2026-12-21T10:00:00'),
    ];
    expect(upcomingEvents(events, now).map((e) => e.id)).toEqual(['ongoing', 'future']);
  });

  it('drops an event ending exactly now and sorts soonest first', () => {
    const events = [
      event('later', '2026-12-22T09:00:00', '2026-12-22T10:00:00'),
      event('just-ended', '2026-12-20T11:00:00', '2026-12-20T12:00:00'),
      event('sooner', '2026-12-20T18:00:00', '2026-12-20T19:00:00'),
    ];
    expect(upcomingEvents(events, now).map((e) => e.id)).toEqual(['sooner', 'later']);
  });

  it('returns nothing when every event is in the past', () => {
    const events = [event('past', '2026-11-01T09:00:00', '2026-11-01T10:00:00')];
    expect(upcomingEvents(events, now)).toEqual([]);
  });
});

describe('pastEventsToday', () => {
  it("keeps only today's ended events, earliest first", () => {
    const events = [
      event('later-today', '2026-12-20T16:00:00', '2026-12-20T16:30:00'),
      event('yesterday', '2026-12-19T09:00:00', '2026-12-19T10:00:00'),
      event('morning', '2026-12-20T07:30:00', '2026-12-20T08:15:00'),
      event('ongoing', '2026-12-20T11:00:00', '2026-12-20T13:00:00'),
      event('future', '2026-12-20T19:30:00', '2026-12-20T20:30:00'),
      event('tomorrow', '2026-12-21T09:00:00', '2026-12-21T10:00:00'),
    ];
    // now is 12:00, so the 16:00 event has not happened yet either
    expect(pastEventsToday(events, now).map((e) => e.id)).toEqual(['morning']);
    const evening = new Date('2026-12-20T21:00:00');
    expect(pastEventsToday(events, evening).map((e) => e.id)).toEqual([
      'morning',
      'ongoing',
      'later-today',
      'future',
    ]);
  });

  it('counts an event ending exactly now as past', () => {
    const events = [event('just-ended', '2026-12-20T11:00:00', '2026-12-20T12:00:00')];
    expect(pastEventsToday(events, now).map((e) => e.id)).toEqual(['just-ended']);
  });
});
