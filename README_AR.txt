HALL OF FAME: BATTLEFRONT — PATCH 1.8.7
ROOT FIX: INVISIBLE SPECULAR LIGHT HOTSPOTS

This is a cumulative code patch based on the 1.8.6 patch. It includes all 1.8.6 code and the new lighting correction.

ROOT CAUSE FOUND IN THE SOURCE
The asphalt still received the environment cubemap and a direct specular response. Four off-camera crane SpotLights and the directional moon light also retained specular energy. Therefore, the ground could show bright, concentrated highlights even when the lamp or moon source was outside the camera view. Patch 1.8.6 reduced some values but did not remove these paths.

WHAT 1.8.7 CHANGES
1. Asphalt is diffuse-lit only: no environment reflection, no direct specular, no metallic response and no clear coat.
2. The four crane floodlights keep their diffuse illumination and visible beam/fixture effects, but their specular contribution is set to black.
3. Moonlight keeps diffuse illumination but has no direct specular contribution, preventing an unseen directional source from drawing white ground glints.
4. Red beacons and lightning flash use diffuse-only light contribution.
5. Puddles retain the separate real-time planar scene reflection so they can reflect containers and the sky. Their additional direct specular is reduced to avoid sharp white flares.
6. Diagnostics now report ground environment/specular state, floodlight specular values and moon specular values.

INSTALL
This package contains a cumulative index.html and src/aegis-1.8.7.js overlay. It is based on the same 1.8.5/1.8.6 game build and includes the 1.8.6 code changes.
1. Upload index.html to the same game folder that currently contains the game's index.html.
2. Upload src/aegis-1.8.7.js into that folder's existing src directory.
3. Do not delete or replace assets, PHP files, CSS, or other source files.
4. Open the existing game URL with ?v=187&perf=1 added. If the game is installed in a subfolder, keep that same subfolder path.
5. If an old version is still cached, close the game tab and reopen the URL with v=187.

VALIDATION
- JavaScript syntax check.
- Smoke tests for diffuse-only crane/moon lights, matte non-metallic asphalt, no asphalt environment reflection, and puddle mirror retention.
- Patch boot path and cache-buster check.

LIMITATION
This patch is built from the actual 1.8.6 source and syntax/smoke-tested locally. It has not been deployed to the user's InfinityFree host and has not yet been visually GPU-tested on the target iPhone. The first in-game screenshot after uploading is needed to verify the visual result.
