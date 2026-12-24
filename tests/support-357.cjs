// 3.57: air support: radar every 5 kills, strike jet every 10, gunship every 20, called by the player.
const fs = require('fs'), assert = require('assert'), vm = require('vm'), root = __dirname + '/..', read = f => fs.readFileSync(root + '/' + f, 'utf8');
const js = read('src/aegis-2.4.6.js'), net = read('src/hof-net-1.0.js'), html = read('index.html');
const i = js.indexOf("modules['support357.js']="), S = vm.runInNewContext('const modules={};' + js.slice(i, js.indexOf("modules['cinema430.js']=", i)) + ";modules['support357.js']");
assert.equal([0, 1, 3, 5, 9, 10, 15, 20, 25, 40].map(n => S.earned(n).map(s => s.id).join('+') || '-').join(), '-,-,-,radar,-,radar+strike,radar,radar+strike+heli,radar,radar+strike+heli', 'every 5, every 10, every 20');
assert(net.includes(`SUPPORT = { ${S.LIST.map(s => s.id + ': ' + s.at).join(', ')} }`), 'host and game agree on the steps');
const ms = /SUPPORT_MS = \{ radar: 0, strike: (\d+), heli: (\d+) \}/.exec(net); assert(+ms[1] > S.LIST[1].seconds * 1000 && +ms[2] > S.LIST[2].seconds * 1000, 'the host takes hits for the whole flight');
assert(S.HELI.damage <= 40, 'under the host cap');
// Bombing run: over the group, not the loner; inside the map; none without enemies.
const half = [36, 27]; assert.equal(S.line([], half), null);
const run = S.line([{ x: -30, z: 20 }, { x: 8, z: 0 }, { x: 8, z: 6 }, { x: 8, z: -6 }], half); assert(Math.abs(run.x - 8) < .1 && Math.abs(Math.sin(run.a)) < .1, 'along the three in a row');
const edge = S.line([{ x: 90, z: -90 }], half); assert(edge.x <= 33 && edge.z >= -24, 'stays inside');
assert(S.line([{ x: 0, z: 0, vx: 5, vz: 0 }], half).x > 4, 'ahead of a runner');
const flat = S.bombs({ x: 0, z: 0, a: 0 }, () => 0); assert.equal(flat.length, 5); assert.equal(flat.map(b => b.z).join(), '-12,-6,0,6,12'); assert(flat.every((b, k) => b.t > S.JET.over && (!k || b.t > flat[k - 1].t)), 'after the jet, one by one');
const roof = S.bombs({ x: 0, z: 0, a: 0 }, x => Math.abs(x) < 1.5 ? 6 : 0); assert(roof.every(b => b.y === 0 && Math.abs(b.x) === 2), 'slides off a roof');
assert(S.bombs({ x: 0, z: 0, a: 0 }, () => 6).every(b => b.y === 6), 'lands on it when there is no way round');
assert(flat.at(-1).t < S.LIST[1].seconds, 'all down before the jet is put away');
// Flights: the jet is overhead on time, the gunship comes from far, circles and leaves, never jumps.
const j = S.jet({ x: 3, z: 4, a: 1 }, S.JET.over); assert(Math.abs(j.x - 3) < 1e-9 && Math.abs(j.z - 4) < 1e-9);
const T = S.LIST[2].seconds, r = t => { const p = S.heli({ a: 0 }, t); return Math.hypot(p.x, p.z); }; assert(r(0) > 90 && r(T) > 90 && Math.abs(r(T / 2) - S.HELI.r) < .1);
let last = S.heli({ a: 0 }, 0); for (let t = 1 / 60; t <= T; t += 1 / 60) { const p = S.heli({ a: 0 }, t); assert(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 1.2, 'smooth at ' + t.toFixed(2)); last = p; }
assert(!S.heli({ a: 0 }, 1).ready && S.heli({ a: 0 }, 6).ready && !S.heli({ a: 0 }, T - 1).ready, 'shoots only while circling');
// Pieces the game loads, the button on the HUD, the thanks to the authors.
for (const f of ['models/support/aircraft_v357.glb', 'audio/support357/jet.mp3', 'audio/support357/rotor.mp3', 'ui/radar_v357.svg', 'ui/weapon_icons400/strike.png', 'ui/weapon_icons400/heli.png']) assert(fs.existsSync(root + '/assets/' + f), f);
assert(html.includes('id="supports357"') && read('src/hof-hudedit-1.0.js').includes("'supports357'"), 'on the HUD and movable');
assert(/id="creditsSupport357">.*_kii.*MirzaArrafiERV_45.*CC BY 4\.0/.test(html), 'credits');
assert(/function resetKillUI\(\)\{[^\n]*clearSupport357\(\);\}/.test(js), 'a new match starts with nothing');
assert(js.includes('m.bakeCurrentTransformIntoVertices();m.rotationQuaternion=null;'), 'a glTF quaternion left on would win over every turn the aircraft makes');
console.log('Air support (3.57): PASS');
