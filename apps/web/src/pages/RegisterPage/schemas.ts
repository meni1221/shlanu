import { z } from 'zod';
import { t } from '../../lib/i18n';

export const registerSchema = z
  .object({
    displayName: z.string().min(2, t('שם צריך להכיל לפחות 2 תווים')),
    email: z.string().email(t('כתובת אימייל לא תקינה')),
    password: z.string().min(8, t('סיסמה צריכה להכיל לפחות 8 תווים')),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: t('הסיסמאות לא תואמות'),
    path: ['confirmPassword'],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
