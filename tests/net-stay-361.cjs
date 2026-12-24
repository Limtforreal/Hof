// Matches outlive a broken line and a host that leaves; Wi-Fi rooms wait for company; everything needed offline is listed.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const net = read('src/hof-net-1.0.js'), game = read('src/aegis-2.4.6.js');
let now = 0, n = 0; const timers = [];
const sb = { console, crypto: require('crypto').webcrypto, performance: { now: () => now }, setInterval: () => 0, clearInterval() {}, clearTimeout() {}, setTimeout: (f, ms) => timers.push({ f, at: now + (ms || 0) }),
  localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' },
  document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'endgame', botState: () => null } };
sb.window = sb; vm.runInNewContext(net, sb);
const later = (ms) => { now += ms; for (const t of timers.splice(0)) if (t.at <= now) t.f(); else timers.push(t); };
const { Host, PROTO } = sb.hofNet;
const peer = (kind = 'rtc') => { const p = { open: true, kind, got: [], shut: 0, send(m) { p.got.push(m); }, close() { p.open = false; p.shut++; } }; return p; };
const join = (h, i, more) => { const p = peer(); h.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p' + i, name: 'P' + i, weapon: 'ak47', ...more }); return p; };
const real = (h) => [...h.players.values()].filter((p) => !p.bot), bots = (h) => h.players.size - real(h).length;
const heard = (...ps) => ps.forEach((p) => p.onmessage({ t: 'st', s: { x: 0, z: 0 } }));

// A player whose line broke comes back over a new one: same side, kills and health, and the old line cannot throw them out.
let h = new Host({ code: 'AAAAA', via: 'test', roomName: 'R', perTeam: 5 }); h.hostPid = 'p0';
const a = join(h, 0), b = join(h, 1), side = h.players.get('p1').team; h.startAt = 0; h.tick();
assert.equal(h.state, 'match'); Object.assign(h.players.get('p1'), { k: 4, d: 2, run: 3 });
const b2 = join(h, 1, { live: 62 }); b.onclose?.();
{ const p = h.players.get('p1'); assert.deepEqual([p.team, p.k, p.d, p.run, p.hp, p.alive, p.peer === b2], [side, 4, 2, 3, 62, true, true], 'back before the old line was noticed'); n++; }
b2.onclose(); assert.equal(real(h).length, 1); assert.equal(h.players.size, 10, 'a bot fills in'); n++;
const b3 = join(h, 1); { const p = h.players.get('p1'); assert.deepEqual([p.team, p.k, p.d, h.players.size, p.alive], [side, 4, 2, 10, false], 'back later, to the same seat'); n++; }

// A player who fell silent goes after a while; a host that slept itself blames nobody.
h.tick(); for (let i = 0; i < 13; i++) { now += 1000; heard(a); h.tick(); } assert.ok(b3.shut && !h.players.has('p1') && h.players.has('p0'), 'silent player dropped'); n++;
const c = join(h, 2); h.tick(); now += 60000; h.tick(); assert.ok(h.players.has('p2') && !c.shut, 'nobody dropped after a nap'); n++;

// The host leaves: it says so, and another player goes on with the match as it stood.
const crew = c.got.find((m) => m.t === 'start').players.map((p) => ({ ...p })); crew.find((p) => p.pid === 'p2').k = 5;
h.close(); h.close(); assert.equal(c.got.filter((m) => m.t === 'closed').length, 1, 'the others are told, once'); n++;
const g = new Host({ code: 'AAAAA', via: 'test', roomName: 'R', perTeam: 5, epoch: 1, resume: { match: true, id: 'M', cfg: { ...h.cfg }, score: { A: 21, B: 17 }, elapsed: 120, gone: 'p0', crew } }); g.hostPid = 'p2';
const was = bots(g); assert.equal(was, crew.filter((p) => p.bot).length); assert.equal(g.state, 'match');
const c2 = join(g, 2, { live: 80 }), start = c2.got.find((m) => m.t === 'start');
assert.deepEqual([start.id, start.score.A, start.score.B, Math.round(start.elapsed), g.players.get('p2').k, g.players.get('p2').hp], ['M', 21, 17, 120, 5, 80], 'same match, score, clock and kills'); n++;
later(6000); assert.equal(g.players.size, 10, 'bots take the places of those who did not come back'); n++;
{ let left = 0; g.onReplaced = () => left++; g.onSignal({ k: 'hosting', host: 'px', e: 0 }); assert.equal(left, 0, 'an older host is not followed'); g.onSignal({ k: 'hosting', host: 'px', e: 2 }); assert.equal(left, 1, 'a newer one is'); n++; }

// A Wi-Fi room opens by itself and waits: its clock starts with the second player and stops when they leave.
const w = new Host({ code: 'BBBBB', via: 'wifi', roomName: 'R', perTeam: 5 }); w.hostPid = 'p0';
const w0 = join(w, 0); now += 90000; w.players.get('p0').peer.heard = now; w.tick(); assert.equal(w.state, 'lobby', 'nobody plays alone here'); assert.equal(w0.got.filter((m) => m.t === 'room').pop().startIn, null); n++;
const w1 = join(w, 1); assert.equal(w0.got.filter((m) => m.t === 'room').pop().startIn, 20); w1.onclose(); assert.equal(w0.got.filter((m) => m.t === 'room').pop().startIn, null); n++;
join(w, 1); for (let i = 0; i < 20; i++) { now += 1000; for (const p of real(w)) p.peer.heard = now; w.tick(); } assert.equal(w.state, 'match', 'starts 20 s after the second player'); n++;

// Positions go to everybody on the relay in one message.
{ const r = [peer('relay'), peer('relay')], sent = []; const k = new Host({ code: 'CCCCC', via: 'test', roomName: 'R', perTeam: 5 }); k.sig = { relay: (m) => sent.push(m), send() {}, close() {} };
  r.forEach((p, i) => { k.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'r' + i, name: 'R' }); }); now += 500; k.cast({ t: 'snap', p: {} }, null, true);
  assert.equal(sent.length, 1); assert.equal(sent[0].to, '*'); assert.ok(r.every((p) => !p.got.some((m) => m.t === 'snap'))); n++; }

// The game keeps the match on the screen while the line is mended, and drops a deployment whose room is gone.
assert.match(game, /resume:netResume233,live:/); assert.match(game, /if\(net233!==mine\)\{\$\('deploy'\)\.disabled=false;return;\}/); n++;

// Offline: every listed file exists; every gun, sight, attachment, camo, reload and sound is listed; no desktop 4K textures.
const L = JSON.parse(read('src/offline.json')), all = [...L.all, ...L.low, ...L.high, ...L.pc], plain = new Set(all.map((u) => u.split('?')[0]));
assert.deepEqual([...plain].filter((f) => !fs.existsSync(path.join(root, f))), [], 'offline list: these files are gone, update src/offline.json'); n++;
assert.ok(!all.some((u) => u.includes('4k/')), 'no 4K textures'); assert.equal(new Set(all).size, all.length, 'no file twice'); n++;
const must = new Set(L.all.map((u) => u.split('?')[0]));
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])).filter((f) => /\.(glb|json|webp|jpg|png|mp3)$/.test(f));
for (const d of ['assets/models/weapons', 'assets/models/optics', 'assets/models/attachments', 'assets/models/charms', 'assets/models/support', 'assets/models/hands/reload_v339', 'assets/textures/camos370', 'assets/textures/weapons_v370', 'assets/audio']) assert.deepEqual(walk(d).filter((f) => !must.has(f)), [], 'not kept for offline play, add to src/offline.json'); n++;
assert.ok(read('sw.js').includes('./src/offline.json?v=') && read('src/hof-gate-1.0.js').includes(read('sw.js').match(/offline\.json\?v=\d+/)[0]), 'list asked for as cached'); n++;
console.log('net stay: ' + n + ' checks passed');
