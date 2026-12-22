import { z } from 'zod';
import { t } from '../../../lib/i18n';

export const inviteSchema = z.object({
  email: z.string().email(t('כתובת אימייל לא תקינה')),
  role: z.enum(['OWNER', 'MEMBER']),
});

export type InviteFormData = z.infer<typeof inviteSchema>;

export const familySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, t('שם המשפחה חייב להכיל בין 2 ל-60 תווים'))
    .max(60, t('שם המשפחה חייב להכיל בין 2 ל-60 תווים')),
  defaultCurrency: z.enum(['ILS', 'USD', 'EUR', 'GBP']),
  defaultLocale: z.enum(['he', 'en', 'es', 'fr', 'de', 'ar', 'ru', 'pt-BR']),
  timezone: z.string().min(1, t('נדרש אזור זמן')),
});

export type FamilyFormData = z.infer<typeof familySchema>;
