// Attachment looks of the wheel weapons: every attachment a wheel gun can wear exists in its look, small, with the sight kept as it was;
// a look only opens with its prize; the workshop lists nothing new.
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), W = require('../src/hof-wallet-1.0.js');
const game = read('src/aegis-2.4.6.js'), cat = JSON.parse(read('src/catalog.json'));
const glb = (f) => { const b = fs.readFileSync(path.join(root, 'assets/models', f)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };
const kept = (j) => j.nodes.filter((n) => n.mesh !== undefined && /^hof_(glass|emit)/.test(j.materials[j.meshes[n.mesh].primitives[0].material].name)).map((n) => n.name).sort();
let n = 0;

const guns = Object.values(W.WHEELS).filter((w) => w.prizes.some((p) => p.type === 'kit'));
assert.deepEqual(guns.map((w) => w.weapon).sort(), ['a5_astral', 'hellrider', 'stg_solstice', 'venomous_hole']); n++;
for (const w of guns) {
  const gun = cat.WEAPONS.find((x) => x.id === w.weapon), dir = 'attachments/' + gun.wheel + '_v434/';
  const kits = w.prizes.filter((p) => p.type === 'kit'); assert.deepEqual(kits.map((p) => p.ref), [`k:${gun.id}:optic`, `k:${gun.id}:parts`]); assert(kits.every((p) => p.on === gun.id));
  for (const k of ['optic', 'parts']) assert(fs.existsSync(path.join(root, 'assets/ui/upgrades', gun.id + '_' + k + '.webp')), gun.id + ' picture of ' + k);
  // The plain scopes and parts are real models since v433 and the looks are made on them since v434; the red dot, the 3x and the risers are still the same ones.
  const plain = ['optics/v370', 'attachments/v370', 'attachments/v433'].flatMap((d) => fs.readdirSync(path.join(root, 'assets/models', d)).map((f) => d + '/' + f)).filter((f) => !/_ps[_.]/.test(f)), want = plain
    .filter((f) => f.endsWith('.glb') && !/att_sg_/.test(f) && !(gun.cat === 'sniper' ? /_mag\./ : /att_sn_/).test(f) && !(!gun.id.match(/stg_solstice|venomous_hole/) && /mount_/.test(f)));
  assert.equal(plain.filter((f) => !/att_sg_/.test(f)).length, 21, 'five sights, two risers, eleven parts, three sniper magazines');
  for (const f of want) {
    const own = dir + path.basename(f), a = glb(f), b = glb(own);
    assert(fs.statSync(path.join(root, 'assets/models', own)).size < 5e5, own + ' is too big');
    if (/v370/.test(f)) assert.deepEqual(kept(b), kept(a), own + ' keeps its glass and reticle'); else if (/holo/.test(f)) assert(kept(b).length, own + ' has its glass');
    assert(b.materials.some((m) => m.name === 'kit ' + gun.wheel), own + ' carries its own paint');
    if (/mount_/.test(f)) assert(b.nodes.some((x) => /^mount base/.test(x.name)), own + ' keeps the foot that fits the gun');
  }
  // A weapon without a rail needs the riser in its look too.
  assert.equal(/OPTIC_RISER[^;]*'stg_solstice','venomous_hole'/.test(game), true); n++;
}

// The prize opens it, for that weapon and that part only; the owner account has all of them; other guns have none.
const save = (own) => { const m = new Map([[W.KEY, JSON.stringify({ v: 1, e: 9000, s: 0, own })]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const me = W.create(save(['a5_astral', 'k:a5_astral:optic'])), boss = W.create(save([]), { owner: () => true });
assert.deepEqual([me.kit('a5_astral', 'optic'), me.kit('a5_astral', 'parts'), me.kit('hellrider', 'optic')], [true, false, false]);
assert.deepEqual([boss.kit('stg_solstice', 'parts'), boss.kit('mp40', 'parts'), boss.kit('ak47', 'optic')], [true, false, false]); n++;
const win = W.create(save([]), { random: () => 0.463 }).spin('hell'); assert.equal(win.prize.ref, 'k:hellrider:optic'); n++;

// The gun redraws by itself after a win, weak devices skip the detail maps, and the workshop has the same attachments as before.
assert.equal((game.match(/const signature=weaponLook371\(weapon\)/g) || []).length, 2); assert(game.includes("lite:appliedRender?.q==='low'")); n++;
assert(!/kit|astral|\bhell|solstice/i.test(JSON.stringify(cat.ATTACHMENTS || cat.ATTACHMENT_SLOTS || {}))); n++;
console.log('PASS attachment looks (' + n + ' checks)');
