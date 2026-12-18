import { Link } from 'react-router-dom';

const LINKS = [
  { to: '/privacy', label: 'מדיניות פרטיות' },
  { to: '/terms', label: 'תנאי שימוש' },
  { to: '/accessibility', label: 'הצהרת נגישות' },
];

/**
 * The legal links inside the app, in one quiet line. The full marketing
 * footer stays on the public pages only.
 */
const LegalLinks = () => (
  <nav
    aria-label="קישורים משפטיים"
    className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-xs text-ink-secondary"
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
);

export default LegalLinks;
