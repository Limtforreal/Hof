// HOF gate 1.0 + progression 1.0: splash, account choice, operator setup, earned camos.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), game = read('src/aegis-2.4.6.js'), gate = read('src/hof-gate-1.0.js'), hub = read('src/hof-hub-1.5.7.js');
let n = 0;

// Load order: progression and gate before the game (the gate hooks its boot stages), all cached offline.
const scripts = [...html.matchAll(/<script[^>]*src="(src\/[^"?]+\.js)/g)].map((m) => m[1]);
const at = (f) => scripts.indexOf(f);
assert.ok(at('src/hof-progress-1.0.js') >= 0 && at('src/hof-progress-1.0.js') < at('src/aegis-2.4.6.js')); n++;
assert.ok(at('src/hof-gate-1.0.js') > at('src/hof-cloud-1.0.js') && at('src/hof-gate-1.0.js') < at('src/aegis-2.4.6.js')); n++;
for (const f of ['hof-progress-1.0.js', 'hof-gate-1.0.js']) { assert.match(sw, new RegExp("'\\./src/" + f.replace(/\./g, '\\.') + "\\?v=\\d+'")); n++; }
assert.equal((game.match(/bootStage=\(window\.hofBoot\|\|String\)\('/g) || []).length, 7, 'every boot stage reports to the splash'); n++;

// Progression rules.
const P = require(path.join(root, 'src/hof-progress-1.0.js'));
const skins = JSON.parse(game.match(/"SKINS":(\[.*?\]),"[A-Z_]+":/s)[1]);
assert.equal(skins.length >= 17, true); n++;
const byRank = (r) => skins.find((s) => s.rank === r);
assert.equal(P.status({ k: 0, h: 0 }, { id: 'original' }).ok, true, 'factory finish always open'); n++;
assert.equal(P.status({ k: 9, h: 0 }, byRank(1)).ok, false); assert.equal(P.status({ k: 10, h: 0 }, byRank(1)).ok, true, '10 kills: first camo'); n++;
assert.equal(P.status({ k: 119, h: 50 }, byRank(6)).label, 'FINISH STANDARD · 120 KILLS', 'elite waits for standard'); n++;
assert.equal(P.status({ k: 120, h: 9 }, byRank(6)).label, '10 HEADSHOT KILLS'); assert.equal(P.status({ k: 120, h: 10 }, byRank(6)).ok, true); n++;
assert.equal(P.status({ k: 900, h: 99 }, byRank(13)).label, 'FINISH ELITE · 100 HEADSHOT KILLS', 'mastery waits for elite'); n++;
assert.equal(P.status({ k: 750, h: 100 }, byRank(17)).ok, true); assert.equal(P.status({ k: 749, h: 100 }, byRank(17)).ok, false); n++;
const excl = skins.find((s) => s.exclusiveTo);
if (excl) { assert.equal(P.status({ k: 749, h: 100 }, excl).label, 'MASTER THIS WEAPON'); assert.equal(P.status({ k: 750, h: 100 }, excl).ok, true); n++; }
// Recording kills per weapon, and the camos a kill opens.
const store = {}, mem = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const prog = P.create(mem), list = [{ id: 'original' }, ...skins];
let opened = [];
for (let i = 0; i < 10; i++) opened = prog.record('ak47', false, list);
assert.deepEqual(opened.map((s) => s.rank), [1], '10th kill opens rank 1'); n++;
assert.deepEqual(prog.stats('ak47'), { k: 10, h: 0 }); assert.deepEqual(prog.stats('mp5'), { k: 0, h: 0 }, 'per weapon'); n++;
assert.equal(prog.unlockedCount('ak47', list), 2); n++;
// Cloud merge keeps the higher counters.
const cloud = require(path.join(root, 'src/hof-cloud-1.0.js'));
assert.ok(cloud.SYNC_KEYS.includes('hof.progress.v1') && cloud.SYNC_KEYS.includes('hof.gate.v1')); n++;
const merged = JSON.parse(cloud.merge({ 'hof.progress.v1': JSON.stringify({ v: 1, w: { ak47: { k: 30, h: 2 }, mp5: { k: 1, h: 0 } } }) }, { 'hof.progress.v1': JSON.stringify({ v: 1, w: { ak47: { k: 12, h: 9 }, scarl: { k: 4, h: 1 } } }) }, 1, 2)['hof.progress.v1']);
assert.deepEqual(merged.w, { ak47: { k: 30, h: 9 }, mp5: { k: 1, h: 0 }, scarl: { k: 4, h: 1 } }); n++;

// Game wiring: locked camos are disabled with a label, never stay equipped, and kills count offline and online.
assert.match(game, /setOptions\('camo',camos\(catalog,weapon\),config\.camo\);applyCamoLocks233\(\);/); n++;
assert.match(game, /if\(sel\.selectedOptions\[0\]\?\.disabled\)\{sel\.value='original';/); n++;
assert.match(game, /kills\+\+;ammoBonus233\(\);progressKill233\(high\);/); n++;
assert.match(game, /if\(killer===me\)\{kills\+\+;ammoBonus233\(\);progressKill233\(head\);/); n++;
for (const k of ['setName(n)', 'setOperator:', 'operators:', 'assets:']) { assert.ok(game.includes(k), k); n++; }
// Store and gunsmith show the lock and refuse to equip a locked camo.
assert.match(hub, /locked:o\.disabled,lock:o\.dataset\.lock/); n++;
assert.match(hub, /if\(camo\.value===opt\.id\|\|opt\.locked\)return;/); n++;
assert.match(hub, /some\(o=>o\.value===selected&&!o\.disabled\)/); n++;

// Gate: two separate account choices on one screen, password + code, operator setup, stored choice.
for (const s of ['data-act="guest"', 'data-act="signin"', 'data-act="create"', 'data-act="code"', 'data-act="verify"', 'type="password"', 'id="gName"', 'data-op=']) { assert.ok(gate.includes(s), s); n++; }
assert.match(gate, /if \(!g\.mode\) \{ await account\(\); g = readGate\(\); \}[\s\S]{0,140}if \(!g\.named \|\| \/\^\(DAGGER-9\)\?\$\/i\.test\(window\.hofGame\?\.name\?\.\(\) \|\| ''\)\) await operator\(\);/, 'callsign asked when missing or still the default'); n++;
const cloudSrc = read('src/hof-cloud-1.0.js');
for (const s of ['signInWithPassword', "updateUser({ email, password })", "type = pendingMode === 'link' ? 'email_change'"]) { assert.ok(cloudSrc.includes(s), s); n++; }

// Owner pass: opens every ladder, survives cloud merges, and only a hash of the code ships.
{
  const store = {}, m = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, o = P.create(m);
  o.record('ak47', false, skins);
  assert.equal(o.owner(), false); n++;
  o.setOwner();
  assert.equal(o.owner(), true); n++;
  assert.ok(skins.every((s) => P.status(o.stats('any-weapon'), s).ok), 'owner opens every camo'); n++;
  o.record('ak47', true, skins);
  assert.deepEqual(JSON.parse(store[P.KEY]).w.ak47, { k: 2, h: 1 }, 'real counters keep counting'); n++;
  assert.equal(P.merge({ w: {} }, { w: {}, o: true }).o, true); n++;
  const merged = JSON.parse(cloud.merge({ [P.KEY]: JSON.stringify({ v: 1, w: {} }) }, { [P.KEY]: JSON.stringify({ v: 1, w: {}, o: true }) })[P.KEY]);
  assert.equal(merged.o, true, 'cloud keeps the owner pass'); n++;
  assert.match(gate, /const OWNER_HASH = '[0-9a-f]{64}'/); n++;
  assert.doesNotMatch(gate, /HOF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}'/, 'no plain owner code in the source'); n++;
}

console.log('gate + progress:', n, 'checks passed');
