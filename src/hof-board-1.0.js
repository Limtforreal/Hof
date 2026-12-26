/* HOF weekly board 1.0: who is highest this week by level, kills and wins.
 *  - One Firestore document per player and week: weeks/{week}/p/{friend code} (rules in docs/cloud-save/firestore.rules).
 *    A new week is a new collection, so nothing has to be reset. Weeks begin on Saturday, 00:00 UTC.
 *  - Every finished match goes into a small queue on the device first and is added to the player's own document from there.
 * shortcut: the numbers come from the players' devices and the rules only cap how fast they grow, move the counting to a
 * server when prizes depend on it. */
(function (root) {
  'use strict';
  const KEY = 'hof.week.v1', WEEK = 604800000, SHIFT = 172800000, TOP = 20;
  const weekOf = (ms) => Math.floor((ms - SHIFT) / WEEK), endOf = (w) => (w + 1) * WEEK + SHIFT;
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  // The same limits as fair() in the rules.
  const MAX = { m: 60, k: 150 };
  const fit = (q) => { const m = Math.min(MAX.m, int(q.m)); return { m, k: Math.min(m * MAX.k, int(q.k)), w: Math.min(m, int(q.w)) }; };
  // The queue of a week; what is left of an earlier one is kept only while the rules still take it (one day).
  function queue(saved, now) {
    const w = weekOf(now), q = saved && typeof saved === 'object' ? saved : {}, old = int(q.i);
    return old === w || (old === w - 1 && int(q.m) && now < endOf(old) + 86400000) ? { i: old, ...fit(q) } : { i: w, m: 0, k: 0, w: 0 };
  }
  const num = (f, k) => int(f?.[k]?.integerValue);
  const read = (doc) => ({ code: doc.name.split('/').pop(), n: doc.fields.n?.stringValue || '', k: num(doc.fields, 'k'), w: num(doc.fields, 'w'), m: num(doc.fields, 'm'), t: num(doc.fields, 't') });
  const levelOf = (t) => Math.floor(t / 1000) + 1;
  // The account's name; the one typed in the online window only when the account still has the start name.
  const nameOf = (account, online) => [account, online].map((n) => String(n || '').trim()).find((n) => n && !/^DAGGER-9$/i.test(n)) || '';
  // The level everywhere else in the game: the owner is never below 100.
  const xpOf = (xp, owner) => (owner && int(xp) < 99000 ? 99000 + int(xp) % 1000 : int(xp));
  if (typeof module !== 'undefined' && module.exports) { module.exports = { weekOf, endOf, fit, queue, read, levelOf, nameOf, xpOf, MAX }; return; }

  const doc = root.document, cloud = root.hofCloud, store = root.localStorage;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clean = (v) => String(v || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) || 'PLAYER';
  const load = () => { let v = null; try { v = JSON.parse(store.getItem(KEY)); } catch (_) { /* damaged: start again */ } return queue(v, Date.now()); };
  const save = (q) => { try { store.setItem(KEY, JSON.stringify(q)); } catch (_) { /* storage full */ } };
  const signed = () => { const u = cloud?.status().user; return u && !u.anonymous ? u.id : null; };
  const codeOf = async (uid) => [...new Uint8Array(await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid)))].slice(0, 4).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const saved = (key) => { try { return JSON.parse(store.getItem(key)) || {}; } catch (_) { return {}; } };
  const profile = () => saved('aegis2.local.player-profile.v1');
  const nameNow = () => nameOf(profile().name, root.hofNet?.me.name);
  const total = () => Math.min(1e8, xpOf(profile().totalXP, root.hofProgress?.owner?.()));
  const TABS = [['t', 'Level'], ['k', 'Kills'], ['w', 'Wins']];
  let host = null, tab = 't', ago = 0, me = '', sending = null;
  const cache = new Map();   // week + tab -> { at, rows, mine, place, error }

  function match(kills, won) {
    let q = load(); if (q.i !== weekOf(Date.now())) { send(); q = { i: weekOf(Date.now()), m: 0, k: 0, w: 0 }; }   // a match over the change of the week: the old rest goes now or not at all
    save({ i: q.i, ...fit({ m: q.m + 1, k: q.k + Math.min(MAX.k, int(kills)), w: q.w + (won ? 1 : 0) }) }); send();
  }
  const send = () => (sending ||= upload().catch(() => { /* stays in the queue */ }).finally(() => { sending = null; }));
  async function upload() {
    const uid = signed(), q = load(); if (!uid || !q.m) return;
    const path = `/weeks/${q.i}/p/${await codeOf(uid)}`, had = await cloud.rest('GET', path), old = had ? read(had) : { k: 0, w: 0, m: 0 }, I = (v) => ({ integerValue: String(v) });
    // Only if nobody (another device of the same player) wrote in between, and the time is the server's.
    await cloud.rest('POST', ':commit', { writes: [{
      update: { name: `projects/${root.HOF_CLOUD_CONFIG.firebase.projectId}/databases/(default)/documents${path}`, fields: { n: { stringValue: clean(nameNow()) }, i: I(q.i), m: I(old.m + q.m), k: I(old.k + q.k), w: I(old.w + q.w), t: I(total()) } },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: had ? { updateTime: had.updateTime } : { exists: false }
    }] });
    const now = load(); if (now.i === q.i) save({ i: now.i, m: int(now.m - q.m), k: int(now.k - q.k), w: int(now.w - q.w) });
    cache.clear(); if (host) draw();
  }

  async function fetchBoard(week, field) {
    const id = week + field, old = cache.get(id); if (old && Date.now() - old.at < 60000) return;
    const c = { at: Date.now(), rows: old?.rows, mine: old?.mine, place: old?.place }; cache.set(id, c);
    try {
      const F = { fieldPath: field }, from = [{ collectionId: 'p' }], at = `/weeks/${week}`;
      const [found, mine] = await Promise.all([cloud.rest('POST', at + ':runQuery', { structuredQuery: { from, orderBy: [{ field: F, direction: 'DESCENDING' }], limit: TOP } }), cloud.rest('GET', `${at}/p/${me}`)]);
      c.rows = found.filter((r) => r.document).map((r) => read(r.document)); c.mine = mine && read(mine);
      const i = c.rows.findIndex((r) => r.code === me); c.place = i + 1;
      if (i < 0 && c.mine) { const n = await cloud.rest('POST', at + ':runAggregationQuery', { structuredAggregationQuery: { aggregations: [{ alias: 'n', count: {} }], structuredQuery: { from, where: { fieldFilter: { field: F, op: 'GREATER_THAN', value: { integerValue: String(c.mine[field]) } } } } } }); c.place = num(n[0]?.result?.aggregateFields, 'n') + 1; }
    } catch (_) { c.error = true; c.at = Date.now() - 50000; }
    draw();
  }

  const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
  // The own row shows the name and level of now, the stored ones change with the next match.
  const row = (r, place, field) => (r.code === me && !ago && (r = { ...r, n: nameNow(), t: total() }), `<li class="${r.code === me ? 'me' : ''}${place < 4 ? ' p' + place : ''}"><b>${place}</b><span><bdi class="nx-ar-skip">${esc(clean(r.n))}</bdi></span><strong>${field === 't' ? levelOf(r.t) : r[field].toLocaleString('en-US')}</strong></li>`);
  function left() { const h = Math.max(1, Math.ceil((endOf(weekOf(Date.now())) - Date.now()) / 3600000)); return h >= 48 ? `New week in ${Math.floor(h / 24)} days` : `New week in ${h} hours`; }
  function draw() {
    if (!host || host.closest('section').hidden) return;
    const st = cloud?.status().state;
    if (!me) {
      put(host, st === 'guest' ? '<div class="bd-in"><h1>Weekly top</h1><p>Sign in to see the best players of the week and take your place among them.</p><button type="button" class="hs-btn gold" data-go="settings" data-page="account">Sign in</button></div>'
        : `<div class="bd-in"><p>${/starting|syncing/.test(st) ? 'Loading…' : 'The weekly top is not available right now. Try again later'}</p></div>`);
      return;
    }
    const w = weekOf(Date.now()) - ago, c = cache.get(w + tab), name = TABS.find((x) => x[0] === tab)[1], all = saved('aegis2.local.lobby.v1');
    put(host, `<div class="bd-side"><h1>Weekly top</h1><p data-left></p><div class="hs-seg" role="group" aria-label="Week"><button type="button" data-bd-week="0">This week</button><button type="button" data-bd-week="1">Last week</button></div><div class="bd-me"></div></div>
      <div class="bd-list"><div class="hs-seg" role="group" aria-label="Weekly top">${TABS.map(([id, n]) => `<button type="button" data-bd="${id}">${n}</button>`).join('')}</div><ol></ol></div>`);
    put(host.querySelector('[data-left]'), left());
    for (const b of host.querySelectorAll('[data-bd],[data-bd-week]')) { const on = b.dataset.bd ? b.dataset.bd === tab : +b.dataset.bdWeek === ago; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    put(host.querySelector('.bd-me'), c?.mine ? `<small>Your place</small><b>${c.place}</b><dl>${[['Kills', c.mine.k], ['Wins', c.mine.w], ['Matches', c.mine.m]].map(([n, v]) => `<div><dd>${v.toLocaleString('en-US')}</dd><dt>${n}</dt></div>`).join('')}</dl><p>All time: ${int(all.kills).toLocaleString('en-US')} kills, ${int(all.wins).toLocaleString('en-US')} wins</p>`
      : c?.rows ? `<p>${ago ? 'You did not play last week.' : 'Finish a match and you are on the list.'}</p>` : '');
    put(host.querySelector('ol'), c?.rows?.length ? c.rows.map((r, i) => row(r, i + 1, tab)).join('') + (c.mine && c.place > TOP ? row(c.mine, c.place, tab) : '') : `<li class="none">${!c || !c.rows && !c.error ? 'Loading…' : c.error ? 'The weekly top is not available right now. Try again later' : 'Nobody yet. The first match of the week can be yours.'}</li>`);
    host.querySelector('ol').setAttribute('aria-label', name);
  }
  function show() { draw(); if (me) fetchBoard(weekOf(Date.now()) - ago, tab); }
  doc.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-bd],[data-bd-week]'); if (!t) return;
    if (t.dataset.bd) tab = t.dataset.bd; else ago = +t.dataset.bdWeek;
    show(); const l = host.querySelector('ol'); if (l) l.scrollTop = 0;
  });

  const s = doc.createElement('style'); s.textContent = `
    #hs .hs-board{display:grid;grid-template-columns:minmax(220px,4fr) 8fr;gap:clamp(20px,4vw,48px)}
    #hs .bd-side{min-width:0;overflow:auto}#hs .bd-side h1{margin:0}#hs .bd-side>p,#hs .bd-me p{margin:2px 0 14px;color:var(--hs-m);font-size:16px}#hs .bd-me{margin-top:16px}#hs .bd-me dl+p{margin:6px 0 0;font-size:14px}body.nx-ar #hs .bd-side p{text-align:right;direction:rtl}#hs .bd-side .hs-seg button{padding:0 6px;font-size:16px}
    #hs .bd-me>small{display:block;color:var(--hs-m);font-size:15px}#hs .bd-me>b{display:block;font:600 44px/1.05 var(--nx-ui);color:#e3c57c;font-variant-numeric:tabular-nums}
    #hs .bd-me dl{display:flex;gap:22px;margin:6px 0 0}#hs .bd-me dd{margin:0;font:600 20px/1.2 var(--nx-ui);font-variant-numeric:tabular-nums}#hs .bd-me dt{color:var(--hs-m);font-size:14px}
    #hs .bd-list{display:flex;flex-direction:column;min-width:0;min-height:0}#hs .bd-list .hs-seg{flex:none}
    #hs .bd-list ol{list-style:none;margin:8px 0 0;padding:0;overflow:auto;min-height:0;flex:1}
    #hs .bd-list li{display:flex;align-items:center;gap:14px;min-height:42px;padding:0 12px;border-bottom:1px solid rgba(255,255,255,.1);font:600 18px/1.3 var(--nx-ui)}
    #hs .bd-list li>b{min-width:34px;color:#b1ab9f;font-variant-numeric:tabular-nums}#hs .bd-list li>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #hs .bd-list li strong{font-weight:600;font-variant-numeric:tabular-nums;color:#f4f1ea}#hs .bd-list li:is(.p1,.p2,.p3)>b{color:#e3c57c}#hs .bd-list li.p1{font-size:21px}
    #hs .bd-list li.me{background:rgba(220,187,106,.16);border-radius:8px}#hs .bd-list li.none{color:var(--hs-m);font-weight:400;border:0;padding:12px 0}
    #hs .bd-in{grid-column:1/-1;align-self:center;justify-self:center;text-align:center;max-width:460px}#hs .bd-in p{margin:8px 0 18px;color:var(--hs-m);font-size:17px}
    body[data-hs=board] #hs .hs-cup{color:#e3c57c}
    @media (max-width:600px){#hs .hs-board{grid-template-columns:minmax(170px,4fr) 7fr;gap:14px}}`;
  doc.head.append(s);
  root.hofBoard = { page(el) { host = el; show(); send(); }, match };
  setInterval(async () => {
    const uid = signed(), was = me; me = uid ? (uid === signed.uid ? me : await codeOf(uid)) : ''; signed.uid = uid;
    if (me !== was) { cache.clear(); if (me) send(); if (host) show(); }
  }, 2000);
})(typeof window !== 'undefined' ? window : globalThis);
