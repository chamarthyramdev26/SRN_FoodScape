self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'New Order Received', body: event.data?.text() || '' };
  }

  const title = payload.title || 'SRN FOODSCAPE — New Order';
  const options = {
    body: payload.body || 'Tap to view incoming order.',
    icon: '/favicon.png',
    badge: '/favicon.png',
    tag: payload.tag || 'srn-new-order',
    data: { url: payload.url || '/admin/orders' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/admin/orders';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) return client.navigate(targetUrl);
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
