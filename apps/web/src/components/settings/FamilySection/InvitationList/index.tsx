import { IconTrash } from '@tabler/icons-react';
import Badge from '../../../ui/Badge';
import { useRevokeInvitation } from '../../../../hooks/useFamily';
import { useToast } from '../../../../hooks/useToast';
import { useConfirm } from '../../../../hooks/useConfirm';
import { errorMessage } from '../../../../lib/errorMessage';
import { formatDate } from '../../../../lib/format';
import type { FamilyInvitation } from '../../../../lib/types';
import { invitationLabels, invitationVariant } from '../labels';
import { t } from '../../../../lib/i18n';

interface InvitationListProps {
  invitations: FamilyInvitation[];
  /** Only the family owner may revoke a pending invitation. */
  canInvite: boolean;
}

/** The invitations sent so far, with their state and expiry. */
const InvitationList = ({ invitations, canInvite }: InvitationListProps) => {
  const revokeInvitation = useRevokeInvitation();
  const toast = useToast();
  const confirm = useConfirm();

  const revoke = async (id: string, email: string) => {
    const confirmed = await confirm({
      title: t('ביטול הזמנה'),
      description: t('לבטל את ההזמנה שנשלחה אל {0}? הקישור שכבר נשלח יפסיק לעבוד.', [email]),
      confirmLabel: t('ביטול ההזמנה'),
      cancelLabel: t('סגירה'),
      tone: 'danger',
    });

    if (!confirmed) return;

    revokeInvitation.mutate(id, {
      onSuccess: () => toast.success(t('ההזמנה בוטלה'), email),
      onError: (error) => toast.error(t('ביטול ההזמנה נכשל'), errorMessage(error)),
    });
  };

  return (
    <ul className="space-y-2">
      {invitations.map((invitation) => (
        <li
          key={invitation.id}
          className="flex flex-wrap items-center gap-2 rounded-4 border border-border px-3 py-2"
        >
          <span className="min-w-0 flex-1 truncate text-sm text-ink" dir={invitation.email ? 'ltr' : undefined}>
            {invitation.email ?? t('הזמנת סריקה')}
          </span>
          <Badge variant={invitationVariant[invitation.status]}>
            {invitationLabels[invitation.status]}
          </Badge>
          <span className="text-xs text-ink-secondary">
            {t('עד')} {formatDate(invitation.expiresAt)}
          </span>
          {canInvite && invitation.status === 'PENDING' && (
            <button
              type="button"
              className="btn-ghost btn-sm text-error"
              onClick={() => revoke(invitation.id, invitation.email ?? t('הזמנת סריקה'))}
              disabled={revokeInvitation.isPending}
              aria-label={t('ביטול ההזמנה {0}', [invitation.email ?? t('הזמנת סריקה')])}
            >
              <IconTrash className="h-4 w-4" />
              {t('ביטול')}
            </button>
          )}
        </li>
      ))}
      {invitations.length === 0 && (
        <li className="text-sm text-ink-secondary">{t('אין הזמנות ממתינות')}</li>
      )}
    </ul>
  );
};

export default InvitationList;
