"""The fighter and the parachute of the B-Day event.

plane      from "Supermarine Spitfire Mk.IIa" by barking_dogo (CC BY 4.0, https://sketchfab.com/3d-models/a49be5ab6d624e75b55231948a31b1b3),
           wheels up, the game's own operator sitting in it
parachute  from "Army Parachute" by amaraklov (CC BY 4.0, https://sketchfab.com/3d-models/af52e08feebc4d94a244692212ac25bb)

Colour and soft shade are baked into one picture; the game's shader (event419.js) adds the evening light.
Run: <venv with bpy>/bin/python tools/event_v419/build.py <plane.glb> <parachute.glb> [preview.png]
Writes assets/models/event/plane_v419.glb (the player's own, close), plane_low_v419.glb (everyone else's, and Low) and parachute_v419.glb.
Metres, nose along -Y in Blender. Meshes: body, glass, prop."""
import os, sys, math
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector, Quaternion

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/models/event'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)

def bring(path):
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(path)); return [o for o in sc.objects if o not in before]
def flat(new):
    own = [o for o in new if o.type == 'MESH']
    for o in own: m = o.matrix_world.copy(); o.parent = None; o.data.transform(m); o.matrix_world = Matrix()
    for o in new:
        if o not in own: bpy.data.objects.remove(o)
    return own
def box(o): c = np.array([v.co for v in o.data.vertices]); return c.min(0), c.max(0)
def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def join(objs, name): only(objs); bpy.ops.object.join() if len(objs) > 1 else None; objs[0].name = objs[0].data.name = name; return objs[0]
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def thin(o, want):
    n = tris(o)
    if n <= want: return o
    only([o]); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; bpy.ops.object.modifier_apply(modifier='d'); return o
def copy(o, name): c = o.copy(); c.data = o.data.copy(); c.name = c.data.name = name; sc.collection.objects.link(c); return c

parts = flat(bring(sys.argv[1])); prop, glass, body, cabin = [], [], [], []
for o in parts:
    lo, hi = box(o); mat = o.data.materials[0].name
    if mat == 'GLASS': glass.append(o)
    elif mat == 'Cabin': (cabin if tris(o) > 20 and max(hi - lo) > .09 else body[:0]).append(o)
    elif hi[1] < -3.35 and hi[2] - lo[2] > .5: prop.append(o)                                   # blades and spinner
    elif lo[2] < -1.1 or (hi[2] < -.44 and lo[1] > -2.4 and hi[1] < -.5 and hi[0] - lo[0] < 2.6): bpy.data.objects.remove(o)   # wheels and legs
    elif max(hi - lo) < .12: bpy.data.objects.remove(o)
    else: body.append(o)
print('PARTS', len(prop), len(glass), len(body), len(cabin))


# The pilot: the operator of the game, sitting, hands on the stick; nothing below the waist is ever seen.
new = bring(os.path.join(ROOT, 'assets/models/operators/hof_operator_low_v327.glb')); arm = next(o for o in new if o.type == 'ARMATURE'); man = next(o for o in new if o.name.startswith('hof_operator') and o.type == 'MESH')
if arm.animation_data: arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis = Matrix()
bpy.context.view_layer.update()
def point(bone, to):
    """Turns a bone about its head so that its child joint looks at a place (armature's world)."""
    bpy.context.view_layer.update(); b = arm.pose.bones[bone]; M = arm.matrix_world
    kid = next(c for c in b.children if c.name.startswith(('LowerArm', 'Wrist', 'Middle1'))) ; h = M @ b.head; d0 = (M @ kid.head - h).normalized(); d1 = (Vector(to) - h).normalized()
    q = d0.rotation_difference(d1); W = M @ b.matrix; R = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h); b.matrix = M.inverted() @ R @ W
for s, k in (('L', 1), ('R', -1)):
    point('UpperArm' + s, (k * .27, -.02, 1.22)); point('LowerArm' + s, (k * .05, -.27, 1.20)); point('Wrist' + s, (0, -.36, 1.24))
bpy.context.view_layer.update(); only([man])
for m in list(man.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
M = man.matrix_world.copy(); man.parent = None; man.data.transform(M); man.matrix_world = Matrix()
for o in new:
    if o is not man: bpy.data.objects.remove(o)
bm = bmesh.new(); bm.from_mesh(man.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < 1.02], context='FACES'); bm.to_mesh(man.data); bm.free()
man.data.transform(Matrix.Translation((0, -.50, -1.08)) @ Matrix.Scale(.98, 4)); print('PILOT', box(man), tris(man))
im = bpy.data.images.load(os.path.join(ROOT, 'assets/operators/v327/albedo_1k.webp'))
for s in man.material_slots:
    m = bpy.data.materials.new('pilot'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); s.material = m

def plain(objs):
    for o in objs:
        for s in o.material_slots:
            m = s.material; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            for l in list(m.node_tree.links):
                if l.to_node == b and l.to_socket.name in ('Metallic', 'Roughness', 'Emission Color', 'Alpha'): m.node_tree.links.remove(l)
            b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 1; b.inputs['Alpha'].default_value = 1; b.inputs['Emission Strength'].default_value = 0
            if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0
def bake(objs, px, name, shown=()):
    img = bpy.data.images.new(name, px, px)
    for o in sc.objects: o.hide_render = o not in objs and o not in shown
    for o in objs:
        for a in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(a)
        old = o.data.uv_layers[0]; old.active_render = True; old.name = 'old'
        for m in {s.material for s in o.material_slots}:
            for n in [n for n in m.node_tree.nodes if n.name.startswith('BAKE') or n.type == 'UVMAP']: m.node_tree.nodes.remove(n)
            uv = m.node_tree.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'old'
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and not n.inputs[0].links: m.node_tree.links.new(uv.outputs[0], n.inputs[0])
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BAKE'; m.node_tree.nodes.active = n
        o.data.uv_layers.active = o.data.uv_layers.new(name='baked')
    only(objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    for i, o in enumerate(objs): only([o]); bpy.ops.object.bake(type='COMBINED', margin=4, use_clear=i == 0)
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); img.pack()
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(m)
        o.data.uv_layers.remove(o.data.uv_layers['old'])
def save(objs, name):
    only(objs); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=80, export_normals=True, export_yup=True, export_animations=False)
    print('SAVED', name, {o.name: tris(o) for o in objs}, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

body = join(body, 'body'); prop = join(prop, 'prop'); glass = join(glass, 'glass'); cabin = join(cabin, 'cabin'); plain([body, prop, cabin, man])
far = [thin(copy(body, 'body2'), 2300), thin(copy(prop, 'prop2'), 260), thin(copy(glass, 'glass2'), 160), thin(copy(man, 'man2'), 500)]
thin(body, 8200); thin(prop, 1300); thin(cabin, 1800); thin(man, 2600); thin(glass, 700)
hub = Vector(((box(prop)[0] + box(prop)[1]) / 2)); hub.x = 0
def finish(b, p, g, extra, px, file):
    bake([b, p, *extra], px, 'plane', ()); b = join([b, *extra], 'body')
    lo, hi = box(p); c = Vector((0, (lo[1] + hi[1]) / 2, 0)); c.z = .07
    p.data.transform(Matrix.Translation(-c)); p.location = c
    gm = bpy.data.materials.new('glass'); gm.use_nodes = True; g.data.materials.clear(); g.data.materials.append(gm)
    while len(g.data.uv_layers): g.data.uv_layers.remove(g.data.uv_layers[0])
    for o, n in ((b, 'body'), (p, 'prop'), (g, 'glass')):
        for x in bpy.data.objects:
            if x is not o and x.name == n: x.name = n + '_old'
        o.name = o.data.name = n
        for f in o.data.polygons: f.use_smooth = True
    p.parent = g.parent = b; save([b, p, g], file); return b, p, g
hero = finish(body, prop, glass, [cabin, man], 2048, 'plane_v419.glb')
for o in hero: o.hide_render = True
low = finish(far[0], far[1], far[2], [far[3]], 1024, 'plane_low_v419.glb')

chute = join(flat(bring(sys.argv[2])), 'parachute'); plain([chute]); thin(chute, 2600); lo, hi = box(chute); s = 6.4 / (hi[2] - lo[2]); chute.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((0, 0, -lo[2])))
bake([chute], 512, 'chute'); save([chute], 'parachute_v419.glb')

if len(sys.argv) > 3:
    for o in sc.objects: o.hide_render = o not in hero
    c = bpy.data.cameras.new('c'); k = bpy.data.objects.new('c', c); sc.collection.objects.link(k); sc.camera = k; t = bpy.data.objects.new('t', None); sc.collection.objects.link(t); q = k.constraints.new('TRACK_TO'); q.target = t; q.track_axis = 'TRACK_NEGATIVE_Z'; q.up_axis = 'UP_Y'
    sc.render.resolution_x, sc.render.resolution_y = 700, 420; sc.cycles.samples = 16; hero[2].hide_render = True
    for i, (a, b, l) in enumerate((((7, -8, 4), (0, 0, 0), 35), ((1.6, -2.9, 1.2), (0, -.5, .4), 45), ((-7, 7, -3), (0, 0, 0), 35))): k.location = a; t.location = b; c.lens = l; sc.render.filepath = sys.argv[3].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
    for o in sc.objects: o.hide_render = o not in low
    k.location = (7, -8, 4); t.location = (0, 0, 0); c.lens = 35; sc.render.filepath = sys.argv[3].replace('.png', '3.png'); bpy.ops.render.render(write_still=True)
