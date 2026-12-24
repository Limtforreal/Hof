/* HOF cloud save 1.0
 * Keeps each player's progression in Supabase so it survives a reinstall and
 * follows them to another device.
 *  - Every player gets a silent guest account on first launch (anonymous sign-in).
 *  - The first-launch screen and Settings > Account link the guest to an email with a
 *    code, and the same code flow restores the account on a new phone or browser.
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

  // Arabic keyboards type ٠-٩: a code is the same code in either set of digits.
  const digits = s => String(s || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/\D/g, '');

  const api = { SYNC_KEYS, LOADOUT_PROGRESS, merge, digits };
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
  let pushTimer = 0, pushing = null, suppress = false, leaving = false, armed = 0, pendingEmail = '', pendingMode = '';

  const readMeta = () => { try { return parse(storage.getItem(META_KEY)) || {}; } catch (_) { return {}; } };
  const writeMeta = m => { try { setRaw.call(storage, META_KEY, JSON.stringify(m)); } catch (_) {} };
  const snapshot = () => { const s = {}; for (const k of SYNC_KEYS) { try { s[k] = storage.getItem(k); } catch (_) { s[k] = null; } } return s; };
  const inMatch = () => { const hud = doc.getElementById('hud'); return !!hud && !hud.hidden; };

  // Mark progression writes so they are uploaded a few seconds later.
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
    // A save from before the launch reset (aegis-persistence-241.js) counts as no save and is written over.
    const save = data?.data?.season === root.HOF_SEASON ? data.data : null;
    const remoteKeys = (save && typeof save.keys === 'object' && save.keys) || {};
    const remoteStamp = Number(save?.stamp) || 0;
    // A device that has never synced with this account counts as older than the cloud.
    const localStamp = meta.uid === user.id ? (Number(meta.stamp) || 0) : 0;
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
      const body = { v: 1, season: root.HOF_SEASON, stamp: Number(meta.stamp) || Date.now(), keys: snapshot() };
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
      off: 'Cloud save unavailable · Progress is saved on this device',
      starting: 'CONNECTING…',
      syncing: 'SYNCING…',
      synced: (email ? 'Linked · ' + email : 'Guest account · Link an email to keep your progress') + (lastSync ? ' · Saved ' + new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''),
      offline: 'Offline · Progress will upload when you reconnect',
      error: 'CLOUD ERROR · ' + lastError.toUpperCase().slice(0, 90)
    }[state] || '';
    status.textContent = label;
    status.dataset.state = state;
    const ready = !!client && !!user;
    $('cloudLinkForm').hidden = !ready;
    $('cloudCodeRow').hidden = !pendingEmail;
    $('cloudSignOut').textContent = armed ? 'Sign out anyway' : 'Sign out';
    $('cloudLeave').hidden = !armed;
    if ($('cloudHelp')) $('cloudHelp').hidden = state === 'off';
    $('cloudEmailLabel').textContent = email ? 'Sign in with another email' : 'Link or restore with your email';
  }

  async function sendCode() {
    const btn = $('cloudSend'); btn.disabled = true;
    try {
      await api.sendCode($('cloudEmail').value);
      toast('CODE SENT · CHECK YOUR EMAIL');
      render();
      $('cloudCode').focus();
    } catch (error) { toast(words(error)); }
    finally { btn.disabled = false; }
  }

  async function verifyCode() {
    const btn = $('cloudVerify'); btn.disabled = true;
    try {
      const { restored } = await api.verify($('cloudCode').value);
      $('cloudCode').value = '';
      if (!restored) toast('EMAIL LINKED');
    } catch (error) { toast(words(error)); }
    finally { btn.disabled = false; render(); }
  }

  // Back to the first screen with a clean device, so the next account does not mix with this one.
  async function signOut() {
    await connected();
    if (!user.is_anonymous) {
      clearTimeout(pushTimer); pushTimer = 0;
      await pushing;
      await pull({ reloadIfChanged: false });
      if (state !== 'synced') throw new Error('Your progress is not saved yet, so you are still signed in. Check your internet and try again');
    }
    leaving = true; user = null;
    // This device only: the player stays signed in on their other devices.
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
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
    if (user?.is_anonymous && !armed) { armed = setTimeout(() => { armed = 0; render(); }, 10000); render(); return; }
    const btn = $('cloudSignOut'); btn.disabled = true; toast('Signing out…');
    try { await signOut(); } catch (error) { toast(words(error)); btn.disabled = false; }
  }

  function wire() {
    if (!$('cloudStatus')) return;
    $('cloudSend').addEventListener('click', sendCode);
    $('cloudVerify').addEventListener('click', verifyCode);
    $('cloudSignOut').addEventListener('click', leave);
    $('cloudCode').addEventListener('keydown', e => { if (e.key === 'Enter') verifyCode(); });
    $('cloudEmail').addEventListener('keydown', e => { if (e.key === 'Enter') sendCode(); });
    render();
  }

  root.addEventListener('online', () => { if (client && user) pull({ reloadIfChanged: false }).catch(() => {}); });
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden' && pushTimer) { clearTimeout(pushTimer); pushTimer = 0; push().catch(() => {}); } });

  /* ------------------------------------------- shared by Settings and the first-launch screen (hof-gate-1.0.js) */
  const words = (e) => String(e?.message || e || 'Error');
  const OFFLINE = 'No connection. Check your internet and try again', DOWN = 'Accounts are not available right now. Try again later';
  // Supabase's messages in plain words (the Arabic is in hof-i18n-1.0.js).
  const friendly = (e) => {
    const m = words(e);
    if (/invalid login credentials/i.test(m)) return 'Wrong email or password';
    if (/token.*(expired|invalid)|otp.*expired/i.test(m)) return 'Wrong or expired code';
    // The project's own mail limit, or a mail service that is not set up yet: waiting a minute will not help the player.
    if (/email rate limit|not authorized|error sending/i.test(m)) return 'We could not send the code. Try again later';
    if (/rate|too many|seconds/i.test(m)) return 'Too many tries. Wait a minute';
    if (/fetch|network/i.test(m)) return OFFLINE;
    if (/email.*invalid|validate email/i.test(m)) return 'Enter a valid email';
    return m.slice(0, 90);
  };
  const cleanEmail = (email) => {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email');
    return email;
  };
  // Resolves once the cloud client has a session (a guest one at first), or rejects when cloud save is unavailable.
  const connected = (ms = 15000) => new Promise((resolve, reject) => {
    if (!configured) { reject(new Error(DOWN)); return; }
    const t0 = Date.now();
    (function wait() {
      if (client && user) { resolve(); return; }
      if (state === 'error' || state === 'offline' || Date.now() - t0 > ms) { reject(new Error(navigator.onLine === false ? OFFLINE : DOWN)); return; }
      setTimeout(wait, 150);
    })();
  });
  // After a sign-in: merge this device with the account's save. `restored` means the account brought progress and the
  // page is about to reload with it.
  const signedIn = async (data) => {
    user = data?.user || (await client.auth.getSession()).data?.session?.user || user;
    render();
    const restored = await pull({ reloadIfChanged: true }).catch((e) => { fail('download', e); return false; });
    return { restored };
  };
  // One step for new and returning players: the email is attached to this guest, so its progress is kept; when the email
  // already owns an account, that account gets the code instead and the two saves are merged.
  api.sendCode = async (email) => {
    email = cleanEmail(email);
    await connected();
    let mode = 'login', res;
    if (user.is_anonymous) {
      res = await client.auth.updateUser({ email });
      mode = 'link';
      if (res.error && /already|exist|registered|taken/i.test(words(res.error))) {
        res = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        mode = 'login';
      }
    } else res = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (res.error) throw new Error(friendly(res.error));
    pendingEmail = email; pendingMode = mode;
  };
  api.verify = async (code) => {
    const token = digits(code);
    if (!/^\d{6,10}$/.test(token)) throw new Error('Enter the code from the email');
    if (!pendingEmail) throw new Error('Ask for a new code');
    const { data, error } = await client.auth.verifyOtp({ email: pendingEmail, token, type: pendingMode === 'link' ? 'email_change' : 'email' });
    if (error) throw new Error(friendly(error));
    pendingEmail = ''; pendingMode = '';
    return signedIn(data);
  };
  api.signIn = async (email, password) => {
    email = cleanEmail(email);
    if (!password) throw new Error('Enter your password');
    await connected();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendly(error));
    return signedIn(data);
  };

  api.status = () => ({ configured, state, user: user ? { id: user.id, anonymous: !!user.is_anonymous, email: linkedEmail() } : null, lastSync, lastError });
  api.syncNow = () => pull({ reloadIfChanged: false });
  // A code only one player may use: true for the first account that asks (claim_code in docs/cloud-save/schema.sql). Throws when it cannot be checked.
  api.claim = async (code) => {
    if (!client || !user) throw new Error('offline');
    const { data, error } = await client.rpc('claim_code', { p_code: code });
    if (error) throw error;
    return data === true;
  };

  const boot = () => {
    wire();
    // Start after the lobby has painted so the first frame is not delayed.
    const go = () => { start(); };
    if ('requestIdleCallback' in root) root.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
