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

  // The official launch starts everyone from zero, once per device. Graphics, controls, language and map belong to the
  // device and stay. Backups here and saves in the cloud (hof-cloud) carry the same number: older ones are not brought back.
  const SEASON = window.HOF_SEASON = 1;
  try {
    if (storage.getItem('hof.season') !== String(SEASON)) {
      storage.setItem('hof.season', String(SEASON)); // first: storage that cannot keep it must not be cleared on every start
      const old = storage.getItem('aegis2.alpha.loadout');
      for (const key of ['aegis2.alpha.loadout', 'aegis2.local.lobby.v1', 'aegis2.local.player-profile.v1', 'aegis2.operatorSkin', 'hof.progress.v1', 'hof.wallet.v1', 'hof.gate.v1', 'hof.cloud.meta.v1', 'hof.net.name']) storage.removeItem(key);
      const { profiles, blueprints, loadouts, loadout, weapon, primary, secondary, playerName, ...device } = JSON.parse(old || '{}');
      if (old) storage.setItem('aegis2.alpha.loadout', JSON.stringify(device));
    }
  } catch (_) { /* no storage, or a broken save: nothing to keep */ }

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
      tx.objectStore(STORE).put({ key, value: String(value), season: SEASON, updatedAt: Date.now() });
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
        if (current === null && backup?.season === SEASON && typeof backup.value === 'string' && storage) {
          try { Storage.prototype.setItem.call(storage, key, backup.value); current = backup.value; } catch (_) {}
        }
        if (current !== null) await writeValue(key, current).catch(() => {});
      }
    } catch (error) {
      console.warn('[AEGIS] Persistent settings backup unavailable; localStorage fallback remains active.', error);
    }

  })();
  // The game starts once the saves are back; a browser that never answers (old iOS) must not hold it.
  window.__aegisStorageReady = Promise.race([storageReady, new Promise(resolve => setTimeout(resolve, 2500))]);
  // Not awaited: Firefox asks the player first.
  (async () => {
    try {
      if (navigator.storage?.persisted) persistGranted = await navigator.storage.persisted();
      if (!persistGranted && navigator.storage?.persist) persistGranted = await navigator.storage.persist();
    } catch (_) { persistGranted = false; }
  })();

  // Nothing waits for the worker: on a first visit it took up to 7.7 s before the engine even started to download.
  (async () => {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try {
      const scriptBase = new URL(document.currentScript?.src || location.href, location.href);
      const scriptURL = new URL('../sw.js', scriptBase);
      const scopeURL = new URL('../', scriptBase);
      await navigator.serviceWorker.register(scriptURL.href, { scope: scopeURL.pathname, updateViaCache: 'none' });
      serviceWorkerState = 'registered';
      if (navigator.serviceWorker.controller) serviceWorkerState = 'controlled';
      else navigator.serviceWorker.addEventListener('controllerchange', () => { serviceWorkerState = 'controlled'; }, { once: true });
    } catch (error) {
      serviceWorkerState = 'failed';
      console.warn('[AEGIS] Offline asset cache unavailable; normal network loading remains active.', error);
    }
  })();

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
