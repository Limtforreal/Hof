"""The great gun and the warship of the B-Day event, 4.27.

gun    made here, piece by piece: a railway gun on two tracks, its barrel a mesh of its own that turns about the trunnion and recoils
ship   from "Bismark battleship" by everlasting17th (CC BY 4.0, https://sketchfab.com/3d-models/bismark-battleship-dfc8b1756ce3419287a9e43a9b9dd21c):
       only its shape, cut in two where the shell goes in. Its own pictures are not used (they carry flags): steel, deck and rust are made here.

Colour and soft shade are baked into one picture each, as in tools/event_v419.
Run: <venv with bpy>/bin/python tools/event_v427/build.py <ship.glb> [gun|ship]
Writes assets/models/event/gun(_low)_v427.glb and ship(_low)_v432.glb. Metres. Gun: mesh gun, its feet at 0, and mesh barrel along +Z, its origin in the trunnion.
Ship: meshes bow and stern, the length along Z, the waterline at 0, the cut at 0; and turret, one of its four big ones (4.32: they train and fire),
guns along +Z, its origin in the ring it turns on. The game puts it at the places printed as TURRET."""
import os, sys
import bpy, numpy as np
from mathutils import Matrix, Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/models/event')

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); return sc
def bring(path):
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path)); bpy.context.view_layer.update(); own = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in own: m = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(m); o.matrix_world = Matrix()
    for o in list(bpy.data.objects):
        if o not in own: bpy.data.objects.remove(o)
    return own
def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def join(objs, name):
    for o in objs:
        for a in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(a)
        if o.data.uv_layers: o.data.uv_layers[0].name = 'old'
    only(objs); bpy.ops.object.join() if len(objs) > 1 else None; objs[0].name = objs[0].data.name = name; return objs[0]
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def box(objs): c = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in objs]); return c.min(0), c.max(0)
def sift(o, least):
    """Small loose parts go: railings, wires and rivets that nobody sees from there."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); seen = set(); gone = []
    for v in bm.verts:
        if v in seen: continue
        part = [v]; seen.add(v)
        for a in part:
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); part.append(b)
        c = np.array([x.co for x in part])
        if np.sort(np.ptp(c, axis=0))[1] < least: gone += part
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def thin(o, want):
    import bmesh
    lo, hi = box([o])
    only([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.object.mode_set(mode='OBJECT'); n = tris(o)
    if n > want: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; bpy.ops.object.modifier_apply(modifier='d')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if any(v.co[i] < lo[i] - .3 or v.co[i] > hi[i] + .3 for i in range(3))], context='VERTS'); bm.to_mesh(o.data); bm.free()  # the thinning throws a few far away
    only([o]); bpy.ops.object.shade_smooth_by_angle(angle=.7); return o
def copy(o, name): c = o.copy(); c.data = o.data.copy(); c.name = c.data.name = name; bpy.context.scene.collection.objects.link(c); return c
def bake(objs, px, name):
    img = bpy.data.images.new(name, px, px)
    for o in bpy.data.objects: o.hide_render = o not in objs
    for o in objs:
        for m in {s.material for s in o.material_slots}:
            nt = m.node_tree
            for n in [n for n in nt.nodes if n.name.startswith('BAKE') or n.type == 'UVMAP']: nt.nodes.remove(n)
            uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'old'
            for n in nt.nodes:
                if n.type == 'TEX_IMAGE' and not n.inputs[0].links: nt.links.new(uv.outputs[0], n.inputs[0])
            n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BAKE'; nt.nodes.active = n
        o.data.uv_layers.active = o.data.uv_layers.new(name='baked')
    only(objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    for i, o in enumerate(objs): only([o]); bpy.ops.object.bake(type='COMBINED', margin=4, use_clear=i == 0)
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); img.pack()
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(m)
        if 'old' in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers['old'])
def save(objs, name):
    only(objs); p = os.path.join(OUT, name); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=78, export_normals=True, export_yup=True, export_animations=False)
    print('SAVED', name, {o.name: tris(o) for o in objs}, [tuple(round(float(x), 1) for x in v) for v in box(objs)], os.path.getsize(p) // 1024, 'KB')
def rename(o, n):
    for x in bpy.data.objects:
        if x is not o and x.name == n: x.name = n + '_old'
    o.name = o.data.name = n

def shader():
    m = bpy.data.materials.new('made'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; where = N.new('ShaderNodeNewGeometry')
    def mix(f, a, c):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(f, x.inputs[0]); S = [s for s in x.inputs if s.type == 'RGBA']
        for s, v in zip(S, (a, c)): L.new(v, s) if hasattr(v, 'is_output') else setattr(s, 'default_value', (*v, 1))
        return next(s for s in x.outputs if s.type == 'RGBA')
    def math(op, a, c, clamp=False):
        x = N.new('ShaderNodeMath'); x.operation = op; x.use_clamp = clamp
        for s, v in zip(x.inputs, (a, c)): L.new(v, s) if hasattr(v, 'is_output') else setattr(s, 'default_value', v)
        return x.outputs[0]
    def noise(scale):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; L.new(where.outputs['Position'], mp.inputs[0]); t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 5; L.new(mp.outputs[0], t.inputs[0]); return t.outputs[0]
    return m, N, L, mix, math, noise, b
def paint(steel):
    """Steel, a wooden deck where it is flat, rust under the waterline, streaks; inside: the burnt cut."""
    m, N, L, mix, math, noise, b = shader()
    g = N.new('ShaderNodeNewGeometry'); p = N.new('ShaderNodeSeparateXYZ'); n = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], p.inputs[0]); L.new(g.outputs['Normal'], n.inputs[0])
    dirt = math('MULTIPLY', math('SUBTRACT', noise((.35, .35, .06)), .48), 4, True); c = mix(dirt, steel, tuple(v * .55 for v in steel))
    up = math('GREATER_THAN', n.outputs[2], .9); wide = math('LESS_THAN', p.outputs[2], 9.6); c = mix(math('MULTIPLY', up, wide), c, mix(noise((.2, 3, 1)), (.11, .095, .08), (.20, .17, .135)))
    c = mix(math('MULTIPLY', math('SUBTRACT', noise((.5, .5, .1)), .58), 5, True), c, (.16, .07, .035)); c = mix(math('LESS_THAN', p.outputs[2], .9), c, (.13, .035, .028))
    burn = math('SUBTRACT', 1, math('DIVIDE', math('ABSOLUTE', p.outputs[1], 0), 13), True); c = mix(math('MULTIPLY', burn, .93), c, (.012, .010, .009)); L.new(c, b.inputs['Base Color']); return m

def gun():
    """Blender axes: the barrel points to -Y, the tracks run along Y, two of them side by side."""
    import bmesh, math
    for low, px, f in ((False, 1024, 'gun_v427.glb'), (True, 512, 'gun_low_v427.glb')):
        fresh(); bm = bmesh.new()
        def hull(points, faces): v = [bm.verts.new(p) for p in points]; [bm.faces.new([v[i] for i in q]) for q in faces]
        def slab(x0, x1, outline):                                                                         # an outline in (y, z) given a thickness along x
            n = len(outline); hull([(x0, *p) for p in outline] + [(x1, *p) for p in outline], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i + n, (i + 1) % n + n, (i + 1) % n, i) for i in range(n)])
        def block(x, y, z, w, l, h): slab(x - w / 2, x + w / 2, [(y - l / 2, z - h / 2), (y + l / 2, z - h / 2), (y + l / 2, z + h / 2), (y - l / 2, z + h / 2)])
        def both(x, *a): block(x, *a); block(-x, *a)
        def turned(rings, sides, at=(0, 0), axis='y'):                                                     # rings of (place along the axis, radius); the ends closed
            row = [[bm.verts.new((at[0] + r * math.cos(a), t, at[1] + r * math.sin(a)) if axis == 'y' else (t, at[0] + r * math.cos(a), at[1] + r * math.sin(a))) for a in (2 * math.pi * k / sides for k in range(sides))] for t, r in rings]
            for a, b in zip(row, row[1:]): [bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k])) for k in range(sides)]
            bm.faces.new(row[0]); bm.faces.new(row[-1])
        def done(name): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.clear(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.uv_layers.new(name='old'); only([o]); bpy.ops.object.shade_smooth_by_angle(angle=.6); return o
        # the way: sleepers and four rails
        for k in range(30): both(3.2, -29 + 2 * k, .12, 3.4, .55, .24)
        for x in (2.45, 3.95): both(x, 0, .36, .14, 60, .26)
        # eight trucks of five axles
        for y in (-17.4, -6, 6, 17.4):
            for x0, x1 in ((1.9, 4.5), (-4.5, -1.9)):
                slab(x0, x1, [(y - 5.2, 1.75), (y - 4.4, 1.1), (y - 2.2, 1.1), (y - 1.6, .8), (y + 1.6, .8), (y + 2.2, 1.1), (y + 4.4, 1.1), (y + 5.2, 1.75), (y + 5.2, 2.5), (y - 5.2, 2.5)])
                out = 1 if x0 > 0 else -1; e = 4.5 * out
                for k in range(5):
                    w = y - 4.1 + 2.05 * k; turned([(e - .25 * out, .78), (e + .12 * out, .78)], 8 if low else 14, (w, 1.0), 'x')
                    if not low: turned([(e + .12 * out, .30), (e + .24 * out, .24)], 8, (w, 1.0), 'x'); block(e + .06 * out, w, 1.95, .16, .5, .62)
        # two decks that carry the sides over the trucks, buffers in front and behind
        for y, l in ((-12.5, 19), (12.5, 19)): both(3.2, y, 2.72, 3.5, l, .34)
        for y in (-23, 23): both(2.5, y, 2.1, .5, .9, .5); both(3.9, y, 2.1, .5, .9, .5)
        # the sides: the slope that makes its shape
        side = [(-16, 2.9), (-15.2, 4.2), (-7.2, 9.6), (-5.4, 10.3), (-2.2, 10.3), (-.8, 9.6), (16.6, 9.6), (16.6, 8.0), (12.6, 7.4), (10.2, 4.4), (9.4, 2.9)]
        for a, b in ((2.55, 3.35), (-3.35, -2.55)): slab(a, b, side)
        def top(y): return float(np.interp(y, [-16, -15.2, -7.2, -5.4, -2.2, -.8, 16.6], [2.9, 4.2, 9.6, 10.3, 10.3, 9.6, 9.6]))
        def foot(y): return float(np.interp(y, [9.4, 10.2, 12.6, 16.6], [2.9, 4.4, 7.4, 8.0]))
        for k in range(len(side) - 1):                                                                     # a flange all round
            (y0, z0), (y1, z1) = side[k], side[k + 1]; d = math.hypot(y1 - y0, z1 - z0); ny, nz = (z1 - z0) / d * .11, -(y1 - y0) / d * .11
            for a, b in ((2.4, 3.85), (-3.85, -2.4)): slab(a, b, [(y0 - ny, z0 - nz), (y1 - ny, z1 - nz), (y1 + ny, z1 + nz), (y0 + ny, z0 + nz)])
        for k in range(0, 19, 3 if low else 1):                                                            # ribs
            y = -14 + 1.6 * k; a, b = foot(y), top(y)
            if b - a > .5: both(3.55, y, (a + b) / 2, .44, .16, b - a)
        if not low:
            for z in (5.2, 7.5): both(3.42, .5, z, .2, 17 if z < 6 else 21, .2)
            for y in (-3.6, 2.4, 8.4): both(3.62, y, 6.3, .5, 1.5, 1.1)
        for y in (-9.5, 1.5, 7.5): block(0, y, top(y) - 1.0 if y < 0 else 6.4, 5.2, 1.1, .9)
        block(0, 3, 4.4, 5.1, 12, 1.6); both(2.95, -3.8, 10.55, 1.5, 2.6, 1.5)                                # the floor between the sides, the trunnion's seats
        for s2 in (1, -1): turned([(2.0 * s2, .85), (3.95 * s2, .85), (4.1 * s2, .6)], 10 if low else 18, (-3.8, 10.9), 'x')
        # the loading deck behind, on legs, with its two cranes
        block(0, 12.3, 9.85, 8.4, 11.6, .3); both(3.6, 21, 6.2, .5, .5, 7.4); both(1.6, 21, 6.2, .4, .4, 7.4); block(0, 19.6, 9.75, 8.4, 3.6, .3); block(0, 21, 2.9, 8.4, 1.6, .3)
        for s2 in (1, -1):
            x = 2.9 * s2; block(x - .9, 19.9, 11.9, .24, .3, 4); block(x + .9, 19.9, 11.9, .24, .3, 4); block(x, 19.9, 13.95, 2.5, .5, .36); block(x, 19.9, 13.4, .6, .7, .7)
            turned([(8.6, .36), (10.1, .46), (11.2, .46), (11.9, .30), (12.5, .05)], 8 if low else 14, (x, 10.5)); block(x, 10.3, 10.1, 1.1, 3.6, .3)
        block(0, 16.9, 10.6, 2.6, 1.6, 1.3)
        for y, z, l in ((-18.5, 3.5, 6), (15.5, 3.6, 5)): both(3.2, y, z, 2.2, l * .55, 1.3)
        if not low:
            def fence(x0, y0, x1, y1, z):
                n = max(1, round(math.hypot(x1 - x0, y1 - y0) / 1.9))
                for k in range(n + 1): u = k / n; block(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z + .55, .07, .07, 1.1)
                for h in (.55, 1.08): block((x0 + x1) / 2, (y0 + y1) / 2, z + h, max(.06, abs(x1 - x0)), max(.06, abs(y1 - y0)), .06)
            for s2 in (1, -1): fence(4.15 * s2, 6.6, 4.15 * s2, 21.3, 10); fence(4.9 * s2, -21.6, 4.9 * s2, -3.2, 2.9); fence(4.9 * s2, 3.2, 4.9 * s2, 21.6, 2.9); fence(3.1 * s2, -.6, 3.1 * s2, 6.2, 9.7)
            for s2 in (1, -1):                                                                             # a ladder up each side
                for h in range(16): block(4.3 * s2, 3.9, 3.2 + h * .42, .06, .62, .06)
                for y in (3.58, 4.22): block(4.3 * s2, y, 6.4, .08, .08, 7)
        g = done('gun')
        n = 12 if low else 28; turned([(8.2, 1.05), (7.9, 1.42), (5.2, 1.42), (5.0, 1.62), (1.2, 1.62), (1.0, 1.34), (-3.4, 1.34), (-3.6, 1.2), (-9.4, 1.12), (-9.5, 1.24), (-10.1, 1.24), (-10.2, 1.0), (-20.6, .84), (-20.7, 1.0), (-21.5, 1.0), (-21.52, .56), (-19.8, .55)], n)
        block(0, 6.5, 0, 3.5, 2.6, 3.0); block(0, .6, 0, 3.9, 6.4, 1.0)
        for x, z in ((1.05, 1.5), (-1.05, 1.5), (1.05, -1.5), (-1.05, -1.5)): turned([(4.6, .36), (-4.4, .36), (-4.5, .24), (-6.4, .24)], 6 if low else 12, (x, z))
        b = done('barrel'); up = Matrix.Rotation(math.radians(-10), 4, 'X'); at = Matrix.Translation((0, -3.8, 10.9)); b.data.transform(at @ up)   # baked where it lies, ten degrees up
        for o in (g, b): o.data.materials.append(iron())
        bake([g, b], px, f[:-9]); b.data.transform((at @ up).inverted()); b.matrix_world = at; bpy.context.view_layer.update(); save([g, b], f)
def iron():
    """Grey steel plates, worn on the edges, rust that runs down, soot and dust low down."""
    m, N, L, mix, math, noise, b = shader()
    g = N.new('ShaderNodeNewGeometry'); v = N.new('ShaderNodeBevel'); v.samples = 6; v.inputs[0].default_value = .09; d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L.new(v.outputs[0], d.inputs[0]); L.new(g.outputs['Normal'], d.inputs[1])
    p = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], p.inputs[0])
    c = mix(math('MULTIPLY', math('SUBTRACT', noise((.5, .5, .12)), .42), 3.2, True), (.20, .225, .225), (.10, .115, .115))
    c = mix(math('MULTIPLY', math('SUBTRACT', noise((1.3, 1.3, .16)), .585), 6, True), c, (.17, .075, .035)); c = mix(math('MULTIPLY', math('SUBTRACT', noise((3, 3, 3)), .62), 7, True), c, (.07, .045, .03))
    wear = math('MULTIPLY', math('MULTIPLY', math('SUBTRACT', 1, d.outputs['Value']), 7, True), math('MULTIPLY', noise((2.5, 2.5, 2.5)), 1.25), True); c = mix(wear, c, (.42, .43, .42))
    low = math('MULTIPLY', math('SUBTRACT', 1, math('DIVIDE', p.outputs[2], 3.2)), .7, True); L.new(mix(low, c, (.13, .105, .075)), b.inputs['Base Color']); return m

def ship():
    import bmesh
    fresh(); own = bring(sys.argv[1]); lo, hi = box(own)
    if hi[0] - lo[0] > hi[1] - lo[1]:
        for o in own: o.data.transform(Matrix.Rotation(np.pi / 2, 4, 'Z'))
        lo, hi = box(own)
    k = 118 / (hi[1] - lo[1]); at = Matrix.Translation((0, 0, -4.2)) @ Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in own: o.data.transform(at)
    big = [o for o in own if o.name.startswith('38 cm SKC34')]; RING = 8.4                                  # from the ring to the mouth of the guns
    for o in big: a, b = box([o]); print('TURRET', o.name, a.round(1), b.round(1))
    for o in own:
        if o in big and 'B001' not in o.name or o.name.startswith('stropes'): bpy.data.objects.remove(o)      # the rigging is a row of dots from afar
    one = join([o for o in bpy.data.objects if o.name.startswith('38 cm SKC34')], 'one'); a, b = box([one]); one.data.transform(Matrix.Translation((0, -a[1] - RING, -a[2])))
    own = [o for o in bpy.data.objects if o.type == 'MESH' and o is not one]; s = join(own, 'ship'); print('SHIP', *box([s]), tris(s))
    # The guns a third thicker, a quarter longer and ten degrees up: they have to be seen across the sea.
    bm = bmesh.new(); bm.from_mesh(one.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); seen = set()
    for v in bm.verts:
        if v in seen: continue
        part = [v]; seen.add(v)
        for p in part:
            for e in p.link_edges:
                w = e.other_vert(p)
                if w not in seen: seen.add(w); part.append(w)
        c = np.array([p.co for p in part]); d = np.ptp(c, axis=0)
        if d[1] > 5 and d[0] < 1:
            m = (c.min(0) + c.max(0)) / 2; root = Vector((m[0], c[:, 1].max(), m[2])); g = Matrix.Translation(root) @ Matrix.Rotation(-.175, 4, 'X') @ Matrix.Diagonal((1.35, 1.25, 1.35, 1)) @ Matrix.Translation(-root)
            for p in part: p.co = g @ p.co
            print('GUN', root, 'mouth', g @ Vector((m[0], c[:, 1].min(), m[2])))
    bm.to_mesh(one.data); bm.free()
    for want, least, px, f in ((10000, .9, 1024, 'ship_v432.glb'), (3600, 2.2, 512, 'ship_low_v432.glb')):
        o = thin(sift(copy(s, 'whole'), least), want); mat = paint((.33, .35, .37)); o.data.materials.clear(); o.data.materials.append(mat); halves = []
        for side, name in ((1, 'bow'), (-1, 'stern')):
            h = copy(o, name + '_h'); only([h]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.bisect(plane_co=(0, 0, 0), plane_no=Vector((.25, 1, .3)).normalized(), clear_inner=side > 0, clear_outer=side < 0, use_fill=True); bpy.ops.object.mode_set(mode='OBJECT'); halves.append(h)
        bpy.data.objects.remove(o); q = thin(sift(copy(one, 'turret_h'), least / 4), want // 6); only([q]); bpy.ops.object.shade_smooth_by_angle(angle=.4); q.data.materials.clear(); q.data.materials.append(paint((.20, .215, .23))); up = Matrix.Translation((0, -27.1, 11)); q.data.transform(up)   # over its place, where the paint is steel
        bake(halves + [q], px, f[:-9]); q.data.transform(up.inverted()); halves.append(q)
        for h, n in zip(halves, ('bow', 'stern', 'turret')): rename(h, n)
        save(halves, f)
what = sys.argv[2] if len(sys.argv) > 2 else 'both'
if what in ('gun', 'both'): gun()
if what in ('ship', 'both'): ship()
