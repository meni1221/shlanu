import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconLogout, IconPencil, IconUsers } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import {
  useCurrentFamily,
  useFamilyInvitations,
  useFamilyMembers,
  useLeaveFamily,
  useUpdateFamily,
} from '../../../hooks/useFamily';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../hooks/useConfirm';
import { errorMessage } from '../../../lib/errorMessage';
import FamilySummary from './FamilySummary';
import MemberList from './MemberList';
import InviteForm from './InviteForm';
import InvitationList from './InvitationList';
import EditFamilyModal from './EditFamilyModal';
import type { FamilyFormData } from './schemas';

/** The family card: who is in it, who was invited, and the editable family details. */
const FamilySection = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { data: family, isLoading: familyLoading } = useCurrentFamily();
  const { data: members } = useFamilyMembers();
  const { data: invitations } = useFamilyInvitations();
  const updateFamily = useUpdateFamily();
  const leaveFamily = useLeaveFamily();
  const [editOpen, setEditOpen] = useState(false);

  const isOwner = members?.find((member) => member.isYou)?.role === 'OWNER';
  const canInvite = isOwner;
  const ownerCount = members?.filter((member) => member.role === 'OWNER').length ?? 0;
  const isLastOwner = Boolean(isOwner) && ownerCount <= 1;

  const leave = async () => {
    const confirmed = await confirm({
      title: 'עזיבת המשפחה',
      description:
        'לעזוב את המשפחה? הגישה שלך למשימות, ליומן, לתקציב ולתינוק תיחסם מיד. הנתונים שיצרת יישארו במשפחה, ואפשר לחזור רק בהזמנה חדשה.',
      confirmLabel: 'עזיבת המשפחה',
      cancelLabel: 'ביטול',
      tone: 'danger',
    });
    if (!confirmed) return;

    leaveFamily.mutate(undefined, {
      onSuccess: () => {
        toast.success('עזבת את המשפחה');
        navigate('/app', { replace: true });
      },
      onError: (error) => toast.error('העזיבה נכשלה', errorMessage(error)),
    });
  };

  const submitEdit = (values: FamilyFormData) => {
    updateFamily.mutate(values, {
      onSuccess: () => {
        setEditOpen(false);
        toast.success('פרטי המשפחה עודכנו');
      },
      onError: (error) =>
        toast.error(
          'עדכון פרטי המשפחה נכשל',
          error instanceof Error ? error.message : undefined
        ),
    });
  };

  return (
    <SectionCard title="המשפחה" description="חברים והזמנות להצטרפות" icon={IconUsers}>
      <div className="space-y-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <FamilySummary family={family} isLoading={familyLoading} />
          </div>
          {isOwner && family && (
            <button
              type="button"
              className="btn-ghost btn-sm shrink-0"
              onClick={() => setEditOpen(true)}
            >
              <IconPencil className="h-4 w-4" />
              עריכה
            </button>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">חברי המשפחה</h3>
          <MemberList members={members ?? []} canEditRoles={Boolean(isOwner)} />
        </div>

        <div className="border-t border-border pt-4">
          <button
            type="button"
            className="btn-ghost btn-sm text-error"
            disabled={leaveFamily.isPending || isLastOwner}
            onClick={() => void leave()}
          >
            <IconLogout className="h-4 w-4" />
            {leaveFamily.isPending ? 'עוזב…' : 'עזיבת המשפחה'}
          </button>
          {isLastOwner && (
            <p className="mt-1 text-xs text-ink-secondary">
              את/ה בעל/ת המשפחה היחיד/ה — כדי לעזוב, קודם צריך למנות בעלים נוסף/ת.
            </p>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">הזמנות</h3>
          <InviteForm canInvite={canInvite} />
          <InvitationList invitations={invitations ?? []} canInvite={canInvite} />
        </div>
      </div>

      {family && (
        <EditFamilyModal
          open={editOpen}
          family={family}
          isPending={updateFamily.isPending}
          error={updateFamily.error}
          onClose={() => setEditOpen(false)}
          onSubmit={submitEdit}
        />
      )}
    </SectionCard>
  );
};

export default FamilySection;
