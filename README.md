# HOF — Hall of Fame

HOF is a browser-based AEGIS game build. The production entry point is `index.html`; static game assets are under `assets/`, source modules and styles are under `src/`, and the persistent cache worker is `sw.js`.

## Current source baseline

- Game UI: AEGIS / HOF 2.4.6
- Main runtime: `src/aegis-2.4.6.js`
- Lobby stylesheet: `src/aegis-lobby-2.4.17.css` (all lobby styles in one file)
- Lobby UI scripts: `src/aegis-lobby-ui-2.4.12.js`, `src/aegis-lobby-rotate-2.4.13.js`, `src/aegis-lobby-ui-2.4.15.js`
- Persistent cache worker: `sw.js` (shell cache v258)
- The game currently uses a local match/session architecture. This package does not add online multiplayer servers, account authentication, cloud saves, or a remote matchmaking backend.

## Deploy on Vercel

This is a static HTML game.

- Project root directory: repository root (`.`)
- Framework preset: Other / None
- Build command: leave empty
- Output directory: leave empty
- The game entry point is `/`.

The `.vercelignore` file excludes tests, reports, rollback copies, and old source snapshots from the deployment upload while keeping the runtime files.

## ChatGPT game updates

The manual `ChatGPT Update` GitHub Actions workflow can turn a written game-change request into a pull request.

1. Add your OpenAI API key as a repository Actions secret named `OPENAI_API_KEY` (`Settings` → `Secrets and variables` → `Actions`). Never paste the key into the workflow input, source files, or chat.
2. In `Actions` → `ChatGPT Update` → `Run workflow`, enter the requested change.
3. The workflow sends the tracked game source (`index.html`, `sw.js`, and `src/`) plus your request to OpenAI. It accepts changes only to those paths, pushes a dedicated branch, and opens a pull request.
4. The Node.js tests run before the workflow requests squash auto-merge (including the TypeScript scope check). If tests fail, the pull request remains open for review and is not auto-merged. GitHub repository settings must allow auto-merge; required branch protection checks and approvals still apply.

The API key is available only to the patch-generation step; the GitHub token is used only to push the branch and manage the pull request. OpenAI receives the game source included in the request. The workflow does not modify assets, tests, documentation, or its own configuration.

## Local validation

- `node --check src/aegis-2.4.6.js`
- `npx --yes --package typescript@5.9.3 -- node tests/run-all.cjs` runs every Node test (one process each) and prints a summary. `node tests/run-all.cjs lobby` runs only the files whose name contains `lobby`.

Tests read the live build from `index.html` and `sw.js` through `tests/current-build.cjs` (runtime file, lobby stylesheet, persistence script, shell cache name). After a release that bumps the runtime or a `?v=` number, they follow automatically and need no edit. `tests/service-worker.cjs` checks that every local `src/` asset in `index.html` is precached by `sw.js` with the same `?v=`, so a forgotten cache bump fails the suite.

Browser and GPU tests are Python scripts in `tests/` that also read the live runtime, through `tests/current_build.py`: shader compile and draw under OpenGL ES (`cinema_gles.py`, `sky_gles.py`, `mobile_render_gles.py`, `fsr_gles.py`, `storm_gles.py`), WebGL FSR and Web Audio in Chromium (`fsr_webgl.py`, `audio_browser.py`), and the lobby asset check (`check_lobby_assets.py`). They need Mesa EGL/GLES (`libegl1 libgles2 libegl-mesa0`), Python `playwright`, `beautifulsoup4`, `numpy`, `trimesh`, and Chromium at `/usr/bin/chromium`.
