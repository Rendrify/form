// FORM service worker. Generated into dist/sw.js by scripts/build-sw.mjs.
// The whole app is precached, so it opens and navigates with no network.
// User data lives in IndexedDB and is never touched here.

const VERSION = "__VERSION__";
const CACHE = `form-${VERSION}`;
const PRECACHE = __PRECACHE__.map((u) => new URL(u, self.registration.scope).href);
const INDEX = new URL("./", self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {})));
      // Take over at once, also from the earlier FORM. An open page keeps the
      // code it already loaded and offers a reload (see Shell).
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("form-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Every page is index.html: routes live in the URL hash.
      if (req.mode === "navigate") {
        const page = await cache.match(INDEX);
        if (page) return page;
      }
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok && res.type === "basic") cache.put(req, res.clone());
        return res;
      } catch (err) {
        if (req.mode === "navigate") {
          const home = await cache.match(INDEX);
          if (home) return home;
        }
        throw err;
      }
    })(),
  );
});
