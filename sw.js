const CACHE = 'merge-me-v32';
const SHELL = [
  './', './index.html', './style.css', './music.js', './art.js',
  ...['rules', 'state', 'faces', 'hud', 'collection', 'physics', 'merging', 'effects', 'powers', 'saving', 'sound',
    'play', 'results', 'jar', 'render', 'replays', 'loop', 'input', 'menus', 'settings', 'boot'].map((name) => `./game/${name}.js`),
];
// Nice to have offline; a missing one must not stop the game itself from installing.
const EXTRAS = [
  './manifest.webmanifest', './face.jpg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  ...['orchard', 'reef', 'snow', 'cosmic'].flatMap((t) => [`./themes/${t}.webp`, `./themes/${t}-thumb.webp`]),
  ...Array.from({ length: 11 }, (_, i) => [`./faces/${i + 1}.jpg`, `./cartoons/${i + 1}.svg`]).flat(),
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))
      .then(() => Promise.all(EXTRAS.map((u) => c.add(u).catch(() => {})))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          // Challenge links differ only after the "?"; they all share one stored page.
          const key = e.request.mode === 'navigate' ? e.request.url.split('?')[0] : e.request;
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
