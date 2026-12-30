// NovaERP Offline-First Service Worker (Enterprise PWA)
const CACHE_VERSION = "v5";
const SHELL_CACHE = `novaerp-pwa-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `novaerp-pwa-static-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, STATIC_CACHE]);

const CRITICAL_SHELL_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon.svg",
];

const OPTIONAL_SHELL_URLS = [
  "/",
  "/dashboard",
  "/pos",
  "/sales/forms/transaction/point-of-sales",
];

const STATIC_EXT_RE = /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|ttf|otf|css|js)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(
        CRITICAL_SHELL_URLS.map((url) => shellCache.add(new Request(url, { cache: "reload" })))
      );
      await Promise.allSettled(
        OPTIONAL_SHELL_URLS.map((url) => shellCache.add(url))
      );

      // Activate immediately on first install; wait for user confirmation on updates
      if (!self.registration.active) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("novaerp-pwa-") && !ACTIVE_CACHES.has(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (type === "CLEAR_PAGE_CACHE") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const requests = await cache.keys();
        await Promise.all(
          requests.map((request) => {
            const pathname = new URL(request.url).pathname;
            if (CRITICAL_SHELL_URLS.includes(pathname)) {
              return Promise.resolve(false);
            }
            return cache.delete(request);
          })
        );
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never intercept cross-origin requests, backend APIs, WebSockets, HMR, SW itself, or RSC payloads
  if (
    url.origin !== self.location.origin ||
    url.pathname === "/sw.js" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/webpack-hmr") ||
    url.protocol === "ws:" ||
    url.protocol === "wss:" ||
    url.searchParams.has("_rsc") ||
    req.headers.get("RSC") === "1"
  ) {
    return;
  }

  // Cache-first for immutable Next.js static chunks, icons, and local static assets
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    STATIC_EXT_RE.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;

        const networkResponse = await fetch(req);
        if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
          cache.put(req, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      })
    );
    return;
  }

  // Network-first with offline fallback for full HTML page navigations
  if (req.mode !== "navigate") return;

  event.respondWith(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      try {
        const networkResponse = await fetch(req);
        const contentType = networkResponse.headers.get("content-type") || "";
        if (
          networkResponse &&
          networkResponse.ok &&
          networkResponse.type === "basic" &&
          contentType.includes("text/html")
        ) {
          shellCache.put(req, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      } catch {
        const exactMatch = await shellCache.match(req);
        if (exactMatch) return exactMatch;

        const pathnameMatch = await shellCache.match(url.pathname);
        if (pathnameMatch) return pathnameMatch;

        const offlinePage = await shellCache.match("/offline");
        if (offlinePage) return offlinePage;

        return new Response("Offline — please reconnect to NovaERP.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })()
  );
});
