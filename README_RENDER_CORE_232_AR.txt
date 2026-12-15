AEGIS 2.3.2 – RENDER CORE
Base: 2.3.1 GPU Visibility. Apply patch over 2.3.1 or use full build. Open ?v=232.

- On mobile, the procedural atmosphere is sorted after opaque meshes in the same render group, allowing depth rejection of hidden sky fragments, while transparent meshes retain their original ordering. Cubemap fallback retains previous opaque ordering. The reflection render target uses the same sort if supported.
- The atmosphere returns the existing fog color directly for directions at or below -0.06, where the original smoothstep is exactly zero.
- On supported mobile WebGL2 backends, use Babylon 8 GPU particle simulation for rain. Active cap is estimated from emission rate and mean lifetime, with the existing color, size, gravity, lifetime and storm settings. Different particle sampling/recycling can alter the precise rain pattern. CPU fallback on unsupported/failed setup or readiness timeout; ?rainCPU=1 forces CPU. GPU rain is cleared when stopped (CPU particles retain original drain behavior).
- Skip updates to the disabled fallback ocean texture and mesh while the procedural water is active; accumulate phase for a fallback.
- ?v=232&renderLegacy=1 uses CPU rain and the previous opaque ordering. It does not revert the other optimizations. ?perf=1 reports the rain backend and active count as part of the existing diagnostic overlay.
- No change to presets, resolution, dynamic-resolution policy, character count, damage, attachments, hit effects, or shadow/reflection resolution.

Tests: Node syntax; mock stable sorting and rain lifecycle/cap/fallback; existing occlusion, skinning, atlas, multitouch, laser, hit and tracer tests; GLSL ES compilation and upscaling rendering on Mesa software OpenGL ES. No live Babylon Safari/iPhone/iPad frame benchmark was available. Actual GPU rain and sky rendering need device validation; stable 60 FPS is not guaranteed.

References (Babylon.js pinned engine 8.0.0):
https://github.com/BabylonJS/Babylon.js/blob/8.0.0/packages/dev/core/src/Particles/gpuParticleSystem.ts
https://doc.babylonjs.com/features/featuresDeepDive/particles/particle_system/gpu_particles/
https://doc.babylonjs.com/features/featuresDeepDive/materials/advanced/transparent_rendering/
