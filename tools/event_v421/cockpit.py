"""The pilot's own view for the B-Day event: the inside of the fighter as it looks from the seat, hands on the stick.

plane  "Supermarine Spitfire Mk.IIa" by barking_dogo (CC BY 4.0, https://sketchfab.com/3d-models/a49be5ab6d624e75b55231948a31b1b3)
hands  the game's own operator
Colour and soft shade are baked apart (the shade is smoothed, so few samples are enough) and saved as one picture.
Run: <venv with bpy>/bin/python tools/event_v421/cockpit.py <plane.glb> [preview.png]
Writes assets/models/event/cockpit_v421.glb and cockpit_low_v421.glb. Metres, nose along -Y in Blender, the eye at (0, -.32, .65).
Meshes: cockpit, stick (turns about its foot)."""
import os, sys, math
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/models/event')
EYE, FOOT = Vector((0, -.32, .65)), Vector((0, -.85, -.34))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)

def bring(path):
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(path)); return [o for o in sc.objects if o not in before]
def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def join(objs, name):
    only(objs)
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = objs[0].data.name = name; return objs[0]
def box(o): c = np.array([v.co for v in o.data.vertices]); return c.min(0), c.max(0)
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def thin(o, want):
    if tris(o) > want: only([o]); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / tris(o); bpy.ops.object.modifier_apply(modifier='d')
    return o
def crop(o, gone):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f)], context='FACES'); bm.to_mesh(o.data); bm.free(); return o

parts = [o for o in bring(sys.argv[1]) if o.type == 'MESH']; cabin, frame, hull, stick = [], [], [], []
for o in parts: m = o.matrix_world.copy(); o.parent = None; o.data.transform(m); o.matrix_world = Matrix()
for o in parts:
    lo, hi = box(o); mat = o.data.materials[0].name
    if mat == 'GLASS' or (mat == 'Cabin' and abs(lo[2] - .48) < .012 and hi[2] > .52): bpy.data.objects.remove(o)                # no glass: nothing between the eye and the enemy
    elif mat == 'Cabin': (stick if hi[1] < -.8 and lo[1] > -.88 and hi[0] < .06 and lo[0] > -.06 and hi[2] < .3 else cabin).append(o)
    elif hi[1] < -3.35 and hi[2] - lo[2] > .5 or lo[2] < -1.1 or max(hi - lo) < .12 or lo[1] > .1 or (hi[2] < -.44 and lo[1] > -2.4 and hi[1] < -.5 and hi[0] - lo[0] < 2.6): bpy.data.objects.remove(o)
    elif abs(lo[0]) < .3 and hi[0] < .3 and hi[1] < -.2 and lo[1] > -1.2: frame.append(o)
    else: hull.append(o)
print('PARTS', len(cabin), len(frame), len(hull), len(stick))

# The hands: forearms and gloves of the operator, fingers closed round the grip.
new = bring(os.path.join(ROOT, 'assets/models/operators/hof_operator_v327.glb')); arm = next(o for o in new if o.type == 'ARMATURE'); man = max((o for o in new if o.type == 'MESH'), key=tris)
if arm.animation_data: arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis = Matrix()
S, T = .98, Vector((0, -.50, -1.08)); real = lambda p: (Vector(p) - T) / S                                                  # a place in the plane, in the operator's own space
def turn(b, q):
    M = arm.matrix_world; h = M @ b.head; W = M @ b.matrix; b.matrix = M.inverted() @ Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ W; bpy.context.view_layer.update()
def point(bone, to):
    bpy.context.view_layer.update(); b = arm.pose.bones[bone]; M = arm.matrix_world; kid = next(c for c in b.children if c.name.startswith(('LowerArm', 'Wrist', 'Middle1'))); h = M @ b.head
    turn(b, (M @ kid.head - h).normalized().rotation_difference((Vector(to) - h).normalized()))
for s, k in (('L', 1), ('R', -1)):
    grip = Vector((k * .052, -.835, .185)); point('UpperArm' + s, real((k * .30, -.50, .02))); point('LowerArm' + s, real(grip + Vector((k * .035, .085, -.03)))); point('Wrist' + s, real(grip + Vector((-k * .01, -.02, .035))))
    side = {'L': 'mx_LeftHand', 'R': 'mx_RightHand'}[s]; M = arm.matrix_world; b = arm.pose.bones
    across = (M @ b[side + 'Index1'].head - M @ b[side + 'Pinky1'].head).normalized()
    for f in ('Index', 'Middle', 'Ring', 'Pinky'):
        for j in (1, 2, 3):
            n = f'Middle1{s}' if (f, j) == ('Middle', 1) else f'{side}{f}{j}'
            if n in b: from mathutils import Quaternion as Q; turn(b[n], Q(across, -k * (.62, .85, .6)[j - 1]))
bpy.context.view_layer.update()
keep = {g.index for g in man.vertex_groups if g.name.startswith(('LowerArm', 'Wrist', 'Middle1', 'mx_LeftHand', 'mx_RightHand'))}
arms = {v.index for v in man.data.vertices if v.groups and max(v.groups, key=lambda g: g.weight).group in keep}
only([man])
for m in list(man.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
crop(man, lambda f: not all(v.index in arms for v in f.verts)); M = man.matrix_world.copy(); man.parent = None; man.data.transform(Matrix.Translation(T) @ Matrix.Scale(S, 4) @ M); man.matrix_world = Matrix()
for o in new:
    if o is not man: bpy.data.objects.remove(o)
im = bpy.data.images.load(os.path.join(ROOT, 'assets/operators/v327/albedo_1k.webp'))
for s in man.material_slots:
    m = bpy.data.materials.new('pilot'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); s.material = m

cabin, frame, hull, stick = join(cabin, 'cabin'), join(frame, 'frame'), join(hull, 'hull'), join(stick, 'column')
crop(hull, lambda f: f.calc_center_median().y > .25 or (abs(f.calc_center_median().x) > .5 and f.normal.z < -.1) or f.calc_center_median().z < -.75)
crop(cabin, lambda f: f.calc_center_median().y > EYE.y + .05)
crop(frame, lambda f: f.calc_center_median().y > -.86 and f.calc_center_median().z > .40)                       # no arch across the view
def hidden(objs, name='hidden'):
    """Marks what the pilot never sees: it shades the rest in the bake, gets no texels, and is thrown away afterwards."""
    from mathutils.bvhtree import BVHTree
    V, F, at = [], [], []
    for o in objs: at.append(len(F)); n = len(V); V += [v.co.copy() for v in o.data.vertices]; F += [[n + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(V, F); eyes = [EYE + Vector(d) for d in ((0, 0, 0), (.06, 0, .03), (-.06, 0, .03), (0, -.03, -.04), (0, .04, .05))]
    for o, n in zip(objs, at):
        a = o.data.attributes.new(name, 'BOOLEAN', 'FACE')
        for p in o.data.polygons:
            c = p.center; q = [o.data.vertices[i].co for i in p.vertices]; spots = [c] + [c.lerp(v, k) for v in q for k in (.5, .9, .99)] + [c.lerp((v + u) / 2, k) for v, u in zip(q, q[1:] + q[:1]) for k in (.5, .97)]
            a.data[p.index].value = not any((h := tree.ray_cast(e, (q - e).normalized()))[2] == n + p.index or (h[3] or 9) > (q - e).length - .002 for e in eyes for q in spots)
for m in bpy.data.materials:                                                       # plain colour: the light comes from the game
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
    if not b: continue
    for l in list(m.node_tree.links):
        if l.to_node == b and l.to_socket.name != 'Base Color': m.node_tree.links.remove(l)
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 1; b.inputs['Emission Strength'].default_value = 0; b.inputs['Specular IOR Level'].default_value = 0

def soften(a, r):
    """Box blur inside the baked islands only."""
    for ax in (0, 1):
        c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(3)]), axis=ax); n = a.shape[ax]
        a = np.take(c, range(2 * r + 1, n + 2 * r + 1), ax) - np.take(c, range(0, n), ax)
    return a
def bake(objs, px, scales):
    imgs = {k: bpy.data.images.new(k, px // (2 if k == 'shade' else 1), px // (2 if k == 'shade' else 1), float_buffer=True) for k in ('colour', 'shade')}
    for o in objs:
        for a in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(a)
        o.data.uv_layers[0].name = 'old'; o.data.uv_layers.active = o.data.uv_layers.new(name='baked')
        for m in {s.material for s in o.material_slots}:
            for n in [n for n in m.node_tree.nodes if n.name.startswith('BAKE') or n.type == 'UVMAP']: m.node_tree.nodes.remove(n)
            uv = m.node_tree.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'old'
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE': m.node_tree.links.new(uv.outputs[0], n.inputs[0])
            for k, i in imgs.items(): n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = i; n.name = 'BAKE ' + k
        only([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        # Texels per metre: the panel in front of the eyes gets most of them.
        L = o.data.uv_layers['baked'].data; uv, world = 0., 0.
        for p in o.data.polygons:
            c = [L[i].uv for i in p.loop_indices]; uv += abs(sum(c[i].x * c[i - 1].y - c[i - 1].x * c[i].y for i in range(len(c)))) / 2; world += p.area
        k = scales[o.name] * math.sqrt(world / max(uv, 1e-9))
        for d in L: d.uv = d.uv * k
        if 'hidden' in o.data.attributes:
            for p in o.data.polygons:
                if o.data.attributes['hidden'].data[p.index].value:
                    for i in p.loop_indices: L[i].uv = (0, 0)
    only(objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=False, scale=True, margin=.0025); bpy.ops.object.mode_set(mode='OBJECT')
    for kind, passes, n in (('colour', {'COLOR'}, 1), ('shade', {'DIRECT', 'INDIRECT'}, 72)):
        sc.cycles.samples = n
        for i, o in enumerate(objs):
            for s in o.material_slots: s.material.node_tree.nodes.active = s.material.node_tree.nodes['BAKE ' + kind]
            only([o]); bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=6 if kind == 'colour' else 4, use_clear=i == 0)
    read = lambda i: np.array(i.pixels[:], np.float32).reshape(*i.size, 4)
    c, s = read(imgs['colour'])[..., :3], read(imgs['shade']).repeat(2, 0).repeat(2, 1); r = max(3, px // 340); lit = (s[..., 3:] > .5).astype(np.float32)
    s = soften(s[..., :3] * lit, r) / np.maximum(soften(lit, r), 1e-3); s = np.where(soften(lit, r) > 0, s, .5); print('SHADE', float((s[..., :1] * lit).sum() / lit.sum()), float(np.percentile(s[lit[..., 0] > 0], 90)), 'COLOUR', float(c[lit[..., 0] > 0].mean()))
    out = bpy.data.images.new('cockpit', px, px); v = np.clip(c * (.16 + .84 * np.clip(s, 0, 1) ** .55), 0, 1)                      # a real cabin is darker; here the dials must be read; v = np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - .055)
    out.pixels = np.concatenate([v, np.ones((px, px, 1), np.float32)], 2).ravel().tolist(); out.pack()
    m = bpy.data.materials.new('cockpit'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = out; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    for o in objs: o.data.materials.clear(); o.data.materials.append(m); o.data.uv_layers.remove(o.data.uv_layers['old'])
def copy(o): c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); return c

for file, px, want, q in (('cockpit_low_v421.glb', 1024, (6500, 420, 900, 500, 1500), 74), ('cockpit_v421.glb', 2048, (20000, 700, 3600, 1300, 6000), 82)):
    objs = []
    for o, n in zip((cabin, frame, hull, stick, man), want): c = thin(copy(o), n); c.name = {'man': 'man'}.get(o.name, o.name) + ' ' + file[:11]; objs.append(c)
    for o in (cabin, frame, hull, stick, man): o.hide_render = True
    if objs[0].name not in bpy.data.objects: raise SystemExit('names')
    for o in sc.objects: o.hide_render = o not in objs
    hidden(objs[:3]); bake(objs, px, dict(zip([o.name for o in objs], (1.6, .8, .4, 1.3, 1.1))))
    for o in objs[:3]:
        h = [d.value for d in o.data.attributes['hidden'].data]; crop(o, lambda f: h[f.index])
        o.data.attributes.remove(o.data.attributes['hidden'])
    body, hand = join(objs[:3], 'body'), join(objs[3:], 'stick'); hand.data.transform(Matrix.Translation(-FOOT)); hand.location = FOOT; hand.parent = body
    for o in (body, hand):
        for f in o.data.polygons: f.use_smooth = True
    only([body, hand]); bpy.ops.object.shade_smooth_by_angle(angle=.7) if hasattr(bpy.ops.object, 'shade_smooth_by_angle') else None
    for o, n in ((body, 'cockpit'), (hand, 'stick')):
        for x in bpy.data.objects:
            if x is not o and x.name == n: x.name = n + ' old'
        o.name = o.data.name = n
    only([body, hand]); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, file), export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=q, export_normals=True, export_yup=True, export_animations=False)
    print('SAVED', file, tris(body), tris(hand), os.path.getsize(os.path.join(OUT, file)) // 1024, 'KB')
    if len(sys.argv) > 2:
        c = bpy.data.cameras.new('c'); k = bpy.data.objects.new('c', c); sc.collection.objects.link(k); sc.camera = k; c.clip_start = .02; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(62); sc.render.resolution_x, sc.render.resolution_y = 900, 415; sc.cycles.samples = 12; w.node_tree.nodes['Background'].inputs[0].default_value = (1.6, 1.6, 1.6, 1)
        for i, pit in enumerate((0, -38)): k.location = EYE; k.rotation_euler = (math.radians(90 + pit), 0, math.pi); sc.render.filepath = sys.argv[2].replace('.png', f'_{px}_{i}.png'); bpy.ops.render.render(write_still=True)
        w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    for o in (body, hand): o.hide_render = True
