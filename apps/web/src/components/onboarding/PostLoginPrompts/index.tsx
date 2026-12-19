import { useCallback, useEffect, useRef, useState } from 'react';
import { IconBellRinging, IconDeviceMobilePlus, IconShare } from '@tabler/icons-react';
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
import { t } from '../../../lib/i18n';

type Step = 'waiting' | 'install' | 'notifications' | 'done';

/**
 * Chrome fires `beforeinstallprompt` on its own schedule after load; this is
 * how long the install offer waits for it before moving on, so a browser
 * that cannot install never blocks the notifications offer behind it.
 */
const INSTALL_EVENT_GRACE_MS = 1600;
/** Let the dashboard paint (and the first-run tour finish) before popping up. */
const START_DELAY_MS = 700;
const TOUR_POLL_MS = 1500;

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
 */
const PostLoginPrompts = () => {
  const toast = useToast();
  const [step, setStep] = useState<Step>('waiting');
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
      toast.success(t('ההתראות הופעלו במכשיר הזה'));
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

  if (step !== 'install' && step !== 'notifications') return null;

  const isInstall = step === 'install';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-canvas sm:items-center sm:bg-ink/50 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-login-prompt-title"
    >
      <div className="flex w-full flex-col items-center justify-center gap-4 bg-surface px-6 py-10 text-center sm:max-w-md sm:rounded-12 sm:shadow-modal">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sage-light text-forest">
          {isInstall ? (
            <IconDeviceMobilePlus className="h-8 w-8" />
          ) : (
            <IconBellRinging className="h-8 w-8" />
          )}
        </span>

        <h2 id="post-login-prompt-title" className="text-xl font-bold text-ink">
          {isInstall
            ? t('הוסיפו את שלנו למסך הבית')
            : t('להפעיל התראות?')}
        </h2>

        {isInstall ? (
          promptEvent ? (
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              {t('התקינו את שלנו כמו אפליקציה: פתיחה במסך מלא ובקיצור דרך אחד, בלי לחפש בדפדפן.')}
            </p>
          ) : (
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              {t('ב-Safari: לוחצים על')}{' '}
              <IconShare className="inline h-4 w-4 align-text-bottom" aria-label={t('שיתוף')} />{' '}
              {t('ואז בוחרים «הוספה למסך הבית». האפליקציה תיפתח במסך מלא, כמו כל אפליקציה אחרת.')}
            </p>
          )
        ) : (
          <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
            {t(
              'כך תקבלו עדכון כשמישהו במשפחה מדווח על התינוק, כשמשימה משויכת אליכם וכשנוספת הוצאה — גם כשהאפליקציה סגורה.',
            )}
          </p>
        )}

        <div className="mt-2 flex w-full max-w-sm flex-col gap-2">
          {isInstall ? (
            <>
              {promptEvent && (
                <button
                  type="button"
                  className="btn-primary w-full"
                  onClick={() => void install()}
                  disabled={busy}
                >
                  <IconDeviceMobilePlus className="h-4 w-4" />
                  {t('הוספה למסך הבית')}
                </button>
              )}
              <button
                type="button"
                className="btn-ghost w-full"
                onClick={dismissInstall}
                disabled={busy}
              >
                {promptEvent ? t('לא עכשיו') : t('הבנתי')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() => void enableNotifications()}
                disabled={busy}
              >
                <IconBellRinging className="h-4 w-4" />
                {t('הפעלת התראות')}
              </button>
              <button
                type="button"
                className="btn-ghost w-full"
                onClick={dismissNotifications}
                disabled={busy}
              >
                {t('לא עכשיו')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PostLoginPrompts;
