from pathlib import Path
import json
import trimesh
import numpy as np

root=Path(__file__).resolve().parent.parent
js=(root/'src/aegis-1.4.5.js').read_text()
html=(root/'index.html').read_text()
model=root/'assets/models/weapons/m416.glb'
legacy=root/'assets/models/weapons/m4_test.glb'
assert model.exists() and legacy.exists()
assert model.stat().st_size > 10_000_000
assert model.read_bytes()[:4] == b'glTF'
assert model.read_bytes() == legacy.read_bytes()
assert 'new URL(candidate,document.baseURI)' in js
assert "candidates.push(file.replace(/m416\\.glb$/,'m4_test.glb'))" in js
assert "throw new Error('M416 model missing (404). Upload assets/models/weapons/m416.glb" in js
assert 'src/aegis-1.4.5.js?v=145' in html
assert 'src/aegis-1.4.4.js' not in html

scene=trimesh.load(model,force='scene',process=False)
assert np.allclose(scene.bounds[0],[-.029,-.172,-.620],atol=.002)
assert np.allclose(scene.bounds[1],[.029,.064,.300],atol=.002)
print('PASS: canonical M416 asset, legacy alias, normalized GLB bounds, absolute URL resolution and 404 guidance')
