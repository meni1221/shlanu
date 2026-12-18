import { useEffect, useState } from 'react';
import { IconDeviceMobilePlus, IconShare, IconX } from '@tabler/icons-react';
import {
  hasDismissedInstall,
  isIosDevice,
  isStandalone,
  rememberInstallDismissed,
  type InstallPromptEvent,
} from '../../../lib/install';
import { t } from '../../../lib/i18n';

/**
 * An offer to keep the app on the home screen, shown once on the dashboard.
 *
 * Chrome and Android hand us an event we can use for a real install prompt.
 * iOS never does, so Safari gets the two-step instructions instead — and every
 * other browser gets nothing at all, because a card that cannot do anything is
 * just an interruption.
 */
const InstallPrompt = () => {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(() => hasDismissedInstall() || isStandalone());
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      // The browser would show its own mini-infobar; the card is the offer.
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };

    const onInstalled = () => setInstalled(true);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    rememberInstallDismissed();
    setHidden(true);
  };

  const install = async () => {
    if (!promptEvent) return;

    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;

    // The event can only be used once, whatever the answer was.
    setPromptEvent(null);

    if (outcome === 'accepted') setInstalled(true);
    else dismiss();
  };

  if (hidden || installed || isStandalone()) return null;

  const showIosInstructions = !promptEvent && isIosDevice();

  if (!promptEvent && !showIosInstructions) return null;

  return (
    <section
      className="mb-4 flex items-start gap-3 rounded-12 border border-border bg-sage-light/50 p-4"
      aria-label={t('התקנת האפליקציה')}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-4 bg-white text-forest">
        <IconDeviceMobilePlus className="h-5 w-5" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{t('שלנו — קיצור דרך במסך הבית')}</p>

        {showIosInstructions ? (
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {t('ב-Safari: לוחצים על')}{' '}
            <IconShare className="inline h-4 w-4 align-text-bottom" aria-label={t('שיתוף')} />{' '}
            {t(
              'ואז\n            בוחרים «הוספה למסך הבית». האפליקציה תיפתח במסך מלא, כמו כל אפליקציה אחרת.',
            )}
          </p>
        ) : (
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {t('התקינו את שלנו כמו אפליקציה: פתיחה במסך מלא ובקיצור דרך אחד, בלי לחפש בדפדפן.')}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {promptEvent && (
            <button type="button" className="btn-primary btn-sm" onClick={install}>
              <IconDeviceMobilePlus className="h-4 w-4" />
              {t('התקנה')}
            </button>
          )}
          <button type="button" className="btn-ghost btn-sm" onClick={dismiss}>
            {t('לא עכשיו')}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-4 text-ink-secondary transition-colors hover:bg-white hover:text-ink"
        aria-label={t('סגירת ההמלצה')}
      >
        <IconX className="h-4 w-4" />
      </button>
    </section>
  );
};

export default InstallPrompt;
