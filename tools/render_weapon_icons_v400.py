"""White weapon icons rendered from the game's own weapon models (Blender 5.3, bpy).

Each weapon's GLB (the file the game loads, snipers with their default optic) is lit from the side in an
orthographic view, then turned into a white icon: the silhouette is solid, and the model's own shading is
kept as a faint grey so the receiver, magazine, stock and sights still read. Muzzle points right.

Run: <venv with bpy>/bin/python tools/render_weapon_icons_v400.py [weapon ids...]
Writes assets/ui/weapon_icons400/<id>.png (512x170, transparent), used by the HUD, kill feed, kill message
and the lobby loadout cards.
"""
import json
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT = os.path.join(ROOT, 'assets', 'ui', 'weapon_icons400')
SOCKETS = json.load(open(os.path.join(ROOT, 'tools', 'weapons_v370', 'sockets_weapons.json')))
# The GLB each weapon id loads in game (catalog "file").
FILES = {w['id']: w['file'] for w in json.load(open(os.path.join(ROOT, 'src', 'catalog.json')))['WEAPONS'] if w.get('file')}
# Snipers carry their default optic in game: (optic file, display scale).
OPTICS = {'awp': ('optic_8x', 0.93), 'm24': ('optic_6x', 0.94), 'hellrider': ('optic_t3', 0.95)}
BOXES = {k: v['well'] for k, v in json.load(open(os.path.join(ROOT, 'src', 'catalog.json')))['WEAPON_SOCKETS'].items() if k in ('m870', 'spas12', 'm1014')}
SIZE = (512, 170)


def to_blender(p):
    # glTF / Babylon (x, y, z) -> Blender (x, -z, y), as the glTF importer maps it.
    return Vector((p[0], -p[2], p[1]))


def render(wid, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'weapons', FILES[wid]))
    if wid in OPTICS:
        optic, scale = OPTICS[wid]
        before = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'optics', 'v370', optic + '.glb'))
        s = SOCKETS[wid]['optic']
        for o in set(sc.objects) - before:
            if o.parent is None:
                o.location = to_blender([s[0], s[1] - 0.001, s[2]])
                o.scale = (scale, scale, scale)
    if wid in BOXES:  # the factory box magazine the game puts on these shotguns
        before = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'attachments', 'v433', 'att_sg_box.glb'))
        for o in set(sc.objects) - before:
            if o.parent is None:
                o.location = to_blender([0, *BOXES[wid]])
                o.scale = (1, 1, 0.8)
    white = bpy.data.materials.new('icon white')
    white.use_nodes = True
    bsdf = white.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Metallic'].default_value = 0
    meshes = [o for o in sc.objects if o.type == 'MESH' and o.visible_get()]
    for o in meshes:
        o.data.materials.clear()
        o.data.materials.append(white)
    bpy.context.view_layer.update()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in meshes:
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    c = (lo + hi) / 2
    length, height = hi.y - lo.y, hi.z - lo.z
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    sc.render.film_transparent = True
    aspect = max(2.2, length / max(height, 1e-3))
    sc.render.resolution_x = 1600
    sc.render.resolution_y = int(1600 / aspect * 1.08)
    sc.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    sun = bpy.data.lights.new('key', 'SUN')
    sun.energy, sun.angle = 3.0, 0.3
    so = bpy.data.objects.new('key', sun)
    sc.collection.objects.link(so)
    so.rotation_euler = (Vector((-1.0, 0.25, -1.2))).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = length * 1.04
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    # Seen from +X the muzzle (+Y after the import) points to the right of the image.
    co.location = c + Vector((2.0, 0.0, 0.0))
    co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def whiten(src, dst):
    import numpy as np
    from PIL import Image
    im = Image.open(src).convert('RGBA')
    im = im.crop(im.getbbox())
    a = np.asarray(im, np.float32) / 255
    alpha = a[..., 3]
    lum = a[..., :3].mean(-1)
    solid = alpha > 0.5
    lo, hi = (np.percentile(lum[solid], (4, 96)) if solid.any() else (0, 1))
    t = np.clip((lum - lo) / max(hi - lo, 1e-3), 0, 1)
    v = 0.80 + 0.20 * t  # white, with the model's shading kept as a faint grey
    rgb = np.stack([v * 0.975, v * 0.985, v], -1)
    out = Image.fromarray((np.dstack([rgb, alpha]) * 255).clip(0, 255).astype(np.uint8), 'RGBA')
    canvas = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    out.thumbnail((int(SIZE[0] * 0.97), int(SIZE[1] * 0.9)), Image.LANCZOS)
    canvas.alpha_composite(out, ((SIZE[0] - out.width) // 2, (SIZE[1] - out.height) // 2))
    canvas.save(dst, optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    ids = [a for a in sys.argv[1:] if a in FILES] or list(FILES)
    for wid in ids:
        tmp = os.path.join(OUT, wid + '_raw.png')
        render(wid, tmp)
        whiten(tmp, os.path.join(OUT, wid + '.png'))
        os.remove(tmp)
        print('wrote', wid)


if __name__ == '__main__':
    main()
