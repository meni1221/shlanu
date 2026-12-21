import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Modal from '../../../ui/Modal';
import { CURRENCY_LABELS } from '../../../../lib/format';
import type { Currency, CurrentFamily } from '../../../../lib/types';
import { familySchema, type FamilyFormData } from '../schemas';
import { t } from '../../../../lib/i18n';
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '../../../../lib/locale';

interface EditFamilyModalProps {
  open: boolean;
  family: CurrentFamily;
  isPending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (values: FamilyFormData) => void;
}

const TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'Asia/Jerusalem', label: t('ירושלים (ישראל)') },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: t('לונדון') },
  { value: 'Europe/Berlin', label: t('ברלין') },
  { value: 'Europe/Paris', label: t('פריז') },
  { value: 'America/New_York', label: t('ניו יורק') },
  { value: 'America/Los_Angeles', label: t("לוס אנג\\'לס") },
  { value: 'Asia/Dubai', label: t('דובאי') },
  { value: 'Australia/Sydney', label: t('סידני') },
];

/** Dialog for the family owner to edit the family details. */
const EditFamilyModal = ({
  open,
  family,
  isPending,
  error,
  onClose,
  onSubmit,
}: EditFamilyModalProps) => {
  const form = useForm<FamilyFormData>({
    resolver: zodResolver(familySchema),
    defaultValues: {
      name: family.name,
      defaultCurrency: family.defaultCurrency as Currency,
      defaultLocale: family.defaultLocale,
      timezone: family.timezone,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: family.name,
        defaultCurrency: family.defaultCurrency as Currency,
        defaultLocale: family.defaultLocale,
        timezone: family.timezone,
      });
    }
  }, [open, family, form]);

  const timezoneOptions = TIMEZONES.some((zone) => zone.value === family.timezone)
    ? TIMEZONES
    : [{ value: family.timezone, label: family.timezone }, ...TIMEZONES];

  return (
    <Modal
      open={open}
      title={t('עריכת פרטי המשפחה')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="family-form"
            className="btn-primary btn-sm"
            disabled={isPending}
          >
            {isPending ? t('שומר…') : t('שמירת שינויים')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="family-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="family-name" className="label">
            {t('שם המשפחה')}
          </label>
          <input
            id="family-name"
            className={`input ${form.formState.errors.name ? 'input-error' : ''}`}
            {...form.register('name')}
          />
          {form.formState.errors.name && (
            <p className="mt-1 text-xs text-error">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="family-currency" className="label">
              {t('מטבע ברירת מחדל')}
            </label>
            <select id="family-currency" className="input" {...form.register('defaultCurrency')}>
              {(['ILS', 'USD', 'EUR', 'GBP'] as const).map((currency) => (
                <option key={currency} value={currency}>
                  {CURRENCY_LABELS[currency]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="family-locale" className="label">
              {t('שפת ברירת מחדל')}
            </label>
            <select id="family-locale" className="input" {...form.register('defaultLocale')}>
              {SUPPORTED_LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {LOCALE_LABELS[locale]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="family-timezone" className="label">
            {t('אזור זמן')}
          </label>
          <select id="family-timezone" className="input" {...form.register('timezone')}>
            {timezoneOptions.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </select>
          {form.formState.errors.timezone && (
            <p className="mt-1 text-xs text-error">{form.formState.errors.timezone.message}</p>
          )}
        </div>

        {Boolean(error) && (
          <p className="text-xs text-error" role="alert">
            {error instanceof Error ? error.message : t('שמירת השינויים נכשלה')}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default EditFamilyModal;
