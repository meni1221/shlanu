import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconHome } from '@tabler/icons-react';
import BrandLogo from '../../ui/BrandLogo';
import LanguageSwitch from '../../ui/LanguageSwitch';
import { t, translateServerMessage } from '../../../lib/i18n';

interface AuthCardProps {
  title: string;
  subtitle: string;
  /** The server's message, shown above the form when a request failed. */
  error: string;
  children: ReactNode;
}

/** The centred card the login and register screens share. */
const AuthCard = ({ title, subtitle, error, children }: AuthCardProps) => {
  return (
    // Bottom padding leaves room to scroll the submit button clear of the
    // fixed cookie notice and accessibility button on short phone screens.
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 pt-10 pb-40 sm:pb-10">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <Link to="/" className="btn-ghost btn-sm" aria-label={t('חזרה לדף הבית')}>
              <IconHome className="h-4 w-4" />
              {t('חזרה לדף הבית')}
            </Link>
            <LanguageSwitch />
          </div>
          <div className="text-center">
            <BrandLogo to="/" size="md" />
          </div>
        </div>
        <div className="card">
          <h1 className="mb-1 text-center text-xl font-bold text-ink">{title}</h1>
          <p className="mb-6 text-center text-sm text-ink-secondary">{subtitle}</p>
          {error && (
            <div className="mb-4 rounded-4 bg-error-light p-3 text-sm text-error">
              {translateServerMessage(error)}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthCard;
