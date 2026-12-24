"""HELLRIDER (v369): the bone and lava rifle of the owner's picture (sheet.jpg), carved on "Kar98k (Mauser Karabiner 98k) bolt action
rifle" by Harri Snellman (rivetech), CC BY 4.0. The model is bent onto the picture's outline, so one flat picture paints both sides
exactly where it was drawn; the same picture carves the wood and gives the normal, roughness and glow maps.
Run: <python with bpy, scipy, pillow> tools/hellrider_v369/weapon.py <folder of scene.gltf> <gun4.png> [work folder]
gun4.png: the crop (32,264)-(1312,520) of sheet.jpg enlarged four times (ESRGAN)."""
import json, math, os, struct, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
SRC, ART = sys.argv[1:3]; TMP = sys.argv[3] if len(sys.argv) > 3 else '/tmp/hellrider'; os.makedirs(TMP, exist_ok=True)
PX = 1112 * 4; HALF = .5575; OFF = .287; MID = .019   # picture px per metre; half the length; muzzle = HALF + OFF; middle of the source
BORE = 242; W = 2048; K = 1.2                        # px row of the bore; atlas size; atlas px per picture px
ROWS = ((200, 100, 420, 0), (1890, 120, 520, 388), (3400, 140, 1000, 872)); CUTS = (1890, 3400)  # pieces of the picture: first column, rows, atlas row
STEEL = 1906                                         # atlas row where the plain steel begins
PLATE = 4890                                         # butt plate from this column on
gx = lambda y: (.5575 + OFF - y) * PX + 80           # metres along the gun (muzzle +) -> picture column
gy = lambda z: BORE - z * PX

LOW = [(0, 330), (686, 393), (1208, 393), (1330, 405), (1370, 410), (1520, 402), (1660, 405), (1800, 415), (1950, 438), (2030, 452), (2300, 465), (2540, 472), (2800, 482), (3100, 492), (3300, 505), (3610, 495), (3700, 520), (3800, 580), (3880, 675), (3930, 707), (4000, 700), (4060, 675), (4150, 680), (4250, 715), (4400, 780), (4580, 865), (4700, 885), (4890, 960), (5120, 985)]
TOP = [(0, BORE), (3420, BORE), (3600, 282), (3700, 305), (3800, 345), (3900, 380), (3960, 385), (4030, 365), (4090, 340), (4200, 343), (4400, 358), (4560, 368), (4680, 362), (4760, 385), (4900, 392), (5120, 412)]

UP = [(0, 205), (200, 212), (1200, 212), (1240, 176), (1950, 172), (1990, 178), (2560, 178), (2600, 192), (2640, 168), (2800, 168), (2840, 206), (3180, 206), (3220, 172), (3420, 172), (3600, 288)]
soft = lambda t: [(x, y) for x, y in zip(range(0, 5121, 8), nd.gaussian_filter1d(PchipInterpolator(*zip(*t))(np.arange(0, 5121, 8)), 7))]
LOW, TOP = soft(LOW), soft(TOP)


# ------------------------------------------------------------------ paint
def picture():
    a = np.asarray(Image.open(ART).convert('RGB')).astype(float) / 255; a[..., 1] = np.minimum(a[..., 1], a[..., 0] * (.95 - .30 * np.clip((a[..., 0] - a[..., 2] * 1.3) / .3, 0, 1)) + .02); H, Wd = a.shape[:2]; r, g, b = (nd.gaussian_filter(a[..., i], 1.2) for i in range(3))
    hot = np.clip((r - .34) / .30, 0, 1) * np.clip((r - g * 1.45 - .02) / .16, 0, 1) * np.clip((r - b * 2.0) / .20, 0, 1); hot = np.maximum(hot, np.clip((r - .62) / .16, 0, 1) * np.clip((r - b * 2.1) / .16, 0, 1))
    l = a @ [.3, .59, .11]; X, Y = np.meshgrid(np.arange(Wd), np.arange(H)); low = np.interp(X[0], *zip(*LOW)); top = np.interp(X[0], *zip(*TOP))
    # Outside the gun there is only night and flames: fill it from the nearest paint, so no edge picks it up.
    up = np.where(X[0] > 3600, top, np.interp(X[0], *zip(*UP)))
    inside = (Y > up + 5) & (Y < low - 5); i = nd.distance_transform_edt(~inside, return_distances=False, return_indices=True); a = a[tuple(i)]; hot = hot[tuple(i)]; l = l[tuple(i)]
    wood = np.clip((Y - np.where(X < 1230, 250, np.where(X < 1960, 0, np.where(X < 3600, 250, 0)))) / 3, 0, 1) * (X < np.interp(Y, [410, 960], [4958, 4886]))
    im = Image.new('L', (Wd, H), 0); d = ImageDraw.Draw(im); d.rectangle([660, 0, 890, H], fill=255); d.rectangle([1222, 0, 1332, H], fill=255); d.ellipse([4396, 500, 4536, 640], fill=255); d.ellipse([2684, 312, 2768, 396], fill=255); metal = np.asarray(im) / 255.
    return a, hot, l, wood * (1 - metal)


def relief(hot, l, wood):
    """0 deep in the lava, 1 on the back of a bone."""
    b = np.clip((l - .13) / .34, 0, 1) * (1 - np.clip(hot * 1.6, 0, 1)); f = lambda s: nd.gaussian_filter(b, s)
    h = .30 * f(2.2) + .34 * f(6) + .36 * f(17); return h * wood + (1 - wood) * .62


def atlas(img, fill=0.):
    out = np.full((W, W) + img.shape[2:], fill, float)
    for x0, r0, r1, at in ROWS:
        h = min(round((r1 - r0) * K), W - at); y, x = np.mgrid[0:h, 0:W]; c = [r0 + y / K, np.clip(x0 + x / K, 0, img.shape[1] - 1)]
        s = np.stack([nd.map_coordinates(img[..., i], c, order=1, mode='nearest') for i in range(img.shape[2])], -1) if img.ndim == 3 else nd.map_coordinates(img, c, order=1, mode='nearest')
        out[at:at + h] = s
    return out


def maps():
    a, hot, l, wood = picture(); h = relief(hot, l, wood); rng = np.random.default_rng(369); n = nd.gaussian_filter(rng.random((W, W)), 1.1); n = (n - n.mean()) / n.std(); long = nd.gaussian_filter(rng.random((W, W)), (.8, 26)); long = (long - long.mean()) / long.std()
    A, G, Hh, Wd = atlas(a), atlas(hot), atlas(h), atlas(wood); lum = A @ [.3, .59, .11]
    # The picture is lit already: open its shadows, keep the colour, and let the glow map carry the fire.
    base = np.clip(A, 0, 1) ** .92 * 1.08; base *= (1 + .035 * n)[..., None]; base = base * (1 - .62 * G[..., None])
    fire = np.clip(A * 1.25, 0, 1) ** 1.12; halo = nd.gaussian_filter(G, 9); glow = fire * np.clip(G * 1.25, 0, 1)[..., None] + np.array([.55, .10, .012]) * np.clip(halo - G * .4, 0, 1)[..., None] * .34
    rough = (.58 + .16 * (1 - Hh)) * Wd + (.40 - .10 * lum) * (1 - Wd); metal = .88 * (1 - Wd); occ = np.clip(.42 + .75 * Hh, 0, 1) * Wd + (1 - Wd)
    # Normals from the relief: 1 px of the atlas is 1/(PX*K) m.
    q = nd.gaussian_filter(Hh, .7) * 26 * np.clip(Wd + .1, 0, 1) + nd.gaussian_filter(lum, .8) * 3.2; dy, dx = np.gradient(q); N = np.stack([-dx, dy, np.ones_like(q)], -1)
    # Four plain patches for what the drawing does not show: steel, dark steel, bone, ember.
    q = W // 4; s = np.s_[STEEL:]; crack = np.clip(1 - abs(nd.gaussian_filter(rng.random((W, W)), 5)[s] - .5) * 90, 0, 1); glow[s] = 0; occ[s] = 1; N[s] = [0, 0, 1]
    for i, (c, ro, me, gr) in enumerate((((.40, .385, .375), .34, .72, long), ((.20, .19, .19), .36, .72, long), ((.50, .44, .36), .55, 0, n), ((.10, .03, .01), .8, 0, n))):
        x = np.s_[STEEL:, i * q:(i + 1) * q]; v = np.s_[:, i * q:(i + 1) * q]; base[x] = np.array(c) * (1 + .09 * gr[x] + .05 * n[x])[..., None] * (1 - (.55 if i == 2 else 0) * crack[v])[..., None]; rough[x] = ro + .05 * gr[x]; metal[x] = me; N[x][..., 1] += .05 * gr[x] + (.25 * crack[v] if i == 2 else 0)
    t = nd.gaussian_filter(rng.random((W, W)), (5, 9))[STEEL:, 3 * q:]; t = np.clip(.5 + (t - t.mean()) / t.std() * .3, 0, 1)[..., None]; glow[STEEL:, 3 * q:] = np.array([.34, .035, .004]) * (1 - t) + np.array([1, .50, .10]) * t ** 1.4  # embers: dark crust, bright cracks
    N /= np.linalg.norm(N, axis=-1, keepdims=True); return base, glow, np.dstack([occ, rough, metal]), N * .5 + .5, h


# ------------------------------------------------------------------ shape
def load():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, 'scene.gltf')); out = []
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.parent.name in ('Ammunition', 'Rifle', 'Rifle.001', 'Rifle.002'): continue
        P = np.array([o.matrix_world @ v.co for v in o.data.vertices]); key = {}; idx = [key.setdefault(tuple(p), len(key)) for p in P.round(5)]; Q = np.array(list(key)); par = list(range(len(Q)))
        def f(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        F = [[idx[v] for v in p.vertices] for p in o.data.polygons]; F = [t for t in F if len(set(t)) == len(t)]
        for t in F:
            for v in t[1:]: par[f(v)] = f(t[0])
        g = {}
        for t in F: g.setdefault(f(t[0]), []).append(t)
        for t in g.values():
            u = sorted({v for x in t for v in x}); m = {v: i for i, v in enumerate(u)}; q = Q[u]; out.append((o.parent.name, np.stack([-(q[:, 1] - MID) * HALF, q[:, 0] * HALF + OFF, q[:, 2] * HALF], 1), [[m[v] for v in x] for x in t]))
    return out


def bend(wood):
    """Source height -> height in the picture, from the outlines of the wood in both. Bore at 0."""
    P = np.concatenate([p for p, _ in wood]); X = gx(P[:, 1]); c = np.arange(0, 5121, 16); lo, hi = np.zeros(len(c)), np.zeros(len(c)); b0 = .0184 * HALF
    # Long flat faces have few vertices: sample their edges.
    S = []
    for p, f in wood:
        for t in f:
            for i, j in zip(t, t[1:] + t[:1]): n = max(2, int(abs(p[i, 1] - p[j, 1]) * PX / 8)); S.append(p[i] + (p[j] - p[i]) * np.linspace(0, 1, n)[:, None])
    S = np.concatenate(S); X = gx(S[:, 1])
    for i, x in enumerate(c): k = abs(X - np.clip(x, X.min() + 20, X.max() - 20)) < 22; lo[i], hi[i] = S[k, 2].min(), S[k, 2].max()
    lo, hi = nd.gaussian_filter1d(lo, 1.5), nd.gaussian_filter1d(hi, 1.5); m = np.clip((c - 3420) / 180, 0, 1); m = m * m * (3 - 2 * m); hi = b0 * (1 - m) + hi * m
    def go(p):
        x = gx(p[:, 1]); l, h = np.interp(x, c, lo), np.interp(x, c, hi); L, Hh = -(np.interp(x, *zip(*LOW)) - BORE) / PX, -(np.interp(x, *zip(*TOP)) - BORE) / PX; z = p[:, 2]
        mid = L + (z - l) / np.maximum(h - l, 1e-4) * (Hh - L); q = np.where(z < l, L + (z - l) * 1.2, np.where(z > h, Hh + (z - h) * 1.5, mid))
        k = np.clip((q + .009) / .011, 0, 1) * np.clip((3700 - x) / 200, 0, 1); a = abs(p[:, 0]); xx = np.sign(p[:, 0]) * (np.minimum(a, .013) * (1.17 + .23 * k) + np.maximum(a - .013, 0) * 1.12); return np.stack([xx, p[:, 1], q], 1)
    return go


def mesh(name, P, F):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in P], [], F); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def modify(o, kind, **k):
    active(o); m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    bpy.ops.object.modifier_apply(modifier='m')


def cut(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for x in CUTS: y = .5575 + OFF - (x - 80) / PX; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0), dist=1e-6)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()


def refine(o, size):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for _ in range(12):
        e = [x for x in bm.edges if x.calc_length() > size]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], quad_method='SHORT_EDGE')
    bm.to_mesh(o.data); bm.free()


def rows(P, shape):
    """Picture row of each point: the side view, wrapped by arc length over the top and under the belly, then mirrored
    back into the drawing where it leaves it."""
    x = gx(P[:, 1]); w, zb, zt = (np.interp(x, shape[0], k) for k in shape[1:]); z = P[:, 2]; r = gy(z); lo, up = np.interp(x, *zip(*LOW)) - 12, np.where(x > 3600, np.interp(x, *zip(*TOP)), np.interp(x, *zip(*UP))) + 10
    for e, sign in ((zt, 1), (zb, -1)):
        h = np.maximum(np.minimum(w, (zt - zb) / 2), 1e-4); c = e - sign * h; t = sign * (z - c); s = w * (math.pi / 2 - np.arctan2(abs(P[:, 0]) / w, t / h)); r = np.where(t > 0, gy(c) - sign * s * PX, r)
    r = np.where(r < up, 2 * up - r, r); r = np.where(r > lo, 2 * lo - r, r); return np.where(r < up, up, r)


def widths(P):
    """Half width, bottom and top of a part along the gun."""
    x = gx(P[:, 1]); c = np.arange(0, 5121, 32); k = [abs(x - q) < 40 for q in c]; ok = np.array([m.any() for m in k]); out = [c]
    for f in (lambda m: abs(P[m, 0]).max(), lambda m: P[m, 2].min(), lambda m: P[m, 2].max()): v = np.array([f(m) if m.any() else 0 for m in k]); out.append(nd.median_filter(np.interp(c, c[ok], v[ok]), 3))
    return out


def unwrap(o, r, steel=None):
    """r: picture row per vertex; steel: number of the plain patch instead."""
    me = o.data; uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data; X = np.array([gx(v.co.y) for v in me.vertices])
    for p in me.polygons:
        if steel is not None:
            for li in p.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = ((steel * .25 * W + 16 + ((v.y * 2100 + v.x * 900) % 480)) / W, 1 - (STEEL + 16 + ((v.z + .12) * 520 + v.x * 420) % 100) / W)
            continue
        c = sum(X[v] for v in p.vertices) / len(p.vertices); x0, r0, r1, at = ROWS[int(c > CUTS[0]) + int(c > CUTS[1])]; h = min(round((r1 - r0) * K), W - at, STEEL - 2 - at if at > 800 else W)
        for li in p.loop_indices: v = me.loops[li].vertex_index; uv[li].uv = (min(max((X[v] - x0) * K, 1), W - 2) / W, 1 - (at + min(max((r[v] - r0) * K, 2), h - 3)) / W)


def carve(o, h, w, depth=.0066):
    """Push the wood in where the picture is deep. Returns the smooth surface it had before, for the normals."""
    me = o.data; n = len(me.vertices); P = np.zeros(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.zeros(n * 3); me.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3); E = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    for _ in range(14):  # the source is made of flat faces: round them off in the light
        M = N.copy(); np.add.at(M, E[:, 0], N[E[:, 1]] * .3); np.add.at(M, E[:, 1], N[E[:, 0]] * .3); N = M / np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)
    r = rows(P, w); s = nd.gaussian_filter(h, 5); v = nd.map_coordinates(s, [r, gx(P[:, 1])], order=1, mode='nearest'); x = gx(P[:, 1]); edge = np.clip((x - 700) / 60, 0, 1) * np.clip((4870 - x) / 60, 0, 1)
    Q = P + N * ((v - .62) * depth * edge)[:, None]; me.vertices.foreach_set('co', Q.ravel()); me.update(); return P, N, Q


def shade(objs):
    dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene; rng = np.random.default_rng(1); D = rng.normal(size=(36, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    for o in objs:
        me = o.data; col = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        for v in me.vertices:
            n = np.array(v.normal); k = D @ n; d = D[k > .05]; k = k[k > .05]; at = Vector(np.array(v.co) + n * .0007); hit = sum(w for q, w in zip(d, k) if sc.ray_cast(dg, at, Vector(q), distance=.035)[0]); g = .34 + .66 * max(0., 1 - hit / max(k.sum(), 1e-6)) ** .8; col.data[v.index].color = (g, g, g, 1)


def material(f):
    m = bpy.data.materials.new('hellrider'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f[k]); n.image.colorspace_settings.name = cs; return n.outputs[0]
    L = nt.links.new; L(im('base', 'sRGB'), b.inputs['Base Color']); L(im('glow', 'sRGB'), b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    if 'orm' in f: s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color'), s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color'), n.inputs['Color']); L(n.outputs[0], b.inputs['Normal'])
    else: b.inputs['Roughness'].default_value = .5; b.inputs['Metallic'].default_value = .2
    return m


def join(objs, name): active(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o


def export(objs, path, mat):
    for o in objs: o.data.materials.clear(); o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    # The shipped file had its normal map saved again at WebP quality 80 (250 KB -> 180 KB) to stay under the 1.3 MB limit of tests/weapon-models-325.cjs.
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=86, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_yup=True, export_extras=False)
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); url = 'https://sketchfab.com/3d-models/kar98k-mauser-karabiner-98k-bolt-action-rifle-d2e0c38707c742d88ed4bd85df4ec8bf'
    j['asset']['extras'] = {'author': 'Harri Snellman (https://sketchfab.com/rivetech)', 'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'source': url, 'title': 'Kar98k (Mauser Karabiner 98k) bolt action rifle'}
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); rest = b[20 + n:]; open(path, 'wb').write(b[:8] + struct.pack('<II', 20 + len(t) + len(rest), len(t)) + b'JSON' + t + rest)
    print(path, os.path.getsize(path), sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives']), 'triangles')


def build(h):
    parts = load(); woods = [(p, f) for n, p, f in parts if n == 'Kar98k.001']; go = bend(woods); body, irons, bolt, slide = [], [], [], []; info = []
    # wood: one closed skin, fine enough to carve, then thinned out where it stayed flat
    P = np.concatenate([p for p, _ in woods]); base = 0; F = []
    for p, f in woods: F += [[v + base for v in t] for t in f]; base += len(p)
    o = mesh('wood', go(P), F); refine(o, .0024); modify(o, 'SMOOTH', factor=.5, iterations=8)
    me = o.data; q = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3); w = widths(q); smooth, N, Q = carve(o, h, w); tree = KDTree(len(Q)); [tree.insert(v, i) for i, v in enumerate(Q)]; tree.balance()
    print('skin', len(me.polygons)); modify(o, 'DECIMATE', ratio=12500 / (2 * len(me.polygons)), use_collapse_triangulate=True); cut(o); near = np.array([tree.find(v.co)[1] for v in o.data.vertices]); d = np.array([v.co for v in o.data.vertices]) - Q[near]; r = rows(smooth[near] + d, w)
    unwrap(o, r); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.normals_split_custom_set_from_vertices([tuple(N[i]) for i in near]); body.append(o)
    # metal
    for k, (n, p, f) in enumerate(parts):
        if n == 'Kar98k.001': continue
        lo, hi = p.min(0), p.max(0); q = go(p)
        if len(f) == 296: q[:, 1] += .0022
        at = {-.78: (4466, 570, 1.17), -.09: (2726, 354, 1.12)}.get(round(float((lo + hi)[1] / 2 - OFF) / HALF, 2)) if len(f) in (222, 350) else None
        if len(f) == 274 and lo[1] < -.15: continue  # screws behind the butt plate
        if at: q[:, 0] *= 1.05; m = (q.min(0) + q.max(0)) / 2; q[:, 1:] = (q[:, 1:] - m[1:]) * at[2] + [.5575 + OFF - (at[0] - 80) / PX, (BORE - at[1]) / PX]
        o = mesh(f'{n}{k}', q, f); c = q.mean(0); size = q.max(0) - q.min(0); screw = len(f) in (274,); painted = n == 'Body' and len(f) in (532, 478, 436, 378, 428, 252, 296, 222)
        ratio = .42 if screw else .5 if len(f) in (506, 475, 648, 624, 248, 100) else .62 if len(f) in (222, 180, 386) else .85
        active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
        if ratio < 1: modify(o, 'DECIMATE', ratio=ratio, use_collapse_triangulate=True)
        cut(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34)); P = np.array([v.co for v in o.data.vertices])
        if at or len(f) == 296: unwrap(o, gy(P[:, 2]))
        elif painted: r = rows(P, widths(P)); unwrap(o, np.where((gx(P[:, 1]) > 2000) & (r > 246), 492 - r, r))  # the receiver keeps to its own steel
        else: unwrap(o, None, 0 if n in ('Bolt', 'Bolt.001', 'Cocking', 'Safety', 'Magazine') or len(f) in (386, 126) else 1)
        (bolt if n == 'Bolt' and len(f) != 40 else slide if n in ('Bolt.001', 'Cocking', 'Safety') else irons if n == 'Body' and len(f) in (364, 180, 204, 62, 50, 42, 34, 26) and c[2] > .004 else body).append(o)
        if len(f) in (478, 364, 180, 204, 50, 28, 624, 386, 126, 296): info.append((n, len(f), q.min(0).round(4).tolist(), q.max(0).round(4).tolist()))
    for i in info: print(i)
    adv = ornaments(); [modify(o, 'TRIANGULATE') for o in adv]; shade(body + irons + bolt + slide + adv); return [join(body, 'hellrider_body'), join(irons, 'hellrider_irons'), join(bolt, 'hellrider_bolt'), join(slide, 'hellrider_slide'), join(adv, 'hellrider_advanced')]


# ------------------------------------------------------------------ the ADVANCED form: ribs, vertebrae, claws, embers
def tube(pts, radii, n=8, name='bone'):
    """Tapered bone along a smooth line; the last radius may be 0."""
    P = np.array(pts, float); t = np.linspace(0, 1, len(P)); u = np.linspace(0, 1, len(radii)); C = PchipInterpolator(t, P)(u); V, F = [], []
    for i, (c, r) in enumerate(zip(C, radii)):
        d = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.cross(d, [.3, .2, .93]); a /= np.linalg.norm(a); b = np.cross(d, a)
        V += [c + max(r, 1e-5) * (math.cos(k * math.tau / n) * a + math.sin(k * math.tau / n) * b) for k in range(n)]
        if i: F += [[(i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k] for k in range(n)]
    F.append(list(range(n))[::-1]); o = mesh(name, V, F); active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o


def ornaments():
    """No skull and no horns: the owner turned that one down. Only bones like the drawn ones, and embers behind them."""
    bones, fire = [], []; top = lambda x: -(np.interp(x, *zip(*TOP)) - BORE) / PX; low = lambda x: -(np.interp(x, *zip(*LOW)) - BORE) / PX; Y = lambda x: .5575 + OFF - (x - 80) / PX
    for i, x in enumerate(np.linspace(4130, 4620, 7)):  # vertebrae down the back of the stock
        y, z, h = Y(x), top(x), .0085 - .0006 * i; bones += [tube([(0, y + .0062, z - .002), (0, y, z + .0008), (0, y - .0062, z - .002)], [.0016, .0046, .0046, .0016], 8), tube([(0, y, z), (0, y - .003, z + h * .6), (0, y - .009, z + h)], [.0030, .0026, .0017, 0], 7)]
        for m in (1, -1): bones.append(tube([(m * .003, y, z), (m * .009, y - .001, z + .0006), (m * .0135, y - .004, z - .0032)], [.0020, .0018, .0012, 0], 6))
    for i, x in enumerate(np.linspace(1380, 1860, 6)): y = Y(x); bones.append(tube([(0, y, .0165), (0, y - .003, .0215), (0, y - .009, .0245)], [.0034, .0028, .0016, 0], 7))
    for i, x in enumerate(np.linspace(1985, 2530, 8)):  # the drawn ribs, standing free of the fore-end and closing under it
        y, z = Y(x), low(x); h = .006 + .003 * math.sin((i + .5) / 8 * math.pi)
        for m in (1, -1): bones.append(tube([(m * .0195, y + .006, z + .021), (m * .0245, y + .002, z + .012), (m * .0215, y - .004, z + .001), (m * .0115, y - .010, z - h * .7), (m * .003, y - .013, z - h)], [.0026, .0025, .0023, .0024, .0021, .0017, .0011, 0], 7))
    # A rib cage round the bare barrel: spine on top, embers inside.
    a, b = Y(925), Y(1185); bones.append(tube([(0, a, .0125), (0, (a + b) / 2, .0150), (0, b, .0135)], [.0010] + [.0026, .0017] * 8 + [.0010], 8))
    for i in range(7):
        y = a + (b - a) * (i + .6) / 7.2; g = 1 - .16 * abs(i - 3) / 3
        for m in (1, -1): bones.append(tube([(m * .001, y, .0145), (m * .0125 * g, y + .001, .0125), (m * .0190 * g, y + .003, .0010), (m * .0180 * g, y + .006, -.0120), (m * .0125, y + .009, -.0215 * g)], [.0021, .0021, .0019, .0019, .0017, .0014, .0009, 0], 7))
    fire.append(tube([(0, a - .003, .0068), (0, b + .003, .0068)], [.0068, .0084, .0084, .0084, .0068], 10))
    for i in range(4):  # four claws closing on the muzzle
        t = math.radians(45 + 90 * i); c, d = math.cos(t), math.sin(t); bones.append(tube([(c * .0095, Y(330), d * .0095), (c * .0165, Y(230), d * .0165), (c * .0165, Y(120), d * .0165), (c * .0105, Y(32), d * .0105)], [.0012, .0030, .0032, .0030, .0026, .0020, .0012, 0], 8))
    for o in bones + fire: active(o); bpy.ops.object.shade_smooth()
    for o in bones: unwrap(o, None, 2)
    for o in fire: unwrap(o, None, 3)
    return bones + fire


def main():
    B, G, M, N, h = maps(); f = {}
    for n, a, size in (('base', B, 2048), ('glow', G, 1024), ('orm', M, 1024), ('normal', N, 2048), ('base_lo', B, 512), ('glow_lo', G, 256)):
        f[n] = f'{TMP}/{n}.png'; Image.fromarray((a.clip(0, 1) * 255 + .5).astype('uint8')).resize((size, size), Image.LANCZOS).save(f[n])
    if '--paint' in sys.argv: return
    objs = build(h); bpy.ops.wm.save_as_mainfile(filepath=f'{TMP}/hellrider.blend'); out = os.path.join(ROOT, 'assets/models/weapons/'); export(objs, out + 'hellrider_v430.glb', material(f))
    adv = objs.pop(); one = join(objs, 'hellrider_lod')
    for o, n in ((one, 3600), (adv, 1100)): modify(o, 'DECIMATE', ratio=min(1, n / len(o.data.polygons)))
    export([one, adv], out + 'hellrider_lod.glb', material({'base': f['base_lo'], 'glow': f['glow_lo']}))


if __name__ == "__main__": main()
