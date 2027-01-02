// v434: magazines for the shotguns and the sniper rifles, five slow shells under the MR-16 VANGUARD GL, and the grenade shows where it will land.
const cur = require('./current-build.cjs'), assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), game = read('src/' + cur.runtimeFile), cat = JSON.parse(read('src/catalog.json')), html = read('index.html');
const at = (a, b) => { const i = game.indexOf(a), j = game.indexOf(b, i); assert(i >= 0 && j > i, a); return game.slice(i, j); };
let n = 0;

// Every magazine fed shotgun and every sniper takes its own magazines, each with a price; the break open ones take none.
const box = { modules: {} }; vm.runInNewContext(at("modules['loadout.js']=", "modules['optics370.js']"), box);
const L = box.modules['loadout.js'], ids = (w) => L.available(cat, w, 'mag').map((a) => a.id), pre = { shotgun: 'sg_', sniper: 'sn_' };
for (const w of cat.WEAPONS) {
  const got = ids(w), open = ['double_barrel', 'over_under'].includes(w.id), want = w.cat === 'sniper' ? ['sn_ext', 'sn_drum', 'sn_fast'] : w.cat === 'shotgun' && !open ? ['sg_box', 'sg_drum'] : [];
  assert.deepEqual(got.filter((i) => /^(sn_|sg_(box|drum))/.test(i)).sort(), want.sort(), w.id);
  if (!pre[w.cat]) continue; assert(got.every((i) => i === 'none' || i.startsWith(pre[w.cat])), w.id + ' ' + got);
  const plain = L.derive(cat, w, { optic: 'iron_sight' });
  for (const m of want) { const s = L.derive(cat, w, { optic: 'iron_sight', mag: m }); if (!/fast/.test(m)) assert(s.mag > plain.mag, w.id + ' ' + m); assert(Number.isInteger(s.mag)); }
  n++;
}
for (const i of ['sn_ext', 'sn_drum', 'sn_fast', 'sg_box', 'sg_drum']) for (const f of [`models/attachments/v433/att_${i}.glb`, `ui/attachments/${i}.webp`]) assert(fs.existsSync(path.join(root, 'assets', f)), f); n++;

// Guns without a magazine of their own get a well: the catalog, the drawing table and the reload made in Blender agree on its place.
const table = JSON.parse(game.match(/const CALIBRATION=(\{.*?\});\n/)[1]), bake = Object.fromEntries([...read('tools/reload_v339/bake.py').match(/^WELL = dict\((.*)\)/m)[1].matchAll(/(\w+)=\((-?[\d.]+), (-?[\d.]+)\)/g)].map((m) => [m[1], [+m[2], +m[3]]]));
const wells = Object.entries(cat.WEAPON_SOCKETS).filter(([, s]) => s.well).map(([id]) => id).sort(); assert.deepEqual(wells, ['hellrider', 'm1014', 'm870', 'spas12']); assert.deepEqual(Object.keys(bake).sort(), wells);
const clip = new Function('catalog', 'return ' + game.match(/const magClip434=(.*);/)[1])(cat);
for (const id of wells) {
  assert.deepEqual(cat.WEAPON_SOCKETS[id].well, bake[id], id); if (table[id]) assert.deepEqual(table[id].well, bake[id], id);
  const mag = id === 'hellrider' ? 'sn_drum' : 'sg_drum'; assert.equal(clip(id, mag), id + '_mag'); assert.equal(clip(id, 'none'), id === 'hellrider' ? id : id + '_mag', 'shotguns leave the factory with a magazine'); assert.equal(clip(id, 'sg_tube'), id);
  const c = JSON.parse(read(`assets/models/hands/reload_v339/${id}_mag.json`)); assert(c.tac.cues.some((q) => q[1] === 'mag_in') && !c.tac.cues.some((q) => q[1] === 'shell'), id + ' swaps a magazine'); n++;
}
assert.equal(clip('m24', 'sn_drum'), 'm24'); n++;

// v435: every shotgun kicks in the hand at least about as hard as that shell, and the eye climbs less than the hand.
{ let g; vm.runInNewContext(game.slice(game.indexOf("modules['gunfeel.js']="), game.indexOf("\nmodules['", game.indexOf("modules['gunfeel.js']=") + 9)), g = { modules: {}, Math });
  const feel = g.modules['gunfeel.js'], gl = cat.WEAPONS.find((w) => w.id === 'm16gl'), shell = feel.profile({ ...gl, cat: 'shotgun', rv: .031, rh: .0073 }, { ...gl, rv: .034, rh: .008 }, {});
  for (const w of cat.WEAPONS.filter((w) => w.cat === 'shotgun')) { const p = feel.profile(w, w, {}); assert(p.back > shell.back * .9 && p.up > shell.up * .9, `${w.id} ${p.back} ${shell.back}`); n++; } }

// Shells: five a life, one press one shell, never faster than the gap, and the rifle is exactly as it was afterwards.
const S = { S: null, fired: [], dry: 0 }, ctx = { S, active: () => true, respawn: 0, weapon: { id: 'm16gl', cat: 'ar' }, stats: { dmg: 30, mag: 30 }, feelProfile: 'rifle', gunfeel: { profile: (w) => w.cat }, config: {}, ammo: 30, motion: {}, touchSprint: false, inspectTime: -1, fireReady: 0,
  combatAudio: { dry: () => S.dry++ }, clock: 0, Math, fire() { S.fired.push([ctx.clock, ctx.weapon.cat, ctx.stats.pellets, ctx.stats.mag]); ctx.ammo--; } };
vm.createContext(ctx); vm.runInContext(at('const SHELL434=', 'function inspectWeapon()').replace(/^const /, 'var ').replace('},shell434={', '};var shell434={'), ctx);
for (let i = 0; i < 60 * 12; i++) { ctx.clock = i / 60; ctx.pressShell434(); ctx.advanceShell434(1 / 60, () => true); }
assert.equal(S.fired.length, 5); for (let i = 1; i < 5; i++) assert(S.fired[i][0] - S.fired[i - 1][0] >= 1.05, 'slow'); assert(S.fired.every((f) => f[1] === 'shotgun' && f[2] === 12 && f[3] === 30)); assert(S.dry > 0);
assert.deepEqual([ctx.ammo, ctx.weapon.cat, ctx.stats.dmg, ctx.feelProfile], [30, 'ar', 30, 'rifle']);
ctx.shell434.left = 5; ctx.shell434.wait = 0; ctx.weapon = { id: 'ak47', cat: 'ar' }; ctx.pressShell434(); ctx.advanceShell434(1 / 60, () => true); assert.equal(S.fired.length, 5, 'only under that rifle');
assert(at('function refillKits342(', '\n').includes('shell434.left=SHELL434.max')); n++;
assert(/<button[^>]*hidden[^>]*id="touchShell"/.test(html) && read('src/hof-hudedit-1.0.js').includes("['touchShell'") && read('src/hof-ui-2.5.0.css').includes('#touchShell[hidden]')); n++;

// The dots and the throw start from the same hand and the same push, and coarse steps end where the real grenade does.
assert.equal((game.match(/throwAt434\(\)/g) || []).length, 3); assert(game.includes('{o,v}=throwAt434();F.out=true') && game.includes('{o,v}=throwAt434(),g=frag342.create(o,v)'));
const m = {}; vm.runInNewContext(at("modules['frag342.js']=", '})();') + '})();', { modules: m, Math }); const F = m['frag342.js'];
const world = { half: [60, 60], ramps: [], rampAt: () => null, nearby: (x, z, r) => [{ x: 0, y: 0, z: -9, w: 8, h: 3, d: .5 }].filter((o) => Math.abs(x - o.x) <= o.w / 2 + r && Math.abs(z - o.z) <= o.d / 2 + r) };
for (const d of [[0, .1, -1], [.9, .3, -.3], [.2, -.5, -.8]]) { const go = (dt, max) => { const g = F.create([0, 1.5, 0], F.toss(d)); for (let i = 0; i < max && !g.rest && !F.step(g, dt, world); i++); return g; }, a = go(1 / 15, 40), b = go(1 / 60, 400); for (const k of 'xyz') assert(Math.abs(a[k] - b[k]) < .15, d + ' ' + k + ' ' + a[k] + ' ' + b[k]); } n++;
console.log('PASS magazines, shells and the grenade path (' + n + ' checks)');
