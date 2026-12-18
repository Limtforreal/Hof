AEGIS 2.1.9 — MOBILE RENDER

- Mobile Performance preset: five bilinear taps, one-pass reconstruction and local sharpening (alternative to FSR 1 EASU/RCAS, not identical image reconstruction). Native output and internal ratio unchanged. Other FSR presets use reference EASU/RCAS. To compare original FSR Performance use ?v=219&perf=1&fsrReference=1.
- Mobile shadow/reflection updates staggered; same 3/5 frame cadence except one-frame deferral on collisions.
- Skip sky lightning computations when inactive.
- Diagnostic overlay: output and internal resolution, active upscaling path, draw calls if supported.
- No changes to AI, weapon physics, hit FX, maps, Camos, outlines, materials or gameplay.
Install: upload index.html and src/aegis-2.1.9.js over 2.1.8. Open ?v=219&perf=1.
Test on iPad with identical settings; compare reference vs mobile path, FPS, 1% low and GPU time. Real iPad FPS not measured here.
