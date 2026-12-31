// v309 phone GPU tiers: mid-range chips (Snapdragon 720G / Adreno 618 class) start on LOW with lighter resolution.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/hof-noir-5.0.css'), 'utf8');
let n = 0;
const start = src.indexOf('function gpuTier309('), end = src.indexOf('\nconst deviceTier309', start);
assert.ok(start > 0 && end > start, 'tier classifier present'); n++;
const gpuTier309 = new Function(src.slice(start, end) + '\nreturn gpuTier309;')();
const cases = [
  ['Adreno (TM) 618', 'low'], ['Adreno (TM) 610', 'low'], ['Adreno (TM) 512', 'low'], ['Adreno (TM) 619', 'low'],
  ['Adreno (TM) 642L', 'mid'], ['Adreno (TM) 620', 'mid'], ['Adreno (TM) 650', 'high'], ['Adreno (TM) 740', 'high'],
  ['Mali-G52 MC2', 'low'], ['Mali-G57 MC2', 'low'], ['Mali-G76 MC4', 'low'], ['Mali-G76 MP12', 'mid'], ['Mali-G72 MP3', 'low'], ['Mali-T880', 'low'],
  ['Mali-G77 MC9', 'mid'], ['Mali-G68 MC4', 'mid'], ['Mali-G710 MC10', 'high'], ['Immortalis-G715', 'high'],
  ['PowerVR Rogue GE8320', 'low'], ['Apple GPU', 'high'], ['Samsung Xclipse 920', 'mid'],
];
for (const [r, want] of cases) { assert.equal(gpuTier309(r, 8, 8), want, r); n++; }
assert.equal(gpuTier309('WebKit WebGL', 3, 8), 'low', 'little memory'); n++;
assert.equal(gpuTier309('Adreno (TM) 650', 2, 8), 'low', 'little memory, whatever the GPU'); n++;
assert.equal(gpuTier309('Apple GPU', undefined, 6), 'high', 'memory not told'); n++;
assert.equal(gpuTier309('WebKit WebGL', 8, 4), 'low', 'few cores'); n++;
assert.equal(gpuTier309('WebKit WebGL', 8, 8), 'mid', 'unknown GPU'); n++;
// Low tier: first launch on LOW (persisted once), lower pixel-ratio cap, deeper auto-resolution floor, no frosted glass.
assert.match(src, /lowTier309&&!localStorage\.getItem\('hof\.tier\.v1'\)\)\{if\(!saved\.quality\|\|saved\.quality==='medium'\)\{saved\.quality='low';localStorage\.setItem\(localKey/); n++;
assert.match(src, /lowTier309\?\{low:LOW410,medium:1\.5,high:1\.75,ultra:2,epic:2\}/); n++;
assert.match(src, /min:lowTier309\?\.5:\.62/); n++;
assert.match(src, /classList\.toggle\('hof-lite',lowTier309\)/); n++;
assert.ok(css.includes('html.hof-touch body.playing *,html.hof-lite *{backdrop-filter:none!important'), 'phone blur off'); n++;
assert.ok(+(html.match(/hof-noir-5\.0\.css\?v=(\d+)/) || [0, 0])[1] >= 309, 'noir css cached at v309+'); n++;
// v407: an even 30 on a weak phone that cannot hold 40; it tries full speed again, less often each time.
{ const c = src.slice(src.indexOf('function steadyStep('), src.indexOf('\n// Desktop dynamic resolution: hold')), step = new Function(c + ';return steadyStep;')();
  const run = (fps, spent, windows) => { const s = { on: false }, log = []; for (let i = 0; i < windows; i++) if (step(s, s.on ? 30 : fps(i), spent, i * 2.2)) log.push([i, s.on]); return { s, log }; };
  assert.deepEqual(run(() => 33, true, 10).log, [[2, true]]); n++;
  assert.equal(run(() => 33, false, 50).log.length, 0, 'fewer pixels come first'); n++;
  assert.equal(run(() => 48, true, 50).log.length, 0, 'near 60 stays free'); n++;
  assert.equal(run((i) => (i % 3 ? 33 : 50), true, 50).log.length, 0, 'short dips change nothing'); n++;
  const slow = run(() => 33, true, 800).log.map((e) => e[0]); assert.ok(slow.length <= 9 && slow[1] - slow[0] < slow[3] - slow[2], 'tries again, less and less'); n++;
  const fast = run((i) => (i < 5 ? 33 : 60), true, 800); assert.equal(fast.s.on, false, 'full speed comes back'); assert.equal(fast.log.length, 2); n += 2; }
// Every light model is a copy of one the other presets load, and the arms keep their joints.
{ const at = (d) => fs.readdirSync(path.join(root, 'assets/models', d)), rest = new Set(['harbor3', 'endgame', 'lamps', 'ships', 'hands'].flatMap(at));
  assert.deepEqual(at('low').filter((f) => !rest.has(f)), []); n++;
  const joints = (d, f) => { const b = fs.readFileSync(path.join(root, 'assets/models', d, f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.skins.map((s) => s.joints.map((k) => j.nodes[k].name)); };
  for (const f of ['fps_arm_left_v323.glb', 'fps_arm_right_v323.glb']) { assert.deepEqual(joints('low', f), joints('hands', f), f); n++; } }
console.log('perf tier 309:', n, 'checks passed');
