/* HOF NET 1.0: real multiplayer, online and on local Wi-Fi.
 *
 * One player hosts and is the authority for the match: health, eliminations, score and clock live on the host. Every
 * player moves and aims on their own device and sends their state 20 times a second; shots are checked on the shooter's
 * screen and sent to the host as hit claims, which the host validates before applying damage. Up to 5 v 5.
 *
 *  Online   Rooms are listed and joined through the site's backend (Supabase Realtime presence + signalling), then
 *           players connect directly to the host over WebRTC data channels. Room traffic never goes through a server.
 *  Wi-Fi    The Android app can host on the local network with no internet: it serves the game and a WebSocket from
 *           the phone (HofLan native plugin) and announces the room on the Wi-Fi. Other phones with the app find it in
 *           the list; any browser on the same Wi-Fi can also open the address the host shows.
 */
(() => {
  'use strict';
  const PROTO = 1, RATE = 50, MAX_TEAM = 5, LAN_PORT = 8787, LOBBY_WAIT = 60000, BOT_RESPAWN = 3000, REGEN_DELAY = 4000, REGEN_RATE = 25;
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
  const log = (...a) => { if (window.HOF_NET_DEBUG) console.log('[net]', ...a); };

  // ------------------------------------------------------------------ peers (one shape for WebRTC, WebSocket, loopback)
  function rtcPeer(pc, rel, unrel) {
    const p = { kind: 'rtc', pc, open: false, onmessage: null, onclose: null };
    const wire = (ch) => { ch.onmessage = (e) => { try { p.onmessage?.(JSON.parse(e.data)); } catch (_) { /* bad frame */ } }; };
    wire(rel); wire(unrel);
    rel.onclose = () => { if (p.open) { p.open = false; p.onclose?.(); } };
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState) && p.open) { p.open = false; p.onclose?.(); } };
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
        this.rooms = out.sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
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
    const handlers = new Set();
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => handlers.forEach((f) => f(payload)));
    await subscribed(ch);
    return { send: (m) => ch.send({ type: 'broadcast', event: 'sig', payload: m }), on: (f) => handlers.add(f), close: () => { try { s.removeChannel(ch); } catch (_) { /* ignore */ } } };
  }

  // ------------------------------------------------------------------ host: the authority for one room
  class Host {
    constructor(opts) {
      this.code = opts.code; this.via = opts.via; this.name = opts.roomName;
      this.cfg = { mode: 'tdm', map: game()?.map() || 'endgame', perTeam: opts.perTeam || 5, seconds: 600, score: 75 };
      this.players = new Map(); this.state = 'lobby'; this.score = { A: 0, B: 0 }; this.t0 = 0; this.timer = null;
      this.sig = null; this.pending = new Map(); this.bots = 0; this.startAt = performance.now() + LOBBY_WAIT;
    }
    real() { return [...this.players.values()].filter((p) => !p.bot); }
    async open() {
      if (this.via === 'online') {
        this.sig = await signalChannel(this.code);
        this.sig.on((m) => this.onSignal(m));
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
      const info = { v: PROTO, code: this.code, name: this.name, map: this.cfg.map, mode: this.cfg.mode, count: this.real().length, max: this.cfg.perTeam * 2, state: this.state };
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
        const peer = rtcPeer(pc, rel, unrel); this.pending.set(m.from, peer);
        await pc.setLocalDescription(await pc.createOffer());
        this.sig.send({ to: m.from, k: 'offer', d: pc.localDescription.toJSON() });
        peer.ready.then(() => { this.pending.delete(m.from); this.attach(peer); });
        setTimeout(() => { if (this.pending.get(m.from) === peer) { this.pending.delete(m.from); peer.close(); } }, 20000);
      } else if (m.k === 'answer') { const p = this.pending.get(m.from); if (p) await p.pc.setRemoteDescription(m.d); }
      else if (m.k === 'ice') { const p = this.pending.get(m.from); if (p) try { await p.pc.addIceCandidate(m.d); } catch (_) { /* late candidate */ } }
    }
    onLanPeer(e) {
      if (e.state === 'open') { const p = lanHostPeer(e.id); this.lanPeers.set(e.id, p); this.attach(p); }
      else { const p = this.lanPeers.get(e.id); if (p) { this.lanPeers.delete(e.id); p.open = false; p.onclose?.(); } }
    }
    full() { return this.real().length >= this.cfg.perTeam * 2; }
    // Bots fill the empty places when the match starts, give their place to anyone who joins, and fill in for anyone who leaves.
    addBot(team, announce) {
      const n = this.bots++, pid = 'bot' + n + rid(4), name = 'BOT ' + BOT_NAMES[n % BOT_NAMES.length];
      const pl = { pid, name, weapon: BOT_GUNS[n % BOT_GUNS.length], team, bot: true, hp: 100, alive: true, k: 0, d: 0, st: null, hits: [] };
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
    botHit(bpid, v, d) { const b = this.players.get(bpid); if (b?.bot) this.hit(b, { v, d, h: false }); }
    botShot(bpid, o, e) { const b = this.players.get(bpid); if (b?.bot && b.alive && e) this.cast({ t: 'shot', pid: bpid, o: [o.x, o.y + 1.4, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)) }, null, true); }
    attach(peer) {
      let pid = null;
      peer.onmessage = (m) => {
        if (m.t === 'hello') {
          if (m.v !== PROTO) { peer.send({ t: 'refused', why: 'version' }); return; }
          if (this.full()) { peer.send({ t: 'refused', why: 'full' }); return; }
          pid = String(m.pid).slice(0, 16);
          const real = this.real(), a = real.filter((p) => p.team === 'A').length, b = real.length - a;
          const pl = { pid, name: String(m.name || 'PLAYER').slice(0, 16), weapon: String(m.weapon || 'ak47').slice(0, 24), team: a <= b ? 'A' : 'B', peer, hp: 100, alive: false, k: 0, d: 0, st: null, hits: [] };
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
    pub(p) { return { pid: p.pid, name: p.name, team: p.team, weapon: p.weapon, k: p.k, d: p.d, bot: !!p.bot }; }
    roster() { this.cast({ t: 'room', code: this.code, cfg: this.cfg, state: this.state, host: this.hostPid, startIn: Math.max(0, this.startAt - performance.now()) / 1000, players: [...this.players.values()].map((p) => this.pub(p)) }); }
    cast(m, except, fast) { for (const p of this.players.values()) if (p.pid !== except && p.peer.open) p.peer.send(m, fast); }
    startMsg(pl) {
      const slot = this.real().filter((p) => p.team === pl.team).indexOf(pl);
      return { t: 'start', cfg: this.cfg, side: pl.team, slot: Math.max(0, slot), elapsed: this.state === 'match' ? (performance.now() - this.t0) / 1000 : 0, score: this.score, players: [...this.players.values()].map((p) => this.pub(p)) };
    }
    handle(pl, m) {
      switch (m.t) {
        case 'team': if (this.state === 'lobby') { const want = m.team === 'B' ? 'B' : 'A'; if ([...this.players.values()].filter((p) => p.team === want).length < this.cfg.perTeam) pl.team = want; this.roster(); } break;
        case 'cfg': if (pl.pid === this.hostPid && this.state === 'lobby') { if ([4, 5].includes(m.perTeam) && this.real().length <= m.perTeam * 2 && ['A', 'B'].every((t) => this.real().filter((p) => p.team === t).length <= m.perTeam)) this.cfg.perTeam = m.perTeam; this.roster(); this.card(); } break;
        case 'st': pl.st = m.s; break;
        case 'shot': if (pl.alive) this.cast({ t: 'shot', pid: pl.pid, o: m.o, e: m.e }, pl.pid, true); break;
        case 'hit': this.hit(pl, m); break;
        case 'spawn': pl.hp = 100; pl.alive = true; this.cast({ t: 'spawn', pid: pl.pid }, pl.pid); break;
        case 'ping': pl.peer.send({ t: 'pong', c: m.c }); break;
        default: break;
      }
    }
    // Server-side checks on a hit claim: both alive, opposite teams, plausible damage, plausible rate.
    hit(pl, m) {
      if (this.state !== 'match' || !pl.alive) return;
      const v = this.players.get(m.v); if (!v || !v.alive || v.team === pl.team) return;
      const now = performance.now(); pl.hits = pl.hits.filter((t) => now - t < 1000); if (pl.hits.length > 30) return; pl.hits.push(now);
      const d = Math.max(0, Math.min(180, Number(m.d) || 0)); if (!d) return;
      if (pl.st && v.st && Math.hypot(pl.st.x - v.st.x, pl.st.z - v.st.z) > 140) return;
      v.hp = Math.max(0, v.hp - d); v.hurtAt = now;
      v.peer.send({ t: 'hurt', hp: v.hp, by: pl.pid, o: pl.st ? [pl.st.x, pl.st.z] : null });
      if (v.hp > 0) return;
      v.alive = false; v.d++; pl.k++; this.score[pl.team]++;
      if (v.bot) setTimeout(() => { if (this.state !== 'match' || this.players.get(v.pid) !== v) return; v.hp = 100; v.alive = true; v.st = null; this.cast({ t: 'spawn', pid: v.pid }); game()?.botSpawn?.(v.pid); }, BOT_RESPAWN);
      this.cast({ t: 'kill', k: pl.pid, v: v.pid, h: !!m.h });
      this.cast({ t: 'score', a: this.score.A, b: this.score.B, c: (now - this.t0) / 1000 });
      if (this.score[pl.team] >= this.cfg.score) this.finish();
    }
    start() {
      if (this.state !== 'lobby' || !this.players.size) return;
      this.fill();
      this.state = 'match'; this.score = { A: 0, B: 0 }; this.t0 = performance.now();
      for (const p of this.players.values()) { p.hp = 100; p.alive = !!p.bot; p.k = p.d = 0; p.peer.send(this.startMsg(p)); }
      this.roster(); this.card();
    }
    finish() {
      if (this.state !== 'match') return;
      this.state = 'ended';
      this.cast({ t: 'end', a: this.score.A, b: this.score.B, players: [...this.players.values()].map((p) => this.pub(p)) });
      setTimeout(() => { this.state = 'lobby'; this.clearBots(); this.startAt = performance.now() + LOBBY_WAIT; this.roster(); this.card(); }, 4000);
    }
    tick() {
      const now = performance.now();
      if (this.state === 'lobby') { if (this.full() || now >= this.startAt) this.start(); return; }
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
      this.players.clear(); this.pending.forEach((p) => p.close());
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
      this.peer.send({ t: 'hello', v: PROTO, pid: this.pid, name: me.name || lo.name, weapon: lo.weapon });
      this.timer = setInterval(() => this.pump(), RATE);
      this.pinger = setInterval(() => this.peer.send({ t: 'ping', c: performance.now() }), 2000);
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
        case 'hurt': g?.hurt(m.hp, m.by, m.o); break;
        case 'heal': g?.heal?.(m.hp); break;
        case 'kill': g?.kill(m.k, m.v, m.h); break;
        case 'spawn': g?.respawned(m.pid); break;
        case 'score': g?.score(m.a, m.b, m.c); break;
        case 'end': this.match = null; g?.end(m.a, m.b); this.ui.ended(m); break;
        case 'pong': this.rtt = performance.now() - m.c; this.ui.ping(this.rtt); break;
        case 'closed': this.ui.lost(true); break;
        default: break;
      }
    }
    async start(m) {
      const g = game();
      if (g.map() !== m.cfg.map) { this.ui.switchMap(m.cfg.map); return; }
      for (let i = 0; i < 120 && !g.ready; i++) await new Promise((r) => setTimeout(r, 500));
      this.match = m; this.ui.hide();
      const self = this;
      await g.deploy({ pid: this.pid, side: m.side, slot: m.slot, mode: m.cfg.mode, seconds: m.cfg.seconds, score: m.cfg.score, elapsed: m.elapsed, players: m.players,
        hit: (v, d, h) => self.send({ t: 'hit', v, d, h }),
        shot: (o, e) => self.send({ t: 'shot', o: [o.x, o.y, o.z].map((n) => +n.toFixed(2)), e: [e.x, e.y, e.z].map((n) => +n.toFixed(2)) }, true),
        spawned: () => self.send({ t: 'spawn' }),
        hostBots: !!session.host,
        botHit: (b, v, d) => session.host?.botHit(b, v, d),
        botShot: (b, o, e) => session.host?.botShot(b, o, e),
        left: () => { if (self.match) self.ui.leftMatch(); },
      });
      g.score(m.score.A, m.score.B, m.elapsed);
    }
    team(t) { this.send({ t: 'team', team: t }); }
    close() { clearInterval(this.timer); clearInterval(this.pinger); this.match = null; try { this.peer.close(); } catch (_) { /* gone */ } }
  }

  // ------------------------------------------------------------------ session: what the UI drives
  const me = { pid: (() => { try { const k = 'hof.net.pid'; let v = sessionStorage.getItem(k); if (!v) { v = rid(); sessionStorage.setItem(k, v); } return v; } catch (_) { return rid(); } })(), name: '' };
  const session = { host: null, client: null, via: null, code: null };

  async function hostRoom(via, ui, perTeam) {
    await leave();
    const code = roomCode(), lo = game()?.loadout?.() || {};
    const host = new Host({ code, via, perTeam, roomName: (me.name || lo.name || 'HOF') + "'S ROOM" });
    host.hostPid = me.pid;
    await host.open();
    const [hp, cp] = loopPeers();
    host.attach(hp);
    const client = new Client(cp, ui); client.begin();
    Object.assign(session, { host, client, via, code });
    return { code, lan: host.lanInfo };
  }

  async function joinOnline(code, ui) {
    await leave();
    code = String(code || '').trim().toUpperCase();
    const sig = await signalChannel(code);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    let rel = null, unrel = null, peer = null;
    const done = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 20000);
      pc.ondatachannel = (e) => {
        if (e.channel.label === 'r') rel = e.channel; else unrel = e.channel;
        if (rel && unrel) { peer = rtcPeer(pc, rel, unrel); peer.ready.then(() => { clearTimeout(t); res(peer); }); }
      };
      sig.on(async (m) => {
        if (m.to !== me.pid) return;
        if (m.k === 'full') { clearTimeout(t); rej(new Error('full')); }
        else if (m.k === 'offer') { await pc.setRemoteDescription(m.d); await pc.setLocalDescription(await pc.createAnswer()); sig.send({ to: 'host', from: me.pid, k: 'answer', d: pc.localDescription.toJSON() }); }
        else if (m.k === 'ice') { try { await pc.addIceCandidate(m.d); } catch (_) { /* late candidate */ } }
      });
    });
    pc.onicecandidate = (e) => { if (e.candidate) sig.send({ to: 'host', from: me.pid, k: 'ice', d: e.candidate.toJSON() }); };
    sig.send({ to: 'host', from: me.pid, k: 'knock' });
    try { peer = await done; } catch (e) { sig.close(); try { pc.close(); } catch (_) { /* gone */ } throw e; }
    sig.close();
    const client = new Client(peer, ui); client.begin();
    Object.assign(session, { client, via: 'online', code });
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
    Object.assign(session, { host: null, client: null, via: null, code: null });
  }

  // ------------------------------------------------------------------ UI
  const css = `
  #hofNet{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 30%,rgba(40,32,18,.55),rgba(0,0,0,.92) 70%);font-family:var(--nx-ui,"HOF Tactical",sans-serif);color:#f4f1ea}
  #hofNet[hidden]{display:none}
  #hofNet .hn-box{width:min(920px,94vw);max-height:92vh;overflow:auto;background:rgba(7,7,7,.94);border:1px solid rgba(212,175,95,.35);box-shadow:0 30px 90px #000;padding:22px 26px 20px}
  #hofNet .hn-top{display:flex;align-items:center;gap:16px;border-bottom:1px solid rgba(244,241,234,.12);padding-bottom:12px;margin-bottom:14px}
  #hofNet h2{margin:0;font-family:var(--nx-display,"HOF Display",serif);font-size:30px;letter-spacing:.08em;color:#fff;font-weight:700}
  #hofNet .hn-x{margin-left:auto;background:none;border:1px solid rgba(244,241,234,.2);color:#f4f1ea;width:38px;height:38px;font-size:22px;line-height:1;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer}
  #hofNet .hn-x:hover{border-color:#d4af5f;color:#f0d38f}
  #hofNet .hn-label{margin:14px 0 4px;color:#d4af5f;font-size:12px;font-weight:700;letter-spacing:.24em}
  #hofNet .hn-tabs{display:flex;gap:6px;margin-bottom:14px}
  #hofNet .hn-tab,#hofNet .hn-btn{font:inherit;font-weight:700;letter-spacing:.14em;text-transform:uppercase;background:rgba(0,0,0,.45);color:#f4f1ea;border:1px solid rgba(244,241,234,.18);padding:11px 18px;cursor:pointer}
  #hofNet .hn-tab[aria-selected=true]{border-color:#d4af5f;color:#d4af5f}
  #hofNet .hn-btn.gold{background:linear-gradient(180deg,#f0d38f,#c9a04f);color:#0c0a06;border-color:#e7c77b}
  #hofNet .hn-btn:disabled{opacity:.4;cursor:default}
  #hofNet .hn-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
  #hofNet input{font:inherit;font-size:18px;letter-spacing:.2em;text-transform:uppercase;background:#000;color:#fff;border:1px solid rgba(244,241,234,.25);padding:10px 12px;width:170px}
  #hofNet input.hn-name{letter-spacing:.06em;width:200px}
  #hofNet .hn-note{color:rgba(244,241,234,.6);font-size:13px;letter-spacing:.06em;line-height:1.5;margin:6px 0}
  #hofNet .hn-err{color:#ff8a7a;min-height:18px;font-size:13px;letter-spacing:.08em}
  #hofNet .hn-list{display:grid;gap:6px;margin-top:8px}
  #hofNet .hn-room{display:flex;align-items:center;gap:14px;padding:10px 12px;border:1px solid rgba(244,241,234,.12);background:rgba(255,255,255,.02);cursor:pointer;text-align:left;color:inherit;font:inherit}
  #hofNet .hn-room:hover{border-color:#d4af5f}
  #hofNet .hn-room b{font-size:16px;letter-spacing:.08em}#hofNet .hn-room small{color:rgba(244,241,234,.55);letter-spacing:.1em}
  #hofNet .hn-room em{margin-left:auto;font-style:normal;color:#d4af5f;font-weight:700}
  #hofNet .hn-code{font-size:42px;letter-spacing:.3em;color:#d4af5f;font-weight:700;font-family:var(--nx-ui)}
  #hofNet .hn-teams{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
  #hofNet .hn-team{border:1px solid rgba(244,241,234,.14);padding:10px;min-height:190px}
  #hofNet .hn-team h3{margin:0 0 8px;font-size:15px;letter-spacing:.2em;color:#d4af5f}
  #hofNet .hn-team.b h3{color:#e9e4d8}
  #hofNet .hn-p{display:flex;justify-content:space-between;padding:7px 8px;border-bottom:1px solid rgba(244,241,234,.07);letter-spacing:.08em}
  #hofNet .hn-p.me{color:#f0d38f}#hofNet .hn-p small{color:rgba(244,241,234,.45)}
  #hofNet .hn-count{color:#f0d38f;font-weight:700;letter-spacing:.14em;text-transform:uppercase;display:inline-flex;gap:8px;align-items:baseline}#hofNet .hn-count b{font-size:22px;min-width:52px}
  #hofNet .hn-empty{color:rgba(244,241,234,.25);padding:4px 8px;letter-spacing:.12em}
  #hofNet .hn-ping{font-size:12px;color:rgba(244,241,234,.5);letter-spacing:.12em;margin-left:8px}
  #h25Lobby .h25-online{display:flex;align-items:center;justify-content:space-between;width:100%;margin:0 0 8px;padding:12px 16px;font:inherit;font-family:var(--nx-ui,sans-serif);font-weight:700;letter-spacing:.2em;color:#f4f1ea;background:rgba(0,0,0,.55);border:1px solid rgba(212,175,95,.55);cursor:pointer;pointer-events:auto}
  #h25Lobby .h25-online:hover{border-color:#f0d38f;color:#f0d38f}
  #h25Lobby .h25-online small{font-weight:600;letter-spacing:.14em;color:#d4af5f;font-size:11px}
  @media (max-height:540px){#hofNet .hn-box{padding:12px 18px 14px;max-height:calc(100dvh - 16px)}#hofNet .hn-top{padding-bottom:8px;margin-bottom:10px}#hofNet h2{font-size:22px}#hofNet .hn-x{width:32px;height:32px;font-size:20px}#hofNet .hn-tabs{margin-bottom:8px}#hofNet .hn-tab,#hofNet .hn-btn{padding:8px 14px;font-size:13px}#hofNet .hn-row{margin:6px 0;gap:8px}#hofNet input{font-size:15px;padding:7px 10px}#hofNet .hn-label{margin-top:8px}#hofNet .hn-code{font-size:30px}}
  @media (max-height:540px){#h25Lobby .h25-online{flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;padding:8px 14px;margin:0}#h25Lobby .h25-online span{font-size:14px;white-space:nowrap}#h25Lobby .h25-online small{font-size:9px;white-space:nowrap}}
  @media (min-height:541px){#h25Lobby .h25-online{position:absolute;right:48px;bottom:184px;width:350px;margin:0;padding:14px 18px}}
  body.net-playing #matchLoadNotice{display:none}
  `;
  let root = null, view = 'online';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ui = {
    open(tab) { build(); root.hidden = false; this.tab(tab || (servedByLanHost() ? 'wifi' : view)); },
    hide() { if (root) root.hidden = true; },
    tab(t) {
      view = t; build();
      root.querySelectorAll('.hn-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
      if (session.client) return this.renderRoom();
      const body = $('.hn-body', root);
      if (t === 'online') {
        body.innerHTML = `
          <div class="hn-row"><input class="hn-name" data-name maxlength="16" placeholder="Player name"><button class="hn-btn gold" data-act="host-online">Create room</button></div>
          <div class="hn-row"><input data-code maxlength="5" placeholder="CODE"><button class="hn-btn" data-act="join-online">Join with code</button></div>
          <div class="hn-err" data-err></div>
          <div class="hn-label">OPEN ROOMS</div><div class="hn-list" data-rooms><div class="hn-note">Searching…</div></div>`;
        directory.listeners.clear(); directory.listeners.add((r) => this.rooms(r));
        directory.open().then(() => this.rooms(directory.rooms)).catch(() => this.error('ONLINE SERVICE UNAVAILABLE'));
      } else {
        const app = !!lan(), served = servedByLanHost();
        body.innerHTML = `
          <div class="hn-row"><input class="hn-name" data-name maxlength="16" placeholder="Player name">${app ? '<button class="hn-btn gold" data-act="host-lan">Host on this Wi-Fi</button>' : ''}${served ? '<button class="hn-btn gold" data-act="join-served">Join this host</button>' : ''}</div>
          <div class="hn-row"><input data-addr maxlength="21" placeholder="192.168.1.5:8787" style="width:230px;letter-spacing:.08em"><button class="hn-btn" data-act="join-lan">Join address</button></div>
          <div class="hn-err" data-err></div>
          <div class="hn-note">${app ? 'Games on this Wi-Fi' : 'Wi-Fi matches need no internet. One player hosts from the HOF Android app; everyone else joins from the app, or opens the address the host shows in a browser on the same Wi-Fi.'}</div>
          <div class="hn-list" data-rooms>${app ? '<div class="hn-note">Searching…</div>' : ''}</div>`;
        if (app) startDiscovery();
      }
      const n = $('[data-name]', body); if (n) { n.value = me.name || game()?.loadout?.().name || ''; n.oninput = () => { me.name = n.value.trim().toUpperCase(); try { localStorage.setItem('hof.net.name', me.name); } catch (_) { /* ignore */ } }; }
    },
    rooms(list) {
      const el = root && $('[data-rooms]', root); if (!el || session.client) return;
      el.innerHTML = list.length ? list.map((r) => `<button class="hn-room" data-join="${esc(r.code)}" data-addr="${esc(r.addr || '')}"><b>${esc(r.name)}</b><small>${esc(r.map === 'harbor' ? 'HARBOR' : 'END GAME')} · TEAM DEATHMATCH · ${r.state === 'match' ? 'IN PROGRESS' : 'LOBBY'}</small><em>${r.count} / ${r.max}</em></button>`).join('') : '<div class="hn-note">No open rooms yet. Create one and share the code.</div>';
    },
    roster(m) { this.last = m; if (root && !root.hidden) this.renderRoom(); },
    renderRoom() {
      const body = $('.hn-body', root), m = this.last, isHost = !!session.host;
      if (!m) { body.innerHTML = '<div class="hn-note">Connecting…</div>'; return; }
      const col = (team, cls, label) => { const ps = m.players.filter((p) => p.team === team); return `<div class="hn-team ${cls}"><h3>${label} · ${ps.length}/${m.cfg.perTeam}</h3>${ps.map((p) => `<div class="hn-p ${p.pid === me.pid ? 'me' : ''}"><span>${esc(p.name)}${p.pid === m.host ? ' ★' : ''}</span><small>${esc(p.weapon || '')}</small></div>`).join('')}${Array.from({ length: Math.max(0, m.cfg.perTeam - ps.length) }, () => '<div class="hn-empty">BOT</div>').join('')}</div>`; };
      const addr = session.host?.lanInfo?.url;
      body.innerHTML = `
        <div class="hn-row"><span class="hn-note">${session.via === 'lan' ? 'WI-FI ROOM' : 'ROOM CODE'}</span><span class="hn-code">${esc(session.via === 'lan' && !isHost ? 'WI-FI' : session.code || m.code)}</span><span class="hn-ping" data-ping></span></div>
        ${addr ? `<div class="hn-note">Players without the app: open <b style="color:#f0d38f">${esc(addr)}</b> on the same Wi-Fi.</div>` : ''}
        <div class="hn-teams">${col('A', 'a', 'TEAM A')}${col('B', 'b', 'TEAM B')}</div>
        <div class="hn-row">
          <button class="hn-btn" data-act="team-a">Join team A</button><button class="hn-btn" data-act="team-b">Join team B</button>
          ${isHost ? `<button class="hn-btn" data-act="size" data-size="${m.cfg.perTeam === 5 ? 4 : 5}">${m.cfg.perTeam} V ${m.cfg.perTeam}</button>` : ''}
          <span style="flex:1"></span>
          <button class="hn-btn" data-act="leave">Leave</button>
          ${m.state === 'lobby' ? '<span class="hn-count"><span>Match starts in</span> <b data-count></b></span>' : '<span class="hn-count"><span>Match in progress</span></span>'}
        </div>
        <div class="hn-note">Empty places are filled with bots. The match starts at once when the room is full.</div>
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
    lost(byHost) { const wasPlaying = game()?.playing; leave().then(() => { this.open(); this.error(byHost ? 'THE HOST CLOSED THE ROOM' : 'CONNECTION TO THE HOST WAS LOST'); }); if (wasPlaying) game().leave(); },
    switchMap(map) {
      try { localStorage.setItem('hof.map', map); } catch (_) { /* ignore */ }
      const u = new URL(location.href); u.searchParams.set('map', map);
      if (session.via === 'online') u.searchParams.set('join', session.code); else u.searchParams.set('lanjoin', session.code);
      location.href = u.href;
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
      if (name === 'host-online') { ui.renderRoom(); await hostRoom('online', ui); ui.renderRoom(); }
      else if (name === 'join-online') { const code = $('[data-code]', root).value; if (code.trim().length < 5) return ui.error('ENTER THE 5-LETTER CODE'); ui.error('CONNECTING…'); await joinOnline(code, ui); ui.renderRoom(); }
      else if (name === 'host-lan') { ui.renderRoom(); await hostRoom('lan', ui); ui.renderRoom(); }
      else if (name === 'join-lan') { const a = $('[data-addr]', root).value.trim(); if (!a) return; ui.error('CONNECTING…'); await joinLan(a.includes(':') ? a : a + ':' + LAN_PORT, ui); ui.renderRoom(); }
      else if (name === 'join-served') { ui.error('CONNECTING…'); await joinLan(location.host, ui); ui.renderRoom(); }
      else if (name === 'team-a' || name === 'team-b') session.client?.team(name === 'team-a' ? 'A' : 'B');
      else if (name === 'size') session.client?.send({ t: 'cfg', perTeam: Number(el.dataset.size) });
      else if (name === 'leave') { await leave(); ui.last = null; ui.tab(view); }
    } catch (e) { console.warn('net', e); await leave(); ui.last = null; ui.tab(view); err(e); }
  }

  // The lobby button is styled by the same sheet, so it goes in as soon as the button does.
  let sheet = null;
  function styles() { if (!sheet) { sheet = document.createElement('style'); sheet.textContent = css; document.head.appendChild(sheet); } }

  function build() {
    if (root) return;
    styles();
    root = document.createElement('div'); root.id = 'hofNet'; root.hidden = true;
    root.innerHTML = `<div class="hn-box" role="dialog" aria-label="Multiplayer"><div class="hn-top"><h2>MULTIPLAYER</h2><span class="hn-ping"></span><button class="hn-x" data-act="close" aria-label="Close">×</button></div>
      <div class="hn-tabs"><button class="hn-tab" data-tab="online">Online</button><button class="hn-tab" data-tab="wifi">Wi-Fi</button></div><div class="hn-body"></div></div>`;
    document.body.appendChild(root);
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { if (!session.client) ui.tab(t.dataset.tab); return; }
      const j = e.target.closest('[data-join]');
      if (j) { if (!j.dataset.addr) { const c = $('[data-code]', root); if (c) c.value = j.dataset.join; act('join-online'); } return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'close') { ui.hide(); return; }
      act(a.dataset.act, a);
    });
    root.addEventListener('click', (e) => { const j = e.target.closest('[data-join][data-addr]'); if (j && j.dataset.addr) { ui.error('CONNECTING…'); joinLan(j.dataset.addr, ui).then(() => ui.renderRoom()).catch(() => ui.error('COULD NOT REACH THE HOST')); } });
  }

  // Lobby entry point next to START.
  function mountButton() {
    const col = document.querySelector('#h25Lobby .h25-colR'), start = col && col.querySelector('[data-start]');
    if (!col || !start) return false;
    styles();
    if (!col.querySelector('[data-net-open]')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'h25-online'; b.dataset.netOpen = '';
      b.innerHTML = '<span>PLAY ONLINE</span><small>ONLINE · WI-FI · UP TO 5 V 5</small>';
      b.addEventListener('click', () => ui.open());
      col.insertBefore(b, col.querySelector('.h25-sum') || start);
    }
    return true;
  }

  function boot() {
    try { me.name = localStorage.getItem('hof.net.name') || ''; } catch (_) { /* ignore */ }
    const tries = setInterval(() => { if (mountButton()) clearInterval(tries); }, 500);
    setInterval(() => ui.count(), 250);
    setInterval(mountButton, 3000);
    const q = new URLSearchParams(location.search);
    const auto = q.get('join'), lanAuto = q.get('lanjoin') || (servedByLanHost() ? location.host : null);
    if (auto || lanAuto) {
      const wait = setInterval(() => {
        if (!game()?.ready) return; clearInterval(wait);
        ui.open(auto ? 'online' : 'wifi'); ui.error('CONNECTING…');
        (auto ? joinOnline(auto, ui) : joinLan(lanAuto, ui)).then(() => ui.renderRoom()).catch(() => ui.error('COULD NOT REACH THE HOST'));
      }, 500);
    }
  }

  window.hofNet = { Host, open: (t) => ui.open(t), host: (via, n) => hostRoom(via, ui, n), join: (c) => joinOnline(c, ui), joinLan: (a) => joinLan(a, ui), leave, session, me, directory, PROTO };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})();
