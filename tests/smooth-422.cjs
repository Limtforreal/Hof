// v422: smooth and real frames. Weak computers are recognised, the lock is even, the saver keeps 30, the view stands straight
// after a respawn, the gun never rebuilds its shaders while the view scale eases, and the counter shows pictures really drawn.
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), src = read('src/aegis-2.4.6.js'), html = read('index.html');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, a); return src.slice(i, j); };

const tier = new Function(cut('function deskTier422(', 'const deviceTier309') + ';return deskTier422;')();
const angle = (s) => `ANGLE (${s} Direct3D11 vs_5_0 ps_5_0, D3D11)`;
for (const [gpu, want] of [
  ['Intel, Intel(R) HD Graphics 4400 (0x0A16)', 'low'], ['Intel, Intel(R) HD Graphics 4600 (0x0412)', 'low'], ['Intel, Intel(R) HD Graphics Family (0x0A16)', 'low'], ['Intel, Intel(R) UHD Graphics 620 (0x5917)', 'low'],
  ['Intel, Intel(R) Iris(R) Xe Graphics (0x9A49)', 'desktop'], ['Intel, Intel(R) Arc(TM) A750 Graphics (0x56A1)', 'desktop'],
  ['NVIDIA, NVIDIA GeForce RTX 3060 (0x2503)', 'desktop'], ['AMD, AMD Radeon RX 580 (0x67DF)', 'desktop'], ['AMD, AMD Radeon(TM) RX 6600 (0x73FF)', 'desktop'],
  ['AMD, AMD Radeon(TM) R5 Graphics (0x98E4)', 'low'], ['AMD, AMD Radeon HD 7480D (0x9993)', 'low'], ['Google, Vulkan 1.3.0 (SwiftShader Device (Subzero))', 'low'],
]) assert.equal(tier(angle(gpu), 8), want, gpu);
assert.equal(tier('Apple M1', 8), 'desktop'); assert.equal(tier('', undefined), 'desktop', 'unknown stays as it was'); assert.equal(tier(angle('NVIDIA, NVIDIA GeForce RTX 3060'), 2), 'low');

// The lock, through Babylon's own rule: a picture is skipped until 1000/(maxFPS+1) ms have passed since the last one.
const everyNth = new Function(cut('function everyNth(', 'function paceWindows(') + ';return everyNth;')();
const run = (hz, target) => { const n = everyNth(hz, target), max = n > 1 ? hz / (n - .3) - 1 : 0, gaps = []; let last = 0;
  for (let i = 1; i <= hz * 4; i++) { const t = i * 1000 / hz + (i % 3 - 1) * .8; if (max && t - last < 1000 / (max + 1)) continue; gaps.push(Math.round((t - last) * hz / 1000)); last = t; }
  return { fps: hz / n, even: new Set(gaps.slice(1)).size === 1 && gaps[1] === n }; };
for (const [hz, target, fps] of [[60, 30, 30], [120, 30, 30], [90, 30, 30], [144, 30, 36], [60, 60, 60], [120, 60, 60], [75, 60, 75], [144, 60, 72], [120, 0, 120]]) { const r = run(hz, target); assert.equal(r.fps, fps, `${hz} Hz for ${target}`); assert(r.even, `${hz} Hz for ${target}: every picture stays as long as the next`); }

// The view scale eases past any number: depth is never equal to it, or Babylon rebuilds the whole gun (a third of a second).
const viewZ = new Function(cut('const VIEW_Z350=', '\n') + ';return viewZ422;')();
for (let s = .9999; s < 1.0002; s += 1e-7) assert(Math.abs(s - viewZ(s)) > 1e-6, String(s));
assert(!/viewProjection\.scaling\.set\(projection\.scale,projection\.scale,VIEW_Z350\)/.test(src));

// A life that ends looking down must not leave the next one leaning.
assert(src.includes('cam.updateUpVectorFromRotation=true') && !src.includes('updateUpVectorFromRotation=false'));

// The data saver: a saved setting, 30 everywhere, the quality from before comes back.
assert(html.includes('<select id="saver"><option value="off">Off</option><option value="on">On</option></select>'));
{ const els = { saver: { value: 'on' }, quality: { value: 'epic', dispatchEvent() {} } }, saved = {};
  const flip = new Function('$', 'saved', 'saver422', 'applyPace422', 'Event', cut('function switchSaver422(', '\n') + ';return switchSaver422;')((id) => els[id], saved, () => els.saver.value === 'on', () => {}, class {});
  flip(); assert.equal(els.quality.value, 'low'); els.saver.value = 'off'; flip(); assert.equal(els.quality.value, 'epic'); assert(!('saverBack422' in saved)); }
assert(src.includes('if(touchMode||saver422())return') && read('src/hof-gate-1.0.js').split("getElementById('saver')").length === 3, 'nothing is fetched ahead');

// The number on the screen counts what the game drew.
assert(src.includes('window.hofFrames=(window.hofFrames||0)+1') && read('src/hof-hudedit-1.0.js').includes('window.hofFrames'));
console.log('PASS smooth 422: weak computers, even lock, saver, straight view, gun shaders, honest counter');
