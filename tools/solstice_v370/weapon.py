"""STG SOLSTICE (v370): the owner's two pictures (base.jpg, advanced.jpg) on "STG - 44 | Sturmgewehr" by ELIZION, CC BY 4.0.
The model is bent onto the outline drawn in the pictures (they show the same gun), so a flat picture paints both sides exactly where it was
drawn. The light string of the base and the ice and the star of the advanced form are real shapes at the places drawn.
Run: <python with bpy, scipy, pillow, opencv> tools/solstice_v370/weapon.py <stg44.glb> <folder of base4.png and advanced4.png> [work folder] [base|advanced]
base4.png, advanced4.png: the crop (32,220)-(1312,668) of each picture with its light string and ribbons painted out by
hand (base_clean.webp, advanced_clean.webp), four times larger (ESRGAN)."""
import json, math, os, struct, sys
import bpy, bmesh, cv2
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator, PchipInterpolator
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
from art import *
import importlib.util as iu
_s = iu.spec_from_file_location('hellrider', os.path.join(ROOT, 'tools/hellrider_v369/weapon.py')); kit = iu.module_from_spec(_s); _s.loader.exec_module(kit); active, modify, mesh, tube, join, shade = kit.active, kit.modify, kit.mesh, kit.tube, kit.join, kit.shade
SRC, ART = sys.argv[1:3]; TMP = sys.argv[3] if len(sys.argv) > 3 else '/tmp/solstice'; os.makedirs(TMP, exist_ok=True); ONLY = [a for a in sys.argv[4:] if a[0] != '-'] or ['base', 'advanced']
ALIGN = [[[.0101864, .0000661, -.0024081], [.0002955, .0103501, .0015342], [.0023908, -.001561, .0100704]], [.0093915, .1075006, -.125024]]   # the source stands a little crooked
W = 2048; K = 1.33                                      # atlas size; atlas px per picture px
# pieces of the picture in the atlas: columns, rows, atlas corner
PART = {'front': (56, 1030, 44, 312, 4, 4), 'grip': (1600, 1846, 372, 612, 4, 1370), 'mid': (1000, 1762, 60, 612, 4, 368), 'stock': (1732, 2512, 118, 556, 1024, 368), 'mag': (1008, 1318, 384, 900, 1308, 1106)}
PLAIN = {'gold': (4, 1110), 'steel': (264, 1110), 'bulb': (524, 1110), 'ice': (784, 1110)}; PS = 250   # plain patches
gx = lambda y: 1280 - (y - .1155) * PX; gr = lambda z: BORE - (z - .0125) * PX


# ------------------------------------------------------------------ paint
def outline(objs):
    """The gun as the bent model covers the picture; four times its size."""
    m = np.zeros((1792, 5120), np.uint8)
    for o in objs:
        P = verts(o); q = np.stack([gx(P[:, 1]), gr(P[:, 2])], 1) * 2
        for p in o.data.polygons: cv2.fillPoly(m, [np.round(q[list(p.vertices)]).astype(np.int32)], 1)
    return m > 0


def paint(name, objs):
    a = cv2.cvtColor(cv2.imread(f'{ART}/{name}4.png'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; m = nd.binary_erosion(outline(objs), iterations=9); a[2 * 104:2 * 142, 2 * 1262:2 * 1340] = a[2 * 142, 2 * 1262:2 * 1340]   # nothing is drawn behind the rear sight
    if name == 'advanced': a = leaf(a); m |= nd.binary_erosion(ice_mask(a), iterations=5)
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(i)], m


def leaf(a):
    """Under the ribbon on the grip: the leaf is the same turned half way round its screw, the wood is the wood of the first picture."""
    c = np.array((3457, 1029)); b = np.zeros(a.shape[:2], np.uint8); cv2.polylines(b, [np.array(RIB[9]) * 2], False, 255, 88, cv2.LINE_AA); e = np.zeros_like(b); cv2.ellipse(e, (int(c[0]), int(c[1])), (172, 98), 56, 0, 360, 255, -1); box = np.zeros_like(b); box[740:1240, 3200:3680] = 255
    soft = lambda x, k: cv2.GaussianBlur(x, (0, 0), k).astype(np.float32)[..., None] / 255; T = np.array([[-1, 0, 2 * c[0]], [0, -1, 2 * c[1]]], np.float32); half = cv2.warpAffine(a, T, (a.shape[1], a.shape[0])); wood = cv2.cvtColor(cv2.imread(f'{ART}/base4.png'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    cv2.circle(b, (int(c[0]), int(c[1])), 30, 0, -1); e = soft(e, 5); new = half * e + wood * (1 - e); t = soft(b & box, 4); return a * (1 - t) + new * t


def ice_mask(a):
    """The ice stands out of the plain gun's outline: along the hand guard, on the receiver."""
    s = cv2.GaussianBlur(a, (0, 0), 3); q = (s[..., 2] > .33) & (s[..., 2] > s[..., 0] * 1.05); b = np.zeros(q.shape, bool)
    for x0, y0, x1, y1 in ((610, 128, 1022, 200), (622, 258, 945, 294), (1412, 114, 1652, 160), (1738, 124, 1852, 160)): b[y0 * 2:y1 * 2, x0 * 2:x1 * 2] = True
    return nd.binary_opening(q & b, iterations=3)


def atlas(img, fill):
    out = np.zeros((W, W) + img.shape[2:], np.float32) + np.array(fill, np.float32)
    for x0, x1, y0, y1, u, v in PART.values():
        w, h = round((x1 - x0) * K), round((y1 - y0) * K); mx, my = np.meshgrid((x0 + (np.arange(-4, w + 4) + .5) / K) * 2, (y0 + (np.arange(-4, h + 4) + .5) / K) * 2); s = cv2.remap(cv2.GaussianBlur(img, (0, 0), .6), mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        t, l = max(v - 4, 0), max(u - 4, 0); s = s[t - v + 4:, l - u + 4:][:W - t, :W - l]; out[t:t + s.shape[0], l:l + s.shape[1]] = s
    return out


def maps(name, objs):
    a, m = paint(name, objs); A = atlas(a, (.02, .02, .02)); r, g, b = A[..., 0], A[..., 1], A[..., 2]; hsv = cv2.cvtColor(np.clip(A, 0, 1), cv2.COLOR_RGB2HSV); h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]; f = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1); blur = lambda x, k: cv2.GaussianBlur(x, (0, 0), k)
    gold = blur(f(h, 26, 34) * f(62, 0, 1) * f(-h, -62, -54) * f(s, .28, .42) * f(v, .30, .48), 1.2); red = f(s, .45, .6) * np.maximum(f(-h, -20, -13), f(h, 335, 345)); green = f(h, 68, 84) * f(-h, -178, -168) * f(s, .22, .4)
    wood = np.zeros((W, W), np.float32); X0, _, Y0, _, U, V = PART['stock']; wood[V:V + 590, int(U + (1902 - X0) * K):] = 1; X0, _, Y0, _, U, V = PART['mid']; cv2.fillPoly(wood, [np.array([[U + (x - X0) * K, V + (y - Y0) * K] for x, y in ((1615, 447), (1678, 390), (1706, 390), (1836, 588), (1826, 612), (1715, 612))]).astype(np.int32)], 1); X0, _, Y0, _, U, V = PART['grip']; cv2.fillPoly(wood, [np.array([[U + (x - X0) * K, V + (y - Y0) * K] for x, y in ((1615, 447), (1678, 390), (1706, 390), (1846, 588), (1836, 612), (1715, 612))]).astype(np.int32)], 1)
    ice = (f(v, .34, .55) * f(h, 150, 185) * f(-h, -245, -225) * f(s, .06, .16)) if name == 'advanced' else 0 * v; snow = f(v, .62, .8) * f(-s, -.16, -.09); lum = v
    glassy = np.zeros((W, W), np.float32)
    if name == 'advanced': x0, x1, y0, y1, u, w = PART['mag']; glassy[w:, u:] = 1
    if name == 'base': x0, x1, y0, y1, u, w = PART['mag']; green[w:, u:] = 1
    paintd = np.clip(red + green, 0, 1) * (1 - gold); dark = green * (1 - gold) * (name == 'base')   # deep green: a shine on it would read as grey
    metal = np.clip(.85 * gold + .45 * paintd * (1 - glassy) + .55 * (1 - wood) * (1 - gold) * (1 - paintd), 0, 1) * (1 - ice) * (1 - snow); metal *= 1 - glassy * (1 - gold) * .9; metal *= 1 - .8 * dark
    rough = .42 * np.ones_like(v); rough += (.30 - rough) * gold; rough += (.36 - rough) * paintd; rough += (.66 - rough) * wood * (1 - gold); rough += (.62 - rough) * dark; rough += (.13 - rough) * np.maximum(ice, glassy * .85 - .10 * glassy); rough += (.85 - rough) * snow; rough += .10 * (.35 - np.clip(lum, 0, .7))
    # The picture is lit already: keep its colours, a little deeper where the game's light washes them out.
    base = np.clip(A, 0, 1) ** (1 + .14 * np.clip(green + glassy, 0, 1) + .38 * wood)[..., None] * 1.05; base *= 1 - dark[..., None] * np.array([.35, 0, .2], np.float32)
    q = blur(lum, .8) * 3.0 + blur(gold, 1.6) * (2.6 + 1.6 * wood) + blur(ice, 2.5) * 2 + (blur(lum, 2.5) - blur(lum, 14)) * 5; dy, dx = np.gradient(q); N = np.dstack([-dx, dy, np.ones_like(q)])
    glow = np.zeros_like(base); occ = np.clip(.62 + .9 * (blur(lum, 3) - blur(lum, 24)) + .30, 0, 1)
    if name == 'advanced':
        yy, xx = np.mgrid[:W, :W]; at = lambda x, y: np.hypot(xx - (4 + (x - 1000) * K), yy - (368 + (y - 60) * K)); star = f(-at(1569, 235), -72 * K, -40 * K); gem = f(-at(1569, 235), -20 * K, -9 * K); glow = base * (star * f(lum, .62, .9) * .30 + gem * .45 + ice * .10 + glassy * .07)[..., None]
    rng = np.random.default_rng(370); n = blur(rng.normal(0, 1, (W, W)).astype(np.float32), 1.2) * 3.4; long = cv2.GaussianBlur(rng.normal(0, 1, (W, W)).astype(np.float32), (0, 0), sigmaX=22, sigmaY=.8) * 6
    for k, (c, ro, me, gl) in {'gold': ((.62, .44, .19), .30, .9, 0), 'steel': ((.20, .17, .12), .36, .8, 0), 'bulb': ((1, .72, .34), .3, 0, (1, .66, .24)), 'ice': ((.62, .80, .88), .12, 0, (.05, .08, .10))}.items():
        x, y = PLAIN[k]; p = np.s_[y:y + PS, x:x + PS]; base[p] = np.array(c) * (1 + (.05 * n + .05 * long)[p])[..., None]; rough[p] = ro + .03 * n[p]; metal[p] = me; N[p] = [0, 0, 1]; occ[p] = 1; glow[p] = gl
    N /= np.linalg.norm(N, axis=2, keepdims=True); return np.clip(base, 0, 1), np.clip(glow, 0, 1), np.dstack([occ, np.clip(rough, .08, 1), np.clip(metal, 0, 1)]), N * .5 + .5


# ------------------------------------------------------------------ shape
def warp(text):
    p = np.array(pairs(text)); f = RBFInterpolator(p[:, 0], p[:, 1] - p[:, 0], kernel='thin_plate_spline', smoothing=30)
    def go(P):
        q = np.stack([1280 - (P[:, 1] - .1155) * PX, 500 - (P[:, 2] + .07) * PX], 1); key = np.unique(q.round(1), axis=0, return_inverse=True); q = q + f(key[0])[key[1].ravel()]; return np.stack([P[:, 0], Y(q[:, 0]), Z(q[:, 1])], 1)
    return go


def verts(o): q = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', q); return q.reshape(-1, 3)


LOOSE = ((1008, 1178, 807, 896), (1111, 1124, 860, 867), (2326, 2495, 456, 543), (2320, 2437, 201, 209))   # wire and strips of the model that the pictures do not have
def plain(o):
    """Take away the loose parts the pictures do not show, and lower the block behind the rear sight to the drawn top."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); todo = set(bm.verts); out = []
    while todo:
        part, st = [], [todo.pop()]
        while st:
            v = st.pop(); part.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in todo: todo.remove(w); st.append(w)
        x, r = [gx(v.co.y) for v in part], [gr(v.co.z) for v in part]; box = (min(x), max(x), min(r), max(r))
        if any(max(abs(a - b) for a, b in zip(box, l)) < 3 for l in LOOSE): out += part
    bmesh.ops.delete(bm, geom=out, context='VERTS')
    for v in bm.verts:
        if 1262 < gx(v.co.y) < 1340 and gr(v.co.z) < 134 and 'Sight' not in o.name: v.co.z = Z(134)
    bm.to_mesh(o.data); bm.free()


def load():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); M = Matrix([ALIGN[0][i] + [ALIGN[1][i]] for i in range(3)] + [[0, 0, 0, 1]]); body, mag, bolt = [], [], []; go, gom = warp(BODY), warp(MAG)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        if 'Belt' in o.name: bpy.data.objects.remove(o); continue
        w = M @ o.matrix_world; o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(w); P = verts(o); o.data.vertices.foreach_set('co', (gom if 'Magazine' in o.name else go)(P).ravel()); o.data.update(); plain(o)
        for l in list(o.data.uv_layers): o.data.uv_layers.remove(l)
        for c in list(o.data.color_attributes): o.data.color_attributes.remove(c)
        (mag if 'Magazine' in o.name else bolt if 'Body_Bolt' in o.name else body).append(o)
    for o in list(bpy.data.objects):
        if o.type != 'MESH': bpy.data.objects.remove(o)
    return body, mag, bolt


def thin(o, n):
    """Fewer triangles, with the light of the full shape."""
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); modify(o, 'TRIANGULATE'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    full = o.copy(); full.data = o.data.copy(); bpy.context.scene.collection.objects.link(full); r = n / len(o.data.polygons)
    if r < 1: modify(o, 'DECIMATE', ratio=r, use_collapse_triangulate=True)
    active(o); m = o.modifiers.new('n', 'DATA_TRANSFER'); m.object = full; m.use_loop_data = True; m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'POLYINTERP_NEAREST'; bpy.ops.object.modifier_apply(modifier='n'); bpy.data.objects.remove(full); return o


def unwrap(o, piece=None, plain=None, fold=.45, red=False):
    """Side view of the picture; faces that look up, down or along the gun fold their depth back into the drawing."""
    me = o.data; uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data; P = verts(o)
    if plain:
        u, v = PLAIN[plain]
        for l in me.loops: p = P[l.vertex_index]; uv[l.index].uv = ((u + 8 + (p[1] * 2600 + p[0] * 700) % (PS - 16)) / W, 1 - (v + 8 + (p[2] * 2600 + p[0] * 1900) % (PS - 16)) / W)
        if plain == 'bulb':
            for d in uv: d.uv = ((u + PS / 2) / W, 1 - (v + PS / 2) / W)
        return
    tree = KDTree(len(P)); [tree.insert((0, p[1], p[2]), i) for i, p in enumerate(P)]; tree.balance(); w = np.array([max(abs(P[i][0]) for _, i, _ in tree.find_range((0, p[1], p[2]), .0035)) for p in P]); X, R, d = gx(P[:, 1]), gr(P[:, 2]), (w - abs(P[:, 0])) * PX * fold
    for p in me.polygons:
        n = p.normal; i = np.array(p.vertices); x, r = X[i].copy(), R[i].copy(); k = int(np.argmax(np.abs(n)))
        if k == 2: r += np.sign(n[2]) * (d[i] + (9 if n[2] > 0 or x.mean() > 1747 else 0))  # past the bright rim and the snow line of the picture
        if red and k == 2 and n[2] > 0 and 1240 < x.mean() < 1735 and R[i].min() < 150: r = 193 + np.clip(d[i] * .3, 0, 7)   # the picture's own light on the red top is pink from the shooter's eye: plain red
        elif k == 1: x += np.sign(n[1]) * d[i]
        c = piece or ('front' if x.mean() < 1016 else 'grip' if r.min() > 373 and 1602 < x.min() and x.max() < 1845 else 'mid' if x.mean() < 1747 else 'stock'); x0, x1, y0, y1, u, v = PART[c]
        x, r = np.clip(x, x0 + 1, x1 - 1), np.clip(r, y0 + 1, y1 - 1)
        for li, a, b in zip(p.loop_indices, x, r): uv[li].uv = ((u + (a - x0) * K) / W, 1 - (v + (b - y0) * K) / W)


def cut(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for x in (1016, 1747): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, Y(x), 0), plane_no=(0, 1, 0), dist=1e-6)
    # a middle line along the top and bottom: a face that spans both edges would drag one row of the picture across the gun
    top = [f for f in bm.faces if abs(f.normal.z) > .55 and max(v.co.x for v in f.verts) > .003 and min(v.co.x for v in f.verts) < -.003]
    bmesh.ops.bisect_plane(bm, geom=list({v for f in top for v in f.verts}) + list({e for f in top for e in f.edges}) + top, plane_co=(0, 0, 0), plane_no=(1, 0, 0), dist=1e-6)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()


# ------------------------------------------------------------------ the light string of the base
def skin(objs):
    V, F = [], []
    for o in objs: b = len(V); V += [v.co.copy() for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(V, F)


def side(tree, y, z, s):
    """How far the gun reaches to side s (-1 left) at this height; the string lies on it. Past the outline it closes over the middle."""
    h = tree.ray_cast(Vector((s * .1, y, z)), Vector((-s, 0, 0)), .1)[0]; return max(0, s * h.x) if h else 0


def string(tree):
    """Each drawn stretch crosses the left side from under the gun to the top; behind the gun it comes down to the next one."""
    pts, bulbs = [], []; lines = [PchipInterpolator(np.arange(len(l)), np.array(l, float))(np.linspace(0, len(l) - 1, 26)) for l in WIRE]; row = lambda y, z: (gx(y), gr(z))
    def lay(l, s, out):
        w = np.array([side(tree, Y(x), Z(r), s) for x, r in l]); w = nd.gaussian_filter1d(nd.maximum_filter1d(w, 5), 1.6); e = np.linspace(0, 1, len(l)); w = w * np.clip(np.minimum(e, 1 - e) * 9, 0, 1) ** .5; out += [(s * (v + .0016), Y(x), Z(r)) for (x, r), v in zip(l, w)]
    for i, l in enumerate(lines):
        lay(l, -1, pts)
        if i + 1 < len(lines) and i != 4:
            a, b = l[-1], lines[i + 1][0]; t = np.linspace(0, 1, 26)[1:-1]; mid = np.stack([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t))], 1); lay(mid, 1, pts); bulbs.append(pts[-12])
        if i == 4:   # over the receiver: down behind the magazine well, along, and under again
            a, b = l[-1], lines[5][0]; q = PchipInterpolator([0, 1, 2, 3], [a, (1410, 200), (1520, 262), b])(np.linspace(0, 3, 34))[1:-1]; lay(q, 1, pts); bulbs += [pts[-22], pts[-8]]
    P = np.array(pts); near = lambda x, r: P[np.argmin(np.hypot(gx(P[:, 1]) - x, gr(P[:, 2]) - r) + (P[:, 0] > .004) * 60)]
    bulbs += [tuple(near(x, r)) for x, r in BULB]; keep = [P[0]]
    for p in P[1:]:
        if np.linalg.norm(p - keep[-1]) > .0045: keep.append(p)
    wire = tube(keep, [.00075] * len(keep), 5, 'wire'); unwrap(wire, plain='gold'); lamps = []
    for x, y, z in bulbs:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.0029); me = bpy.data.meshes.new('lamp'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('lamp', me); bpy.context.scene.collection.objects.link(o); s = math.copysign(1, x) if abs(x) > .003 else 0; me.transform(Matrix.Translation((x + s * .0012, y, z + (0 if s else math.copysign(.0012, z - .01))))); active(o); bpy.ops.object.shade_smooth(); unwrap(o, plain='bulb'); lamps.append(o)
    print('bulbs', json.dumps([[round(v, 4) for v in (b[0], b[2], -b[1])] for b in bulbs])); return [wire] + lamps


# ------------------------------------------------------------------ ice and star of the advanced form
def ridge(tree, x0, x1, inner, outer, up, step=9, grow=.0014):
    """Ice on the top (up) or the belly of the gun: a shell from the skin at row inner to the drawn edge outer, rough like broken ice."""
    rng = np.random.default_rng(int(x0)); X = np.arange(x0, x1 + 1, step); V, F, n = [], [], 9; jag = nd.gaussian_filter1d(rng.normal(0, 1, (len(X), n)), .8, axis=0)
    for i, x in enumerate(X):
        e = min(1, min(i, len(X) - 1 - i) / 2.2); y = Y(x); a, b = Z(np.interp(x, *zip(*inner))), Z(np.interp(x, *zip(*outer))); w = max(side(tree, y, a, -1), side(tree, y, a, 1), .008) + grow * e
        for k in range(n): t = math.pi * k / (n - 1); c = math.cos(t); h = math.sin(t) ** .55; j = 1 + .10 * jag[i, k] * (0 < k < n - 1); V.append((-w * c * (1 + .10 * jag[i, k] * abs(c)), y, a + (b - a) * h * j * (.25 + .75 * e)))
        if i: F += [[(i - 1) * n + k, (i - 1) * n + k + 1, i * n + k + 1, i * n + k] for k in range(n - 1)]
    o = mesh('ice', V, F); active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); modify(o, 'TRIANGULATE')
    c = verts(o).mean(0); s = sum((np.array(p.center) - c)[2] * p.normal[2] * p.area for p in o.data.polygons) * (1 if up else 1)
    if s < 0: o.data.flip_normals()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(28)); return o


def disc(c, rings, n, s, x0):
    """A turned part on side s: rings of (radius px, height mm)."""
    V, F = [], []
    for r, h in rings: V += [(s * (x0 + h * .001), Y(c[0] + r * math.sin(k * math.tau / n)), Z(c[1] - r * math.cos(k * math.tau / n))) for k in range(n)]
    for i in range(len(rings) - 1): F += [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for k in range(n)]
    F.append([(len(rings) - 1) * n + k for k in range(n)]); return finish(mesh('disc', V, F), s)


def finish(o, s, angle=32):
    modify(o, 'TRIANGULATE'); k = sum(p.normal[0] * p.area for p in o.data.polygons)
    if k * s < 0: o.data.flip_normals()
    active(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle)); return o


def star(s, x0, c=(1569, 235)):
    V, F = [(s * (x0 + .0052), Y(c[0]), Z(c[1]))], []; T = 16
    for k in range(T): r = (74 if k % 4 == 0 else 60) if k % 2 == 0 else 17; t = k * math.tau / T; V.append((s * (x0 + (.0012 if k % 2 == 0 else .0008)), Y(c[0] + r * math.sin(t)), Z(c[1] - r * math.cos(t))))
    F = [[0, 1 + k, 1 + (k + 1) % T] for k in range(T)]; return finish(mesh('star', V, F), s, 5)


def gear(c, r, teeth, s, x0, h):
    V, F = [], []; n = teeth * 4
    for z in (0, h):
        for k in range(n): q = r * (1 if k % 4 < 2 else .84); t = (k + .5) * math.tau / n; V.append((s * (x0 + z), Y(c[0] + q * math.sin(t)), Z(c[1] - q * math.cos(t))))
    F = [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
    V += [(s * (x0 + h * .55), Y(c[0] + .58 * r * math.sin(k * math.tau / n)), Z(c[1] - .58 * r * math.cos(k * math.tau / n))) for k in range(n)] + [(s * (x0 + h * 1.5), Y(c[0]), Z(c[1]))]
    F += [[n + k, n + (k + 1) % n, 2 * n + (k + 1) % n, 2 * n + k] for k in range(n)] + [[2 * n + k, 2 * n + (k + 1) % n, 3 * n] for k in range(n)]; return finish(mesh('gear', V, F), s)


def frost(tree):
    top = [(607, 146), (640, 133), (660, 135), (700, 146), (775, 143), (800, 143), (850, 148), (890, 139), (930, 139), (965, 146), (1020, 149)]
    out = [ridge(tree, 612, 1018, [(600, 172), (1020, 172)], top, True), ridge(tree, 628, 940, [(600, 272), (780, 266), (940, 272)], [(620, 272), (650, 284), (720, 288), (760, 290), (850, 284), (940, 276)], False),
           ridge(tree, 1415, 1648, [(1400, 156), (1650, 154)], [(1412, 146), (1445, 134), (1478, 129), (1510, 137), (1540, 130), (1568, 119), (1600, 130), (1630, 141), (1650, 146)], True, 8), ridge(tree, 1744, 1850, [(1740, 156), (1850, 150)], [(1740, 140), (1775, 134), (1800, 131), (1830, 136), (1850, 143)], True)]
    [unwrap(o) for o in out]
    for s in (-1, 1):
        f = max(side(tree, Y(1569 + a), Z(235 + b), s) for a in (-50, 0, 50) for b in (-50, 0, 50)); g = max(side(tree, Y(1687), Z(245 + b), s) for b in (-30, 0, 30)); q = max(side(tree, Y(1459), Z(222 + b), s) for b in (-20, 0, 20))
        parts = [disc((1569, 235), [(89, -6), (89, 1.6), (85, 3.0), (78, 3.0), (74, 1.2)], 40, s, f), star(s, f), disc((1569, 235), [(17, 1.5), (16, 4.4), (12, 6.2), (6, 7.1)], 14, s, f), gear((1687, 245), 55, 20, s, g, .0032), gear((1459, 222), 37, 13, s, q, .0028)]
        [unwrap(o, 'mid', fold=.1) for o in parts]; out += parts
    return out


# ------------------------------------------------------------------ out
def material(f, name):
    m = bpy.data.materials.new('solstice ' + name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f[k]); n.image.colorspace_settings.name = cs; return n.outputs[0]
    L(im('base', 'sRGB'), b.inputs['Base Color']); L(im('glow', 'sRGB'), b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    if 'orm' in f: s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color'), s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color'), n.inputs['Color']); L(n.outputs[0], b.inputs['Normal'])
    else: b.inputs['Roughness'].default_value = .45; b.inputs['Metallic'].default_value = .2
    return m


def export(objs, path, mat):
    for o in objs: o.data.materials.clear(); o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=84, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_yup=True, export_extras=False)
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); j['asset']['extras'] = {'author': 'ELIZION (https://sketchfab.com/ELIZION)', 'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'source': 'https://sketchfab.com/3d-models/stg-44-sturmgewehr-fa37bef729e141a6a29bb022a3e0be41', 'title': 'STG - 44 | Sturmgewehr'}
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); rest = b[20 + n:]; open(path, 'wb').write(b[:8] + struct.pack('<II', 20 + len(t) + len(rest), len(t)) + b'JSON' + t + rest); print(path, os.path.getsize(path), sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives']), 'triangles')


def main():
    for name in ONLY:
        body, mag, bolt = load(); B, G, M, N = maps(name, body + mag); f = {}
        for n, a, size in (('base', B, 2048), ('glow', G, 512), ('orm', M, 1024), ('normal', N, 1024), ('base_lo', B, 512), ('glow_lo', G, 256)): f[n] = f'{TMP}/{name}_{n}.png'; Image.fromarray((a.clip(0, 1) * 255 + .5).astype('uint8')).resize((size, size), Image.LANCZOS).save(f[n])
        if '--paint' in sys.argv: continue
        tree = skin(body); one = thin(join(body, 'solstice_body'), 7020 if name == 'base' else 7900); mg = thin(join(mag, 'solstice_magazine'), 1100); bl = thin(join(bolt, 'solstice_bolt'), 200); cut(one); unwrap(one, red=name == 'base'); unwrap(mg, 'mag', fold=1); unwrap(bl, 'mid'); extra = string(tree) if name == 'base' else frost(tree); shade([one, mg, bl] + extra)
        for o in extra:
            if o.name.startswith(('lamp', 'wire')): [setattr(c, 'color', (1, 1, 1, 1)) for c in o.data.color_attributes['Color'].data]
        body = join([one] + extra, 'solstice_body'); objs = [body, mg, bl]; out = os.path.join(ROOT, 'assets/models/weapons/stg_solstice' + ('' if name == 'base' else '_adv')); export(objs, out + '_v430.glb', material(f, name)); bpy.ops.wm.save_as_mainfile(filepath=f'{TMP}/{name}.blend')
        lod = join(objs, 'solstice_lod'); modify(lod, 'DECIMATE', ratio=3600 / len(lod.data.polygons)); export([lod], out + '_lod.glb', material({'base': f['base_lo'], 'glow': f['glow_lo']}, name))


if __name__ == '__main__': main()
