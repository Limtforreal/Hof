// Air Assault (4.19): the flight, the edges of the sky, the guns, the bots in the air, the rockets, and what online rooms allow.
const fs = require('fs'), assert = require('assert/strict'), vm = require('vm'), root = __dirname + '/..', read = f => fs.readFileSync(root + '/' + f, 'utf8');
const js = read('src/aegis-2.4.6.js'), net = read('src/hof-net-1.0.js'), html = read('index.html');
const i = js.indexOf("modules['event419.js']="), E = vm.runInNewContext('const modules={};' + js.slice(i, js.indexOf('\n})();', i) + 6) + ";modules['event419.js']"), { PLANE, AIR, ROCKET } = E;
const run = (f, s, step) => { for (let t = 0; t < s; t += 1 / 60) step(f, t); return f; };

// The way in: over the sea or the ridge, straight at the city, both teams far apart when the fight opens.
for (const [side, sign] of [['A', -1], ['B', 1]]) for (let n = 0; n < 5; n++) { const f = E.spawn(side, n); assert(Math.sign(f.x) === sign); run(f, AIR.intro - AIR.hold, f => E.glide(f, 1 / 60)); assert(Math.abs(f.x) > 60 && Math.abs(f.x) < AIR.wide[0], side + n + ' ' + f.x); }
const wedge = Array.from({ length: 5 }, (_, n) => E.spawn('A', n)); for (const a of wedge) for (const b of wedge) assert(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 12, 'nobody spawns inside another');

// The stick: the nose comes to the aim quickly and does not swing past it; the wings bank into the turn and level out.
{ const f = { ...E.spawn('A', 0), x: 0, z: 0, yaw: 0 }; let far = 0; run(f, 3, f => { E.fly(f, 1, 0, 0, 1 / 60); far = Math.max(far, f.yaw); }); assert(Math.abs(f.yaw - 1) < .03 && far < 1.06, 'settles ' + f.yaw + ' ' + far); assert(Math.abs(f.roll) < .09);
  const g = E.spawn('A', 0); g.yaw = 0; run(g, .5, f => E.fly(f, 2, 0, 0, 1 / 60)); assert(g.roll > .5, 'banks'); }
{ const a = run({ ...E.spawn('A', 0), yaw: 0 }, 2, f => E.fly(f, 1.5, .3, .5, 1 / 60)), b = { ...E.spawn('A', 0), yaw: 0 }; for (let t = 0; t < 2; t += 1 / 30) E.fly(b, 1.5, .3, .5, 1 / 30); assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 3, 'the same at 30 frames a second'); }
{ const at = t => run({ ...E.spawn('A', 0) }, 5, f => E.fly(f, f.yaw, 0, t, 1 / 60)).speed; assert(at(1) > at(0) && at(0) > at(-1)); }

// Whatever the pilot does the plane stays over the map: not into the roofs, not out of the sky, not over the horizon.
for (const [yaw, pitch] of [[0, -1.4], [1.5, 1.4], [-2, -1], [3, .2], [.7, -1.4]]) { const f = { ...E.spawn('A', 0), x: 0, z: 0, y: 50 }, a = { yaw, pitch }; run(f, 40, f => { a.pitch = pitch; E.keep(f, a, 1 / 60); E.fly(f, a.yaw, a.pitch, 1, 1 / 60); assert(f.y > 24 && f.y < 98 && Math.abs(f.x) < 175 && Math.abs(f.z) < 155, [yaw, pitch, f.x, f.y, f.z].map(n => n.toFixed(1)).join()); }); }

// Manoeuvres: from any height they end on time, level, inside the sky, at any frame rate; then the plane needs a rest.
for (const y of [30, 50, 70, 90]) for (const kind of ['roll', 'loop', 'turn']) for (const side of [1, -1]) { const go = fps => { const f = { ...E.spawn('A', 0), x: 0, z: 0, y, yaw: .3 }; assert(E.stunt(f, kind, side) && !E.stunt(f, kind, side), 'one at a time'); let t = 0, sure = 0; do { const a = { yaw: .3, pitch: 0 }; E.keep(f, a, 1 / fps); E.fly(f, a.yaw, a.pitch, 0, 1 / fps); t += 1 / fps; if (E.evading(f)) sure++; assert(f.y > 24 && f.y < 100, [kind, y, f.y].join()); } while (f.stunt && t < 9);
    assert(Math.abs(t - E.STUNT[kind].t) < .06 && sure > t * fps * .8 && !E.evading(f) && f.rest > 3 && !E.stunt(f, kind), kind + ' ' + t); return f; }, f = go(60), g = go(30);
  assert(Math.hypot(f.x - g.x, f.y - g.y, f.z - g.z) < 2.5, kind + ' the same at 30 frames a second'); assert(Math.abs(E.wrap(f.yaw - (kind === 'turn' ? .3 + Math.PI : .3))) < .05, kind + ' ends facing ' + f.yaw);
  if (kind === 'roll') { const s = Math.cos(.3) * f.x - Math.sin(.3) * f.z; assert(s * side > 7, 'a roll slips to its side ' + s); } }
{ const f = { yaw: 3, pitch: .1 }, a = { yaw: -2, pitch: -2 }; E.lead(f, a); assert(Math.abs(E.wrap(a.yaw - 3) - E.LEAD[0]) < 1e-9 && Math.abs(a.pitch - (.1 - E.LEAD[1])) < 1e-9, 'the eyes lead the nose by so much'); }
assert(E.pilot.hit(60, true) < E.pilot.hit(60, false) * .3, 'a manoeuvre shakes them off');
// Seen by others: the plane leans into its turn (4.20 leaned the wrong way) and goes round with the same numbers online.
assert(/m\.rotation\.set\(-f\.pitch-\(f\.over\|\|0\),f\.yaw\+Math\.PI,-\(f\.roll\|\|0\)/.test(js), 'lean'); assert(/f\.over=st\.o\|\|0;f\.spin=st\.s\|\|0/.test(js));
// The buttons exist, can be moved, and are only there in the air; B-Day is the event and nothing else, in the menu and in the match.
for (const id of ['airRoll', 'airLoop', 'airTurn']) { assert(html.includes(`id="${id}"`), id); assert(read('src/hof-hudedit-1.0.js').includes(`'${id}'`), id); } assert(!/airNose/.test(js + html + read('src/hof-ui-2.5.0.css')));
const menu = read('src/hof-ui-2.5.0.js'), onMap = (map, pick) => [vm.runInNewContext(js.match(/const lobbyMode422=[^\n]*/)[0] + ';lobbyMode422()', { modules: { 'graphics.js': { MAPID373: map } }, selectedLobbyMode: pick }),
  vm.runInNewContext(menu.match(/const offered = [^\n]*/)[0] + menu.match(/const mode = [^\n]*/)[0] + ';mode()[0]', { MODES: [['tdm'], ['rush'], ['assault']], MODE_KEY: 'k', store: { get: () => pick }, currentMap: () => ({ id: map }) })].join();
assert.deepEqual([onMap('bday', 'tdm'), onMap('bday', 'assault'), onMap('harbor', 'assault'), onMap('harbor', 'rush'), onMap('harborwinter', 'assault')], ['assault,assault', 'assault,assault', 'tdm,tdm', 'rush,rush', 'tdm,tdm']);
// Under the canopy both hands are on the risers: no gun, no grenade, no reload, and bots leave you alone.
for (const f of ['swapWeapon342', 'throwFrag342', 'reload', 'inspectWeapon']) assert(/hanging422\(\)/.test(js.match(new RegExp('function ' + f + '\\([^\n]*'))[0]), f);
assert(/hanging422\(\)\)\{trigger=shotQueued=aim=false/.test(js) && /playerAlive=respawn===0&&!up419\(\)/.test(js));

// Guns: at the crosshair near the nose, no further than they turn; the nearest plane on the line is hit.
{ const f = { yaw: 0, pitch: 0 }, near = E.guns(f, .1, 0), wide = E.guns(f, 2, 0), ang = d => Math.acos(-d.z); assert(Math.abs(ang(near) - .1) < 1e-6); assert(ang(wide) <= PLANE.cone + .02 && Math.abs(Math.hypot(wide.x, wide.y, wide.z) - 1) < 1e-9);
  const o = { x: 0, y: 40, z: 0 }, d = { x: 0, y: 0, z: -1 }; assert.equal(E.sight(o, d, [{ id: 2, x: 0, y: 40, z: -90 }, { id: 1, x: 1.5, y: 41, z: -50 }]).t.id, 1); assert.equal(E.sight(o, d, [{ x: 0, y: 40, z: 50 }, { x: 9, y: 40, z: -50 }, { x: 0, y: 40, z: -400 }]), null); }

// Bots: five against five, seeded. They hunt, hit and miss, and the fight is neither over at once nor endless.
{ let n = 7; const rand = () => (n = n * 16807 % 2147483647) / 2147483647, all = []; for (const s of ['A', 'B']) for (let k = 0; k < 5; k++) all.push({ s, f: E.spawn(s, k), m: {}, hp: PLANE.hp, cool: 0 }); let down = [], tricks = 0;
  for (let t = AIR.intro; t < AIR.end; t += 1 / 30) { for (const p of all) { if (p.hp <= 0) continue; const foe = all.filter(q => q.s !== p.s && q.hp > 0).sort((a, b) => Math.hypot(a.f.x - p.f.x, a.f.z - p.f.z) - Math.hypot(b.f.x - p.f.x, b.f.z - p.f.z))[0], a = E.pilot(p.m, p.f, foe?.f, 1 / 30, rand); if (a.stunt && E.stunt(p.f, a.stunt, rand() < .5 ? 1 : -1)) tricks++; E.keep(p.f, a, 1 / 30); E.fly(p.f, a.yaw, a.pitch, a.throttle, 1 / 30); assert(p.f.y > 24 && p.f.y < 100); p.cool -= 1 / 30; if (a.fire && p.cool <= 0) { p.cool = .14; if (rand() < E.pilot.hit(a.d, E.evading(foe.f))) { foe.hp -= PLANE.dmg; foe.m.hit = rand() < .2; if (foe.hp <= 0) down.push(t); } } } }
  assert(down.length >= 3 && down[0] > 12, 'planes lost: ' + down.map(t => t.toFixed(0))); assert(tricks > 0, 'bots use the manoeuvres'); console.log('bots lost', down.map(t => t.toFixed(0)).join(), 'manoeuvres', tricks); }

// The parachute: from anywhere in the sky everyone comes down on the own side, on open ground, in reasonable time.
{ const spots = []; for (let x = -34; x <= 34; x += 2) for (let z = -24; z <= 24; z += 2) spots.push([x, z]);
  for (const [side, sign] of [['A', -1], ['B', 1]]) for (const [x, z, sx] of [[-110, 80, 0], [110, -80, 1], [0, 0, 0], [sign * -120, 0, -sign]]) { const o = { x, y: 45, z }, home = E.homes(spots, side); let t = 0; while (!E.descend(o, home, sx, 0, () => 0, 1 / 60) && t < 60) t += 1 / 60; assert(t < 26 && sign * o.x >= AIR.home - 1.3 && o.y === 0, [side, x, o.x, t].join()); } }

// A team comes down along its whole side, not in one heap, and the canopy opens after a moment, swings and comes to rest.
{ const spots = []; for (let x = -34; x <= 34; x += 2) for (let z = -24; z <= 24; z += 2) spots.push([x, z]); const down = [0, 1, 2, 3, 4].map(n => { const home = E.homes(spots, 'A'), o = { x: 0, y: 55, z: 0, vx: 20, mark: E.mark(home, 'A', n) }; while (!E.descend(o, home, 0, 0, () => 0, 1 / 60)); return o; });
  for (const a of down) for (const b of down) assert(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 6, 'apart'); assert(Math.max(...down.map(o => o.z)) - Math.min(...down.map(o => o.z)) > 30, 'from north to south');
  assert(!E.hang(.3, 1, 40).on && E.hang(1.2, 1, 40).wide < .8 && Math.abs(E.hang(9, 1, 40).wide - 1) < .05); const lean = Array.from({ length: 200 }, (_, k) => Math.abs(E.hang(k / 20, 1, 40).lean)); assert(Math.max(...lean) > .15 && Math.max(...lean) < .6 && E.hang(9, 1, 0).lean === 0, 'upright on the ground'); }

// Rockets: the same for everybody, in order, from the ships and the bunkers, inside the map, both kinds during the air fight.
{ const L = Array.from({ length: 200 }, (_, k) => E.rocket(123, k)); assert.deepEqual(L[50], E.rocket(123, 50)); assert.notDeepEqual(L[50], E.rocket(124, 50)); assert(L.every((r, k) => !k || r.at > L[k - 1].at));
  const air = L.filter(r => r.at < AIR.end), ground = L.filter(r => !r.sky); assert(air.some(r => r.sky) && air.some(r => !r.sky)); assert(L.filter(r => r.at < 480).length <= 34, 'few'); L.filter((_, k) => k % 2 === 0).forEach((r, k, a) => assert(!k || r.at - a[k - 1].at > 22, 'a long quiet between them')); assert(L.filter(r => r.at > AIR.end).every(r => !r.sky)); assert(ground.every(r => Math.abs(r.x) <= 36 && Math.abs(r.z) <= 28)); assert(L.some(r => r.from[0] < 0) && L.some(r => r.from[0] > 0)); assert(L[0].at - ROCKET.fly > AIR.intro, 'none in the opening');
  for (const r of L.slice(0, 40)) { const p = E.path(r, 1); assert(Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z) < 1e-9); } assert(E.rocket(1, 240).at > 480, 'enough for a whole match'); }
assert(ROCKET.ground < 100 && ROCKET.harm < PLANE.hp, 'one alone does not kill');

// Online: older games are not offered the room; the host scores a plane, takes one hit claim at a time, and nobody else profits from a rocket.
const M = vm.runInNewContext(js.slice(js.indexOf('const MATCH_MODES='), js.indexOf('let selectedLobbyMode')) + ';MATCH_MODES'); assert(M.assault.air && M.assault.available);
const v = vm.runInNewContext('const PROTO=3,game=()=>null,window={};' + net.slice(net.indexOf('const roomV ='), net.indexOf('const rules =')) + ';({roomV,known})', { Object }); assert.equal(v.roomV('bday', 'assault'), 9); assert(v.known({ v: 9, mode: 'assault', map: 'bday' }) && !v.known({ v: 8, mode: 'assault', map: 'bday' }));
const Host = vm.runInNewContext(net.slice(net.indexOf('const PROTO ='), net.indexOf("  // ------------------------------------------------------------------ client")) + ';Host', { window: {}, game: () => null, performance, Math, Map, Object, setTimeout: () => 0, clearInterval() {}, setInterval: () => 0, me: {}, rid: () => 'x', localStorage: { getItem: () => null } });
{ const h = Object.create(Host.prototype), out = [], mk = (pid, team) => ({ pid, team, hp: 100, ar: 100, alive: true, k: 0, d: 0, hits: [], frags: 0, fragAt: -9e9, st: { x: 0, y: 50, z: 0, f: 2048 }, peer: { open: true, send: m => out.push([pid, m]) } }), a = mk('a', 'A'), b = mk('b', 'B');
  Object.assign(h, { cfg: { mode: 'assault', score: 999, map: 'bday' }, state: 'match', players: new Map([['a', a], ['b', b]]), score: { A: 0, B: 0 }, t0: 0 });
  h.hit(a, { v: 'b', d: 60 }); assert.equal(b.hp + b.ar, 200, 'a pilot is safe from the ground');
  b.plane = null; // as start() leaves it
  h.hit(a, { v: 'b', d: 500, s: 'plane' }); assert(b.plane > 0, 'a claim is capped'); for (let n = 0; n < 60 && b.plane > 0; n++) { a.hits = []; h.hit(a, { v: 'b', d: 7, s: 'plane' }); }
  assert.deepEqual([h.score.A, a.k, b.alive, b.hp], [PLANE.points, 0, true, 100], 'two points, and the pilot lives'); assert(out.some(([p, m]) => p === 'b' && m.t === 'air' && m.v === 'b' && m.k === 'a')); h.hit(a, { v: 'b', d: 7, s: 'plane' }); assert.equal(h.score.A, 2, 'once');
  a.st = b.st = { x: 0, y: 0, z: 0, f: 0 }; for (let n = 0; n < 3; n++) h.hit(b, { v: 'b', d: 70, s: 'rocket', g: [0, 0] }); assert.deepEqual([b.alive, h.score.A, h.score.B, a.k], [false, 2, 0, 0], 'a rocket kills for nobody'); }

// Pieces the game loads and the thanks to the authors.
for (const f of ['models/event/plane_v419.glb', 'models/event/plane_low_v419.glb', 'models/event/parachute_v419.glb', 'models/event/cockpit_v421.glb', 'models/event/cockpit_low_v421.glb', 'audio/event419/engine.mp3', 'audio/event419/rocket.mp3', 'ui/weapon_icons400/plane.png', 'ui/weapon_icons400/rocket.png']) assert(fs.existsSync(root + '/assets/' + f), f);
assert(/id="creditsEvent419">.*barking_dogo.*amaraklov.*CC BY 4\.0/.test(html), 'credits');
assert(/function resetKillUI\(\)\{[^\n]*clearAir419\(\)/.test(js), 'a new match starts with an empty sky');
// The map: the round one turns so that ahead is up, the big one has north up, and the player's arrow points where they look.
{ const calls = [], ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls.push([k, ...a]); return { addColorStop() {} }; }, set: (o, k, v) => (o[k] = v, true) }), cvs = { width: 208, getContext: () => ctx };
  const paint = vm.runInNewContext('const MAP419={side:108};' + js.slice(js.indexOf('function paintMap419('), js.indexOf('function openMap419(')) + ';paintMap419', { Math, zones427: () => false, modules: { 'graphics.js': { MAP300: 'bday' } }, playerHalf235: [36.5, 26], mapImage419: () => ({ complete: true, naturalWidth: 1 }), matchRules: {}, support357: { radar: 0 }, hasPerk356: () => false, respawn: 0, air419: {}, clearLine: () => true, cam: { position: { x: 10, z: 0 } }, yaw: Math.PI / 2,
    bots: [{ dead: 0, team: 'blue', root: { position: { x: 5, z: 0 } } }, { dead: 0, team: 'red', root: { position: { x: 10, z: 40 } } }, { dead: 0, team: 'red', root: { position: { x: 10, z: -5 } } }] });
  const dots = (r, ...a) => { calls.length = 0; paint(cvs, ...a); return calls.filter(c => c[0] === 'arc' && Math.abs(c[3] - r) < 1e-9).map(c => [Math.round(c[1]), Math.round(c[2])]); };
  assert.deepEqual(dots(5.5, 10, 0, .05, Math.PI / 2, true), [[104, 52], [156, 104]], 'facing west: the mate ahead is up, the near enemy to the north is right, the far one is not shown');
  assert.deepEqual(dots(5.5 * .325, 0, 0, .01, 0, false), [[114, 104], [125, 94]], 'the whole map: east right, north up'); }
for (const m of ['bday', 'harbor', 'harborwinter']) assert(fs.existsSync(root + `/assets/ui/maps419/${m}.webp`), m);
// Where B-Day ends: four closed walls all round, one more at the end of the planes' sky, and the same line on the map.
{ const a = js.indexOf("modules['edge420.js']="), W = vm.runInNewContext('const modules={};' + js.slice(a, js.indexOf('\n})();', a) + 6) + ";modules['edge420.js']").walls(36.3, 25.8, 0, 4.5), p = W.positions; assert.equal(p.length, 48); assert.equal(W.indices.length, 24);
  for (let i = 0; i < 48; i += 12) { const [x, , z] = p.slice(i), [u, , w] = p.slice(i + 3), n = (i + 12) % 48; assert(Math.hypot(x - u, z - w) > 50 && (x === u || z === w)); assert.deepEqual([u, w], [p[n], p[n + 2]], 'no gap at a corner'); }
  assert(/edge420\.js'\]\.start\(B,scene,\{half:playerHalf235,wide:EVENT419\.AIR\.wide/.test(js)); }
// Blood behind a hit: never more than one in .16 s, out of the same ring of marks as bullet holes, and no ray through the map on Low.
{ let rays = 0; const stamps = [], V = class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } normalize() { return this; } scaleInPlace() {} }; V.Dot = () => -1; const HF344 = { clock: 1 }, t = { level: 0 };
  const blood = vm.runInNewContext(js.slice(js.indexOf('let bloodAt420='), js.indexOf('// Only where the bullet')) + ';blood420', { Math, HF344, hitfx: { tier: () => t, room: (o, p, n, h) => h }, appliedRender: { q: 'low' }, touchMode: true, vec: (...a) => new V(...a), B: { Ray: class {}, Vector3: V }, vfx173: { box: () => null }, objects: [], scene: { pickWithRay: () => (rays++, { hit: true, pickedPoint: new V(0, 1, 2), getNormal: () => new V(0, 0, -1) }) }, floorAt: () => 0, blocked: () => false, hitLight344: () => ({ sky: [1, 1, 1], sun: [1, 1, 1] }), stampMark420: (p, n, half, roll, pick) => stamps.push([n.y, half, pick]) });
  const at = new V(0, 1.4, 0), n = new V(0, 0, -1); blood(at, n); blood(at, n); assert.deepEqual([stamps.length, rays, stamps[0][0]], [1, 0, 1], 'one drop on the ground, no ray'); assert(stamps[0][2] >= 20 && stamps[0][1] < .5);
  t.level = 2; HF344.clock = 2; blood(at, n); assert.deepEqual([stamps.length, rays, stamps[1][0]], [2, 1, 0], 'on the wall behind'); }
// Daylight shafts: fewer on weak phones, and the river's picture holds them upside down until you are too high to see it.
assert(/breaks=\[.*\]\.slice\(0,low\?3:8\)/.test(js) && /make\('rays mirrored',breaks,'rays',0\)/.test(js) && /for\(const m of rt\.renderList\)m\.setEnabled\(!up\)/.test(js));
// The sky's picture may come after the planes: until then they have none (Babylon stops the game on a null texture), then they get it.
{ const mat = { reflectionTexture: null }, skin = { _textures: {}, setTexture(k, t) { assert(t, 'never null'); this._textures[k] = t; } }, a = js.indexOf('function far419(){');
  const far = vm.runInNewContext(js.slice(a, js.indexOf('\n', a)) + ';far419', { air419: { on: false, skins: [skin] }, up419: () => false, cam: { maxZ: 8 }, appliedRender: null, scene: { getMeshByName: n => n === 'harbor skybox' ? { position: {}, material: mat } : null }, modules: { 'war402.js': { horizon: {} } } });
  far(); assert(!('sky' in skin._textures)); for (const t of [{}, {}]) { mat.reflectionTexture = t; far(); assert.equal(skin._textures.sky, t); } mat.reflectionTexture = null; far(); assert(skin._textures.sky); }
// A change of resolution empties the canvas, so it must come before the frame is drawn: after it, that frame is black.
{ const at = js.indexOf('measurePerformance();'); assert(at > 0 && at < js.indexOf('activeRenderScene.render()') && js.indexOf('measurePerformance();', at + 9) < 0); }
console.log('PASS air assault');
