import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { IconUser } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import QueryError from '../../ui/QueryError';
import { useProfile, useUpdateProfile } from '../../../hooks/useSettings';
import { useToast } from '../../../hooks/useToast';
import { LOCALE_LABELS, switchLocale } from '../../../lib/locale';
import type { Locale } from '../../../lib/types';
import { t } from '../../../lib/i18n';

const TIMEZONE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Asia/Jerusalem', label: t('ירושלים (Asia/Jerusalem)') },
  { value: 'Europe/London', label: t('לונדון (Europe/London)') },
  { value: 'Europe/Paris', label: t('פריז (Europe/Paris)') },
  { value: 'Europe/Berlin', label: t('ברלין (Europe/Berlin)') },
  { value: 'America/New_York', label: t('ניו יורק (America/New_York)') },
  {
    value: 'America/Los_Angeles',
    label: t('לוס אנג׳לס (America/Los_Angeles)'),
  },
  { value: 'UTC', label: 'UTC' },
];

const schema = z.object({
  displayName: z.string().min(2, t('שם חייב להכיל לפחות 2 תווים')),
  timezone: z.string().min(1, t('נדרש אזור זמן')),
  preferredLocale: z.enum(['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR']),
});

type ProfileFormData = z.infer<typeof schema>;

const ProfileSection = () => {
  const { data: profile, isLoading, error, refetch, isFetching } = useProfile();
  const updateProfile = useUpdateProfile();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!profile) return;
    reset({
      displayName: profile.displayName,
      timezone: profile.timezone,
      preferredLocale: profile.preferredLocale,
    });
  }, [profile, reset]);

  const onSubmit = async (values: ProfileFormData) => {
    await updateProfile.mutateAsync(values);
    // Keep the document direction/formatting in sync with the saved language.
    switchLocale(values.preferredLocale as Locale);
    toast.success(t('השינויים נשמרו'));
  };

  const timezones = profile?.timezone
    ? TIMEZONE_OPTIONS.some((option) => option.value === profile.timezone)
      ? TIMEZONE_OPTIONS
      : [{ value: profile.timezone, label: profile.timezone }, ...TIMEZONE_OPTIONS]
    : TIMEZONE_OPTIONS;

  return (
    <SectionCard title={t('פרופיל')} description={t('השם, השפה ואזור הזמן שלכם')} icon={IconUser}>
      {error && !profile ? (
        <QueryError
          title={t('שגיאה בטעינת הפרופיל')}
          onRetry={() => void refetch()}
          retrying={isFetching}
          compact
        />
      ) : isLoading ? (
        <p className="text-sm text-ink-secondary">{t('טוען…')}</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="displayName" className="label">
              {t('שם מלא')}
            </label>
            <input
              id="displayName"
              className={`input ${errors.displayName ? 'input-error' : ''}`}
              {...register('displayName')}
            />
            {errors.displayName && (
              <p className="mt-1 text-xs text-error">{errors.displayName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="label">
              {t('אימייל')}
            </label>
            <input
              id="email"
              className="input bg-cream"
              value={profile?.email ?? ''}
              readOnly
              disabled
              aria-describedby="email-hint"
            />
            <p id="email-hint" className="mt-1 text-xs text-ink-secondary">
              {t('כתובת האימייל מזוהה עם החשבון ואינה ניתנת לשינוי')}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferredLocale" className="label">
                {t('שפה')}
              </label>
              <select id="preferredLocale" className="input" {...register('preferredLocale')}>
                {(Object.keys(LOCALE_LABELS) as Locale[]).map((locale) => (
                  <option key={locale} value={locale}>
                    {LOCALE_LABELS[locale]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="timezone" className="label">
                {t('אזור זמן')}
              </label>
              <select id="timezone" className="input" {...register('timezone')}>
                {timezones.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primary btn-sm" disabled={isSubmitting}>
              {isSubmitting ? t('שומר…') : t('שמירת שינויים')}
            </button>

            {updateProfile.isError && (
              <span className="text-xs text-error" role="alert">
                {updateProfile.error instanceof Error
                  ? updateProfile.error.message
                  : t('השמירה נכשלה')}
              </span>
            )}
          </div>
        </form>
      )}
    </SectionCard>
  );
};

export default ProfileSection;
