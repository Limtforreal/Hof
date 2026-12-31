/* HOF friends 1.0: a friend code, requests, who is online, and one tap to play in a room together.
 *  - Who is friends with whom: one Firestore document per pair (friends/{a_b}, rules in docs/cloud-save/firestore.rules).
 *    It needs an account; a guest sees a way to sign in.
 *  - Who is online: each pair shares one Supabase Realtime channel named by the pair's secret key, so nobody else can
 *    watch or send. Both say there what they are doing, and the room invitations go through it.
 * shortcut: every signed-in player with friends holds a realtime connection while the game is open (200 at once on the
 * free plan), move to a paid plan when more play at the same time. */
(function (root) {
  'use strict';
  const MAX = 50, KEY = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', ROOM = /^[A-Z0-9]{5}$/;
  const S = (v) => ({ stringValue: v });
  const hex = (code) => String(code || '').toUpperCase().replace(/[^0-9A-F]/g, '');
  const shown = (code) => code.slice(0, 4) + '-' + code.slice(4);
  const codeOf = async (uid) => [...new Uint8Array(await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid)))].slice(0, 4).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const name = (v) => String(v || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) || 'PLAYER';
  const pairId = (a, b) => [a, b].sort().join('_');
  // A Firestore document as this player sees it.
  function read(doc, uid) {
    const f = doc.fields, m = f.m.arrayValue.values.map((v) => v.stringValue), other = m.find((x) => x !== uid), n = f.n.mapValue.fields || {};
    return { id: m.join('_'), uid: other, ok: f.ok.booleanValue, asked: !f.ok.booleanValue && f.to.stringValue === uid, name: name(n[other]?.stringValue), mine: n[uid]?.stringValue || '', k: f.k.stringValue };
  }
  // What a friend says about themself comes from their device: only the known fields, checked.
  function seen(list) {
    const x = (list || []).map((p) => ({ n: name(p.n), l: Math.min(9999, Math.max(1, p.l | 0)), s: ['menu', 'room', 'match'].includes(p.s) ? p.s : 'menu', r: ROOM.test(p.r) ? p.r : null, full: !!p.full, pub: !!p.pub }));
    return x.find((p) => p.s !== 'menu') || x[0] || null;   // open on two devices: the one that plays counts
  }
  // What can be done with a friend right now: join their room, invite them, or nothing.
  const offer = (f, room) => (!f.ok || !f.on ? '' : f.on.r && f.on.r === room ? 'here' : f.on.r && !f.on.full ? 'join' : f.on.s === 'match' ? '' : 'invite');
  if (typeof module !== 'undefined' && module.exports) { module.exports = { hex, shown, codeOf, name, pairId, read, seen, offer }; return; }

  const doc = root.document, body = doc.body, net = () => root.hofNet, cloud = root.hofCloud;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const playing = () => body.classList.contains('playing');
  let uid = null, code = '', list = new Map(), loaded = false, trouble = '', note = '', noteOk = false, carded = '', last = '', polled = 0, sleep = 0, asleep = false, line = null, host = null, card = null, cardT = 0;
  const told = new Set();
  const me = () => name(net()?.me.name || root.hofGame?.loadout?.().name);
  const level = () => Number((doc.getElementById('lobbyPlayerLevel')?.textContent.match(/\d+/) || [1])[0]);
  const room = () => { const s = net()?.session; return s?.client && s.via === 'online' ? s.code : null; };
  function mine() {
    const s = net()?.session, r = room(), info = s?.client?.room;
    return { n: me(), l: level(), s: playing() ? 'match' : s?.client ? 'room' : 'menu', r, full: !!r && (!info || info.players.filter((p) => !p.bot).length >= info.cfg.perTeam * 2), pub: !!s?.pub };
  }

  /* ------------------------------------------------------------ the list */
  const has = (field, op, value) => ({ fieldFilter: { field: { fieldPath: field }, op, value } });
  async function find(filters) {
    const rows = await cloud.rest('POST', ':runQuery', { structuredQuery: { from: [{ collectionId: 'friends' }], where: { compositeFilter: { op: 'AND', filters } }, limit: MAX * 2 } });
    return rows.filter((r) => r.document).map((r) => read(r.document, uid));
  }
  const allOf = () => [has('m', 'ARRAY_CONTAINS', S(uid))];
  const keep = (f) => { const old = list.get(f.id); list.set(f.id, old ? Object.assign(old, f) : f); return list.get(f.id); };
  function drop(id) { const f = list.get(id); if (f) { hush(f); list.delete(id); } }
  async function load() {
    const who = uid; if (!who) return;
    polled = Date.now();
    try {
      const now = await find(allOf()); if (uid !== who) return;
      for (const id of [...list.keys()]) if (!now.some((f) => f.id === id)) drop(id);
      now.forEach(keep); loaded = true; trouble = '';
      // A new name of this player goes to every friend once.
      for (const f of list.values()) if (f.mine !== me()) { f.mine = me(); cloud.rest('PATCH', `/friends/${f.id}?updateMask.fieldPaths=${encodeURIComponent('n.`' + uid + '`')}&currentDocument.exists=true`, { fields: { n: { mapValue: { fields: { [uid]: S(me()) } } } } }).catch(() => {}); }
      requests(); connect();
    } catch (e) { fail(e); }
    draw();
  }
  function fail(e) { console.warn('[HOF friends]', e?.message || e); trouble = root.navigator.onLine === false ? 'No connection. Check your internet and try again' : 'Friends are not available right now. Try again later'; }
  // New requests while the menus are open: a small question, so it costs one read when there is nothing.
  async function poll() {
    const who = uid; polled = Date.now();
    try { const now = await find([has('to', 'EQUAL', S(uid)), has('ok', 'EQUAL', { booleanValue: false }), ...allOf()]); if (uid === who) { now.forEach(keep); requests(); draw(); } } catch (_) { /* next time */ }
  }
  function requests() {
    for (const f of list.values()) if (f.asked && !told.has(f.id)) { told.add(f.id); if (!host || host.closest('section').hidden) ask(f, 'wants to be your friend', 'Accept', () => accept(f)); }
  }
  // Without this document nobody can find the player by the code.
  async function publish() {
    const n = me(), path = '/players/' + code; if (carded === n) return;
    carded = n;
    try { const c = await cloud.rest('GET', path); if (c?.fields.name?.stringValue !== n) await cloud.rest('PATCH', path, { fields: { uid: S(uid), name: S(n) } }); }
    catch (e) { carded = ''; fail(e); draw(); }
  }
  async function add(text) {
    const c = hex(text), who = uid;
    if (c.length !== 8) return say('Check the code and try again');
    if (c === code) return say('This is your own code');
    if (list.size >= MAX) return say('Your friends list is full');
    const p = (await cloud.rest('GET', '/players/' + c))?.fields; if (uid !== who) return;
    if (!p) return say('No player has this code');
    const other = p.uid.stringValue, id = pairId(uid, other), m = id === uid + '_' + other ? [uid, other] : [other, uid], old = list.get(id);
    if (old) { if (old.asked) return accept(old); return say(old.ok ? 'You are already friends' : 'You already asked. Waiting for an answer'); }
    const bytes = root.crypto.getRandomValues(new Uint8Array(24)), k = [...bytes].map((b) => KEY[b % 32]).join('');
    try {
      const d = await cloud.rest('PATCH', `/friends/${id}?currentDocument.exists=false`, { fields: { m: { arrayValue: { values: m.map(S) } }, from: S(uid), to: S(other), ok: { booleanValue: false }, n: { mapValue: { fields: { [uid]: S(me()), [other]: S(name(p.name?.stringValue)) } } }, k: S(k) } });
      keep(read(d, uid)); connect(); say('Request sent', true);
    } catch (e) { await load(); const f = list.get(id); if (f?.asked) return accept(f); if (!f) throw e; }   // they asked at the same moment
  }
  async function accept(f) {
    await cloud.rest('PATCH', `/friends/${f.id}?updateMask.fieldPaths=ok&currentDocument.exists=true`, { fields: { ok: { booleanValue: true } } });
    f.ok = true; f.asked = false; connect(); say('You are friends now', true);
  }
  async function remove(f) {
    await cloud.rest('DELETE', '/friends/' + f.id);
    try { await f.ch?.send({ type: 'broadcast', event: 'bye', payload: {} }); } catch (_) { /* they see it next time */ }
    drop(f.id); note = '';
  }

  /* ------------------------------------------------------------ who is online */
  async function connect() {
    if (asleep || ![...list.values()].some((f) => !f.asked)) return;
    const who = uid;
    try { line ??= await net().line(); } catch (_) { return; }
    if (!line || uid !== who || asleep) return;
    for (const f of list.values()) {
      if (f.ch || f.asked) continue;
      const ch = f.ch = line.channel('hof-f-' + f.k, { config: { presence: { key: uid }, broadcast: { self: false, ack: false } } });
      ch.on('presence', { event: 'sync' }, () => {
        if (f.ch !== ch) return;
        f.on = seen(ch.presenceState()[f.uid]);
        if (f.on && !f.ok) load();   // only a friend comes here: they accepted
        draw();
      });
      ch.on('broadcast', { event: 'inv' }, ({ payload }) => invited(f, payload || {}));
      ch.on('broadcast', { event: 'bye' }, () => load());
      ch.subscribe((s) => { if (s === 'SUBSCRIBED' && f.ch === ch) ch.track(mine()); });
    }
  }
  function hush(f) { const ch = f.ch; f.ch = f.on = null; if (ch) try { line.removeChannel(ch); } catch (_) { /* gone */ } }
  const online = () => [...list.values()].filter((f) => f.ok && f.on);

  /* ------------------------------------------------------------ rooms */
  async function invite(f) {
    if (!room()) await net().room();
    const r = room(); if (!r || !f.ch) return;
    f.sent = Date.now(); setTimeout(draw, 15100);
    await f.ch.send({ type: 'broadcast', event: 'inv', payload: { code: r, pub: !!net().session.pub, map: net().session.client?.room?.cfg.map || root.hofGame?.map?.() } });
  }
  function invited(f, { code: r, pub, map }) {
    if (!f.ok || !ROOM.test(r) || playing() || room() === r || Date.now() - (f.heard || 0) < 3000) return;
    f.heard = Date.now();
    ask(f, 'invites you to play', 'Join', () => net().enter(r, !!pub), map);
  }
  // A card at the top of the menus: who, what, a yes and a no, and a line that shows how long it stays. False when it cannot show now.
  function show({ art, who, text, small, yes, then }) {
    if (playing() || doc.documentElement.classList.contains('hof-gate-open') || card && !card.hidden) return false;
    if (!card) { style(); card = doc.createElement('div'); card.id = 'hofAsk'; card.setAttribute('role', 'alert'); body.append(card); }
    const end = () => { card.hidden = true; clearTimeout(cardT); };
    card.innerHTML = `<div class="fa-art">${art}</div>
      <div class="fa-who"><strong>${who}</strong><p>${text}</p>${small ? `<small>${small}</small>` : ''}</div>
      <div class="fa-do"><button type="button" class="gold">${yes}</button><button type="button">Not now</button></div><u></u>`;
    const [a, b] = card.querySelectorAll('button');
    a.onclick = () => { end(); Promise.resolve(then()).catch(oops).then(draw); }; b.onclick = end;
    card.hidden = false;
    card.classList.toggle('still', doc.getElementById('reducedMotion')?.value === 'on');
    clearTimeout(cardT); cardT = setTimeout(end, 30000);
    return true;
  }
  function ask(f, text, yes, then, map) {
    const img = root.hofMapImg?.(map);
    if (card) { card.hidden = true; void card.offsetWidth; }   // a friend goes before whatever was there
    show({ art: img ? `<img src="${img}" alt="">` : doc.querySelector('#hs .hs-fr svg')?.outerHTML || '', who: `<bdi class="nx-ar-skip">${esc(f.on?.n || f.name)}</bdi>${f.on ? `<i>${f.on.l}</i>` : ''}`, text, small: img && root.hofMapName(map), yes, then });
  }

  /* ------------------------------------------------------------ the page */
  const say = (text, ok) => { note = text; noteOk = !!ok; };
  const oops = (e) => { fail(e); say(trouble); };
  const WHERE = { menu: 'Online', room: 'In a room', match: 'In a match' };
  const act = (f) => {
    const o = offer(f, room());
    if (o === 'here') return '<small>In your room</small>';
    if (o === 'join') return `<button type="button" class="gold" data-fr="join">Join</button>`;
    return o ? (Date.now() - (f.sent || 0) < 15000 ? '<button type="button" disabled>Invited</button>' : '<button type="button" class="gold" data-fr="invite">Invite</button>') : '';
  };
  const row = (f) => `<li data-id="${esc(f.id)}" class="${f.on && f.ok ? 'on' : ''}"><i></i><span><bdi class="nx-ar-skip">${esc(f.on?.n || f.name)}</bdi><small>${f.asked ? 'Wants to be your friend' : !f.ok ? 'Request sent' : f.on ? `<span>${WHERE[f.on.s]}</span> · <span>Level ${f.on.l}</span>` : 'Offline'}</small></span>${
    f.asked ? '<button type="button" class="gold" data-fr="accept">Accept</button><button type="button" data-fr="remove">Decline</button>'
      : f.gone ? '<button type="button" data-fr="remove">Remove friend</button><button type="button" data-fr="stay">Keep</button>' : act(f) + '<button type="button" class="x" data-fr="gone" aria-label="Remove friend">✕</button>'}</li>`;
  const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
  function draw() {
    const on = online(), wait = [...list.values()].filter((f) => f.asked), b = doc.querySelector('#hs .hs-fr');
    if (b) { const n = b.querySelector('b'), t = String(wait.length || on.length || ''); if (n.textContent !== t) n.textContent = t; b.classList.toggle('new', !!wait.length); }
    for (const el of doc.querySelectorAll('[data-fr-online]')) put(el, on.map((f) => row(f).replace(/<button type="button" class="x".*?<\/button>/, '')).join(''));
    // In a room: one small button for each friend who could come.
    const free = on.filter((f) => f.on.r !== room() && f.on.s !== 'match');
    for (const el of doc.querySelectorAll('[data-fr-room]')) put(el, free.map((f) => { const sent = Date.now() - (f.sent || 0) < 15000; return `<button type="button" data-id="${esc(f.id)}" data-fr="invite"${sent ? ' disabled' : ''}><span>${sent ? 'Invited' : 'Invite'}</span> <bdi class="nx-ar-skip">${esc(f.on.n)}</bdi></button>`; }).join(''));
    if (!host || host.closest('section').hidden) return;
    const st = cloud.status().state;
    if (!uid) {
      put(host, st === 'guest' ? '<div class="fr-in"><h1>Play with your friends</h1><p>Sign in to add friends, see who is online and play in one room.</p><button type="button" class="hs-btn gold" data-go="settings" data-page="account">Sign in</button></div>'
        : `<div class="fr-in"><p>${/starting|syncing/.test(st) ? 'Loading…' : 'Friends are not available right now. Try again later'}</p></div>`);
      return;
    }
    put(host, `<div class="fr-me"><h2>Your friend code</h2><div class="fr-code"><b class="nx-ar-skip" dir="ltr">${shown(code)}</b><button type="button" class="hs-btn" data-fr="copy">Copy</button></div>
      <h2>Add a friend</h2><form><input autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="12" enterkeyhint="send" dir="ltr" placeholder="XXXX-XXXX" aria-label="Friend code"><button type="submit" class="hs-btn gold">Add</button></form><p role="status"></p></div><ul></ul>`);
    const p = host.querySelector('p'); if (p.dataset.t !== note) { p.dataset.t = note; p.textContent = note; } p.classList.toggle('ok', noteOk);
    const rank = (f) => (f.asked ? 0 : f.ok && f.on ? 1 : f.ok ? 2 : 3), rows = [...list.values()].sort((a, c) => rank(a) - rank(c) || a.name.localeCompare(c.name));
    put(host.querySelector('ul'), rows.map(row).join('') || `<li class="none">${trouble || (loaded ? 'No friends yet. Send your code to a friend, or type theirs.' : 'Loading…')}</li>`);
  }
  let busy = false;
  async function run(work) { if (busy) return; busy = true; try { await work(); } catch (e) { oops(e); } finally { busy = false; draw(); } }
  doc.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-fr]'); if (!t) return;
    const f = list.get(t.closest('[data-id]')?.dataset.id), what = t.dataset.fr;
    if (what === 'copy') run(async () => { try { await root.navigator.clipboard.writeText(shown(code)); say('Code copied', true); } catch (_) { say('Could not copy. Write the code down'); } });
    else if (!f) return;
    else if (what === 'gone' || what === 'stay') { f.gone = what === 'gone'; draw(); }
    else if (what === 'join') net().enter(f.on.r, f.on.pub);
    else run(() => ({ accept, remove, invite })[what](f));
  });
  doc.addEventListener('submit', (e) => {
    if (!host?.contains(e.target)) return; e.preventDefault();
    const i = e.target.querySelector('input'); if (i.value.trim()) run(async () => { await add(i.value); if (noteOk) { i.value = ''; i.blur(); } });
  });

  function style() {
    if (doc.getElementById('hofFriendsCss')) return;
    const s = doc.createElement('style'); s.id = 'hofFriendsCss'; s.textContent = `
    #hs .hs-fr{gap:5px}#hs .hs-fr b:empty{display:none}#hs .hs-fr.new b{min-width:20px;height:20px;border-radius:10px;background:var(--hs-gold);color:var(--hs-ink);display:grid;place-items:center;font-size:14px}
    #hs .hs-friends{display:grid;grid-template-columns:minmax(260px,5fr) 7fr;gap:44px}
    #hs .hs-friends h2{margin:0 0 6px;font:600 18px var(--nx-ui);color:var(--hs-m)}#hs .fr-me h2:nth-of-type(2){margin-top:16px}
    #hs .fr-me{min-width:0;overflow:auto}#hs .fr-me :is(.fr-code,form){display:flex;gap:8px;align-items:center}#hs .fr-code b{flex:1;font:600 32px/44px var(--nx-ui);color:var(--hs-gold);user-select:text;-webkit-user-select:text;white-space:nowrap}
    #hs .fr-me input{flex:1;min-width:0;width:0;height:44px;margin:0;box-sizing:border-box;padding:0 14px;border:0;border-radius:4px;background:var(--hs-s);color:#fff;font:500 18px var(--nx-ui);text-transform:uppercase}
    #hs .fr-me p{min-height:22px;margin:8px 0 0;font-size:15px;color:#ff9a90}#hs .fr-me p.ok{color:var(--hs-gold)}
    #hs .fr-in{grid-column:1/-1;align-self:center;justify-self:center;text-align:center;max-width:460px}#hs .fr-in p{margin:8px 0 18px;color:var(--hs-m);font-size:17px}
    body[data-hs=friends] #hs .hs-fr{color:var(--hs-gold)}
    #hs .hs-friends ul,[data-fr-online]{list-style:none;margin:0;padding:0;overflow:auto;min-height:0}
    #hofNet [data-fr-room]:has(button)+span{display:none}#hofNet [data-fr-room]{display:flex;gap:8px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}#hofNet [data-fr-room] button{flex:none;height:44px;padding:0 14px;background:rgba(230,188,92,.18);color:var(--hs-gold);font-size:17px}#hofNet [data-fr-room] button:disabled{opacity:.6}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li{display:flex;align-items:center;gap:12px;min-height:54px;border-bottom:1px solid rgba(255,255,255,.1)}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li>i{flex:none;width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 2px #7c7b78}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li.on>i{background:var(--hs-gold);box-shadow:none}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li>span{flex:1;min-width:0}:is(#hs .hs-friends,#hofNet [data-fr-online]) li bdi{display:inline-block;vertical-align:bottom;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 18px/1.3 var(--nx-ui,sans-serif);color:var(--nx-mute)}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li.on bdi{color:#f5f3ee}:is(#hs .hs-friends,#hofNet [data-fr-online]) li small{display:block;font:400 14px/1.3 var(--nx-copy,sans-serif);color:var(--nx-mute)}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li button{flex:none;height:44px;padding:0 16px;border:0;border-radius:4px;background:none;box-shadow:inset 0 0 0 1px var(--hs-line-2);color:#f5f3ee;font:600 17px var(--nx-ui,sans-serif);cursor:pointer}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li button.gold{background:var(--hs-gold);box-shadow:none;color:var(--hs-ink)}
    :is(#hs .hs-friends,#hofNet [data-fr-online]) li button.x{box-shadow:none;width:44px;padding:0;margin-inline-start:-4px;background:none;color:var(--nx-mute)}:is(#hs .hs-friends,#hofNet [data-fr-online]) li button:disabled{opacity:.6}
    #hs .hs-friends li.none{color:var(--nx-mute);border:0;font-size:16px}
    #hofAsk{position:fixed;z-index:95;top:calc(58px + env(safe-area-inset-top));left:0;right:0;margin:auto;width:min(470px,calc(100vw - 24px));box-sizing:border-box;display:flex;align-items:center;gap:14px;min-height:116px;padding:10px 12px 12px;overflow:hidden;border-radius:6px;background:#16181b;box-shadow:0 18px 44px rgba(0,0,0,.6);color:#f5f3ee;animation:hofAskIn .5s cubic-bezier(.16,1,.3,1)}
    #hofAsk[hidden]{display:none}body.nx-ar #hofAsk{direction:rtl}body.nx-ar #hofAsk small{text-align:right}body.nx-ar #hofAsk bdi:not(.nx-ar-skip){line-height:1.4}#hofAsk.still,#hofAsk.still u{animation:none}
    @keyframes hofAskIn{from{opacity:0;transform:translateY(-28px);clip-path:inset(0 22% round 6px)}to{opacity:1;transform:none;clip-path:inset(0 0 round 6px)}}
    #hofAsk .fa-art{position:absolute;inset-block:0;inset-inline-start:0;width:200px;-webkit-mask:linear-gradient(90deg,#000 25%,transparent 95%);mask:linear-gradient(90deg,#000 25%,transparent 95%)}body.nx-ar #hofAsk .fa-art{-webkit-mask:linear-gradient(270deg,#000 25%,transparent 95%);mask:linear-gradient(270deg,#000 25%,transparent 95%)}
    #hofAsk .fa-art img{width:100%;height:100%;object-fit:cover;display:block}#hofAsk .fa-art svg{position:absolute;top:50%;inset-inline-start:22px;width:46px;height:46px;margin-top:-23px;fill:none;stroke:var(--hs-gold);stroke-width:1.4;stroke-linecap:round}
    #hofAsk .fa-who{position:relative;flex:1;min-width:0;padding-inline-start:120px}#hofAsk strong{display:flex;align-items:center;gap:8px}
    #hofAsk bdi{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 26px/1.15 var(--nx-ui,sans-serif);color:#fff;text-shadow:0 1px 6px #16181b}#hofAsk i{flex:none;padding:0 6px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(230,188,92,.55);color:var(--hs-gold);font:600 15px/20px var(--nx-ui,sans-serif)}
    #hofAsk p{margin:2px 0 0;font:400 16px/1.35 var(--nx-copy,sans-serif);color:#f5f3ee;text-shadow:0 1px 5px #16181b}#hofAsk small{display:block;margin-top:3px;font:600 15px/1.4 var(--nx-ui,sans-serif);color:var(--hs-gold);text-shadow:0 1px 5px #16181b}
    #hofAsk .fa-do{position:relative;flex:none;width:112px;display:grid;gap:4px}#hofAsk button{height:44px;padding:0;border:0;border-radius:4px;background:none;color:#c9c8c4;font:600 16px var(--nx-ui,sans-serif);cursor:pointer}
    #hofAsk button.gold{height:48px;background:var(--hs-gold);color:var(--hs-ink);font-size:20px}#hofAsk button:active{transform:scale(.97)}#hofAsk button:focus-visible{outline:2px solid #fff;outline-offset:2px}
    #hofAsk u{position:absolute;inset:auto 0 0;height:3px;background:var(--hs-gold);transform-origin:0 50%;animation:hofAskT 30s linear forwards}body.nx-ar #hofAsk u{transform-origin:100% 50%}@keyframes hofAskT{to{transform:scaleX(0)}}
    @media (max-width:600px){#hs .hs-friends{display:block;overflow:auto}#hs .hs-friends ul{margin-top:12px}}`;
    doc.head.append(s);
  }

  /* ------------------------------------------------------------ running */
  function signed() { const u = cloud.status().user; return u && !u.anonymous ? u.id : null; }
  async function tick() {
    if (!root.hofGame?.ready) return;
    const now = signed();
    if (now !== uid) {
      for (const id of [...list.keys()]) drop(id);
      uid = now; loaded = false; carded = note = trouble = ''; told.clear(); code = now ? await codeOf(now) : '';
      if (now) load(); draw(); if (host) root.hofFriends.page(host);
      return;
    }
    if (!uid || asleep) return;
    const s = JSON.stringify(mine());
    if (s !== last) { last = s; for (const f of list.values()) if (f.ch?.state === 'joined') f.ch.track(mine()); draw(); }
    if (playing()) { if (card) card.hidden = true; return; }
    if (Date.now() - polled > (host && !host.closest('section').hidden ? 15000 : 60000)) { if (loaded) poll(); else load(); }
  }
  // A page in the background is not here: after a minute the friends see it as offline.
  doc.addEventListener('visibilitychange', () => {
    clearTimeout(sleep);
    if (doc.hidden) sleep = setTimeout(() => { asleep = true; for (const f of list.values()) hush(f); }, 60000);
    else if (asleep) { asleep = false; load(); }
  });
  root.hofFriends = {
    page(el) { host = el; style(); draw(); if (uid) { publish(); if (Date.now() - polled > 15000) load(); } },
    draw,
    card: (c) => show({ ...c, who: `<bdi>${c.who}</bdi>` }),   // hof-update-1.0.js
  };
  style(); setInterval(() => tick().catch(() => {}), 2000);
})(typeof window !== 'undefined' ? window : globalThis);
