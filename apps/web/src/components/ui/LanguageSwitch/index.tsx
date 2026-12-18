import { getStoredLocale, switchLocale } from '../../../lib/locale';

/**
 * One-tap language toggle for the public screens, so an English speaker can
 * switch before signing up instead of finding the setting after it. The
 * label names the other language, in that language.
 */
const LanguageSwitch = () => {
  const locale = getStoredLocale();
  const next = locale === 'he' ? 'en' : 'he';
  return (
    <button
      type="button"
      className="btn-ghost btn-sm"
      aria-label={locale === 'he' ? 'Switch to English' : 'מעבר לעברית'}
      onClick={() => switchLocale(next)}
    >
      {locale === 'he' ? 'English' : 'עברית'}
    </button>
  );
};

export default LanguageSwitch;
