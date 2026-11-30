// Incrémenter VERSION à chaque mise à jour de l'application
const VERSION = 'extraits-v41';
// Tous ces fichiers doivent exister sur le site : s'il en manque un, la mise à jour hors connexion échoue
const FILES = ['./', './index.html', './config.js', './supabase-2.118.0.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
// Connexion lente : au-delà de ce délai, la version enregistrée sur le téléphone s'affiche
// (la version du réseau est quand même gardée pour la prochaine ouverture)
const NETWORK_WAIT = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors connexion ou trop lent.
// Seuls les fichiers de l'app sont concernés : Supabase ne passe pas par ici.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const network = fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      return caches.open(VERSION).then((c) => c.put(req, copy)).then(() => res, () => res);
    }
    return res;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (!cached) {
      // Rien en mémoire : on attend le réseau (ou la page d'accueil enregistrée si hors connexion)
      return network.catch(() => caches.match('./index.html'));
    }
    const slow = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_WAIT));
    // Erreur du serveur (500…) : la version enregistrée plutôt qu'une page cassée
    return Promise.race([network.then((r) => (r.ok ? r : cached), () => cached), slow]);
  })());
});
