import { useState } from 'react';
import { IconUserMinus } from '@tabler/icons-react';
import Badge from '../../../ui/Badge';
import { useRemoveMember, useUpdateMemberRole } from '../../../../hooks/useFamily';
import { useToast } from '../../../../hooks/useToast';
import { useConfirm } from '../../../../hooks/useConfirm';
import { errorMessage } from '../../../../lib/errorMessage';
import type { FamilyMember, UserRole } from '../../../../lib/types';
import { roleLabels } from '../labels';
import { t } from '../../../../lib/i18n';

interface MemberListProps {
  members: FamilyMember[];
  /** Only the family owner may change member roles; everyone else sees a badge. */
  canEditRoles: boolean;
}

/** Who belongs to the family, with their role — editable by the family owner. */
const MemberList = ({ members, canEditRoles }: MemberListProps) => {
  const updateRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const toast = useToast();
  const confirm = useConfirm();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const changeRole = async (member: FamilyMember, role: UserRole) => {
    if (role === member.role) return;

    // Demoting an owner removes their family-wide permissions, so it asks
    // first; promoting a member is additive and goes straight through.
    if (member.role === 'OWNER' && role === 'MEMBER') {
      const confirmed = await confirm({
        title: t('הורדת תפקיד'),
        description: member.isYou
          ? t(
              'להוריד את עצמך מבעל/ת המשפחה לחבר/ה? לא תוכל/י יותר לערוך את המשפחה, להזמין חברים או לשנות תפקידים.',
            )
          : t(
              'להוריד את {0} מבעל/ת המשפחה לחבר/ה? לא תהיה לו/לה יותר אפשרות לערוך את המשפחה, להזמין חברים או לשנות תפקידים.',
              [member.displayName],
            ),
        confirmLabel: t('הורדת התפקיד'),
        cancelLabel: t('ביטול'),
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setPendingId(member.id);
    updateRole.mutate(
      { userId: member.id, role },
      {
        onSuccess: () =>
          toast.success(t('התפקיד עודכן'), `${member.displayName}: ${roleLabels[role]}`),
        onError: (error) => toast.error(t('עדכון התפקיד נכשל'), errorMessage(error)),
        onSettled: () => setPendingId(null),
      },
    );
  };

  const remove = async (member: FamilyMember) => {
    const confirmed = await confirm({
      title: t('הסרת חבר/ה מהמשפחה'),
      description: t(
        'להסיר את {0} מהמשפחה? הגישה שלו/ה למשימות, ליומן, לתקציב ולתינוק תיחסם מיד. הנתונים שהוא/היא יצר/ה יישארו במשפחה.',
        [member.displayName],
      ),
      confirmLabel: t('הסרה מהמשפחה'),
      cancelLabel: t('ביטול'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setPendingId(member.id);
    removeMember.mutate(member.id, {
      onSuccess: () => toast.success(t('החבר/ה הוסר/ה מהמשפחה'), member.displayName),
      onError: (error) => toast.error(t('ההסרה נכשלה'), errorMessage(error)),
      onSettled: () => setPendingId(null),
    });
  };

  return (
    <ul className="space-y-2">
      {members.map((member) => (
        <li
          key={member.id}
          className="flex items-center gap-3 rounded-4 border border-border px-3 py-2"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-light text-sm font-semibold text-forest-text">
            {member.displayName.charAt(0) || '?'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-ink">
              {member.displayName}
              {member.isYou && <span className="text-ink-secondary"> {t('(את/ה)')}</span>}
            </span>
            <span className="block truncate text-xs text-ink-secondary">{member.email}</span>
          </span>
          {canEditRoles ? (
            <select
              className="input min-h-9 w-auto shrink-0 py-1.5 text-sm"
              value={member.role}
              disabled={pendingId === member.id}
              onChange={(event) => void changeRole(member, event.target.value as UserRole)}
              aria-label={t('תפקיד של {0}', [member.displayName])}
            >
              <option value="OWNER">{roleLabels.OWNER}</option>
              <option value="MEMBER">{roleLabels.MEMBER}</option>
            </select>
          ) : (
            <Badge variant={member.role === 'OWNER' ? 'success' : 'neutral'}>
              {roleLabels[member.role] ?? member.role}
            </Badge>
          )}
          {canEditRoles && !member.isYou && (
            <button
              type="button"
              className="btn-ghost btn-sm shrink-0 text-error"
              disabled={pendingId === member.id}
              onClick={() => void remove(member)}
              aria-label={t('הסרת {0} מהמשפחה', [member.displayName])}
              title={t('הסרה מהמשפחה')}
            >
              <IconUserMinus className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
      {members.length === 0 && (
        <li className="text-sm text-ink-secondary">{t('אין חברים להצגה')}</li>
      )}
    </ul>
  );
};

export default MemberList;
