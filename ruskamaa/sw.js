/* Vain vuoroilmoitukset: ei välimuistia, joten peli päivittyy aina palvelimelta */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Ruskamaa', { body: d.body || 'Pelissä tapahtui jotain', tag: 'peli-' + (d.code || ''), renotify: true, icon: 'kuvake-192.png', data: { code: d.code } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const code = (e.notification.data || {}).code;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(w => w.url.includes('/ruskamaa/')); if (c) { c.postMessage({ code }); return c.focus(); } return self.clients.openWindow('/ruskamaa/' + (code ? '?peli=' + encodeURIComponent(code) : '')); }));
});
