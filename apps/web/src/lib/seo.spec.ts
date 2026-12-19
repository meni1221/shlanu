import { describe, expect, it } from 'vitest';
import { APP_URL, DEFAULT_DESCRIPTION, OG_IMAGE, SITE_KEYWORDS, SITE_URL } from './seo';

/**
 * The facts search engines and share sheets are told. The static copies live
 * in `index.html`, `public/robots.txt` and `public/sitemap.xml`; this guards
 * the runtime copy the pages render after boot.
 */
describe('seo constants', () => {
  it('points at the canonical domain, with /app as the shareable entry link', () => {
    expect(SITE_URL).toBe('https://shlanu.com');
    expect(APP_URL).toBe('https://shlanu.com/app');
    expect(OG_IMAGE).toBe('https://shlanu.com/og.png');
  });

  it('carries the phrases families actually search for', () => {
    for (const phrase of [
      'ניהול משפחה',
      'מעקב תינוק',
      'תקציב משפחתי',
      'משימות משותפות',
      'יומן משפחתי',
    ]) {
      expect(SITE_KEYWORDS).toContain(phrase);
      expect(DEFAULT_DESCRIPTION).toContain(phrase);
    }
  });
});
