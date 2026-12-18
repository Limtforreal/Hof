AEGIS 2.4.0 — CINEMATIC INDEPENDENT MULTIPLAYER LOBBY

Design direction
- Warzone-inspired squad presentation: four operators centered in a dedicated industrial squad bay, with fireteam roster and playlist on the left, session/loadout cards on the right, and match settings + Deploy along the bottom.
- Taste-skill principles applied: one coherent tactical design system, clear hierarchy, restrained accents, responsive layout, accessible focus states, real in-project operator portraits/weapon art, and browser-oriented validation.
- The lobby scene is separate from Harbor/gameplay maps. It uses the existing Babylon Engine and the existing #view canvas; it does not create a second WebGL context or render the gameplay map as its backdrop.

Scene work
- Added a dedicated squad presentation frame, cyan/amber emissive trims, raised presentation deck, rear inset panels and framing beams to the existing procedural hangar.
- Reframed the landscape camera for a larger four-operator composition while retaining the two-row portrait layout.
- Kept the four operator instances cloned from existing black/tan GLB templates, preserving their idle animation groups and existing loadout attachment pipeline.
- Added stage metadata overlays for AEGIS / Multiplayer Operations, Independent Squad Bay, and local fireteam readiness.

Performance safeguards
- Camera transforms and operator layout are recalculated only when switching portrait/landscape layouts.
- Cosmetic operator sway and weapon hand/IK posing are updated at 30 Hz; the gameplay simulation, weapon logic, damage, movement and match loop are unchanged.
- Lobby-only cloned weapon models and attachment meshes are released when Deploy succeeds, then rebuilt when returning to the lobby. This avoids keeping a second set of weapon/attachment assets resident during gameplay.
- The lobby renders through the existing engine loop and switches to the gameplay scene when deploying. No extra WebGL context, full-screen post-process or new external runtime dependency was added.
- Existing menu panels disable backdrop-filter on touch devices.

UI and behavior
- Existing HOF navigation, roster, playlist availability, active loadout link, match preset, local progression and Deploy action are retained.
- Lobby session card explicitly identifies the environment as an independent squad bay, not a gameplay map.
- Responsive landscape and portrait layouts are retained; reduced-motion and keyboard focus styles are included.

Install
1. Upload/replace the included files while preserving the AEGIS2_ALPHA folder structure.
2. Keep sw.js at the site root and serve over HTTPS or localhost.
3. Open with ?v=240. The Service Worker shell cache is bumped to v240; the persistent asset cache remains stable to avoid redownloading the full game.
4. If an old lobby remains visible, reload after the Service Worker updates.

Diagnostics
- window.hofLobbySceneReport240() reports scene readiness, mesh count, operator count, templates, weapon previews, warmed materials and the independent-scene mode.
- Existing window.hofStorageReport() continues to report local cache/storage status.

Validation performed
- Node syntax check on the new game script.
- Dedicated Babylon-mock lobby test: scene creation, four operator instances, portrait/landscape layout caching, squad visibility, Operators-tab solo view, visibility lifecycle and independent scene report.
- CSS parser check, HTML parse/unique-ID check, local asset reference check, and Service Worker shell/version checks.
- A live Safari/iPhone WebGL render is not available in this environment; final visual sizing, operator framing and actual device performance still require a real browser run.
