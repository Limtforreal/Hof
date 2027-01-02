// v440: pistols take their own suppressor, compensator, small sight and laser, and nothing made for the long guns.
const cur = require('./current-build.cjs'), assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), game = read('src/' + cur.runtimeFile), cat = JSON.parse(read('src/catalog.json'));
const box = { modules: {} }; vm.runInNewContext(game.slice(game.indexOf("modules['loadout.js']="), game.indexOf("modules['optics370.js']")), box); const L = box.modules['loadout.js'];
const ids = (w, s) => [...L.available(cat, w, s)].map((a) => a.id).filter((i) => i !== L.EMPTY[s]), i18n = read('src/hof-i18n-1.0.js'), offline = read('src/offline.json'); let n = 0;
for (const w of cat.WEAPONS) {
  const own = ['optic', 'muzzle', 'laser', 'underbarrel'].map((s) => ids(w, s));
  if (w.cat === 'pistol') {
    assert.deepEqual(own, [['ps_reflex'], w.id === 'python' ? ['ps_comp'] : ['ps_supp', 'ps_comp'], ['ps_laser'], []], w.id);
    const d = (c) => L.derive(cat, w, c), plain = d({}), full = d({ optic: 'ps_reflex', muzzle: 'ps_comp', laser: 'ps_laser' });
    assert(full.rv < plain.rv && full.sp < plain.sp && full.dmg === plain.dmg, w.id + ' steadier, no stronger');
    if (w.id !== 'python') assert.equal(d({ muzzle: 'ps_supp' }).silenced, true);
  } else assert(own.flat().every((i) => !i.startsWith('ps_')), w.id);
  n++;
}
for (const [slot, list] of [['SCOPES', cat.SCOPES], ...Object.entries(cat.ATTACHMENTS)]) for (const a of list.filter((a) => a.id.startsWith('ps_'))) {
  const model = `assets/models/attachments/v433/${slot === 'SCOPES' ? 'optic_ps' : 'att_' + a.id}.glb`;
  for (const f of [model, a.img]) { assert(fs.existsSync(path.join(root, f)), f); assert(offline.includes(f), f + ' offline'); }
  assert(i18n.includes(`'${a.name.toUpperCase()}'`), a.name + ' in Arabic'); n++;
}
// The sight sits on the slide, so it travels with it.
assert(game.includes("weapon.cat==='pistol'&&opticPart?{slide:[opticPart.root]}")); n++;
console.log('PASS pistol attachments (' + n + ' checks)');
