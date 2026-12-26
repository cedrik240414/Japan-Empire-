// Kleiner Service-Worker, damit man Japan Empire als App installieren kann. Er speichert nichts – Updates kommen immer sofort.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { });
