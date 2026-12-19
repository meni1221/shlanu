import { useState } from 'react';
import { IconUserPlus } from '@tabler/icons-react';
import Modal from '../../../ui/Modal';
import InviteForm from '../../../settings/FamilySection/InviteForm';
import { useFamilyMembers } from '../../../../hooks/useFamily';
import { t } from '../../../../lib/i18n';

/**
 * Prominent invite pill in the header, like the share button in Google Docs
 * or Notion: visible on every signed-in screen, with text and not just an
 * icon, opening the invite dialog directly instead of a trip through
 * Settings. Only the family owner may invite, so members do not see a
 * button they cannot use. Short label on phones, full label on wide screens.
 * px sizes like the rest of the header, so the accessibility font-size
 * setting cannot inflate it past the fixed header height.
 */
const InviteFamilyButton = () => {
  const { data: members } = useFamilyMembers();
  const [open, setOpen] = useState(false);

  const isOwner = members?.find((member) => member.isYou)?.role === 'OWNER';
  if (!members || !isOwner) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('הזמינו את המשפחה')}
        title={t('הזמינו את המשפחה')}
        className="flex h-[40px] shrink-0 items-center gap-[6px] rounded-full bg-forest px-[14px] text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-forest-deep active:bg-forest-deep"
      >
        <IconUserPlus className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span className="md:hidden">{t('הזמינו')}</span>
        <span className="hidden md:inline">{t('הזמינו את המשפחה')}</span>
      </button>

      <Modal open={open} title={t('הזמינו את המשפחה')} onClose={() => setOpen(false)}>
        <InviteForm canInvite />
      </Modal>
    </>
  );
};

export default InviteFamilyButton;
