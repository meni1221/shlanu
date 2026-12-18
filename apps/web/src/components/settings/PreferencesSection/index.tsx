import {
  IconBell,
  IconCalendar,
  IconChecklist,
  IconCoin,
  IconSunrise,
  IconTicket,
} from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import QueryError from '../../ui/QueryError';
import SwitchRow from '../../ui/Switch';
import { useProfile, useUpdatePreferences } from '../../../hooks/useSettings';
import type { NotificationPreferences } from '../../../lib/types';
import { t } from '../../../lib/i18n';

const PREFERENCE_FIELDS: Array<{
  key: keyof NotificationPreferences;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'taskAssigned',
    label: t('משימה שהוקצתה לי'),
    description: t('כשמישהו במשפחה מקצה לכם משימה'),
    icon: <IconChecklist className="h-4 w-4" />,
  },
  {
    key: 'taskDueSoon',
    label: t('משימה שמתקרבת למועד'),
    description: t('תזכורת לפני מועד היעד'),
    icon: <IconChecklist className="h-4 w-4" />,
  },
  {
    key: 'eventReminder',
    label: t('תזכורת לאירוע'),
    description: t('לפני אירוע ביומן המשפחתי'),
    icon: <IconCalendar className="h-4 w-4" />,
  },
  {
    key: 'dailyDigest',
    label: t('סיכום יומי'),
    description: t('התראה אחת בבוקר: מה מחכה היום, ומה קרה בלילה'),
    icon: <IconSunrise className="h-4 w-4" />,
  },
  {
    key: 'expenseAdded',
    label: t('הוצאה חדשה'),
    description: t('כשנרשמת הוצאה בתקציב המשפחתי'),
    icon: <IconCoin className="h-4 w-4" />,
  },
  {
    key: 'weeklySummary',
    label: t('סיכום שבועי'),
    description: t('דוח קצר על השבוע שחלף'),
    icon: <IconBell className="h-4 w-4" />,
  },
];

const PreferencesSection = () => {
  const { data: profile, isLoading, error, refetch, isFetching } = useProfile();
  const updatePreferences = useUpdatePreferences();

  const preferences = profile?.notificationPreferences;

  const toggle = (key: keyof NotificationPreferences, next: boolean) => {
    updatePreferences.mutate({ notificationPreferences: { [key]: next } });
  };

  return (
    <SectionCard
      title={t('העדפות התראות')}
      description={t('בחרו אילו עדכונים תרצו לקבל')}
      icon={IconTicket}
    >
      {error && !profile ? (
        <QueryError
          title={t('שגיאה בטעינת ההעדפות')}
          onRetry={() => void refetch()}
          retrying={isFetching}
          compact
        />
      ) : isLoading || !preferences ? (
        <p className="text-sm text-ink-secondary">{t('טוען…')}</p>
      ) : (
        <div className="space-y-2">
          {PREFERENCE_FIELDS.map((field) => (
            <SwitchRow
              key={field.key}
              icon={field.icon}
              label={field.label}
              description={field.description}
              checked={preferences[field.key]}
              disabled={updatePreferences.isPending}
              onChange={(next) => toggle(field.key, next)}
            />
          ))}

          {updatePreferences.isError && (
            <p className="text-xs text-error" role="alert">
              {updatePreferences.error instanceof Error
                ? updatePreferences.error.message
                : t('שמירת ההעדפות נכשלה')}
            </p>
          )}
        </div>
      )}
    </SectionCard>
  );
};

export default PreferencesSection;
