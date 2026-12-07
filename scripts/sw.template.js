// FORM service worker. Generated into out/sw.js by scripts/build-sw.mjs, which
// fills in the build version and the list of every exported file.
//
// The whole app is precached at install, so it launches and navigates with no
// network at all. User data lives in IndexedDB and is never touched here.

const VERSION = "__VERSION__";
const CACHE = `form-${VERSION}`;
const PRECACHE = __PRECACHE__;
// "/" locally, "/form/" on GitHub Pages.
const ROOT = new URL(self.registration.scope).pathname;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Add individually: one failed request must not abort the whole install.
      await Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {})));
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
      // Next.js appends cache-busting query strings to route payloads; the
      // precached copy is keyed without them.
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;

      if (req.mode === "navigate") {
        const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
        const page = await cache.match(path);
        if (page) return page;
      }

      try {
        const res = await fetch(req);
        if (res.ok && res.type === "basic") cache.put(req, res.clone());
        return res;
      } catch (err) {
        if (req.mode === "navigate") {
          const home = await cache.match(ROOT);
          if (home) return home;
        }
        throw err;
      }
    })(),
  );
});
