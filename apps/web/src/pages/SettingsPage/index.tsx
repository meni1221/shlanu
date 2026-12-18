import { IconLogout } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import {
  FamilySection,
  InvitationBanner,
  LegalLinks,
  LockSection,
  PreferencesSection,
  PushNotificationsSection,
} from '../../components/settings';
import { useLogout } from '../../hooks/useAuth';
import PageHeader from '../../components/ui/PageHeader';
import { t } from '../../lib/i18n';

const SettingsPage = () => {
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      <PageHeader title={t('הגדרות')} subtitle={t('ההעדפות, המשפחה והאבטחה')} />

      <div className="space-y-4">
        <InvitationBanner />
        <PreferencesSection />
        <PushNotificationsSection />
        <LockSection />
        <FamilySection />

        <div className="card flex flex-wrap items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-4 bg-red-50">
            <IconLogout className="h-5 w-5 text-error" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">{t('התנתקות')}</p>
            <p className="text-xs text-ink-secondary">
              {t('יציאה מהחשבון במכשיר הזה. תמיד אפשר להתחבר מחדש.')}
            </p>
          </div>
          <button type="button" className="btn-danger btn-sm" onClick={handleLogout}>
            <IconLogout className="h-4 w-4" />
            {t('התנתקות')}
          </button>
        </div>

        <LegalLinks />
      </div>
    </div>
  );
};

export default SettingsPage;
