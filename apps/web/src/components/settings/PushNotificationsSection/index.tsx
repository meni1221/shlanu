import { useEffect, useState } from 'react';
import { IconBellRinging, IconDeviceMobile, IconSend } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import SwitchRow from '../../ui/Switch';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../lib/errorMessage';
import {
  getPushConfig,
  pushEnvironment,
  readPushState,
  sendTestPush,
  subscribeToPush,
  unsubscribeFromPush,
  type PushConfig,
  type PushState,
} from '../../../lib/push';
import { t } from '../../../lib/i18n';

/**
 * The switch that turns system notifications on for this device.
 *
 * It is per device, not per account: a phone and a laptop are two answers. The
 * copy says so, because "I turned it on" on a desktop is not what people mean
 * when they expect the phone to buzz.
 */
const PushNotificationsSection = () => {
  const toast = useToast();
  const environment = pushEnvironment();

  const [config, setConfig] = useState<PushConfig | null>(null);
  const [state, setState] = useState<PushState>('off');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const nextConfig = await getPushConfig();
        const nextState = nextConfig.enabled ? await readPushState() : 'unavailable';

        // A phone can change hands: the browser keeps its subscription, but the
        // row may still point at the person who was signed in before. Claiming
        // it again on load is one small request and stops the previous account
        // from receiving this device's notifications.
        if (nextState === 'on' && nextConfig.publicKey) {
          await subscribeToPush(nextConfig.publicKey).catch(() => undefined);
        }

        if (!cancelled) {
          setConfig(nextConfig);
          setState(nextState);
        }
      } catch {
        // A server without push is not an error worth a toast: the section
        // explains itself instead.
        if (!cancelled) {
          setConfig({ enabled: false, publicKey: null });
          setState('unavailable');
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async (next: boolean) => {
    if (!config?.publicKey) return;

    setBusy(true);
    try {
      if (next) {
        await subscribeToPush(config.publicKey);
        setState('on');
        toast.success(t('ההתראות הופעלו במכשיר הזה'));
      } else {
        await unsubscribeFromPush();
        setState('off');
        toast.success(t('ההתראות כובו במכשיר הזה'));
      }
    } catch (error) {
      const denied = typeof Notification !== 'undefined' && Notification.permission === 'denied';
      setState(denied ? 'denied' : next ? 'off' : 'on');
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      await sendTestPush();
      toast.success(t('התראת הבדיקה נשלחה למכשירים הרשומים'));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const note = () => {
    if (environment === 'unsupported') {
      return t('הדפדפן הזה לא תומך בהתראות מערכת. נסו Chrome, Edge או Safari עדכני.');
    }
    if (environment === 'ios-requires-install') {
      return t(
        'באייפון ההתראות עובדות רק כששלנו מותקנת במסך הבית: שתפו ← "הוספה למסך הבית", פתחו משם ואז הפעילו.',
      );
    }
    if (environment === 'ready' && state === 'denied') {
      return t(
        'חסמתם התראות לאתר הזה בדפדפן. אפשר לפתוח אותן שוב דרך סמל המנעול ליד הכתובת ← התראות.',
      );
    }
    if (config && !config.enabled) {
      return t('שרת ההתראות עדיין לא הוגדר, ולכן אי אפשר להפעיל התראות במכשיר כרגע.');
    }
    return t('ההתראות מגיעות גם כשהאפליקציה סגורה, ישר למסך הנעילה. ההגדרה היא לכל מכשיר בנפרד.');
  };

  const canToggle = environment === 'ready' && Boolean(config?.publicKey) && state !== 'denied';

  return (
    <SectionCard
      title={t('התראות במכשיר')}
      description={t('עדכונים למסך הטלפון, גם כששלנו סגורה')}
      icon={IconBellRinging}
      action={
        state === 'on' ? (
          <button type="button" className="btn-secondary btn-sm" onClick={test} disabled={busy}>
            <IconSend className="h-4 w-4" />
            {t('התראת בדיקה')}
          </button>
        ) : undefined
      }
    >
      {config === null ? (
        <p className="text-sm text-ink-secondary">{t('טוען…')}</p>
      ) : (
        <div className="space-y-3">
          {canToggle ? (
            <SwitchRow
              icon={<IconDeviceMobile className="h-4 w-4" />}
              label={t('הפעלת התראות במכשיר הזה')}
              description={
                state === 'on'
                  ? t('המכשיר הזה רשום ויקבל התראות.')
                  : t('הדפדפן יבקש אישור — בלי אישור אין התראות.')
              }
              checked={state === 'on'}
              disabled={busy}
              onChange={(next) => void toggle(next)}
            />
          ) : null}

          <p className="text-xs text-ink-secondary">{note()}</p>
        </div>
      )}
    </SectionCard>
  );
};

export default PushNotificationsSection;
