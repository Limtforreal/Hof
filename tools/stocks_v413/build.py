"""Replacement stocks (v413) from real models, all CC BY 4.0 (named in the game's credits):
  heavy      MAB GEN2 stock                heavypayload  f8b712a315254354963e9713e6e3a9ed
  tactical   B5 ORSOP                      heavypayload  70271ddc760b47bab4300049054ca6bf
  skeleton   SA58 Skele                    heavypayload  b726916c40584cb4bdb9097e3cb483f4
  precision  AR15 M4 M16 Sniper Rifle Stock Socksthecat  98cda92940374da49c55d62f3b2f5a2a

Run: <venv with bpy>/bin/python -I tools/stocks_v413/build.py <folder with <name>/scene.gltf> [names]
Writes assets/models/attachments/v413/att_<name>_stock.glb: metres, the middle of the tube at the joint at the origin,
butt towards +z, one mesh, 512 px WebP pictures. The gun's own length and height come from catalog.json (weapon.stock).
"""
import math
import os
import sys

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh
import numpy as np
from mathutils import Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'attachments', 'v413')
LENGTH = {'heavy': .262, 'tactical': .236, 'skeleton': .245, 'precision': .255}  # real parts, tube included
TRIS, PX = 4500, 512
TRIM = {'heavy': .012, 'tactical': .018, 'skeleton': .005, 'precision': .012}  # threads and latch that would stand between the gun and the part
DARK = {'heavy': .72, 'tactical': .5, 'skeleton': .6, 'precision': 1}  # the guns are darker than these scans of new parts

LOGOS = {'heavy': [(.011, .582, .046, .646), (.311, .582, .349, .646)],  # maker's marks in every picture: left, top, right, bottom
         'tactical': [(.325, .412, .392, .474), (.552, .296, .612, .358), (.243, .570, .305, .634), (.431, .666, .494, .730)]}


def clean(im, name):
    px = np.array(im.pixels[:], dtype=np.float32).reshape(PX, PX, 4)
    for x0, y0, x1, y1 in LOGOS.get(name, []):
        a, b, c, d = (round(v * PX) for v in (x0, x1, 1 - y1, 1 - y0))
        t = np.linspace(0, 1, b - a)[None, :, None]
        px[c:d, a:b] = px[c:d, a - 3:a].mean((0, 1)) * (1 - t) + px[c:d, b:b + 3].mean((0, 1)) * t
    if 'basecolor' in (im.name + im.filepath).lower():
        px[..., :3] *= DARK[name] ** (1 / 2.2)
    im.pixels = px.ravel().tolist()
    im.update()


def build(src, name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, name, 'scene.gltf'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in obs:
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix.Identity(4)
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, object=obs[0]):
        bpy.ops.object.join()
    ob = obs[0]
    ob.name = ob.data.name = 'stock'
    P = np.array([v.co for v in ob.data.vertices])
    lo, hi = P.min(0), P.max(0)
    tall = lambda sel: np.ptp(P[sel][:, 2])
    edge = .12 * (hi[1] - lo[1])
    if tall(P[:, 1] > hi[1] - edge) > tall(P[:, 1] < lo[1] + edge):  # the butt is the tall end: it must be at -Y (game +z)
        ob.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        P = np.array([v.co for v in ob.data.vertices])
        lo, hi = P.min(0), P.max(0)
    front = P[P[:, 1] > hi[1] - .02 * (hi[1] - lo[1])]
    mid = (front.min(0) + front.max(0)) / 2
    s = LENGTH[name] / (hi[1] - lo[1])
    ob.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -hi[1], -mid[2])))
    ob.data.transform(Matrix.Translation((0, TRIM[name], 0)))
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, .004, 0), plane_no=(0, 1, 0), clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > TRIS:
        m = ob.modifiers.new('d', 'DECIMATE')
        m.ratio = TRIS / n
        m.use_collapse_triangulate = True
    for m in ob.data.materials:
        m.name = 'stock ' + name
        m.use_backface_culling = True
    for im in bpy.data.images:
        if not im.size[0]:
            continue
        im.scale(PX, PX)
        clean(im, name)
    for o in bpy.context.scene.objects:
        o.select_set(o is ob)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'att_{name}_stock.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_animations=False,
                              export_image_format='WEBP', export_image_quality=86)
    Q = np.array([v.co for v in ob.data.vertices])
    print(name, 'tris', min(n, TRIS), os.path.getsize(path), 'top', round(Q[:, 2].max(), 4), 'toe', round(Q[:, 2].min(), 4), 'half width', round(Q[:, 0].max(), 4),
          'tube', (np.ptp(front, axis=0) * s).round(4))


for name in sys.argv[2:] or LENGTH:
    build(sys.argv[1], name)
