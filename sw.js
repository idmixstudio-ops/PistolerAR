// Service worker : permet d'installer le jeu et force toujours la dernière version
// de la page et du code (pas de vieille version gardée en mémoire).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/')) {
    // on passe l'adresse (et pas la requête d'origine) pour pouvoir demander "sans cache"
    e.respondWith(fetch(u.href, { cache: 'no-store', credentials: 'same-origin' }).catch(() => fetch(r)));
  }
});
