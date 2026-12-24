const __CUR=require('./current-build.cjs');
const fs=require('fs');
const path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const runtime=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8');
const persistence=fs.readFileSync(path.join(root,'src/'+__CUR.persistenceFile+''),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
function assert(ok,msg){if(!ok)throw new Error(msg);}
assert(html.indexOf('src/'+__CUR.persistenceRef+'')<html.indexOf('src/'+__CUR.runtimeRef+''),'storage bootstrap must load before runtime');
assert(runtime.startsWith(' (async()=>{'),'runtime must wait asynchronously before reading saved state');
assert(runtime.includes('await window.__aegisStorageReady;')&&/__aegisStorageReady = Promise\.race\(\[storageReady/.test(persistence),'runtime waits for the restored saves, with a limit');
assert(!/serviceWorker\.ready|__aegisSWReady/.test(persistence+runtime),'a first visit does not wait for the service worker');
assert(runtime.includes('await buildShaders360(8,idle);'),'the match shaders are built while the menus are idle');
assert(runtime.includes('waitForSceneTextures236'),'texture readiness warm-up must run');
assert(runtime.includes('preloadCamoTextures236'),'all available Camo image variants must be warmed into persistent cache');
assert(runtime.includes('preloadCurrentWeapon236'),'selected player weapon must be warmed before deployment');
// 2.4.5 moved bot/NPC loading to after Deploy (asserted in lobby-245.cjs).
assert(runtime.includes('if(!ready||!startupWarmupDone236||playing||deploying)return;'),'deploy must wait for startup preloading');
assert(persistence.includes("indexedDB.open(DB_NAME, DB_VERSION)"),'settings backup must use IndexedDB');
assert(persistence.includes('navigator.storage.persist()'),'request persistent browser storage');
assert(persistence.includes("navigator.serviceWorker.register(scriptURL.href"),'register service worker');
assert(persistence.includes('aegis2.alpha.loadout')&&persistence.includes('aegis2.local.lobby.v1'),'mirror game settings and local match records');
assert(sw.includes("const ASSET_CACHE = 'aegis-assets-v1'"),'keep asset cache across app version updates');
assert(sw.includes("request.mode === 'navigate'"),'network-first navigation with offline shell');
assert(sw.includes('cacheFirst')===false && sw.includes('const hit = await cache.match(request'),'runtime cache-first asset fetch');
assert(sw.includes('MAX_ENTRIES = 1400'),'bounded runtime asset cache');
console.log('AEGIS 2.3.6 persistent cache/preload contract: PASS');
