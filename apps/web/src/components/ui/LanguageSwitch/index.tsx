import { useLanguage } from '../../../hooks/useLanguage';
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '../../../lib/locale';
import type { Locale } from '../../../lib/types';
import { t } from '../../../lib/i18n';

const LanguageSwitch = () => {
  const { locale, changeLanguage, isPending } = useLanguage();
  return (
    <select
      className="input btn-sm w-auto"
      aria-label={t('שפה')}
      value={locale}
      disabled={isPending}
      onChange={(event) => void changeLanguage(event.target.value as Locale)}
    >
      {SUPPORTED_LOCALES.map((option) => (
        <option key={option} value={option} lang={option}>
          {LOCALE_LABELS[option]}
        </option>
      ))}
    </select>
  );
};

export default LanguageSwitch;
