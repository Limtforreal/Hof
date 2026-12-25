"""The lobby's hangar, path traced from the lobby camera (Cycles) after the owner's picture.

    python build.py <assets> <out.hdr> [width] [samples]

<assets> holds ph/<id> (Poly Haven models and textures, CC0) and sk/kirpi.glb (Kirpi MRAP
by zakirakil on Sketchfab, CC BY 4.0). Writes linear colour; grade.py makes the picture of it. Metres, the operator
stands at 0,0 and the camera looks along +Y. The camera must stay the one in stage374 (src/aegis-2.4.6.js)."""
import math, os, random, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector

A, OUT = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 960; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 24
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); random.seed(7)
CAM = (0, -3.92, 1.22); PITCH = math.radians(-1.5); TX, TY = .86, .36      # half the picture's width and height at one metre
L, R, FRONT, BACK, EAVE, RIDGE = -10, 10.5, -7, 37, 6.6, 8.2

bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection

# ---- materials
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree, m.node_tree.nodes['Principled BSDF']
def link(o, name, data): ob = bpy.data.objects.new(name, data); C.objects.link(ob); return ob
def surface(name, tex, size, tint=(1, 1, 1), rough=(.0, 1.), metal=0., bump=.8, wet=False, sat=1.):
    m, t, b = nodes(name); n = t.nodes.new; k = t.links.new; co = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3; k(co.outputs['Object'], mp.inputs[0])
    def img(f, raw=True):
        i = n('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{A}/ph/{tex}/{f}.jpg'); i.projection = 'BOX'; i.projection_blend = .15; k(mp.outputs[0], i.inputs[0])
        if raw: i.image.colorspace_settings.name = 'Non-Color'
        return i
    hs = n('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat; k(img('d', False).outputs[0], hs.inputs['Color'])
    mul = n('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; mul.inputs[7].default_value = (*tint, 1); k(hs.outputs[0], mul.inputs[6]); col = mul.outputs[2]
    rr = n('ShaderNodeMapRange'); rr.inputs['To Min'].default_value, rr.inputs['To Max'].default_value = rough; k(img('r').outputs[0], rr.inputs[0]); ro = rr.outputs[0]
    nm = n('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump; k(img('n').outputs[0], nm.inputs['Color']); no = nm.outputs[0]
    # dirt: large dark clouds, so no wall is one even colour
    nz = n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .62; k(co.outputs['Object'], nz.inputs['Vector'])
    dr = n('ShaderNodeMapRange'); dr.inputs['From Min'].default_value = .35; dr.inputs['From Max'].default_value = .65; dr.inputs['To Min'].default_value = .5; dr.inputs['To Max'].default_value = 1.12; k(nz.outputs[0], dr.inputs[0])
    d2 = n('ShaderNodeVectorMath'); d2.operation = 'SCALE'; k(col, d2.inputs[0]); k(dr.outputs[0], d2.inputs['Scale']); col = d2.outputs[0]
    if wet:   # water film: smooth, dark and flat where the noise is low
        w = n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .42; w.inputs['Detail'].default_value = 5; w.inputs['Distortion'].default_value = .5; k(co.outputs['Object'], w.inputs['Vector'])
        p = n('ShaderNodeMapRange'); p.interpolation_type = 'SMOOTHSTEP'; p.inputs['From Min'].default_value = .36; p.inputs['From Max'].default_value = .56; k(w.outputs[0], p.inputs[0]); p = p.outputs[0]
        r2 = n('ShaderNodeMix'); r2.data_type = 'FLOAT'; k(p, r2.inputs[0]); r2.inputs[2].default_value = .16; k(ro, r2.inputs[3]); ro = r2.outputs[0]
        c2 = n('ShaderNodeMapRange'); c2.inputs['To Min'].default_value = .55; k(p, c2.inputs[0]); d3 = n('ShaderNodeVectorMath'); d3.operation = 'SCALE'; k(col, d3.inputs[0]); k(c2.outputs[0], d3.inputs['Scale']); col = d3.outputs[0]
        s2 = n('ShaderNodeMapRange'); s2.inputs['To Min'].default_value = .12; s2.inputs['To Max'].default_value = bump; k(p, s2.inputs[0]); k(s2.outputs[0], nm.inputs['Strength'])
    k(col, b.inputs['Base Color']); k(ro, b.inputs['Roughness']); k(no, b.inputs['Normal']); b.inputs['Metallic'].default_value = metal; return m
def plain(name, col, rough=.5, metal=0., glow=0.):
    m, t, b = nodes(name); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = glow
    return m
FLOOR = surface('floor', 'hangar_concrete_floor', 4.2, (.24, .285, .34), (.20, .62), bump=1.1, wet=True, sat=.5)
CONC = surface('concrete', 'concrete_wall_006', 3, (.42, .43, .45), (.5, 1), sat=.4)
SHEET = surface('sheet', 'corrugated_iron_02', 2.2, (.36, .38, .41), (.35, .8), .5, sat=.3)
ROOF = surface('roof', 'box_profile_metal_sheet', 2.4, (.24, .26, .28), (.4, .8), .4, sat=.2)
STEEL = surface('steel', 'rusty_painted_metal', 1.6, (.20, .205, .215), (.35, .8), .35, sat=.45)
OLIVE = surface('olive', 'green_metal_rust', 1.1, (.34, .37, .27), (.35, .75), .1, bump=.5, sat=.55)
YELLOW = surface('yellow', 'rusty_painted_metal', 1.2, (1.15, .72, .16), (.35, .7), .1, sat=.2)
SNOW = surface('snow', 'snow_02', 3, (.80, .86, .95), (.6, 1), sat=.3)
BLACK = plain('black', (.012, .012, .013), .55); DARK = plain('dark', (.03, .032, .035), .45, .6); TUBE = plain('tube', (1, .86, .68), glow=8); COOL = plain('cool tube', (.92, .95, 1), glow=14)
SCREEN = plain('screen', (.16, .34, .5), .2, glow=2.2); RED = plain('red', (.42, .02, .015), .4); GLASS = plain('sky glass', (.42, .58, .78), glow=.8); BOARD = plain('board', (.075, .062, .05), .8); CANVAS = plain('canvas', (.12, .11, .075), .95)

# ---- shapes
def mesh(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(mat); ob = link(None, name, me)
    if smooth: me.shade_smooth()
    return ob
def box(name, size, at, mat, rz=0, bevel=0., rx=0, ry=0):
    x, y, z = (s / 2 for s in size); v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat); o.location = at; o.rotation_euler = (rx, ry, rz)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return o
def tube(name, pts, r, mat, sides=8, smooth=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 2; cu.materials.append(mat); sp = cu.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        sp.bezier_points.add(len(pts) - 1)
        for q, p in zip(sp.bezier_points, pts): q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'
    else:
        sp.points.add(len(pts) - 1)
        for q, p in zip(sp.points, pts): q.co = (*p, 1)
    return link(None, name, cu)
def hbeam(a, b, h=.3, w=.24, mat=STEEL, up=(0, 0, 1)):      # an H section from a to b
    a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('X', 'Z' if abs(d.normalized().z) < .9 else 'Y')
    for s, o in (((d.length, w, .025), h / 2), ((d.length, w, .025), -h / 2), ((d.length, .02, h), 0)):
        p = box('beam', s, (0, 0, 0), mat); p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = q; p.location = (a + b) / 2 + q @ Vector((0, 0, o))

# ---- props: every file is read once, then placed with its base at the middle of the floor under it
store = {}
def load(f, keep=None):
    key = (f, keep and keep[0])
    if key in store: return store[key]
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update()
    ms = [o for o in new if o.type == 'MESH' and (not keep or any(o.name.startswith(q) for q in keep))]; c = [o.matrix_world @ Vector(v) for o in ms for v in o.bound_box]
    lo, hi = (Vector([fn(p[i] for p in c) for i in range(3)]) for fn in (min, max)); base = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    store[key] = ([(o.data, base @ o.matrix_world) for o in ms], hi - lo)
    for o in new: bpy.data.objects.remove(o)
    return store[key]
def prop(name, at, rz=0, k=1, keep=None, rx=0, ry=0, f=None):
    parts, size = load(f or f'{A}/ph/{name}/{name}.gltf', keep); M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(k, 4)
    for me, m in parts: link(None, name, me).matrix_world = M @ m
    return size * k
def case(w, d, h, at, rz=0, mat=None):       # a military transport case: lid seam, ribs, corner caps, latches, handles
    mat = mat or OLIVE; M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z')
    def b(s, p, m=mat, bev=.012): o = box('case', s, (0, 0, 0), m, bevel=bev); o.matrix_world = M @ Matrix.Translation(p)
    b((w, d, h * .70), (0, 0, h * .35), bev=.03); b((w, d, h * .27), (0, 0, h * .855), bev=.03); b((w + .03, d + .03, .03), (0, 0, h * .71))
    for x in np.linspace(-w * .36, w * .36, max(2, round(w / .34))): b((.05, d + .035, h * .62), (x, 0, h * .36)); b((.05, d + .035, h * .2), (x, 0, h * .86))
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (.05, h - .05): b((.13, .13, .11), (sx * (w / 2 - .05), sy * (d / 2 - .05), z), DARK, .02)
        b((.02, d * .3, .05), (sx * (w / 2 + .02), 0, h * .5), BLACK)
        for y in (-1, 1): b((.07, .03, .12), (sx * w * .24, y * (d / 2 + .02), h * .71), DARK)

# ---- the hall
ground = mesh('floor', [(L - .2, FRONT, 0), (R, FRONT, 0), (R, BACK + .2, 0), (L - .2, BACK + .2, 0)], [(0, 1, 2, 3)], FLOOR)
def wall_x(x, holes, y0=FRONT, y1=BACK):      # a long wall with door openings (y0, y1, height)
    edges = sorted({y0, y1, *[h[0] for h in holes], *[h[1] for h in holes]})
    for a, b in zip(edges, edges[1:]):
        hole = next((h for h in holes if h[0] <= a < h[1]), None); z = hole[2] if hole else 0; s = 1 if x > 0 else -1; m = (a + b) / 2
        if not hole: box('plinth', (.3, b - a, 1.5), (x + s * .1, m, .75), CONC)
        z = max(z, 1.5); box('wall', (.12, b - a, EAVE - z), (x + s * .1, m, (z + EAVE) / 2), SHEET)
SIDE = (18.0, 24.2, 4.9); DOOR = (-5.6, 5.6, 4.9)
wall_x(L, [SIDE]); wall_x(R, [])
for a, b, z0, z1 in ((L, DOOR[0], 0, RIDGE), (DOOR[1], R, 0, RIDGE), (DOOR[0], DOOR[1], DOOR[2], RIDGE)): box('back', (b - a, .16, z1 - z0), ((a + b) / 2, BACK + .08, (z0 + z1) / 2), SHEET)
box('back low', (DOOR[0] - L, .3, 1.5), ((DOOR[0] + L) / 2, BACK, .75), CONC); box('back low', (R - DOOR[1], .3, 1.5), ((R + DOOR[1]) / 2, BACK, .75), CONC)
for x in DOOR[:2]: hbeam((x, BACK - .15, 0), (x, BACK - .15, RIDGE - .6), .4, .3)
hbeam((DOOR[0] - 4, BACK - .2, DOOR[2] + .15), (DOOR[1] + 4, BACK - .2, DOOR[2] + .15), .35, .3)
for i in range(4): box('shutter', (DOOR[1] - DOOR[0], .06, .16), (0, BACK - .02, DOOR[2] - .1 - i * .19), STEEL)
for y in SIDE[:2]: hbeam((L + .25, y, 0), (L + .25, y, EAVE), .4, .3)
hbeam((L + .2, SIDE[0] - .3, SIDE[2] + .15), (L + .2, SIDE[1] + .3, SIDE[2] + .15), .35, .3); box('roll', (.6, SIDE[1] - SIDE[0], .6), (L + .45, sum(SIDE[:2]) / 2, SIDE[2] + .55), STEEL, bevel=.12)
for i in range(3): box('shutter', (.06, SIDE[1] - SIDE[0], .17), (L + .1, sum(SIDE[:2]) / 2, SIDE[2] - .1 - i * .2), STEEL)
mid = (L + R) / 2
for s, x in ((-1, L), (1, R)):      # roof, open over the skylight
    g = 1.5; zg = RIDGE - (RIDGE - EAVE) * g / abs(x - mid); mesh('roof', [(x, FRONT, EAVE), (x, BACK, EAVE), (mid + s * g, BACK, zg), (mid + s * g, FRONT, zg)], [(0, 1, 2, 3)], ROOF)
mesh('skylight', [(mid - 1.5, 4, 8.0), (mid + 1.5, 4, 8.0), (mid + 1.5, 34, 8.0), (mid - 1.5, 34, 8.0)], [(0, 1, 2, 3)], GLASS); mesh('cap', [(mid - 1.5, FRONT, 8.0), (mid + 1.5, FRONT, 8.0), (mid + 1.5, 4, 8.0), (mid - 1.5, 4, 8.0)], [(0, 1, 2, 3)], ROOF)
for y in np.arange(4, 34.1, 1.6): box('mullion', (3, .07, .1), (mid, y, 7.95), STEEL)
for x in (-1.5, 0, 1.5): box('mullion', (.07, 30, .12), (mid + x, 19, 7.93), STEEL)
for y in np.arange(3, BACK, 4.2):       # frames: columns, trusses
    if not SIDE[0] < y < SIDE[1]: hbeam((L + .3, y, 0), (L + .3, y, EAVE), .42, .34)
    hbeam((R - .3, y, 0), (R - .3, y, EAVE), .42, .34); lo = 5.75; hbeam((L, y, lo), (R, y, lo), .2, .2); xs = np.linspace(L, R, 13)
    top = lambda x: EAVE + (RIDGE - EAVE) * (1 - abs(x - mid) / (R - mid)) - .12
    for s in (L, R): hbeam((s, y, EAVE - .12), (mid, y, RIDGE - .12), .2, .2)
    for i, (a, b) in enumerate(zip(xs, xs[1:])): tube('web', [(a, y, lo if i % 2 else top(a)), (b, y, top(b) if i % 2 else lo)], .035, STEEL); tube('web', [(b, y, lo), (b, y, top(b))], .03, STEEL)
for x in np.linspace(L + 1, R - 1, 8): box('purlin', (.08, BACK - FRONT, .14), (x, (BACK + FRONT) / 2, EAVE + (RIDGE - EAVE) * (1 - abs(x - mid) / (R - mid)) - .1), STEEL)
# ducts, pipes, conduits
for x, z, r in ((-7.4, 5.15, .34), (8.7, 5.2, .3)): tube('duct', [(x, FRONT, z), (x, BACK - .4, z)], r, STEEL); [tube('ring', [(x, y - .04, z), (x, y + .04, z)], r + .03, DARK) for y in np.arange(0, BACK, 2.5)]
for i, z in enumerate((3.0, 3.25, 3.44)): tube('pipe', [(L + .3, FRONT, z), (L + .3, SIDE[0] - .6, z), (L + .3, SIDE[0] - .6, 6.2)], (.07, .045, .03)[i], (STEEL, RED, DARK)[i])
for i in range(5): tube('drop', [(L + .15, 1 + i * 2.5, 3), (L + .15, 1 + i * 2.5, .9)], .025, DARK)
for y0, y1, x in ((5, 9.4, -5.2), (9.4, 15.6, -4.4), (7.2, 11.4, 5.0), (11.4, 19.8, 4.2)): tube('wire', [(x, y0, 5.6), (x + .2, (y0 + y1) / 2, 4.95), (x, y1, 5.6)], .018, BLACK, smooth=True)
for x0, y, s in ((-8.4, 7.2, .5), (-9.0, 11.4, .7)): tube('loop', [(x0, y, 5.6), (x0 + .1, y + .2, 4.5 - s), (x0 + .5, y + .3, 4.2 - s), (x0 + .7, y + .2, 5.6)], .022, BLACK, smooth=True)

# ---- lamps
def lamp(x, y, z, warm=True, n=1.5, along=True, wires=True, watts=95):
    s = (.05, n, .05) if along else (n, .05, .05); h = (.2, n + .1, .07) if along else (n + .1, .2, .07); box('lamp', h, (x, y, z + .06), DARK, bevel=.01)
    for d in (-.045, .045): box('tube', s, (x + (d if along else 0), y + (0 if along else d), z), TUBE if warm else COOL, bevel=.01)
    if wires: [tube('wire', [(x + (0 if along else e), y + (e if along else 0), z + .09), (x + (0 if along else e), y + (e if along else 0), 5.8)], .008, BLACK) for e in (-n * .4, n * .4)]
    li = bpy.data.lights.new('l', 'AREA'); li.shape = 'RECTANGLE'; li.size, li.size_y = (.2, n) if along else (n, .2); li.energy = watts; li.color = (1, .82, .60) if warm else (.9, .95, 1); o = link(None, 'l', li); o.location = (x, y, z - .05); o.visible_camera = False
for y in (10, 16.5, 23, 29.5): lamp(-3.2, y, 5.3, n=1.1); lamp(3.3, y, 5.3, n=1.1)
for y in (8, 14, 20, 27): lamp(6.6, y, 4.9, watts=55); lamp(-6.6, y + 1, 4.9, watts=45)

# ---- left: work corner, gun board, crates, barrels, shelving, the side door
box('board', (.05, 3.4, 1.5), (L + .28, 9.7, 2.0), BOARD)
for i in range(18): box('slat', (.06, 3.4, .012), (L + .29, 9.7, 1.3 + i * .083), DARK)
lamp(L + .75, 9.6, 3.02, wires=False, n=2.2, watts=70)
G = ROOT + '/assets/models/weapons/'; guns = [f for f in sorted(os.listdir(G)) if f.endswith('_lod.glb') and any(f.startswith(q) for q in ('m16_', 'm870_', 'mp5_', 'scarl_', 'aug_', 'm24_'))][:6]; print('guns', guns)
def gun(f, at, rz, ry=0):
    try: sz = load(G + f)[1]; prop('gun', at, rz, 1, f=G + f, ry=ry, rx=0)
    except Exception as e: print('gun', f, e)
for i, f in enumerate(guns): gun(f, (L + .40, 8.8 + (i % 2) * 1.5, 1.42 + (i // 2) * .44), math.pi if i % 2 else 0)
prop('metal_office_desk', (-8.75, 8.3, 0), math.pi / 2); prop('classic_laptop', (-8.8, 8.8, .79), math.pi * .55, .8); box('screen', (.01, .42, .27), (-8.97, 7.9, 1.13), SCREEN); box('monitor', (.05, .5, .34), (-9.0, 7.9, 1.13), BLACK, bevel=.01); box('foot', (.2, .2, .18), (-9.0, 7.9, .88), BLACK)
prop('painted_wooden_chair_01', (-7.6, 8.7, 0), 2.1); prop('metal_toolbox', (-8.7, 9.3, .79), 1.2)
prop('Barrel_01', (-6.5, 8.6, 0), .6); prop('Barrel_01', (-7.05, 9.3, 0), 2.6); prop('metal_jerrycan_green', (-6.0, 8.2, 0), .7); prop('old_military_compressor', (-8.6, 11.6, 0), 1.9); prop('portable_welding_cart', (-9.2, 10.9, 0), 1.5)
for a in ((1.15, .62, .5, (-4.35, 8.9, 0), .05), (1.15, .62, .5, (-3.1, 9.0, 0), -.06), (1.15, .62, .46, (-4.2, 8.95, .51), .12), (.8, .55, .4, (-3.2, 8.95, .51), -.2), (1.1, .6, .5, (-5.6, 9.6, 0), .25), (.95, .55, .42, (-5.5, 9.6, .51), .1), (.7, .5, .36, (-2.15, 8.7, 0), .5)): case(*a)
for a in ((1.35, .8, .52, (-5.05, 2.0, 0), .12), (1.3, .78, .5, (-5.12, 2.05, .53), .02), (1.2, .75, .44, (-5.3, 2.1, 1.04), .2), (1.2, .75, .5, (-4.7, 3.6, 0), -.12)): case(*a)
case(1.05, .66, .42, (-4.65, 3.6, .51), .1); prop('ammo_box', (-4.1, 2.6, 0), .8, 1.3)
for y in (17.4, 18.9):       # scaffold shelving
    for x in (-7.4, -5.0): tube('post', [(x, y, 0), (x, y, 4.1)], .03, STEEL)
for z in (.9, 1.9, 2.9, 3.9):
    for y in (17.4, 18.9): tube('rail', [(-7.4, y, z), (-5.0, y, z)], .025, STEEL)
    box('plank', (2.4, 1.5, .05), (-6.2, 18.15, z), STEEL)
tube('brace', [(-7.4, 17.4, 0), (-5, 17.4, 1.9)], .02, STEEL); tube('brace', [(-5, 17.4, 1.9), (-7.4, 17.4, 3.9)], .02, STEEL)
for x, z in ((-6.9, .93), (-5.8, .93), (-6.6, 1.93), (-5.5, 1.93), (-6.2, 2.93)): case(.7, .6, .42, (x, 17.9, z), random.random() * .4 - .2)
case(1.2, .7, .5, (-6.2, 14.6, 0), .4); prop('hand_truck', (-9.2, 12.4, 0), 1.6)

# ---- right: mezzanine with yellow rail, stairs, benches, gear wall, crates
MX, MZ, M0, M1 = 7.5, 2.75, 3.5, 35
box('deck', (R - MX, M1 - M0, .09), ((MX + R) / 2, (M0 + M1) / 2, MZ), STEEL); hbeam((MX + .1, M0, MZ - .2), (MX + .1, M1, MZ - .2), .3, .2)
for y in np.arange(M0 + .3, M1, 1.2): box('joist', (R - MX, .08, .16), ((MX + R) / 2, y, MZ - .13), STEEL)
for y in np.arange(5.5, M1, 4.3): hbeam((MX + .12, y, 0), (MX + .12, y, MZ - .3), .24, .22)
def rail(a, b, step=1.25):
    a, b = Vector(a), Vector(b); n = max(1, round((b - a).length / step))
    for z in (1.05, .55): tube('rail', [a + Vector((0, 0, z)), b + Vector((0, 0, z))], .028, YELLOW)
    for i in range(n + 1): p = a.lerp(b, i / n); tube('post', [p, p + Vector((0, 0, 1.05))], .024, YELLOW)
rail((MX, M0, MZ + .05), (MX, 17.2, MZ + .05)); rail((MX, 18.4, MZ + .05), (MX, M1, MZ + .05)); rail((MX, M0, MZ + .05), (R, M0, MZ + .05)); box('toe', (.02, M1 - M0, .12), (MX, (M0 + M1) / 2, MZ + .1), YELLOW)
n = 13
for i in range(n): box('step', (1.0, .28, .04), (MX - .55, 17.4 + 1.2 + i * .3, MZ - .1 - i * (MZ / n)), STEEL)
for x in (MX - 1.05, MX - .05): tube('string', [(x, 18.5, MZ), (x, 18.6 + n * .3, .05)], .05, YELLOW); rail((x, 18.5, MZ), (x, 18.6 + n * .3, .05))
box('landing', (1.1, 1.2, .06), (MX - .55, 17.8, MZ), STEEL)
prop('metal_office_desk', (9.4, 9.8, 0), -math.pi / 2); prop('metal_office_desk', (9.4, 12.2, 0), -math.pi / 2)
for y in (9.4, 10.3, 12.0): box('monitor', (.05, .56, .36), (9.55, y, 1.16), BLACK, bevel=.01); box('screen', (.01, .48, .29), (9.515, y, 1.16), SCREEN); box('foot', (.18, .2, .2), (9.55, y, .89), BLACK)
box('gear', (.05, 4.2, 1.5), (R - .3, 15.6, 1.75), BOARD); lamp(R - .8, 15.4, 2.45, wires=False, n=2.4, watts=60); lamp(9.2, 9.8, 2.5, wires=False, n=1.6, watts=45); lamp(9, 19, 2.5, wires=False, watts=45)
for i in range(6): gun(guns[i % len(guns)], (R - .42, 14.1 + i * .42, 1.35), 0, math.pi / 2)
for y in (16.7, 17.3):      # packs on the wall
    o = box('pack', (.28, .42, .55), (R - .5, y, 1.75), CANVAS, bevel=.09); box('pocket', (.12, .3, .24), (R - .68, y, 1.62), CANVAS, bevel=.05); box('roll', (.2, .46, .16), (R - .5, y, 2.08), CANVAS, bevel=.07)
prop('metal_tool_chest', (8.6, 7.4, .55), -1.4, 1.1); case(1, .7, .55, (8.6, 7.4, 0), 1.5); prop('tool_cart', (7.9, 13.4, 0), 1.3); prop('drill_press_01', (9.4, 13.0, .79), -1.6); prop('utility_box_01', (R - .5, 6.4, 0), -math.pi / 2); prop('industrial_storage_cart', (6.4, 19.2, 0), .4)
box('table', (1.8, .8, .05), (5.6, 14.6, .8), STEEL); [box('leg', (.05, .05, .8), (5.6 + a * .85, 14.6 + b * .35, .4), STEEL) for a in (-1, 1) for b in (-1, 1)]
for x in (5.2, 5.9): box('monitor', (.56, .05, .36), (x, 14.6, 1.1), BLACK); box('screen', (.49, .01, .29), (x, 14.57, 1.1), SCREEN)
for a in ((1.35, .8, .52, (5.15, 2.6, 0), -.15), (1.25, .76, .48, (5.22, 2.65, .53), -.02), (1.15, .75, .5, (5.9, 4.0, 0), .2), (1.05, .7, .44, (5.85, 4.0, .51), .05), (1.1, .62, .5, (6.2, 9.9, 0), -.3), (.9, .55, .42, (6.2, 9.9, .51), -.1), (1.1, .62, .48, (6.6, 16.0, 0), .1)): case(*a)
prop('metal_jerrycan_green', (3.75, 3.1, 0), .3); prop('metal_jerrycan_green', (3.95, 3.35, 0), -.2); prop('Barrel_01', (6.9, 11.6, 0), 1.2); prop('portable_generator', (5.1, 11.2, 0), .5); prop('old_tyre', (6.95, 7.6, .02), 0, 1.5, rx=math.pi / 2); prop('old_tyre', (6.95, 7.6, .27), .5, 1.5, rx=math.pi / 2)
prop('power_box_01', (MX - .12, 9.8, 1.35), 0, .8); d = bpy.data.meshes.new('sign'); o = tube('sign', [(MX - .02, 9.6, 1.98), (MX - .06, 9.6, 1.98)], .16, RED); box('alarm', (.08, .2, .28), (MX - .04, 9.6, 1.55), RED, bevel=.01)
# ---- vehicles
def grey(name, col, sat, k0=None):      # calm a loud prop down
    parts = store[(k0 or f'{A}/ph/{name}/{name}.gltf', None)][0]
    for m in {q for me, _ in parts for q in me.materials}:
        t = m.node_tree; b = next((n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), None); src = b and b.inputs['Base Color'].links and b.inputs['Base Color'].links[0].from_socket
        if not src: continue
        h = t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*col, 1); t.links.new(src, h.inputs['Color']); t.links.new(h.outputs[0], x.inputs[6]); t.links.new(x.outputs[2], b.inputs['Base Color'])
for n, c, q in (('Barrel_01', (.34, .30, .27), .55), ('portable_welding_cart', (.3, .3, .3), .4), ('metal_tool_chest', (.45, .42, .42), .7), ('portable_generator', (.6, .55, .5), .6), ('classic_laptop', (.08, .08, .085), .2), ('metal_toolbox', (.4, .42, .4), .6), ('hand_truck', (.4, .4, .4), .5)): grey(n, c, q)
def camo(m):
    t = m.node_tree; b = next((n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), None); src = b and b.inputs['Base Color'].links and b.inputs['Base Color'].links[0].from_socket
    if not src: return
    n = t.nodes.new; k = t.links.new; co = n('ShaderNodeTexCoord'); nz = n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .011; nz.inputs['Detail'].default_value = 1.5; k(co.outputs['Object'], nz.inputs['Vector']); r = n('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
    r.color_ramp.elements[0].color = (.10, .08, .055, 1); r.color_ramp.elements[1].position = .45; r.color_ramp.elements[1].color = (.27, .225, .16, 1); e = r.color_ramp.elements.new(.57); e.color = (.13, .13, .09, 1); k(nz.outputs[0], r.inputs[0])
    x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; k(src, x.inputs[6]); k(r.outputs[0], x.inputs[7]); g = n('ShaderNodeVectorMath'); g.operation = 'SCALE'; g.inputs['Scale'].default_value = 1.05; k(x.outputs[2], g.inputs[0]); k(g.outputs[0], b.inputs['Base Color'])
K = A + '/sk/kirpi.glb'; load(K); [camo(m) for m in {s for me, _ in store[(K, None)][0] for s in me.materials}]
FACE = float(os.environ.get('FACE', 0))
for x, y, rz in ((-5.5, 32, .6), (5.7, 32.2, -.6), (-3.0, 47, .2), (-14.6, 32, 1.0), (-18.5, 41, 1.0)): prop('kirpi', (x, y, 0), FACE + rz, .0092, f=K)

def steam(at, w, h, seed, a=.5):      # a drifting puff on a card
    m = bpy.data.materials.new('steam'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = t.nodes.new; k = t.links.new; o = n('ShaderNodeOutputMaterial'); x = n('ShaderNodeMixShader'); e = n('ShaderNodeEmission'); e.inputs[0].default_value = (.30, .35, .42, 1); co = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed, 0, 0); mp.inputs['Scale'].default_value = (2.2, 1, 1.6); nz = n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .8; nz.inputs['Detail'].default_value = 5; nz.inputs['Distortion'].default_value = .6; k(co.outputs['Object'], mp.inputs[0]); k(mp.outputs[0], nz.inputs[0])
    g = n('ShaderNodeTexGradient'); g.gradient_type = 'QUADRATIC_SPHERE'; k(co.outputs['Object'], g.inputs[0]); r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs['From Min'].default_value = .30; r.inputs['From Max'].default_value = .85; k(nz.outputs[0], r.inputs[0]); p = n('ShaderNodeMath'); p.operation = 'MULTIPLY'; k(g.outputs[0], p.inputs[0]); k(r.outputs[0], p.inputs[1]); q = n('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = a * 3; q.use_clamp = True; k(p.outputs[0], q.inputs[0])
    k(q.outputs[0], x.inputs[0]); k(n('ShaderNodeBsdfTransparent').outputs[0], x.inputs[1]); k(e.outputs[0], x.inputs[2]); k(x.outputs[0], o.inputs[0]); c = mesh('steam', [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)], m); c.location = at; c.scale = (w, 1, h); c.visible_shadow = c.visible_diffuse = False
for at, w, h, sd in (((6.6, 13, 1.9), 1.1, 1.7, 1), ((-7.0, 13.4, 1.4), 1.2, 1.9, 4), ((-5.6, 16.5, 1.5), 1.3, 1.6, 8), ((8.3, 18, 1.8), 1.5, 1.9, 12), ((3.0, 34, 1.2), 2.4, 1.3, 15), ((-3.0, 35, 1.2), 2.4, 1.4, 20)): steam(at, w, h, sd)
# ---- floor: cables, drains, lines
for p in ([(-9, 7.5, .02), (-6, 6.2, .02), (-3.6, 6.6, .02), (-1.6, 5.6, .02), (-2.4, 4.2, .02), (-4.4, 4.6, .02)], [(-6.6, 12, .02), (-4.2, 11.0, .02), (-1.5, 11.6, .02), (.4, 10.2, .02), (-.6, 8.6, .02), (-2.4, 7.6, .02)], [(8.6, 9.0, .02), (6.0, 8.2, .02), (4.0, 9.4, .02), (3.0, 7.4, .02), (4.6, 5.6, .02), (4.4, 3.4, .02)], [(7, 14, .02), (4.2, 13.2, .02), (2.2, 14.8, .02), (3.4, 17, .02), (5.6, 21, .02)]): tube('cable', p, .02, BLACK, smooth=True)
for x, y0, y1 in ((-3.2, .4, 3.0), (2.3, 1.4, 7.4), (-7, 5, 9)):
    box('pit', (.5, y1 - y0, .004), (x, (y0 + y1) / 2, .004), BLACK); [box('bar', (.5, .022, .02), (x, y, .012), DARK) for y in np.arange(y0, y1, .075)]; [box('edge', (.035, y1 - y0, .03), (x + s * .26, (y0 + y1) / 2, .012), STEEL) for s in (-1, 1)]
LINE = surface('line', 'hangar_concrete_floor', 1.4, (.42, .33, .10), (.4, .9), sat=.3)
for x in (-6.2, 5.9): box('line', (.1, BACK - 1, .002), (x, BACK / 2, .002), LINE)

# ---- outside: snow, sheds, light
mesh('snow', [(-120, -40, -.03), (120, -40, -.03), (120, 200, -.03), (-120, 200, -.03)], [(0, 1, 2, 3)], SNOW)
for i in range(16):       # wheel ruts and drifts
    x, y = random.uniform(-5, 5), BACK + random.uniform(1, 22); o = mesh('drift', [(math.cos(a) * r, math.sin(a) * r * .6, h) for r, h in ((1, 0), (.6, .22), (.2, .3)) for a in np.linspace(0, 6.283, 14)[:-1]], [(r * 13 + i, r * 13 + (i + 1) % 13, (r + 1) * 13 + (i + 1) % 13, (r + 1) * 13 + i) for r in range(2) for i in range(13)], SNOW, True); o.location = (x if abs(x) > 2.4 else x * 3, y, -.05); o.scale = (random.uniform(.8, 2),) * 3
for s, p in (((14, 9, 6), (-11, 55, 3)), ((16, 10, 8), (12, 62, 4)), ((9, 8, 5), (2, 78, 2.5)), ((10, 14, 6), (-34, 30, 3)), ((8, 10, 9), (-40, 40, 4.5))): box('shed', s, p, SHEET); box('snow cap', (s[0] + .4, s[1] + .4, .4), (p[0], p[1], p[2] * 2 + .15), SNOW)
for x, y, h in ((-4, 50, 13), (6.5, 48, 11), (-27, 26, 12)): tube('mast', [(x, y, 0), (x, y, h)], .12, DARK); box('head', (1.4, .2, .5), (x, y, h), DARK)
for i in range(5): case(1.3, .9, .7, (random.uniform(-4.5, 4.5), BACK + 5 + i * 1.6, 0), random.random())
def area(at, look, size, watts, col):
    li = bpy.data.lights.new('sky', 'AREA'); li.shape = 'RECTANGLE'; li.size, li.size_y = size; li.energy = watts; li.color = col; o = link(None, 'sky', li); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = o.visible_glossy = False
SKY = (.62, .78, 1.0)
area((0, BACK + .5, 2.6), (0, 0, 1), (11, 4.8), 4200, SKY); area((L - .4, sum(SIDE[:2]) / 2, 2.5), (6, 14, 0), (5.6, 4.6), 2300, SKY); area((mid, 19, 7.8), (mid, 19, 0), (3, 30), 1500, (.66, .8, 1))
area((-6, -5, 5.5), (0, 6, 0), (6, 4), 460, (.78, .87, 1)); area((7, -5, 5), (2, 6, 0), (6, 4), 420, (.75, .87, 1))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.27, .37, .50, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
def haze(name, corners, col, a):      # a see-through sheet of glowing air: cheap fog with real depth order
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); x = t.nodes.new('ShaderNodeMixShader'); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); x.inputs[0].default_value = a
    t.links.new(t.nodes.new('ShaderNodeBsdfTransparent').outputs[0], x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); h = mesh(name, corners, [(0, 1, 2, 3)], m); h.visible_shadow = h.visible_diffuse = False
for y in (BACK + 1, 43, 49, 56, 64, 72, 82): haze('snow air', [(-90, y, -.5), (90, y, -.5), (90, y, 40), (-90, y, 40)], (.19, .255, .33), .115)
for d in (1, 5, 10, 18, 26): haze('snow air', [(L - d, -40, -.5), (L - d, BACK + .5, -.5), (L - d, BACK + .5, 40), (L - d, -40, 40)], (.19, .255, .33), .11)
for y in (6, 11, 16, 21, 26, 31): haze('hall air', [(L, y, 0), (R, y, 0), (R, y, 8), (L, y, 8)], (.135, .165, .195), .085)

def flurry(plane, n, seed, r):      # falling snow: slanted streaks in front of the outside
    rnd = random.Random(seed); v = []; f = []
    for i in range(n):
        a, b = rnd.uniform(-1, 1), rnd.uniform(0, 1); p = Vector(plane(a, b)); s = r * rnd.uniform(.5, 1.5); d = Vector((.35, 0, -1)).normalized() * s * rnd.uniform(2, 6); w_ = Vector((s, 0, .2 * s)); j = len(v); v += [p - w_, p + w_, p + w_ + d, p - w_ + d]; f.append((j, j + 1, j + 2, j + 3))
    o = mesh('flurry', v, f, FLAKE); o.visible_shadow = False
FLAKE = plain('flake', (.8, .88, 1), glow=.45)
for i, y in enumerate((38, 41, 45, 51)): flurry(lambda a, b: (a * 7 * y / 26, y, b * 6 * y / 26), 260, i, .011 * y / 26)
for i, d in enumerate((1, 3, 6)): flurry(lambda a, b: (L - d, 22 + a * 7 + d, b * 6), 240, 9 + i, .011)

# ---- camera and render
c = bpy.data.cameras.new('cam'); c.sensor_width = 36; c.lens = 18 / TX; c.clip_end = 400; co = link(None, 'cam', c); co.location = CAM; co.rotation_euler = (math.pi / 2 + PITCH, 0, 0); S.camera = co
r = S.render; r.engine = 'CYCLES'; r.resolution_x = W; r.resolution_y = round(W * TY / TX); r.threads_mode = 'FIXED'; r.threads = 4; cy = S.cycles; cy.samples = SPP; cy.use_denoising = True; cy.transparent_max_bounces = 24; cy.max_bounces = 7; cy.diffuse_bounces = 4; cy.glossy_bounces = 3; cy.sample_clamp_indirect = 6; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015
r.image_settings.file_format = 'HDR'; r.filepath = OUT
print('objects', len(bpy.data.objects)); bpy.ops.render.render(write_still=True)
