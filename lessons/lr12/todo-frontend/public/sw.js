"use strict";
(() => {
  // src/sw.ts
  var sw = self;
  var CACHE_NAME = "todo-pwa-v1";
  var APP_SHELL = ["/", "/index.html", "/offline.html"];
  async function cacheResponse(request, response) {
    if (!response.ok) {
      return response;
    }
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
    return response;
  }
  async function networkFirst(request) {
    try {
      const response = await fetch(request);
      return cacheResponse(request, response);
    } catch {
      const cached = await caches.match(request);
      if (cached) {
        return cached;
      }
      if (request.mode === "navigate" || request.destination === "document") {
        const offlinePage = await caches.match("/offline.html");
        if (offlinePage) {
          return offlinePage;
        }
      }
      return new Response("Offline", {
        status: 503,
        statusText: "Offline"
      });
    }
  }
  sw.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(APP_SHELL);
        await sw.skipWaiting();
      })()
    );
  });
  sw.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
        await sw.clients.claim();
      })()
    );
  });
  sw.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") {
      return;
    }
    event.respondWith(networkFirst(event.request));
  });
})();
