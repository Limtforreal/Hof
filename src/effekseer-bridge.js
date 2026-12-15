/* AEGIS Effekseer bridge
 * EffekseerForWebGL v1.80.8 (MIT). WebGL only; WebGPU and safe mode keep native VFX.
 * The bridge deliberately draws after Babylon's final scene pass and restores GL state.
 */
(function (global) {
  'use strict';

  const ROOT = new URL('../assets/effekseer/', document.currentScript ? document.currentScript.src : location.href).href;
  const EFFECTS = {
    impactRing: { file: 'Resources/Simple_Ring_Shape1.efk', loadScale: 1.0 },
    laserTest:  { file: 'Resources/Laser01.efk', loadScale: 1.0 },
    laserTest2: { file: 'Resources/Laser02.efk', loadScale: 1.0 }
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = true;
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Effekseer runtime script failed: ' + src));
      document.head.appendChild(script);
    });
  }

  function loadEffect(context, name, spec) {
    return new Promise((resolve) => {
      let settled = false;
      let effect = null;
      const finish = (ok, error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ name, effect: ok && effect && effect.isLoaded ? effect : null, error: error || null });
      };
      const timer = setTimeout(() => finish(!!(effect && effect.isLoaded), 'Effect load timed out'), 14000);
      try {
        const url = new URL(spec.file, ROOT).href;
        effect = context.loadEffect(url, spec.loadScale,
          () => finish(true),
          (message, failedUrl) => finish(false, String(message || 'Effect load failed') + ' ' + String(failedUrl || ''))
        );
        if (!effect) finish(false, 'Effekseer returned no effect handle');
        else if (effect.isLoaded) finish(true);
      } catch (error) {
        finish(false, error && error.message ? error.message : String(error));
      }
    });
  }

  class AegisEffekseerBridge {
    constructor(engine, camera, options) {
      this.engine = engine;
      this.camera = camera;
      this.options = options || {};
      this.context = null;
      this.effects = Object.create(null);
      this.handles = [];
      this.ready = false;
      this.state = 'INITIALIZING';
      this.error = null;
      this.impactClock = -Infinity;
      this.drawFailures = 0;
      this.backend = 'WEBGL';
    }

    async init() {
      if (!this.engine || this.engine.isWebGPU || this.backend !== 'WEBGL') {
        this.state = 'SKIPPED_WEBGPU';
        return this;
      }
      const safe = new URLSearchParams(location.search).get('safe') === '1';
      if (safe) {
        this.state = 'SKIPPED_SAFE_MODE';
        return this;
      }
      try {
        if (!global.effekseer) {
          await loadScript(new URL('effekseer.js?v=1808', ROOT).href);
        }
        if (!global.effekseer || typeof global.effekseer.initRuntime !== 'function') {
          throw new Error('Effekseer JavaScript API was not registered');
        }

        await new Promise((resolve, reject) => {
          let done = false;
          const timer = setTimeout(() => {
            if (!done) {
              done = true;
              reject(new Error('Effekseer WebAssembly initialization timed out'));
            }
          }, 18000);
          global.effekseer.initRuntime(
            new URL('effekseer.wasm', ROOT).href,
            () => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              resolve();
            },
            (error) => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              reject(error instanceof Error ? error : new Error('Effekseer WebAssembly failed to initialize'));
            }
          );
        });

        const gl = this.engine._gl || this.engine._context;
        if (!gl || typeof gl.getParameter !== 'function') {
          throw new Error('Babylon WebGL context is unavailable');
        }
        this.context = global.effekseer.createContext();
        if (!this.context) throw new Error('Effekseer context creation failed');

        this.context.init(gl, {
          instanceMaxCount: this.options.mobile ? 256 : 768,
          squareMaxCount: this.options.mobile ? 1536 : 4096,
          enableExtensionsByDefault: true,
          enablePremultipliedAlpha: false
        });
        // Safer with Babylon: Effekseer restores the GL state before returning.
        this.context.setRestorationOfStatesFlag(true);

        const results = await Promise.all(
          Object.entries(EFFECTS).map(([name, spec]) => loadEffect(this.context, name, spec))
        );
        for (const result of results) {
          if (result.effect) this.effects[result.name] = result.effect;
          else if (result.error) console.warn('[AEGIS/Effekseer]', result.name, result.error);
        }

        if (!this.effects.impactRing) {
          throw new Error('Effekseer runtime initialized, but Simple_Ring_Shape1.efk did not load');
        }

        this.ready = true;
        this.state = 'READY';
        return this;
      } catch (error) {
        this.error = error && error.message ? error.message : String(error);
        this.state = 'FALLBACK_NATIVE_VFX';
        this.ready = false;
        try {
          if (this.context && global.effekseer) global.effekseer.releaseContext(this.context);
        } catch (_) {}
        this.context = null;
        console.warn('[AEGIS/Effekseer] Native VFX fallback:', this.error);
        return this;
      }
    }

    play(name, position, scale, normal, color) {
      if (!this.ready || !this.context || !position) return null;
      const effect = this.effects[name];
      if (!effect || !effect.isLoaded) return null;
      try {
        const handle = this.context.play(effect, position.x, position.y, position.z);
        if (!handle) return null;
        const s = Number.isFinite(scale) ? scale : 1;
        handle.setScale(s, s, s);
        if (normal) {
          const nx = Number(normal.x) || 0;
          const ny = Number(normal.y) || 0;
          const nz = Number(normal.z) || 0;
          // Orient the effect's local +Z axis to the surface normal.
          const pitch = -Math.asin(Math.max(-1, Math.min(1, ny)));
          const yaw = Math.atan2(nx, nz);
          handle.setRotation(pitch, yaw, 0);
        }
        if (color && typeof handle.setAllColor === 'function') {
          handle.setAllColor(color[0], color[1], color[2], color[3] == null ? 1 : color[3]);
        }
        this.handles.push(handle);
        if (this.handles.length > 48) this.handles.splice(0, this.handles.length - 48);
        return handle;
      } catch (error) {
        this.error = error && error.message ? error.message : String(error);
        return null;
      }
    }

    impact(point, normal, surfaceKind, camo) {
      if (!this.ready || !point) return null;
      if (!['metal', 'concrete', 'wood'].includes(surfaceKind)) return null;
      const now = performance.now();
      if (now - this.impactClock < 75) return null;
      this.impactClock = now;
      const distance = this.camera && this.camera.position
        ? Math.hypot(point.x - this.camera.position.x, point.y - this.camera.position.y, point.z - this.camera.position.z)
        : 0;
      if (distance > (this.options.mobile ? 24 : 42)) return null;

      const n = normal || { x: 0, y: 1, z: 0 };
      const pos = {
        x: point.x + (n.x || 0) * 0.018,
        y: point.y + (n.y || 0) * 0.018,
        z: point.z + (n.z || 0) * 0.018
      };
      const tint = surfaceKind === 'metal' ? [1.0, 0.76, 0.48, 0.92]
        : surfaceKind === 'wood' ? [0.92, 0.68, 0.42, 0.88]
        : [0.76, 0.84, 0.96, 0.82];
      // Small, short-lived surface pulse; the existing AEGIS spark/smoke pool remains active.
      return this.play('impactRing', pos, surfaceKind === 'metal' ? 0.13 : 0.105, n, tint);
    }

    update(dt) {
      if (!this.ready || !this.context) return;
      try {
        this.context.update(Math.max(0, Math.min(0.1, dt || 0)) * 60);
        this.handles = this.handles.filter((handle) => {
          try { return !!handle.exists; } catch (_) { return false; }
        });
      } catch (error) {
        this.error = error && error.message ? error.message : String(error);
      }
    }

    render() {
      if (!this.ready || !this.context || !this.handles.length) return;
      try {
        // Babylon's final render/post-process pass has completed; draw on the default canvas.
        if (typeof this.engine.restoreDefaultFramebuffer === 'function') {
          this.engine.restoreDefaultFramebuffer();
        }
        const projection = this.camera.getProjectionMatrix().m;
        const view = this.camera.getViewMatrix().m;
        this.context.setProjectionMatrix(projection);
        this.context.setCameraMatrix(view);
        this.context.draw();
        if (typeof this.engine.wipeCaches === 'function') this.engine.wipeCaches(true);
        this.drawFailures = 0;
      } catch (error) {
        this.drawFailures++;
        this.error = error && error.message ? error.message : String(error);
        if (this.drawFailures >= 3) {
          this.ready = false;
          this.state = 'FALLBACK_NATIVE_VFX';
          console.warn('[AEGIS/Effekseer] Disabled after repeated draw errors:', this.error);
        }
      }
    }

    test(name) {
      if (!this.ready || !this.camera) return null;
      const effectName = name && this.effects[name] ? name : 'impactRing';
      const ray = this.camera.getForwardRay(4.5);
      const p = ray.origin.add(ray.direction.scale(4.5));
      const normal = { x: 0, y: 1, z: 0 };
      return this.play(effectName, p, effectName === 'impactRing' ? 0.22 : 0.55, normal, [0.78, 0.9, 1, 1]);
    }

    status() {
      return {
        state: this.state,
        version: '1.80.8',
        backend: this.backend,
        ready: this.ready,
        effects: Object.keys(this.effects),
        activeHandles: this.handles.length,
        drawFailures: this.drawFailures,
        error: this.error
      };
    }

    dispose() {
      this.ready = false;
      try {
        this.context?.stopAll();
        if (this.context && global.effekseer) global.effekseer.releaseContext(this.context);
      } catch (_) {}
      this.context = null;
      this.effects = Object.create(null);
      this.handles.length = 0;
      this.state = 'DISPOSED';
    }
  }

  global.AegisEffekseerBridge = {
    async create(engine, camera, options) {
      const bridge = new AegisEffekseerBridge(engine, camera, options);
      return bridge.init();
    }
  };
})(window);
