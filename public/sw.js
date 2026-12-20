/* PhoneBot service worker: precaches the app shell and serves it offline. */
const CACHE = "phonebot-v1";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

// Add each shell URL independently so one missing asset cannot fail the whole install.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })))),
    ),
  );
});

// Drop old caches and take over open tabs so updates apply cleanly.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The update toast asks the waiting worker to activate immediately.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

// API traffic and non-GET requests always go straight to the network.
function isBypassed(request, url) {
  return request.method !== "GET" || url.pathname.startsWith("/api/");
}

// Hashed Next assets and icons never change in place, so cache-first is safe.
function isStaticAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

// Network-first for pages, falling back to the cached shell when offline.
async function handleNavigation(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      cache.put("/", response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(request)) || (await cache.match("/"));
    return cached || Response.error();
  }
}

// Cache-first for static assets, storing a fresh copy on the first miss.
async function handleStatic(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isBypassed(request, url)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (isStaticAsset(url)) {
    event.respondWith(handleStatic(request));
  }
});
