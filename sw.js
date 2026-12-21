"use strict";
const CACHE_NAME="craze-shell-v3";
const scopeUrl=new URL(self.registration.scope);
const BASE=scopeUrl.pathname;
const CORE=["","index.html","studio/","studio/index.html","studio/studio.css","studio/studio.js","arcade/","arcade/game.html","profile/","games/","assets/css/styles.css","assets/css/library.css","assets/css/player.css","assets/js/app.js","assets/js/pwa.js","assets/favicon.svg","manifest.webmanifest","data/featured.json"].map(path=>BASE+path);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE.map(async path => {
      try {
        await cache.add(new Request(new URL(path, scopeUrl), { cache: "reload" }));
      } catch (error) {
        console.warn("CrazE cache skipped:", path, error);
      }
    }));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith("craze-shell-") && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname.endsWith("/api") || url.pathname.includes("/api/")) return;

  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(request, { ignoreSearch: true })
        || await cache.match(BASE + "index.html")
        || Response.error();
    }));
    return;
  }

  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && response.type === "basic") {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});