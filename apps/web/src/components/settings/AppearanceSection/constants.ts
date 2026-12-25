import type { ThemePreference } from '../../../lib/theme';

export const APPEARANCE_TEXT = {
  title: 'מראה',
  description: 'בהיר, כהה או לפי המערכת',
};

export const THEME_OPTION_LABELS: Record<ThemePreference, string> = {
  light: 'בהיר',
  dark: 'כהה',
  system: 'לפי המערכת',
};
