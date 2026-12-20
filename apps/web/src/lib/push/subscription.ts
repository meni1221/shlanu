import { api } from '../api';
import { pushEnvironment } from './environment';
import { registration, urlBase64ToUint8Array } from './serviceWorker';

export interface PushConfig {
  /** False when the server has no key pair; the settings switch is hidden. */
  enabled: boolean;
  publicKey: string | null;
}

/** What the switch should show. */
export type PushState = 'off' | 'on' | 'denied' | 'unavailable';

export const getPushConfig = (): Promise<PushConfig> => api.get<PushConfig>('/api/v1/push/config');

/** Reads the current state without prompting for anything. */
export const readPushState = async (): Promise<PushState> => {
  if (pushEnvironment() !== 'ready') return 'unavailable';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';

  const worker = await registration();
  const subscription = await worker?.pushManager.getSubscription();
  return subscription ? 'on' : 'off';
};

/**
 * Asks for permission and registers this device. Browsers only grant the
 * prompt from a user gesture, which is why this is a click and never a mount.
 */
export const subscribeToPush = async (publicKey: string): Promise<void> => {
  const worker = await registration();
  if (!worker) throw new Error('service worker is unavailable');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('notification permission was not granted');

  const existing = await worker.pushManager.getSubscription();
  const subscription =
    existing ??
    (await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error('the browser returned an incomplete subscription');
  }

  // The row may have been cleaned up on the server (a database reset, an
  // expired endpoint), so the subscription is always reported, not only when
  // this browser created it.
  await api.post('/api/v1/push/subscribe', {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  });
};

export const unsubscribeFromPush = async (): Promise<void> => {
  const worker = await registration();
  const subscription = await worker?.pushManager.getSubscription();
  if (!subscription) return;

  await api.del('/api/v1/push/subscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};

export const sendTestPush = (): Promise<{ success: boolean }> =>
  api.post<{ success: boolean }>('/api/v1/push/test');
