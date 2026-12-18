import { z } from 'zod';
import { t } from '../../lib/i18n';

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, t('הסיסמה חייבת להכיל לפחות 8 תווים')),
    confirmPassword: z.string().min(1, t('נדרש לאמת את הסיסמה')),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: t('הסיסמאות אינן זהות'),
    path: ['confirmPassword'],
  });

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
