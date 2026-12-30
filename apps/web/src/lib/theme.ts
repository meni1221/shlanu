export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type SurfaceStyle = 'classic' | 'glass';

export const THEME_PREFERENCES: ThemePreference[] = ['light', 'dark', 'system'];
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system';
export const SURFACE_STYLES: SurfaceStyle[] = ['classic', 'glass'];
export const DEFAULT_SURFACE_STYLE: SurfaceStyle = 'classic';

const STORAGE_KEY = 'shlanu:theme';
const SURFACE_STORAGE_KEY = 'shlanu:surface';
const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#21483C',
  dark: '#12211B',
};

const isThemePreference = (value: string | null): value is ThemePreference =>
  value === 'light' || value === 'dark' || value === 'system';

export const loadThemePreference = (): ThemePreference => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isThemePreference(stored) ? stored : DEFAULT_THEME_PREFERENCE;
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
};

export const saveThemePreference = (preference: ThemePreference): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    return;
  }
};

export const resolveTheme = (
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme => {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
};

const systemPrefersDark = (): boolean =>
  window.matchMedia('(prefers-color-scheme: dark)').matches;

export const applyThemePreference = (preference: ThemePreference): ResolvedTheme => {
  const resolved = resolveTheme(preference, systemPrefersDark());
  const root = document.documentElement;

  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-preference', preference);

  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) themeColor.content = THEME_COLORS[resolved];

  return resolved;
};

export const setThemePreference = (preference: ThemePreference): ResolvedTheme => {
  saveThemePreference(preference);
  return applyThemePreference(preference);
};

const isSurfaceStyle = (value: string | null): value is SurfaceStyle =>
  value === 'classic' || value === 'glass';

export const loadSurfaceStyle = (): SurfaceStyle => {
  try {
    const stored = window.localStorage.getItem(SURFACE_STORAGE_KEY);
    return isSurfaceStyle(stored) ? stored : DEFAULT_SURFACE_STYLE;
  } catch {
    return DEFAULT_SURFACE_STYLE;
  }
};

export const applySurfaceStyle = (style: SurfaceStyle): SurfaceStyle => {
  document.documentElement.setAttribute('data-surface', style);
  return style;
};

export const setSurfaceStyle = (style: SurfaceStyle): SurfaceStyle => {
  try {
    window.localStorage.setItem(SURFACE_STORAGE_KEY, style);
  } catch {
    return applySurfaceStyle(style);
  }
  return applySurfaceStyle(style);
};

export const initTheme = (): void => {
  applyThemePreference(loadThemePreference());
  applySurfaceStyle(loadSurfaceStyle());

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', () => {
    if (loadThemePreference() === 'system') {
      applyThemePreference('system');
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applyThemePreference(loadThemePreference());
    }
    if (event.key === SURFACE_STORAGE_KEY) {
      applySurfaceStyle(loadSurfaceStyle());
    }
  });
};
