import { z } from 'zod';
import { t } from '../../lib/i18n';

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, t('נדרש אימייל')).email(t('כתובת אימייל לא תקינה')),
});

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
