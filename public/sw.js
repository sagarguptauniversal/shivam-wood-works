// Full-Site PWA Service Worker for Shivam Wood Works (Public + ERP Shell)
// Security guarantee: NEVER caches /api/* responses or authenticated /erp/* HTML/data.

const STATIC_CACHE = "sww-static-v3";
const RUNTIME_CACHE = "sww-runtime-v3";

const PRECACHE_ASSETS = [
  "/offline.html",
  "/manifest.json",
  "/erp-manifest.json",
  "/logo.webp",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-icon.png",
  "/favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache private API calls
  if (url.pathname.startsWith("/api/")) return;

  // For authenticated ERP navigations: always go to network (no stale/shared-device leaks),
  // showing the clean branded offline screen if internet is lost.
  if (url.pathname.startsWith("/erp")) {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(() => caches.match("/offline.html"))
      );
    }
    return;
  }

  // Static Next.js hashed assets & brand assets: Cache-first for instant repeat loads
  if (
    url.pathname.startsWith("/_next/static/") ||
    PRECACHE_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Public website pages (/, /products/*): Network-first so live stock stays fresh,
  // falling back to cached page or branded offline.html when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("/offline.html"))
        )
    );
  }
});
