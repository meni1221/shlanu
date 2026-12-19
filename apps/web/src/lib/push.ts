import { api } from './api';

/**
 * Web Push, from the page's side.
 *
 * A browser subscribes with a VAPID public key, receives an endpoint from its
 * push service, and hands both to the API. From then on a notification is
 * delivered by the operating system even when this tab is closed — which is the
 * whole point on a phone.
 */

export interface PushConfig {
  /** False when the server has no key pair; the settings switch is hidden. */
  enabled: boolean;
  publicKey: string | null;
}

/** Where this browser stands before anything is asked of it. */
export type PushEnvironment = 'unsupported' | 'ios-requires-install' | 'ready';

/** What the switch should show. */
export type PushState = 'off' | 'on' | 'denied' | 'unavailable';

const SERVICE_WORKER_URL = '/sw.js';

const PROMPT_DISMISSED_KEY = 'shlanu:push-prompt-dismissed';

/**
 * The post-login notifications offer is shown once per device: a person who
 * said "not now" can still turn notifications on in Settings, and is not
 * asked again on every sign-in.
 */
export const hasDismissedPushPrompt = (): boolean => {
  try {
    return window.localStorage.getItem(PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

export const rememberPushPromptDismissed = (): void => {
  try {
    window.localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
  } catch {
    // Storage blocked: the offer simply appears again next sign-in.
  }
};

const isStandalone = (): boolean => {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  // iOS reports an installed app through a non-standard property.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
};

const isIos = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * iOS only allows push for a web app that was added to the home screen, and
 * only from 16.4. Saying so up front is friendlier than a button that fails.
 */
export const pushEnvironment = (): PushEnvironment => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported';

  const supported =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) return 'unsupported';

  if (isIos() && !isStandalone()) return 'ios-requires-install';

  return 'ready';
};

/**
 * The VAPID key arrives Base64 URL-encoded; `subscribe` wants raw bytes.
 * Padding is optional in that encoding, so it is restored first.
 */
export const urlBase64ToUint8Array = (value: string): Uint8Array<ArrayBuffer> => {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const normalized = padded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized);

  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

/**
 * Registers the worker that shows notifications. Called once at startup so the
 * app is installable even before the person turns notifications on.
 */
export const registerServiceWorker = async (): Promise<void> => {
  if (!('serviceWorker' in navigator)) return;

  try {
    await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  } catch {
    // A blocked or unsupported worker only loses push; the app keeps working.
  }
};

const registration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;

  await registerServiceWorker();
  return (await navigator.serviceWorker.getRegistration('/')) ?? null;
};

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
