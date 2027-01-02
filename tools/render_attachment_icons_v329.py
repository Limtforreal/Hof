"""Transparent attachment icons for the gunsmith, rendered from the models the game mounts (Blender 5.3, bpy).

Same parts, colours and finish roles as in game (ROLES in src/aegis-2.4.6.js); dark finishes are lifted a little so
they read on a dark card. The muzzle end points right, as in the weapon preview.

Run: <venv with bpy>/bin/python tools/render_attachment_icons_v329.py [ids...]
Writes assets/ui/attachments/<id>.webp (240x180, transparent).
"""
import math
import os
import sys
import tempfile

import bpy
from mathutils import Vector
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MODELS = os.path.join(ROOT, 'assets', 'models')
OUT = os.path.join(ROOT, 'assets', 'ui', 'attachments')
SIZE = (240, 180)
ATT, REAL, OPT, CHARM = 'attachments/v370/att_%s.glb', 'attachments/v433/%s.glb', 'optics/v370/%s.glb', 'charms/%s_v355.glb'
FILES = {
    'red_dot': OPT % 'optic_reflex', 'holo': REAL % 'optic_holo', 'optic_3x': OPT % 'optic_t3', 'optic_6x': REAL % 'optic_6x', 'sniper_8x': REAL % 'optic_8x',
    **{i: REAL % ('att_' + i) for i in ('monolithic', 'compensator', 'muzzle_brake', 'vert_grip', 'angled_grip', 'stubby_grip', 'bipod', 'ext_mag', 'drum_mag', 'fast_mag', 'sn_ext', 'sn_drum', 'sn_fast', 'sg_box', 'sg_drum')},
    **{i: ATT % i for i in ('sg_choke', 'sg_breacher', 'sg_duckbill', 'sg_tube', 'sg_caddy', 'sg_dragon', 'sg_buck')},
    **{i: REAL % ('att_' + i) for i in ('ps_supp', 'ps_comp', 'ps_laser')}, 'ps_reflex': REAL % 'optic_ps',
    'tac_laser': REAL % 'att_peq_laser', 'red_laser': REAL % 'att_peq_laser',
    # The wraps go on the weapon's own rear grip; the A5 models it as a separate part.
    **{i: 'weapons/a5_carbine.glb' for i in ('rubber_grip', 'stippled_grip', 'quickdraw_grip')},
    **{i: CHARM % i for i in ('charm_stardrop', 'charm_terminal', 'charm_bear')},
}
# role: metallic, roughness
ROLES = {'frame': (.56, .36), 'furniture': (.03, .56), 'mag': (.06, .5), 'steel': (.9, .3), 'bright': (1, .2), 'accent': (.94, .26), 'rubber': (0, .9), 'grip': (0, .74)}
LASERS = {'tac_laser': (.12, 1, .28), 'red_laser': (1, .1, .06)}
WRAPS = {'rubber_grip': ((.055, .055, .057), .92), 'stippled_grip': ((.17, .105, .06), .78), 'quickdraw_grip': ((.21, .21, .23), .57)}


def emission(name, colour, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Emission Color'].default_value = (*colour, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


def finish(m):
    role = m.name.split(' ')[0].split('.')[0].replace('hof_', '') if m.name.startswith('hof_') else ''
    b = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
    if not role or not b:
        return
    c = b.inputs['Base Color'].default_value
    if role == 'glass':
        b.inputs['Base Color'].default_value = (.02, .07, .12, 1)
        b.inputs['Roughness'].default_value = .04
        b.inputs['Alpha'].default_value = .8
    elif role == 'emit':
        b.inputs['Emission Color'].default_value = tuple(c)
        b.inputs['Emission Strength'].default_value = 6
    elif role in ROLES:
        b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = ROLES[role]
        if max(c[:3]) < .2:
            b.inputs['Base Color'].default_value = (*(v * 1.6 + .045 for v in c[:3]), 1)


def wrap(objects, icon):
    colour, rough = WRAPS[icon]
    m = bpy.data.materials.new('wrap')
    m.use_nodes = True
    t, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    img = t.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(os.path.join(ROOT, 'assets', 'textures', 'alpha138', icon + '_normal.png'))
    img.image.colorspace_settings.name = 'Non-Color'
    img.projection = 'BOX'
    co, mp, n = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeNormalMap')
    mp.inputs['Scale'].default_value = (22, 22, 22)
    n.inputs['Strength'].default_value = 1.6
    t.links.new(co.outputs['Object'], mp.inputs['Vector'])
    t.links.new(mp.outputs['Vector'], img.inputs['Vector'])
    t.links.new(img.outputs['Color'], n.inputs['Color'])
    t.links.new(n.outputs['Normal'], b.inputs['Normal'])
    for o in objects:
        o.data.materials.clear()
        o.data.materials.append(m)


def area(sc, name, at, target, size, watts, colour):
    li = bpy.data.lights.new(name, 'AREA')
    li.size, li.energy, li.color = size, watts, colour
    o = bpy.data.objects.new(name, li)
    sc.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (target - at).to_track_quat('-Z', 'Y').to_euler()


def render(icon, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, FILES[icon]))
    meshes = [o for o in sc.objects if o.type == 'MESH']
    if icon in WRAPS:
        for o in [o for o in meshes if 'SINGLE GRIP' not in o.name]:
            o.hide_render = True
        meshes = [o for o in meshes if 'SINGLE GRIP' in o.name]
        wrap(meshes, icon)
    for m in bpy.data.materials:
        finish(m)
    if icon in LASERS:
        # glTF (x, y, z) -> Blender (x, -z, y): the diode sits where the game puts it, with a short piece of beam.
        glow = emission('diode', LASERS[icon], 1.1)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0052, location=(.0103, .0372, .0046))
        meshes.append(bpy.context.object)
        bpy.ops.mesh.primitive_cylinder_add(radius=.0013, depth=.034, location=(.0103, .0542, .0046), rotation=(math.pi / 2, 0, 0))
        meshes.append(bpy.context.object)
        for o in meshes[-2:]:
            o.data.materials.append(glow)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo, hi = (Vector(f(p[i] for p in pts) for i in range(3)) for f in (min, max))
    c, r = (lo + hi) / 2, max((hi - lo).length / 2, 1e-4)
    # From the right side of the weapon, a little in front and above. Charms face the camera.
    view = Vector((.45, -1, .12) if icon.startswith('charm') else (1, .18, .08) if icon in WRAPS else (1, .62, .36)).normalized()
    sc.render.engine, sc.cycles.device, sc.cycles.samples = 'CYCLES', 'CPU', 32
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = 480, 480
    sc.view_settings.view_transform = 'Standard'
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background'].inputs
    bg[0].default_value, bg[1].default_value = (.8, .86, 1, 1), .55
    k = r * r  # light power follows the size of the part
    right = view.cross(Vector((0, 0, 1))).normalized()
    area(sc, 'key', c + (view + Vector((0, 0, 1.3)) - right * .7) * r * 3, c, r * 3, 420 * k, (1, .95, .88))
    area(sc, 'fill', c + (view * 1.6 + right * 1.6) * r * 2, c, r * 3, 110 * k, (.9, .95, 1))
    area(sc, 'rim', c + (-view * 1.2 + Vector((0, 0, 1.6)) + right * .8) * r * 2.4, c, r * 2, 620 * k, (.85, .93, 1))
    cam = bpy.data.cameras.new('cam')
    cam.type, cam.ortho_scale, cam.clip_start = 'ORTHO', r * 2.05, r * .01
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    co.location = c + view * r * 4
    co.rotation_euler = (-view).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    tmp = os.path.join(tempfile.mkdtemp(), 'raw.png')
    for icon in [a for a in sys.argv[1:] if a in FILES] or FILES:
        render(icon, tmp)
        im = Image.open(tmp).convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        s = min(SIZE[0] * .96 / im.width, SIZE[1] * .96 / im.height)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        canvas = Image.new('RGBA', SIZE, (0, 0, 0, 0))
        canvas.alpha_composite(im, ((SIZE[0] - im.width) // 2, (SIZE[1] - im.height) // 2))
        canvas.save(os.path.join(OUT, icon + '.webp'), quality=86, alpha_quality=92, method=6)
        os.remove(tmp)


main()
