const CACHE_NAME = 'shoo-city-legends-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './assets/images/logo.svg',
  './assets/images/icon-192.svg',
  './assets/images/icon-512.svg',
  './assets/images/hero-bg.svg',
  './assets/images/car-sports.svg',
  './assets/images/car-supercar.svg',
  './assets/images/character.svg',
  './assets/images/ui-panel.svg',
  './assets/images/splash.svg',
  './assets/images/loading.svg',
  './assets/models/vehicles.json',
  './assets/models/characters.json',
  './assets/audio/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((networkResponse) => {
      const copy = networkResponse.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      return networkResponse;
    }).catch(() => caches.match('./index.html')))
  );
});
