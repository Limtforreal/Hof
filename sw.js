/* AEGIS persistent asset cache. Requires HTTPS or localhost. */
'use strict';
const SHELL_CACHE = 'aegis-shell-v349';
// Keep the asset cache stable between app releases. Versioned URLs in the app
// invalidate changed JS/GLB assets without forcing a 139 MB redownload.
const ASSET_CACHE = 'aegis-assets-v1';
const MAX_ENTRIES = 1400;
const STATIC_FILE = /\.(?:js|mjs|css|json|glb|gltf|png|jpe?g|webp|avif|wav|mp3|ogg|ttf|woff2?|wasm|efk|efkmodel|dds|hdr)$/i;
const CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'unpkg.com']);
const SHELL_FILES = [
  './index.html',
  './src/aegis-persistence-241.js?v=331',
  './src/hof-cloud-config.js?v=298',
  './src/hof-cloud-1.0.js?v=343',
  './src/aegis-2.4.6.js?v=349',
  './src/aegis-lobby-2.4.17.css?v=258',
  './src/hof-ui-2.5.0.css?v=346',
  './src/hof-optics-3.7.0.css?v=336',
  './src/hof-killcast-4.0.css?v=291',
  './src/hof-noir-5.0.css?v=349',
  './src/hof-wheel-1.0.css?v=348',
  './src/effekseer-bridge.js?v=189',
  './src/catalog.json',
  './src/ui.css?v=1.5.4',
  './src/hud-1.1.9.css?v=1.5.4',
  './src/lobby-1.2.0.css?v=1.5.4',
  './src/concept-1.2.1.css?v=1.5.4',
  './src/immersion-1.2.4.css?v=1.5.4',
  './src/graphics-1.2.4.css?v=1.5.4',
  './src/boot-1.2.6.css',
  './src/gunsmith-1.3.7.css?v=154',
  './src/hud-1.4.1.css?v=154',
  './src/hof-official-ui-1.0.css?v=154',
  './src/hof-mw2019-ui-1.5.css?v=154',
  './src/hof-reference-1.5.1.css?v=154',
  './src/hof-live-lobby-1.5.2.css?v=154',
  './src/hof-live-lobby-1.5.3.css?v=154',
  './src/hof-hub-1.5.4.css?v=154',
  './src/hof-header-clean-1.5.5.css',
  './src/hof-phone-1.6.0.css?v=160',
  './src/hof-hit-feedback-162b.css?v=170',
  './src/aegis-1.9.4.css?v=324',
  './src/aegis-1.9.7-hit.css?v=197',
  './src/aegis-interface-2.1.0.css?v=210',
  './src/aegis-interface-2.1.1.css?v=211',
  './src/aegis-kill-medals-2.1.2.css?v=213',
  './src/aegis-combat-feedback-2.2.1.css?v=221',
  './src/hof-ui.js?v=319',
  './src/hof-reference-1.5.1.js?v=154',
  './src/hof-live-lobby-1.5.2.js?v=154',
  './src/hof-hub-1.5.7.js?v=348',
  './src/aegis-interface-2.1.1.js?v=211',
  './src/aegis-lobby-ui-2.4.12.js?v=290',
  './src/aegis-lobby-rotate-2.4.13.js?v=299',
  './src/aegis-lobby-ui-2.4.15.js?v=257',
  './src/hof-ui-2.5.0.js?v=346',
  './src/hof-noir-5.0.js?v=336',
  './src/hof-progress-1.0.js?v=308',
  './src/hof-wallet-1.0.js?v=349',
  './src/hof-wheel-1.0.js?v=349',
  './src/hof-gate-1.0.js?v=346',
  './src/hof-net-1.0.js?v=349',
  './src/hof-hudedit-1.0.js?v=342',
  './src/hof-i18n-1.0.js?v=349',
  './assets/fonts/Alexandria-Arabic-Variable.woff2',
  './assets/fonts/Cinzel-Variable.woff2',
  './assets/fonts/BarlowCondensed-400.woff2',
  './assets/fonts/BarlowCondensed-500.woff2',
  './assets/fonts/BarlowCondensed-600.woff2',
  './assets/fonts/BarlowCondensed-700.woff2',
  './assets/fonts/Barlow-400.woff2',
  './assets/fonts/Barlow-500.woff2',
  './assets/fonts/Barlow-600.woff2',
  './assets/ui/logo_v346.webp',
  './assets/ui/killfeed/astral_sky.webp',
  './assets/ui/killfeed/astral_gun.webp',
  './assets/ui/killfeed/astral_marks.svg',
  './assets/ui/icon_v346.png',
  './assets/ui/hof152/harbor.jpg',
  './assets/ui/maps/endgame.jpg',
  './assets/ui/hof152/portrait-0.jpg',
  './assets/ui/hof152/portrait-1.jpg',
  './assets/ui/hof152/portrait-2.jpg',
  './assets/ui/hof152/portrait-3.jpg',
  './assets/ui/hof152/portrait-4.jpg',
  './assets/ui/hof_ui_151/icon-optic.jpg',
  './assets/ui/hof_ui_151/icon-muzzle.jpg',
  './assets/ui/hof_ui_151/icon-underbarrel.jpg',
  './assets/ui/hof_ui_151/icon-mag.jpg',
  './assets/ui/hof_ui_151/icon-grip.jpg',
  './assets/ui/hof152/operator-fallback.webp',
  './assets/ui/hof152/lobby-fallback.webp',
  './assets/ui/hof_ui_150/operators/nova.jpg',
  './assets/ui/hof_ui_150/operators/shade.jpg',
  './assets/ui/hof_ui_150/operators/hawk.jpg',
  './assets/ui/hof_ui_150/operators/wraith.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_FILES.map(async path => {
      try {
        const url = new URL(path, self.registration.scope).href;
        const response = await fetch(url);
        if (response.ok) await cache.put(url, response.clone());
      } catch (_) { /* A failed optional shell item must not block installation. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('aegis-shell-') && name !== SHELL_CACHE).map(name => caches.delete(name)));
    // v325 replaced the weapon models and redrew their icons under the same names: drop the old copies.
    const assets = await caches.open(ASSET_CACHE);
    const stale = /\/weapon_icons400\/|\/models\/weapons\/(?!\w+_(?:v\d+|lod|godzilla)\.glb)/;
    await Promise.all((await assets.keys()).filter(r => stale.test(r.url)).map(r => assets.delete(r)));
    await self.clients.claim();
  })());
});

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_ENTRIES) return;
    // Cache.keys() is insertion ordered. Remove a small oldest batch only when
    // the browser quota is under pressure or the entry cap is exceeded.
    const remove = Math.max(32, keys.length - MAX_ENTRIES + 16);
    await Promise.all(keys.slice(0, remove).map(key => cache.delete(key)));
  } catch (_) {}
}

async function storeResponse(cache, request, response) {
  if (!response || (response.type !== 'opaque' && !response.ok) || response.status === 206) return;
  if (response.headers?.get('vary') === '*') return;
  try {
    await cache.put(request, response.clone());
  } catch (error) {
    await trimCache(cache);
    try { await cache.put(request, response.clone()); } catch (_) { /* Quota/private mode: network still works. */ }
  }
  await trimCache(cache);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const cacheableCDN = !sameOrigin && CDN_HOSTS.has(url.hostname) && /babylonjs(?:-loaders)?@8\.0\.0/.test(url.href);
  if (!sameOrigin && !cacheableCDN) return;

  if (sameOrigin && request.mode === 'navigate') {
    const scopeUrl = new URL(self.registration.scope);
    const appShellUrl = new URL('./index.html', self.registration.scope);
    const isAppShellNavigation = url.pathname === scopeUrl.pathname || url.pathname === appShellUrl.pathname;
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        // Only the game root/index page may replace the offline app-shell cache.
        // Visiting /update.html must never poison the cached game entry point.
        if (response.ok && isAppShellNavigation) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put(appShellUrl.href, response.clone());
        }
        return response;
      } catch (_) {
        if (isAppShellNavigation) {
          return (await caches.match(appShellUrl.href)) || Response.error();
        }
        return Response.error();
      }
    })());
    return;
  }

  const isStatic = cacheableCDN || STATIC_FILE.test(url.pathname) || ['script','style','image','font','audio','video'].includes(request.destination);
  if (!isStatic) return;

  event.respondWith((async () => {
    const shell = await caches.open(SHELL_CACHE);
    const shellHit = await shell.match(request, { ignoreVary: true });
    if (shellHit) return shellHit;
    const cache = await caches.open(ASSET_CACHE);
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit) return hit;
    try {
      const response = await fetch(request);
      await storeResponse(cache, request, response);
      return response;
    } catch (error) {
      const fallback = await cache.match(request, { ignoreVary: true });
      if (fallback) return fallback;
      throw error;
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'AEGIS_CACHE_STATUS' && event.ports?.[0]) {
    event.waitUntil((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const keys = await cache.keys();
      event.ports[0].postMessage({ version: '2.4.6', entries: keys.length, cache: ASSET_CACHE });
    })());
  }
});
