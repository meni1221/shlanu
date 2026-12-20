const SERVICE_WORKER_URL = '/sw.js';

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

export const registration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;

  await registerServiceWorker();
  return (await navigator.serviceWorker.getRegistration('/')) ?? null;
};
