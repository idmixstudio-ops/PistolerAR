// Service worker minimal : permet d'installer le jeu sur l'écran d'accueil.
// Il ne met rien en cache : chaque lancement charge la dernière version en ligne.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
