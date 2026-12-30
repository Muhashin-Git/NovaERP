// NovaERP Offline-First Service Worker (Phase 3 PWA)
const CACHE_NAME = "novaerp-pwa-v4";
const SHELL_URLS = [
  "/",
  "/dashboard",
  "/sales/forms/transaction/point-of-sales",
  "/pos",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept backend API, WebSocket upgrades, Next.js internals/HMR, or RSC payloads
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/") ||
    url.protocol === "ws:" ||
    url.protocol === "wss:" ||
    url.searchParams.has("_rsc") ||
    req.headers.get("RSC") === "1"
  ) {
    return;
  }

  // Only handle offline fallback for full page navigations
  if (req.mode !== "navigate") return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const cloned = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, cloned)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("/pos")))
  );
});
