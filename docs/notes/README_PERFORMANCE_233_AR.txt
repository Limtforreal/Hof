AEGIS 2.3.3 — PERFORMANCE CORE

الهدف:
تحسين استقرار الإطارات على iPhone 14 وiPad Air 4 مع إبقاء High/Ultra materials and effects.

التغييرات:
1) Fixed-step bot simulation at 30 Hz on touch devices and 60 Hz on desktop, with render interpolation at display refresh.
   - AI, collision, firing and damage stay in the authoritative simulation.
   - Four 120 Hz collision substeps per 30 Hz simulation step preserve the previous movement integration rate.
2) Mobile static shadow caching.
   - Static world shadow map renders once after creation and is reused.
   - Animated operator meshes no longer cast into the mobile shadow map; their existing contact/blob shadows remain.
   - Operators continue to receive world shadows.
3) Adaptive internal render scale on all mobile output-resolution presets, not only Native.
   - High/Ultra material, texture and effect presets remain selected.
   - Internal backing resolution adjusts automatically from 92% down to 64% if measured FPS falls below 58.5.
   - Resolution recovers gradually when the frame rate is stable.
4) Mobile reflection updates use an adaptive 8/10-frame cadence.
5) Mobile material light slots remain at 8 to preserve the existing dock/beacon lighting setup.
6) Runtime profiler now reports adaptive scale, bot simulation cadence and static shadow cache state.

Known visual tradeoff:
On mobile, animated operator silhouettes no longer cast into the dynamic moon shadow map. Their existing contact/blob shadows remain, and operator meshes still receive static world shadows. Desktop retains the original full character shadow casters.

Install:
- Upload index.html
- Upload src/aegis-2.3.3.js
- Open with ?v=233

Optional diagnostics:
- Add &perf=1 to show CPU update, CPU render, GPU timer query (if supported), 1% low, draw calls, render scale, shadow cache and bot simulation cadence.

Validation:
- JavaScript syntax check.
- Fixed-step simulation/interpolation tests at 30/40/60/120 Hz.
- Integrated current bot AI, collision and combat simulation at 20/30/40/60/120 render Hz.
- Respawn teleport reset test.
- Adaptive resolution controller tests.
- Static shadow and reflection cadence tests.
- Existing bot, weapon, tracer, hit, laser, FSR and touch tests should be rerun against this build.

No iPhone/iPad FPS claim is made until the build is run on the target device. The adaptive render scale may reduce internal pixel resolution while keeping the selected High/Ultra material and effects settings.
