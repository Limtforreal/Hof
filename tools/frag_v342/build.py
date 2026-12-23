"""The hand grenade and its white icon, from "M67" by Firewarden3D (CC BY 4.0, https://sketchfab.com/3d-models/m67-52dc34ff97984927b0322326e3171467).

Keeps the first grenade without its pin and ring (it is only seen thrown), joins it, simplifies it, centres the ball on the
origin and bakes the sheets down to 512 px.
Run: <venv with bpy>/bin/python tools/frag_v342/build.py <downloaded m67.glb>
Writes assets/models/weapons/frag_v342.glb and assets/ui/weapon_icons400/frag.png."""
import math, os, sys
import bpy, numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(sys.argv[1]))
sc = bpy.context.scene
keep = [o for o in sc.objects if o.type == 'MESH' and o.name.split('_m_')[0] in ('m67_base', 'm67_spoon', 'm67_striker')]
for o in keep:
    m = o.matrix_world.copy(); o.parent = None; o.matrix_world = m
for o in list(sc.objects):
    if o not in keep: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = keep[0]
for o in keep: o.select_set(True)
bpy.ops.object.join(); g = bpy.context.object; g.name = g.data.name = 'frag'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
ball = [v.co for v in g.data.vertices]; low = min(v.z for v in ball)
wide = max((v.x for v in ball if v.z < low + .06)) - min((v.x for v in ball if v.z < low + .06))
for v in g.data.vertices: v.co.z -= low + wide / 2
print('ball', round(wide, 4), 'height', round(max(v.co.z for v in g.data.vertices) + wide / 2, 4), 'tris', sum(len(p.vertices) - 2 for p in g.data.polygons))
d = g.modifiers.new('d', 'DECIMATE'); d.ratio = .42; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth()
print('tris', sum(len(p.vertices) - 2 for p in g.data.polygons), 'size', [round(x, 3) for x in g.dimensions])
for im in bpy.data.images:
    if im.size[0] > 512: im.scale(512, 512)
bpy.ops.export_scene.gltf(filepath=ROOT + '/assets/models/weapons/frag_v342.glb', export_format='GLB', use_selection=True, export_image_format='JPEG', export_image_quality=84, export_animations=False, export_yup=True)

# Icon, in the manner of render_weapon_icons_v400.py: solid white silhouette, the shading kept as a faint grey.
W, H = 512, 170
white = bpy.data.materials.new('icon'); white.use_nodes = True; b = white.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.8, .8, .8, 1); b.inputs['Roughness'].default_value = .55
g.data.materials.clear(); g.data.materials.append(white)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
lo = Vector(min(v.co[i] for v in g.data.vertices) for i in range(3)); hi = Vector(max(v.co[i] for v in g.data.vertices) for i in range(3)); mid = (lo + hi) / 2
cam.location = mid + Vector((1, 0, 0)); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2); cam.data.ortho_scale = (hi.z - lo.z) * W / H * 1.08
for rot, e in (((.9, .2, 2.2), 3.2), ((1.2, 0, .6), 1.4)):
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; l.rotation_euler = rot; sc.collection.objects.link(l)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = W, H; tmp = os.path.join(bpy.app.tempdir, 'icon.png'); sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(tmp); a = np.array(im.pixels[:]).reshape(H, W, 4)
lum = a[..., :3].mean(-1) / np.maximum(a[..., 3], 1e-3); lum = np.clip(lum / np.percentile(lum[a[..., 3] > .9], 95), 0, 1)
a[..., :3] = (.62 + .38 * lum)[..., None]; out = bpy.data.images.new('out', W, H, alpha=True); out.pixels = a.astype(np.float32).ravel(); out.filepath_raw = ROOT + '/assets/ui/weapon_icons400/frag.png'; out.file_format = 'PNG'; out.save()
