/* HOF cloud save 2.0
 * Accounts and saves on Firebase, so progression survives a reinstall and follows the player to another device.
 *  - A guest needs no account: progress stays on the device until they sign in with Google or an email and password.
 *  - Signing in merges this device with the account's save, in both directions.
 *  - localStorage stays the game's synchronous store. This module mirrors the
 *    progression keys to the player's own Firestore document (saves/{uid}).
 * Nothing loads or runs until src/hof-cloud-config.js holds a Firebase project.
 */
(function (root) {
  'use strict';

  const SYNC_KEYS = [
    'aegis2.alpha.loadout',
    'aegis2.local.lobby.v1',
    'aegis2.local.player-profile.v1',
    'aegis2.local.mode.v1',
    'aegis2.operatorSkin',
    'hof.map',
    'hof.progress.v1',
    'hof.wallet.v1',
    'hof.gate.v1'
  ];
  // Fields of aegis2.alpha.loadout that are progression. Everything else in that
  // object is a device setting (quality, sensitivity, controls) and stays local.
  const LOADOUT_PROGRESS = ['profiles', 'blueprints', 'loadouts', 'loadout', 'weapon', 'primary', 'secondary', 'playerName'];
  const META_KEY = 'hof.cloud.meta.v1';
  const MAX_BYTES = 60000;

  const parse = s => { if (typeof s !== 'string') return null; try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch (_) { return null; } };
  const uint = v => (Number.isSafeInteger(v) && v >= 0 ? v : 0);

  /* Merge two snapshots ({key: string|null}). `localStamp` and `remoteStamp` are
   * the times of the last change on each side. Counters never go down, so a
   * stale device can never erase progress; for everything else the newer wins. */
  function merge(local, remote, localStamp, remoteStamp) {
    const out = {};
    const remoteNewer = (remoteStamp || 0) > (localStamp || 0);
    for (const key of SYNC_KEYS) {
      const l = local[key] ?? null, r = remote[key] ?? null;
      if (l === null || r === null) { out[key] = l ?? r; continue; }
      if (key === 'aegis2.local.player-profile.v1') {
        const a = parse(l) || {}, b = parse(r) || {};
        // The last change of name counts, whichever device made it; without one, the newer save.
        const at = uint(a.nameAt), bt = uint(b.nameAt), name = ((at !== bt ? bt > at : remoteNewer) ? b.name : a.name) || a.name || b.name;
        const p = { ...(remoteNewer ? { ...a, ...b } : { ...b, ...a }), totalXP: Math.max(uint(a.totalXP), uint(b.totalXP)) };
        if (typeof name === 'string') p.name = name;
        if (at || bt) p.nameAt = Math.max(at, bt);
        out[key] = JSON.stringify(p);
      } else if (key === 'hof.progress.v1') {
        // Camo progress counters per weapon: the higher count wins on each side.
        const a = parse(l) || {}, b = parse(r) || {}, A = (a.w && typeof a.w === 'object') ? a.w : {}, Bw = (b.w && typeof b.w === 'object') ? b.w : {}, w = {};
        for (const id of new Set([...Object.keys(A), ...Object.keys(Bw)])) w[id] = { k: Math.max(uint(A[id]?.k), uint(Bw[id]?.k)), h: Math.max(uint(A[id]?.h), uint(Bw[id]?.h)) };
        const open = {}; for (const f of ['o', 'c']) if (a[f] === true || b[f] === true) open[f] = true;   // owner pass, camo code
        out[key] = JSON.stringify({ v: 1, w, ...open });
      } else if (key === 'hof.wallet.v1') {
        // Coins: earned and spent totals never go down; owned items and wheel results are unions.
        const a = parse(l) || {}, b = parse(r) || {}, W = root.hofWallet || (typeof require === 'function' ? require('./hof-wallet-1.0.js') : null);
        out[key] = W && W.merge ? JSON.stringify(W.merge(a, b)) : (remoteNewer ? r : l);
      } else if (key === 'aegis2.local.lobby.v1') {
        const a = parse(l) || {}, b = parse(r) || {};
        const p = { ...b, ...a };
        for (const k of ['matches', 'wins', 'kills']) p[k] = Math.max(uint(a[k]), uint(b[k]));
        out[key] = JSON.stringify(p);
      } else if (key === 'aegis2.alpha.loadout') {
        const a = parse(l) || {}, b = parse(r) || {};
        const p = { ...a };
        const src = remoteNewer ? b : a, other = remoteNewer ? a : b;
        for (const k of LOADOUT_PROGRESS) {
          if (src[k] !== undefined) p[k] = src[k];
          else if (other[k] !== undefined) p[k] = other[k];
        }
        out[key] = JSON.stringify(p);
      } else {
        out[key] = remoteNewer ? r : l;
      }
    }
    return out;
  }

  const api = { SYNC_KEYS, LOADOUT_PROGRESS, merge };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.hofCloud = api;

  /* ---------------------------------------------------------------- runtime */
  const doc = root.document;
  const cfg = root.HOF_CLOUD_CONFIG || {};
  const configured = !!(cfg.firebase?.apiKey && cfg.firebase.projectId);
  let storage = null;
  try { storage = root.localStorage; } catch (_) {}
  const keySet = new Set(SYNC_KEYS);
  const setRaw = Storage.prototype.setItem;
  const removeRaw = Storage.prototype.removeItem;

  let auth = null, ready = false, user = null, state = configured ? 'starting' : 'off', lastError = '', lastSync = 0;
  let pushTimer = 0, pushing = null, suppress = false, leaving = false, armed = 0;
  // Redeeming a one-player code gives a guest an anonymous user; that is still a guest.
  const account = () => (user && !user.isAnonymous ? user : null);

  const readMeta = () => { try { return parse(storage.getItem(META_KEY)) || {}; } catch (_) { return {}; } };
  const writeMeta = m => { try { setRaw.call(storage, META_KEY, JSON.stringify(m)); } catch (_) {} };
  const snapshot = () => { const s = {}; for (const k of SYNC_KEYS) { try { s[k] = storage.getItem(k); } catch (_) { s[k] = null; } } return s; };
  const inMatch = () => { const hud = doc.getElementById('hud'); return !!hud && !hud.hidden; };

  // Mark progression writes so they are uploaded within a minute.
  if (storage && configured) {
    // Only a real change counts: the game rewrites unchanged values at boot.
    const watched = (self, key) => self === storage && !suppress && keySet.has(String(key));
    Storage.prototype.setItem = function (key, value) {
      // Signing out: the running game must not write the old player back before the page reloads.
      if (leaving && this === storage && keySet.has(String(key))) return;
      const watch = watched(this, key), before = watch ? this.getItem(key) : null;
      const r = setRaw.call(this, key, value);
      if (watch && before !== String(value)) touched();
      return r;
    };
    Storage.prototype.removeItem = function (key) {
      const watch = watched(this, key) && this.getItem(key) !== null;
      const r = removeRaw.call(this, key);
      if (watch) touched();
      return r;
    };
  }

  function touched() {
    const m = readMeta(); m.stamp = Date.now(); writeMeta(m);
    schedulePush();
  }
  // At most one upload a minute (the free plan counts every write); leaving the page sends what is waiting.
  function schedulePush() {
    if (!account() || pushTimer) return;
    pushTimer = setTimeout(() => { pushTimer = 0; push().catch(() => {}); }, 60000);
  }

  // Loads a library once, when it is first needed (hof-net-1.0.js uses it for the online matches).
  const scripts = {};
  api.script = (src) => scripts[src] ??= new Promise((resolve, reject) => {
    const s = doc.createElement('script');
    s.src = src; s.async = true; s.onload = resolve;
    s.onerror = () => { delete scripts[src]; s.remove(); reject(new Error('Library could not be loaded')); };
    doc.head.appendChild(s);
  });

  function fail(where, error) {
    lastError = String(error?.message || error || 'Unknown error');
    state = navigator.onLine === false ? 'offline' : 'error';
    console.warn('[HOF cloud] ' + where + ':', lastError);
    render();
  }

  async function start() {
    if (!configured || !storage) { render(); return; }
    try {
      if (!root.firebase) await api.script('vendor/firebase.js?v=13.5.1');
      root.firebase.initializeApp(cfg.firebase);
      auth = root.firebase.auth();
      await new Promise((resolve) => { auth.onAuthStateChanged((u) => { if (!leaving) { user = u; ready = true; if (!account()) state = 'guest'; render(); } resolve(); }); });
      if (account()) await pull({ reloadIfChanged: true });
    } catch (error) { fail('start', error); }
  }

  // One Firestore document over REST: its own library is three times the size of the sign-in one. Null when it is not there.
  const store = async (method, path, fields) => (await rest(method, '/' + path, fields && { fields }))?.fields;
  async function rest(method, path, content) {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${cfg.firebase.projectId}/databases/(default)/documents${path}`, {
      method, headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' }, body: content && JSON.stringify(content)
    });
    if (r.status === 404 && method === 'GET') return null;
    const body = await r.json();
    if (!r.ok) throw new Error(body.error?.message || 'HTTP ' + r.status);
    return body;
  }
  api.rest = rest;   // hof-friends-1.0.js

  // Fetch the player's save, merge it with this device, write back both ways.
  async function pull({ reloadIfChanged }) {
    if (!account()) return false;
    state = 'syncing'; render();
    let data;
    try { data = parse((await store('GET', 'saves/' + user.uid))?.data?.stringValue); } catch (error) { fail('download', error); return false; }
    const meta = readMeta();
    const local = snapshot();
    // A save from before the launch reset (aegis-persistence-241.js) counts as no save and is written over.
    const save = data?.season === root.HOF_SEASON ? data : null;
    const remoteKeys = (save && typeof save.keys === 'object' && save.keys) || {};
    const remoteStamp = Number(save?.stamp) || 0;
    // A device that has never synced with this account counts as older than the cloud.
    const localStamp = meta.uid === user.uid ? (Number(meta.stamp) || 0) : 0;
    const merged = save ? merge(local, remoteKeys, localStamp, remoteStamp) : local;

    let changedLocal = false;
    suppress = true;
    try {
      for (const k of SYNC_KEYS) {
        if (merged[k] === local[k]) continue;
        changedLocal = true;
        if (merged[k] === null) removeRaw.call(storage, k); else setRaw.call(storage, k, merged[k]);
      }
    } finally { suppress = false; }

    const needsUpload = !save || SYNC_KEYS.some(k => (merged[k] ?? null) !== (remoteKeys[k] ?? null));
    writeMeta({ ...meta, uid: user.uid, stamp: Math.max(localStamp, remoteStamp, changedLocal ? Date.now() : 0) || Date.now() });
    if (needsUpload) await push();
    else { lastSync = Date.now(); state = 'synced'; render(); }

    if (changedLocal && reloadIfChanged && !inMatch()) {
      toast('PROGRESS RESTORED FROM CLOUD');
      setTimeout(() => root.location.reload(), 900);
    }
    return changedLocal;
  }

  async function push() {
    if (!account()) return;
    if (pushing) return pushing;
    pushing = (async () => {
      const meta = readMeta();
      const body = { v: 1, season: root.HOF_SEASON, stamp: Number(meta.stamp) || Date.now(), keys: snapshot() };
      if (JSON.stringify(body).length > MAX_BYTES) { fail('upload', 'Save is too large'); return; }
      state = 'syncing'; render();
      try {
        await store('PATCH', 'saves/' + user.uid, { data: { stringValue: JSON.stringify(body) }, at: { timestampValue: new Date().toISOString() } });
      } catch (error) { fail('upload', error); return; }
      writeMeta({ ...readMeta(), uid: user.uid });
      lastSync = Date.now(); state = 'synced'; lastError = ''; render();
    })();
    try { await pushing; } finally { pushing = null; }
  }

  /* ------------------------------------------------------------ account UI */
  const $ = id => doc.getElementById(id);
  const linkedEmail = () => account()?.email || '';

  function toast(text) {
    const el = $('cloudToast'); if (!el) return;
    el.textContent = text; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function render() {
    const status = $('cloudStatus'); if (!status) return;
    const email = linkedEmail();
    const label = {
      off: 'Cloud save unavailable · Progress is saved on this device',
      starting: 'CONNECTING…',
      syncing: 'SYNCING…',
      guest: 'Guest account · Sign in to keep your progress',
      synced: 'Linked · ' + email + (lastSync ? ' · Saved ' + new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''),
      offline: 'Offline · Progress will upload when you reconnect',
      error: 'CLOUD ERROR · ' + lastError.toUpperCase().slice(0, 90)
    }[state] || '';
    status.textContent = label;
    status.dataset.state = state;
    $('cloudLinkForm').hidden = !ready;
    $('cloudGoogle').hidden = !api.hasGoogle;
    $('cloudSignOut').textContent = armed ? 'Sign out anyway' : 'Sign out';
    $('cloudLeave').hidden = !armed;
    if ($('cloudHelp')) $('cloudHelp').hidden = state === 'off';
    $('cloudEmailLabel').textContent = email ? 'Sign in with another account' : 'Sign in or create an account';
  }

  // One of the account buttons: `work` does it and may return the words to show.
  async function act(btn, work) {
    btn.disabled = true;
    try { const text = await work(); if (text) toast(text); } catch (error) { toast(words(error)); }
    finally { btn.disabled = false; render(); }
  }
  const signedInText = ({ restored }) => { $('cloudPass').value = ''; return restored ? '' : 'SIGNED IN · PROGRESS SAVED'; };
  const byEmail = () => act($('cloudSignIn'), async () => signedInText(await api.signIn($('cloudEmail').value, $('cloudPass').value)));

  // Back to the first screen with a clean device, so the next account does not mix with this one.
  async function signOut() {
    await connected();
    if (account()) {
      clearTimeout(pushTimer); pushTimer = 0;
      await pushing;
      await pull({ reloadIfChanged: false });
      if (state !== 'synced') throw new Error('Your progress is not saved yet, so you are still signed in. Check your internet and try again');
    }
    leaving = true; user = null;
    // This device only: the player stays signed in on their other devices.
    await auth.signOut().catch(() => {});
    const loadout = parse(storage.getItem('aegis2.alpha.loadout'));
    for (const k of [...SYNC_KEYS, META_KEY, 'hof.net.name']) removeRaw.call(storage, k);
    await root.hofForgetBackup?.().catch(() => {});
    if (loadout) { // graphics and controls belong to the device
      for (const k of LOADOUT_PROGRESS) delete loadout[k];
      setRaw.call(storage, 'aegis2.alpha.loadout', JSON.stringify(loadout));
    }
    root.location.reload();
  }
  api.signOut = signOut;

  async function leave() {
    if (inMatch()) { toast('Finish the match first'); return; }
    // A guest has no way back to its account, so it is asked first.
    if (!account() && !armed) { armed = setTimeout(() => { armed = 0; render(); }, 10000); render(); return; }
    const btn = $('cloudSignOut'); btn.disabled = true; toast('Signing out…');
    try { await signOut(); } catch (error) { toast(words(error)); btn.disabled = false; }
  }

  function wire() {
    if (!$('cloudStatus')) return;
    $('cloudGoogle').addEventListener('click', () => act($('cloudGoogle'), async () => signedInText(await api.google())));
    $('cloudSignIn').addEventListener('click', byEmail);
    $('cloudForgot').addEventListener('click', () => act($('cloudForgot'), async () => { await api.resetPassword($('cloudEmail').value); return 'RESET LINK SENT · CHECK YOUR EMAIL'; }));
    $('cloudSignOut').addEventListener('click', leave);
    for (const id of ['cloudEmail', 'cloudPass']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter') byEmail(); });
    render();
  }

  root.addEventListener('online', () => { if (account()) pull({ reloadIfChanged: false }).catch(() => {}); else if (!ready && state !== 'starting') { state = 'starting'; start(); } });
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden' && pushTimer) { clearTimeout(pushTimer); pushTimer = 0; push().catch(() => {}); } });

  /* ------------------------------------------- shared by Settings and the first-launch screen (hof-gate-1.0.js) */
  const words = (e) => String(e?.message || e || 'Error');
  const OFFLINE = 'No connection. Check your internet and try again', DOWN = 'Accounts are not available right now. Try again later';
  // Firebase's errors in plain words (the Arabic is in hof-i18n-1.0.js).
  const WHY = {
    'invalid-credential': 'Wrong password. If you joined with Google, use the Google button', 'wrong-password': 'Wrong password. If you joined with Google, use the Google button',
    'invalid-email': 'Enter a valid email', 'missing-email': 'Enter a valid email', 'weak-password': 'Use at least 6 characters for the password', 'password-does-not-meet-requirements': 'Use at least 6 characters for the password',
    'too-many-requests': 'Too many tries. Wait a minute', 'quota-exceeded': 'Too many tries. Wait a minute', 'network-request-failed': OFFLINE,
    'popup-blocked': 'The browser blocked the Google window. Tap the button again', 'popup-closed-by-user': 'The Google window was closed. Try again', 'cancelled-popup-request': 'The Google window was closed. Try again',
    'unauthorized-domain': DOWN, 'operation-not-allowed': DOWN, 'user-disabled': DOWN, 'internal-error': DOWN
  };
  const friendly = (e) => {
    const code = String(e?.code || '').replace('auth/', '');
    if (code) console.warn('[HOF cloud]', code);
    return new Error(WHY[code] || words(e).slice(0, 90));
  };
  const cleanEmail = (email) => {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email');
    return email;
  };
  // Resolves once we know who is signed in, or rejects when accounts are unavailable.
  const connected = (ms = 15000) => new Promise((resolve, reject) => {
    if (!configured) { reject(new Error(DOWN)); return; }
    const t0 = Date.now();
    (function wait() {
      if (ready) { resolve(); return; }
      if (state === 'error' || state === 'offline' || Date.now() - t0 > ms) { reject(new Error(navigator.onLine === false ? OFFLINE : DOWN)); return; }
      setTimeout(wait, 150);
    })();
  });
  // After a sign-in: merge this device with the account's save. `restored` means the account brought progress and the
  // page is about to reload with it.
  const signedIn = async (credential) => {
    user = credential.user;
    render();
    const restored = await pull({ reloadIfChanged: true }).catch((e) => { fail('download', e); return false; });
    return { restored };
  };
  // Google does not sign in inside the built-in browsers of other apps: there it is email and password. The Android app opens the phone's browser for it.
  api.hasGoogle = !!root.Capacitor || !/; wv\)|FBAN|FBAV|Instagram|musical_ly|Bytedance/i.test(navigator.userAgent || '');
  // Call it straight from the click: a browser only opens the window for a touch.
  api.google = async () => {
    if (root.Capacitor) {
      await api.script('src/hof-handoff-1.0.js?v=401');
      const t = await root.hofHandoff.ask(cfg).catch(() => { throw new Error(navigator.onLine === false ? OFFLINE : DOWN); });
      if (!t) throw new Error(WHY['popup-closed-by-user']);
      await connected();
      return signedIn(await auth.signInWithCredential(root.firebase.auth.GoogleAuthProvider.credential(t.idToken || null, t.accessToken || null)).catch((error) => { throw friendly(error); }));
    }
    if (!ready) await connected();
    const provider = new root.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    let credential;
    try { credential = await auth.signInWithPopup(provider); } catch (error) { throw friendly(error); }
    return signedIn(credential);
  };
  // One step for new and returning players: a new email makes the account, a known one opens it.
  api.signIn = async (email, password) => {
    email = cleanEmail(email);
    if (String(password || '').length < 6) throw new Error(WHY['weak-password']);
    await connected();
    let credential;
    try {
      credential = await auth.createUserWithEmailAndPassword(email, password).catch((error) => {
        if (error.code !== 'auth/email-already-in-use') throw error;
        return auth.signInWithEmailAndPassword(email, password);
      });
    } catch (error) { throw friendly(error); }
    return signedIn(credential);
  };
  api.resetPassword = async (email) => {
    email = cleanEmail(email);
    await connected();
    auth.languageCode = storage.getItem('hof.lang') === 'ar' ? 'ar' : 'en';
    await auth.sendPasswordResetEmail(email).catch((error) => { if (error.code !== 'auth/user-not-found') throw friendly(error); });
  };

  api.status = () => ({ configured, state, user: user ? { id: user.uid, anonymous: !!user.isAnonymous, email: linkedEmail() } : null, lastSync, lastError });
  api.syncNow = () => pull({ reloadIfChanged: false });
  // A code only one player may use: true for the first who asks (docs/cloud-save/firestore.rules). Throws when it cannot be checked.
  api.claim = async (code) => {
    await connected();
    if (!user) user = (await auth.signInAnonymously()).user;
    const path = 'codes/' + code;
    let held = await store('GET', path);
    if (!held) {
      try { held = await store('PATCH', path + '?currentDocument.exists=false', { by: { stringValue: user.uid } }); }
      catch (error) { held = await store('GET', path); if (!held) throw error; }   // somebody else was faster
    }
    return held.by.stringValue === user.uid;
  };

  const boot = () => {
    wire();
    // Start after the lobby has painted so the first frame is not delayed.
    const go = () => { start(); };
    if ('requestIdleCallback' in root) root.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
