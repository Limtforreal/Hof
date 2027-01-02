// v439: every device settles on the highest even frame rate it holds: weak ones on 30 with every pixel of the screen, better ones
// on 60, the strongest on 120. Solid things are drawn near first, and a surface facing away from a lamp asks for no shadow.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, a); return src.slice(i, j); };
const ctx = { modules: {}, Math, Number, Uint8Array }; vm.createContext(ctx);
{ const a = src.indexOf("modules['cinema430.js']="); vm.runInContext(src.slice(a, src.indexOf('\n})();', a) + 6), ctx); }
const c = ctx.modules['cinema430.js'];

const list = (hz) => [...c.rungs(hz)];
assert.deepEqual([60, 75, 90, 120, 144].map(list), [[1, 2], [1, 2], [1, 2, 3], [1, 2, 4], [1, 2, 4]]);

// A device: ms of graphics work at the full screen, ms of everything else, and its screen. One call every 2.2 s, four minutes.
const play = ({ gpu, cpu = 4, hz = 60, panel = hz, low = false, touch = true, least = .5, fixed = false, n = 1, factor = 1, heat = () => 1, windows = 110 }) => {
  const s = { hz, n, factor, min: least }; let moves = 0, pace = 0;
  for (let i = 0; i < windows; i++) { const ms = Math.max(cpu, gpu * s.factor ** 2) * heat(i), did = c.ladder(s, Math.min(panel, hz / s.n, 1000 / ms), i * 2.2, { low, touch, least, fixed }); if (did) moves++; if (did === 'pace') pace++; }
  return { fps: Math.round(Math.min(hz / s.n, 1000 / Math.max(cpu, gpu * s.factor ** 2))), factor: s.factor, moves, pace, stuck: s.stuck };
};
const is = (r, fps, factor, what) => assert.deepEqual([r.fps, r.factor], [fps, factor], what + ' ' + JSON.stringify(r));
is(play({ gpu: 30, low: true }), 30, 1, 'dead phone: 30 at the full screen');
assert(play({ gpu: 30, low: true }).moves <= 2, 'and it gets there at once');
assert.equal(play({ gpu: 45, low: true }).factor, 1, 'never fewer pixels at 30 on Low');
is(play({ gpu: 19, low: true }), 60, .9, 'nearly strong enough: 60 with nine tenths');
is(play({ gpu: 12, low: true }), 60, 1, 'a little stronger: 60 on Low');
is(play({ gpu: 15, hz: 90, low: true }), 67, 1, '90 Hz runs free above 60');
is(play({ gpu: 20 }), 60, .9, 'High or Epic gives a few pixels for 60');
is(play({ gpu: 7.5, hz: 120 }), 120, 1, 'strong phone: 120');
is(play({ gpu: 9.5, hz: 120 }), 120, .9, 'close to it: 120 with nine tenths');
is(play({ gpu: 14, hz: 120 }), 60, 1, 'not strong enough for 120: an even 60, all the pixels');
is(play({ gpu: 30, hz: 120, n: 2, low: true }), 30, 1, 'weak phone with a fast screen');
is(play({ gpu: 30, low: true, touch: false }), 60, .7, 'a weak computer starts from fewer pixels, for 60');
is(play({ gpu: 60, low: true, touch: false }), 30, .7, 'and one that is weaker still: 30');
// The player's own 60 is never taken away; only the size moves.
{ const r = play({ gpu: 40, low: true, fixed: true, least: .31 }); assert.deepEqual([r.pace, r.factor], [0, .62]); }
// A battery saver (30 pictures whatever is drawn): an even 30, and nobody blames the graphics.
{ const r = play({ gpu: 8, panel: 30 }); assert.deepEqual([r.pace, r.factor, r.stuck], [1, 1, true]); }
assert(!play({ gpu: 90 }).stuck);
// One bad moment changes nothing.
assert.equal(play({ gpu: 15.5, heat: (i) => (i % 9 === 4 ? 3 : 1) }).pace, 0);
assert.deepEqual([1, 2, 3, 9].map((n) => c.rungRetry(n) / 6e4), [10, 40, 160, 1440]);

// The quality of somebody who never picked one, and what becomes of it.
const start = (saved, tier, store = {}) => { const box = { saved, deviceTier309: tier, localKey: 'k', JSON, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } };
  vm.runInNewContext(cut('function startQuality439(){', '\nconst RENDER_PRESETS') + ';startQuality439()', box); return [saved.quality, saved.auto439]; };
assert.deepEqual(['low', 'mid', 'high', 'desktop'].map((t) => start({}, t)[0]), ['low', 'high', 'epic', 'high']);
assert.deepEqual(start({ quality: 'medium' }, 'high'), ['epic', 'epic'], 'the old default');
assert.deepEqual(start({ quality: 'medium', auto439: 'epic' }, 'high'), ['medium', 'epic'], 'a choice made since');
assert.deepEqual(start({ quality: 'ultra' }, 'low'), ['ultra', ''], 'a choice made before');
assert.deepEqual(start({ quality: 'epic', auto439: 'epic' }, 'high', { 'hof.less': 'high' }), ['high', 'high'], 'too much for it: one step down');
assert.deepEqual(start({ quality: 'epic', auto439: '' }, 'high', { 'hof.less': 'high' }), ['epic', ''], 'never against the player');

// Near first, by the nearest side of the box, worked out once a frame; ground, water and sky keep their places at the end.
{ const near = new Function(cut('const drawRank362=', 'function rainLimit232(') + ';return drawOrder362;')();
  const box = (name, x, half) => { const m = { name }; return { n: name + x, getMesh: () => m, getBoundingInfo: () => ({ boundingBox: { minimumWorld: { x: x - half, y: 0, z: -half }, maximumWorld: { x: x + half, y: 4, z: half } }, boundingSphere: { radiusWorld: half } }) }; };
  const scene = { f: 1, getFrameId() { return this.f; }, activeCamera: { globalPosition: { x: 0, y: 1, z: 0 } } }, things = [box('dock', 0, 30), box('wall', 60, 5), box('wall', 5, 5), box('wall', 30, 5)];
  const order = () => [...things].sort(near({}, 3, scene)).map((x) => x.n).join();
  assert.equal(order(), 'wall5,wall30,wall60,dock0'); scene.activeCamera.globalPosition.x = 60; assert.equal(order(), 'wall5,wall30,wall60,dock0'); scene.f = 2; assert.equal(order(), 'wall60,wall30,wall5,dock0'); }

// The patch finds Babylon's own lines, for the kind of shadow phones and computers use, and leaves cascades alone.
{ const vendor = fs.readFileSync(path.join(__dirname, '../vendor/babylon.js'), 'utf8'), line = 'shadow=computeShadowWithPCF3(vPositionFromLight{X}';
  assert(vendor.includes(line) && vendor.includes('float NdotLUnclamped;'));
  const inc = { lightFragment: line + ',a.b);\nshadow=computeShadowWithCSMPCF1(float(index{X}),b);' }, B = { Effect: { IncludesShadersStore: inc } };
  const patch = new Function(cut('function shadowFacing439(', 'function createGraphics(') + ';return shadowFacing439;')(); patch(B); const once = inc.lightFragment; patch(B);
  assert(once === inc.lightFragment && once.includes('if(preInfo.NdotLUnclamped>0.)\n#endif\n' + line) && once.endsWith('\nshadow=computeShadowWithCSMPCF1(float(index{X}),b);')); }

// A big surface in squares: every triangle once, each square with its own range.
{ const P = [], I = []; for (let i = 0; i < 3000; i++) { const x = (i % 60) * 2, z = (i / 60 | 0) * 2; P.push(x, 0, z, x + 1, 0, z, x, 0, z + 1); I.push(i * 3, i * 3 + 1, i * 3 + 2); }
  const made = [], mesh = { getIndices: () => new Uint32Array(I), getVerticesData: () => P, getBoundingInfo: () => ({ boundingBox: { minimum: { x: 0, z: 0 }, maximum: { x: 120, z: 100 } } }), setIndices(v) { this.out = v; }, releaseSubMeshes() {}, getWorldMatrix() {}, _updateSubMeshesBoundingInfo() {} };
  const B = { VertexBuffer: { PositionKind: 'p' }, SubMesh: class { constructor(m, v, vc, from, n) { made.push([from, n]); } } };
  const n = new Function(cut('function squares439(', 'function buildBDay416(') + ';return squares439;')()(B, mesh);
  assert(n > 8 && n <= 36 && made.length === n); const key = (a, i) => a[i] + ',' + a[i + 1] + ',' + a[i + 2], all = new Set(); for (let i = 0; i < mesh.out.length; i += 3) all.add(key(mesh.out, i));
  assert.equal(all.size, 3000); assert.equal(made.reduce((a, [, k]) => a + k, 0), 9000); }
console.log('PASS frame ladder 439');
