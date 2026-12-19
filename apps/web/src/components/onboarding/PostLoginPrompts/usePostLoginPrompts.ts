import { useCallback, useEffect, useRef, useState } from 'react';
import {
  hasDismissedInstall,
  isIosDevice,
  isStandalone,
  rememberInstallDismissed,
  type InstallPromptEvent,
} from '../../../lib/install';
import {
  getPushConfig,
  hasDismissedPushPrompt,
  pushEnvironment,
  readPushState,
  rememberPushPromptDismissed,
  subscribeToPush,
} from '../../../lib/push';
import { hasSeenTour } from '../../../lib/tour';
import { useScrollLock } from '../../../hooks/useScrollLock';
import { useToast } from '../../../hooks/useToast';
import {
  INSTALL_EVENT_GRACE_MS,
  POST_LOGIN_PROMPTS_TEXT,
  START_DELAY_MS,
  TOUR_POLL_MS,
} from './constants';

export type PromptStep = 'waiting' | 'install' | 'notifications' | 'done';

/**
 * The state machine behind the two post-login offers: install first, then
 * notifications, each only while it can still do something. The component
 * only renders the current step.
 */
export const usePostLoginPrompts = () => {
  const toast = useToast();
  const [step, setStep] = useState<PromptStep>('waiting');
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [pushKey, setPushKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stepRef = useRef(step);
  stepRef.current = step;

  // Full-screen offer: the page behind it must not scroll underneath.
  useScrollLock(step === 'install' || step === 'notifications');

  const showNotifications = useCallback(async () => {
    if (hasDismissedPushPrompt() || pushEnvironment() !== 'ready') {
      setStep('done');
      return;
    }

    try {
      const config = await getPushConfig();
      if (!config.enabled || !config.publicKey) {
        setStep('done');
        return;
      }
      const state = await readPushState();
      if (state !== 'off' || Notification.permission !== 'default') {
        setStep('done');
        return;
      }
      setPushKey(config.publicKey);
      setStep('notifications');
    } catch {
      setStep('done');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let graceTimer: number | undefined;
    let startTimer: number | undefined;
    let tourTimer: number | undefined;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
      // The offer is real now; if we are still waiting on it, show it.
      if (stepRef.current === 'waiting') setStep('install');
    };
    const onInstalled = () => {
      if (stepRef.current === 'install') void showNotifications();
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    const begin = () => {
      if (cancelled) return;
      if (!isStandalone() && !hasDismissedInstall()) {
        if (isIosDevice()) {
          setStep('install');
          return;
        }
        // Android/Chrome: give the install event a moment to arrive.
        graceTimer = window.setTimeout(() => {
          if (!cancelled && stepRef.current === 'waiting') void showNotifications();
        }, INSTALL_EVENT_GRACE_MS);
        return;
      }
      void showNotifications();
    };

    const waitForTour = () => {
      if (cancelled) return;
      if (hasSeenTour()) {
        startTimer = window.setTimeout(begin, START_DELAY_MS);
      } else {
        tourTimer = window.setTimeout(waitForTour, TOUR_POLL_MS);
      }
    };
    waitForTour();

    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.clearTimeout(graceTimer);
      window.clearTimeout(startTimer);
      window.clearTimeout(tourTimer);
    };
  }, [showNotifications]);

  const dismissInstall = () => {
    rememberInstallDismissed();
    void showNotifications();
  };

  const install = async () => {
    if (!promptEvent) return;
    setBusy(true);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      setPromptEvent(null);
      if (outcome !== 'accepted') rememberInstallDismissed();
    } catch {
      rememberInstallDismissed();
    } finally {
      setBusy(false);
      void showNotifications();
    }
  };

  const dismissNotifications = () => {
    rememberPushPromptDismissed();
    setStep('done');
  };

  const enableNotifications = async () => {
    if (!pushKey) return;
    setBusy(true);
    try {
      await subscribeToPush(pushKey);
      toast.success(POST_LOGIN_PROMPTS_TEXT.notificationsEnabled);
      setStep('done');
    } catch {
      // Denied or dismissed in the browser prompt: do not ask again here;
      // the settings switch remains the way back.
      rememberPushPromptDismissed();
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  return {
    step,
    promptEvent,
    busy,
    dismissInstall,
    install,
    dismissNotifications,
    enableNotifications,
  };
};
