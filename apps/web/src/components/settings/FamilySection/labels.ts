import type { FamilyInvitation } from '../../../lib/types';
import { t } from '../../../lib/i18n';

export const roleLabels: Record<string, string> = {
  OWNER: t('בעל/ת המשפחה'),
  MEMBER: t('חבר/ה'),
};

export const invitationVariant: Record<
  FamilyInvitation['status'],
  'success' | 'warning' | 'neutral'
> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  EXPIRED: 'neutral',
};

export const invitationLabels: Record<FamilyInvitation['status'], string> = {
  PENDING: t('ממתינה'),
  ACCEPTED: t('אושרה'),
  EXPIRED: t('פגה תוקף'),
};
