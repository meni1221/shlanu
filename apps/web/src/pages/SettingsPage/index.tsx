import {
  AgentTokensSection,
  AppearanceSection,
  BabySection,
  FamilySection,
  HelpFeedbackSection,
  InvitationBanner,
  LanguageSection,
  LegalLinks,
  LockSection,
  PreferencesSection,
  PermissionsSection,
  PushNotificationsSection,
} from '../../components/settings';
import GoogleCalendarCard from '../../components/GoogleCalendarCard';
import PageHeader from '../../components/ui/PageHeader';
import { t } from '../../lib/i18n';

/** Logout lives in the account menu in the header, not repeated here. */
const SettingsPage = () => {
  return (
    <div>
      <PageHeader title={t('הגדרות')} subtitle={t('ההעדפות, המשפחה והאבטחה')} />

      <div className="space-y-4">
        <InvitationBanner />
        <LanguageSection />
        <AppearanceSection />
        <HelpFeedbackSection />
        <PreferencesSection />
        <PermissionsSection />
        <PushNotificationsSection />
        <LockSection />
        <FamilySection />
        <BabySection />
        <GoogleCalendarCard placement="settings" />
        <AgentTokensSection />
        <LegalLinks />
      </div>
    </div>
  );
};

export default SettingsPage;
