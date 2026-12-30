import { useState } from 'react';
import { IconMoon } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import { APPEARANCE_TEXT, SURFACE_OPTION_LABELS, THEME_OPTION_LABELS } from './constants';
import {
  SURFACE_STYLES,
  THEME_PREFERENCES,
  loadSurfaceStyle,
  loadThemePreference,
  setSurfaceStyle,
  setThemePreference,
  type SurfaceStyle,
  type ThemePreference,
} from '../../../lib/theme';
import { t } from '../../../lib/i18n';
import './style.scss';

const AppearanceSection = () => {
  const [preference, setPreference] = useState<ThemePreference>(loadThemePreference);
  const [surface, setSurface] = useState<SurfaceStyle>(loadSurfaceStyle);

  const choose = (option: ThemePreference) => {
    setPreference(option);
    setThemePreference(option);
  };

  const chooseSurface = (option: SurfaceStyle) => {
    setSurface(option);
    setSurfaceStyle(option);
  };

  return (
    <SectionCard
      title={t(APPEARANCE_TEXT.title)}
      description={t(APPEARANCE_TEXT.description)}
      icon={IconMoon}
    >
      <div
        className="appearance-section__options"
        role="group"
        aria-label={t(APPEARANCE_TEXT.title)}
      >
        {THEME_PREFERENCES.map((option) => {
          const selected = option === preference;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => choose(option)}
              className={`appearance-section__option${selected ? ' appearance-section__option--selected' : ''}`}
            >
              {t(THEME_OPTION_LABELS[option])}
            </button>
          );
        })}
      </div>
      <p className="appearance-section__surface-title">{t(APPEARANCE_TEXT.surfaceTitle)}</p>
      <p className="appearance-section__surface-description">
        {t(APPEARANCE_TEXT.surfaceDescription)}
      </p>
      <div
        className="appearance-section__options appearance-section__options--surface"
        role="group"
        aria-label={t(APPEARANCE_TEXT.surfaceTitle)}
      >
        {SURFACE_STYLES.map((option) => {
          const selected = option === surface;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => chooseSurface(option)}
              className={`appearance-section__option${selected ? ' appearance-section__option--selected' : ''}`}
            >
              {t(SURFACE_OPTION_LABELS[option])}
            </button>
          );
        })}
      </div>
    </SectionCard>
  );
};

export default AppearanceSection;
