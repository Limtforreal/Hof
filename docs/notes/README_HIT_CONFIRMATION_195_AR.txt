HALL OF FAME: BATTLEFRONT — AEGIS 1.9.5 HIT CONFIRMATION REWORK

BASE
This cumulative patch is based on the user's AEGIS 1.9.4 Vector3/Deploy patch. Keep the existing game assets and the 1.9.4 font files.

WHAT CHANGED
- Replaces the large camo-tinted character smoke puff with a compact, world-locked hit burst at the actual enemy impact point.
- Uses a camo-colored radial energy burst plus a small white impact core, with a short expansion/fade animation.
- Adds a distinct gold-white core for headshots.
- Does not spawn character hit effects on friendly bots.
- Fixes pellet weapons so the first actual enemy hit in a shot can trigger the effect even if an earlier pellet missed.
- Reduces the center hitmarker and replaces the large incoming-damage wedge with a small directional chevron.
- Does not change kill-message styling; that remains the next separate pass.
- Uses two pooled planes per active hit effect, capped at 12 pairs; no post-process pass is added.

UPLOAD
Upload/replace these paths in the website root (the contents inside AEGIS2_ALPHA):
1. index.html
2. src/aegis-1.9.5.js
3. src/aegis-1.9.5-hit.css
4. assets/textures/hof-hit/hit-burst.png
5. assets/textures/hof-hit/hit-core.png

Keep all other existing files, including src/aegis-1.9.4.css and assets/fonts/.
Then close the game tab, reopen the site, and hard-refresh. The index points to version 195 to bypass stale JS/CSS cache.

VERIFICATION
The JavaScript is syntax-checked and the patch is checked for all referenced paths. A browser/GPU visual test on the target phone still requires an in-game recording after upload.
