import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconHome } from '@tabler/icons-react';
import Footer from '../Footer';
import { t } from '../../../lib/i18n';

interface LegalPageProps {
  children: ReactNode;
}

/**
 * The frame around the public legal pages (terms, privacy, accessibility).
 *
 * They are readable without an account, so they carry the one thing every other
 * page has — a way back to the home page — and the shared footer, but not the
 * app shell with its navigation.
 */
const LegalPage = ({ children }: LegalPageProps) => {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <Link to="/" className="btn-ghost btn-sm mb-2">
            <IconHome className="h-4 w-4" />
            {t('חזרה לדף הבית')}
          </Link>
        </div>

        {children}
      </div>

      <Footer />
    </div>
  );
};

export default LegalPage;
