import { describe, expect, it } from 'vitest';
import { matchQuality, parseAccept, preferredRepresentation } from './negotiation';

describe('preferredRepresentation', () => {
  it('defaults to HTML for browsers, wildcards and missing headers', () => {
    expect(preferredRepresentation(null)).toBe('text/html');
    expect(preferredRepresentation('*/*')).toBe('text/html');
    expect(
      preferredRepresentation(
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      ),
    ).toBe('text/html');
  });

  it('honors header order when qualities tie', () => {
    expect(preferredRepresentation('text/markdown, text/html')).toBe('text/markdown');
    expect(preferredRepresentation('text/html, text/markdown')).toBe('text/html');
    expect(preferredRepresentation('application/json, text/html')).toBe('application/json');
    expect(preferredRepresentation('text/plain')).toBe('text/plain');
  });

  it('honors q-values over order', () => {
    expect(preferredRepresentation('text/markdown;q=0.5, text/html;q=1.0')).toBe('text/html');
    expect(preferredRepresentation('text/html;q=0.2, application/json;q=0.9')).toBe(
      'application/json',
    );
    expect(preferredRepresentation('text/markdown;q=0, */*;q=0.5')).toBe('text/html');
  });

  it('lets the most specific range decide quality', () => {
    const entries = parseAccept('text/*;q=0.9, text/markdown;q=0.1');
    expect(matchQuality(entries, 'text/markdown').quality).toBe(0.1);
    expect(matchQuality(entries, 'text/html').quality).toBe(0.9);
    expect(preferredRepresentation('text/*;q=0.9, text/markdown;q=0.1')).toBe('text/html');
  });

  it('ignores malformed entries', () => {
    expect(preferredRepresentation('nonsense, application/json')).toBe('application/json');
    expect(preferredRepresentation('')).toBe('text/html');
  });
});
