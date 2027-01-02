// v433: the plain scopes, muzzles, grips, laser and magazines are real CC BY models. They must sit where the game mounts them, stay light,
// be credited, and leave the red dot and the 3x as the owner asked.
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), dir = path.join(root, 'assets/models/attachments/v433'), game = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8');
const geo = JSON.parse(game.match(/const OPTIC_GEOMETRY=(\{.*?\});/)[1]);
const glb = (f) => { const b = fs.readFileSync(path.join(dir, f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), lo = [9, 9, 9], hi = [-9, -9, -9]; let tris = 0;
  for (const m of j.meshes) for (const p of m.primitives) { const a = j.accessors[p.attributes.POSITION]; tris += j.accessors[p.indices].count / 3; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i]); hi[i] = Math.max(hi[i], a.max[i]); } }
  assert(j.nodes.every((n) => !n.translation && !n.rotation && !n.scale), f + ' carries its place in its points'); return { j, lo, hi, tris, size: b.length }; };
const near = (a, b, e, s) => assert(Math.abs(a - b) <= e, `${s}: ${a} is not ${b}`);
const files = fs.readdirSync(dir).sort(); let total = 0, n = 0;
assert.deepEqual(files, [...'angled_grip bipod compensator drum_mag ext_mag fast_mag monolithic muzzle_brake peq_laser ps_comp ps_laser ps_supp sg_box sg_drum sn_drum sn_ext sn_fast stubby_grip vert_grip'.split(' ').map((k) => `att_${k}.glb`), ...'6x 8x holo ps'.split(' ').map((k) => `optic_${k}.glb`)]); n++;
for (const f of files) {
  const g = glb(f), optic = f.startsWith('optic'), names = g.j.materials.map((m) => m.name); total += g.size;
  assert(g.tris <= (optic ? 10000 : 3700), f + ' triangles ' + g.tris); assert(g.size < (optic ? 66e4 : 3e5), f + ' size ' + g.size);
  assert(names.every((m) => /^(real |hof_)/.test(m)), f + ' ' + names);   // `real` drops its detail maps on weak devices, hof_ has the game's finishes
  if (optic) { const s = geo[f.slice(0, -4)]; near(g.lo[1], f === 'optic_ps.glb' ? -.0015 : -.0064, 2e-4, f + ' clamps the rail'); assert(s.centerY > 0 && s.centerY < g.hi[1] && s.rearZ <= g.hi[2] + .012, f + ' is aimed through its glass'); }
  n++;
}
assert(total < 38e5, 'all together ' + total);
// Muzzles start at the barrel, and the flash leaves from their real end; grips and the bipod hang under the rail; magazines fill the envelope the game scales.
const tip = new Function('return ' + game.match(/tip\[2\]-=(\{monolithic[^}]*\})/)[1])();
for (const k of ['monolithic', 'compensator', 'muzzle_brake', 'ps_supp', 'ps_comp']) { const g = glb(`att_${k}.glb`); near(g.hi[2], 0, 5e-4, k); near(-g.lo[2], tip[k], 2e-3, k + ' tip'); n++; }
for (const k of ['vert_grip', 'stubby_grip', 'angled_grip', 'bipod']) assert(glb(`att_${k}.glb`).hi[1] < .0126, k + ' stays under the gun'); n++;
for (const [k, h] of [['ext_mag', .2035], ['fast_mag', .1686]]) { const g = glb(`att_${k}.glb`); near(g.hi[1], 0, 5e-4, k); near(-g.lo[1], h, 1e-3, k); near(g.hi[0] - g.lo[0], .022, 1.5e-3, k); } n++;
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'assets/models/optics/v370/optic_reflex.glb'))).digest('hex').slice(0, 16), '6e4dcdd344addb70', 'the red dot is the one the owner asked for'); n++;
const credits = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<li id="creditsAttachments433">.*?<\/li>/s)[0];
assert.equal((credits.match(/sketchfab\.com\/3d-models\//g) || []).length, 19); assert(/licenses\/by\/4\.0/.test(credits)); n++;
assert(game.includes("lite&&(own371||/^real /.test(src.name||''))")); n++;
// The names round the gun in the gunsmith need its sockets only: the wheel guns have no measured bounds.
const at = new Function('catalog', 'weapon', 'visuals', 'return ' + game.match(/const slotPoint411=(.*);\n/)[1]), cat = JSON.parse(fs.readFileSync(path.join(root, 'src/catalog.json'), 'utf8'));
for (const w of cat.WEAPONS) assert(at(cat, w, {})('optic')?.every(Number.isFinite), w.id + ' has a place for the names'); n++;
console.log('PASS real attachments (' + n + ' checks, ' + Math.round(total / 1024) + ' KB)');
