// Part of the service worker: runs when a notification arrives, even with the app closed.
// Messages come in empty, so the words live here.

self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Your minutes are up', {
      body: 'The time you set aside has ended.',
      icon: 'icon-192.png',
      tag: 'session-end', // a newer one replaces an older one
      silent: true,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const page = new URL('#/gate?session=over', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window' });
      if (!open) return self.clients.openWindow(page);
      await open.focus();
      open.postMessage('session-over'); // the app shows a note, so nothing half-written is lost
    })(),
  );
});
