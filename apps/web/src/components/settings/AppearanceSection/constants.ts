import type { SurfaceStyle, ThemePreference } from '../../../lib/theme';

export const APPEARANCE_TEXT = {
  title: 'מראה',
  description: 'בהיר, כהה או לפי המערכת',
  surfaceTitle: 'ערכת נושא',
  surfaceDescription: 'קלאסי או זכוכית שקופה',
};

export const THEME_OPTION_LABELS: Record<ThemePreference, string> = {
  light: 'בהיר',
  dark: 'כהה',
  system: 'לפי המערכת',
};

export const SURFACE_OPTION_LABELS: Record<SurfaceStyle, string> = {
  classic: 'קלאסי',
  glass: 'זכוכית',
};
