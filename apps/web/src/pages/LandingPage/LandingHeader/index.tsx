import { Link } from 'react-router-dom';
import BrandLogo from '../../../components/ui/BrandLogo';
import LanguageSwitch from '../../../components/ui/LanguageSwitch';
import { NAV_LINKS } from '../content';
import { t } from '../../../lib/i18n';

const LandingHeader = () => {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-2 px-3 sm:px-4">
        <div className="flex shrink-0 items-center gap-2">
          <BrandLogo to="/" />
        </div>

        <nav className="hidden items-center gap-6 md:flex" aria-label={t('ניווט ראשי')}>
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-ink-secondary hover:text-ink"
            >
              {link.label}
            </a>
          ))}
          <Link to="/privacy" className="text-sm text-ink-secondary hover:text-ink">
            {t('פרטיות')}
          </Link>
          <Link to="/accessibility" className="text-sm text-ink-secondary hover:text-ink">
            {t('נגישות')}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LanguageSwitch compactOnMobile />
          <Link to="/login" className="btn-ghost btn-sm shrink-0 whitespace-nowrap px-2 sm:px-3">
            {t('התחברות')}
          </Link>
          <Link to="/register" className="btn-primary btn-sm shrink-0 whitespace-nowrap px-2 sm:px-3">
            {t('הרשמה')}
          </Link>
        </div>
      </div>

      <nav
        aria-label={t('ניווט ראשי במובייל')}
        className="flex gap-5 overflow-x-auto border-t border-border px-4 py-2 text-sm [scrollbar-width:none] md:hidden"
      >
        {NAV_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="shrink-0 whitespace-nowrap text-ink-secondary hover:text-ink"
          >
            {link.label}
          </a>
        ))}
        <Link
          to="/privacy"
          className="shrink-0 whitespace-nowrap text-ink-secondary hover:text-ink"
        >
          {t('פרטיות')}
        </Link>
        <Link
          to="/accessibility"
          className="shrink-0 whitespace-nowrap text-ink-secondary hover:text-ink"
        >
          {t('נגישות')}
        </Link>
      </nav>
    </header>
  );
};

export default LandingHeader;
