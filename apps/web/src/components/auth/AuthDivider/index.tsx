import { t } from '../../../lib/i18n';
/** The "או" rule between the Google button and the password form. */
const AuthDivider = () => (
  <div className="relative my-5">
    <div className="absolute inset-0 flex items-center">
      <span className="w-full border-t border-border" />
    </div>
    <div className="relative flex justify-center">
      <span className="bg-surface px-3 text-xs text-ink-secondary">{t('או')}</span>
    </div>
  </div>
);

export default AuthDivider;
