"""Wheel pictures of the attachment looks: the 3x scope, and suppressor + grip + (magazine). Run: <python with bpy> tools/kits_v371/icons.py <astral|hell|solstice|venom>"""
import math, os, sys
import bpy
from mathutils import Vector
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); T = sys.argv[1]; GUN = {'astral': 'a5_astral', 'hell': 'hellrider', 'solstice': 'stg_solstice', 'venom': 'venomous_hole'}[T]
SETS = {'optic': [('optic_t3', (0, 0, 0))], 'parts': [('att_monolithic', (0, 0, .012)), ('att_vert_grip', (0, .068, -.012))] + ([('att_ext_mag', (0, -.012, -.012))] if T != 'hell' else [('att_peq_laser', (0, -.012, -.05))])}
for kind, pieces in SETS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; P = []
    for f, at in pieces:
        was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets/models/attachments/{T}/{f}.glb'); new = [o for o in bpy.data.objects if o not in was]
        for o in new:
            if o.parent is None: o.location += Vector(at)
        bpy.context.view_layer.update()
        for o in new:
            if o.type != 'MESH': continue
            if o.data.materials[0].name.startswith('hof_emit'): o.hide_render = True; continue
            P += [o.matrix_world @ v.co for v in o.data.vertices]
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = Vector((2, -1.1, .8)).to_track_quat('Z', 'Y').to_euler(); M = co.rotation_euler.to_matrix(); Q = [M.transposed() @ p for p in P]; lo = [min(q[i] for q in Q) for i in range(3)]; hi = [max(q[i] for q in Q) for i in range(3)]; cam.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.05; co.location = M @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + .3)); cam.clip_start = .001
    for a, e in (((1, -.4, 1.2), 4.2), ((-1, .5, .8), 2.4), ((1.2, 1.4, .1), 2.)): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = .3; o = bpy.data.objects.new('s', l); o.rotation_euler = Vector(a).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .65, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    sc.render.film_transparent = True; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 512; out = os.environ.get('TMPDIR', '/tmp') + f'/{T}_{kind}.png'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
    Image.open(out).resize((256, 256), Image.LANCZOS).save(f'{ROOT}/assets/ui/upgrades/{GUN}_{kind}.webp', quality=86, method=6)
