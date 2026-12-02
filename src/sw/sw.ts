/// <reference lib="webworker" />
// The offline app shell. Built by the `serviceWorker` plugin in vite.config.ts into `dist/sw.js`
// (production only). The routing decisions live in routing.ts, where they are unit-tested.
import { cacheName, isStaleCache, routeFor } from './routing';

declare const self: ServiceWorkerGlobalScope;
/** Injected at build time: the files to keep for offline (index.html, built files, fonts) and the build id. */
declare const __PRECACHE__: string[];
declare const __VERSION__: string;

const CACHE = cacheName(__VERSION__);
const INDEX = '/index.html';
/** A weak signal doesn't fail, it hangs: past this, open the cached shell instead. */
const NAVIGATION_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // `reload`: straight from the network, never from the browser's HTTP cache.
      await cache.addAll(__PRECACHE__.map((url) => new Request(url, { cache: 'reload' })));
      // Take over right away: users never stay on the files of an older deploy.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (isStaleCache(name, CACHE)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function openPage(request: Request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(NAVIGATION_TIMEOUT_MS) });
    // Every app path serves the same index.html (SPA): keep the latest as the offline page.
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      const copy = response.clone();
      void caches.open(CACHE).then((cache) => cache.put(INDEX, copy));
    }
    return response;
  } catch {
    return (await (await caches.open(CACHE)).match(INDEX)) ?? Response.error();
  }
}

async function cacheFirst(request: Request) {
  const cached = await (await caches.open(CACHE)).match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    void caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const route = routeFor(request.method, request.mode, new URL(request.url), self.location.origin);
  if (route === 'navigation') event.respondWith(openPage(request));
  else if (route === 'static') event.respondWith(cacheFirst(request));
  // 'network': no respondWith, the browser does its normal request.
});
