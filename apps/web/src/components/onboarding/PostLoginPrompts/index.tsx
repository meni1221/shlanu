import { useState } from 'react';
import InstallPrompt from './InstallPrompt';
import PartnerInvitePrompt from './PartnerInvitePrompt';
import { clearPartnerInvitePending, hasPartnerInvitePending } from '../../../lib/partnerInvite';
import NotificationsPrompt from './NotificationsPrompt';
import { usePostLoginPrompts } from './usePostLoginPrompts';

/**
 * The two offers that greet a signed-in person, full-screen, one after the
 * other: add shlanu to the home screen, then turn notifications on.
 *
 * Each is shown only while it can still do something — not when the app is
 * already installed, not when notifications are already on or blocked, and
 * never again on a device that said "not now". iOS gets the two-step Safari
 * instructions instead of an install button, and its notifications offer
 * waits until the app really is on the home screen, because that is the
 * only place iOS allows push from.
 *
 * The sequence lives in usePostLoginPrompts; each offer is a component in
 * its own folder here, with its strings in constants.ts and its styling in
 * style.scss next to it.
 */
const PostLoginPrompts = () => {
  const {
    step,
    promptEvent,
    busy,
    dismissInstall,
    install,
    dismissNotifications,
    enableNotifications,
  } = usePostLoginPrompts();
  const [showPartnerInvite, setShowPartnerInvite] = useState(hasPartnerInvitePending);

  if (showPartnerInvite) {
    return (
      <PartnerInvitePrompt
        onDone={() => {
          clearPartnerInvitePending();
          setShowPartnerInvite(false);
        }}
      />
    );
  }

  if (step === 'install') {
    return (
      <InstallPrompt
        canInstall={Boolean(promptEvent)}
        busy={busy}
        onInstall={() => void install()}
        onDismiss={dismissInstall}
      />
    );
  }

  if (step === 'notifications') {
    return (
      <NotificationsPrompt
        busy={busy}
        onEnable={() => void enableNotifications()}
        onDismiss={dismissNotifications}
      />
    );
  }

  return null;
};

export default PostLoginPrompts;
