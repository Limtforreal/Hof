"""VENOMOUS HOLE: the owner's three pictures (base, advanced, max) on "AS Val" by adrian.koziol23041999, CC BY 4.0.
Run: <python with bpy, scipy, pillow, opencv> weapon.py <as_val.glb> <folder of canon_1..3.webp> <out folder> [base|adv|max]"""
import sys, os, json, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cv2
from shape import *
from PIL import Image
from scipy import ndimage as nd
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
W = 2048; K = 3.9                                    # atlas size; atlas px per picture px
# pieces of the picture in the atlas: columns, rows, atlas corner
PART = {'front': (58, 536, 252, 345, 6, 6), 'mid': (528, 1020, 262, 400, 6, 380), 'grip': (847, 950, 350, 496, 6, 930), 'mag': (618, 756, 366, 564, 420, 930), 'stock': (1010, 1282, 296, 452, 970, 930)}
PLAIN = {'rock': (1880, 6), 'glow': (1940, 560), 'brass': (420, 1716), 'dark': (690, 1716), 'steel': (960, 1716), 'strap': (1230, 1716), 'case': (1500, 1716)}; HOT = (1900, 60, 90); PS = 250
PLAIN['rock'] = (1770, 1716); PLAIN['glow'] = (6, 1716)
HOLE = (711, 321)
gx = lambda y: GRIP - (y + .05) * PX; gr = lambda z: BORE - (z - .0125) * PX


def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def modify(o, kind, **k):
    active(o); m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    bpy.ops.object.modifier_apply(modifier='m')
def mesh(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in V], [], [list(map(int, f)) for f in F]); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def join(objs, name): active(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o
def verts(o): q = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', q); return q.reshape(-1, 3)
def clean(o, angle=35, weld=2e-5, out=True):
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=weld)
    if out: bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT'); modify(o, 'TRIANGULATE'); active(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle)); return o
def thin(o, n, angle=35):
    clean(o, angle); r = n / len(o.data.polygons)
    if r >= 1: return o
    full = o.copy(); full.data = o.data.copy(); bpy.context.scene.collection.objects.link(full); modify(o, 'DECIMATE', ratio=r, use_collapse_triangulate=True)
    active(o); m = o.modifiers.new('n', 'DATA_TRANSFER'); m.object = full; m.use_loop_data = True; m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'POLYINTERP_NEAREST'; bpy.ops.object.modifier_apply(modifier='n'); bpy.data.objects.remove(full); return o


# ------------------------------------------------------------------ uv
def uvs(o): return (o.data.uv_layers.get('UVMap') or o.data.uv_layers.new(name='UVMap')).data
def put(uv, loops, x, r, c):
    x0, x1, y0, y1, u, v = PART[c]
    for l, a, b in zip(loops, np.clip(x, x0 + .5, x1 - .5), np.clip(r, y0 + .5, y1 - .5)): uv[l].uv = ((u + (a - x0) * K) / W, 1 - (v + (b - y0) * K) / W)
def where(x, r, piece): return piece or ('front' if x.mean() < 531.5 else 'mid' if x.mean() < 1016 else 'stock')
def unwrap(o, piece=None, fold=.5):
    """Side view of the picture; what looks up, down or along the gun folds its depth back into the drawing."""
    me = o.data; uv = uvs(o); P = verts(o); tree = KDTree(len(P)); [tree.insert((0, p[1], p[2]), i) for i, p in enumerate(P)]; tree.balance()
    w = np.array([max(abs(P[i][0]) for _, i, _ in tree.find_range((0, p[1], p[2]), .003)) for p in P]); X, R, d = gx(P[:, 1]), gr(P[:, 2]), (w - abs(P[:, 0])) * PX * fold
    for p in me.polygons:
        n = p.normal; i = np.array(p.vertices); x, r = X[i].copy(), R[i].copy(); k = int(np.argmax(np.abs(n)))
        if k == 2 and abs(n[0]) < .4: r += np.sign(n[2]) * (d[i] + 1.5)
        elif k == 1: x += np.sign(n[1]) * (d[i] + 1)
        put(uv, p.loop_indices, x, r, where(x, r, piece))
def patch(o, name, scale=1600, at=(0, 0)):
    """A plain patch, laid on along the face's own plane."""
    u, v = PLAIN[name]; uv = uvs(o); me = o.data; P = verts(o)
    for p in me.polygons:
        k = int(np.argmax(np.abs(p.normal))); a, b = [(1, 2), (0, 2), (1, 0)][k]; q = P[list(p.vertices)]; s, t = q[:, a] * scale + at[0], q[:, b] * scale + at[1]; s -= math.floor(s.min() / PS) * PS; t -= math.floor(t.min() / PS) * PS
        for l, c, e in zip(p.loop_indices, s, t): uv[l].uv = ((u + 6 + min(c, PS - 12)) / W, 1 - (v + 6 + min(e, PS - 12)) / W)


# ------------------------------------------------------------------ simple shapes, in picture px
def lathe(rings, n=28, c=310, name='tube'):
    """rings: column (or one per side), radius. Turned round the bore."""
    V, F = [], []
    for x, r in rings:
        for k in range(n): t = k * math.tau / n; V.append((r * math.cos(t) / PX, Y(x[k] if np.ndim(x) else x), Z(c) + r * math.sin(t) / PX))
    for i in range(len(rings) - 1): F += [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for k in range(n)]
    return mesh(name, V, F)
def turned(o, c=310, R=28.):
    """A tube laid flat on the picture: half as the eye sees it, half by its arc, so its top is not stretched."""
    uv = uvs(o); P = verts(o); me = o.data
    for p in me.polygons:
        q = P[list(p.vertices)]; x = gx(q[:, 1]); dz = (q[:, 2] - Z(c)) * PX; dx = abs(q[:, 0]) * PX; t = np.arctan2(dz, np.maximum(dx, 1e-6)); r = np.hypot(dx, dz)
        row = c - np.minimum(r, R) * (.55 * np.sin(t) + .45 * t / (math.pi / 2))
        if abs(p.normal[1]) > .8: row = c - r * np.sin(t); x = x + np.sign(p.normal[1]) * (R - np.minimum(r, R)) * .12
        put(uv, p.loop_indices, x, row, where(x, row, None))
def path(pts, n):
    P = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return PchipInterpolator(s, P)(np.linspace(0, s[-1], n))
def pipe(pts, rad, n=8, count=None, name='pipe', wide=None, kink=0):
    """Round bar along points (side m, column, row); rad in px, one or a list."""
    C = path(pts, count or len(pts))
    if kink: j = np.random.default_rng(int(abs(C[:, 1:]).sum() * 7)).uniform(-1, 1, C.shape) * np.array([.0016, .6, 1]) * np.array([kink, kink, kink]); j[[0, -1]] = 0; C = C + j      # lightning never runs smooth
    C = np.stack([C[:, 0], Y(C[:, 1]), Z(C[:, 2])], 1); rad = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, np.size(rad)), np.atleast_1d(rad)) / PX; V, F = [], []
    for i, (c, r) in enumerate(zip(C, rad)):
        d = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.array([1., 0, 0]) - d[0] * d; a /= np.linalg.norm(a); b = np.cross(d, a)
        V += [c + max(r, 1e-6) * ((wide or 1) * math.cos(k * math.tau / n) * a + math.sin(k * math.tau / n) * b) for k in range(n)]
        if i: F += [[(i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k] for k in range(n)]
    F += [list(range(n))[::-1], [len(V) - n + k for k in range(n)]]; return mesh(name, V, F)
def slab(poly, half, bevel=.0008, name='slab', x=0.):
    """A flat outline of the picture, as thick as the gun."""
    V = [(x + s * half, Y(a), Z(b)) for s in (-1, 1) for a, b in poly]; n = len(poly); o = mesh(name, V, [list(range(n)), list(range(n, 2 * n))[::-1]] + [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]); clean(o)
    if bevel: modify(o, 'BEVEL', width=bevel, segments=1, limit_method='ANGLE', angle_limit=math.radians(40))
    return o
box = lambda x0, x1, y0, y1, half, **k: slab([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], half, **k)


# ------------------------------------------------------------------ the gun
def silencer(stage, parts):
    cut = {'base': None, 'adv': (150, 412), 'max': (192, 398)}[stage]; n = 24; rng = np.random.default_rng(425)
    head = [(96, 8), (66, 8), (64.2, 10), (63, 23), (64.5, 26), (67, 28), (74.5, 28), (75.5, 27), (78, 27), (79, 28), (119.5, 28), (120.5, 27.2), (122.5, 27.2), (123.5, 28)]; tail = [(345, 28), (346, 27), (348.5, 27), (349.5, 28.5), (361, 28.5), (362, 27.8), (364, 28.5), (425.5, 28.5), (426.5, 27.2), (429, 27.2), (430, 28), (512, 28), (514, 26), (517, 26), (518.5, 29.5), (530, 29.5), (532, 28), (532, 14)]
    if not cut: out = [lathe(head + [(200, 28), (275, 28)] + tail, n)]
    else:
        jag = lambda x, a, s: x + s * nd.gaussian_filter1d(rng.normal(0, 1, n), .6, mode='wrap') * a
        def broken(x, s): j = jag(x, 13 if stage == 'max' else 8, 1); return [(j - s * 9, np.full(n, 28.)[0]), (j, 27.5), (j - s * 1, 23), (x - s * 26, 21)]
        a, b = broken(cut[0], 1), broken(cut[1], -1)[::-1]; out = [lathe([h for h in head if h[0] < cut[0] - 20] + a, n), lathe(b + [t for t in tail if t[0] > cut[1] + 20], n)]
    for o in out: clean(o, 32); turned(o)
    if cut:
        for x, s in ((cut[0], 1), (cut[1], -1)): o = lathe([(x - s * 24, 22), (x - s * 20, 12), (x - s * 20, .4)], 12); clean(o, 60); patch(o, 'glow', 1900); out.append(o)
    # its sights, off the model
    o = parts['silencer']; bm = bmesh.new(); bm.from_mesh(o.data); bad = [f for f in bm.faces if not (min(gr(v.co.z) for v in f.verts) < 281.4 and (max(gx(v.co.y) for v in f.verts) < 112 or min(gx(v.co.y) for v in f.verts) > 432 and max(gx(v.co.y) for v in f.verts) < 516.5)) or min(gr(v.co.z) for v in f.verts) > 279]; bmesh.ops.delete(bm, geom=bad, context='FACES'); bm.to_mesh(o.data); bm.free()
    thin(o, 620); unwrap(o, 'front'); leaf = [parts[k] for k in ('leaf', 'slide', 'pin')]; [thin(q, m) or unwrap(q, 'front') for q, m in zip(leaf, (260, 200, 30))]; return out + [o] + leaf


DX = (675, 685, 695, 705, 715, 725, 735, 745, 751); DISC = {'adv': (DX, (333.5, 333.5, 333.5, 332.5, 331, 328.5, 326, 323.5, 322)), 'max': (DX, (330.5, 330.8, 330.6, 330.3, 329, 327.5, 326, 324, 322.5))}   # the disc of light over the hole
def hole(body, stage):
    """The black hole is a real funnel: the sides are opened and a cone goes in."""
    N = 20; R = 27.; cx, cr = HOLE; bm = bmesh.new(); bm.from_mesh(body.data)
    near = lambda f, k=1.: abs(f.normal.x) > .5 and np.hypot(gx(f.calc_center_median().y) - cx, gr(f.calc_center_median().z) - cr) < k
    for i in range(N):
        t = i * math.tau / N; F = [f for f in bm.faces if min(gx(v.co.y) for v in f.verts) < cx + R and max(gx(v.co.y) for v in f.verts) > cx - R and min(gr(v.co.z) for v in f.verts) < cr + R and max(gr(v.co.z) for v in f.verts) > cr - R]
        bmesh.ops.bisect_plane(bm, geom=list({v for f in F for v in f.verts}) + list({e for f in F for e in f.edges}) + F, plane_co=(0, Y(cx + R * math.cos(t)), Z(cr + R * math.sin(t))), plane_no=(0, math.cos(t), math.sin(t)), dist=1e-7)
    tree = BVHTree.FromBMesh(bm); face = {}
    for s in (-1, 1):
        face[s] = []
        for i in range(N): t = (i + .5) * math.tau / N; r = R / math.cos(math.pi / N); p = Vector((s * .1, Y(cx + (r + .3) * math.cos(t)), Z(cr + (r + .3) * math.sin(t)))); h = tree.ray_cast(p, Vector((-s, 0, 0)), .1)[0]; face[s].append(s * h.x if h else .015)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if np.hypot(gx(f.calc_center_median().y) - cx, gr(f.calc_center_median().z) - cr) < R * .995], context='FACES'); bm.to_mesh(body.data); bm.free(); out = []
    if 'custom_normal' in body.data.attributes: body.data.attributes.remove(body.data.attributes['custom_normal'])
    active(body); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
    for s in (-1, 1):
        f = np.array(face[s]); V, Fc = [], []; m = np.median(f)
        for r, d in ((R / math.cos(math.pi / N), 0), (25.5, .0006), (23, .0028), (20.5, .0062), (18.5, .0098)):
            for i in range(N): t = (i + .5) * math.tau / N; V.append((s * ((f[i] if d == 0 else min(f[i], m) - d)), Y(cx + r * math.cos(t)), Z(cr + r * math.sin(t))))
        for k in range(4): Fc += [[k * N + i, k * N + (i + 1) % N, (k + 1) * N + (i + 1) % N, (k + 1) * N + i][::s] for i in range(N)]
        Fc.append([4 * N + i for i in range(N)][::s]); o = mesh('hole', V, Fc); clean(o, 60, out=False); k = sum(p.normal[0] * p.area for p in o.data.polygons)
        if k * s < 0: o.data.flip_normals()
        patch(o, 'dark'); uv = uvs(o); P = verts(o)
        for p in o.data.polygons:
            q = P[list(p.vertices)]; x, r = gx(q[:, 1]), gr(q[:, 2])
            if np.hypot(x - cx, r - cr).max() > 22: put(uv, p.loop_indices, x, r, 'mid')
        out.append(o)
        if stage != 'base':   # the near side of the disc of light crosses the hole
            u = np.linspace(-1, 1, 13); x = cx + u * 36; r = np.interp(x, *DISC[stage]); t = 2.3 * (1 - u ** 6) + .5; z = np.interp(np.clip(x, cx - 26, cx + 26), cx + R * np.cos((np.arange(N) + .5) * math.tau / N)[np.argsort(np.cos((np.arange(N) + .5) * math.tau / N))], f[np.argsort(np.cos((np.arange(N) + .5) * math.tau / N))]); z = max(f.max(), .0150) + .0008
            o = mesh('disc', [(s * z, Y(a), Z(b + e * c)) for a, b, c in zip(x, r, t) for e in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(12)]); modify(o, 'TRIANGULATE')
            if sum(p.normal[0] for p in o.data.polygons) * s < 0: o.data.flip_normals()
            uv = uvs(o); P = verts(o); [put(uv, p.loop_indices, gx(P[list(p.vertices), 1]), (lambda a, b: (lambda v: b + (v - b) * .8)(a))(gr(P[list(p.vertices), 2]), np.interp(gx(P[list(p.vertices), 1]), x, r)), 'mid') for p in o.data.polygons]; out.append(o)
    print('hole depth from', round(float(np.median(face[-1])), 4)); return out


def gun(src, stage):
    L = load(src); part = lambda *k: [o for n, (p, o) in L.items() if n.startswith(k)]; one = lambda *k: part(*k)[0]
    sil = silencer(stage, {'silencer': one('silencer'), 'leaf': one('rear_sight_leaf_low'), 'slide': one('elevating'), 'pin': one('rear_sight_leaf_pin')}); bpy.data.objects.remove(one('separator01'))
    main = join(part('gunbase', 'reciever', 'handguard', 'gripb'), 'main'); thin(main, 2600, 30); opened = hole(main, stage); unwrap(main)
    small = part('cover_latch', 'magazine_latch_low', 'recoill_spring_base01_low_M_externals', 'safety', 'selector', 'trigger01', 'gascamera_low', 'separator_catch')
    for o in small: thin(o, {'s': 190, 't': 200, 'g': 300}.get(o.name[1], 90)); unwrap(o)
    grip = thin(one('grip_low'), 490, 50); unwrap(grip, 'grip', .35)
    # only the handle of the bolt is seen; the rest would stand in the hole
    bolt = one('bolt_carrier'); bm = bmesh.new(); bm.from_mesh(bolt.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(abs(v.co.x) for v in f.verts) < .0155 and np.hypot(gx(f.calc_center_median().y) - HOLE[0], gr(f.calc_center_median().z) - HOLE[1]) < 34], context='FACES'); bm.to_mesh(bolt.data); bm.free(); thin(bolt, 260); q = verts(bolt); q[:, 1] -= .085; bolt.data.vertices.foreach_set('co', q.ravel()); bolt.data.update(); patch(bolt, 'steel', 1386)      # behind the hole, not across it
    mag = one('magazine_low'); bm = bmesh.new(); bm.from_mesh(mag.data)
    for v in bm.verts: v.co.z += 44 / PX * float(np.clip((396 - gr(v.co.z)) / 18, 0, 1))      # up into the gun
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, Y(706), Z(358)), plane_no=(0, -.26, 1), clear_outer=True); bm.to_mesh(mag.data); bm.free(); thin(mag, 860, 30); unwrap(mag, 'mag', .5)
    # the stock: its tubes, the strut and the butt are the model's, the hinge block is drawn
    st = part('stock_low'); w = max(float(abs(verts(o)[:, 0]).max()) for o in st); tubes = max(st, key=lambda o: len(o.data.polygons)); P = verts(tubes); keep = bmesh.new(); keep.from_mesh(tubes.data); bmesh.ops.delete(keep, geom=[v for v in keep.verts if gx(v.co.y) < 1010], context='VERTS'); keep.to_mesh(tubes.data); keep.free()
    P = verts(tubes); mid = float((P[:, 0].min() + P[:, 0].max()) / 2); print('stock middle', round(mid, 4), 'width', P[:, 0].min().round(4), P[:, 0].max().round(4)); stock = []
    for o in st:
        q = verts(o); q[:, 0] -= mid; o.data.vertices.foreach_set('co', q.ravel()); o.data.update(); thin(o, 540 if o is tubes else 290, 40); stock.append(o)
    lug = [box(941, 953, 299, 350, .0125), box(951, 986, 298, 351, .0165), box(953, 980, 295.3, 299, .0095), slab([(989, 297), (1016, 297), (1016, 314), (1003, 314), (1003, 334), (1016, 334), (1016, 351), (989, 351)], .0165), box(985, 990, 303, 347, .0140, bevel=0), box(950, 977.5, 350, 364, .0075)]
    bar = pipe([(0, 1245, 318), (0, 1247, 372), (0, 1247, 434)], 3.2 if stage != 'adv' else 6, 8, 5)
    for o in stock + lug + [bar]: clean(o, 40) if o not in stock else 0; unwrap(o)
    if stage == 'base':
        for pts, r, wide, c in (([(0, 1049, 347), (0, 1078, 361), (0, 1106, 376)], 11.3, None, 19), ([(0, 1129, 327), (0, 1124, 345), (0, 1118, 366)], 13.5, .55, 11)):
            o = pipe(pts, [r + (.9 if i % 2 else -.5) for i in range(c)], 8, c, 'strap', wide); clean(o, 60); unwrap(o, 'stock'); stock.append(o)
    return dict(body=sil + [main] + opened + small + [grip] + stock + lug + [bar], bolt=bolt, mag=mag)


# ------------------------------------------------------------------ broken stone, light, cartridges
def stone(poly, side, name='rock', rise=1., seed=0, free=None):
    """A chip of the barrel's skin. poly: its outline in the picture. On the barrel it follows the round; free: metres from the middle it floats at."""
    rng = np.random.default_rng(seed); p = np.array(poly, float); n = len(p); c = p.mean(0); R = 28.6; V, F = [], []
    def out(x, r, k): return side * (math.sqrt(max((R * k) ** 2 - (r - 310) ** 2, 9)) / PX) if free is None else 0
    thick = .0042 * rise; inner = c + (p - c) * .46 + rng.normal(0, 1.2, p.shape)
    if free is None:
        for q, k in ((c + (p - c) * .88, .80), (p, .97), (inner, 1.07 + .05 * rise)): V += [(out(x, r, k), Y(x), Z(310 + np.clip(r - 310, -R * k, R * k))) for x, r in q]
    else:
        for q, h in ((c + (p - c) * .55, -.8), (p, 0.), (inner, .9)): V += [(free + side * (h * thick + rng.normal(0, .0005)), Y(x), Z(r)) for x, r in q]
    for k in range(2): F += [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)]
    F += [[2 * n + i for i in range(n)], [i for i in range(n)][::-1]]; o = mesh(name, V, F); clean(o, 12)
    if free is None: unwrap(o, 'front', .25)
    else: patch(o, 'rock', 2600, (seed * 37 % 200, seed * 61 % 200))
    return o

CHIPS = [  # the floating ones of the third picture, in its own pixels
 [(270,312),(290,306),(312,318),(306,327),(288,333),(270,320)], [(243,349),(258,334),(272,340),(281,348),(279,362),(255,358)], [(316,310),(322,305),(355,300),(370,302),(366,310),(325,319)], [(291,290),(300,283),(318,287),(318,295),(303,297)],
 [(375,287),(385,286),(402,295),(401,303),(388,299)], [(344,330),(362,313),(382,308),(389,314),(385,328),(366,336)], [(384,342),(403,334),(420,344),(405,353),(390,350)], [(316,352),(340,341),(358,350),(374,361),(368,368),(335,362)], [(412,308),(440,306),(460,309),(445,320),(428,322)],
 [(417,363),(438,350),(440,356),(460,363),(425,368)], [(283,369),(300,366),(317,379),(305,381)], [(376,379),(385,372),(400,369),(395,378),(380,382)], [(354,385),(365,384),(370,391),(360,393)], [(278,264),(285,262),(290,268),(283,272)], [(347,271),(354,276),(350,279),(344,274)]]
third = lambda x, y: (64 + (x - 124) * 1.0687, 310 + (y - 337) * 1.08)

def rocks(stage, glow):
    """advanced: the dark islands between the light of the second picture become stone. max: the chips drift away from a core of lightning."""
    out, lit = [], []
    if stage == 'adv':
        x0, x1 = 150, 412; m = glow[int((281 - 240) * 4):int((339 - 240) * 4), (x0 - 40) * 4:(x1 - 40) * 4]; dark = nd.binary_opening(nd.gaussian_filter(m, 2) < .36, iterations=3); lab, n = nd.label(dark); seed = 0
        for i in range(1, n + 1):
            a = (lab == i).astype(np.uint8)
            if a.sum() < 900: continue
            c = max(cv2.findContours(nd.binary_dilation(a, iterations=4).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); q = cv2.approxPolyDP(cv2.convexHull(c), 7, True)[:, 0] / 4. + [x0, 281]; q = q.mean(0) + (q - q.mean(0)) * (1 + 3.2 / max(np.ptp(q[:, 1]), 8))
            if len(q) < 3: continue
            for s in (-1, 1): seed += 1; out.append(stone(q, s, seed=seed, rise=1.3 + .5 * math.sin(seed * 2.1)))
        print('stones', len(out))
        core = lathe([(140, 20), (160, 24), (230, 25.2), (300, 24.8), (360, 25.2), (404, 24), (424, 20)], 24); clean(core, 60); turned(core); lit.append(core)
    if stage == 'max':
        for i, q in enumerate(CHIPS):
            q = np.array([third(*p) for p in q]); q[:, 1] += max(0, 270 - q[:, 1].min()); c = q.mean(0); d = abs(c[1] - 310); e = math.sqrt(max(33 ** 2 - d ** 2, 60)) / PX; e = max(e, 21 / PX) if q[:, 1].min() < 290 else e      # a gap over the barrel: the eye looks along it at the front sight
            for s in (-1, 1): w = q + [(0, 0), (11 * math.sin(i * 1.7), 5 * math.cos(i * 2.3))][s > 0]; out.append(stone(w, s, 'chip', seed=i * 2 + (s > 0), rise=1.9, free=s * e))
        bolt = lambda pts, r, k=4, c=26: pipe(pts, r, k, c, 'bolt', kink=3.1); P = lambda *q: [(x / PX, *third(a, b)) for x, a, b in q]
        lit += [bolt(P((0, 232, 338), (-6, 258, 329), (5, 283, 342), (-3, 310, 338), (7, 345, 328), (-4, 372, 343), (5, 402, 330), (0, 440, 336)), [1.7, 1.2, 2.2, 1.1, 2.1, 1.5]), bolt(P((-9, 236, 328), (-15, 262, 332), (-8, 300, 345), (-16, 330, 334), (-17, 352, 340), (-9, 385, 347), (-17, 415, 322), (-14, 438, 318)), [1.1, 1.5, .9, 1.4, 1.]),
                bolt(P((10, 236, 345), (16, 270, 336), (8, 300, 322), (17, 335, 338), (12, 372, 322), (17, 405, 342), (12, 440, 348)), [1.1, 1.4, .9, 1.4, 1.]), bolt(P((-6, 240, 355), (-12, 285, 352), (-14, 325, 346), (-12, 365, 357), (-10, 410, 358), (-4, 436, 352)), [.8, 1.1, .8])]
        lit += [bolt(P(*q), [r, r * .6, .25], 3, 7) for q, r in ((((5, 283, 342), (10, 272, 322), (14, 262, 306)), 1.1), (((-3, 310, 338), (-12, 322, 318), (-16, 330, 300)), 1.2), (((7, 345, 328), (12, 356, 306), (10, 362, 290)), 1.1), (((-4, 372, 343), (-12, 366, 362), (-15, 352, 380)), 1.2), (((5, 283, 342), (12, 296, 362), (16, 300, 382)), 1.1), (((5, 402, 330), (-10, 392, 312), (-16, 398, 296)), 1.))]
    return out, lit


def wires():
    """Lightning wound round the stock of the third picture."""
    P = lambda q: [(0, *p) for p in q]; to1 = [((1024, 326), (1015, 300)), ((1250, 326), (1255, 301)), ((1024, 374), (1015, 350)), ((1250, 469), (1252, 447))]; a = np.array([(*p, 1) for p, _ in to1], float); M = np.linalg.lstsq(a, np.array([q for _, q in to1], float), rcond=None)[0]; fix = lambda q: [(0., *(np.array((*p, 1.)) @ M)) for p in q]; out = []
    for j, (q, r) in enumerate((([(1024,355),(1040,346),(1060,322),(1075,318),(1090,326),(1105,346),(1120,360),(1140,361),(1160,351),(1180,331),(1190,324),(1205,328),(1225,340),(1233,360),(1245,375),(1256,385)], 1.5), ([(1024,358),(1043,350),(1063,328),(1078,322),(1094,333),(1108,352),(1121,366),(1126,372)], .9), ([(1126,372),(1135,350),(1152,358),(1172,345),(1186,328),(1205,340),(1228,343),(1242,332)], .8),
        ([(1030,374),(1048,376),(1062,388),(1080,384),(1100,378),(1112,391),(1122,372),(1138,378),(1149,408),(1158,440),(1180,452),(1205,440),(1222,415),(1240,411),(1255,400),(1264,390)], 1.6), ([(1126,374),(1142,386),(1152,418),(1172,424)], 1.), ([(1195,430),(1212,437),(1232,450),(1246,455)], 1.1), ([(1122,326),(1119,350),(1124,372),(1112,392),(1106,404)], 1.1))):
        q = fix(q); n = len(q); out.append(pipe([(.0125 * math.cos(i * 1.55 + j * 1.9), x, y) for i, (_, x, y) in enumerate(q)], [r * .6, r, r * .6, r * .9, r * .5], 4, n * 4, 'wire', kink=1.5))
    return out


def cartridges(k=7):
    """Two staggered rows under the lips, as the glass shows them."""
    f0 = PchipInterpolator([360, 411, 451, 490, 530], [662, 656, 648, 638, 623]); out = []
    for i in range(k * 2):
        s = -1 if i % 2 else 1; r = 377 + i * 6.9; x = float(f0(r - 4)); rot = math.radians(10.5 + i * .35); L = 76.; n = 6; rings = [(0, .3), (11, 2.8), (27, 4.1), (29, 4.9), (71, 5.3), (76, 5.3), (76, .4)]; V, F = [], []
        for d, q in rings:
            for j in range(n): t = j * math.tau / n; u, v = x + 7 + d, r + q * math.sin(t); V.append((s * .0042 + q * math.cos(t) / PX, Y(x + 7 + d * math.cos(rot) - q * math.sin(t) * math.sin(rot)), Z(r + d * math.sin(rot) + q * math.sin(t) * math.cos(rot))))
        for a in range(len(rings) - 1): F += [[a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j] for j in range(n)]
        o = mesh('round', V, F); clean(o, 40); patch(o, 'case'); out.append(o)
        uv = uvs(o); u, v = PLAIN['brass']
        for p in o.data.polygons:
            if gx(p.center.y) < x + 33:
                for l in p.loop_indices: uv[l].uv = ((u + 20 + l * 7 % 180) / W, 1 - (v + 20 + l * 13 % 180) / W)
    return out


# ------------------------------------------------------------------ the sheet
def atlas(img, fill):
    """img: laid out like the picture, 4 px to the pixel from (40, 240)."""
    out = np.zeros((W, W) + img.shape[2:], np.float32) + np.array(fill, np.float32)
    for x0, x1, y0, y1, u, v in PART.values():
        w, h = round((x1 - x0) * K), round((y1 - y0) * K); t, l = 5, 5; mx, my = np.meshgrid((x0 + (np.arange(-l, w + 5) + .5) / K - 40) * 4 - .5, (y0 + (np.arange(-t, h + 5) + .5) / K - 240) * 4 - .5); s = cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); s = s[:W - v + t, :W - u + l]; out[v - t:v - t + s.shape[0], u - l:u - l + s.shape[1]] = s
    return out


def plain(stage, base, glow, rough, metal, h, alpha):
    rng = np.random.default_rng(7); N = lambda s, t=None: (lambda a: a / a.std())(nd.gaussian_filter(rng.normal(0, 1, (PS, PS)), (s, t or s), mode='wrap')); cloud = N(22) + .6 * N(9) + .35 * N(3); vein = np.exp(-abs(N(16) + .4 * N(6)) * 5)
    for k, (c, ro, me) in {'rock': ((.052, .060, .070), .66, .0), 'glow': ((.01, .02, .01), .6, 0), 'brass': ((.20, .09, .035), .5, 1), 'case': ((.36, .215, .065), .42, 1), 'dark': ((0, 0, 0), .9, 1), 'steel': ((.070, .086, .100), .36, .95), 'strap': ((.026, .028, .028), .9, 0)}.items():
        x, y = PLAIN[k]; p = np.s_[y:y + PS, x:x + PS]; base[p] = np.array(c) * (1 + (.22 * cloud + .10 * N(1.1) if k == 'rock' else .05 * N(1.2) + .05 * N(1, 14)))[..., None]; rough[p] = ro; metal[p] = me; glow[p] = 0; alpha[p] = 1; h[p] = .8 * cloud + .35 * N(1.2) - 1.6 * vein if k == 'rock' else .06 * N(1.2)
        if k == 'glow': e = np.clip(.72 + .22 * cloud + .55 * vein, .15, 1.15); glow[p] = np.clip(np.stack([e ** 3.4 * .78, e ** 1.1, e ** 2.6 * .78], -1), 0, 1)
        if k in ('brass', 'case'): glow[p] = np.array(c) * .2
        if k == 'rock': base[p] *= (1 - .6 * vein)[..., None]; glow[p] = np.clip(vein - .80, 0, 1)[..., None] * np.array([.6, 4, 1.2]) * (stage != 'base')

    x, y, n = HOT; p = np.s_[y:y + n, x:x + n]; base[p] = .01; glow[p] = (.50, 1, .62); alpha[p] = 1; rough[p] = .6; metal[p] = 0


def sheet(stage, folder, inside):
    import paint; c, g, h, ro, me, al, M, pic = paint.layers(f'{folder}/canon_{("base", "adv", "max").index(stage) + 1}.webp', stage, inside); g[:160, :288] = 0; q = lambda a, v: atlas(a.astype(np.float32), v); B, G, H, R, E, A = q(c, (.03,) * 3), q(g, (0,) * 3), q(h, 0), q(ro, .6), q(me, .5), q(al, 1); plain(stage, B, G, R, E, H, A)
    dy, dx = np.gradient(cv2.GaussianBlur(H, (0, 0), .7) * 1.25); N = np.dstack([-dx, dy, np.ones_like(H) * .62]); N /= np.linalg.norm(N, axis=2, keepdims=True); occ = np.clip(.95 + .6 * (cv2.GaussianBlur(H, (0, 0), 1) - cv2.GaussianBlur(H, (0, 0), 14)), .35, 1)
    srgb = lambda a: np.clip(a, 0, 1) ** (1 / 2.2); return dict(base=np.dstack([srgb(B), A]), glow=np.clip(G, 0, 1), orm=np.dstack([occ, R, E]), normal=N * .5 + .5), M


def cover(objs):
    m = np.zeros((1360, 5040), np.uint8)
    for o in objs:
        P = verts(o); q = np.stack([(gx(P[:, 1]) - 40) * 4, (gr(P[:, 2]) - 240) * 4], 1)
        for p in o.data.polygons: cv2.fillPoly(m, [np.round(q[list(p.vertices)]).astype(np.int32)], 1)
    return m > 0


def shade(objs):
    """Contact shade in the vertex colours."""
    V, F = [], []
    for o in objs: b = len(V); V += [v.co.copy() for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(V, F); rng = np.random.default_rng(1); D = rng.normal(size=(32, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    for o in objs:
        if o.name.startswith('chip'): modify(o, 'EDGE_SPLIT', split_angle=math.radians(12))
        me = o.data; col = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); flat = o.name.startswith(('wire', 'bolt', 'core'))
        for v in me.vertices:
            n = np.array(v.normal); k = D @ n; d = D[k > .05]; k = k[k > .05]; p = Vector(np.array(v.co) + n * .0007); hit = 0 if flat else sum(w for q, w in zip(d, k) if tree.ray_cast(p, Vector(q), .03)[0]); g = .32 + .68 * max(0., 1 - hit / max(k.sum(), 1e-6)) ** .8; g *= np.clip(.52 + .62 * n[2] + .1 * n[1], .14, 1) if o.name.startswith('chip') else 1;      # a chip is a cut stone: one side light, one dark
            col.data[v.index].color = (g, g, g, 1)


def material(t, name, glass=False):
    m = bpy.data.materials.new('venom ' + name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(t[k], check_existing=True); n.image.colorspace_settings.name = cs; return n
    a = im('base', 'sRGB'); L(a.outputs[0], b.inputs['Base Color']); L(im('glow', 'sRGB').outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    if glass: L(a.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    if 'orm' in t: s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color').outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color').outputs[0], n.inputs['Color']); L(n.outputs[0], b.inputs['Normal'])
    else: b.inputs['Roughness'].default_value = .5; b.inputs['Metallic'].default_value = .4
    return m


def build(src, folder, out, stage):
    os.makedirs(out, exist_ok=True); g = gun(src, 'base'); inside = cover(g['body'] + [g['mag'], g['bolt']])
    t, M = sheet(stage, folder, inside); f = {}
    for k, a in t.items():
        for s, size in (('', {'base': 2048}.get(k, 1024)), ('_lo', 256 if k == 'glow' else 512)): f[k + s] = f'{out}/{stage}_{k}{s}.png'; Image.fromarray((a.clip(0, 1) * 255 + .5).astype('uint8')).resize((size, size), Image.LANCZOS).save(f[k + s])
    g = gun(src, stage); chips, lit = rocks(stage, M)
    if stage == 'max': lit += wires()
    for o in lit:
        if o.name.startswith(('bolt', 'wire')):
            clean(o, 180)
            for d in uvs(o): d.uv = ((HOT[0] + 45) / W, 1 - (HOT[1] + 45) / W)
    rounds = cartridges(); every = g['body'] + [g['bolt'], g['mag']] + chips + lit + rounds; shade(every); print(sorted([(sum(len(p.vertices) - 2 for p in o.data.polygons), len(o.data.vertices), o.name) for o in every])[::-1][:22]); m = material(f, stage); glass = material(f, stage + ' glass', True)
    for o in every: o.data.materials.clear(); o.data.materials.append(glass if o is g['mag'] else m)
    res = {'venom_body': join(g['body'] + chips + lit, 'venom_body'), 'venom_bolt': join([g['bolt']], 'venom_bolt'), 'venom_magazine': join(rounds, 'venom_magazine'), 'venom_glass': join([g['mag']], 'venom_magazine_glass')}
    print(stage, {k: len(o.data.polygons) for k, o in res.items()}); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{stage}.blend'); return res



def export(objs, path, quality=77):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=quality, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_yup=True, export_extras=False)
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); j['asset']['extras'] = {'author': 'adrian.koziol23041999 (https://sketchfab.com/adrian.koziol23041999)', 'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'source': 'https://sketchfab.com/3d-models/as-val-19866d2cb0bb45099185c93fee408f0a', 'title': 'AS Val'}
    # the contact shade needs 8 bits, Blender writes 16
    raw = b[28 + n:]; parts = [raw[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
    for a in {p['attributes']['COLOR_0'] for m in j['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}:
        a = j['accessors'][a]; assert a['componentType'] == 5123 and a['type'] == 'VEC4'; parts[a['bufferView']] = (np.frombuffer(parts[a['bufferView']], '<u2') >> 8).astype('u1').tobytes(); a['componentType'] = 5121
    at = 0
    for v, d in zip(j['bufferViews'], parts): v['byteOffset'] = at; v['byteLength'] = len(d); at += len(d) + -len(d) % 4
    j['buffers'] = [{'byteLength': at}]; raw = b''.join(d + bytes(-len(d) % 4) for d in parts); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(t) + len(raw), len(t), b'JSON') + t + struct.pack('<I4s', len(raw), b'BIN\0') + raw)
    print(path, os.path.getsize(path), sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives']), 'triangles')


def main(src, folder, out, *stages):
    """out: the repo's assets/models/weapons. Pictures and blends stay next to the canon sheets, in <folder>/out."""
    for stage in stages or ('base', 'adv', 'max'):
        res = list(build(src, folder, folder + '/out', stage).values()); name = os.path.join(out, 'venomous_hole' + ('' if stage == 'base' else '_' + stage))
        export(res, name + '_v430.glb')
        # far copy: one piece, the glass closed, no rounds behind it
        far = material({k: f'{folder}/out/{stage}_{k}_lo.png' for k in ('base', 'glow')}, stage + ' far'); bpy.data.objects.remove(res.pop(2)); lod = join(res, 'venom_lod'); lod.data.materials.clear(); lod.data.materials.append(far)
        for p in lod.data.polygons: p.material_index = 0
        modify(lod, 'DECIMATE', ratio=min(1, 4200 / len(lod.data.polygons))); export([lod], name + '_lod.glb')


if __name__ == '__main__': main(*sys.argv[1:])
