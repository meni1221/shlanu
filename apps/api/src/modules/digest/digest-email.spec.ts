import { describe, expect, it } from 'vitest';
import { buildDigestEmail } from './digest-email';
import { buildDigest, type DigestInput } from './digest-summary';

const NOW = new Date('2026-12-16T05:00:00Z'); // 07:00 in Jerusalem

const base: DigestInput = {
  now: NOW,
  timeZone: 'Asia/Jerusalem',
  displayName: 'שרה כהן',
  tasks: [{ title: 'לקנות חלב', dueAt: NOW }],
  overdueCount: 0,
  events: [
    { title: 'רופא שיניים', startsAt: new Date('2026-12-16T15:30:00Z'), isAllDay: false },
  ],
  baby: null,
};

describe('buildDigestEmail', () => {
  it('carries the same sections as the digest, with an app link', () => {
    const digest = buildDigest(base);
    expect(digest).not.toBeNull();

    const email = buildDigestEmail(base, digest!, 'https://shlanu.example/');

    expect(email.subject).toBe('בוקר טוב, שרה — הסיכום היומי שלכם');
    expect(email.text).toContain('לקנות חלב');
    expect(email.text).toContain('ב-17:30: רופא שיניים');
    expect(email.text).toContain('https://shlanu.example/app');
    expect(email.html).toContain('dir="rtl"');
    expect(email.html).toContain('https://shlanu.example/app');
    // No link to other people's calendars or unrelated modules.
    expect(email.text).not.toContain('תקציב');
  });

  it('escapes titles in the HTML body and keeps plain text readable', () => {
    const input: DigestInput = {
      ...base,
      tasks: [{ title: '<script>alert(1)</script>', dueAt: NOW }],
      overdueCount: 2,
      events: [{ title: 'ארוחה & שיחה', startsAt: NOW, isAllDay: true }],
    };
    const digest = buildDigest(input)!;

    const email = buildDigestEmail(input, digest, 'https://shlanu.example');

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(email.html).toContain('ארוחה &amp; שיחה');
    expect(email.html).toContain('2 משימות באיחור');
    expect(email.text).toContain('<script>alert(1)</script>');
    expect(email.text).toContain('כל היום: ארוחה & שיחה');
  });

  it('includes the recent feeding only within a day', () => {
    const recent = {
      ...base,
      tasks: [],
      events: [],
      baby: { lastFeedingAt: new Date(NOW.getTime() - 3 * 60 * 60 * 1000) },
    };
    const recentDigest = buildDigest(recent)!;
    const recentEmail = buildDigestEmail(recent, recentDigest, 'https://shlanu.example');
    expect(recentEmail.text).toContain('האכלה אחרונה לפני 3 שעות');

    const stale = {
      ...recent,
      baby: { lastFeedingAt: new Date(NOW.getTime() - 30 * 60 * 60 * 1000) },
    };
    expect(buildDigest(stale)).toBeNull();
  });
});
