const CACHE_NAME = "ielts-platform-public-shell-v2";
const STATIC_ROUTES = ["/", "/ielts-general-online", "/question-bank", "/practice", "/offline", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ROUTES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const isPrivate = url.pathname.includes("/api/") || url.pathname.includes("/dashboard") || url.pathname.includes("/billing") || url.pathname.includes("/pricing") || url.pathname.includes("/teacher") || url.pathname.includes("/admin") || url.pathname.includes("audio/speaking") || url.pathname.includes("reports/student");
  if (event.request.method !== "GET" || isPrivate) return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).catch(() => caches.match("/offline"))));
});