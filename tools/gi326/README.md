# Baked light (3.26)

Rebuild `assets/gi/<map>_*.webp` after moving map geometry or lamps. Needs Python with `bpy`, `numpy`, `pillow`; run in an empty work directory.

1. In a running match on the Ultra preset, run `export.js` as an async function body with `scene` in scope. Save `meta` as `<map>.json` and the decoded `b64` as `<map>.bin`.
2. `python avg.py <map>` (mean surface colours); for End Game also `python sky.py`.
3. `python bake.py <map> 56 1536` (Cycles, CPU, tens of minutes). Lamps are in `<map>.lights.json` and must match `LAMPS` in `modules['gi326.js']`.
4. `python pack.py <map>`. Brightness per light group is `<map>.weights.json`; only this step is needed to retune it.

`harborwinter` (Winter Event, v373): its `harborwinter.lights.json` is written by `tools/winter_v373/build.py`, with every string light as a lamp of the group `glow`.
