"""The aircraft a player calls after a run of kills: a strike jet and a gunship, in one small file.

jet    from "Bladeless Stealth Fighter" by _kii (CC BY 4.0, https://sketchfab.com/3d-models/932d0a7bb69f41b0a5a37bbf3a194bd7), an invented aircraft
heli   from "Eurocopter Tiger Attack Helicopter" by MirzaArrafiERV_45 (CC BY 4.0, https://sketchfab.com/3d-models/a8ae9b61995a49a1a2fa2de57e8ce4ef),
       repainted dark, every flag, number and marking removed; its main and tail rotors are meshes of their own so they can turn

Their light is baked into the paint (open sky, sun, bounce from the ground), so the game draws them with no lights at all.
Run: <venv with bpy>/bin/python tools/support_v357/build.py <jet.glb> <heli.glb>
Writes assets/models/support/aircraft_v357.glb and the white icons assets/ui/weapon_icons400/strike.png and heli.png. Metres, nose along -Y in Blender."""
import os, sys, math, tempfile
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False

def load(path, name, turn, length):
    before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    new = [o for o in sc.objects if o not in before]; own = [o for o in new if o.type == 'MESH']
    for o in own: m = o.matrix_world.copy(); o.parent = None; o.data.transform(m); o.matrix_world = Matrix()
    for o in new:
        if o not in own: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in own: o.select_set(True)
    bpy.context.view_layer.objects.active = own[0]; bpy.ops.object.join(); o = own[0]; o.name = o.data.name = name
    o.data.transform(Matrix.Rotation(turn, 4, 'Z')); co = np.array([v.co for v in o.data.vertices]); lo, hi = co.min(0), co.max(0)
    o.data.transform(Matrix.Scale(length / (hi[1] - lo[1]), 4) @ Matrix.Translation(-Vector((lo + hi) / 2)))
    return o

def paint(o):
    """Dark, no markings: whatever is bright or colourful takes the paint around it."""
    from scipy.ndimage import median_filter
    for s in o.material_slots:
        for n in s.material.node_tree.nodes:
            if n.type != 'TEX_IMAGE' or min(n.image.size) < 64: continue
            im = n.image; w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); c = a[..., :3]
            odd = (c.max(-1) > .42) | (c.max(-1) - c.min(-1) > .16); near = np.stack([median_filter(c[..., k], 41) for k in range(3)], -1)
            from scipy.ndimage import binary_dilation
            c = np.where(binary_dilation(odd, iterations=2)[..., None], near, c); g = c.mean(-1, keepdims=True)
            a[..., :3] = np.clip((c * .45 + g * .55) * np.array([.98, 1, 1.03]) * 1.25 + .035, 0, 1); im.pixels[:] = a.ravel(); im.update()

def split(o, name, test):
    """Moves the loose parts whose box passes the test to a mesh of their own, around its middle."""
    bm = bmesh.new(); bm.from_mesh(o.data); left = set(bm.verts); parts = []
    weld = {}
    for v in bm.verts: weld.setdefault(tuple(round(x, 3) for x in v.co), []).append(v)
    while left:
        st = [left.pop()]; g = [st[0]]
        while st:
            q = st.pop()
            for w in [e.other_vert(q) for e in q.link_edges] + weld[tuple(round(x, 3) for x in q.co)]:
                if w in left: left.discard(w); st.append(w); g.append(w)
        parts.append(g)
    picked = []
    for g in parts:
        c = np.array([v.co for v in g])
        if test(c.min(0), c.max(0)): picked += g
    assert picked, name
    for x in [*bm.faces, *bm.edges, *bm.verts]: x.select = False
    for v in picked: v.select = True
    bm.select_flush(True); bm.to_mesh(o.data); bm.free()
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    n = [x for x in bpy.context.selected_objects if x is not o][0]; n.name = n.data.name = name
    co = np.array([v.co for v in n.data.vertices]); mid = Vector((co.min(0) + co.max(0)) / 2); n.data.transform(Matrix.Translation(-mid)); n.location = mid
    return n

jet = load(sys.argv[1], 'jet', 0, 17); heli = load(sys.argv[2], 'heli', math.pi, 14)
paint(heli)
for s in jet.material_slots:                                       # dark glass
    if s.material.name.startswith('Cockpit'):
        b = s.material.node_tree.nodes['Principled BSDF']; s.material.node_tree.links.remove(b.inputs['Base Color'].links[0]); b.inputs['Base Color'].default_value = (.03, .035, .045, 1)
rotor = split(heli, 'rotor', lambda lo, hi: hi[2] - lo[2] < .5 and hi[0] - lo[0] > 3.5 and hi[1] - lo[1] > 3)
tail = split(heli, 'tail', lambda lo, hi: hi[0] - lo[0] < .3 and hi[1] - lo[1] > 1.6 and hi[2] - lo[2] > 1.6 and lo[1] > 3)
print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (jet, heli, rotor, tail)}, 'rotor at', rotor.location, 'tail at', tail.location)

# Sky above, bounce below, one sun.
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
tc, sx, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange')
nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs['Z'], ramp.inputs[0]); ramp.inputs[1].default_value = -.6; ramp.inputs[2].default_value = .8; ramp.inputs[3].default_value = .55; ramp.inputs[4].default_value = 1.7
nt.links.new(ramp.outputs[0], bg.inputs[1]); bg.inputs[0].default_value = (1, 1, 1, 1)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.2; sun.angle = .1; so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (.7, .35, 0)

def bake(objs, px, name):
    img = bpy.data.images.new(name, px, px)
    for o in objs:
        for s in o.material_slots:
            m = s.material; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .8
            for l in list(m.node_tree.links):
                if l.to_node == b and l.to_socket.name in ('Metallic', 'Roughness', 'Emission Color', 'Alpha'): m.node_tree.links.remove(l)
            b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .8; b.inputs['Alpha'].default_value = 1; b.inputs['Emission Strength'].default_value = 0
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BAKE'; m.node_tree.nodes.active = n
        old = o.data.uv_layers[0]; old.active_render = True
        for m in {s.material for s in o.material_slots}:
            uv = m.node_tree.nodes.new('ShaderNodeUVMap'); uv.uv_map = old.name
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.name != 'BAKE' and not n.inputs[0].links: m.node_tree.links.new(uv.outputs[0], n.inputs[0])
        u = o.data.uv_layers.new(name='baked'); o.data.uv_layers.active = u
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    for i, o in enumerate(objs):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='COMBINED', margin=4, use_clear=i == 0)
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; b = m.node_tree.nodes['Principled BSDF']
    m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); img.pack()
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(m)
        while o.data.uv_layers[0].name != 'baked': o.data.uv_layers.remove(o.data.uv_layers[0])
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[1])

heli.hide_render = rotor.hide_render = tail.hide_render = True; bake([jet], 512, 'jet')
jet.hide_render = True; heli.hide_render = rotor.hide_render = tail.hide_render = False; bake([heli, rotor, tail], 1024, 'heli')
rotor.parent = tail.parent = heli
bpy.data.objects.remove(so)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'assets/models/support/aircraft_v357.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_normals=False, export_yup=True, export_animations=False)

# White silhouettes for the kill feed and the buttons, on the same canvas as the weapon icons.
white = bpy.data.materials.new('white'); white.use_nodes = True; nt = white.node_tree; e = nt.nodes['Principled BSDF']; e.inputs['Base Color'].default_value = (.95, .95, .95, 1); e.inputs['Roughness'].default_value = 1; bg.inputs[1].default_value = 1; w.node_tree.links.remove(bg.inputs[1].links[0])
for o in (jet, heli, rotor, tail): o.data.materials.clear(); o.data.materials.append(white)
r = sc.render; r.film_transparent = True; r.resolution_x, r.resolution_y = (512, 170); sc.cycles.samples = 32; sc.view_settings.view_transform = 'Standard'
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 200
for name, show, at, up, wide in (('strike', (jet,), Vector((-.75, .35, .6)), 'Y', 30), ('heli', (heli, rotor, tail), Vector((1, -.12, .06)), 'Y', 17)):
    for o in (jet, heli, rotor, tail): o.hide_render = o not in show
    cam.data.ortho_scale = wide; cam.location = at.normalized() * 60; cam.rotation_euler = at.to_track_quat('Z', up).to_euler()
    r.filepath = os.path.join(ROOT, 'assets/ui/weapon_icons400', name + '.png'); bpy.ops.render.render(write_still=True)
