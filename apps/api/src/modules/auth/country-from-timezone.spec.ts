import { describe, expect, it } from 'vitest';
import { countryFromTimezone, knownTimezone } from './country-from-timezone';

describe('countryFromTimezone', () => {
  it('maps device timezones to their coarse country', () => {
    expect(countryFromTimezone('Asia/Jerusalem')).toBe('IL');
    expect(countryFromTimezone('America/Sao_Paulo')).toBe('BR');
    expect(countryFromTimezone('Europe/Paris')).toBe('FR');
    expect(countryFromTimezone('Europe/Berlin')).toBe('DE');
    expect(countryFromTimezone('America/New_York')).toBe('US');
    expect(countryFromTimezone('Asia/Tel_Aviv')).toBe('IL');
  });

  it('keeps an unknown or missing zone unknown', () => {
    expect(countryFromTimezone('Etc/UTC')).toBeNull();
    expect(countryFromTimezone('Not/AZone')).toBeNull();
    expect(countryFromTimezone(undefined)).toBeNull();
    expect(countryFromTimezone(null)).toBeNull();
    expect(countryFromTimezone('')).toBeNull();
  });
});

describe('knownTimezone', () => {
  it('accepts only zones the mapping knows', () => {
    expect(knownTimezone('Europe/Madrid')).toBe('Europe/Madrid');
    expect(knownTimezone('Not/AZone')).toBeNull();
    expect(knownTimezone(undefined)).toBeNull();
  });
});
