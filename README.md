# HOF — Hall of Fame

HOF is a browser-based AEGIS game build. The production entry point is `index.html`; static game assets are under `assets/`, source modules and styles are under `src/`, and the persistent cache worker is `sw.js`.

## Current source baseline

- Game UI: AEGIS / HOF 2.4.6
- Main runtime: `src/aegis-2.4.6.js`
- Stylesheets: `src/*.css`, linked in `index.html` in cascade order (`src/hof-noir-5.0.css` last)
- Menus and touch HUD: `src/hof-ui-2.5.0.js`; the old header and panels in `index.html` stay hidden and only hold values and settings
- Accounts and cloud save: `src/hof-cloud-1.0.js`; online and Wi-Fi matches: `src/hof-net-1.0.js`
- Persistent cache worker: `sw.js` (bump `aegis-shell-vN` and the `?v=` of every changed file)

## Deploy on Vercel

This is a static HTML game.

- Project root directory: repository root (`.`)
- Framework preset: Other / None
- Build command: leave empty
- Output directory: leave empty
- The game entry point is `/`.

The `.vercelignore` file excludes tests, reports, rollback copies, and old source snapshots from the deployment upload while keeping the runtime files.

## Local validation

- `node --check src/aegis-2.4.6.js`
- `npx --yes --package typescript@5.9.3 -- node tests/run-all.cjs` runs every Node test (one process each) and prints a summary. `node tests/run-all.cjs lobby` runs only the files whose name contains `lobby`.

Tests read the live build from `index.html` and `sw.js` through `tests/current-build.cjs` (runtime file, lobby stylesheet, persistence script, shell cache name). After a release that bumps the runtime or a `?v=` number, they follow automatically and need no edit. `tests/service-worker.cjs` checks that every local `src/` asset in `index.html` is precached by `sw.js` with the same `?v=`, so a forgotten cache bump fails the suite.

Browser and GPU tests are Python scripts in `tests/` that also read the live runtime, through `tests/current_build.py`: shader compile and draw under OpenGL ES (`cinema_gles.py`, `sky_gles.py`, `mobile_render_gles.py`, `fsr_gles.py`, `storm_gles.py`), WebGL FSR and Web Audio in Chromium (`fsr_webgl.py`, `audio_browser.py`), and the lobby asset check (`check_lobby_assets.py`). They need Mesa EGL/GLES (`libegl1 libgles2 libegl-mesa0`), Python `playwright`, `beautifulsoup4`, `numpy`, `trimesh`, and Chromium at `/usr/bin/chromium`.
