/* AEGIS 2.4.1: persistent offline asset cache + local settings backup. */
(() => {
  'use strict';
  const DB_NAME = 'aegis-local-data';
  const DB_VERSION = 1;
  const STORE = 'kv';
  const PERSISTED_KEYS = ['aegis2.alpha.loadout', 'aegis2.local.lobby.v1', 'aegis2.local.player-profile.v1', 'aegis2.local.mode.v1'];
  const keySet = new Set(PERSISTED_KEYS);
  let storage = null;
  let dbPromise = null;
  let persistGranted = false;
  let indexedDBReady = false;
  let serviceWorkerState = 'unsupported';

  try { storage = window.localStorage; } catch (_) {}

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable')); return; }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
      request.onblocked = () => reject(new Error('IndexedDB upgrade blocked'));
    });
    return dbPromise;
  }

  async function readValue(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async function writeValue(key, value) {
    if (!keySet.has(key)) return;
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ key, value: String(value), updatedAt: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
    });
  }

  async function deleteValue(key) {
    if (!keySet.has(key)) return;
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }

  // Mirror game settings/progression writes to IndexedDB. localStorage remains
  // the synchronous primary store used by the existing game code.
  if (window.Storage?.prototype && storage) {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (key, value) {
      const result = originalSetItem.call(this, key, value);
      if (this === storage && keySet.has(String(key))) writeValue(String(key), String(value)).catch(() => {});
      return result;
    };
    Storage.prototype.removeItem = function (key) {
      const result = originalRemoveItem.call(this, key);
      if (this === storage && keySet.has(String(key))) deleteValue(String(key)).catch(() => {});
      return result;
    };
  }

  // Signing out waits for this: a backup left behind would bring the old player back on the next launch.
  window.hofForgetBackup = () => Promise.all(PERSISTED_KEYS.map(deleteValue));

  const storageReady = (async () => {
    try {
      await openDB();
      indexedDBReady = true;
      for (const key of PERSISTED_KEYS) {
        let current = null;
        try { current = storage?.getItem(key) ?? null; } catch (_) {}
        const backup = await readValue(key).catch(() => null);
        if (current === null && backup && typeof backup.value === 'string' && storage) {
          try { Storage.prototype.setItem.call(storage, key, backup.value); current = backup.value; } catch (_) {}
        }
        if (current !== null) await writeValue(key, current).catch(() => {});
      }
    } catch (error) {
      console.warn('[AEGIS] Persistent settings backup unavailable; localStorage fallback remains active.', error);
    }

    try {
      if (navigator.storage?.persisted) persistGranted = await navigator.storage.persisted();
      if (!persistGranted && navigator.storage?.persist) persistGranted = await navigator.storage.persist();
    } catch (_) { persistGranted = false; }
    return { indexedDB: !!dbPromise, persistent: persistGranted };
  })();
  window.__aegisStorageReady = storageReady;

  const swReady = (async () => {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return { supported: false, controlled: false };
    try {
      const scriptBase = new URL(document.currentScript?.src || location.href, location.href);
      const scriptURL = new URL('../sw.js', scriptBase);
      const scopeURL = new URL('../', scriptBase);
      const registration = await navigator.serviceWorker.register(scriptURL.href, { scope: scopeURL.pathname, updateViaCache: 'none' });
      serviceWorkerState = 'registered';
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(resolve => setTimeout(resolve, 6500))
      ]);
      if (!navigator.serviceWorker.controller) {
        await Promise.race([
          new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })),
          new Promise(resolve => setTimeout(resolve, 1200))
        ]);
      }
      serviceWorkerState = navigator.serviceWorker.controller ? 'controlled' : 'registered';
      return { supported: true, controlled: !!navigator.serviceWorker.controller, scope: registration.scope };
    } catch (error) {
      serviceWorkerState = 'failed';
      console.warn('[AEGIS] Offline asset cache unavailable; normal network loading remains active.', error);
      return { supported: true, controlled: false, error: String(error?.message || error) };
    }
  })();
  window.__aegisSWReady = swReady;


  // Some browsers grant persistent storage only after the user has interacted
  // with the origin. Retry once from a genuine user gesture when needed.
  document.addEventListener('pointerdown', () => {
    if (!persistGranted && navigator.storage?.persist) {
      navigator.storage.persist().then(value => { persistGranted = !!value; }).catch(() => {});
    }
  }, { once: true, passive: true });

  window.hofStorageReport = async () => {
    let estimate = { usage: null, quota: null };
    try { if (navigator.storage?.estimate) estimate = await navigator.storage.estimate(); } catch (_) {}
    let assetEntries = 0;
    try {
      const cache = await caches.open('aegis-assets-v1');
      assetEntries = (await cache.keys()).length;
    } catch (_) {}
    return {
      version: '2.4.1',
      serviceWorker: serviceWorkerState,
      controlled: !!navigator.serviceWorker?.controller,
      persistentStorage: persistGranted,
      indexedDBBackup: indexedDBReady,
      assetCacheEntries: assetEntries,
      usageBytes: estimate.usage ?? null,
      quotaBytes: estimate.quota ?? null
    };
  };
})();
