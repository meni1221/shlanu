/**
 * Web Push, from the page's side.
 *
 * A browser subscribes with a VAPID public key, receives an endpoint from its
 * push service, and hands both to the API. From then on a notification is
 * delivered by the operating system even when this tab is closed — which is the
 * whole point on a phone.
 *
 * Split by concern: `environment` (can this browser do push), `prompt` (the
 * once-per-device offer), `serviceWorker` (registration and key decoding) and
 * `subscription` (the server round-trips). This barrel keeps the public
 * surface that `lib/push` always had.
 */

export { pushEnvironment } from './environment';
export type { PushEnvironment } from './environment';
export { hasDismissedPushPrompt, rememberPushPromptDismissed } from './prompt';
export { registerServiceWorker, urlBase64ToUint8Array } from './serviceWorker';
export {
  getPushConfig,
  readPushState,
  sendTestPush,
  subscribeToPush,
  unsubscribeFromPush,
} from './subscription';
export type { PushConfig, PushState } from './subscription';
