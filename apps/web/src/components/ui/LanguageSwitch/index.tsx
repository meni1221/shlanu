import { IconChevronDown, IconWorld } from '@tabler/icons-react';
import { useLanguage } from '../../../hooks/useLanguage';
import {
  LOCALE_LABELS,
  LOCALE_SHORT_LABELS,
  SUPPORTED_LOCALES,
} from '../../../lib/locale';
import type { Locale } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface LanguageSwitchProps {
  compactOnMobile?: boolean;
}

const LanguageSwitch = ({ compactOnMobile = false }: LanguageSwitchProps) => {
  const { locale, changeLanguage, isPending } = useLanguage();
  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) =>
    void changeLanguage(event.target.value as Locale);

  if (!compactOnMobile) {
    return (
      <select
        className="input btn-sm w-auto shrink-0"
        aria-label={t('שפה')}
        value={locale}
        disabled={isPending}
        onChange={handleChange}
      >
        {SUPPORTED_LOCALES.map((option) => (
          <option key={option} value={option} lang={option}>
            {LOCALE_LABELS[option]}
          </option>
        ))}
      </select>
    );
  }

  return (
    <>
      <span className="relative inline-flex shrink-0 sm:hidden">
        <IconWorld
          className="pointer-events-none absolute start-2 top-1/2 h-4 w-4 -translate-y-1/2 text-forest"
          aria-hidden="true"
        />
        <select
          className="input btn-sm w-[76px] shrink-0 appearance-none rounded-full ps-8 pe-5 text-center font-medium"
          aria-label={`${t('שפה')}: ${LOCALE_LABELS[locale]}`}
          value={locale}
          disabled={isPending}
          onChange={handleChange}
        >
          {SUPPORTED_LOCALES.map((option) => (
            <option key={option} value={option} lang={option}>
              {LOCALE_SHORT_LABELS[option]}
            </option>
          ))}
        </select>
        <IconChevronDown
          className="pointer-events-none absolute end-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary"
          aria-hidden="true"
        />
      </span>
      <select
        className="input btn-sm hidden w-auto shrink-0 sm:block"
        aria-label={t('שפה')}
        value={locale}
        disabled={isPending}
        onChange={handleChange}
      >
        {SUPPORTED_LOCALES.map((option) => (
          <option key={option} value={option} lang={option}>
            {LOCALE_LABELS[option]}
          </option>
        ))}
      </select>
    </>
  );
};

export default LanguageSwitch;
