import { MAX_FAMILY_NAME_LENGTH, MIN_FAMILY_NAME_LENGTH } from './families.constants';

/** Pure validation helpers for family settings. */

/** A family name as stored, or null when it is outside the allowed length. */
export const normalizeFamilyName = (rawName: string): string | null => {
  const name = rawName.replace(/\s+/g, ' ').trim();
  return name.length < MIN_FAMILY_NAME_LENGTH || name.length > MAX_FAMILY_NAME_LENGTH
    ? null
    : name;
};

/** The trimmed timezone when `Intl` knows it, or null when it does not. */
export const normalizeTimeZone = (rawTimeZone: string): string | null => {
  const timezone = rawTimeZone.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return timezone;
  } catch {
    return null;
  }
};

export const frontendUrl = (): string =>
  (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
