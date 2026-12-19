import { z } from 'zod';
import { BABY_COLORS } from '../../lib/babyColors';
import { t } from '../../lib/i18n';

/** A baby profile: a name, an optional birth date, and its colour. */
export const profileSchema = z.object({
  displayName: z.string().min(1, t('נדרש שם')),
  dateOfBirth: z.string().optional(),
  color: z.enum(BABY_COLORS),
});

export type ProfileFormData = z.infer<typeof profileSchema>;
