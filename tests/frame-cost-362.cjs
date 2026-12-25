// Less work per frame, same picture: every joint the grip solver moved is up to date, and a shader is only taken as fitting while nothing changed.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const root = path.join(__dirname, '..'), game = fs.readFileSync(path.join(root, 'src/aegis-2.4.6.js'), 'utf8'), B = require(path.join(root, 'vendor/babylon.js'));
const cut = (a, b) => { const i = game.indexOf(a), j = game.indexOf(b, i); assert(i >= 0 && j > i, a); return game.slice(i, j); };
let seed = 362; const rnd = (a, b) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
const engine = new B.NullEngine(), scene = new B.Scene(engine), vec = (x, y, z) => new B.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The arm solver, with a twist joint between elbow and wrist: a forced update of everything afterwards must change nothing.
const ik = vm.createContext({ B, vec, clamp, Math });
vm.runInContext(cut('function lobbyAimBone(', 'function lobbyReachHand') + cut('function lobbyWorld340(', '// 3.76 showcase stance') + cut('function lobbyOrtho340(', 'function lobbyCurl340'), ik);
const names = ['root', 'hips', 'spine', 'shoulder', 'elbow', 'twist', 'wrist', 'finger'], J = {};
names.forEach((n, i) => { const t = J[n] = new B.TransformNode(n, scene); t.parent = J[names[i - 1]] || null; });
for (let k = 0; k < 200; k++) {
  for (const n of names) { J[n].position.set(rnd(-.1, .1), rnd(.1, .3), rnd(-.1, .1)); J[n].rotationQuaternion = B.Quaternion.RotationYawPitchRoll(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); }
  J.root.scaling.set(1, 1, k % 2 ? 1 : -1); J.root.position.set(rnd(-20, 20), 0, rnd(-20, 20));
  const sh = ik.lobbyWorld340(J.shoulder), target = sh.add(vec(rnd(-.2, .2), rnd(-.2, .2), rnd(-.2, .2)));
  ik.lobbyTwoBone340(J.shoulder, J.elbow, J.wrist, target, vec(rnd(-1, 1), -1, rnd(-1, 1)));
  ik.lobbyAlignFrame340(J.wrist, vec(1, 0, 0), vec(0, 1, 0), vec(rnd(-1, 1), 1, rnd(-1, 1)), vec(1, rnd(-1, 1), .2), true);
  const got = names.slice(0, 7).map((n) => J[n].getWorldMatrix().asArray().slice()); J.finger.computeWorldMatrix(true);
  names.slice(0, 7).forEach((n, i) => J[n].getWorldMatrix().asArray().forEach((v, x) => assert(Math.abs(v - got[i][x]) < 1e-5, 'stale ' + n)));
}

// The rain soaks in with numbers alone.
const wet = cut('function wetGround360(', '// Daylight perimeter'); for (const k of ['roughness', 'specularIntensity', 'environmentIntensity']) assert(!new RegExp('m\\.' + k + '=').test(wet) && wet.includes('m._' + k + '='), k);
{ const w = cut('setWetness(value,premium)', '// The shared probe has a fixed intensity') + cut('// The shared probe has a fixed intensity', 'puddleBatch){'); for (const k of ['gmat.albedoColor=', 'water.albedoColor=', 'water.roughness=', 'puddleMat.albedoColor=', 'puddleMat.roughness=', 'puddleMat.environmentIntensity=']) assert(!w.includes(k), k); }
{ const m = new B.PBRMaterial('g', scene); m._roughness = .4; m._specularIntensity = .6; m._environmentIntensity = .7; assert.deepEqual([m.roughness, m.specularIntensity, m.environmentIntensity], [.4, .6, .7]); }

// The short answer to "does the shader still fit" is given only while nothing changed; every change goes the full way.
{ const color = { v: true }, sc = { clipPlane: null, getEngine: () => ({ getColorWrite: () => color.v }) }; let asked = 0;
  class M { constructor() { this.checkReadyOnEveryCall = false; } getScene() { return sc; } isReadyForSubMesh() { asked++; return 'full'; } }
  const q = vm.createContext({}); vm.runInContext(cut('function quickReady362(', 'function installVisibility231('), q); q.quickReady362(M.prototype);
  const m = new M(), thin = { hasThinInstances: false }, effect = { ok: true, isReady() { return this.ok; } }, d = { isDirty: false, DEPTHPREPASS: false }, w = { effect, _wasPreviouslyReady: true, _wasPreviouslyUsingInstances: false }, sub = { _drawWrapper: w, materialDefines: d, getRenderingMesh: () => thin };
  const ask = () => m.isReadyForSubMesh({}, sub, false); assert.equal(ask(), true); assert.equal(asked, 0);
  for (const [o, k, v] of [[d, 'isDirty', true], [thin, 'hasThinInstances', true], [color, 'v', false], [sc, 'clipPlane', {}], [effect, 'ok', false], [w, '_wasPreviouslyReady', false], [w, '_wasPreviouslyUsingInstances', true], [w, 'effect', null], [m, 'checkReadyOnEveryCall', true]]) { const was = o[k]; o[k] = v; assert.equal(ask(), 'full', k); o[k] = was; assert.equal(ask(), true); } }
console.log('frame cost: PASS'); process.exit(0);
