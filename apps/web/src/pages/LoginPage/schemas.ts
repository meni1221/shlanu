import { z } from 'zod';
import { t } from '../../lib/i18n';

export const loginSchema = z.object({
  email: z.string().email(t('כתובת אימייל לא תקינה')),
  password: z.string().min(1, t('נדרש סיסמה')),
});

export type LoginFormData = z.infer<typeof loginSchema>;
