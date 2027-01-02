/* AEGIS persistent asset cache. Requires HTTPS or localhost. */
'use strict';
const SHELL_CACHE = 'aegis-shell-v436';
// Keep the asset cache stable between app releases. Versioned URLs in the app
// invalidate changed JS/GLB assets without forcing a 139 MB redownload.
const ASSET_CACHE = 'aegis-assets-v1';
const MAX_ENTRIES = 1400;
const STATIC_FILE = /\.(?:js|mjs|css|json|bin|glb|gltf|png|jpe?g|webp|ktx2|avif|wav|mp3|mp4|ogg|ttf|woff2?|wasm|efk|efkmodel|dds|hdr)$/i;
const CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'unpkg.com']);
const SHELL_FILES = [
  './index.html',
  './src/aegis-persistence-241.js?v=362',
  './src/hof-cloud-config.js?v=384',
  './src/hof-stats-1.0.js?v=396',
  './src/hof-cloud-1.0.js?v=414',
  './src/aegis-2.4.6.js?v=436',
  './src/aegis-lobby-2.4.17.css?v=377',
  './src/hof-ui-2.5.0.css?v=434',
  './src/hof-optics-3.7.0.css?v=414',
  './src/hof-killcast-4.0.css?v=414',
  './src/hof-noir-5.0.css?v=425',
  './src/hof-wheel-1.0.css?v=425',
  './src/catalog.json?v=436',
  './src/ui.css?v=351',
  './src/hud-1.1.9.css?v=351',
  './src/lobby-1.2.0.css?v=351',
  './src/concept-1.2.1.css?v=351',
  './src/immersion-1.2.4.css?v=1.5.4',
  './src/boot-1.2.6.css?v=351',
  './src/gunsmith-1.3.7.css?v=351',
  './src/hud-1.4.1.css?v=351',
  './src/hof-official-ui-1.0.css?v=351',
  './src/hof-mw2019-ui-1.5.css?v=351',
  './src/hof-reference-1.5.1.css?v=351',
  './src/hof-live-lobby-1.5.2.css?v=351',
  './src/hof-live-lobby-1.5.3.css?v=351',
  './src/hof-hub-1.5.4.css?v=351',
  './src/hof-phone-1.6.0.css?v=351',
  './src/hof-hit-feedback-162b.css?v=170',
  './src/aegis-1.9.4.css?v=360',
  './src/aegis-1.9.7-hit.css?v=197',
  './src/aegis-interface-2.1.0.css?v=351',
  './src/aegis-interface-2.1.1.css?v=351',
  './src/aegis-kill-medals-2.1.2.css?v=213',
  './src/aegis-combat-feedback-2.2.1.css?v=221',
  './src/hof-ui.js?v=418',
  './src/hof-reference-1.5.1.js?v=414',
  './src/hof-hub-1.5.7.js?v=350',
  './src/aegis-interface-2.1.1.js?v=414',
  './src/aegis-lobby-rotate-2.4.13.js?v=299',
  './src/hof-ui-2.5.0.js?v=436',
  './src/hof-noir-5.0.js?v=435',
  './src/hof-progress-1.0.js?v=398',
  './src/hof-wallet-1.0.js?v=429',
  './src/hof-wheel-1.0.js?v=434',
  './src/hof-upgrades-1.0.js?v=425',
  './src/hof-redeem-1.0.js?v=414',
  './src/hof-music-1.0.js?v=394',
  './src/hof-tips-1.0.js?v=378',
  './src/hof-gate-1.0.js?v=436',
  './src/hof-ktx-1.0.js?v=423',
  './vendor/ktx2/babylon.ktx2Decoder.js',
  './vendor/ktx2/msc_basis_transcoder.js',
  './vendor/ktx2/msc_basis_transcoder.wasm',
  './vendor/ktx2/uastc_astc.wasm',
  './vendor/ktx2/uastc_bc7.wasm',
  './vendor/ktx2/uastc_rgba8_unorm_v2.wasm',
  './vendor/ktx2/uastc_rgba8_srgb_v2.wasm',
  './vendor/ktx2/zstddec.wasm',
  './src/hof-net-1.0.js?v=436',
  './src/hof-friends-1.0.js?v=414',
  './src/hof-board-1.0.js?v=414',
  './src/hof-update-1.0.js?v=431',
  './src/hof-hudedit-1.0.js?v=434',
  './src/hof-i18n-1.0.js?v=434',
  './src/offline.json?v=434',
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
  './assets/ui/killfeed/hell_sky.webp',
  './assets/ui/killfeed/hell_gun.webp',
  './assets/ui/killfeed/hell_marks.webp',
  './assets/ui/killfeed/solstice_sky.webp',
  './assets/ui/killfeed/solstice_gun.webp',
  './assets/ui/killfeed/solstice_marks.webp',
  './assets/ui/killfeed/venom_sky.webp',
  './assets/ui/killfeed/venom_gun.webp',
  './assets/ui/killfeed/venom_marks.webp',
  './assets/ui/icon_v346.png',
  './assets/ui/hof152/harbor.jpg',
  './assets/ui/maps/bday_v423.jpg',
  './assets/ui/hof152/portrait-0.jpg',
  './assets/ui/hof152/portrait-1.jpg',
  './assets/ui/hof152/portrait-2.jpg',
  './assets/ui/hof152/portrait-3.jpg',
  './assets/ui/hof152/portrait-4.jpg',
  './assets/ui/hof_ui_151/icon-optic.jpg',
  './assets/ui/hof_ui_151/icon-muzzle.jpg',
  './assets/ui/hof_ui_151/icon-underbarrel.jpg',
  './assets/ui/hof_ui_151/icon-mag.jpg',
  './assets/ui/hof_ui_151/icon-grip.jpg'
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
    const stale = /\/weapon_icons400\/|\/models\/weapons\/(?!\w+_(?:v\d+|lod)\.glb)/;
    await Promise.all((await assets.keys()).filter(r => stale.test(r.url)).map(r => assets.delete(r)));
    await trimCache(assets);
    await self.clients.claim();
  })());
});

async function trimCache(cache, full) {
  try {
    const keys = await cache.keys();
    if (!full && keys.length <= MAX_ENTRIES) return;
    // Cache.keys() is insertion ordered. Listing it is slow, so the cap is checked once per version, not per file.
    const remove = Math.max(32, keys.length - MAX_ENTRIES + 16);
    await Promise.all(keys.slice(0, remove).map(key => cache.delete(key)));
  } catch (_) {}
}

async function storeResponse(cache, request, response) {
  if (!response || (response.type !== 'opaque' && !response.ok) || response.status === 206) return;
  if (response.headers?.get('vary') === '*') return;
  // Out of room, or private mode: make some for the next file. The network still works.
  try { await cache.put(request, response); } catch (_) { await trimCache(cache, true); }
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
      const kept = isAppShellNavigation ? await caches.match(appShellUrl.href) : null;
      const fresh = (async () => {
        const response = await fetch(request);
        // Only the game root/index page may replace the offline app-shell cache.
        // Visiting /update.html must never poison the cached game entry point.
        if (response.ok && isAppShellNavigation) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put(appShellUrl.href, response.clone());
        }
        return response;
      })();
      event.waitUntil(fresh.catch(() => {}));
      // No internet: the kept page at once. A line that hardly answers (Wi-Fi without internet): after four seconds.
      if (!kept) return fresh.catch(() => Response.error());
      return Promise.race([fresh, new Promise(resolve => setTimeout(resolve, 4000, kept))]).catch(() => kept);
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
      // The page gets the file as it comes down; the copy is written beside it.
      event.waitUntil(storeResponse(cache, request, response.clone()));
      return response;
    } catch (error) {
      // Better an older version of the file than none.
      const fallback = await caches.match(request, { ignoreVary: true, ignoreSearch: true });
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
