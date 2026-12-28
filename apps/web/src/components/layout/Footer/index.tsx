import { Link } from 'react-router-dom';
import BrandLogo from '../../ui/BrandLogo';
import ContactLink from '../../ui/ContactLink';
import { t } from '../../../lib/i18n';

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface py-8 print:hidden">
      <div className="mx-auto flex max-w-content flex-col items-center gap-3 px-4 text-center text-sm text-ink-secondary">
        <BrandLogo size="md" />

        <p>{t('כל מה שהמשפחה צריכה, במקום אחד')}</p>

        <div className="flex flex-col items-center gap-1.5">
          <p>{t('צריכים עזרה או יש שאלה? אפשר לפנות אלינו:')}</p>
          <ContactLink />
        </div>

        <nav
          aria-label={t('יכולות האפליקציה')}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          <a href="/family-organizer" className="transition-colors hover:text-ink">
            {t('ניהול משפחה')}
          </a>
          <a href="/family-tasks" className="transition-colors hover:text-ink">
            {t('משימות משפחתיות')}
          </a>
          <a href="/family-calendar" className="transition-colors hover:text-ink">
            {t('יומן משפחתי')}
          </a>
          <a href="/family-budget" className="transition-colors hover:text-ink">
            {t('תקציב משפחתי')}
          </a>
          <a href="/baby-tracking" className="transition-colors hover:text-ink">
            {t('מעקב תינוק')}
          </a>
          <a href="/family-shopping" className="transition-colors hover:text-ink">
            {t('רשימת קניות')}
          </a>
          <a href="/articles" className="transition-colors hover:text-ink">
            {t('מאמרים')}
          </a>
          <a href="/developers" className="transition-colors hover:text-ink">
            API
          </a>
          <a href="/docs" className="transition-colors hover:text-ink">
            Docs
          </a>
          <a href="/api" className="transition-colors hover:text-ink">
            Developers API
          </a>
          <a href="/mcp" className="transition-colors hover:text-ink">
            MCP
          </a>
          <a href="/sdk" className="transition-colors hover:text-ink">
            SDK
          </a>
          <a href="/cli" className="transition-colors hover:text-ink">
            CLI
          </a>
        </nav>

        <nav
          aria-label={t('קישורים בתחתית העמוד')}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          <Link to="/privacy" className="transition-colors hover:text-ink">
            {t('מדיניות פרטיות')}
          </Link>
          <span aria-hidden="true" className="text-border">
            |
          </span>
          <Link to="/terms" className="transition-colors hover:text-ink">
            {t('תנאי שימוש')}
          </Link>
          <span aria-hidden="true" className="text-border">
            |
          </span>
          <Link to="/accessibility" className="transition-colors hover:text-ink">
            {t('הצהרת נגישות')}
          </Link>
        </nav>

        <p>
          {t('נבנה על ידי')}{' '}
          <a
            href="https://levi-tec.menilevi0533011599.workers.dev/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-forest-text hover:underline"
          >
            Meni Levi
          </a>
        </p>

        <p className="text-caption">
          © <span dir="ltr">{year}</span> {t('שלנו')}
        </p>

        <a href="https://saascity.io" target="_blank" rel="noopener">
          <img
            src="https://saascity.io/badges/featured-dark.svg"
            alt="Featured on SaaSCity"
            width="105"
            height="40"
            loading="lazy"
          />
        </a>
      </div>
    </footer>
  );
};

export default Footer;
