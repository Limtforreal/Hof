/* HOF NET 1.0: real multiplayer, online and on local Wi-Fi.
 *
 * One player hosts and is the authority for the match: health, eliminations, score and clock live on the host. Every
 * player moves and aims on their own device and sends their state 20 times a second; shots are checked on the shooter's
 * screen and sent to the host as hit claims, which the host validates before applying damage. Up to 5 v 5.
 *
 *  Online   PLAY ONLINE finds a public match on its own: it joins the live match with the most players, or starts one
 *           that fills with bots and begins after a short countdown; the next match follows by itself. Private rooms
 *           are joined by code. Players connect to the host over WebRTC; when a direct connection cannot be made
 *           (mobile data, strict NAT) the match traffic is relayed through the site's realtime backend (Supabase).
 *  Wi-Fi    The Android app can host on the local network with no internet: it serves the game and a WebSocket from
 *           the phone (HofLan native plugin) and announces the room on the Wi-Fi. Other phones with the app find it in
 *           the list; any browser on the same Wi-Fi can also open the address the host shows.
 */
(() => {
  'use strict';
  const PROTO = 2, RATE = 50, LAN_PORT = 8787, LOBBY_WAIT = 60000, PUB_WAIT = 20000, RTC_WAIT = 8000, RELAY_IDLE = 20000, BOT_RESPAWN = 3000, REGEN_DELAY = 4000, REGEN_RATE = 25,
    WIND_AT = 7, RESUPPLY_AT = 15;
  // Air support: kills in one life that earn it (the game's support357.js has the same steps) and how long its hits count.
  const SUPPORT = { radar: 5, strike: 10, heli: 20 }, SUPPORT_MS = { radar: 0, strike: 9000, heli: 34000 }; // kill streak perks the host has a say in: STREAKS356 in the game, same steps
  const BOT_NAMES = ['RAVEN', 'VIPER', 'GHOST', 'ATLAS', 'NOMAD', 'SABER', 'FALCON', 'DRIFT', 'COBRA', 'TALON'];
  const BOT_GUNS = ['ak47', 'scarl', 'mp5'];
  const ICE = (window.HOF_NET_CONFIG && window.HOF_NET_CONFIG.iceServers) || [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  const $ = (s, r = document) => r.querySelector(s);
  const rid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  const lan = () => window.Capacitor?.Plugins?.HofLan || null;
  const servedByLanHost = () => location.port === String(LAN_PORT) && location.protocol === 'http:';
  const game = () => window.hofGame;
  // The two guns a player carries and how far their A5 ASTRAL is upgraded (1 to 3), cleaned up: it comes from another device.
  const gunsOf = (m) => { const camo = (c) => String(c || 'original').replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'original'; return { weapon: String(m.weapon || 'ak47').slice(0, 24), camo: camo(m.camo), side: String(m.side || 'usp').slice(0, 24), sideCamo: camo(m.sideCamo), up: Math.min(3, Math.max(1, Math.floor(m.up) || 1)) }; };
  const log = (...a) => { if (window.HOF_NET_DEBUG) console.log('[net]', ...a); };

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
    p.send = (m, fast) => { const ch = fast && unrel.readyState === 'open' ? unrel : rel; if (ch.readyState === 'open') ch.send(JSON.stringify(m)); };
    p.close = () => { p.open = false; try { pc.close(); } catch (_) { /* gone */ } };
    p.ready = new Promise((res) => { const go = () => { if (rel.readyState === 'open') { p.open = true; res(); } }; rel.onopen = go; go(); });
    return p;
  }
  function wsPeer(url) {
    const ws = new WebSocket(url), p = { kind: 'ws', open: false, onmessage: null, onclose: null };
    ws.onmessage = (e) => { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } };
    ws.onclose = () => { const was = p.open; p.open = false; if (was) p.onclose?.(); else p.fail?.(); };
    p.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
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
    p.send = (m) => { lan()?.send({ id, data: JSON.stringify(m) }); };
    p.close = () => { p.open = false; lan()?.kick?.({ id }); };
    p.ready = Promise.resolve();
    return p;
  }

  // ------------------------------------------------------------------ online signalling (Supabase Realtime)
  let sb = null;
  function supa() {
    if (sb) return sb;
    const cfg = window.HOF_CLOUD_CONFIG;
    if (!window.supabase || !cfg?.url || !cfg?.anonKey) return null;
    sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'hof.net.auth' } });
    return sb;
  }
  const subscribed = (ch) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), 12000);
    ch.subscribe((s) => { if (s === 'SUBSCRIBED') { clearTimeout(t); res(ch); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); rej(new Error(s)); } });
  });

  // Public room list: each host is present on one shared channel with its room card.
  const directory = {
    ch: null, rooms: [], listeners: new Set(), hosting: null,
    async open() {
      if (this.ch) return this.ch;
      const s = supa(); if (!s) throw new Error('offline');
      const ch = s.channel('hof-rooms-v1', { config: { presence: { key: rid() } } });
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState(), out = [];
        for (const k in st) for (const m of st[k]) if (m.code && m.v === PROTO) out.push(m);
        this.rooms = out.sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)); this.synced = true;
        this.listeners.forEach((f) => f(this.rooms));
      });
      this.ch = ch;
      await subscribed(ch);
      if (this.hosting) await ch.track(this.hosting);
      return ch;
    },
    async announce(card) { this.hosting = card; try { await (await this.open()).track(card); } catch (_) { /* listing is best effort */ } },
    async withdraw() { this.hosting = null; try { await this.ch?.untrack(); } catch (_) { /* ignore */ } },
  };

  async function signalChannel(code) {
    const s = supa(); if (!s) throw new Error('offline');
    const ch = s.channel('hof-room-' + code, { config: { broadcast: { self: false, ack: false } } });
    const handlers = new Set(), relays = new Set();
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => handlers.forEach((f) => f(payload)));
    ch.on('broadcast', { event: 'rl' }, ({ payload }) => relays.forEach((f) => f(payload)));
    await subscribed(ch);
    return {
      send: (m) => ch.send({ type: 'broadcast', event: 'sig', payload: m }), on: (f) => handlers.add(f),
      relay: (m) => ch.send({ type: 'broadcast', event: 'rl', payload: m }), onRelay: (f) => relays.add(f),
      close: () => { try { s.removeChannel(ch); } catch (_) { /* ignore */ } },
    };
  }

  // ------------------------------------------------------------------ host: the authority for one room
  class Host {
    constructor(opts) {
      this.code = opts.code; this.via = opts.via; this.name = opts.roomName; this.isPub = !!opts.pub; this.wait = this.isPub ? PUB_WAIT : LOBBY_WAIT; this.relays = new Map();
      this.cfg = { mode: 'tdm', map: game()?.map() || 'endgame', perTeam: opts.perTeam || 5, seconds: 600, score: 75 };
      this.players = new Map(); this.state = 'lobby'; this.score = { A: 0, B: 0 }; this.t0 = 0; this.timer = null;
      this.sig = null; this.pending = new Map(); this.bots = 0; this.startAt = performance.now() + this.wait;
    }
    real() { return [...this.players.values()].filter((p) => !p.bot); }
    async open() {
      if (this.via === 'online') {
        this.sig = await signalChannel(this.code);
        this.sig.on((m) => this.onSignal(m));
        this.sig.onRelay((m) => { if (m.to === 'host') this.relays.get(m.from)?.feed(m.m); });
        this.card();
      } else if (this.via === 'lan') {
        const L = lan(); if (!L) throw new Error('lan-unavailable');
        this.lanSubs = [
          await L.addListener('peer', (e) => this.onLanPeer(e)),
          await L.addListener('message', (e) => { const p = this.lanPeers?.get(e.id); if (p) { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } } }),
        ];
        this.lanPeers = new Map();
        this.lanInfo = await L.startHost({ port: LAN_PORT, name: this.name });
        this.card();
      }
      this.timer = setInterval(() => this.tick(), RATE);
    }
    card() {
      const info = { v: PROTO, pub: this.isPub, code: this.code, name: this.name, map: this.cfg.map, mode: this.cfg.mode, count: this.real().length, max: this.cfg.perTeam * 2, state: this.state };
      if (this.via === 'online') directory.announce(info);
      else if (this.via === 'lan') lan()?.setInfo({ info: JSON.stringify({ ...info, port: LAN_PORT }) });
    }
    // WebRTC: the joining player knocks on the room channel, the host offers, ICE is trickled both ways.
    async onSignal(m) {
      if (m.to && m.to !== 'host') return;
      if (m.k === 'knock') {
        if (this.full()) { this.sig.send({ to: m.from, k: 'full' }); return; }
        const pc = new RTCPeerConnection({ iceServers: ICE });
        const rel = pc.createDataChannel('r', { ordered: true }), unrel = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
        pc.onicecandidate = (e) => { if (e.candidate) this.sig.send({ to: m.from, k: 'ice', d: e.candidate.toJSON() }); };
        const peer = rtcPeer(pc, rel, unrel); peer.ice = iceQueue(pc); this.pending.set(m.from, peer);
        await pc.setLocalDescription(await pc.createOffer());
        this.sig.send({ to: m.from, k: 'offer', d: pc.localDescription.toJSON() });
        peer.ready.then(() => { this.pending.delete(m.from); this.attach(peer); });
        setTimeout(() => { if (this.pending.get(m.from) === peer) { this.pending.delete(m.from); peer.close(); } }, 20000);
      } else if (m.k === 'answer') { const p = this.pending.get(m.from); if (p) try { await p.ice.remote(m.d); } catch (_) { /* stale answer */ } }
      else if (m.k === 'ice') { this.pending.get(m.from)?.ice.push(m.d); }
      else if (m.k === 'relay' && m.from) {
        // The player could not connect directly: carry their traffic over the room channel instead.
        const p = this.pending.get(m.from); if (p) { this.pending.delete(m.from); p.close(); }
        this.relays.get(m.from)?.close();
        const from = String(m.from).slice(0, 16);
        const r = relayPeer(this.sig, 'host', from, () => { if (this.relays.get(from) === r) this.relays.delete(from); });
        this.relays.set(from, r); this.attach(r);
      }
    }
    onLanPeer(e) {
      if (e.state === 'open') { const p = lanHostPeer(e.id); this.lanPeers.set(e.id, p); this.attach(p); }
      else { const p = this.lanPeers.get(e.id); if (p) { this.lanPeers.delete(e.id); p.open = false; p.onclose?.(); } }
    }
    full() { return this.real().length >= this.cfg.perTeam * 2; }
    // Bots fill the empty places when the match starts, give their place to anyone who joins, and fill in for anyone who leaves.
    addBot(team, announce) {
      // Each bot gets its own loadout (weapon + camo) from the game's kit list, so everyone sees the same skins.
      const n = this.bots++, pid = 'bot' + n + rid(4), name = 'BOT ' + BOT_NAMES[n % BOT_NAMES.length];
      const kit = game()?.botKit?.(n) || { weapon: BOT_GUNS[n % BOT_GUNS.length], camo: 'original' };
      const pl = { pid, name, weapon: kit.weapon, camo: kit.camo, team, bot: true, hp: 100, alive: true, k: 0, d: 0, st: null, hits: [], frags: 0, fragAt: -9e9 };
      pl.peer = { kind: 'bot', open: false, send: (m) => { if (m.t === 'hurt') game()?.botHurt?.(pid, m.hp); else if (m.t === 'heal') game()?.botHeal?.(pid, m.hp); }, close() {} };
      this.players.set(pid, pl);
      if (announce) this.cast({ t: 'joined', p: this.pub(pl) });
      return pl;
    }
    dropBot(team) {
      const b = [...this.players.values()].find((p) => p.bot && p.team === team); if (!b) return false;
      this.players.delete(b.pid); this.cast({ t: 'left', pid: b.pid }); return true;
    }
    fill() { for (const t of ['A', 'B']) { let n = [...this.players.values()].filter((p) => p.team === t).length; while (n++ < this.cfg.perTeam) this.addBot(t, this.state === 'match'); } }
    clearBots() { for (const p of [...this.players.values()]) if (p.bot) this.players.delete(p.pid); }
    botHit(bpid, v, d, g) { const b = this.players.get(bpid); if (b?.bot) this.hit(b, { v, d, h: false, g }); }
    botFrag(bpid, o, v) { const b = this.players.get(bpid); if (b?.bot) this.frag(b, { o, v }); }
    botShot(bpid, o, e) { const b = this.players.get(bpid); if (b?.bot && b.alive && e) this.cast({ t: 'shot', pid: bpid, o: [o.x, o.y + 1.4, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)) }, null, true); }
    attach(peer) {
      let pid = null;
      peer.onmessage = (m) => {
        if (m.t === 'hello') {
          if (m.v !== PROTO) { peer.send({ t: 'refused', why: 'version' }); return; }
          if (this.full()) { peer.send({ t: 'refused', why: 'full' }); return; }
          pid = String(m.pid).slice(0, 16);
          const real = this.real(), a = real.filter((p) => p.team === 'A').length, b = real.length - a;
          const pl = { pid, name: String(m.name || 'PLAYER').slice(0, 16), ...gunsOf(m), team: a <= b ? 'A' : 'B', peer, hp: 100, alive: false, k: 0, d: 0, st: null, hits: [], frags: 0, fragAt: -9e9 };
          if ((pl.team === 'A' ? a : b) >= this.cfg.perTeam) pl.team = pl.team === 'A' ? 'B' : 'A';
          if (this.state === 'match') { const size = (t) => [...this.players.values()].filter((p) => p.team === t).length; if (size(pl.team) >= this.cfg.perTeam && !this.dropBot(pl.team)) { pl.team = pl.team === 'A' ? 'B' : 'A'; this.dropBot(pl.team); } }
          this.players.set(pid, pl);
          peer.send({ t: 'welcome', pid, cfg: this.cfg, host: this.hostPid });
          this.roster(); this.card();
          if (this.state === 'match') { peer.send(this.startMsg(pl)); this.cast({ t: 'joined', p: this.pub(pl) }, pid); }
          return;
        }
        const pl = pid && this.players.get(pid); if (!pl) return;
        this.handle(pl, m);
      };
      peer.onclose = () => { if (!pid) return; const gone = this.players.get(pid); this.players.delete(pid); this.cast({ t: 'left', pid }); if (gone && this.state === 'match') this.addBot(gone.team, true); this.roster(); this.card(); };
    }
    pub(p) { return { pid: p.pid, name: p.name, team: p.team, weapon: p.weapon, camo: p.camo || 'original', side: p.side, sideCamo: p.sideCamo, up: p.up, k: p.k, d: p.d, bot: !!p.bot }; }
    roster() { this.cast({ t: 'room', code: this.code, pub: this.isPub, cfg: this.cfg, state: this.state, host: this.hostPid, startIn: Math.max(0, this.startAt - performance.now()) / 1000, players: [...this.players.values()].map((p) => this.pub(p)) }); }
    cast(m, except, fast) { for (const p of this.players.values()) if (p.pid !== except && p.peer.open) p.peer.send(m, fast); }
    startMsg(pl) {
      const slot = this.real().filter((p) => p.team === pl.team).indexOf(pl);
      return { t: 'start', cfg: this.cfg, side: pl.team, slot: Math.max(0, slot), elapsed: this.state === 'match' ? (performance.now() - this.t0) / 1000 : 0, score: this.score, players: [...this.players.values()].map((p) => this.pub(p)) };
    }
    handle(pl, m) {
      switch (m.t) {
        case 'team': if (this.state === 'lobby') { const want = m.team === 'B' ? 'B' : 'A'; if ([...this.players.values()].filter((p) => p.team === want).length < this.cfg.perTeam) pl.team = want; this.roster(); } break;
        case 'cfg': if (pl.pid === this.hostPid && this.state === 'lobby' && !this.isPub) { if ([4, 5].includes(m.perTeam) && this.real().length <= m.perTeam * 2 && ['A', 'B'].every((t) => this.real().filter((p) => p.team === t).length <= m.perTeam)) this.cfg.perTeam = m.perTeam; this.roster(); this.card(); } break;
        case 'st': pl.st = m.s; break;
        case 'shot': if (pl.alive) this.cast({ t: 'shot', pid: pl.pid, o: m.o, e: m.e }, pl.pid, true); break;
        case 'hit': this.hit(pl, m); break;
        case 'frag': this.frag(pl, m); break;
        case 'support': this.support(pl, m); break;
        case 'spawn': pl.hp = 100; pl.alive = true; pl.frags = 0; this.cast({ t: 'spawn', pid: pl.pid }, pl.pid); break;
        case 'kit': Object.assign(pl, gunsOf(m)); this.cast({ t: 'kit', pid: pl.pid, ...gunsOf(pl) }, pl.pid); break;
        case 'ping': pl.peer.send({ t: 'pong', c: m.c }); break;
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
    // Server-side checks on a hit claim: both alive, opposite teams, plausible damage, plausible rate. A grenade (m.g: where it
    // went off) also counts after its thrower has died, and on the thrower.
    hit(pl, m) {
      const now = performance.now(), g = Array.isArray(m.g) && m.g.length === 2 && m.g.every(Number.isFinite) ? m.g : null;
      const air = m.s === 'strike' || m.s === 'heli' ? m.s : null; // called in while alive, so it also counts after death
      if (this.state !== 'match' || (air ? !g || !(now < pl.air?.[air]) : g ? now - pl.fragAt > 9000 : !pl.alive)) return;
      const v = this.players.get(m.v), own = !!g && !air && v === pl; if (!v || !v.alive || (v.team === pl.team && !own)) return;
      pl.hits = pl.hits.filter((t) => now - t < 1000); if (pl.hits.length > 30) return; pl.hits.push(now);
      const d = Math.max(0, Math.min(air === 'heli' ? 40 : 180, Number(m.d) || 0)); if (!d) return;
      if (pl.st && v.st && Math.hypot(pl.st.x - v.st.x, pl.st.z - v.st.z) > 140) return;
      if (g && air !== 'heli' && v.st && Math.hypot(g[0] - v.st.x, g[1] - v.st.z) > 12) return;
      v.hp = Math.max(0, v.hp - d); v.hurtAt = now;
      v.peer.send({ t: 'hurt', hp: v.hp, by: pl.pid, o: g || (pl.st ? [pl.st.x, pl.st.z] : null), g: air || !!g });
      if (v.hp > 0) return;
      v.alive = false; v.d++; v.run = 0;
      if (!own) {
        pl.k++; this.score[pl.team]++; pl.run = (pl.run || 0) + 1;
        if (!pl.bot) for (const k in SUPPORT) if (pl.run % SUPPORT[k] === 0) pl.got = { ...pl.got, [k]: true };
        const perks = !pl.bot && !!game()?.perks?.(this.cfg.mode);
        if (perks && pl.run >= WIND_AT) pl.hurtAt = -REGEN_DELAY;
        if (perks && pl.run >= RESUPPLY_AT) pl.frags = Math.max(0, pl.frags - 1);
      }
      if (v.bot) setTimeout(() => { if (this.state !== 'match' || this.players.get(v.pid) !== v) return; v.hp = 100; v.alive = true; v.st = null; v.frags = 0; this.cast({ t: 'spawn', pid: v.pid }); game()?.botSpawn?.(v.pid); }, BOT_RESPAWN);
      this.cast({ t: 'kill', k: pl.pid, v: v.pid, h: !!m.h, g: air || !!g });
      this.cast({ t: 'score', a: this.score.A, b: this.score.B, c: (now - this.t0) / 1000 });
      if (this.score[pl.team] >= this.cfg.score) this.finish();
    }
    start() {
      this.cfg.map = game()?.map?.() || this.cfg.map; // the host may have changed it since the room opened
      if (this.state !== 'lobby' || !this.players.size) return;
      this.fill();
      this.state = 'match'; this.score = { A: 0, B: 0 }; this.t0 = performance.now();
      for (const p of this.players.values()) { p.hp = 100; p.alive = !!p.bot; p.k = p.d = p.run = 0; p.got = p.air = null; p.peer.send(this.startMsg(p)); }
      this.roster(); this.card();
    }
    finish() {
      if (this.state !== 'match') return;
      this.state = 'ended';
      this.cast({ t: 'end', a: this.score.A, b: this.score.B, players: [...this.players.values()].map((p) => this.pub(p)) });
      setTimeout(() => { this.state = 'lobby'; this.clearBots(); this.startAt = performance.now() + this.wait; this.roster(); this.card(); }, 4000);
    }
    tick() {
      const now = performance.now();
      // The room waits while the host's own game starts again with another map or quality.
      if (this.state === 'lobby') { if (!window.hofRestarting && (this.full() || now >= this.startAt)) this.start(); return; }
      if (this.state !== 'match') return;
      const clock = (now - this.t0) / 1000, dt = Math.min(1, Math.max(0, now - (this.lastTick || now)) / 1000); this.lastTick = now; this.frame = (this.frame || 0) + 1;
      for (const p of this.players.values()) if (p.bot) p.st = game()?.botState?.(p.pid) || p.st;
      // Health comes back after a few seconds without damage; the host owns it and tells each player.
      for (const p of this.players.values()) {
        if (!p.alive || p.hp >= 100 || now - (p.hurtAt || 0) < REGEN_DELAY) continue;
        p.hp = Math.min(100, p.hp + REGEN_RATE * dt);
        if (this.frame % 2 === 0 || p.hp >= 100) p.peer.send({ t: 'heal', hp: Math.round(p.hp * 10) / 10 });
      }
      if (clock >= this.cfg.seconds) { this.finish(); return; }
      const snap = {};
      for (const p of this.players.values()) if (p.st) snap[p.pid] = p.st;
      this.cast({ t: 'snap', p: snap }, null, true);
      if (this.frame % 20 === 0) this.cast({ t: 'score', a: this.score.A, b: this.score.B, c: clock });
    }
    close() {
      clearInterval(this.timer); this.cast({ t: 'closed' });
      for (const p of this.players.values()) if (p.peer.kind !== 'loop') setTimeout(() => p.peer.close(), 150);
      this.players.clear(); this.pending.forEach((p) => p.close()); this.relays.forEach((p) => p.close());
      if (this.via === 'online') { directory.withdraw(); this.sig?.close(); }
      if (this.via === 'lan') { lan()?.stopHost(); this.lanSubs?.forEach((s) => s.remove?.()); }
    }
  }

  // ------------------------------------------------------------------ client: every player, the host included
  class Client {
    constructor(peer, ui) { this.peer = peer; this.ui = ui; this.pid = me.pid; this.room = null; this.match = null; this.timer = null; this.rtt = 0; }
    begin() {
      const lo = game()?.loadout?.() || {};
      this.peer.onmessage = (m) => this.on(m);
      this.peer.onclose = () => this.ui.lost();
      this.peer.send({ t: 'hello', v: PROTO, pid: this.pid, name: me.name || 'PLAYER', ...gunsOf(lo) });
      this.timer = setInterval(() => this.pump(), RATE);
      this.pinger = setInterval(() => this.peer.send({ t: 'ping', c: performance.now() }), 2000);
      // No answer from the host at all: the room is gone.
      this.helloTimer = setTimeout(() => { if (!this.room && session.client === this) this.ui.lost(); }, 12000);
    }
    send(m, fast) { this.peer.send(m, fast); }
    pump() {
      const g = game(); if (!this.match || !g?.playing) return;
      const s = g.localState(); if (s) this.peer.send({ t: 'st', s }, true);
    }
    async on(m) {
      const g = game();
      switch (m.t) {
        case 'welcome': this.room = { cfg: m.cfg }; break;
        case 'refused': this.ui.error(m.why === 'full' ? 'ROOM IS FULL' : 'GAME VERSION DIFFERS FROM THE HOST'); this.close(); break;
        case 'room': m.deadline = performance.now() + (m.startIn || 0) * 1000; this.room = m; this.ui.roster(m, this.pid); break;
        case 'start': await this.start(m); break;
        case 'joined': g?.addPlayer?.(m.p); break;
        case 'left': g?.removePlayer?.(m.pid); break;
        case 'snap': if (this.match) for (const pid in m.p) if (pid !== this.pid) g?.state(pid, m.p[pid]); break;
        case 'shot': g?.shot(m.pid, m.o, m.e); break;
        case 'hurt': g?.hurt(m.hp, m.by, m.o, m.g); break;
        case 'frag': g?.frag?.(m.pid, m.o, m.v); break;
        case 'support': g?.support?.(m.pid, m.k, m.p); break;
        case 'heal': g?.heal?.(m.hp); break;
        case 'kill': g?.kill(m.k, m.v, m.h, m.g); break;
        case 'spawn': g?.respawned(m.pid); break;
        case 'kit': g?.kit?.(m.pid, m); break;
        case 'score': g?.score(m.a, m.b, m.c); break;
        case 'end': this.match = null; g?.end(m.a, m.b); this.ui.ended(m); break;
        case 'pong': this.rtt = performance.now() - m.c; this.ui.ping(this.rtt); break;
        case 'closed': this.ui.lost(true); break;
        default: break;
      }
    }
    async start(m) {
      // Still loading: the first open, or a new quality or map.
      for (let i = 0; i < 120 && (window.hofRestarting || !game()?.ready); i++) await new Promise((r) => setTimeout(r, 500));
      const g = game();
      if (g.map() !== m.cfg.map) { this.ui.switchMap(m.cfg.map); return; }
      this.match = m; this.ui.hide();
      const self = this;
      await g.deploy({ pid: this.pid, side: m.side, slot: m.slot, mode: m.cfg.mode, seconds: m.cfg.seconds, score: m.cfg.score, elapsed: m.elapsed, players: m.players,
        hit: (v, d, h, g, s) => self.send({ t: 'hit', v, d, h, g, s }),
        support: (k, p) => self.send({ t: 'support', k, p }),
        frag: (o, v) => self.send({ t: 'frag', o, v }),
        shot: (o, e) => self.send({ t: 'shot', o: [o.x, o.y, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)) }, true),
        spawned: () => self.send({ t: 'spawn' }),
        kit: (lo) => self.send({ t: 'kit', ...gunsOf(lo) }),
        hostBots: !!session.host,
        botHit: (b, v, d, g) => session.host?.botHit(b, v, d, g),
        botFrag: (b, o, v) => session.host?.botFrag(b, o, v),
        botShot: (b, o, e) => session.host?.botShot(b, o, e),
        left: () => { if (self.match) self.ui.leftMatch(); },
      });
      g.score(m.score.A, m.score.B, m.elapsed);
    }
    team(t) { this.send({ t: 'team', team: t }); }
    close() { clearInterval(this.timer); clearInterval(this.pinger); clearTimeout(this.helloTimer); this.match = null; try { this.peer.close(); } catch (_) { /* gone */ } }
  }

  // ------------------------------------------------------------------ session: what the UI drives
  const me = { pid: (() => { try { const k = 'hof.net.pid'; let v = sessionStorage.getItem(k); if (!v) { v = rid(); sessionStorage.setItem(k, v); } return v; } catch (_) { return rid(); } })(), name: '' };
  const session = { host: null, client: null, via: null, code: null, pub: false };

  async function hostRoom(via, ui, perTeam, pub) {
    await leave();
    const code = roomCode();
    const host = new Host({ code, via, perTeam: pub ? 5 : perTeam, pub, roomName: pub ? 'PUBLIC MATCH' : (me.name || 'HOF') + "'S ROOM" });
    host.hostPid = me.pid; host.openedAt = performance.now();
    await host.open();
    const [hp, cp] = loopPeers();
    host.attach(hp);
    const client = new Client(cp, ui); client.begin();
    Object.assign(session, { host, client, via, code, pub: !!pub });
    return { code, lan: host.lanInfo };
  }

  async function joinOnline(code, ui) {
    await leave();
    code = String(code || '').trim().toUpperCase();
    const sig = await signalChannel(code);
    const pc = new RTCPeerConnection({ iceServers: ICE }), ice = iceQueue(pc);
    let rel = null, unrel = null, peer = null, answered = false;
    const done = new Promise((res, rej) => {
      // No direct link after a few seconds (mobile data, strict NAT): ask the host to relay over the room channel.
      const t = setTimeout(() => {
        if (!answered) { rej(new Error('timeout')); return; }
        try { pc.close(); } catch (_) { /* gone */ }
        const r = relayPeer(sig, me.pid, 'host', () => sig.close());
        sig.onRelay((m) => { if (m.to === me.pid) r.feed(m.m); });
        sig.send({ to: 'host', from: me.pid, k: 'relay' });
        res(r);
      }, RTC_WAIT);
      pc.ondatachannel = (e) => {
        if (e.channel.label === 'r') rel = e.channel; else unrel = e.channel;
        if (rel && unrel) { const p = rtcPeer(pc, rel, unrel); p.ready.then(() => { clearTimeout(t); res(p); }); }
      };
      sig.on(async (m) => {
        if (m.to !== me.pid) return;
        if (m.k === 'full') { clearTimeout(t); rej(new Error('full')); }
        else if (m.k === 'offer') { answered = true; try { await ice.remote(m.d); await pc.setLocalDescription(await pc.createAnswer()); sig.send({ to: 'host', from: me.pid, k: 'answer', d: pc.localDescription.toJSON() }); } catch (_) { /* the relay takes over */ } }
        else if (m.k === 'ice') ice.push(m.d);
      });
    });
    pc.onicecandidate = (e) => { if (e.candidate) sig.send({ to: 'host', from: me.pid, k: 'ice', d: e.candidate.toJSON() }); };
    sig.send({ to: 'host', from: me.pid, k: 'knock' });
    try { peer = await done; } catch (e) { sig.close(); try { pc.close(); } catch (_) { /* gone */ } throw e; }
    if (peer.kind !== 'relay') sig.close();
    const client = new Client(peer, ui); client.begin();
    Object.assign(session, { client, via: 'online', code, pub: false });
  }

  async function joinLan(address, ui) {
    await leave();
    const peer = wsPeer('ws://' + address + '/ws');
    await Promise.race([peer.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
    const client = new Client(peer, ui); client.begin();
    Object.assign(session, { client, via: 'lan', code: address });
  }

  async function leave() {
    if (game()?.playing) game().leave();
    session.client?.close(); session.host?.close();
    Object.assign(session, { host: null, client: null, via: null, code: null, pub: false });
  }

  // ------------------------------------------------------------------ matchmaking: public matches nobody has to create
  // Joins the public match with the most players that still has room (in the lobby or already playing); if there is
  // none, this player starts one. Two players searching at the same moment end up together: a public lobby with only
  // its host moves into another public match when one exists (the lower code stays).
  let mm = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const openPublic = (skip) => directory.rooms.filter((r) => r.pub && r.code !== skip && r.count >= 1 && r.count < r.max && r.state !== 'ended').sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  async function quickMatch(ui, note, skip) {
    await leave();
    const job = mm = { stop: false }, live = () => mm === job && !job.stop;
    ui.searching(note);
    try { await directory.open(); } catch (_) { if (live()) { mm = null; ui.tab('online'); ui.error('ONLINE SERVICE UNAVAILABLE'); } return; }
    for (let i = 0; i < 30 && !directory.synced; i++) await sleep(100);
    for (let round = 0; round < 2 && live(); round++) {
      for (const r of openPublic(skip)) {
        if (!live()) return;
        try {
          await joinOnline(r.code, ui);
          if (!live()) { await leave(); return; }
          session.pub = true; mm = null; ui.renderRoom(); return;
        } catch (_) { /* full or gone: try the next */ }
      }
      if (round === 0) await sleep(500 + Math.random() * 1500);
    }
    if (!live()) return;
    try { await hostRoom('online', ui, 5, true); } catch (_) { if (live()) { mm = null; ui.tab('online'); ui.error('ONLINE SERVICE UNAVAILABLE'); } return; }
    if (mm === job) mm = null;
    ui.renderRoom();
  }
  function cancelSearch() { if (mm) mm.stop = true; mm = null; }
  function mergeLonely() {
    const h = session.host;
    if (mm || !h?.isPub || h.state !== 'lobby' || h.real().length !== 1 || performance.now() - (h.openedAt || 0) < 3000) return;
    const other = openPublic(session.code).find((r) => r.count > 1 || r.state === 'match' || r.code < session.code);
    if (other) quickMatch(ui, null, session.code);
  }

  // ------------------------------------------------------------------ UI
  const css = `
  #hofNet{position:fixed;inset:0;z-index:80;overflow:auto;background:linear-gradient(120deg,#17120a,#070605 60%);font:400 14px/1.45 var(--nx-copy,sans-serif);color:#f4f1ea}
  #hofNet[hidden]{display:none}
  #hofNet .hn-box{max-width:1000px;margin:0 auto;padding:max(4px,env(safe-area-inset-top)) max(clamp(20px,5.6vw,56px),calc(env(safe-area-inset-left) + 8px)) max(18px,env(safe-area-inset-bottom))}
  #hofNet .hn-top{display:flex;align-items:center;gap:14px;height:52px}
  #hofNet h2,#hofNet h3,#hofNet b,#hofNet button,#hofNet .hn-code,#hofNet .hn-count,#hofNet .hn-label{font-family:var(--nx-ui,sans-serif);font-weight:600;letter-spacing:0}
  #hofNet h2{margin:0;font-size:22px}
  #hofNet button{border:0;border-radius:9px;cursor:pointer;color:inherit}
  #hofNet .hn-x{order:-1;width:44px;height:44px;margin-inline-start:-11px;padding:0;display:grid;place-items:center;background:none}
  #hofNet .hn-x svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  body.nx-ar #hofNet .hn-x svg{transform:scaleX(-1)}
  #hofNet .hn-label{margin:18px 0 6px;font-size:19px}
  #hofNet .hn-tabs{display:inline-flex;gap:2px;padding:3px;border-radius:9px;background:rgba(0,0,0,.45);margin:6px 0 12px}
  #hofNet[data-mode=public] .hn-tabs,#hofNet .hn-tabs:has(+.hn-body>.hn-teams){display:none}
  #hofNet .hn-tab{height:38px;padding:0 22px;border-radius:7px;background:none;color:#b1ab9f;font-size:17px}
  #hofNet .hn-tab[aria-selected=true]{background:rgba(255,255,255,.14);color:#f4f1ea}
  #hofNet .hn-btn{height:44px;padding:0 18px;background:rgba(255,255,255,.14);font-size:18px;white-space:nowrap}
  #hofNet .hn-btn.gold{background:#dcbb6a;color:#120e05}
  #hofNet .hn-btn:disabled{opacity:.4;cursor:default}
  #hofNet .hn-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
  #hofNet input{width:170px;height:44px;box-sizing:border-box;padding:0 14px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font:600 17px var(--nx-ui,sans-serif);text-transform:uppercase}
  #hofNet input.hn-name{width:200px;text-transform:none}
  #hofNet .hn-note{color:#b1ab9f;margin:6px 0}
  #hofNet .hn-err{color:#ff9a90;min-height:20px}
  #hofNet .hn-list{display:grid;gap:8px}
  #hofNet .hn-room{display:flex;align-items:center;gap:14px;min-height:52px;padding:8px 16px;background:rgba(255,255,255,.075);text-align:start}
  #hofNet .hn-room b{font-size:18px}#hofNet .hn-room small{font:400 14px var(--nx-copy,sans-serif);color:#b1ab9f}
  #hofNet .hn-room em{margin-inline-start:auto;font-style:normal;font-size:18px;color:#e3c57c}
  #hofNet .hn-code{font-size:36px;line-height:1.1;color:#e3c57c}
  #hofNet .hn-pubt{font-size:26px}
  #hofNet .hn-teams{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin:8px 0}
  #hofNet .hn-team h3{margin:0 0 4px;font-size:18px;color:#7fbcff}
  #hofNet .hn-team.b h3{color:#ff8478}
  #hofNet .hn-p,#hofNet .hn-empty{display:flex;justify-content:space-between;align-items:center;min-height:32px;border-bottom:1px solid rgba(255,255,255,.1);font:600 16px var(--nx-ui,sans-serif)}
  #hofNet .hn-p.me{color:#e3c57c}#hofNet .hn-p small{font-size:14px;letter-spacing:0;color:#b1ab9f}
  #hofNet .hn-empty{color:#8b8578}
  @media (max-height:430px){#hofNet .hn-p,#hofNet .hn-empty{min-height:27px}#hofNet .hn-teams,#hofNet .hn-teams~.hn-row{margin:4px 0}}
  #hofNet .hn-count{display:inline-flex;gap:8px;align-items:baseline;font-size:18px;color:#e3c57c}#hofNet .hn-count b{font-size:24px;min-width:48px}
  #hofNet .hn-ping{color:#b1ab9f}
  #hofNet .hn-quick{display:flex;align-items:center;gap:18px;margin-top:8px}
  #hofNet .hn-quick .hn-note{margin:0}
  #hofNet .hn-find{height:54px;padding:0 34px;font-size:22px}
  #hofNet .hn-live{color:#e3c57c}
  #hofNet .hn-search{display:flex;align-items:center;gap:16px;min-height:60vh}
  #hofNet .hn-search b{font-size:26px}
  #hofNet .hn-spin{width:34px;height:34px;box-sizing:border-box;border:3px solid rgba(220,187,106,.2);border-top-color:#dcbb6a;border-radius:50%;animation:hnspin .8s linear infinite;flex:none}
  @keyframes hnspin{to{transform:rotate(360deg)}}
  body.nx-ar #hofNet{direction:rtl;font-size:13px}
  body.nx-ar #hofNet [data-code],body.nx-ar #hofNet [data-addr]{direction:ltr}
  body.net-playing #matchLoadNotice{display:none}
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
    tab(t) {
      view = t; build();
      root.querySelectorAll('.hn-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
      if (session.client) return this.renderRoom();
      if (mm && t === 'online') return this.searching();
      const body = $('.hn-body', root);
      if (t === 'online') {
        body.innerHTML = root.dataset.mode === 'friends' ? `
          <div class="hn-note">Create a room and send its code to your friends, or type the code they sent you.</div>
          <div class="hn-row"><input class="hn-name" data-name maxlength="16" placeholder="Player name"><button class="hn-btn gold" data-act="host-online">Create a room</button></div>
          <div class="hn-row"><input data-code maxlength="5" placeholder="CODE"><button class="hn-btn" data-act="join-online">Join with code</button></div>
          <div class="hn-err" data-err></div>` : `
          <div class="hn-quick"><button class="hn-btn gold hn-find" data-act="find">Find match</button><div><div class="hn-note">Bots fill the empty places.</div><div class="hn-live" data-live></div></div></div>
          <div class="hn-err" data-err></div>
          <div class="hn-label">Live matches</div><div class="hn-list" data-rooms><div class="hn-note">Searching…</div></div>`;
        directory.listeners.clear(); directory.listeners.add((r) => this.rooms(r));
        directory.open().then(() => this.rooms(directory.rooms)).catch(() => this.error('ONLINE SERVICE UNAVAILABLE'));
      } else {
        const app = !!lan(), served = servedByLanHost();
        body.innerHTML = `
          <div class="hn-row"><input class="hn-name" data-name maxlength="16" placeholder="Player name">${app ? '<button class="hn-btn gold" data-act="host-lan">Host on this Wi-Fi</button>' : ''}${served ? '<button class="hn-btn gold" data-act="join-served">Join this host</button>' : ''}</div>
          <div class="hn-row"><input data-addr maxlength="21" placeholder="192.168.1.5:8787" style="width:230px"><button class="hn-btn" data-act="join-lan">Join address</button></div>
          <div class="hn-err" data-err></div>
          <div class="hn-note">${app ? 'Games on this Wi-Fi' : 'Wi-Fi matches need no internet. One player hosts from the HOF Android app; everyone else joins from the app, or opens the address the host shows in a browser on the same Wi-Fi.'}</div>
          <div class="hn-list" data-rooms>${app ? '<div class="hn-note">Searching…</div>' : ''}</div>`;
        if (app) startDiscovery();
      }
      const n = $('[data-name]', body); if (n) { n.value = me.name; n.oninput = () => { me.name = n.value.trim().toUpperCase(); try { localStorage.setItem('hof.net.name', me.name); } catch (_) { /* ignore */ } }; }
    },
    searching(note) {
      build(); if (view !== 'online') this.tab('online');
      const body = $('.hn-body', root); if (!body) return;
      body.innerHTML = `<div class="hn-search"><i class="hn-spin"></i><div><b>Finding a match</b><div class="hn-note" data-err>${esc(note || 'Looking for a live match…')}</div></div><span style="flex:1"></span><button class="hn-btn" data-act="cancel">Cancel</button></div>`;
    },
    rooms(list) {
      const el = root && $('[data-rooms]', root); if (!el || session.client) return;
      if (view === 'online') {
        const pub = list.filter((r) => r.pub && r.count >= 1), players = pub.reduce((n, r) => n + r.count, 0);
        const lv = $('[data-live]', root); if (lv) lv.textContent = pub.length ? `${players} ${players === 1 ? 'PLAYER' : 'PLAYERS'} ONLINE · ${pub.length} LIVE ${pub.length === 1 ? 'MATCH' : 'MATCHES'}` : '';
        el.innerHTML = pub.length ? pub.map((r) => `<button class="hn-room" data-join="${esc(r.code)}" data-pub="1"><b>Public match</b><small>${r.map === 'harbor' ? 'Harbor' : 'End Game'} · Team Deathmatch · ${r.state === 'match' ? 'In progress' : 'Starting'}</small><em>${r.count} / ${r.max}</em></button>`).join('') : '<div class="hn-note">No live matches right now. Find a match and one starts for you.</div>';
        return;
      }
      el.innerHTML = list.length ? list.map((r) => `<button class="hn-room" data-join="${esc(r.code)}" data-addr="${esc(r.addr || '')}"><b>${esc(r.name)}</b><small>${r.map === 'harbor' ? 'Harbor' : 'End Game'} · Team Deathmatch · ${r.state === 'match' ? 'In progress' : 'Lobby'}</small><em>${r.count} / ${r.max}</em></button>`).join('') : '<div class="hn-note">No open rooms yet. Create one and share the code.</div>';
    },
    roster(m) { this.last = m; if (root && !root.hidden) this.renderRoom(); },
    renderRoom() {
      const body = $('.hn-body', root), m = this.last, isHost = !!session.host;
      if (!m) { body.innerHTML = '<div class="hn-note">Connecting…</div>'; return; }
      const col = (team, cls, label) => { const ps = m.players.filter((p) => p.team === team); return `<div class="hn-team ${cls}"><h3>${label} · ${ps.length}/${m.cfg.perTeam}</h3>${ps.map((p) => `<div class="hn-p ${p.pid === me.pid ? 'me' : ''}"><span>${esc(p.name)}${p.pid === m.host && !(session.pub || m.pub) ? ' ★' : ''}</span><small class="nx-ar-skip">${esc(window.hofGunName?.(p.weapon) || '')}</small></div>`).join('')}${Array.from({ length: Math.max(0, m.cfg.perTeam - ps.length) }, () => '<div class="hn-empty">Bot</div>').join('')}</div>`; };
      const addr = session.host?.lanInfo?.url, pub = session.pub || m.pub;
      body.innerHTML = `
        <div class="hn-row">${pub ? '<span class="hn-code hn-pubt">Public match</span>' : `<span class="hn-note">${session.via === 'lan' ? 'Wi-Fi room' : 'Room code'}</span><span class="hn-code">${esc(session.via === 'lan' && !isHost ? 'WI-FI' : session.code || m.code)}</span>`}<span class="hn-ping" data-ping></span></div>
        ${addr ? `<div class="hn-note">Players without the app: open <b style="color:#f0d38f">${esc(addr)}</b> on the same Wi-Fi.</div>` : ''}
        <div class="hn-teams">${col('A', 'a', 'Team A')}${col('B', 'b', 'Team B')}</div>
        <div class="hn-row">
          <button class="hn-btn" data-act="team-a">Join team A</button><button class="hn-btn" data-act="team-b">Join team B</button>
          ${isHost && !pub ? `<button class="hn-btn" data-act="size" data-size="${m.cfg.perTeam === 5 ? 4 : 5}">${m.cfg.perTeam} V ${m.cfg.perTeam}</button>` : ''}
          <span style="flex:1"></span>
          <button class="hn-btn" data-act="leave">Leave</button>
          ${m.state === 'lobby' ? '<span class="hn-count"><span>Match starts in</span> <b data-count></b></span>' : '<span class="hn-count"><span>Match in progress</span></span>'}
        </div>
        <div class="hn-note">${pub ? 'Empty places are filled with bots. The next match starts automatically.' : 'Empty places are filled with bots. The match starts at once when the room is full.'}</div>
        <div class="hn-err" data-err></div>`; this.count();
    },
    count() {
      const el = root && !root.hidden && $('[data-count]', root), m = this.last; if (!el || !m?.deadline) return;
      const s = Math.max(0, Math.ceil((m.deadline - performance.now()) / 1000)); el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    },
    ping(ms) { const el = root && !session.host && $('[data-ping]', root); if (el) el.textContent = Math.round(ms) + ' MS'; },
    error(text) { const el = root && $('[data-err]', root); if (el) el.textContent = text; },
    ended() { setTimeout(() => { if (session.client) { game()?.leave(); this.open(); } }, 5000); },
    leftMatch() { leave().then(() => this.open()); },
    lost(byHost) {
      // In a public match nobody should be left on an error: find the next match straight away.
      const pub = session.pub;
      leave().then(() => {
        this.open();
        if (pub) quickMatch(this, byHost ? 'The host left · finding a new match…' : 'Connection lost · finding a new match…');
        else this.error(byHost ? 'THE HOST CLOSED THE ROOM' : 'CONNECTION TO THE HOST WAS LOST');
      });
    },
    // The match is on the other map: the game starts again with it, then this player walks back into the same match.
    async switchMap(map) {
      const { via, code, pub } = session;
      await leave(); await window.hofRestart({ map, splash: true });
      rejoin(via, code, pub);
    },
  };

  let discoverySub = null;
  async function startDiscovery() {
    const L = lan(); if (!L) return;
    const found = new Map();
    discoverySub?.remove?.();
    discoverySub = await L.addListener('room', (e) => {
      try { const info = JSON.parse(e.info); info.addr = e.ip + ':' + (info.port || LAN_PORT); info.seen = Date.now(); found.set(info.addr, info); } catch (_) { return; }
      for (const [k, v] of found) if (Date.now() - v.seen > 4000) found.delete(k);
      if (view === 'wifi') ui.rooms([...found.values()]);
    });
    try { await L.startDiscovery(); } catch (_) { ui.error('WI-FI DISCOVERY UNAVAILABLE'); }
  }

  async function act(name, el) {
    const err = (e) => ui.error(e?.message === 'full' ? 'ROOM IS FULL' : e?.message === 'timeout' ? 'COULD NOT REACH THE HOST' : e?.message === 'offline' ? 'ONLINE SERVICE UNAVAILABLE' : 'CONNECTION FAILED');
    try {
      if (name === 'find') { await quickMatch(ui); return; }
      if (name === 'cancel') { cancelSearch(); await leave(); ui.last = null; ui.tab('online'); return; }
      if (name === 'host-online') { cancelSearch(); ui.renderRoom(); await hostRoom('online', ui); ui.renderRoom(); }
      else if (name === 'join-online') { const code = $('[data-code]', root).value; if (code.trim().length < 5) return ui.error('ENTER THE 5-LETTER CODE'); ui.error('CONNECTING…'); await joinOnline(code, ui); ui.renderRoom(); }
      else if (name === 'host-lan') { ui.renderRoom(); await hostRoom('lan', ui); ui.renderRoom(); }
      else if (name === 'join-lan') { const a = $('[data-addr]', root).value.trim(); if (!a) return; ui.error('CONNECTING…'); await joinLan(a.includes(':') ? a : a + ':' + LAN_PORT, ui); ui.renderRoom(); }
      else if (name === 'join-served') { ui.error('CONNECTING…'); await joinLan(location.host, ui); ui.renderRoom(); }
      else if (name === 'team-a' || name === 'team-b') session.client?.team(name === 'team-a' ? 'A' : 'B');
      else if (name === 'size') session.client?.send({ t: 'cfg', perTeam: Number(el.dataset.size) });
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
      const t = e.target.closest('[data-tab]'); if (t) { if (!session.client) ui.tab(t.dataset.tab); return; }
      const j = e.target.closest('[data-join]');
      if (j) {
        if (j.dataset.pub) { cancelSearch(); ui.searching('Joining…'); joinOnline(j.dataset.join, ui).then(() => { session.pub = true; ui.renderRoom(); }).catch(() => quickMatch(ui)); return; }
        if (!j.dataset.addr) { const c = $('[data-code]', root); if (c) c.value = j.dataset.join; act('join-online'); }
        return;
      }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'close') { if (mm) { cancelSearch(); leave(); ui.last = null; } ui.hide(); return; }
      act(a.dataset.act, a);
    });
    root.addEventListener('click', (e) => { const j = e.target.closest('[data-join][data-addr]'); if (j && j.dataset.addr) { ui.error('CONNECTING…'); joinLan(j.dataset.addr, ui).then(() => ui.renderRoom()).catch(() => ui.error('COULD NOT REACH THE HOST')); } });
  }

  function rejoin(via, code, pub) {
    const online = via === 'online';
    ui.open(online ? 'online' : 'wifi', !pub); ui.error('CONNECTING…');
    (online ? joinOnline(code, ui) : joinLan(code, ui)).then(() => { if (pub) session.pub = true; ui.renderRoom(); }).catch(() => (pub ? quickMatch(ui) : ui.error('COULD NOT REACH THE HOST')));
  }

  function boot() {
    try { me.name = localStorage.getItem('hof.net.name') || ''; } catch (_) { /* ignore */ }
    setInterval(() => ui.count(), 250);
    setInterval(mergeLonely, 2500);
    const q = new URLSearchParams(location.search);
    const auto = q.get('join'), lanAuto = q.get('lanjoin') || (servedByLanHost() ? location.host : null), pub = auto && q.get('pub') === '1';
    if (auto || lanAuto) {
      // Used once: left in the address, it would take the player online again on every later start.
      const u = new URL(location.href); for (const k of ['join', 'lanjoin', 'pub']) u.searchParams.delete(k);
      const wait = setInterval(() => {
        if (!game()?.ready) return; clearInterval(wait);
        history.replaceState(null, '', u);
        rejoin(auto ? 'online' : 'lan', auto || lanAuto, pub);
      }, 500);
    }
  }

  window.hofNet = { Host, open: (t, friends) => ui.open(t, friends), find: () => quickMatch(ui), host: (via, n, pub) => hostRoom(via, ui, n, pub), join: (c) => joinOnline(c, ui), joinLan: (a) => joinLan(a, ui), leave, session, me, directory, PROTO };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})();
