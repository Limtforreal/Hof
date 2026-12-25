// v373: the Winter Event map (ends by itself, own rooms, own look, nobody walled in) and the Reaper pack in the store.
const __CUR = require('./current-build.cjs');
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const src = read('src/' + __CUR.runtimeFile), gate = read('src/hof-gate-1.0.js'), net = read('src/hof-net-1.0.js');
const slice = (name) => { const a = src.indexOf(`modules['${name}']=`), z = src.indexOf('\n})();', a) + 6; assert(a >= 0 && z > a, name); return src.slice(a, z); };

// Open until the last minute of January in Cairo. A saved choice falls back to the everyday Harbor afterwards.
const open = (at) => vm.runInNewContext('(' + gate.match(/window\.hofWinter = (.*);/)[1] + ')()', { Date: Object.assign(function () {}, { now: () => at, UTC: Date.UTC }) });
assert(open(Date.UTC(2026, 11, 25)) && open(Date.UTC(2027, 0, 31, 21, 59))); assert(!open(Date.UTC(2027, 0, 31, 22)));
const graphics = (stored, winter) => { const modules = {}; vm.runInNewContext(slice('graphics.js'), { modules, URLSearchParams, location: { search: '' }, localStorage: { getItem: (k) => (k === 'hof.map' ? stored : null) }, console, hofWinter: () => winter }); return modules['graphics.js']; };
const on = graphics('harborwinter', true), off = graphics('harborwinter', false);
assert.deepEqual([on.MAPID373, on.MAP300, on.WINTER373], ['harborwinter', 'harbor', true]);
assert.deepEqual([off.MAPID373, off.MAP300, off.WINTER373], ['harbor', 'harbor', false]);
assert.deepEqual([graphics('harbor', true).WINTER373, graphics('endgame', true).WINTER373], [false, false]);

// Older games neither see winter rooms nor get into one.
{
  const sb = { console, performance: { now: () => 0 }, setInterval: () => 0, setTimeout: () => 0, clearInterval() {}, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} }, location: { port: '', protocol: 'https:', href: 'https://x/', search: '' }, document: { readyState: 'loading', addEventListener() {} }, URLSearchParams, hofGame: { map: () => 'harborwinter', botState: () => null }, crypto: require('crypto').webcrypto };
  sb.window = sb; vm.runInNewContext(net, sb); const { Host, PROTO } = sb.hofNet;
  const knock = (map, hello) => { const h = new Host({ code: 'AAAAA', via: 'test', roomName: 'R', perTeam: 5, map }); h.cfg.map = map; const p = { open: true, kind: 'rtc', got: [], send(m) { this.got.push(m); }, close() {} }; h.attach(p); p.onmessage({ t: 'hello', v: PROTO, pid: 'p1', name: 'P', weapon: 'ak47', ...hello }); return p.got.some((m) => m.t === 'refused'); };
  assert.deepEqual([knock('harborwinter', {}), knock('harborwinter', { w: 1 }), knock('harbor', {})], [true, false, false]);
}

// Every piece of shader text the winter look replaces is still in the game.
{
  const missing = [], modules = {}, winter = slice('winter373.js');
  vm.runInNewContext(winter, { modules, console: { warn: (...a) => missing.push(a.join(' ')) }, TextDecoder, DataView, Uint8Array, Uint16Array, Int16Array, Uint32Array, Float32Array, Int8Array });
  const M = modules['winter373.js'], rest = src.replace(winter, ''); M.sky(rest); M.sea(rest); M.swell(rest); assert.deepEqual(missing, []);
  const f = fs.readFileSync(path.join(root, 'assets/models/winter/harbor_v373.bin')), data = M.unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.length));
  assert(data.bulbs.length > 4000 && data.wires.length % 6 === 0);
  // Santa crosses both ways, and the sky is empty between two rides.
  const seen = new Set(); let empty = 0; for (let t = 0; t < 400; t += 1) { const a = M.santaAt(t); if (a) { assert(a.u >= 0 && a.u <= 1 && a.fade >= 0 && a.fade <= 1); seen.add(a.side); } else empty++; }
  assert(seen.size === 2 && empty > 40);
}

// The decorations leave every spawn free and every place on the ground within reach.
{
  const world = (WINTER373) => { const modules = { 'graphics.js': { MAP300: 'harbor', WINTER373 } }; vm.runInNewContext(slice('world.js'), { modules }); return modules['world.js']; };
  const w = world(true), h = world(false); assert(w.objects.length > h.objects.length && !h.objects.some((o) => o.prop === 'tree'));
  for (const team of ['blue', 'red']) for (const [x, z] of w.spawns[team]) assert(!w.blocked(x, z, 0, .8), `spawn ${team} ${x},${z}`);
  const [bx, bz] = w.spawns.blue[0]; let nodes = 0, lost = [];
  for (let x = -32; x <= 32; x += 4) for (let z = -28; z <= 28; z += 4) if (!w.blocked(x, z, 0, .55) && h.path(bx, bz, x, z).length) { nodes++; if (!w.path(bx, bz, x, z).length) lost.push([x, z]); }
  assert(nodes > 90, 'nodes ' + nodes); assert.deepEqual(lost, []);
}

// The Reaper pack: 20,000 coins for the operator and the STG at Base. The gun's wheel keeps its price per spin.
{
  const W = require('../src/hof-wallet-1.0.js'), pack = W.PACKS.reaper;
  const store = (v) => { const m = new Map([[W.KEY, JSON.stringify(v)]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, x) => m.set(k, String(x)) }; };
  assert.equal(pack.cost, 20000);
  const poor = W.create(store({ v: 1, e: 19999, s: 0, own: [], wh: {} })); assert.deepEqual([poor.buy('reaper').reason, poor.balance(), poor.owns('o:reaper'), poor.buy('nothing').reason], ['coins', 19999, false, 'pack']);
  const s = store({ v: 1, e: 60000, s: 0, own: [], wh: { solstice: ['c:500'] } }), w = W.create(s, { random: () => .5 }), before = w.cost('solstice');
  assert.deepEqual({ ...w.buy('reaper') }, { ok: true, cost: 20000 });
  assert.deepEqual([w.balance(), w.owns('o:reaper'), w.owns('stg_solstice'), w.level('stg_solstice'), w.parts('stg_solstice')], [40000, true, true, 1, 0]);
  assert.equal(w.cost('solstice'), before, 'the wheel costs what it did'); assert(!w.left('solstice').some((p) => p.ref === 'stg_solstice'), 'the gun is not won twice');
  assert.deepEqual([w.buy('reaper').reason, w.balance()], ['owned', 40000]);
  // It is sold with the Winter Event; afterwards nothing can be bought and nothing bought is lost.
  assert.equal(pack.event, true); const wallet = read('src/hof-wallet-1.0.js'), page = { ...globalThis, localStorage: store({ v: 1, e: 60000, s: 0, own: [], wh: {} }), hofWinter: () => false, dispatchEvent() {}, CustomEvent: class {} }; page.window = page;
  vm.runInNewContext(wallet, page); assert.deepEqual([page.hofWallet.buy('reaper').reason, page.hofWallet.balance()], ['over', 60000]); page.hofWinter = () => true; assert(page.hofWallet.buy('reaper').ok);
  page.hofWinter = () => false; assert(page.hofWallet.owns('o:reaper'));
  const again = W.create(s); assert.deepEqual([again.owns('o:reaper'), again.cost('solstice')], [true, before], 'still there after a reload');
  while (again.left('solstice').length) assert(again.spin('solstice').ok); assert.equal(again.parts('stg_solstice'), W.LEVELS.stg_solstice - 1, 'the wheel still gives every part');
  // Won on the wheel first: the same price, and nothing is counted as free.
  const had = W.create(store({ v: 1, e: 20000, s: 0, own: ['stg_solstice'], wh: { solstice: ['w:stg_solstice'] } })), cost = had.cost('solstice'); assert(had.buy('reaper').ok); assert.equal(had.cost('solstice'), cost);
}
console.log('PASS Winter Event and Reaper pack');
