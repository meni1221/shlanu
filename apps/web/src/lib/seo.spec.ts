import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import seoContent from '../seo/content.json';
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

  it('keeps the brand phrases in the runtime keywords', () => {
    expect(SITE_KEYWORDS).toContain('משפחה חכמה');
    expect(SITE_KEYWORDS).toContain('ניהול משפחה חכם');
  });

  it('gives every feature landing page its own keywords', () => {
    for (const feature of seoContent.features) {
      expect(feature.keywords).toContain('שלנו');
      expect(feature.keywords.length).toBeGreaterThan(10);
    }
  });

  it('declares knowsAbout and a Service with serviceType on the home page', () => {
    const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const match = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const graph = JSON.parse(match?.[1] ?? '{}')['@graph'] as Record<string, unknown>[];
    const organization = graph.find((node) => node['@type'] === 'Organization');
    const service = graph.find((node) => node['@type'] === 'Service');
    expect(organization?.knowsAbout).toContain('משפחה חכמה');
    expect(organization?.knowsAbout).toContain('ניהול משפחה');
    expect(service?.serviceType).toContain('ניהול משפחה');
    expect(service?.serviceType).toContain('אפליקציה למשפחה חכמה');
  });
});
