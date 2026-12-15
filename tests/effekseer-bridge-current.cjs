const __CUR=require('./current-build.cjs');
// Contract test for the live src/effekseer-bridge.js (window.AegisEffekseerBridge).
// Replaces effekseer_bridge_smoke.cjs and effekseer-bridge-legacy.cjs, which were
// written against an older bridge API (HOFEffekseerBridge.create({...})).
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/effekseer-bridge.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// The bridge must load before the runtime that calls it.
assert(html.indexOf('<script src="src/effekseer-bridge.js') > 0 && html.indexOf('<script src="src/effekseer-bridge.js') < html.indexOf('src="src/'+__CUR.runtimeFile), 'bridge script loads before runtime script');
assert(fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile),'utf8').includes('effekseerBridge.render(dt,playing&&!paused)'), 'runtime renders the bridge each frame');

function makeSandbox({ search = '', failRing = false } = {}) {
  const calls = { scripts: [], wasm: null, init: null, loads: [], plays: [], updates: [], draws: 0, wipes: 0, released: 0, stopAll: 0 };
  const handle = () => ({ exists: true, setScale(...a) { this.scale = a; }, setRotation(...a) { this.rot = a; }, setAllColor(...a) { this.color = a; } });
  const context = {
    init(gl, opts) { calls.init = opts; },
    setRestorationOfStatesFlag(v) { calls.restore = v; },
    loadEffect(url, scale, onload, onerror) {
      calls.loads.push(url);
      const bad = failRing && url.includes('Simple_Ring');
      const effect = { isLoaded: !bad };
      setTimeout(() => (bad ? onerror('missing', url) : onload()), 0);
      return effect;
    },
    play(effect, x, y, z) { const h = handle(); calls.plays.push({ x, y, z, h }); return h; },
    update(frames) { calls.updates.push(frames); },
    setProjectionMatrix(m) { calls.projection = m; },
    setCameraMatrix(m) { calls.view = m; },
    draw() { calls.draws++; },
    stopAll() { calls.stopAll++; },
  };
  const window = {};
  window.effekseer = {
    initRuntime(url, ok) { calls.wasm = url; setTimeout(ok, 0); },
    createContext() { return context; },
    releaseContext() { calls.released++; },
  };
  const sandbox = {
    window, console: { warn() {}, log() {} }, URL, URLSearchParams, Promise, Math, Number, String, Object, Error,
    setTimeout, clearTimeout, performance: { now: () => sandbox.__now },
    location: { href: 'https://game.test/', search },
    document: { currentScript: { src: 'https://game.test/src/effekseer-bridge.js' }, createElement() { return {}; }, head: { appendChild(s) { calls.scripts.push(s.src); } } },
    __now: 1000,
  };
  vm.runInNewContext(source, sandbox, { filename: 'effekseer-bridge.js' });
  return { sandbox, calls, bridgeApi: window.AegisEffekseerBridge };
}

const gl = { getParameter() { return 0; } };
const vec = (x, y, z) => ({ x, y, z, add(o) { return vec(x + o.x, y + o.y, z + o.z); }, scale(n) { return vec(x * n, y * n, z * n); } });
const camera = {
  position: { x: 0, y: 0, z: 0 },
  getProjectionMatrix: () => ({ m: [1, 2] }),
  getViewMatrix: () => ({ m: [3, 4] }),
  getForwardRay: () => ({ origin: vec(0, 1, 0), direction: vec(0, 0, -1) }),
};

(async () => {
  // Normal WebGL start-up: runtime initialised from assets/effekseer, all effects loaded.
  {
    const { calls, bridgeApi } = makeSandbox();
    assert.equal(typeof bridgeApi?.create, 'function', 'window.AegisEffekseerBridge.create exists');
    const engine = { _gl: gl, wipeCaches() { calls.wipes++; } };
    const bridge = await bridgeApi.create(engine, camera, { mobile: true });
    assert.equal(bridge.state, 'READY');
    assert.equal(calls.wasm, 'https://game.test/assets/effekseer/effekseer.wasm');
    assert.equal(calls.init.instanceMaxCount, 256, 'mobile budget');
    assert.equal(calls.restore, true, 'GL state restoration enabled for Babylon');
    assert.deepEqual(calls.loads.map(u => u.split('/').pop()).sort(), ['Laser01.efk', 'Laser02.efk', 'Simple_Ring_Shape1.efk']);
    for (const u of calls.loads) assert(fs.existsSync(path.join(root, new URL(u).pathname)), 'effect file exists: ' + u);

    // Impacts: only on hard surfaces, rate-limited, distance-capped, offset along the normal.
    assert.equal(bridge.impact(vec(1, 0, 1), { x: 0, y: 1, z: 0 }, 'flesh'), null, 'no ring on soft targets');
    const h = bridge.impact(vec(1, 0, 1), { x: 0, y: 1, z: 0 }, 'metal');
    assert(h, 'metal impact plays');
    assert.equal(calls.plays.at(-1).y, 0.018, 'offset along surface normal');
    assert.deepEqual(h.scale, [0.13, 0.13, 0.13]);
    assert.equal(bridge.impact(vec(1, 0, 1), null, 'metal'), null, 'second impact within 75 ms is throttled');
    const box = calls.plays.length;
    bridge.options.mobile = true;
    assert.equal(bridge.impact(vec(100, 0, 0), null, 'concrete'), null, 'distant impact skipped');
    assert.equal(calls.plays.length, box);

    // Update clamps dt and render draws once per frame then wipes Babylon caches.
    bridge.update(1);
    assert.equal(calls.updates.at(-1), 6, 'dt clamped to 0.1 s (6 frames)');
    bridge.render();
    assert.equal(calls.draws, 1);
    assert.equal(calls.wipes, 1);
    assert.deepEqual(calls.projection, [1, 2]);

    assert.equal(bridge.status().version, '1.80.8');
    bridge.dispose();
    assert.equal(bridge.state, 'DISPOSED');
    assert.equal(calls.released, 1);
    assert.equal(bridge.play('impactRing', vec(0, 0, 0)), null, 'disposed bridge never plays');
  }

  // Safe mode and WebGPU keep the native VFX path.
  {
    const { bridgeApi } = makeSandbox({ search: '?safe=1' });
    assert.equal((await bridgeApi.create({ _gl: gl }, camera)).state, 'SKIPPED_SAFE_MODE');
    const { bridgeApi: api2 } = makeSandbox();
    assert.equal((await api2.create({ _gl: gl, isWebGPU: true }, camera)).state, 'SKIPPED_WEBGPU');
  }

  // A missing required effect falls back to native VFX instead of throwing.
  {
    const { calls, bridgeApi } = makeSandbox({ failRing: true });
    const bridge = await bridgeApi.create({ _gl: gl }, camera);
    assert.equal(bridge.state, 'FALLBACK_NATIVE_VFX');
    assert.equal(bridge.ready, false);
    assert.equal(calls.released, 1, 'context released on fallback');
  }

  console.log('Effekseer bridge (current API): init, budgets, impacts, render, safe/WebGPU skip, fallback: PASS');
})().catch(e => { console.error(e); process.exitCode = 1; });
