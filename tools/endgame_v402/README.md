# End Game map (4.0.2)

The compound, its rubble and the war around it are built in Blender (`bpy`) from the owner's pictures, then written for the game.

1. `build.py` (with `geo.py`, `scene.py`, `nature.py`, `mask.py`, `render.py`) makes the scene in an empty work folder `W`; textures come from Poly Haven (CC0).
2. `python export.py W map.json map.bin` writes what is seen (`assets/models/endgame/map_v402.bin`) and the numbers of the game: collision, stairs, doors, plants, props, scars, fires. `war.py` holds the wrecks, sandbags, fires and craters.
3. Put `map.json` between `// endgame402:begin` and `// endgame402:end` in the runtime; `node links.cjs <runtime>` prints the `spots` that join the bots' grid.
4. `ground.py` and `textures.py` write `assets/textures/endgame402`; `props.py` and `barrel.py` write the wrecks and the red drum (licences: in-game credits).
5. After moving geometry or fires, bake the light again: `tools/gi326`.
