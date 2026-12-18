import { AccountSection, PasswordSection, ProfileSection } from '../../components/settings';
import PageHeader from '../../components/ui/PageHeader';
import { t } from '../../lib/i18n';

/**
 * The account view reached from the avatar menu: who you are plus the
 * credentials to keep it that way. Family and app preferences stay in settings.
 */
const ProfilePage = () => {
  return (
    <div>
      <PageHeader title={t('הפרופיל שלי')} subtitle={t('הפרטים האישיים והסיסמה של החשבון')} />

      <div className="space-y-4">
        <ProfileSection />
        <PasswordSection />
        <AccountSection />
      </div>
    </div>
  );
};

export default ProfilePage;
