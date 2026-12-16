"""Renders the catalog icons of the v370 rifles (with their default optic) on a transparent background.

Run: <venv with bpy>/bin/python tools/weapons_v370/render_icons.py
Writes assets/weapons/v370/<id>.png (560x220, HUD and loadout) and assets/ui/hof154/weapon-<id>.webp
(420x165, lobby hub cards). Muzzle points left like the rest of the icon set.
"""
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SOCKETS = json.load(open(os.path.join(HERE, 'sockets_weapons.json')))
# Weapon id -> (default optic file, display scale used in game by opticDisplayScale).
OPTICS = {'awp': ('optic_8x', 0.93), 'm24': ('optic_6x', 0.94)}


def babylon_to_blender(p):
    # Babylon (x, y, z) = glTF (x, y, z) in the game's right-handed scenes; the importer maps glTF (x, y, z) -> Blender (x, -z, y).
    return Vector((p[0], -p[2], p[1]))


def render(wid):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'weapons', 'v370', wid + '.glb'))
    optic, scale = OPTICS[wid]
    before = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'optics', 'v370', optic + '.glb'))
    socket = SOCKETS[wid]['optic']
    for o in set(sc.objects) - before:
        if o.parent is None:
            o.location = babylon_to_blender([socket[0], socket[1] - 0.001, socket[2]])
            o.scale = (scale, scale, scale)
    meshes = [o for o in sc.objects if o.type == 'MESH']
    bpy.context.view_layer.update()
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for o in meshes:
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    c = (lo + hi) / 2
    length = hi.y - lo.y
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 48
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = 1120, 440
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 1.0
    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.056, 0.064, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.0

    def light(name, d, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy, ld.size, ld.color = energy, size, color
        ob = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(ob)
        ob.location = c + Vector(d)
        ob.rotation_euler = (c - ob.location).to_track_quat('-Z', 'Y').to_euler()

    light('key', (-0.9, 0.25, 0.8), 9, 0.9, (1.0, 0.96, 0.9))
    light('rim', (0.5, -0.2, 0.9), 16, 0.6, (0.7, 0.85, 1.0))
    light('under', (-0.6, 0.0, -0.7), 2.5, 1.2, (0.9, 0.9, 1.0))
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = length * 1.06
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    # Left side of the weapon (Blender -X after the import): the muzzle (+Y) points left like the rest of the set.
    co.location = c + Vector((-2.0, 0.0, 0.0))
    co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
    out = os.path.join(ROOT, 'assets', 'weapons', 'v370', wid + '_hi.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    return out


def main():
    from PIL import Image
    for wid in OPTICS:
        hi = render(wid)
        im = Image.open(hi).convert('RGBA')
        bbox = im.getbbox()
        im = im.crop(bbox)
        for size, path, kind in (((560, 220), os.path.join(ROOT, 'assets', 'weapons', 'v370', wid + '.png'), 'png'),
                                 ((420, 165), os.path.join(ROOT, 'assets', 'ui', 'hof154', 'weapon-' + wid + '.webp'), 'webp')):
            canvas = Image.new('RGBA', size, (0, 0, 0, 0))
            fit = im.copy()
            fit.thumbnail((int(size[0] * 0.94), int(size[1] * 0.9)), Image.LANCZOS)
            canvas.alpha_composite(fit, ((size[0] - fit.width) // 2, (size[1] - fit.height) // 2))
            if kind == 'png':
                canvas.save(path, optimize=True)
            else:
                canvas.save(path, quality=90, method=6, exact=True)
            print('wrote', path)
        os.remove(hi)


if __name__ == '__main__':
    main()
