const CACHE = "sfc26-shell-v3";
const CACHE_PREFIX = "sfc26-shell-";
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
    Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if(event.request.method !== "GET")return;
  const cachedResponse=caches.match(event.request);
  const saveResponse=response=>{
    if(response.ok && new URL(event.request.url).origin === self.location.origin){
      const cacheWrite=caches.open(CACHE).then(cache => cache.put(event.request,response.clone()));
      event.waitUntil(cacheWrite.catch(() => {}));
    }
    return response;
  };
  const responsePromise=event.request.mode==="navigate"
    ? fetch(event.request).then(saveResponse).catch(error=>
        cachedResponse.then(cached=>cached||Promise.reject(error))
      )
    : cachedResponse.then(cached=>cached||fetch(event.request).then(saveResponse));
  event.respondWith(responsePromise);
});
