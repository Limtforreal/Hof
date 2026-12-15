const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

global.window = {};
global.document = { currentScript: { src: 'https://game.test/src/effekseer-bridge.js' } };
vm.runInThisContext(fs.readFileSync(require("node:path").join(__dirname, "../src/effekseer-bridge.js"), "utf8"));

(async () => {
  const calls = { init: [], context: [], loaded: [], played: [], updates: [], projections: [], cameras: [], draws: 0, wipes: 0 };
  const gl = { drawArrays() {} };
  const mockContext = {
    async loadEffect(url) { calls.loaded.push(url); return { url, release() {} }; },
    play(effect, x, y, z) { calls.played.push({ effect: effect.url, x, y, z }); return { stop() {} }; },
    update(dt) { calls.updates.push(dt); },
    setProjectionMatrix(m) { calls.projections.push(m); },
    setCameraMatrix(m) { calls.cameras.push(m); },
    draw() { calls.draws++; },
    release() {}
  };
  const bridge = window.HOFEffekseerBridge.create({
    engine: { _gl: gl, wipeCaches() { calls.wipes++; } },
    camera: {
      computeWorldMatrix() {},
      getProjectionMatrix() { return { m: [1, 2, 3, 4] }; },
      getViewMatrix() { return { m: [5, 6, 7, 8] }; },
      getForwardRay() { return { origin: { x: 1, y: 2, z: 3 }, direction: { x: 0, y: 0, z: -1 } }; }
    },
    getQuality: () => "high",
    resolveURL: p => "https://game.test/" + p,
    runtimeLoader: async () => ({
      async initRuntime(o) { calls.init.push(o); },
      async createContext(o) { calls.context.push(o); return mockContext; }
    }),
    manifestLoader: async () => ({
      effects: {
        laserTest: "../Resources/00_Basic/Laser01.efkefc",
        muzzle: "muzzle_flash.efkefc",
        impactMetal: "impact_metal.efkefc"
      }
    })
  });

  const report = await bridge.init();
  assert.equal(report.state, "ready");
  assert.deepEqual(calls.init[0].backend, "webgl");
  assert.equal(calls.context[0].graphicsContext, gl);
  assert.equal(calls.loaded.length, 3);
  assert.equal(bridge.test(), true);
  bridge.play("muzzle", { x: 4, y: 5, z: 6 }, { minGap: 0 });
  bridge.playImpact("metal", { x: 7, y: 8, z: 9 });
  assert.equal(calls.played.length, 3);
  assert.deepEqual(calls.played[1], {
    effect: "https://game.test/assets/effekseer/effects/muzzle_flash.efkefc",
    x: 4, y: 5, z: 6
  });
  assert.equal(bridge.render(1 / 60, true), true);
  assert.equal(calls.updates[0], 1);
  assert.deepEqual(calls.projections[0], [1, 2, 3, 4]);
  assert.deepEqual(calls.cameras[0], [5, 6, 7, 8]);
  assert.equal(calls.draws, 1);
  assert.equal(calls.wipes, 1);

  const projectRoot = require("node:path").join(__dirname, "..");
  const html = fs.readFileSync(require("node:path").join(projectRoot, "index.html"), "utf8");
  const bundle = fs.readFileSync(require("node:path").join(projectRoot, "src/aegis-2.4.6.js"), "utf8");
  assert.ok(html.indexOf('src/effekseer-bridge.js?v=189') < html.indexOf('src/aegis-2.4.6.js?v=192'));
  assert.match(bundle, /HOFEffekseerBridge\?\.create/);
  assert.match(bundle, /effekseerBridge\.init\(\)/);
  assert.match(bundle, /effekseerBridge\.render\(dt,playing&&!paused\)/);

  const missing = window.HOFEffekseerBridge.create({
    engine: { _gl: gl },
    camera: {},
    runtimeLoader: async () => { throw new Error("runtime files missing"); }
  });
  const missingReport = await missing.init();
  assert.equal(missingReport.state, "unavailable");
  assert.match(missingReport.lastError, /runtime files missing/);
  assert.equal(missing.render(1 / 60), false);

  console.log("PASS Effekseer bridge: shared WebGL context, runtime loading, effect routing, camera sync, post-scene draw and graceful fallback.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
