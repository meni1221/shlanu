import { useState } from 'react';
import { IconChevronLeft, IconUsers } from '@tabler/icons-react';
import Modal from '../../../components/ui/Modal';
import InviteForm from '../../../components/settings/FamilySection/InviteForm';
import { useFamilyMembers } from '../../../hooks/useFamily';
import { t } from '../../../lib/i18n';

/**
 * Full-width invite shortcut under the quick actions, so bringing the family
 * in does not require a trip through Settings. Prominent while the user is
 * still alone in the family, calm once other members have joined. Only the
 * family owner may invite, so members do not see a button they cannot use.
 */
const InviteFamilyButton = () => {
  const { data: members } = useFamilyMembers();
  const [open, setOpen] = useState(false);

  const isOwner = members?.find((member) => member.isYou)?.role === 'OWNER';
  if (!members || !isOwner) return null;

  const isAlone = members.length <= 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          isAlone
            ? 'btn-primary mb-4 w-full justify-between px-4 py-3'
            : 'btn-secondary btn-sm mb-4 w-full justify-between px-4'
        }
      >
        <span className="flex items-center gap-2">
          <IconUsers className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t('הזמינו את המשפחה')}
        </span>
        <IconChevronLeft
          className={`h-4 w-4 shrink-0 ${isAlone ? '' : 'text-ink-secondary'}`}
          aria-hidden="true"
        />
      </button>

      <Modal open={open} title={t('הזמינו את המשפחה')} onClose={() => setOpen(false)}>
        <InviteForm canInvite />
      </Modal>
    </>
  );
};

export default InviteFamilyButton;
