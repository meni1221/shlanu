import { Link } from 'react-router-dom';
import ContactLink from '../../ui/ContactLink';
import { t } from '../../../lib/i18n';

const LINKS = [
  { to: '/privacy', label: t('מדיניות פרטיות') },
  { to: '/terms', label: t('תנאי שימוש') },
  { to: '/accessibility', label: t('הצהרת נגישות') },
];

/**
 * The way to reach a human, and the legal links, at the foot of Settings.
 * The full marketing footer stays on the public pages only.
 */
const LegalLinks = () => (
  <div className="space-y-3 pt-2">
    <p className="text-center text-sm text-ink-secondary">
      {t('צריכים עזרה או יש שאלה? אפשר לפנות אלינו בטלפון')} <ContactLink />
    </p>
    <nav
      aria-label={t('קישורים משפטיים')}
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-ink-secondary"
    >
      {LINKS.map((link, index) => (
        <span key={link.to} className="flex items-center gap-4">
          {index > 0 && (
            <span aria-hidden="true" className="text-border">
              |
            </span>
          )}
          <Link to={link.to} className="transition-colors hover:text-ink">
            {link.label}
          </Link>
        </span>
      ))}
    </nav>
  </div>
);

export default LegalLinks;
