/* Aucune mise en cache : rien du SISAI ne reste sur l'appareil. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Console SISAI</title><p style="font:18px system-ui;padding:24px">Pas de connexion internet. L’application en a besoin pour fonctionner.</p>', {headers: {'Content-Type': 'text/html; charset=utf-8'}})));
});
