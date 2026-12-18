AEGIS 1.9.7 — MUZZLE SMOKE + OVERSIZED IMPACT FIX
==================================================

WHAT THIS PATCH FIXES
1. Removes the extra billboard smoke particle emitted at the weapon muzzle on every shot.
2. Keeps a smaller, warm muzzle flash and a shorter-range muzzle light.
3. Removes the large magenta outer impact plate that could cover the target/sight picture.
4. Keeps the compact X-shaped hit core and ballistic shards, including spread, gravity,
   drag, spin and fade. Headshots retain a brighter core and stronger shard impulse.
5. Keeps tracers, weapon recoil, hit registration, bot reaction and the rest of the HUD.

UPLOAD
- Replace index.html.
- Add src/aegis-1.9.7.js.
- Add src/aegis-1.9.7-hit.css.
- Keep the existing assets/textures/hof-hit/ folder from the 1.9.6 patch.
- The patch archive also includes those three textures for convenience.

After upload, close the game tab and reopen the same URL with ?v=197, then hard refresh.

VALIDATION
- JavaScript syntax check.
- Regression checks confirm no muzzle smoke call remains, the legacy outer burst is
  disabled, and ballistic hit-shard physics are retained.
- Hosted visual/FPS validation still requires a live match on the target device.
