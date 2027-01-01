// Online matches hold real players only. Public ones: short lobby once two are there, up to 5 v 5, relay fallback wired. The host sets up a private or Wi-Fi room.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const net = fs.readFileSync(path.join(__dirname, '../src/hof-net-1.0.js'), 'utf8');
let now = 0;
const sandbox = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' },
  document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'bday', botState: () => null } };
sandbox.window = sandbox;
vm.runInNewContext(net, sandbox);
const { Host, PROTO } = sandbox.hofNet;
const peer = () => { const p = { open: true, kind: 'loop', got: [], send(m) { p.got.push(m); }, close() {} }; return p; };
const join = (h, i) => { const p = peer(); h.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p' + i, name: 'P' + i }); return p; };
let n = 0;
{
  now = 0; const h = new Host({ code: 'AAAAA', via: 'online', bots: true, roomName: 'PUBLIC MATCH', perTeam: 5, pub: true }); h.hostPid = 'p0';
  const a = join(h, 0);
  assert.equal(h.isPub, true); assert.ok(a.got.find((m) => m.t === 'room').pub, 'roster says public'); n++;
  a.onmessage({ t: 'cfg', perTeam: 4 }); assert.equal(h.cfg.perTeam, 5, 'public matches stay 5 v 5'); n++;
  now = 90000; a.heard = now; h.tick(); assert.equal(h.state, 'lobby', 'nobody plays alone'); n++;
  const b = join(h, 1); h.players.get('p1').team = h.players.get('p0').team;
  const go = (ms) => { for (const end = now + ms; now < end;) { now += 1000; for (const p of h.players.values()) p.peer.heard = now; h.tick(); } };
  go(19000); assert.equal(h.state, 'lobby'); go(1000); assert.equal(h.state, 'match', '20 s after the second player'); n++;
  assert.deepEqual([...h.players.values()].map((p) => p.team).sort(), ['A', 'B'], '1 v 1, not two on one side'); n++;
  assert.ok([...h.players.values()].every((p) => !p.bot), 'no bots online'); n++;
  b.onclose(); assert.equal(h.players.size, 1, 'nobody replaces who left'); go(44000); assert.equal(h.state, 'match', 'time to come back'); go(3000); assert.equal(h.state, 'ended', 'over when they do not'); n++;
}
{
  // The panel: only the host, only what makes sense, and never fewer places than players.
  now = 0; const asked = []; sandbox.hofRestart = (o) => { asked.push(o.map); sandbox.hofGame.map = () => o.map; };
  const h = new Host({ code: 'BBBBB', via: 'wifi', roomName: 'R', perTeam: 5 }); h.hostPid = 'p0'; const a = join(h, 0), b = join(h, 1), c = join(h, 2), set = (p, m) => p.onmessage({ t: 'cfg', ...m });
  set(b, { bots: true, perTeam: 2 }); assert.deepEqual([h.cfg.bots, h.cfg.perTeam], [false, 5], 'guests change nothing'); n++;
  set(a, { perTeam: 1 }); assert.equal(h.cfg.perTeam, 5, 'three players do not fit in 1 v 1'); n++;
  c.onclose(); set(a, { perTeam: 1 }); set(a, { map: 'harbor' }); set(a, { mode: 'gungame' }); set(a, { mode: 'toString' }); set(a, { bots: 'yes' });
  assert.deepEqual([h.cfg.perTeam, h.cfg.mode, h.cfg.map, h.cfg.bots, asked.join()], [1, 'gungame', 'harbor', false, 'harbor']); n++;
  a.onmessage({ t: 'go' }); h.tick(); assert.equal(h.state, 'match'); assert.equal(h.players.size, 2, 'Wi-Fi without bots'); n++;
  { const e = new Host({ code: 'EEEEE', via: 'wifi', roomName: 'R', perTeam: 5 }); e.hostPid = 'p0'; const y = join(e, 0), now = () => e.cfg.map + ' ' + e.cfg.mode, seen = [];
    for (const m of [{ map: 'bday' }, { mode: 'gungame' }, { map: 'harbor' }, { mode: 'rush' }, { mode: 'assault' }]) { set(y, m); seen.push(now()); }
    assert.deepEqual(seen, ['bday assault', 'bday assault', 'harbor tdm', 'harbor rush', 'bday assault'], 'B-Day is the event, and the event is on B-Day'); n++; }
  const w = new Host({ code: 'CCCCC', via: 'wifi', roomName: 'R', perTeam: 5 }); w.hostPid = 'p0'; const x = join(w, 0);
  x.onmessage({ t: 'go' }); w.tick(); assert.equal(w.state, 'lobby', 'alone and without bots there is no match'); n++;
  set(x, { bots: true }); set(x, { perTeam: 3 }); x.onmessage({ t: 'go' }); w.tick(); assert.deepEqual([w.state, w.players.size], ['match', 6], 'Wi-Fi with bots, 3 v 3'); n++;
  const o = new Host({ code: 'DDDDD', via: 'online', roomName: 'R', perTeam: 5 }); o.hostPid = 'p0'; set(join(o, 0), { bots: true }); assert.equal(o.cfg.bots, false, 'never online'); n++;
}
for (const k of ['quickMatch', 'relayPeer', 'iceQueue', 'mergeLonely', "k: 'relay'", 'RTC_WAIT']) { assert.ok(net.includes(k), k); n++; }
assert.match(net, /st === 'disconnected'\) blip = setTimeout/, 'short network blips do not drop the player'); n++;
assert.match(net, /if \(pub\) quickMatch\(this/, 'public players are sent to a new match when the host goes'); n++;
console.log('net matchmaking: ' + n + ' checks passed');
