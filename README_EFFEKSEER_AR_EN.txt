AEGIS 2.0 — EffekseerForWebGL 1.80.8 integration
================================================

What this patch adds
--------------------
- EffekseerForWebGL v1.80.8 runtime (JavaScript + WebAssembly).
- The complete sample Resources folder and its .efk effects/textures.
- A Babylon.js/WebGL bridge that shares AEGIS' existing WebGL context.
- A small Effekseer ring pulse for bullet impacts on metal, concrete and wood.
- Native AEGIS particle VFX remain enabled as the fallback and are not replaced.

Install (InfinityFree / normal PHP hosting)
-------------------------------------------
Upload the contents of this patch into the same directory as the existing game:

1. Replace: index.html
2. Add:     src/aegis-1.8.8.js
3. Add:     src/effekseer-bridge.js
4. Add the whole folder: assets/effekseer/

Keep the folder names and letter case exactly as shown. Do not rename the .wasm
file or move the Resources folder. No PHP changes are required.

Runtime behavior
----------------
- Effekseer initializes asynchronously after Babylon has created the WebGL engine.
  It does not block the initial game boot.
- It runs on WebGL. If the game is explicitly launched with ?webgpu=1, Effekseer
  is skipped because this runtime uses WebGL.
- ?safe=1 skips Effekseer and retains the native AEGIS effects.
- The existing AEGIS muzzle flash, tracers, hit detection and particle pool remain.
- Effekseer adds a restrained impact-ring effect for metal/concrete/wood impacts.
- If the runtime, WASM, or effect resources fail to load, AEGIS falls back to its
  existing VFX without stopping the game.

Testing
-------
Open the game with:
  ?effekseerTest=1

This plays the included Simple_Ring_Shape1 sample effect in front of the camera
once the runtime is ready. Remove the query parameter for normal play.

For browser developer tools:
  window.hofEffekseerStatus()
  window.hofEffekseerTest('impactRing')
  window.hofEffekseerTest('laserTest')
  window.hofEffekseerTest('laserTest2')

Expected status when loaded:
  { state: "READY", version: "1.80.8", backend: "WEBGL", ready: true, ... }

Performance notes
-----------------
The bridge uses a smaller particle budget on touch devices and restores WebGL
state around Effekseer drawing so Babylon's renderer can continue safely.
Actual GPU timing and visual quality still need to be checked on the target phone.

Troubleshooting
---------------
- If status is FALLBACK_NATIVE_VFX, check that assets/effekseer/effekseer.wasm
  and assets/effekseer/Resources/ are uploaded and publicly reachable.
- Some hosts may require the .wasm MIME type to be application/wasm or
  application/octet-stream. The runtime fetches it as an ArrayBuffer.
- Clear the browser cache or change the ?v=188 query value after uploading.
- If graphics fail, open ?safe=1 to bypass Effekseer and preserve the original VFX.

Versioning / rollback
---------------------
The previous src/aegis-1.8.7.js is not overwritten. To roll back, restore the
previous index.html that points to src/aegis-1.8.7.js?v=187.

Third-party notice
------------------
EffekseerForWebGL v1.80.8
https://github.com/effekseer/EffekseerForWebGL
The upstream runtime identifies itself as MIT licensed. See the upstream
repository for the complete license text and notices.
