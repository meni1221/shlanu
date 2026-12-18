/*
 * Shlanu's service worker.
 *
 * It does one job: receive a push message and show it as a system
 * notification — on the lock screen, with the app closed. There is no offline
 * cache here on purpose: the app is data-driven, and a stale task list would be
 * worse than an honest spinner.
 */

self.addEventListener('install', () => {
  // A new worker takes over as soon as it can: notifications are not versioned.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

/*
 * A fetch listener with no `respondWith` lets every request reach the network
 * untouched. It exists because an installed web app needs a service worker that
 * handles fetches to be offered as installable.
 */
self.addEventListener('fetch', () => {});

self.addEventListener('push', (event) => {
  const readPayload = () => {
    try {
      return event.data ? event.data.json() : {};
    } catch {
      return {};
    }
  };

  const payload = readPayload();

  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'עדכון חדש';
  const body = typeof payload.body === 'string' ? payload.body : 'יש עדכון חדש במשפחה';
  const url = typeof payload.url === 'string' && payload.url ? payload.url : '/app/notifications';
  const tag = typeof payload.tag === 'string' && payload.tag ? payload.tag : 'shlanu';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      dir: 'rtl',
      lang: 'he',
      icon: '/icon-192.png',
      badge: '/favicon-32.png',
      data: { url },
      vibrate: [80, 40, 80],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const target =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/app/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((client) => 'focus' in client);
      if (existing) {
        existing.navigate(target);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
