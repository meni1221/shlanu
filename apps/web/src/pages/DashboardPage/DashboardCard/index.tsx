import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../../../lib/i18n';

interface DashboardCardProps {
  title: string;
  /** Where the card's "הצג הכל" link points. */
  to: string;
  /** Extra classes for the rare card that spans two columns. */
  className?: string;
  children: ReactNode;
}

/** One dashboard card: a title, a link to the full screen, and its content. */
const DashboardCard = ({ title, to, className = '', children }: DashboardCardProps) => {
  return (
    <div className={`card min-w-0 ${className}`.trim()}>
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
        <Link to={to} className="text-xs text-forest-text hover:underline">
          {t('הצג הכל')}
        </Link>
      </div>
      {children}
    </div>
  );
};

export default DashboardCard;
