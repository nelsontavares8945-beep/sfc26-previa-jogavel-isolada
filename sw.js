const CACHE = "sfc26-shell-v2";
const SHELL = [
  "./",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./Chart.min.js",
  "./sfc-chart.js",
  "./sfc-audio-physics/vendor/howler.min.js",
  "./sfc-audio-physics/vendor/matter.min.js",
  "./sfc-audio-physics/sfc-audio-physics.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if(event.request.method !== "GET")return;
  const responsePromise=caches.match(event.request).then(cached => {
    if(cached)return cached;
    return fetch(event.request).then(response => {
      if(response.ok && new URL(event.request.url).origin === self.location.origin){
        const cacheWrite=caches.open(CACHE).then(cache => cache.put(event.request,response.clone()));
        event.waitUntil(cacheWrite.catch(() => {}));
      }
      return response;
    });
  });
  event.respondWith(responsePromise);
});
