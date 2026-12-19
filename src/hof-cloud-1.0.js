/* HOF cloud save 1.0
 * Keeps each player's progression in Supabase so it survives a reinstall and
 * follows them to another device.
 *  - Every player gets a silent guest account on first launch (anonymous sign-in).
 *  - Settings > Account links the guest to an email with a 6-digit code, and the
 *    same code flow restores the account on a new phone or browser.
 *  - localStorage stays the game's synchronous store. This module mirrors the
 *    progression keys to the `player_saves` row of the signed-in player.
 * Nothing loads or runs until src/hof-cloud-config.js holds a project URL and key.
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
  const LOADOUT_PROGRESS = ['profiles', 'blueprints', 'weapon', 'playerName'];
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
        const name = (remoteNewer ? b.name : a.name) || a.name || b.name;
        const p = { ...(remoteNewer ? { ...a, ...b } : { ...b, ...a }), totalXP: Math.max(uint(a.totalXP), uint(b.totalXP)) };
        if (typeof name === 'string') p.name = name;
        out[key] = JSON.stringify(p);
      } else if (key === 'hof.progress.v1') {
        // Camo progress counters per weapon: the higher count wins on each side.
        const a = parse(l) || {}, b = parse(r) || {}, A = (a.w && typeof a.w === 'object') ? a.w : {}, Bw = (b.w && typeof b.w === 'object') ? b.w : {}, w = {};
        for (const id of new Set([...Object.keys(A), ...Object.keys(Bw)])) w[id] = { k: Math.max(uint(A[id]?.k), uint(Bw[id]?.k)), h: Math.max(uint(A[id]?.h), uint(Bw[id]?.h)) };
        const o = a.o === true || b.o === true;
        out[key] = JSON.stringify(o ? { v: 1, w, o } : { v: 1, w });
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
  const configured = typeof cfg.url === 'string' && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.url) && typeof cfg.anonKey === 'string' && cfg.anonKey.length > 20;
  let storage = null;
  try { storage = root.localStorage; } catch (_) {}
  const keySet = new Set(SYNC_KEYS);
  const setRaw = Storage.prototype.setItem;
  const removeRaw = Storage.prototype.removeItem;

  let client = null, user = null, state = configured ? 'starting' : 'off', lastError = '', lastSync = 0;
  let pushTimer = 0, pushing = null, suppress = false, pendingEmail = '', pendingMode = '';

  const readMeta = () => { try { return parse(storage.getItem(META_KEY)) || {}; } catch (_) { return {}; } };
  const writeMeta = m => { try { setRaw.call(storage, META_KEY, JSON.stringify(m)); } catch (_) {} };
  const snapshot = () => { const s = {}; for (const k of SYNC_KEYS) { try { s[k] = storage.getItem(k); } catch (_) { s[k] = null; } } return s; };
  const inMatch = () => { const hud = doc.getElementById('hud'); return !!hud && !hud.hidden; };

  // Mark progression writes so they are uploaded a few seconds later.
  if (storage && configured) {
    // Only a real change counts: the game rewrites unchanged values at boot.
    const watched = (self, key) => self === storage && !suppress && keySet.has(String(key));
    Storage.prototype.setItem = function (key, value) {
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
    schedulePush(5000);
  }
  function schedulePush(ms) {
    if (!client || !user) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { push().catch(() => {}); }, ms);
  }

  function loadLibrary() {
    if (root.supabase?.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = doc.createElement('script');
      s.src = 'vendor/supabase.js?v=2.120.1';
      s.async = true;
      s.onload = () => (root.supabase?.createClient ? resolve() : reject(new Error('Cloud library missing')));
      s.onerror = () => reject(new Error('Cloud library could not be loaded'));
      doc.head.appendChild(s);
    });
  }

  function fail(where, error) {
    lastError = String(error?.message || error || 'Unknown error');
    state = navigator.onLine === false ? 'offline' : 'error';
    console.warn('[HOF cloud] ' + where + ':', lastError);
    render();
  }

  async function start() {
    if (!configured || !storage) { render(); return; }
    try {
      await loadLibrary();
      client = root.supabase.createClient(cfg.url.replace(/\/$/, ''), cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'hof.cloud.auth' }
      });
      let { data } = await client.auth.getSession();
      if (!data?.session) {
        const res = await client.auth.signInAnonymously();
        if (res.error) throw res.error;
        data = res.data;
      }
      user = data.session.user;
      client.auth.onAuthStateChange((_event, session) => { if (session?.user) user = session.user; render(); });
      await pull({ reloadIfChanged: true });
    } catch (error) { fail('start', error); }
  }

  // Fetch the player's row, merge it with this device, write back both ways.
  async function pull({ reloadIfChanged }) {
    if (!client || !user) return false;
    state = 'syncing'; render();
    const { data, error } = await client.from('player_saves').select('data').eq('user_id', user.id).maybeSingle();
    if (error) { fail('download', error); return false; }
    const meta = readMeta();
    const local = snapshot();
    const remoteKeys = (data?.data && typeof data.data.keys === 'object' && data.data.keys) || {};
    const remoteStamp = Number(data?.data?.stamp) || 0;
    // A device that has never synced with this account counts as older than the cloud.
    const localStamp = meta.uid === user.id ? (Number(meta.stamp) || 0) : 0;
    const merged = data ? merge(local, remoteKeys, localStamp, remoteStamp) : local;

    let changedLocal = false;
    suppress = true;
    try {
      for (const k of SYNC_KEYS) {
        if (merged[k] === local[k]) continue;
        changedLocal = true;
        if (merged[k] === null) removeRaw.call(storage, k); else setRaw.call(storage, k, merged[k]);
      }
    } finally { suppress = false; }

    const needsUpload = !data || SYNC_KEYS.some(k => (merged[k] ?? null) !== (remoteKeys[k] ?? null));
    writeMeta({ ...meta, uid: user.id, stamp: Math.max(localStamp, remoteStamp, changedLocal ? Date.now() : 0) || Date.now() });
    if (needsUpload) await push();
    else { lastSync = Date.now(); state = 'synced'; render(); }

    if (changedLocal && reloadIfChanged && !inMatch()) {
      toast('PROGRESS RESTORED FROM CLOUD');
      setTimeout(() => root.location.reload(), 900);
    }
    return changedLocal;
  }

  async function push() {
    if (!client || !user) return;
    if (pushing) return pushing;
    pushing = (async () => {
      const meta = readMeta();
      const body = { v: 1, stamp: Number(meta.stamp) || Date.now(), keys: snapshot() };
      if (JSON.stringify(body).length > MAX_BYTES) { fail('upload', 'Save is too large'); return; }
      state = 'syncing'; render();
      const { error } = await client.from('player_saves').upsert({ user_id: user.id, data: body, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) { fail('upload', error); return; }
      writeMeta({ ...readMeta(), uid: user.id });
      lastSync = Date.now(); state = 'synced'; lastError = ''; render();
    })();
    try { await pushing; } finally { pushing = null; }
  }

  /* ------------------------------------------------------------ account UI */
  const $ = id => doc.getElementById(id);
  const linkedEmail = () => (user && !user.is_anonymous && user.email) || '';

  function toast(text) {
    const el = $('cloudToast'); if (!el) return;
    el.textContent = text; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function render() {
    const status = $('cloudStatus'); if (!status) return;
    const email = linkedEmail();
    const label = {
      off: 'CLOUD SAVE UNAVAILABLE · PROGRESS IS SAVED ON THIS DEVICE',
      starting: 'CONNECTING…',
      syncing: 'SYNCING…',
      synced: (email ? 'LINKED · ' + email.toUpperCase() : 'GUEST ACCOUNT · LINK AN EMAIL TO KEEP YOUR PROGRESS') + (lastSync ? ' · SAVED ' + new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''),
      offline: 'OFFLINE · PROGRESS WILL UPLOAD WHEN YOU RECONNECT',
      error: 'CLOUD ERROR · ' + lastError.toUpperCase().slice(0, 90)
    }[state] || '';
    status.textContent = label;
    status.dataset.state = state;
    const ready = !!client && !!user;
    $('cloudLinkForm').hidden = !ready;
    $('cloudCodeRow').hidden = !pendingEmail;
    $('cloudSignOut').hidden = !email;
    if ($('cloudHelp')) $('cloudHelp').hidden = state === 'off';
    $('cloudEmailLabel').textContent = email ? 'SIGN IN WITH ANOTHER EMAIL' : 'LINK OR RESTORE WITH YOUR EMAIL';
  }

  async function sendCode() {
    const email = String($('cloudEmail').value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('ENTER A VALID EMAIL'); return; }
    const btn = $('cloudSend'); btn.disabled = true;
    try {
      let mode = 'login', res;
      if (user?.is_anonymous) {
        // Keep this guest's progress: attach the email to it.
        res = await client.auth.updateUser({ email });
        mode = 'link';
        if (res.error && /already|exist|registered|taken/i.test(res.error.message || '')) {
          // The email already owns an account: sign in to it; progress is merged.
          res = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
          mode = 'login';
        }
      } else {
        res = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      }
      if (res.error) throw res.error;
      pendingEmail = email; pendingMode = mode;
      toast('CODE SENT · CHECK YOUR EMAIL');
      render();
      $('cloudCode').focus();
    } catch (error) { toast(String(error?.message || error).toUpperCase().slice(0, 80)); }
    finally { btn.disabled = false; }
  }

  async function verifyCode() {
    const token = String($('cloudCode').value || '').replace(/\s+/g, '');
    if (!/^\d{6,10}$/.test(token)) { toast('ENTER THE CODE FROM THE EMAIL'); return; }
    const btn = $('cloudVerify'); btn.disabled = true;
    try {
      const { data, error } = await client.auth.verifyOtp({ email: pendingEmail, token, type: pendingMode === 'link' ? 'email_change' : 'email' });
      if (error) throw error;
      if (data?.user) user = data.user;
      else { const s = await client.auth.getSession(); if (s.data?.session) user = s.data.session.user; }
      pendingEmail = ''; pendingMode = '';
      $('cloudCode').value = '';
      toast('EMAIL LINKED');
      await pull({ reloadIfChanged: true });
    } catch (error) { toast(String(error?.message || error).toUpperCase().slice(0, 80)); }
    finally { btn.disabled = false; render(); }
  }

  async function signOut() {
    if (!client) return;
    await push().catch(() => {});
    await client.auth.signOut().catch(() => {});
    // Local progress stays on the device; a fresh guest account takes it over.
    writeMeta({});
    user = null; state = 'starting'; render();
    const res = await client.auth.signInAnonymously();
    if (res.error) { fail('guest', res.error); return; }
    user = res.data.session.user;
    await push().catch(() => {});
  }

  function wire() {
    if (!$('cloudStatus')) return;
    $('cloudSend').addEventListener('click', sendCode);
    $('cloudVerify').addEventListener('click', verifyCode);
    $('cloudSignOut').addEventListener('click', () => { signOut().catch(e => fail('sign out', e)); });
    $('cloudCode').addEventListener('keydown', e => { if (e.key === 'Enter') verifyCode(); });
    $('cloudEmail').addEventListener('keydown', e => { if (e.key === 'Enter') sendCode(); });
    render();
  }

  root.addEventListener('online', () => { if (client && user) pull({ reloadIfChanged: false }).catch(() => {}); });
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden' && pushTimer) { clearTimeout(pushTimer); pushTimer = 0; push().catch(() => {}); } });

  /* ---------------------------------------------- first-launch account screen (hof-gate-1.0.js) */
  const words = (e) => String(e?.message || e || 'Error');
  const friendly = (e) => {
    const m = words(e);
    if (/invalid login credentials/i.test(m)) return 'WRONG EMAIL OR PASSWORD';
    if (/email not confirmed/i.test(m)) return 'CONFIRM YOUR EMAIL FIRST';
    if (/already|exist|registered|taken/i.test(m)) return 'THIS EMAIL ALREADY HAS AN ACCOUNT · SIGN IN';
    if (/password/i.test(m) && /(short|least|weak|characters)/i.test(m)) return 'PASSWORD IS TOO SHORT · USE 8 OR MORE CHARACTERS';
    if (/rate|too many|seconds/i.test(m)) return 'TOO MANY TRIES · WAIT A MINUTE';
    return m.toUpperCase().slice(0, 90);
  };
  const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  // Resolves once the cloud client has a session (a guest one at first), or rejects when cloud save is unavailable.
  api.ready = (ms = 15000) => new Promise((resolve, reject) => {
    if (!configured) { reject(new Error('off')); return; }
    const t0 = Date.now();
    (function wait() {
      if (client && user) { resolve(api.status()); return; }
      if (state === 'error' || state === 'offline' || Date.now() - t0 > ms) { reject(new Error(state === 'offline' ? 'offline' : 'unavailable')); return; }
      setTimeout(wait, 150);
    })();
  });
  api.signIn = async (email, password) => {
    email = String(email || '').trim().toLowerCase();
    if (!okEmail(email)) throw new Error('ENTER A VALID EMAIL');
    if (!password) throw new Error('ENTER YOUR PASSWORD');
    await api.ready();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendly(error));
    user = data.user || data.session?.user || user;
    // Merge this device with the account's save; the page reloads if the account brought progress.
    pull({ reloadIfChanged: true }).catch((e) => fail('download', e));
    return api.status();
  };
  // A new account keeps the guest's progress: the email and password are attached to the guest, then confirmed
  // with the 6-digit code from the email.
  api.createAccount = async (email, password) => {
    email = String(email || '').trim().toLowerCase();
    if (!okEmail(email)) throw new Error('ENTER A VALID EMAIL');
    if (String(password || '').length < 8) throw new Error('PASSWORD IS TOO SHORT · USE 8 OR MORE CHARACTERS');
    await api.ready();
    const res = user?.is_anonymous ? await client.auth.updateUser({ email, password }) : await client.auth.signUp({ email, password });
    if (res.error) throw new Error(friendly(res.error));
    pendingEmail = email; pendingMode = user?.is_anonymous ? 'link' : 'signup';
    return { needsCode: true };
  };
  api.sendLoginCode = async (email) => {
    email = String(email || '').trim().toLowerCase();
    if (!okEmail(email)) throw new Error('ENTER A VALID EMAIL');
    await api.ready();
    const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(/signups not allowed|not found/i.test(words(error)) ? 'NO ACCOUNT WITH THIS EMAIL · CREATE ONE' : friendly(error));
    pendingEmail = email; pendingMode = 'login';
    return { needsCode: true };
  };
  api.verify = async (code) => {
    const token = String(code || '').replace(/\s+/g, '');
    if (!/^\d{6,10}$/.test(token)) throw new Error('ENTER THE CODE FROM THE EMAIL');
    if (!pendingEmail) throw new Error('ASK FOR A NEW CODE');
    const type = pendingMode === 'link' ? 'email_change' : pendingMode === 'signup' ? 'signup' : 'email';
    const { data, error } = await client.auth.verifyOtp({ email: pendingEmail, token, type });
    if (error) throw new Error(friendly(error));
    if (data?.user) user = data.user; else { const s = await client.auth.getSession(); if (s.data?.session) user = s.data.session.user; }
    pendingEmail = ''; pendingMode = '';
    render();
    pull({ reloadIfChanged: true }).catch((e) => fail('download', e));
    return api.status();
  };

  api.status = () => ({ configured, state, user: user ? { id: user.id, anonymous: !!user.is_anonymous, email: linkedEmail() } : null, lastSync, lastError });
  api.syncNow = () => pull({ reloadIfChanged: false });

  const boot = () => {
    wire();
    // Start after the lobby has painted so the first frame is not delayed.
    const go = () => { start(); };
    if ('requestIdleCallback' in root) root.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
