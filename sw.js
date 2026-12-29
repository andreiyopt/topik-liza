/* TOPIK Journey: cache public static assets only; never cache Supabase/auth requests. */
'use strict';
const CACHE_PREFIX = 'topik-liza-pwa-';
const CACHE = CACHE_PREFIX + 'v3';
const ROOT = new URL(self.registration.scope);
const url = path => new URL(path, ROOT).href;
const CORE = [
  "index.html",
  "style.css",
  "app.js",
  "vocab-data.js",
  "vocab.js",
  "planning.js",
  "study-plus.js",
  "config.js",
  "assets/photos.js",
  "manifest.webmanifest",
  "pwa-install.js",
  "assets/pwa-icon-192.png",
  "assets/pwa-icon-512.png",
  "assets/pwa-icon-maskable.png",
  "assets/pwa-apple-touch.png"
];
const EXTRAS = [
  "assets/cat-sprites.png",
  "assets/cat-photo-01.jpg",
  "assets/cat-photo-02.jpg",
  "assets/cat-photo-03.jpg",
  "assets/cat-photo-04.jpg",
  "assets/cat-photo-05.jpg",
  "assets/cat-photo-06.jpg",
  "assets/cat-photo-07.jpg",
  "assets/cat-photo-08.jpg",
  "assets/cat-photo-09.jpg",
  "assets/cat-photo-10.jpg",
  "assets/cat-photo-11.jpg",
  "assets/cat-photo-12.jpg",
  "assets/cat-photo-13.jpg",
  "assets/cat-photo-14.jpg",
  "assets/cat-photo-15.jpg",
  "assets/cat-photo-16.jpg",
  "assets/cat-photo-17.jpg",
  "assets/cat-photo-18.jpg",
  "assets/cat-photo-19.jpg",
  "assets/cat-photo-20.jpg",
  "assets/cat-photo-21.jpg",
  "assets/cat-photo-22.jpg",
  "assets/cat-photo-23.jpg",
  "assets/cat-photo-24.jpg",
  "assets/cat-photo-25.jpg",
  "assets/cat-photo-26.jpg",
  "assets/cat-photo-27.jpg",
  "assets/cat-photo-28.jpg",
  "assets/cat-photo-29.jpg",
  "assets/cat-photo-30.jpg",
  "assets/cat-photo-31.jpg",
  "assets/cat-photo-32.jpg"
];
const corePaths = new Set(CORE.map(p => new URL(p, ROOT).pathname));
const extraPaths = new Set(EXTRAS.map(p => new URL(p, ROOT).pathname));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Fail installation rather than present a broken offline shell.
    await cache.addAll(CORE.map(p => new Request(url(p), {cache:'reload'})));
    // Photos are public resources; a missing photo must not block installation.
    await Promise.allSettled(EXTRAS.map(p => cache.add(new Request(url(p), {cache:'reload'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, {cache:'no-cache'});
    if (response.ok && response.type === 'basic') await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(key);
    if (saved) return saved;
    throw error;
  }
}
async function cacheFirst(request, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') await cache.put(key, response.clone());
  return response;
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.origin !== ROOT.origin) return;
  const path = target.pathname;
  if (request.mode === 'navigate' && (path === ROOT.pathname || path === new URL('index.html', ROOT).pathname)) {
    event.respondWith(networkFirst(request, url('index.html')));
  } else if (corePaths.has(path)) {
    event.respondWith(networkFirst(request, target.origin + path));
  } else if (extraPaths.has(path)) {
    event.respondWith(cacheFirst(request, target.origin + path));
  }
});

