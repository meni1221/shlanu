/**
 * Which push services this server is willing to POST to.
 *
 * A subscription endpoint is a URL the client hands us and the server later
 * sends a signed request to, so accepting any https URL turns the API into
 * an SSRF oracle: a signed-in user could point it at an internal address
 * (cloud metadata, a private service) and have the server call it. Real
 * browser subscriptions only ever come from the browser vendor's push
 * service, so the endpoint host must belong to one of them.
 *
 * Matching is by exact host or dot-suffix, never by substring, so
 * `fcm.googleapis.com.evil.example` and `evilfcm.googleapis.com` fail.
 */
const ALLOWED_EXACT_HOSTS = new Set([
  // Chrome / Chromium (FCM), including the legacy GCM host.
  'fcm.googleapis.com',
  'android.googleapis.com',
  // Firefox (Mozilla autopush).
  'updates.push.services.mozilla.com',
  // Safari (Apple Push Notification service, web push).
  'web.push.apple.com',
]);

const ALLOWED_HOST_SUFFIXES = [
  // Mozilla autopush shards.
  '.push.services.mozilla.com',
  // Apple web-push shards (e.g. api.push.apple.com).
  '.push.apple.com',
  // Edge / Windows (WNS channel URIs live on per-region subdomains).
  '.notify.windows.com',
  '.wns.windows.com',
];

/** True only for an https URL on a known browser push service. */
export const isAllowedPushEndpoint = (endpoint: unknown): endpoint is string => {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }

  if (url.protocol !== 'https:') return false;
  // Credentials in the URL would be sent to the push service; a real
  // subscription endpoint never carries any.
  if (url.username || url.password) return false;
  // Push services listen on 443; an explicit other port is a probe.
  if (url.port && url.port !== '443') return false;

  const host = url.hostname.toLowerCase();
  if (ALLOWED_EXACT_HOSTS.has(host)) return true;
  return ALLOWED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
};

/** Decodes base64url (padding optional); null when it is not base64url. */
const decodeBase64Url = (value: unknown): Buffer | null => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return null;
  try {
    return Buffer.from(value, 'base64url');
  } catch {
    return null;
  }
};

/**
 * The two keys a browser generates per device, checked by shape: `p256dh`
 * is an uncompressed P-256 point (65 bytes, 0x04 prefix) and `auth` is a
 * 16-byte secret. Anything else cannot be a real subscription, and storing
 * it only gives the delivery path garbage to sign requests with.
 */
export const isValidPushKeys = (keys: { p256dh?: unknown; auth?: unknown }): boolean => {
  const p256dh = decodeBase64Url(keys?.p256dh);
  const auth = decodeBase64Url(keys?.auth);
  return (
    p256dh !== null &&
    p256dh.length === 65 &&
    p256dh[0] === 0x04 &&
    auth !== null &&
    auth.length === 16
  );
};

/** Devices one account may register; a phone, a tablet and a few browsers fit. */
export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;
