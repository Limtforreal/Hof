/* HOF weekly numbers 1.0: which modes, maps and guns people play and which errors they meet. Read on stats.html by the owner only.
 *  - No names, accounts or device ids: every player's match (guest or account, online or not) adds one to a few counters of the week (stats/{week}), every kind of
 *    error has one document that counts how often it was met (stats/{week}/bugs/{hash}).
 *  - What cannot be sent now waits on the device for the next match. Rules in docs/cloud-save/firestore.rules.
 * shortcut: one document takes about one write a second, split it when more than ~60 matches end a minute. */
(function (root) {
  'use strict';
  const KEY = 'hof.stats.v1', WEEK = 604800000, SHIFT = 172800000, WAIT = 12;
  const weekOf = (ms) => Math.floor((ms - SHIFT) / WEEK);
  const word = (v) => (/^[a-z0-9_]{1,28}$/.test(v) ? v : '');
  // Addresses, numbers and anything like an email or a long id stay on the device; what is left is the same for everybody who meets the bug.
  const clean = (v) => String(v ?? '').replace(/\S+@\S+/g, '@').replace(/(?:https?|blob|capacitor|file):\/\/\S*?([\w.-]*)(?:\?[^\s:)]*)?(?=[:)\s]|$)/g, '$1').replace(/[A-Za-z0-9_-]{24,}/g, '#').replace(/\d{3,}(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
  // Not faults of the game: no network, a sound the browser held back, an extension.
  const NOISE = /ResizeObserver|Failed to fetch|Load failed|NetworkError|network error|AbortError|aborted|NotAllowedError|play\(\) request|user gesture|^Script error\.?$|extension:/i;
  function bugOf(message, stack) {
    const msg = clean(message).slice(0, 140); if (!msg || NOISE.test(msg) || /extension:/.test(stack || '')) return null;
    const line = String(stack || '').match(/([\w.-]+\.js)(?:\?[^\s:)]*)?:(\d+)/), at = line ? `${line[1]}:${line[2]}`.slice(0, 60) : '';
    let h = 5381; for (const c of msg) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;   // the line moves with every version, the text does not
    return { id: h.toString(16).padStart(8, '0'), msg, at };
  }
  // One finished match as a Firestore write: plus one on each counter it belongs to.
  function matchWrite(base, q) {
    const plus = ['m', 'mode_' + q.mode, 'map_' + q.map, 'gun_' + q.gun, ...(q.net ? ['net'] : []), ...(q.first ? ['p'] : [])];
    return { update: { name: `${base}/stats/${q.w}`, fields: { i: { integerValue: String(q.w) }, last: { mapValue: { fields: { mode: { stringValue: q.mode }, map: { stringValue: q.map }, gun: { stringValue: q.gun } } } } } },
      updateMask: { fieldPaths: ['i', 'last'] }, updateTransforms: plus.map((fieldPath) => ({ fieldPath, increment: { integerValue: '1' } })) };
  }
  function bugWrite(base, q) {
    const s = (v) => ({ stringValue: v }), fields = { i: { integerValue: String(q.w) }, msg: s(q.msg), at: s(q.at), v: s(q.v), on: s(q.on) };
    return { update: { name: `${base}/stats/${q.w}/bugs/${q.id}`, fields }, updateMask: { fieldPaths: Object.keys(fields) }, updateTransforms: [{ fieldPath: 'n', increment: { integerValue: '1' } }, { fieldPath: 'on_' + q.on, increment: { integerValue: '1' } }] };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { weekOf, clean, bugOf, matchWrite, bugWrite }; return; }

  const store = root.localStorage, id = root.HOF_CLOUD_CONFIG?.firebase?.projectId, app = !!root.Capacitor?.isNativePlatform?.();
  const on = app ? 'app' : /iPhone|iPad|Macintosh.*Mobile/.test(root.navigator.userAgent) ? 'ios' : /Android/.test(root.navigator.userAgent) ? 'android' : 'pc';
  const live = root.location.protocol === 'https:' && !!id && !root.navigator.webdriver;   // a copy on a computer or in a test does not count
  const version = () => (root.document.querySelector('script[src*="aegis-2.4.6.js"]')?.src.match(/v=(\d+)/) || ['', '0'])[1];
  const load = () => { try { const s = JSON.parse(store.getItem(KEY)); return { w: +s.w || 0, q: Array.isArray(s.q) ? s.q : [], met: Array.isArray(s.met) ? s.met : [] }; } catch (_) { return { w: 0, q: [], met: [] }; } };
  const save = (s) => { try { store.setItem(KEY, JSON.stringify(s)); } catch (_) { /* storage full */ } };
  let sending = false;
  function add(make) {
    if (!live) return; const w = weekOf(Date.now()), s = load(); if (s.w !== w) { s.w = w; s.met = []; }
    const item = make(s, w); if (item) s.q = [...s.q, item].slice(-WAIT); save(s); if (item) send();
  }
  async function send() {
    if (sending) return; sending = true;
    try {
      for (let n = 0; n < WAIT; n++) {
        const q = load().q[0]; if (!q) return;
        const base = `projects/${id}/databases/(default)/documents`, w = weekOf(Date.now());
        // Last week's rest is still taken for a day; older ones are dropped by the rules.
        const r = await fetch(`https://firestore.googleapis.com/v1/${base}:commit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [q.id ? bugWrite(base, q) : matchWrite(base, q)] }) });
        if (!r.ok && (r.status === 429 || r.status >= 500 || r.status === 409)) return;   // later; a refused one is not worth keeping
        const s = load(); s.q = s.q.filter((x, i) => i || JSON.stringify(x) !== JSON.stringify(q)); save(s);
        if (!r.ok && q.w === w) return;
      }
    } catch (_) { /* offline: stays for the next time */ } finally { sending = false; }
  }
  let bugs = 0;
  root.hofStats = {
    match(m) { add((s, w) => { const q = { w, mode: word(m.mode), map: word(m.map), gun: word(m.gun), net: m.net ? 1 : 0, first: s.met.includes('m') ? 0 : 1 }; if (!q.mode || !q.map || !q.gun) return null; if (q.first) s.met.push('m'); return q; }); },
    // Each device reports a bug once a week, five at most each time the game is open.
    bug(message, stack) { try { const b = bugOf(message, stack); if (!b || bugs >= 5) return; add((s, w) => { if (s.met.includes(b.id) || s.met.length > 60) return null; bugs++; s.met.push(b.id); return { ...b, w, v: version(), on }; }); } catch (_) { /* never a second error */ } }
  };
  root.addEventListener('error', (e) => { if (e.message) root.hofStats.bug(e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`); });
  root.addEventListener('unhandledrejection', (e) => root.hofStats.bug(e.reason?.message || e.reason, e.reason?.stack));
})(typeof window !== 'undefined' ? window : globalThis);
