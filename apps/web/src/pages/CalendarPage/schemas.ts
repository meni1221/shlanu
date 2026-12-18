import { z } from 'zod';
import { t } from '../../lib/i18n';

export const eventSchema = z.object({
  title: z.string().min(1, t('נדרש שם לאירוע')),
  date: z.string().min(1, t('נדרש תאריך')),
  startTime: z.string().min(1, t('נדרשת שעת התחלה')),
  endTime: z.string().min(1, t('נדרשת שעת סיום')),
  location: z.string().optional(),
  category: z.string().optional(),
  description: z.string().optional(),
  /** Minutes before the event to remind the family, as the select's value. */
  reminder: z.enum(['none', '15', '60', '1440']),
});

export type EventFormData = z.infer<typeof eventSchema>;
