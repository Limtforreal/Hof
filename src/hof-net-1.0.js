/* HOF NET 1.0: real multiplayer, online and on local Wi-Fi.
 *
 * One player hosts and is the authority for the match: health, eliminations, score and clock live on the host. Every
 * player moves and aims on their own device and sends their state 30 times a second (20 over Wi-Fi from the app); shots are checked on the shooter's
 * screen and sent to the host as hit claims, which the host validates before applying damage. Up to 5 v 5.
 *
 *  Online   PLAY ONLINE finds a public match on its own: it joins the live match with the most players, or starts one
 *           that begins a short countdown after the second player came; the next match follows by itself. Only players,
 *           never bots. Private rooms are joined by code. Players connect to the host over WebRTC; when a direct connection cannot be made
 *           (mobile data, strict NAT) it goes through a TURN server (api/turn.js), and as a last resort, at a lower
 *           rate, through the site's realtime backend (Supabase).
 *  Wi-Fi    Nobody hosts by hand: the game looks for a room on this network and opens one when there is none. The Android
 *           app needs no internet: it serves the game and a WebSocket from the phone (HofLan native plugin) and announces
 *           the room on the Wi-Fi. With internet, phones without the app take part too: devices behind the same public
 *           address see each other's rooms. Any browser on the Wi-Fi can also open the address the host shows.
 *  Setting  Whoever hosts a private or Wi-Fi room picks the map, the mode, the number of players and, on Wi-Fi, whether bots
 *  up       fill the empty places, and starts the match.
 *  Staying  A dropped line does not end a match. A player whose link breaks goes back to the same room and place. When the
 *           host leaves, puts the game in the background or goes silent, the next player in line takes the match over with
 *           its score, clock and bots, and everyone else follows (recover()).
 */
(() => {
  'use strict';
  // 11: B-Day took End Game's place. Clear of 7-10, the numbers the rooms of the last version carried.
  const PROTO = 12, RATE = 50, FAST = 33, TICK = 25, CROWDED = 4000, LAN_PORT = 8787, PUB_WAIT = 20000, ALONE_LIMIT = 45000, RTC_WAIT = 8000, RELAY_IDLE = 20000, HOST_QUIET = 5000, LOBBY_QUIET = 9000, PLAYER_QUIET = 12000, HOST_GRACE = 3000, HEIR_STEP = 5000, MEND_LIMIT = 30000, BOT_RESPAWN = 3000,
    RESUPPLY_AT = 15; // the kill streak perk the host has a say in: STREAKS356 in the game, same step
  // Air support: kills in one life that earn it (the game's support357.js has the same steps) and how long its hits count.
  const SUPPORT = { radar: 5, strike: 10, heli: 20 }, SUPPORT_MS = { radar: 0, strike: 9000, heli: 34000 };
  // The Winter Event map: a room on it carries the next version number, so only a game that has the map sees it or gets in.
  // Rooms with something an older game cannot play carry a higher number, so it does not offer them: 4 winter map, 5 a new mode, 6 Hardpoint with three points, 8 Air Assault with the rockets and the wider sky of 4.20.
  const roomV = (map, mode = 'tdm') => mode === 'assault' ? PROTO + 6 : mode === 'hardpoint' ? PROTO + 3 : mode !== 'tdm' ? PROTO + 2 : map === 'harborwinter' ? PROTO + 1 : PROTO;
  const known = (r) => r.v === PROTO || (r.v === PROTO + 1 || (r.v === PROTO + 2 || r.v === PROTO + 3 || r.v === PROTO + 6) && Object.hasOwn(MODES, r.mode) && r.v === roomV(r.map, r.mode)) && (r.map !== 'harborwinter' || !!window.hofWinter?.());
  // Seconds and the score that wins, online. What a mode is lives in MATCH_MODES of the game.
  const MODES = { tdm: [600, 75], rush: [600, 75], gungame: [600, 12], hardpoint: [600, 500], assault: [860, 999] };
  // Air Assault, on B-Day only: what a plane takes and the points for shooting one down (PLANE in the game's event419.js).
  const HULL = 430, PLANE_POINTS = 2, IN_PLANE = 2048;
  const modeNow = () => { const m = game()?.mode?.(); return Object.hasOwn(MODES, m || '') ? m : 'tdm'; };
  const rules = (mode) => ({ mode, seconds: MODES[mode][0], score: MODES[mode][1] });
  // B-Day is the event: the map and the mode always go together.
  const fit = (c) => { if ((c.map === 'bday') !== (c.mode === 'assault')) Object.assign(c, rules(c.map === 'bday' ? 'assault' : 'tdm')); return c; };
  const BOT_NAMES = ['RAVEN', 'VIPER', 'GHOST', 'ATLAS', 'NOMAD', 'SABER', 'FALCON', 'DRIFT', 'COBRA', 'TALON'];
  const BOT_GUNS = ['ak47', 'scarl', 'mp5'];
  const ICE = (window.HOF_NET_CONFIG && window.HOF_NET_CONFIG.iceServers) || [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  // Phones that cannot reach each other directly go through a TURN server at full rate. Its credentials last 4 hours
  // (api/turn.js) and are asked for again after one; without them the game still has STUN and the room channel.
  let turn = [], turnAt = -Infinity, turnJob = null;
  const ice = () => ({ iceServers: [...ICE, ...turn] });
  const askTurn = () => {
    if (performance.now() - turnAt < 3600000) return Promise.resolve();
    return turnJob ||= (async () => {
      try {
        const r = await fetch((window.Capacitor ? 'https://playhof.vercel.app' : '') + '/api/turn', { cache: 'no-store', signal: AbortSignal.timeout(3000) });
        const list = r.ok && (await r.json()).iceServers;
        if (list?.length) { turn = list; turnAt = performance.now(); }
      } catch (_) { /* played without it */ } finally { turnJob = null; }
    })();
  };
  const $ = (s, r = document) => r.querySelector(s);
  const rid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  const lan = () => window.Capacitor?.Plugins?.HofLan || null;
  const servedByLanHost = () => location.port === String(LAN_PORT) && location.protocol === 'http:';
  const game = () => window.hofGame;
  // The two guns a player carries and how far their A5 ASTRAL is upgraded (1 to 3), cleaned up: it comes from another device.
  const gunsOf = (m) => { const camo = (c) => String(c || 'original').replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'original'; return { weapon: String(m.weapon || 'ak47').slice(0, 24), camo: camo(m.camo), side: String(m.side || 'usp').slice(0, 24), sideCamo: camo(m.sideCamo), up: Math.min(3, Math.max(1, Math.floor(m.up) || 1)), skin: String(m.skin || '').replace(/[^a-z0-9_]/g, '').slice(0, 24) }; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => { if (window.HOF_NET_DEBUG) console.log('[net]', ...a); };

  // A position as whole numbers in a list: a third of the size, so that ten players fit in one packet and the phone that
  // runs the match sends far less. Only to a game that says it reads them (z in hello and welcome).
  const pack = (s) => { const n = (v, k) => Math.round((v || 0) * k); return [s.c ?? 0, n(s.x, 1000), n(s.y, 1000), n(s.z, 1000), n(s.yaw, 1000), n(s.pitch, 1000), n(s.vx, 100), n(s.vz, 100), s.f | 0, s.alive === false ? 0 : 1, ...(s.vy || s.o || s.s ? [n(s.vy, 100), n(s.o, 100), n(s.s, 100)] : [])]; };
  const unpack = (a) => {
    if (!Array.isArray(a)) return a; if (a.length < 10 || a.length > 13 || !a.every(Number.isFinite)) return null;
    return { c: a[0], x: a[1] / 1000, y: a[2] / 1000, z: a[3] / 1000, yaw: a[4] / 1000, pitch: a[5] / 1000, vx: a[6] / 100, vz: a[7] / 100, f: a[8], alive: a[9] === 1, ...(a.length > 10 && { vy: a[10] / 100, o: (a[11] || 0) / 100, s: (a[12] || 0) / 100 }) };
  };
  const packAll = (p) => Object.fromEntries(Object.entries(p).map(([pid, s]) => [pid, pack(s)]));

  // ------------------------------------------------------------------ peers (one shape for WebRTC, WebSocket, loopback)
  function rtcPeer(pc, rel, unrel) {
    const p = { kind: 'rtc', pc, open: false, onmessage: null, onclose: null };
    const wire = (ch) => { ch.onmessage = (e) => { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } }; };
    wire(rel); wire(unrel);
    rel.onclose = () => { if (p.open) { p.open = false; p.onclose?.(); } };
    // 'disconnected' is often a short network blip that recovers by itself; only give up if it lasts.
    let blip = null;
    const drop = () => { if (p.open) { p.open = false; p.onclose?.(); } };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      clearTimeout(blip);
      if (st === 'failed' || st === 'closed') drop();
      else if (st === 'disconnected') blip = setTimeout(() => { if (pc.connectionState !== 'connected') drop(); }, 6000);
    };
    p.send = (m, fast) => { const ch = fast && unrel.readyState === 'open' ? unrel : rel; if (ch.readyState === 'open' && !(fast && ch.bufferedAmount > CROWDED)) ch.send(JSON.stringify(m)); }; // a position that has to queue would only arrive late, and hold up the next
    p.close = () => { p.open = false; try { pc.close(); } catch (_) { /* gone */ } };
    p.ready = new Promise((res) => { const go = () => { if (rel.readyState === 'open') { p.open = true; res(); } }; rel.onopen = go; go(); });
    return p;
  }
  function wsPeer(url) {
    const ws = new WebSocket(url), p = { kind: 'ws', open: false, onmessage: null, onclose: null };
    ws.onmessage = (e) => { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } };
    ws.onclose = () => { const was = p.open; p.open = false; if (was) p.onclose?.(); else p.fail?.(); };
    p.send = (m, fast) => { if (ws.readyState === 1 && !(fast && ws.bufferedAmount > CROWDED)) ws.send(JSON.stringify(m)); };
    p.close = () => { p.open = false; try { ws.close(); } catch (_) { /* gone */ } };
    p.ready = new Promise((res, rej) => { ws.onopen = () => { p.open = true; res(); }; p.fail = () => rej(new Error('lan')); });
    return p;
  }
  function loopPeers() {
    const a = { kind: 'loop', open: true }, b = { kind: 'loop', open: true };
    a.send = (m) => queueMicrotask(() => b.onmessage?.(JSON.parse(JSON.stringify(m))));
    b.send = (m) => queueMicrotask(() => a.onmessage?.(JSON.parse(JSON.stringify(m))));
    a.close = b.close = () => {};
    a.ready = b.ready = Promise.resolve();
    return [a, b];
  }
  // Fallback when no direct connection can be made: messages go through the room's realtime channel. Position updates
  // are sent at half rate to keep the backend load down; the link counts as lost after a silence.
  function relayPeer(sig, self, other, onDispose) {
    const p = { kind: 'relay', open: true, onmessage: null, onclose: null, last: performance.now(), lastFast: 0 };
    const end = () => { if (!p.open) return false; p.open = false; clearInterval(p.watch); return true; };
    p.send = (m) => {
      if (!p.open) return;
      if (m.t === 'snap' || m.t === 'st') { const t = performance.now(); if (t - p.lastFast < 95) return; p.lastFast = t; }
      sig.relay({ to: other, from: self, m });
    };
    p.feed = (m) => { p.last = performance.now(); if (m?.t === 'bye') { if (end()) p.onclose?.(); return; } p.onmessage?.(m); };
    p.close = () => { if (end()) { try { sig.relay({ to: other, from: self, m: { t: 'bye' } }); } catch (_) { /* gone */ } } onDispose?.(); };
    p.watch = setInterval(() => { if (p.open && performance.now() - p.last > RELAY_IDLE) { end(); p.onclose?.(); } }, 2000);
    p.ready = Promise.resolve();
    return p;
  }
  // ICE candidates can arrive before the remote description is set; keep them until it is.
  function iceQueue(pc) {
    const q = [];
    let ready = false;
    const add = async (c) => { try { await pc.addIceCandidate(c); } catch (_) { /* late or stale candidate */ } };
    return { push: (c) => (ready ? add(c) : q.push(c)), async remote(d) { await pc.setRemoteDescription(d); ready = true; for (const c of q.splice(0)) await add(c); } };
  }

  // Host side of a phone-hosted Wi-Fi room: one native socket per player, messages through the plugin bridge.
  function lanHostPeer(id) {
    const p = { kind: 'lan', id, open: true, onmessage: null, onclose: null };
    p.send = (m, fast) => { lan()?.send({ id, data: JSON.stringify(m), fast: !!fast }); };
    p.close = () => { p.open = false; lan()?.kick?.({ id }); };
    p.ready = Promise.resolve();
    return p;
  }

  // ------------------------------------------------------------------ online signalling (Supabase Realtime)
  let sb = null;
  async function supa() {
    if (sb) return sb;
    const cfg = window.HOF_CLOUD_CONFIG;
    if (!cfg?.url || !cfg?.anonKey) return null;
    if (!window.supabase) await window.hofCloud.script('vendor/supabase.js?v=2.120.1');
    if (sb) return sb;
    sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'hof.net.auth' } });
    return sb;
  }
  // `each` also runs whenever the channel is back after the line dropped.
  const subscribed = (ch, each) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), 12000);
    ch.subscribe((s) => { if (s === 'SUBSCRIBED') { clearTimeout(t); res(ch); each?.(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); rej(new Error(s)); } });
  });

  // Room list: each host is present on one shared channel with its room card.
  const makeDirectory = (topic) => ({
    ch: null, opening: null, synced: false, rooms: [], listeners: new Set(), hosting: null,
    open() {
      return this.opening ??= (async () => {
        const s = await supa(), name = s && await topic(); if (!name) throw new Error('offline');
        const ch = this.ch = s.channel(name, { config: { presence: { key: rid() } } });
        ch.on('presence', { event: 'sync' }, () => {
          if (this.ch !== ch) return;
          const st = ch.presenceState(), byCode = new Map();
          // A match that changed hosts can be listed twice for a while: the newer host (e) counts.
          for (const k in st) for (const m of st[k]) if (m.code && known(m) && !((byCode.get(m.code)?.e || 0) > (m.e || 0))) byCode.set(m.code, m);
          this.rooms = [...byCode.values()].sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)); this.synced = true;
          this.listeners.forEach((f) => f(this.rooms));
        });
        await subscribed(ch, () => { if (this.hosting) ch.track(this.hosting); });
        return ch;
      })().catch((e) => { this.close(); throw e; });
    },
    async announce(card) { this.hosting = card; try { await (await this.open()).track(card); } catch (_) { /* listing is best effort */ } },
    async withdraw() { this.hosting = null; try { await this.ch?.untrack(); } catch (_) { /* ignore */ } },
    // Open channels are counted by the service: a player inside a match does not need the list.
    close() { const ch = this.ch; this.ch = this.opening = null; this.synced = false; this.rooms = []; if (ch) try { sb.removeChannel(ch); } catch (_) { /* gone */ } },
  });
  const directory = makeDirectory(() => 'hof-rooms-v1');
  // Devices on one Wi-Fi reach the internet through one public address. Only its hash leaves the device.
  // shortcut: IPv4 only, and a mobile carrier can put strangers behind one address, use an address prefix when IPv6-only networks matter.
  async function networkKey() {
    if (window.HOF_NET_CONFIG?.network) return window.HOF_NET_CONFIG.network;
    if (!window.RTCPeerConnection || !crypto.subtle) return null;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    try {
      const ip = await new Promise((res) => {
        setTimeout(() => res(null), 4000);
        pc.onicecandidate = (e) => { const m = / (\d+\.\d+\.\d+\.\d+) \d+ typ srflx/.exec(e.candidate?.candidate || ''); if (m) res(m[1]); else if (!e.candidate) res(null); };
        pc.createDataChannel('n'); pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => res(null));
      });
      if (!ip) return null;
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hof-wifi-v1:' + ip));
      return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
    } finally { pc.close(); }
  }
  const nearby = makeDirectory(async () => { const k = await networkKey(); return k && 'hof-wifi-' + k; });

  async function signalChannel(code, each) {
    const s = await supa(), name = 'hof-room-' + code; if (!s) throw new Error('offline');
    for (const c of s.getChannels()) if (c.topic.endsWith(name)) await s.removeChannel(c); // back into the room this device just left
    const ch = s.channel(name, { config: { broadcast: { self: false, ack: false } } });
    const handlers = new Set(), relays = new Set();
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => handlers.forEach((f) => f(payload)));
    ch.on('broadcast', { event: 'rl' }, ({ payload }) => relays.forEach((f) => f(payload)));
    const close = () => { try { s.removeChannel(ch); } catch (_) { /* ignore */ } };
    const sig = {
      send: (m) => ch.send({ type: 'broadcast', event: 'sig', payload: m }), on: (f) => handlers.add(f),
      relay: (m) => ch.send({ type: 'broadcast', event: 'rl', payload: m }), onRelay: (f) => relays.add(f), close,
    };
    try { await subscribed(ch, () => each?.(sig)); } catch (e) { close(); throw new Error('no-line'); }
    return sig;
  }

  // ------------------------------------------------------------------ host: the authority for one room
  class Host {
    // `resume`: this player takes over a running match from a host that left (see recover()).
    constructor(opts) {
      const r = opts.resume;
      this.code = opts.code; this.via = opts.via; this.name = opts.roomName; this.isPub = !!opts.pub; this.relays = new Map();
      this.epoch = opts.epoch || 0; this.id = r?.id || rid();
      this.cfg = r ? { ...r.cfg } : { map: game()?.map() || 'bday', perTeam: opts.perTeam || 5, bots: opts.via !== 'online' && !!opts.bots, ...rules(modeNow()) };
      this.players = new Map(); this.seats = new Map(); this.state = 'lobby'; this.score = { A: 0, B: 0 }; this.t0 = 0; this.timer = null;
      this.sig = null; this.pending = new Map(); this.bots = 0; this.startAt = Infinity;
      if (r?.match) {
        this.state = 'match'; this.score = { ...r.score }; this.t0 = performance.now() - r.elapsed * 1000;
        for (const p of r.crew) if (p.bot) { if (this.cfg.bots) this.seatBot(p); } else if (p.pid !== r.gone || p.pid === me.pid) this.seats.set(p.pid, { ...p, away: p.pid !== me.pid, got: Object.fromEntries(Object.keys(SUPPORT).filter((k) => p.run >= SUPPORT[k]).map((k) => [k, true])) });
        setTimeout(() => this.settle(), 6000);
      }
    }
    // The players who did not come back after a change of host. Bots take their places, in a room that has them.
    settle() {
      if (this.state !== 'match' || this.closed) return;
      for (const [pid, p] of this.seats) if (p.away) { p.away = false; this.cast({ t: 'left', pid }); }
      this.fill();
    }
    real() { return [...this.players.values()].filter((p) => !p.bot); }
    async open() {
      if (this.via === 'online') await this.openOnline();
      // Wi-Fi: straight over the network from the app, over the realtime backend for phones without it. One of them is enough.
      else if (this.via === 'wifi') await Promise.any([this.openLan(), this.openOnline()]).catch(() => { throw new Error('no-wifi'); });
      if (this.closed) throw new Error('closed');
      this.timer = setInterval(() => this.tick(), TICK);
    }
    async openOnline() {
      askTurn(); // not waited for: it is enough when the one who joins has it
      const sig = await signalChannel(this.code, (s) => s.send({ k: 'who', e: this.epoch, host: this.hostPid }));
      if (this.closed) { sig.close(); return; }
      this.sig = sig;
      sig.on((m) => this.onSignal(m));
      sig.onRelay((m) => { if (m.to === 'host') this.relays.get(m.from)?.feed(m.m); });
      this.hail(); this.card();
    }
    async openLan() {
      const L = lan(); if (!L) throw new Error('no-app');
      Host.onLan = this;
      this.lanPeers = new Map();
      this.lanSubs = [
        await L.addListener('peer', (e) => this.onLanPeer(e)),
        await L.addListener('message', (e) => { const p = this.lanPeers.get(e.id); if (p) { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } } }),
      ];
      const info = await L.startHost({ port: LAN_PORT, name: this.name });
      if (this.closed) { L.stopHost(); return; }
      if (!info?.ip) { L.stopHost(); throw new Error('no-wifi'); }
      this.lanInfo = info; this.card();
    }
    // Tells the room who its host is: players waiting for one knock at once, an older host steps down.
    hail() { this.sig?.send({ k: 'hosting', e: this.epoch, host: this.hostPid }); }
    card() {
      if (this.closed) return;
      const info = { v: roomV(this.cfg.map, this.cfg.mode), pub: this.isPub, code: this.code, e: this.epoch, name: this.name, map: this.cfg.map, mode: this.cfg.mode, count: this.real().length, max: this.cfg.perTeam * 2, state: this.state, nb: !this.cfg.bots };
      if (this.sig) (this.via === 'wifi' ? nearby : directory).announce(info);
      if (this.lanInfo) lan()?.setInfo({ info: JSON.stringify({ ...info, port: LAN_PORT }) });
    }
    // WebRTC: the joining player knocks on the room channel, the host offers, ICE is trickled both ways.
    async onSignal(m) {
      if (m.k === 'who' || m.k === 'hosting') {
        if (m.host === this.hostPid) return;
        // Two hosts for one room, for example after a phone woke up: the later one stays.
        if (m.e > this.epoch || (m.e === this.epoch && String(m.host) < String(this.hostPid))) this.onReplaced?.();
        else this.hail();
        return;
      }
      if (m.to && m.to !== 'host') return;
      const back = this.players.has(m.from) || this.seats.has(m.from);
      if (m.k === 'knock') {
        if (this.full() && !back) { this.sig.send({ to: m.from, k: 'full' }); return; }
        const old = this.pending.get(m.from);
        if (old?.knock === m.n) { if (old.offer) this.sig.send(old.offer); return; }
        old?.close();
        askTurn(); // a room open for hours: fresh credentials for the next one
        const pc = new RTCPeerConnection(ice());
        const rel = pc.createDataChannel('r', { ordered: true }), unrel = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
        pc.onicecandidate = (e) => { if (e.candidate) this.sig.send({ to: m.from, n: m.n, k: 'ice', d: e.candidate.toJSON() }); };
        const peer = rtcPeer(pc, rel, unrel); peer.ice = iceQueue(pc); peer.knock = m.n; this.pending.set(m.from, peer);
        await pc.setLocalDescription(await pc.createOffer());
        this.sig.send(peer.offer = { to: m.from, n: m.n, k: 'offer', d: pc.localDescription.toJSON() });
        const done = () => { if (this.pending.get(m.from) === peer) this.pending.delete(m.from); };
        peer.ready.then(() => { done(); this.attach(peer); });
        setTimeout(() => { if (!peer.open) { done(); peer.close(); } }, 20000);
      } else if (m.k === 'answer') { const p = this.pending.get(m.from); if (p?.knock === m.n) try { await p.ice.remote(m.d); } catch (_) { /* stale answer */ } }
      else if (m.k === 'ice') { const p = this.pending.get(m.from); if (p?.knock === m.n) p.ice.push(m.d); }
      else if (m.k === 'relay' && m.from) {
        // The player could not connect directly: carry their traffic over the room channel instead.
        const p = this.pending.get(m.from); if (p) { this.pending.delete(m.from); p.close(); }
        const from = String(m.from).slice(0, 16), was = this.relays.get(from);
        if (was) { if (was.knock === m.n) return; was.onclose = null; was.open = false; clearInterval(was.watch); }
        const r = relayPeer(this.sig, 'host', from, () => { if (this.relays.get(from) === r) this.relays.delete(from); });
        r.knock = m.n; this.relays.set(from, r); this.attach(r); this.sig.send({ to: from, n: m.n, k: 'relayed' });
      }
    }
    onLanPeer(e) {
      if (e.state === 'open') { const p = lanHostPeer(e.id); this.lanPeers.set(e.id, p); this.attach(p); }
      else { const p = this.lanPeers.get(e.id); if (p) { this.lanPeers.delete(e.id); p.open = false; p.onclose?.(); } }
    }
    full() { return this.real().length >= this.cfg.perTeam * 2; }
    can() { return this.cfg.bots || this.real().length > 1; } // somebody to play against
    side(t) { return this.real().filter((p) => p.team === t); }
    // The last to come change sides when a team is over its size, when nobody stands against the other, or to even out a public match.
    level() {
      for (;;) {
        const [big, small] = [this.side('A'), this.side('B')].sort((a, b) => b.length - a.length);
        if (big.length <= this.cfg.perTeam && (small.length || big.length < 2 || this.cfg.bots) && !(this.isPub && big.length - small.length > 1)) return;
        const p = big.at(-1); p.team = p.team === 'A' ? 'B' : 'A';
      }
    }
    // What the host picked for its own room.
    setUp({ perTeam: n, bots, mode, map }) {
      const c = this.cfg;
      if ([1, 2, 3, 4, 5].includes(n) && this.real().length <= n * 2) { c.perTeam = n; this.level(); }
      if (typeof bots === 'boolean' && this.via !== 'online') c.bots = bots;
      if (Object.hasOwn(MODES, mode || '')) Object.assign(c, rules(mode));
      if (mode === 'assault') map = 'bday';
      if (map && map !== c.map) { c.map = map; window.hofRestart?.({ map }); }
      fit(c);
      this.roster(); this.card();
    }
    // Only in a room with bots. They fill the empty places when the match starts, give their place to anyone who joins, and fill in for anyone who leaves.
    addBot(team, announce) {
      // Each bot gets its own gun from the game's kit list, so everyone sees the same one.
      const n = this.bots++, pid = 'bot' + n + rid(4), name = 'BOT ' + BOT_NAMES[n % BOT_NAMES.length];
      const kit = game()?.botKit?.(n) || { weapon: BOT_GUNS[n % BOT_GUNS.length], camo: 'original' };
      const pl = this.seatBot({ pid, name, weapon: kit.weapon, camo: kit.camo, team, k: 0, d: 0 });
      if (announce) this.cast({ t: 'joined', p: this.pub(pl) });
      return pl;
    }
    seatBot({ pid, name, weapon, camo, team, k, d }) {
      const pl = { pid, name, weapon, camo, team, bot: true, hp: 100, ar: 100, alive: true, k, d, st: null, hits: [], frags: 0, fragAt: -9e9 };
      pl.peer = { kind: 'bot', open: false, send: (m) => { if (m.t === 'hurt') game()?.botHurt?.(pid, m.hp, m.ar); else if (m.t === 'plane') game()?.plane?.(pid, m.hp, m.by); }, close() {} };
      this.players.set(pid, pl);
      return pl;
    }
    dropBot(team) {
      const b = [...this.players.values()].find((p) => p.bot && p.team === team); if (!b) return false;
      this.players.delete(b.pid); this.cast({ t: 'left', pid: b.pid }); return true;
    }
    fill() { if (this.cfg.bots) for (const t of ['A', 'B']) { let n = [...this.players.values()].filter((p) => p.team === t).length; while (n++ < this.cfg.perTeam) this.addBot(t, this.state === 'match'); } }
    clearBots() { for (const p of [...this.players.values()]) if (p.bot) this.players.delete(p.pid); }
    botHit(bpid, v, d, g, s) { const b = this.players.get(bpid); if (b?.bot) this.hit(b, { v, d, h: false, g, s }); }
    botFrag(bpid, o, v) { const b = this.players.get(bpid); if (b?.bot) this.frag(b, { o, v }); }
    botShot(bpid, o, e) {
      const b = this.players.get(bpid); if (!b?.bot || !b.alive || !e) return;
      const m = { t: 'shot', pid: bpid, o: [o.x, o.y + 1.4, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)), ...(e.q && { q: 1 }) };
      // Bots fire full auto: whoever is on the relay hears two rounds a second of each, or the backend cuts the room off.
      const now = performance.now(), relay = now - (b.relayShot || 0) >= 450; if (relay) b.relayShot = now;
      for (const p of this.players.values()) if (p.peer.open && (relay || p.peer.kind !== 'relay')) p.peer.send(m, true);
    }
    attach(peer) {
      let pid = null;
      peer.onmessage = (m) => {
        peer.heard = performance.now();
        if (m.t === 'hello') {
          if (m.v !== PROTO || this.cfg.map === 'harborwinter' && !m.w || this.cfg.mode !== 'tdm' && !m.md || m.md < ({ hardpoint: 2, assault: 4 }[this.cfg.mode] || 0)) { peer.send({ t: 'refused', why: 'version' }); return; }
          pid = String(m.pid).slice(0, 16);
          // The same player again, over a new connection: the old one goes, the place, the kills and the health stay.
          const old = this.players.get(pid), seat = old || this.seats.get(pid), live = this.state === 'match' && m.live > 0;
          if (old) { this.players.delete(pid); if (old.peer !== peer) { old.peer.onclose = null; old.peer.close(); } }
          if (this.full()) { peer.send({ t: 'refused', why: 'full' }); return; }
          this.seats.delete(pid);
          const real = this.real(), a = real.filter((p) => p.team === 'A').length, b = real.length - a;
          const pl = { pid, name: String(m.name || 'PLAYER').slice(0, 16), ...gunsOf(m), app: !!m.app, z: !!m.z, team: seat?.team || (a <= b ? 'A' : 'B'), peer, hp: live ? Math.min(100, m.live) : 100, ar: live ? Math.max(0, Math.min(100, Number(m.ar) || 0)) : 100, alive: live, k: seat?.k || 0, d: seat?.d || 0, run: seat?.run || 0, got: seat?.got, air: seat?.air, st: seat?.st || null, hits: [], frags: seat?.frags || 0, fragAt: -9e9 };
          if ((pl.team === 'A' ? a : b) >= this.cfg.perTeam) pl.team = pl.team === 'A' ? 'B' : 'A';
          if (this.state === 'match') { const size = (t) => [...this.players.values()].filter((p) => p.team === t).length; if (size(pl.team) >= this.cfg.perTeam && !this.dropBot(pl.team)) { pl.team = pl.team === 'A' ? 'B' : 'A'; this.dropBot(pl.team); } }
          this.players.set(pid, pl);
          peer.send({ t: 'welcome', pid, cfg: this.cfg, host: this.hostPid, z: 1 });
          this.roster(); this.card();
          if (this.state === 'match') { peer.send(this.startMsg(pl)); this.cast({ t: 'joined', p: this.pub(pl) }, pid); }
          return;
        }
        const pl = pid && this.players.get(pid); if (!pl) return;
        this.handle(pl, m);
      };
      peer.onclose = () => {
        const gone = this.players.get(pid); if (gone?.peer !== peer) return; // already back over a new connection
        this.players.delete(pid); this.cast({ t: 'left', pid });
        if (this.state === 'match') { this.seats.set(pid, gone); if (this.cfg.bots) this.addBot(gone.team, true); }
        this.roster(); this.card();
      };
    }
    pub(p) { return { pid: p.pid, name: p.name, team: p.team, weapon: p.weapon, camo: p.camo || 'original', side: p.side, sideCamo: p.sideCamo, up: p.up, skin: p.skin, k: p.k, d: p.d, run: p.run, bot: !!p.bot, app: p.app }; }
    roster() {
      // A public match counts down once there is somebody to play with; in any other room the host says when ('go').
      if (this.state === 'lobby') { if (!this.can()) this.startAt = Infinity; else if (this.isPub && this.startAt === Infinity) this.startAt = performance.now() + PUB_WAIT; }
      this.cast({ t: 'room', code: this.code, e: this.epoch, pub: this.isPub, cfg: this.cfg, state: this.state, host: this.hostPid, startIn: this.startAt === Infinity ? null : Math.max(0, this.startAt - performance.now()) / 1000, players: [...this.players.values()].map((p) => this.pub(p)) });
    }
    cast(m, except, fast) {
      for (const p of this.players.values()) if (p.pid !== except && p.peer.open) p.peer.send(m, fast);
    }
    // Positions. A direct line hears each new one right away. The app's own Wi-Fi bridge and older games get all of them 20
    // times a second, as before.
    snap(now) {
      const all = {}, fresh = {}, second = this.frame % 2 === 0; let any = false;
      for (const p of this.players.values()) if (p.st) { all[p.pid] = p.st; if (p.bot ? second : p.st !== p.sent) { fresh[p.pid] = p.st; any = true; } p.sent = p.st; }
      const quick = any && { t: 'snap', p: packAll(fresh) }, small = { t: 'snap', p: packAll(all) }, full = { t: 'snap', p: all }, relays = [];
      for (const p of this.players.values()) {
        if (!p.peer.open) continue;
        if (p.peer.kind === 'relay') relays.push(p); else if (p.z && p.peer.kind !== 'lan') { if (quick) p.peer.send(quick, true); } else if (second) p.peer.send(p.z ? small : full, true);
      }
      // Everyone on the relay hears the room channel: positions go out once for all of them, or the backend cuts the room off.
      if (relays.length && now - (this.relayAt || 0) >= 95) { this.relayAt = now; this.sig.relay({ to: '*', from: 'host', m: relays.every((p) => p.z) ? small : full }); }
    }
    startMsg(pl) {
      const slot = this.real().filter((p) => p.team === pl.team).indexOf(pl);
      return { t: 'start', id: this.id, away: [...this.seats.values()].filter((p) => p.away).map((p) => p.pid), cfg: this.cfg, side: pl.team, slot: Math.max(0, slot), elapsed: this.state === 'match' ? (performance.now() - this.t0) / 1000 : 0, score: this.score, players: [...this.players.values()].map((p) => this.pub(p)) };
    }
    handle(pl, m) {
      switch (m.t) {
        case 'team': if (this.state === 'lobby') { const want = m.team === 'B' ? 'B' : 'A'; if ([...this.players.values()].filter((p) => p.team === want).length < this.cfg.perTeam) pl.team = want; this.roster(); } break;
        case 'cfg': if (pl.pid === this.hostPid && this.state === 'lobby' && !this.isPub) { this.setUp(m); } break;
        case 'go': if (pl.pid === this.hostPid && this.state === 'lobby' && !this.isPub && this.can()) { this.startAt = performance.now(); this.roster(); } break;
        case 'st': { const s = unpack(m.s); if (s) pl.st = s; break; }
        case 'shot': if (pl.alive) this.cast({ t: 'shot', pid: pl.pid, o: m.o, e: m.e }, pl.pid, true); break;
        case 'hit': this.hit(pl, m); break;
        case 'frag': this.frag(pl, m); break;
        case 'support': this.support(pl, m); break;
        case 'spawn': if (this.part >= 5) break; /* one life: event() has given it */ pl.hp = pl.ar = 100; pl.alive = true; pl.frags = 0; this.cast({ t: 'spawn', pid: pl.pid }, pl.pid); break;
        case 'kit': Object.assign(pl, gunsOf(m)); this.cast({ t: 'kit', pid: pl.pid, ...gunsOf(pl) }, pl.pid); break;
        case 'ping': if (Number.isFinite(m.r)) pl.rtt = Math.min(5000, Math.max(0, m.r)); pl.peer.send({ t: 'pong', c: m.c }); break;
        default: break;
      }
    }
    // Two grenades a life. Everyone flies the throw themselves; its owner reports what the blast hit.
    frag(pl, m) {
      const ok = (a, max) => Array.isArray(a) && a.length === 3 && a.every((n) => Number.isFinite(n) && Math.abs(n) <= max);
      if (this.state !== 'match' || !pl.alive || pl.frags >= 2 || !ok(m.o, 60) || !ok(m.v, 30)) return;
      pl.frags++; pl.fragAt = performance.now();
      this.cast({ t: 'frag', pid: pl.pid, o: m.o, v: m.v }, pl.bot ? null : pl.pid);
    }
    // Air support the player has earned, once each; everyone flies the aircraft themselves and the caller reports what it hit.
    support(pl, m) {
      const p = m.p, ok = Array.isArray(p) && p.length === 3 && p.every((n) => Number.isFinite(n) && Math.abs(n) <= 80);
      if (this.state !== 'match' || !pl.alive || !ok || !Object.hasOwn(SUPPORT, m.k) || !pl.got?.[m.k]) return;
      delete pl.got[m.k]; pl.air = { ...pl.air, [m.k]: performance.now() + SUPPORT_MS[m.k] };
      this.cast({ t: 'support', pid: pl.pid, k: m.k, p }, pl.pid);
    }
    // A claim on a plane: both in the air, or a rocket on one's own. It costs the plane, never the pilot, who comes down and fights on.
    plane(pl, m, now) {
      const v = this.players.get(m.v), own = v === pl, up = (p) => !!(p.st?.f & IN_PLANE);
      if (this.cfg.mode !== 'assault' || !v || !up(v) || (v.plane ?? HULL) <= 0 || (!own && (v.team === pl.team || !up(pl) || Math.hypot(pl.st.x - v.st.x, pl.st.z - v.st.z) > 240))) return;
      pl.hits = pl.hits.filter((t) => now - t < 1000); if (pl.hits.length > 30) return; pl.hits.push(now);
      v.plane = (v.plane ?? HULL) - Math.max(0, Math.min(own ? 60 : 14, Number(m.d) || 0));
      if (v.plane > 0) { v.peer.send({ t: 'plane', hp: v.plane, by: pl.pid }); return; }
      if (!own) this.score[pl.team] += PLANE_POINTS;
      if (v.bot) game()?.air?.(pl.pid, v.pid);
      this.cast({ t: 'air', k: pl.pid, v: v.pid }); this.tell(now);
    }
    // Server-side checks on a hit claim: both alive, opposite teams, plausible damage, plausible rate. A grenade (m.g: where it
    // went off) also counts after its thrower has died, and on the thrower.
    hit(pl, m) {
      const now = performance.now(), g = Array.isArray(m.g) && m.g.length === 2 && m.g.every(Number.isFinite) ? m.g : null;
      if (this.state === 'match' && m.s === 'plane') { this.plane(pl, m, now); return; }
      const rocket = m.s === 'rocket' && !!g && m.v === pl.pid && this.cfg.mode === 'assault'; // the event's own fire: it hits the one who reports it and scores for nobody
      const air = m.s === 'strike' || m.s === 'heli' ? m.s : null; // called in while alive, so it also counts after death
      if (this.state !== 'match' || (air ? !g || !(now < pl.air?.[air]) : rocket ? !pl.alive : g ? now - pl.fragAt > 9000 : !pl.alive)) return;
      const v = this.players.get(m.v), own = !!g && !air && v === pl; if (!v || !v.alive || (!own && !(game()?.fair?.(pl.team, v.team) ?? v.team !== pl.team)) || v.st?.f & IN_PLANE) return;
      pl.hits = pl.hits.filter((t) => now - t < 1000); if (pl.hits.length > 30) return; pl.hits.push(now);
      const d = Math.max(0, Math.min(rocket ? 70 : air === 'heli' ? 40 : g ? 180 : 260, /* a whole shotgun shell */ Number(m.d) || 0)); if (!d) return;
      if (pl.st && v.st && Math.hypot(pl.st.x - v.st.x, pl.st.z - v.st.z) > 140) return;
      if (g && air !== 'heli' && v.st && Math.hypot(g[0] - v.st.x, g[1] - v.st.z) > 12) return;
      // Players wear two plates of 50: they take the hit first, wherever it lands. Nothing comes back before the next life.
      const soak = Math.min(v.ar, d); v.ar -= soak; v.hp = Math.max(0, v.hp - (d - soak));
      v.peer.send({ t: 'hurt', hp: v.hp, ar: v.ar, by: pl.pid, o: g || (pl.st ? [pl.st.x, pl.st.z] : null), g: rocket ? 'rocket' : air || !!g });
      if (v.hp > 0) return;
      v.alive = false; v.d++; v.run = 0;
      if (!own) {
        pl.k++; if (this.part > 2) { /* the strike has decided it */ } else if (this.cfg.mode === 'gungame') this.score[pl.team] = Math.max(this.score[pl.team], pl.k); else if (this.cfg.mode !== 'hardpoint') this.score[pl.team]++; pl.run = (pl.run || 0) + 1;
        if (!pl.bot) for (const k in SUPPORT) if (pl.run % SUPPORT[k] === 0) pl.got = { ...pl.got, [k]: true };
        const perks = !pl.bot && !!game()?.perks?.(this.cfg.mode);
        if (perks && pl.run >= RESUPPLY_AT) pl.frags = Math.max(0, pl.frags - 1);
      }
      if (v.bot) setTimeout(() => { if (this.state !== 'match' || this.part >= 5 || this.players.get(v.pid) !== v) return; v.hp = v.ar = 100; v.alive = true; v.st = null; v.frags = 0; this.cast({ t: 'spawn', pid: v.pid }); game()?.botSpawn?.(v.pid); }, BOT_RESPAWN);
      this.cast({ t: 'kill', k: pl.pid, v: v.pid, h: !!m.h, g: rocket ? 'rocket' : air || !!g });
      this.tell(now);
      if (this.score[pl.team] >= this.cfg.score) this.finish();
    }
    tell(now) { this.cast({ t: 'score', a: Math.floor(this.score.A), b: Math.floor(this.score.B), c: (now - this.t0) / 1000, z: this.cfg.mode === 'hardpoint' ? game()?.points?.()?.z : undefined, e: (this.cfg.mode === 'assault' && game()?.event?.()) || undefined }); }
    // The event of B-Day is stepped by the host's own game. Here: what its parts mean for the score and the lives.
    event(now) {
      const e = game()?.event?.(); if (!e) return false;
      const key = [e.p, e.own, e.take, e.got].join(); if (key === this.eventKey) return false;
      const was = this.part ?? e.p; this.eventKey = key; this.part = e.p;
      if (was < 3 && e.p >= 3) { const w = e.win ? 'B' : 'A', l = e.win ? 'A' : 'B'; this.score[w] = Math.max(this.score[w] + 20, this.score[l] + 1); }
      if (was < 5 && e.p === 5) for (const p of this.players.values()) { p.alive = e.who.includes(p.pid); p.hp = p.ar = 100; p.frags = 0; if (p.alive) { p.st = null; this.cast({ t: 'spawn', pid: p.pid }); } }
      this.tell(now); return e.p === 6;
    }
    start() {
      this.cfg.map = game()?.map?.() || this.cfg.map; // the host may have changed it since the room opened
      if (this.state !== 'lobby' || !this.players.size) return;
      this.level(); this.fill();
      this.state = 'match'; this.solo = 0; this.id = rid(); this.seats.clear(); this.score = { A: 0, B: 0 }; this.part = this.eventKey = undefined; this.t0 = performance.now();
      for (const p of this.players.values()) { p.hp = 100; p.ar = 100; p.alive = !!p.bot; p.k = p.d = p.run = 0; p.got = p.air = p.plane = null; p.peer.send(this.startMsg(p)); }
      this.roster(); this.card();
    }
    finish() {
      if (this.state !== 'match') return;
      this.state = 'ended';
      this.cast({ t: 'end', a: Math.floor(this.score.A), b: Math.floor(this.score.B), players: [...this.players.values()].map((p) => this.pub(p)) });
      setTimeout(() => { this.state = 'lobby'; this.seats.clear(); this.clearBots(); this.startAt = Infinity; this.roster(); this.card(); }, 11000); // the last kill, the winners and the result (3.68)
    }
    tick() {
      const now = performance.now(), nap = now - (this.beat || now); this.beat = now;
      // This page stood still for a while (a phone that slept): nobody is late, but someone may have taken the room over.
      if (nap > 2000) { for (const p of this.players.values()) p.peer.heard = now; this.sig?.send({ k: 'who', e: this.epoch, host: this.hostPid }); }
      for (const p of this.real()) if (p.peer.kind !== 'loop' && now - (p.peer.heard ?? now) > PLAYER_QUIET) { const gone = p.peer.onclose; p.peer.close(); gone?.(); }
      // The room waits while the host's own game starts again with another map or quality.
      if (this.state === 'lobby') {
        if (window.hofRestarting) return;
        const map = game()?.map?.(); if (map && map !== this.cfg.map) { this.cfg.map = map; fit(this.cfg); this.roster(); this.card(); } // changed in the menus
        if (now >= this.startAt || (this.isPub && this.full())) this.start(); return;
      }
      if (this.state !== 'match') return;
      // Nobody left to fight: whoever went gets time to come back, then the match is over and the room waits for players again.
      if (this.cfg.bots || (this.side('A').length && this.side('B').length)) this.solo = 0; else if (now - (this.solo ||= now) > ALONE_LIMIT) { this.finish(); return; }
      const clock = (now - this.t0) / 1000, dt = Math.min(1, Math.max(0, now - (this.lastTick || now)) / 1000); this.lastTick = now; this.frame = (this.frame || 0) + 1;
      if (this.frame % 2 === 0) for (const p of this.players.values()) if (p.bot) p.st = game()?.botState?.(p.pid) || p.st;
      if (this.cfg.mode === 'assault' && this.event(now) || clock >= this.cfg.seconds) { this.finish(); return; }
      if (this.cfg.mode === 'hardpoint') { const t = game()?.points?.(); if (t) { for (const s of ['A', 'B']) this.score[s] = Math.min(this.cfg.score, this.score[s] + t[s] * dt); if (Math.max(this.score.A, this.score.B) >= this.cfg.score) { this.finish(); return; } } }
      this.snap(now);
      if (now - (this.told || 0) >= 1000) { this.told = now; this.tell(now); }
    }
    // The host leaves, or its page goes to the background where nothing runs: the others carry on without it.
    close() {
      if (this.closed) return; this.closed = true;
      clearInterval(this.timer); this.cast({ t: 'closed' }, this.hostPid);
      for (const p of this.players.values()) { p.peer.onclose = null; if (p.peer.kind !== 'loop') setTimeout(() => p.peer.close(), 150); }
      this.players.clear(); this.pending.forEach((p) => p.close()); this.relays.forEach((p) => p.close());
      if (this.sig) { const sig = this.sig; (this.via === 'wifi' ? nearby : directory).withdraw(); sig.close(); }
      if (this.lanSubs) { setTimeout(() => { if (Host.onLan === this) { lan()?.stopHost(); near.on = false; } }, 200); this.lanSubs.forEach((s) => s.remove?.()); }
    }
  }

  // ------------------------------------------------------------------ client: every player, the host included
  class Client {
    // `from`: what this player knew about the match when the last connection broke (carry()).
    constructor(peer, ui, from) { this.peer = peer; this.ui = ui; this.pid = me.pid; this.room = null; this.match = null; this.from = from || null; this.timer = null; this.rtt = NaN; this.crew = new Map(); this.tally = null; }
    // Says hello and waits for the host's welcome: an open line alone does not mean that anybody is hosting at the other end.
    begin() {
      const g = game(), lo = g?.loadout?.() || {}, now = performance.now();
      this.heard = this.beat = now;
      this.peer.onmessage = (m) => { this.heard = performance.now(); this.on(m); };
      this.peer.onclose = () => this.broken();
      const joined = new Promise((res, rej) => { this.joined = res; this.failed = rej; setTimeout(() => rej(new Error('timeout')), 6000); });
      this.peer.send({ t: 'hello', v: PROTO, z: 1, w: window.hofWinter?.() ? 1 : 0, md: 4, pid: this.pid, name: me.name || lo.name || 'PLAYER', app: !!lan(), live: this.from?.match ? g?.live?.() || 0 : 0, ar: g?.armor?.() || 0, ...gunsOf(lo) });
      this.timer = setInterval(() => this.pump(), this.peer.kind === 'ws' ? RATE : FAST);
      this.pinger = setInterval(() => { this.peer.send({ t: 'ping', c: performance.now(), r: this.rtt }); if (session.host && session.via === 'online') this.hostPing(); }, 2000);
      return joined;
    }
    // Online nobody is shown as the host: the phone that runs the match shows the real ping of its lines to the other
    // players (they measure it), and while it is alone with bots, its ping to the game's site.
    async hostPing() {
      const lines = session.host.real().filter((p) => p.pid !== this.pid && Number.isFinite(p.rtt));
      if (lines.length) { this.rtt = lines.reduce((a, p) => a + p.rtt, 0) / lines.length; this.ui.ping(this.rtt); return; }
      if (performance.now() - (this.siteAt ?? -9e9) < 6000) return;
      this.siteAt = performance.now();
      const knock = () => fetch((window.Capacitor ? 'https://playhof.vercel.app' : '') + '/index.html', { method: 'HEAD', mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(5000) });
      try {
        if (!this.site) { this.site = []; await knock(); } // opening the connection is not part of the ping
        const t = performance.now(); await knock();
        this.site = [...this.site.slice(-2), performance.now() - t];
        this.rtt = Math.min(...this.site); this.ui.ping(this.rtt); // a busy frame only makes it longer
      } catch (_) { /* no answer: the last value stays */ }
    }
    broken(gone) {
      if (!this.room) { this.failed(new Error('timeout')); return; } // never got in
      if (session.client === this && !mend) recover(this.ui, gone);
    }
    // The host sends all the time: silence means that the line or the host is gone, long before the browser notices.
    listen() {
      if (this.peer.kind === 'loop' || !this.room) return;
      const now = performance.now(), quiet = this.match ? HOST_QUIET : LOBBY_QUIET;
      if (now - this.beat > 2000) this.heard = Math.max(this.heard, now - quiet + 1500); // this page stood still itself
      this.beat = now;
      if (now - this.heard > quiet) this.broken();
    }
    // Everything the next host needs to go on with this match.
    carry() {
      const t = this.tally, m = this.match;
      return { id: this.id, match: !!m, cfg: this.room?.cfg, gone: this.room?.host, crew: [...this.crew.values()], score: t ? { A: t.a, B: t.b } : { A: 0, B: 0 }, elapsed: t ? t.c + (performance.now() - t.at) / 1000 : 0 };
    }
    send(m, fast) { this.peer.send(m, fast); }
    pump() {
      this.listen();
      const g = game(), map = this.room?.cfg.map;
      // The host picked another map: it is loaded while the room waits, not when the match starts.
      if (!session.host && session.client === this && !this.match && this.room?.state === 'lobby' && g?.ready && !g.playing && !window.hofRestarting && map !== g.map() && map !== this.asked) { this.asked = map; window.hofRestart?.({ map }); }
      if (!this.match || !g?.playing) return;
      const s = g.localState(); if (s) this.peer.send({ t: 'st', s: this.z ? pack(s) : s }, true);
    }
    async on(m) {
      const g = game();
      switch (m.t) {
        case 'welcome': this.z = !!m.z; this.room = { cfg: m.cfg, host: m.host, players: [] }; this.joined(); break;
        case 'refused': this.failed(new Error(m.why === 'full' ? 'full' : 'version')); break;
        case 'room': m.deadline = m.startIn == null ? null : performance.now() + m.startIn * 1000; this.room = m; if (!this.match) for (const p of m.players) this.crew.set(p.pid, p); if (session.client === this) session.code = m.code; this.ui.roster(m, this.pid); break;
        case 'start': await this.start(m); break;
        case 'joined': this.crew.set(m.p.pid, m.p); g?.addPlayer?.(m.p); break;
        case 'left': if (this.crew.get(m.pid)?.bot) this.crew.delete(m.pid); g?.removePlayer?.(m.pid); break;
        case 'snap': if (this.match) for (const pid in m.p) if (pid !== this.pid) { const s = unpack(m.p[pid]); if (s) g?.state(pid, s); } break;
        case 'shot': g?.shot(m.pid, m.o, m.e, m.q); break;
        case 'hurt': g?.hurt(m.hp, m.by, m.o, m.g, m.ar); break;
        case 'frag': g?.frag?.(m.pid, m.o, m.v); break;
        case 'support': g?.support?.(m.pid, m.k, m.p); break;
        case 'plane': g?.plane?.(this.pid, m.hp, m.by); break;
        case 'air': if (!(session.host && this.crew.get(m.v)?.bot)) g?.air?.(m.k, m.v); break;
        case 'kill': { const k = this.crew.get(m.k), v = this.crew.get(m.v); if (k && k !== v) { k.k++; k.run = (k.run || 0) + 1; } if (v) { v.d++; v.run = 0; } g?.kill(m.k, m.v, m.h, m.g); break; }
        case 'spawn': g?.respawned(m.pid); break;
        case 'kit': g?.kit?.(m.pid, m); break;
        case 'score': this.tally = { ...m, at: performance.now() }; g?.score(m.a, m.b, m.c, m.z, m.e); break;
        case 'end': this.match = this.tally = null; g?.end(m.a, m.b); this.ui.ended(m); break;
        case 'pong': if (session.host && session.via === 'online') break; this.rtt = performance.now() - m.c; this.ui.ping(this.rtt); break;
        case 'closed': this.broken(true); break;
        default: break;
      }
    }
    async start(m) {
      this.id = m.id; this.crew = new Map(m.players.map((p) => [p.pid, p])); this.tally = { a: m.score.A, b: m.score.B, c: m.elapsed, at: performance.now() };
      // Still loading: the first open, a new quality or map, or this same match when the line broke behind the loading cover.
      for (let i = 0; i < 120 && (window.hofRestarting || !game()?.ready); i++) await sleep(500);
      const back = this.from?.match && this.from.id === m.id;
      if (back) await deploying;
      if (session.client !== this) return;
      const g = game();
      if (g.map() !== m.cfg.map) { this.ui.switchMap(m.cfg.map); return; }
      this.match = m; this.ui.hide();
      const self = this;
      const match = { pid: this.pid, side: m.side, slot: m.slot, mode: m.cfg.mode, seconds: m.cfg.seconds, score: m.cfg.score, elapsed: m.elapsed, players: m.players, away: m.away, seed: [...String(m.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7),
        hit: (v, d, h, g, s) => self.send({ t: 'hit', v, d, h, g, s }),
        support: (k, p) => self.send({ t: 'support', k, p }),
        frag: (o, v) => self.send({ t: 'frag', o, v }),
        shot: (o, e) => self.send({ t: 'shot', o: [o.x, o.y, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)) }, true),
        spawned: () => self.send({ t: 'spawn' }),
        kit: (lo) => self.send({ t: 'kit', ...gunsOf(lo) }),
        hostBots: !!session.host,
        botHit: (b, v, d, g, s) => session.host?.botHit(b, v, d, g, s),
        botFrag: (b, o, v) => session.host?.botFrag(b, o, v),
        botShot: (b, o, e) => session.host?.botShot(b, o, e),
        left: () => { if (self.match) self.ui.leftMatch(); },
      };
      if (!(back && g.resume(match))) await (deploying = g.deploy(match).catch((e) => { console.warn('net', e); }));
      if (session.client === this && this.tally) g.score(this.tally.a, this.tally.b, this.tally.c + (performance.now() - this.tally.at) / 1000, null, this.tally.e);
    }
    team(t) { this.send({ t: 'team', team: t }); }
    close() { clearInterval(this.timer); clearInterval(this.pinger); this.match = null; this.peer.onclose = null; try { this.peer.close(); } catch (_) { /* gone */ } }
  }

  // ------------------------------------------------------------------ session: what the UI drives
  const me = { pid: (() => { try { const k = 'hof.net.pid'; let v = sessionStorage.getItem(k); if (!v) { v = rid(); sessionStorage.setItem(k, v); } return v; } catch (_) { return rid(); } })(),
    // The account's name. One typed in the old room window only stands in for a player who never picked a name.
    get name() { const n = game()?.name?.() || ''; if (n && !/^DAGGER-9$/i.test(n)) return n; try { return localStorage.getItem('hof.net.name') || n; } catch (_) { return n; } } };
  const session = { host: null, client: null, via: null, code: null, addr: null, pub: false };
  let mm = null, mend = null; // looking for a match; putting a broken one together again
  let deploying = null; // the game is going into a network match

  // How this player set up their last room.
  const ROOM_KEY = 'hof.net.room', lastRoom = () => { try { return JSON.parse(localStorage.getItem(ROOM_KEY)) || {}; } catch (_) { return {}; } };
  async function hostRoom(via, ui, perTeam, pub, take) {
    if (!take) await leave();
    const code = take?.code || roomCode(), last = pub ? {} : lastRoom(), name = me.name || game()?.loadout?.().name || 'HOF', job = mend;
    const host = new Host({ code, via, perTeam: pub ? 5 : perTeam || last.perTeam, bots: last.bots, pub, roomName: pub ? 'PUBLIC MATCH' : name + (via === 'wifi' ? '' : "'S ROOM"), epoch: take?.epoch, resume: take?.resume });
    host.hostPid = me.pid; host.openedAt = performance.now();
    host.onReplaced = () => { if (session.host === host && !mend) recover(ui, true); };
    try { await host.open(); } catch (e) { host.close(); throw e; }
    if (mend !== job) { host.close(); throw new Error('stopped'); }
    const [hp, cp] = loopPeers();
    host.attach(hp);
    const client = new Client(cp, ui, take?.resume);
    Object.assign(session, { host, client, via, code, addr: null, pub: !!pub });
    stayAwake(true); await client.begin();
    return { code, lan: host.lanInfo };
  }

  // ------------------------------------------------------------------ joining: a line to whoever hosts the room now
  async function dialOnline(code, ms, signal) {
    const [sig] = await Promise.all([signalChannel(code), askTurn()]), from = me.pid, n = rid(4);
    let pc = null;
    try {
      return await new Promise((res, rej) => {
        let answered = false;
        pc = new RTCPeerConnection(ice());
        const queue = iceQueue(pc), chans = {}, stop = () => { clearTimeout(quiet); clearInterval(again); clearTimeout(relayT); };
        let relayT = null;
        const fail = (why) => { stop(); rej(new Error(why)); };
        const knock = () => sig.send({ to: 'host', from, n, k: 'knock' });
        // No direct link after a few seconds (mobile data, strict NAT): ask the host to relay over the room channel.
        const relay = () => {
          const r = relayPeer(sig, from, 'host', () => sig.close());
          sig.onRelay((m) => { if (m.to === from || m.to === '*') r.feed(m.m); });
          sig.send({ to: 'host', from, n, k: 'relay' });
          sig.relayed = () => { stop(); try { pc.close(); } catch (_) { /* gone */ } res(r); };
          relayT = setTimeout(() => { r.close(); fail('timeout'); }, 5000);
        };
        const quiet = setTimeout(() => fail('timeout'), ms), again = setInterval(knock, 1200); // a knock can get lost, or come before the host
        signal?.addEventListener('abort', () => fail('stopped'));
        const answer = () => { if (answered) return false; answered = true; clearTimeout(quiet); clearInterval(again); return true; };
        pc.ondatachannel = (e) => {
          chans[e.channel.label] = e.channel;
          if (chans.r && chans.u) { const p = rtcPeer(pc, chans.r, chans.u); p.ready.then(() => { if (!sig.relayed) { stop(); sig.close(); res(p); } }); }
        };
        pc.onicecandidate = (e) => { if (e.candidate) sig.send({ to: 'host', from, n, k: 'ice', d: e.candidate.toJSON() }); };
        sig.on(async (m) => {
          if (m.k === 'hosting') { if (!answered) knock(); return; }
          if (m.to !== from || (m.n && m.n !== n)) return;
          if (m.k === 'full') fail('full');
          else if (m.k === 'relayed') sig.relayed?.();
          else if (m.k === 'ice') queue.push(m.d);
          else if (m.k === 'offer' && answer()) {
            if (session.relay === code) { relay(); return; } // the direct way failed before in this room
            relayT = setTimeout(() => { session.relay = code; relay(); }, RTC_WAIT);
            try { await queue.remote(m.d); await pc.setLocalDescription(await pc.createAnswer()); sig.send({ to: 'host', from, n, k: 'answer', d: pc.localDescription.toJSON() }); } catch (_) { /* the relay takes over */ }
          }
        });
        knock();
      });
    } catch (e) { sig.close(); try { pc?.close(); } catch (_) { /* gone */ } throw e; }
  }
  // On a Wi-Fi without internet the phone would look for the room over mobile data (newer app only).
  const wifiOnly = async (ip) => { try { await lan()?.useWifi?.(ip ? { ip } : {}); } catch (_) { /* an app from before this */ } };
  // Over the Wi-Fi itself. The address can change when another phone takes the room over, so the network is asked too.
  async function dialLan(code, addr, ms, signal) {
    for (const until = performance.now() + ms; ;) {
      const at = near.rooms.get(code)?.addr || addr;
      if (at) {
        await wifiOnly(at.split(':')[0]);
        const p = wsPeer('ws://' + at + '/ws');
        try { await Promise.race([p.ready, sleep(2500).then(() => { throw new Error('timeout'); })]).finally(() => wifiOnly()); if (signal?.aborted) throw new Error('stopped'); return p; } catch (_) { p.close(); }
      }
      if (signal?.aborted || performance.now() > until) throw new Error('timeout');
      await sleep(400);
    }
  }
  async function dial({ code, addr }, via, ms, signal) {
    if (via === 'online') return dialOnline(code, ms, signal);
    const won = new AbortController(), ways = []; signal?.addEventListener('abort', () => won.abort());
    const way = (p) => ways.push(p.then((peer) => { if (won.signal.aborted) { peer.close(); throw new Error('stopped'); } won.abort(); return peer; }));
    if (addr || lan()) way(dialLan(code, addr, ms, won.signal));
    if (code) way(sleep(ways.length ? 600 : 0).then(() => { if (won.signal.aborted) throw new Error('stopped'); return dialOnline(code, ms, won.signal); }));
    try { return await Promise.any(ways); } catch (e) { throw e.errors?.find((x) => x.message === 'full') || (e.errors?.every((x) => x.message === 'no-line') ? e.errors[0] : new Error('timeout')); }
  }
  // Into a room and past its host's welcome.
  async function enter(room, via, ui, { ms = 4500, from, signal, pub } = {}) {
    const peer = await dial(room, via, ms, signal);
    if (signal?.aborted) { peer.close(); throw new Error('stopped'); }
    const client = new Client(peer, ui, from);
    Object.assign(session, { client, via, code: room.code, addr: room.addr || null, pub: !!pub });
    try { await client.begin(); } catch (e) { client.close(); if (session.client === client) session.client = null; throw e; }
    stayAwake(true); if (!pub) directory.close();
    return client;
  }
  async function join(room, via, ui, opts) {
    const job = mm; await leave();
    await enter(room, via, ui, opts);
    if (mm !== job) { await leave(); throw new Error('stopped'); }
  }
  const joinOnline = (code, ui, opts) => join({ code: String(code || '').trim().toUpperCase() }, 'online', ui, { ms: 6000, ...opts });
  const joinLan = (addr, ui) => join({ addr }, 'wifi', ui);

  async function leave() {
    if (mend) { mend.stop.abort(); mend = null; ui.mending(false); }
    const { client, host } = session, was = !!client?.match || !!client?.from?.match;
    Object.assign(session, { host: null, client: null, via: null, code: null, addr: null, pub: false });
    client?.close(); host?.close(); stayAwake(false);
    if (game()?.playing || was) game()?.leave();
  }

  // ------------------------------------------------------------------ staying in the match when a link or the host is lost
  // Everyone holds the same player list, so everyone knows who is next: that player opens the room again under its code with
  // the match as it stood; the others keep knocking until it answers. The old host gets a moment first, unless it said goodbye.
  function heirs(room, via) {
    const list = (room?.players || []).filter((p) => !p.bot && p.pid !== room.host);
    return (via === 'wifi' ? [...list.filter((p) => p.app), ...list.filter((p) => !p.app)] : list).map((p) => p.pid);
  }
  async function recover(ui, gone) {
    const c = session.client; if (!c || mend) return;
    const job = mend = { stop: new AbortController() }, live = () => mend === job, t0 = performance.now(), spent = () => performance.now() - t0;
    const { host, via, code, addr, pub } = session, room = c.room, keep = c.carry();
    c.close(); session.host = null; host?.close();
    ui.mending(true); if (via === 'wifi') near.look(true);
    const line = heirs(room, via), at = line.indexOf(me.pid);
    let takeAt = (gone ? 0 : HOST_GRACE) + (at < 0 ? line.length : at) * HEIR_STEP, full = false;
    log('recover', { gone: !!gone, at, takeAt });
    while (live() && !full && spent() < MEND_LIMIT) {
      const mine = spent() >= takeAt;
      try {
        if (mine) await hostRoom(via, ui, room.cfg.perTeam, pub, { code, epoch: (room.e || 0) + 1, resume: keep });
        else { const c = await enter({ code, addr }, via, ui, { ms: Math.max(300, takeAt - spent()), from: keep, signal: job.stop.signal, pub }); if (!live()) c.close(); }
        if (live()) { mend = null; ui.mending(false); }
        return;
      } catch (e) { log('recover', e.message); full = e.message === 'full';
        // Own line down: that says nothing about the host. It gets its moment again once the line is back.
        if (mine) takeAt = spent() + HEIR_STEP; else if (e.message === 'no-line') takeAt = Math.max(takeAt, spent() + HOST_GRACE);
        await sleep(200);
      }
    }
    if (!live()) return;
    mend = null; ui.mending(false); c.from = keep; Object.assign(session, { client: c, via, code, pub }); ui.lost(gone);
  }

  let awake = null;
  async function stayAwake(on) {
    if (on ? awake : !awake) return;
    if (!on) { const l = awake; awake = null; l.release?.().catch(() => {}); return; }
    awake = {}; try { const l = await navigator.wakeLock.request('screen'); if (awake) awake = l; else l.release(); } catch (_) { /* not offered here */ }
  }

  // ------------------------------------------------------------------ who else is on this Wi-Fi
  const near = {
    rooms: new Map(), people: new Map(), listeners: new Set(), on: false, sub: null,
    list(skip) {
      const out = new Map(nearby.rooms.map((r) => [r.code, r]));
      for (const [k, r] of this.rooms) if (Date.now() - r.seen > 7000) this.rooms.delete(k); else if (!((out.get(k)?.e || 0) > (r.e || 0))) out.set(k, r);
      return [...out.values()].filter((r) => r.code !== skip && r.count >= 1 && r.count < r.max && r.state !== 'ended').sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
    },
    count() { for (const [k, t] of this.people) if (Date.now() - t > 5000) this.people.delete(k); return this.people.size; },
    // The app listens to the network and says that it is here; without it, the shared public address does the same online.
    async look(on, online = on) {
      if (online) nearby.open().catch(() => {}); else if (nearby.ch && !nearby.hosting) nearby.close();
      const L = lan(); if (!L || on === this.on) return;
      this.on = on;
      if (!on) { L.stopDiscovery?.(); if (!session.host) L.stopBeacon?.(); return; }
      this.sub ??= await L.addListener('room', (e) => {
        try {
          const r = JSON.parse(e.info); if (!known(r)) return;
          if (r.id) { if (r.id !== me.pid) this.people.set(r.id, Date.now()); return; }
          if (r.code && r.code !== session.host?.code) this.rooms.set(r.code, { ...r, addr: e.ip + ':' + (r.port || LAN_PORT), seen: Date.now() });
        } catch (_) { return; }
        this.listeners.forEach((f) => f());
      });
      try { await L.startDiscovery(); if (!session.host) await L.startBeacon?.({ info: JSON.stringify({ v: PROTO, id: me.pid }) }); } catch (_) { this.on = false; }
    },
  };

  // ------------------------------------------------------------------ matchmaking: public matches nobody has to create
  // Joins the public match with the most players that still has room (in the lobby or already playing); if there is
  // none, this player starts one. Two players searching at the same moment end up together: a public lobby with only
  // its host moves into another public match when one exists (the lower code stays).
  const openPublic = (skip) => directory.rooms.filter((r) => r.pub && r.nb && r.mode === (session.host?.cfg.mode || modeNow()) && r.code !== skip && r.count >= 1 && r.count < r.max && r.state !== 'ended').sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  async function quickMatch(ui, note, skip, wifi) {
    const job = mm = { stop: false }, live = () => mm === job;
    await leave(); if (!live()) return;
    ui.searching(note, wifi);
    const fail = (e) => { if (!live()) return; mm = null; ui.idle(wifi, wifi ? 'CONNECT TO A WI-FI NETWORK FIRST' : 'ONLINE SERVICE UNAVAILABLE'); };
    const rooms = () => (wifi ? near.list(skip) : openPublic(skip));
    if (wifi) { near.look(true); for (let i = 0; i < (lan() ? 30 : 80) && !rooms().length && (lan() || !nearby.synced); i++) await sleep(100); }
    else {
      try { await directory.open(); } catch (e) { fail(e); return; }
      for (let i = 0; i < 30 && !directory.synced; i++) await sleep(100);
    }
    for (let round = 0; round < 2 && live(); round++) {
      for (const r of [...(wifi && servedByLanHost() ? [{ addr: location.host }] : []), ...rooms()]) {
        if (!live()) return;
        try {
          await join(r, wifi ? 'wifi' : 'online', ui, { pub: !wifi, ms: 3500 });
          mm = null; ui.renderRoom(); return;
        } catch (_) { /* full or gone: try the next */ }
      }
      if (round === 0) await sleep(500 + Math.random() * 1500);
    }
    if (!live()) return;
    try { await hostRoom(wifi ? 'wifi' : 'online', ui, 0, !wifi); } catch (e) { fail(e); return; }
    if (!live()) { await leave(); return; }
    mm = null;
    ui.renderRoom();
  }
  function cancelSearch() { mm = null; }
  function mergeLonely() {
    const h = session.host, wifi = h?.via === 'wifi';
    if (mm || mend || !(h?.isPub || wifi) || h.state !== 'lobby' || h.real().length !== 1 || performance.now() - (h.openedAt || 0) < 3000) return;
    // Still alone after a while: the other one may not see this room at all, so it is no use waiting for them to come over.
    const stuck = wifi && performance.now() - (h.openedAt || 0) > 9000;
    const other = (wifi ? near.list(session.code) : openPublic(session.code)).find((r) => r.count > 1 || r.state === 'match' || r.code < session.code || stuck);
    if (other) quickMatch(ui, null, session.code, wifi);
  }

  // ------------------------------------------------------------------ UI
  const css = `
  #hofNet{position:fixed;inset:0;z-index:80;overflow:auto;background:var(--hs-room);font:400 14px/1.45 var(--nx-copy,sans-serif);color:#f5f3ee}
  #hofNet[hidden]{display:none}
  #hofNet .hn-box{max-width:1000px;margin:0 auto;padding:max(4px,env(safe-area-inset-top)) max(clamp(20px,5.6vw,56px),calc(env(safe-area-inset-left) + 8px)) max(18px,env(safe-area-inset-bottom))}
  #hofNet .hn-top{display:flex;align-items:center;gap:14px;height:52px}
  #hofNet h2,#hofNet h3,#hofNet b,#hofNet button,#hofNet .hn-code,#hofNet .hn-count,#hofNet .hn-label{font-family:var(--nx-ui,sans-serif);font-weight:600;letter-spacing:0}
  #hofNet h2{margin:0;font-size:22px}
  #hofNet button{border:0;border-radius:4px;cursor:pointer;color:inherit}
  #hofNet .hn-x{order:-1;width:44px;height:44px;margin-inline-start:-11px;padding:0;display:grid;place-items:center;background:none}
  #hofNet .hn-x svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  body.nx-ar #hofNet .hn-x svg{transform:scaleX(-1)}
  #hofNet .hn-label{margin:18px 0 6px;font-size:19px}
  #hofNet .hn-tabs{display:flex;gap:26px;margin:0 0 8px}
  #hofNet[data-mode=public] .hn-tabs,#hofNet .hn-tabs:has(+.hn-body>.hn-teams){display:none}
  #hofNet :is(.hn-tab,.hn-seg button){position:relative;height:44px;padding:0;border-radius:0;background:none;color:var(--nx-mute);font-size:17px;font-weight:500;white-space:nowrap}body.nx-ar #hofNet :is(.hn-tab,.hn-seg button){font-size:14.5px}
  #hofNet :is(.hn-tab[aria-selected=true],.hn-seg button[aria-pressed=true]){color:#f5f3ee;font-weight:600}#hofNet :is(.hn-tab[aria-selected=true],.hn-seg button[aria-pressed=true])::after{content:"";position:absolute;inset:auto 0 5px;height:2px;background:var(--hs-gold)}
  #hofNet button{transition:transform .22s var(--hs-ease),filter .22s var(--hs-ease)}#hofNet button:active:not(:disabled){transform:scale(.975);filter:brightness(.9)}
  #hofNet .hn-btn{height:44px;padding:0 18px;background:none;box-shadow:inset 0 0 0 1px var(--hs-line-2);font-size:18px;white-space:nowrap}
  #hofNet .hn-btn.gold{background:var(--hs-gold);box-shadow:none;color:var(--hs-ink)}
  #hofNet .hn-btn:disabled{opacity:.4;cursor:default}
  #hofNet .hn-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
  #hofNet input{width:170px;height:44px;box-sizing:border-box;padding:0 14px;border:0;border-radius:4px;background:var(--hs-s);color:#fff;font:500 17px var(--nx-ui,sans-serif);text-transform:uppercase}
  #hofNet .hn-note{color:var(--nx-mute);margin:6px 0}
  #hofNet .hn-err{color:#ff9a90;min-height:20px}
  #hofNet .hn-list{display:grid}
  #hofNet .hn-room{display:flex;align-items:center;gap:14px;min-height:54px;padding:4px 0;border-radius:0;background:none;text-align:start}#hofNet .hn-list>*{border-bottom:1px solid var(--hs-line)}
  #hofNet .hn-room b{font-size:18px}#hofNet .hn-room small{font:400 14px var(--nx-copy,sans-serif);color:var(--nx-mute)}
  #hofNet .hn-room em{margin-inline-start:auto;font-style:normal;font-size:18px;color:var(--hs-gold)}
  #hofNet .hn-code{font-size:36px;line-height:1.1;color:var(--hs-gold)}
  #hofNet .hn-pubt{font-size:26px}
  #hofNet .hn-teams{display:grid;grid-template-columns:1fr 1fr;gap:44px;margin:8px 0}#hofNet .hn-team>:last-child{border-bottom:0}
  #hofNet .hn-team h3{margin:0 0 4px;font-size:18px;color:#7fbcff}
  #hofNet .hn-team.b h3{color:#ff8478}
  #hofNet .hn-p,#hofNet .hn-empty{display:flex;justify-content:space-between;align-items:center;min-height:32px;border-bottom:1px solid rgba(255,255,255,.07);font:600 16px var(--nx-ui,sans-serif)}
  #hofNet .hn-p.me{color:var(--hs-gold)}#hofNet .hn-p small{font-size:14px;letter-spacing:0;color:var(--nx-mute)}
  #hofNet .hn-empty{color:#7c7b78}
  @media (max-height:430px){#hofNet .hn-p,#hofNet .hn-empty{min-height:27px}#hofNet .hn-teams,#hofNet .hn-teams~.hn-row{margin:4px 0}}
  #hofNet .hn-setup{display:grid;margin:4px 0 14px}
  #hofNet .hn-set{display:flex;align-items:center;gap:12px}
  #hofNet .hn-set>span{flex:none;width:92px;color:var(--nx-mute);font:600 16px var(--nx-ui,sans-serif)}
  #hofNet .hn-seg{display:flex;flex:1;gap:26px;overflow-x:auto;scrollbar-width:none}
  #hofNet .hn-seg button:disabled{opacity:.35;cursor:default}
  #hofNet .hn-count{display:inline-flex;gap:8px;align-items:baseline;font-size:18px;color:var(--hs-gold)}#hofNet .hn-count b{font-size:24px;min-width:48px}
  #hofNet .hn-ping{color:var(--nx-mute)}
  #hofNet .hn-quick{display:flex;align-items:center;gap:18px;margin-top:8px}
  #hofNet .hn-quick .hn-note{margin:0}
  #hofNet .hn-find{height:54px;padding:0 34px;font-size:22px}
  #hofNet .hn-live{color:var(--hs-gold)}
  #hofNet .hn-search{display:flex;align-items:center;gap:16px;min-height:60vh}
  #hofNet .hn-search b{font-size:26px}
  #hofNet .hn-spin{width:34px;height:34px;box-sizing:border-box;border:3px solid rgba(230,188,92,.2);border-top-color:var(--hs-gold);border-radius:50%;animation:hnspin .8s linear infinite;flex:none}
  @keyframes hnspin{to{transform:rotate(360deg)}}
  #hofNear,#hofMend{display:flex;align-items:center;gap:12px;border:0;border-radius:4px;background:rgba(9,10,12,.82);color:#f5f3ee;font:600 17px var(--nx-ui,sans-serif);white-space:nowrap}
  #hofNear[hidden],#hofMend[hidden]{display:none}
  #hs #hofNear{width:100%;min-width:0;height:44px;gap:9px;overflow:hidden;padding:0 14px;font:600 17px var(--nx-ui,sans-serif);cursor:pointer;pointer-events:auto;box-shadow:inset 0 0 0 1px rgba(230,188,92,.55)}
  #hs #hofNear b{overflow:hidden;text-overflow:ellipsis;font-weight:600}
  #hofNear i{width:9px;height:9px;border-radius:50%;background:var(--hs-gold)}
  #hofNear em{margin-inline-start:auto;font-style:normal;color:var(--hs-gold)}
  #hofMend{position:fixed;z-index:70;left:50%;top:29%;transform:translateX(-50%);padding:12px 18px;pointer-events:none}
  #hofMend .hn-spin{width:20px;height:20px;box-sizing:border-box;border:2px solid rgba(230,188,92,.2);border-top-color:var(--hs-gold);border-radius:50%;animation:hnspin .8s linear infinite}
  @media (prefers-reduced-motion:reduce){#hofMend .hn-spin{animation-duration:3s}}
  body.nx-ar #hofNet{direction:rtl;font-size:13px}
  body.nx-ar #hofNet [data-code],body.nx-ar #hofNet [data-addr]{direction:ltr}
  `;
  let root = null, view = 'online';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ui = {
    // Two faces: public matchmaking, or playing with friends (room codes and Wi-Fi). No tab keeps the last one.
    open(tab, friends) {
      build(); root.hidden = false;
      const t = servedByLanHost() ? 'wifi' : tab || view;
      if (tab || t === 'wifi') root.dataset.mode = friends || t === 'wifi' ? 'friends' : 'public';
      this.tab(root.dataset.mode === 'public' ? 'online' : t);
    },
    hide() { if (root) root.hidden = true; },
    tab(t, tapped) {
      view = t; build();
      root.querySelectorAll('.hn-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
      if (session.client) return this.renderRoom();
      if (mm) return this.searching(null, t === 'wifi');
      if (t === 'wifi' && tapped) return void quickMatch(this, null, null, true);
      const body = $('.hn-body', root);
      if (t === 'online') {
        body.innerHTML = root.dataset.mode === 'friends' ? `
          <div class="hn-note">Create a room and send its code to your friends, or type the code they sent you.</div>
          <div class="hn-row"><button class="hn-btn gold" data-act="host-online">Create a room</button></div>
          <div class="hn-row"><input data-code maxlength="5" placeholder="CODE"><button class="hn-btn" data-act="join-online">Join with code</button></div>
          <div class="hn-err" data-err></div>
          <div class="hn-list" data-near></div><ul data-fr-online></ul>` : `
          <div class="hn-quick"><button class="hn-btn gold hn-find" data-act="find">Find match</button><div><div class="hn-note">Real players only, no bots.</div><div class="hn-live" data-live></div></div></div>
          <div class="hn-err" data-err></div>
          <div class="hn-label">Live matches</div><div class="hn-list" data-rooms><div class="hn-note">Searching…</div></div>`;
        this.near(); window.hofFriends?.draw(); if (root.dataset.mode === 'friends') return;
        directory.listeners.clear(); directory.listeners.add((r) => this.rooms(r));
        directory.open().then(() => this.rooms(directory.rooms)).catch(() => this.error('ONLINE SERVICE UNAVAILABLE'));
      } else {
        body.innerHTML = `
          <div class="hn-quick"><button class="hn-btn gold hn-find" data-act="find-wifi">Play on this Wi-Fi</button><div class="hn-note">${lan() ? 'Everyone on the same Wi-Fi meets here by itself. No internet needed.' : 'Everyone on the same Wi-Fi meets here by itself. Without internet, one player needs the Android app.'}</div></div>
          <div class="hn-err" data-err></div>
          <div class="hn-row"><input data-addr maxlength="21" placeholder="192.168.1.5:8787" style="width:230px"><button class="hn-btn" data-act="join-lan">Join address</button></div>`;
      }
    },
    // Back to the start of the search, with the reason.
    idle(wifi, text) { this.last = null; this.tab(wifi ? 'wifi' : 'online'); this.error(text); },
    searching(note, wifi) {
      build(); view = wifi ? 'wifi' : 'online'; if (wifi) root.dataset.mode = 'friends';
      root.querySelectorAll('.hn-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === view)));
      const body = $('.hn-body', root); if (!body) return;
      body.innerHTML = `<div class="hn-search"><i class="hn-spin"></i><div><b>${wifi ? 'Wi-Fi match' : 'Finding a match'}</b><div class="hn-note" data-err>${esc(note || (wifi ? 'Looking for players on this Wi-Fi…' : 'Looking for a live match…'))}</div></div><span style="flex:1"></span><button class="hn-btn" data-act="cancel">Cancel</button></div>`;
    },
    rooms(list) {
      const el = root && $('[data-rooms]', root); if (!el || session.client) return;
      if (view === 'online') {
        const pub = list.filter((r) => r.pub && r.nb && r.count >= 1), players = pub.reduce((n, r) => n + r.count, 0);
        const lv = $('[data-live]', root); if (lv) lv.textContent = pub.length ? `${players} ${players === 1 ? 'PLAYER' : 'PLAYERS'} ONLINE · ${pub.length} LIVE ${pub.length === 1 ? 'MATCH' : 'MATCHES'}` : '';
        el.innerHTML = pub.length ? pub.map((r) => `<button class="hn-room" data-join="${esc(r.code)}" data-pub="1"><b>Public match</b><small><span>${window.hofMapName?.(r.map) || 'Harbor'}</span> · <span>${window.hofModeName?.(r.mode) || 'Team Deathmatch'}</span> · ${r.state === 'match' ? 'In progress' : 'Starting'}</small><em>${r.count} / ${r.max}</em></button>`).join('') : '<div class="hn-note">No live matches right now. Find a match and one starts for you.</div>';
        return;
      }
    },
    // Someone else on this Wi-Fi: a line above the Play button, and in the friends screen.
    near() {
      const free = !session.client && !mm && !game()?.playing && !document.body.classList.contains('playing'), rooms = free ? near.list() : [], people = free ? near.count() : 0;
      const el = root && !root.hidden && $('[data-near]', root), r = rooms[0], text = r ? `<b class="nx-ar-skip">${esc(r.name)}</b><em class="nx-ar-skip" dir="ltr">${r.count} / ${r.max}</em>` : '';
      if (el) { const h = r ? `<button class="hn-room" data-act="find-wifi"><b>Wi-Fi match</b>${text}</button>` : ''; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
      let pill = document.getElementById('hofNear');
      const show = (r || people > 0) && (!root || root.hidden) && !document.documentElement.classList.contains('hof-gate-open');
      if (!show) { if (pill) pill.hidden = true; return; }
      if (!pill) { build(); pill = document.createElement('button'); pill.id = 'hofNear'; pill.type = 'button'; pill.onclick = () => { this.open('wifi', true); quickMatch(this, null, null, true); }; document.querySelector('#hs .hs-start')?.prepend(pill); }
      const h = `<i></i><span>Wi-Fi match</span>${text || `<em>${people === 1 ? '1 player nearby' : people + ' players nearby'}</em>`}`;
      if (pill.dataset.h !== h) { pill.dataset.h = h; pill.innerHTML = h; } pill.hidden = false;
    },
    // The line broke and is being put together again. The match stays on the screen.
    mending(on) {
      let el = document.getElementById('hofMend'); if (!on) { if (el) el.hidden = true; return; }
      if (!el) { build(); el = document.createElement('div'); el.id = 'hofMend'; el.setAttribute('role', 'status'); el.innerHTML = '<i class="hn-spin"></i><span dir="auto">Reconnecting…</span>'; document.body.append(el); }
      el.hidden = false;
    },
    roster(m) { this.last = m; if (root && !root.hidden) this.renderRoom(); },
    renderRoom() {
      const body = $('.hn-body', root), m = this.last, isHost = !!session.host;
      if (!m) { body.innerHTML = '<div class="hn-note">Connecting…</div>'; return; }
      const col = (team, cls, label) => { const ps = m.players.filter((p) => p.team === team); return `<div class="hn-team ${cls}"><h3>${label} · ${ps.length}/${m.cfg.perTeam}</h3>${ps.map((p) => `<div class="hn-p ${p.pid === me.pid ? 'me' : ''}"><span>${esc(p.name)}${p.pid === m.host && session.via === 'wifi' ? ' ★' : ''}</span><small class="nx-ar-skip">${esc(window.hofGunName?.(p.weapon) || '')}</small></div>`).join('')}${Array.from({ length: Math.max(0, m.cfg.perTeam - ps.length) }, () => `<div class="hn-empty">${m.cfg.bots ? 'Bot' : 'Empty'}</div>`).join('')}</div>`; };
      const addr = session.host?.lanInfo?.url, pub = session.pub || m.pub, wifi = session.via === 'wifi', c = m.cfg, count = m.players.filter((p) => !p.bot).length, can = c.bots || count > 1, lobby = m.state === 'lobby';
      const pick = (label, key, now, list) => `<div class="hn-set"><span>${label}</span><div class="hn-seg" role="group" aria-label="${label}">${list.map(([v, name, off]) => `<button data-act="set" data-k="${key}" data-v="${v}" aria-pressed="${v === now}"${off ? ' disabled' : ''}>${name}</button>`).join('')}</div></div>`;
      const setup = isHost && !pub && lobby ? `<div class="hn-setup">${pick('Map', 'map', c.map, (window.hofMaps || []).map((x) => [x.id, x.name]))}${pick('Game mode', 'mode', c.mode, Object.keys(MODES).filter((k) => (k === 'assault') === (c.map === 'bday')).map((k) => [k, window.hofModeName?.(k) || k]))}${pick('Players', 'perTeam', c.perTeam, [1, 2, 3, 4, 5].map((n) => [n, n * 2, count > n * 2]))}${wifi ? pick('Bots', 'bots', !!c.bots, [[false, 'No bots'], [true, 'With bots']]) : ''}</div>` : '';
      const wait = !lobby ? '<span>Match in progress</span>' : m.deadline ? '<span>Match starts in</span> <b data-count></b>' : !can ? `<span>${pub ? 'Waiting for another player…' : wifi ? 'Waiting for players on this Wi-Fi…' : 'Waiting for your friends…'}</span>` : isHost ? '' : '<span>The room owner starts the match</span>';
      body.innerHTML = `
        <div class="hn-row">${pub ? '<span class="hn-code hn-pubt">Public match</span>' : `<span class="hn-note">${session.via === 'wifi' ? 'Wi-Fi match' : 'Room code'}</span>${session.via === 'wifi' ? '' : `<span class="hn-code">${esc(session.code || m.code)}</span>`}`}${setup ? '' : `<span class="hn-note"><span>${window.hofMapName?.(c.map) || ''}</span> · <span>${window.hofModeName?.(c.mode) || ''}</span></span>`}<b class="hn-note" dir="ltr">${count} / ${c.perTeam * 2}</b><span class="hn-ping" data-ping></span>${session.via === 'online' ? '<div data-fr-room></div>' : ''}
          <span style="flex:1"></span><span class="hn-count">${wait}</span><button class="hn-btn" data-act="leave">Leave</button>${setup ? `<button class="hn-btn gold" data-act="go"${can && !m.deadline ? '' : ' disabled'}>Start match</button>` : ''}</div>
        <div class="hn-err" data-err></div>${setup}
        ${addr ? `<div class="hn-note">Players without the app: open <b style="color:var(--hs-gold)">${esc(addr)}</b> on the same Wi-Fi.</div>` : ''}
        ${session.via === 'wifi' && m.code && (!isHost || session.host.sig) ? `<div class="hn-note"><span>Someone does not see the match? With internet, they join with this room code:</span> <b class="nx-ar-skip" style="color:var(--hs-gold)">${esc(m.code)}</b></div>` : ''}
        <div class="hn-teams">${col('A', 'a', 'Team A')}${col('B', 'b', 'Team B')}</div>
        <div class="hn-row">
          <button class="hn-btn" data-act="team-a">Join team A</button><button class="hn-btn" data-act="team-b">Join team B</button>
        </div>
        <div class="hn-note">${pub ? 'Real players only, no bots. The next match starts automatically.' : c.bots ? 'Bots fill the empty places.' : 'No bots. Only the players in this room fight each other.'}</div>`; this.count(); window.hofFriends?.draw();
    },
    count() {
      const el = root && !root.hidden && $('[data-count]', root), m = this.last; if (!el || !m?.deadline) return;
      const s = Math.max(0, Math.ceil((m.deadline - performance.now()) / 1000)); el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    },
    ping(ms) { const el = root && !(session.host && session.via === 'wifi') && $('[data-ping]', root); if (el) el.textContent = Math.round(ms) + ' MS'; },
    error(text) { const el = root && $('[data-err]', root); if (el) el.textContent = text; },
    ended() { const over = session.client; setTimeout(() => { if (over && session.client === over && !over.match) { game()?.leave(); this.open(); } }, 12000); }, // not once the next match runs
    leftMatch() { leave().then(() => this.open()); },
    lost(byHost) {
      // In a public match nobody should be left on an error: find the next match straight away.
      const pub = session.pub;
      leave().then(() => {
        this.open();
        if (pub) quickMatch(this, byHost ? 'A player left · finding a new match…' : 'Connection lost · finding a new match…');
        else this.error(byHost ? 'THE ROOM WAS CLOSED' : 'CONNECTION TO THE ROOM WAS LOST'); this.last = null;
      });
    },
    // The match is on the other map: the game starts again with it, then this player walks back into the same match.
    async switchMap(map) {
      const { via, code, addr, pub } = session;
      await leave(); await window.hofRestart({ map, splash: true });
      rejoin(via, { code, addr }, pub);
    },
  };

  async function act(name, el) {
    const err = (e) => ui.error(e?.message === 'full' ? 'ROOM IS FULL' : e?.message === 'version' ? 'GAME VERSION DIFFERS FROM THE ROOM' : e?.message === 'timeout' ? 'COULD NOT REACH THE ROOM' : e?.message === 'offline' ? 'ONLINE SERVICE UNAVAILABLE' : 'CONNECTION FAILED');
    try {
      if (name === 'find') { await quickMatch(ui); return; }
      if (name === 'find-wifi') { await quickMatch(ui, null, null, true); return; }
      if (name === 'cancel') { cancelSearch(); await leave(); ui.last = null; ui.tab(view); return; }
      if (name === 'host-online') { cancelSearch(); ui.renderRoom(); await hostRoom('online', ui); ui.renderRoom(); }
      else if (name === 'join-online') { const code = $('[data-code]', root).value; if (code.trim().length < 5) return ui.error('ENTER THE 5-LETTER CODE'); ui.error('CONNECTING…'); await joinOnline(code, ui); ui.renderRoom(); }
      else if (name === 'join-lan') { const a = $('[data-addr]', root).value.trim(); if (!a) return; ui.error('CONNECTING…'); await joinLan(a.includes(':') ? a : a + ':' + LAN_PORT, ui); ui.renderRoom(); }
      else if (name === 'team-a' || name === 'team-b') session.client?.team(name === 'team-a' ? 'A' : 'B');
      else if (name === 'set') {
        const { k, v } = el.dataset, x = k === 'perTeam' ? Number(v) : k === 'bots' ? v === 'true' : v; session.client?.send({ t: 'cfg', [k]: x });
        if (k === 'perTeam' || k === 'bots') try { localStorage.setItem(ROOM_KEY, JSON.stringify({ ...lastRoom(), [k]: x })); } catch (_) { /* private mode */ }
      } else if (name === 'go') session.client?.send({ t: 'go' });
      else if (name === 'leave') { cancelSearch(); await leave(); ui.last = null; ui.tab(view); }
    } catch (e) { console.warn('net', e); await leave(); ui.last = null; ui.tab(view); err(e); }
  }

  function build() {
    if (root) return;
    const sheet = document.createElement('style'); sheet.textContent = css; document.head.appendChild(sheet);
    root = document.createElement('div'); root.id = 'hofNet'; root.hidden = true; root.dataset.mode = 'public';
    root.innerHTML = `<div class="hn-box" role="dialog" aria-label="Multiplayer"><div class="hn-top"><h2>Multiplayer</h2><button class="hn-x" data-act="close" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button></div>
      <div class="hn-tabs"><button class="hn-tab" data-tab="online">Room code</button><button class="hn-tab" data-tab="wifi">Wi-Fi</button></div><div class="hn-body"></div></div>`;
    document.body.appendChild(root);
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { if (!session.client) { cancelSearch(); ui.tab(t.dataset.tab, true); } return; }
      const j = e.target.closest('[data-join]');
      if (j) {
        if (j.dataset.pub) { cancelSearch(); ui.searching('Joining…'); joinOnline(j.dataset.join, ui, { pub: true }).then(() => ui.renderRoom()).catch(() => quickMatch(ui)); return; }
        return;
      }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'close') { if (mm) { cancelSearch(); leave(); ui.last = null; } ui.hide(); return; }
      act(a.dataset.act, a);
    });
  }

  function rejoin(via, room, pub) {
    ui.open(via === 'online' ? 'online' : 'wifi', !pub); ui.error('CONNECTING…');
    join(room, via, ui, { pub, ms: 6000 }).then(() => ui.renderRoom()).catch(() => (pub ? quickMatch(ui) : ui.error('COULD NOT REACH THE ROOM')));
  }

  function boot() {
    setInterval(() => ui.count(), 250);
    setInterval(mergeLonely, 2500);
    // Looking around costs battery, and a place at the service: only in the menus, and online only while the friends screen is open.
    setInterval(() => {
      const menus = !document.body.classList.contains('playing') && !document.hidden && !!game()?.ready;
      near.look(menus || !!mend, (!!root && !root.hidden && root.dataset.mode === 'friends' && !session.client) || (!!mend && session.via === 'wifi') || session.host?.via === 'wifi'); ui.near();
    }, 1000);
    // A page in the background stands still. The host hands the match over before that, and comes back as a player.
    let away = false;
    document.addEventListener('visibilitychange', () => {
      const h = session.host;
      if (document.hidden) { if (h && !mend && h.real().length > 1) { away = true; h.close(); } }
      else { if (away) { away = false; if (session.host?.closed) recover(ui, true); } if (session.client) { stayAwake(false); stayAwake(true); } }
    });
    window.addEventListener('pagehide', () => session.host?.close());
    const q = new URLSearchParams(location.search);
    const auto = q.get('join'), lanAuto = q.get('lanjoin') || (servedByLanHost() ? location.host : null), pub = auto && q.get('pub') === '1';
    if (auto || lanAuto) {
      // Used once: left in the address, it would take the player online again on every later start.
      const u = new URL(location.href); for (const k of ['join', 'lanjoin', 'pub']) u.searchParams.delete(k);
      const wait = setInterval(() => {
        if (!game()?.ready) return; clearInterval(wait);
        history.replaceState(null, '', u);
        rejoin(auto ? 'online' : 'wifi', auto ? { code: auto } : { addr: lanAuto }, pub);
      }, 500);
    }
  }

  window.hofNet = { Host, Client, open: (t, friends) => ui.open(t, friends), find: (wifi) => quickMatch(ui, null, null, wifi), host: (via, n, pub) => hostRoom(via, ui, n, pub), join: (c) => joinOnline(c, ui), joinLan: (a) => joinLan(a, ui), leave, session, me, directory, near, PROTO,
    // For hof-friends-1.0.js: the realtime line, a room of one's own, and into a friend's room.
    line: supa, room: () => { ui.open('online', true); return act('host-online'); }, enter: (c, pub) => { cancelSearch(); ui.last = null; rejoin('online', { code: c }, pub); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})();
