import { z } from 'zod';

export const inviteSchema = z.object({
  email: z.string().email('כתובת אימייל לא תקינה'),
  role: z.enum(['OWNER', 'MEMBER']),
});

export type InviteFormData = z.infer<typeof inviteSchema>;

export const familySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'שם המשפחה חייב להכיל בין 2 ל-60 תווים')
    .max(60, 'שם המשפחה חייב להכיל בין 2 ל-60 תווים'),
  defaultCurrency: z.enum(['ILS', 'USD', 'EUR', 'GBP']),
  defaultLocale: z.enum(['he', 'en']),
  timezone: z.string().min(1, 'נדרש אזור זמן'),
});

export type FamilyFormData = z.infer<typeof familySchema>;
