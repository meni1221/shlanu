import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  getStoredLocale,
  switchLocale,
} from '../../../lib/locale';
import type { Locale } from '../../../lib/types';
import { t } from '../../../lib/i18n';

/**
 * Language picker for the public screens, so a visitor can switch before
 * signing up instead of finding the setting after it. Each option is named
 * in its own language. The same list is offered in Settings (Profile).
 */
const LanguageSwitch = () => {
  const locale = getStoredLocale();
  return (
    <select
      className="input btn-sm w-auto"
      aria-label={t('שפה')}
      value={locale}
      onChange={(event) => switchLocale(event.target.value as Locale)}
    >
      {SUPPORTED_LOCALES.map((option) => (
        <option key={option} value={option}>
          {LOCALE_LABELS[option]}
        </option>
      ))}
    </select>
  );
};

export default LanguageSwitch;
