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

This is a static HTML game with one Node.js serverless function for the update center.

- Project root directory: repository root (`.`)
- Framework preset: Other / None
- Build command: leave empty
- Output directory: leave empty
- The `/api/update` function is provided by `api/update.js`.
- The game entry point is `/`.

The `.vercelignore` file excludes tests, reports, rollback copies, and old source snapshots from the deployment upload while keeping the runtime files.

## HOF Update Center

Open `/update.html` on the deployed domain.

Required Vercel environment variables (Preview and Production):

- `GITHUB_TOKEN`: GitHub fine-grained token limited to this repository. Permissions: Contents Read and write, Pull requests Read and write, Checks Read-only, Metadata Read-only.
- `UPDATE_ADMIN_KEY`: a long, unique password used only to access the update page.
- Optional: `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BASE_BRANCH` if the repository owner/name/default branch changes. Defaults are `Limtforreal`, `Hof`, and `main`.

Never put the GitHub token in the HTML, game files, ZIP patches, or chat. Store it only as a Vercel environment variable.

### Update workflow

1. Open `/update.html`, enter the update-center key, and choose a small ZIP patch.
2. The browser validates the ZIP CRC, extracts it client-side, and validates every path. The inventory button lists the deployable files from the configured GitHub base branch (filtered using the project .vercelignore rules); it is a source inventory, not a private Vercel runtime filesystem listing. Patches may update only `index.html`, `sw.js`, and files under `src/`, `assets/`, or `vendor/`.
3. The API compares every patch path against the base tree, reports new versus replaced files, creates Git blobs, a dedicated `hof-update/...` branch, a commit, and a Pull Request. A matching path is replaced in the new Git tree; files omitted from the ZIP are left untouched.
4. Vercel creates a Preview deployment for the Pull Request.
5. Test the Preview. Use “Check Preview” in the update center.
6. The Publish button is enabled only after Vercel and the other checks report success and you explicitly confirm. It then merges the PR to `main`; Vercel can deploy production.

### Patch limits

- ZIP: up to 35 MB
- Files: up to 100
- Individual file: up to 15 MB (uploaded as 2 MB chunks)
- Total uncompressed content: up to 35 MB

Files larger than 15 MB need a separate large-asset storage path. Files up to 15 MB are uploaded in 2 MB chunks to stay under Vercel request-body limits.

## Local validation

- `node --check src/aegis-2.4.6.js`
- `node tests/run-all.cjs` runs every Node test (one process each) and prints a summary. `node tests/run-all.cjs lobby` runs only the files whose name contains `lobby`.

Tests read the live build from `index.html` and `sw.js` through `tests/current-build.cjs` (runtime file, lobby stylesheet, persistence script, shell cache name). After a release that bumps the runtime or a `?v=` number, they follow automatically and need no edit. `tests/service-worker.cjs` checks that every local `src/` asset in `index.html` is precached by `sw.js` with the same `?v=`, so a forgotten cache bump fails the suite.

Browser and GPU tests are Python scripts in `tests/` that also read the live runtime, through `tests/current_build.py`: shader compile and draw under OpenGL ES (`cinema_gles.py`, `sky_gles.py`, `mobile_render_gles.py`, `fsr_gles.py`, `storm_gles.py`), WebGL FSR and Web Audio in Chromium (`fsr_webgl.py`, `audio_browser.py`), and the lobby asset check (`check_lobby_assets.py`). They need Mesa EGL/GLES (`libegl1 libgles2 libegl-mesa0`), Python `playwright`, `beautifulsoup4`, `numpy`, `trimesh`, and Chromium at `/usr/bin/chromium`.
