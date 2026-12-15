const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'effekseer-bridge.js'), 'utf8');
const calls = { init: null, create: null, loads: [], plays: [], updates: [], draws: 0, wipes: 0, stops: 0, view: null, projection: null };
const fakeContext = {
  async loadEffect(file) { calls.loads.push(file); return { release() {} }; },
  play(effect, x, y, z) { calls.plays.push([x, y, z]); return { stop() { calls.stops++; }, setScale() {}, setRotation() {} }; },
  setProjectionMatrix(m) { calls.projection = m; },
  setCameraMatrix(m) { calls.view = m; },
  makeContextCurrent() {},
  update(frames) { calls.updates.push(frames); },
  draw() { calls.draws++; },
  stopAllEffects() {},
  release() {}
};
const runtime = {
  async initRuntime(opts) { calls.init = opts; },
  async createContext(opts) { calls.create = opts; return fakeContext; }
};
const sandbox = {
  console,
  URL,
  document: { baseURI: 'https://example.test/game/' },
  fetch: async () => ({ ok: true, json: async () => ({ version: 1, effects: { laserTest: '../Resources/00_Basic/Laser01.efkefc', impactMetal: 'impact_metal.efkefc' } }) }),
  window: null
};
sandbox.window = sandbox;
vm.runInNewContext(source, sandbox, { filename: 'effekseer-bridge.js' });

(async () => {
  const gl = { drawArrays() {} };
  const engine = { _gl: gl, wipeCaches() { calls.wipes++; } };
  const camera = {
    getViewMatrix() { return { m: new Float32Array(16).fill(1) }; },
    getProjectionMatrix() { return { m: new Float32Array(16).fill(2) }; },
    getForwardRay(distance) { return { origin: { x: 0, y: 1, z: 0 }, direction: { x: 0, y: 0, z: -1 } }; }
  };
  const bridge = sandbox.HOFEffekseerBridge.create({
    engine, camera, canvas: { width: 390, height: 844 }, getQuality: () => 'high',
    runtimeLoader: async () => runtime,
    manifestLoader: async () => ({ version: 1, effects: { laserTest: '../Resources/00_Basic/Laser01.efkefc', impactMetal: 'impact_metal.efkefc' } }),
    resolveURL: p => 'https://example.test/game/' + p
  });
  const report = await bridge.init();
  assert.strictEqual(report.state, 'ready');
  assert.strictEqual(calls.init.backend, 'webgl');
  assert.strictEqual(calls.create.graphicsContext, gl);
  assert.strictEqual(calls.loads.length, 2);
  assert(bridge.playImpact('metal', { x: 1, y: 2, z: 3 }));
  assert(bridge.test());
  assert.strictEqual(calls.plays.length, 2);
  bridge.render(1 / 60, true);
  assert.strictEqual(calls.updates.length, 1);
  assert(Math.abs(calls.updates[0] - 1) < 1e-6);
  assert.strictEqual(calls.draws, 1);
  assert.strictEqual(calls.wipes, 1);
  assert(calls.view && calls.projection);
  bridge.stopAll();
  assert.strictEqual(bridge.report().state, 'ready');
  bridge.release();
  assert.strictEqual(bridge.report().state, 'released');
  console.log('PASS Effekseer bridge mock: WebGL runtime init, shared Babylon context, manifest loading, impact/test playback, camera sync, frame update/draw, GL cache invalidation, stop/release.');
})().catch(error => { console.error(error); process.exitCode = 1; });
