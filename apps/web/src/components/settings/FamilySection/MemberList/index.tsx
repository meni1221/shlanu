import { useState } from 'react';
import { IconUserMinus } from '@tabler/icons-react';
import Badge from '../../../ui/Badge';
import { useRemoveMember, useUpdateMemberRole } from '../../../../hooks/useFamily';
import { useToast } from '../../../../hooks/useToast';
import { useConfirm } from '../../../../hooks/useConfirm';
import { errorMessage } from '../../../../lib/errorMessage';
import type { FamilyMember, UserRole } from '../../../../lib/types';
import { roleLabels } from '../labels';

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
        title: 'הורדת תפקיד',
        description: member.isYou
          ? 'להוריד את עצמך מבעל/ת המשפחה לחבר/ה? לא תוכל/י יותר לערוך את המשפחה, להזמין חברים או לשנות תפקידים.'
          : `להוריד את ${member.displayName} מבעל/ת המשפחה לחבר/ה? לא תהיה לו/לה יותר אפשרות לערוך את המשפחה, להזמין חברים או לשנות תפקידים.`,
        confirmLabel: 'הורדת התפקיד',
        cancelLabel: 'ביטול',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setPendingId(member.id);
    updateRole.mutate(
      { userId: member.id, role },
      {
        onSuccess: () =>
          toast.success('התפקיד עודכן', `${member.displayName}: ${roleLabels[role]}`),
        onError: (error) => toast.error('עדכון התפקיד נכשל', errorMessage(error)),
        onSettled: () => setPendingId(null),
      }
    );
  };

  const remove = async (member: FamilyMember) => {
    const confirmed = await confirm({
      title: 'הסרת חבר/ה מהמשפחה',
      description: `להסיר את ${member.displayName} מהמשפחה? הגישה שלו/ה למשימות, ליומן, לתקציב ולתינוק תיחסם מיד. הנתונים שהוא/היא יצר/ה יישארו במשפחה.`,
      confirmLabel: 'הסרה מהמשפחה',
      cancelLabel: 'ביטול',
      tone: 'danger',
    });
    if (!confirmed) return;

    setPendingId(member.id);
    removeMember.mutate(member.id, {
      onSuccess: () => toast.success('החבר/ה הוסר/ה מהמשפחה', member.displayName),
      onError: (error) => toast.error('ההסרה נכשלה', errorMessage(error)),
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
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-light text-sm font-semibold text-forest">
            {member.displayName.charAt(0) || '?'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-ink">
              {member.displayName}
              {member.isYou && <span className="text-ink-secondary"> (את/ה)</span>}
            </span>
            <span className="block truncate text-xs text-ink-secondary">{member.email}</span>
          </span>
          {canEditRoles ? (
            <select
              className="input min-h-9 w-auto shrink-0 py-1.5 text-sm"
              value={member.role}
              disabled={pendingId === member.id}
              onChange={(event) => void changeRole(member, event.target.value as UserRole)}
              aria-label={`תפקיד של ${member.displayName}`}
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
              aria-label={`הסרת ${member.displayName} מהמשפחה`}
              title="הסרה מהמשפחה"
            >
              <IconUserMinus className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
      {members.length === 0 && <li className="text-sm text-ink-secondary">אין חברים להצגה</li>}
    </ul>
  );
};

export default MemberList;
