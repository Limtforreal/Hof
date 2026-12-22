# Build the first-person gloved arms v3.2.3: anatomical hand, tactical glove, wrist strap and uniform sleeve.
# Base anatomy: "generic-hand" from @webxr-input-profiles/assets 1.0.20 (MIT, (c) 2019 Amazon; see THIRD_PARTY notices).
# Everything on top of it (glove thickness, guards, strap, cuff, sleeve, UVs and textures) is made here.
#   HAND_SRC=<generic-hand/left.glb> python3.11 tools/build_fps_hands_v323.py      (bpy 4.5, numpy, pillow)
#
# Hand space (glTF axes, metres, origin at the wrist joint): fingers -Z, back of the hand +Y, left thumb +X.
# Rig: Arm (forearm along +Y) > Twist (sleeve, turned with the wrist by the game), Wrist > finger joints. Every finger joint
# keeps -Z along the bone and X as its hinge, so the game curls a finger with a negative rotation about X.
import bpy, json, math, os, struct
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.environ['HAND_SRC']
OUT = os.environ.get('HOF_OUT') or os.path.join(ROOT, 'assets/models/hands')
TEX = int(os.environ.get('HOF_TEX', 1024))
rng = np.random.default_rng(323)
norm = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))

# ---------------------------------------------------------------- source mesh and joints
raw = open(SRC, 'rb').read()
jl = struct.unpack('<I', raw[12:16])[0]
G = json.loads(raw[20:20 + jl])
BIN = raw[28 + jl:]
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    t = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    assert 'byteStride' not in v
    return np.frombuffer(BIN, t, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
pr = G['meshes'][0]['primitives'][0]
P0 = acc(pr['attributes']['POSITION']).astype(float)
J0, W0 = acc(pr['attributes']['JOINTS_0']), acc(pr['attributes']['WEIGHTS_0']).astype(float)
F0 = acc(pr['indices']).reshape(-1, 3).astype(int)
sk = G['skins'][0]
BIND = {G['nodes'][j]['name']: np.linalg.inv(m.reshape(4, 4).T.astype(float)) for j, m in zip(sk['joints'], acc(sk['inverseBindMatrices']))}
jname = [G['nodes'][j]['name'] for j in sk['joints']]
# source axes: fingers -Y, thumb -Z, palm +X  ->  hand space
A = np.array([[0, 0, -1.], [-1, 0, 0], [0, 1, 0]])
wr = BIND['wrist'][:3, 3]
P0 = (P0 - wr) @ A.T
FING = ['thumb', 'index', 'middle', 'ring', 'pinky']
PART = {'thumb': ['metacarpal', 'phalanx-proximal', 'phalanx-distal'], **{f: ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'] for f in FING[1:]}}
def src(f, p): return f + ('-' if f == 'thumb' else '-finger-') + p
JO = ['Twist', 'Wrist']; POS = {'Twist': np.zeros(3), 'Wrist': np.zeros(3)}; ROT = {'Twist': np.eye(3), 'Wrist': np.eye(3)}; TIP = {}
PARENT = {'Twist': None, 'Wrist': None}
for f in FING:
    for k, p in enumerate(PART[f]):
        n = f'{f}{k + 1}'; m = BIND[src(f, p)]; JO.append(n); PARENT[n] = f'{f}{k}' if k else 'Wrist'
        POS[n] = A @ (m[:3, 3] - wr); R = A @ m[:3, :3]; ROT[n] = R / np.linalg.norm(R, axis=0)
    TIP[f] = A @ (BIND[src(f, 'tip')][:3, 3] - wr)
remap = np.full(len(jname), 1)
for f in FING:
    for k, p in enumerate(PART[f]): remap[jname.index(src(f, p))] = JO.index(f'{f}{k + 1}')
    remap[jname.index(src(f, 'tip'))] = JO.index(f'{f}3')
W = np.zeros((len(P0), len(JO)))
for c in range(4): np.add.at(W, (np.arange(len(P0)), remap[J0[:, c]]), W0[:, c])
SEG = {}  # bone segments: name -> (a, b, dorsal)
for f in FING:
    for k in range(3):
        n = f'{f}{k + 1}'; SEG[n] = (POS[n], POS[f'{f}{k + 2}'] if k < 2 else TIP[f], ROT[n][:, 1])

# ---------------------------------------------------------------- smooth glove body
bpy.ops.wm.read_factory_settings(use_empty=True)
def tob(p): p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def tog(p): p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
def mkobj(name, v, f, w):
    me = bpy.data.meshes.new(name); me.from_pydata(tob(v).tolist(), [], [list(map(int, x)) for x in f]); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for j, n in enumerate(JO):
        g = o.vertex_groups.new(name=n)
        for i in np.nonzero(w[:, j] > 1e-4)[0]: g.add([int(i)], float(w[i, j]), 'REPLACE')
    return o
def run(o, *mods):
    bpy.context.view_layer.objects.active = o
    for typ, kw in mods:
        m = o.modifiers.new('m', typ)
        for k, x in kw.items(): setattr(m, k, x)
        bpy.ops.object.modifier_apply(modifier=m.name)
def read(o):
    me = o.data; me.calc_loop_triangles()
    v = tog(np.array([x.co for x in me.vertices])); f = np.array([t.vertices for t in me.loop_triangles]); w = np.zeros((len(v), len(JO)))
    for x in me.vertices:
        for g in x.groups: w[x.index, g.group] = g.weight
    return v, f, w / np.maximum(1e-9, w.sum(1, keepdims=True))
def vnormals(v, f):
    n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return norm(n)
# weld, drop the cap over the wrist opening
key, inv = np.unique(np.round(P0, 6), axis=0, return_inverse=True); inv = inv.ravel()
w = np.zeros((len(key), len(JO))); np.add.at(w, inv, W); w /= w.sum(1, keepdims=True)
f = inv[F0]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
ZEND = key[:, 2].max(); f = f[~np.all(key[f][:, :, 2] > ZEND - .0006, axis=1)]
base = mkobj('glove', key, f, w)
run(base, ('SUBSURF', {'levels': 1, 'render_levels': 1}))
v, f, w = read(base); n = vnormals(v, f)
# glove thickness: fuller fingers than bare skin, blunt tips, a little more at the finger roots
fw = w[:, 2:].sum(1)
v = v + n * (.0011 + .0008 * fw)[:, None]
bpy.data.objects.remove(base); base = mkobj('glove', v, f, w)
run(base, ('SMOOTH', {'factor': .35, 'iterations': 2}), ('DECIMATE', {'ratio': float(os.environ.get('HOF_RATIO', .42))}))
V, F, WT = read(base)
bvh = BVHTree.FromPolygons(V.tolist(), F.tolist())
def near(p):
    """surface point, smooth normal and skin weights nearest to p"""
    co, no, fi, d = bvh.find_nearest(Vector(p)); t = F[fi]; a = V[t]; c = np.array(co)
    d_ = np.maximum(1e-9, np.linalg.norm(a - c, axis=1)); k = 1 / d_; k /= k.sum()
    return c, np.array(no), (WT[t] * k[:, None]).sum(0)
def drop(o, d, far=.08):
    h = bvh.ray_cast(Vector(o), Vector(d), far)
    return None if h[0] is None else (np.array(h[0]), np.array(h[1]))

parts = []  # (v, f, w, tile)
SKIN, GUARD, STRAP, CUFF = 0, 1, 2, 3
parts.append((V, F, WT, SKIN))
def grid(nu, nv, close=False):
    f = []
    for i in range(nu - 1):
        for j in range(nv if close else nv - 1):
            a, b, c, d = i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j
            f += [(a, b, c), (a, c, d)]
    return np.array(f)
def patch(at, up, hgt, nu, nv, tile, edge=.0009):
    """A raised pad: at(u,v) in [-1,1]^2 gives a point above the glove, hgt(u,v) its thickness. Rounded rim, open below."""
    us = np.concatenate([[-1, -1], np.linspace(-.93, .93, nu), [1, 1]]); vs = np.concatenate([[-1, -1], np.linspace(-.90, .90, nv), [1, 1]])
    pv, pw = [], []
    for i, a in enumerate(us):
        for j, b in enumerate(vs):
            sink = i in (0, len(us) - 1) or j in (0, len(vs) - 1); rim = i in (1, len(us) - 2) or j in (1, len(vs) - 2)
            # superellipse outline so the corners are round
            r = max(abs(a), abs(b)); q = (abs(a) ** 5 + abs(b) ** 5) ** .2; s = r / q if q > 0 else 1
            o = at(a * s, b * s); hit = drop(o, -up) ; c, no = hit if hit else near(o)[:2]
            _, _, ww = near(c); d = norm(no * .5 + up * .5)
            pv.append(c + d * (-.0012 if sink else hgt(a, b) * (.55 if rim else 1))); pw.append(ww)
    pv = np.array(pv); f = grid(len(us), len(vs)); c = np.cross(pv[f[:, 1]] - pv[f[:, 0]], pv[f[:, 2]] - pv[f[:, 0]]).sum(0)
    if c @ up < 0: f = f[:, ::-1]
    parts.append((pv, f, np.array(pw), tile))

# knuckle guard: one moulded piece over the four knuckles, a dome on each and a valley between
K = [POS[f + '1'] for f in FING[1:]]; ks = np.linspace(-1, 1, 4)
def kn(u, off):
    t = np.clip((u + 1) / 2 * 3, 0, 2.999); i = int(t); t -= i; p = K[i] * (1 - t) + K[i + 1] * t
    e = (max(0, abs(u) - 1)) ; return p + np.array([0, 0, off])
def kat(u, vv):
    uu = u * 1.17; p = kn(np.clip(uu, -1, 1), 0) + (K[0] - K[3]) / 6 * (-(uu - np.clip(uu, -1, 1))) * 3
    dome = max(np.exp(-((uu - k) / .17) ** 2) for k in ks)
    return p + np.array([0, .04, -.0045 - vv * (.0125 + .0022 * dome)])
def kh(u, vv):
    uu = u * 1.17; dome = max(np.exp(-((uu - k) / .19) ** 2) for k in ks)
    return .0016 + dome * (.0030 * np.exp(-(vv / .75) ** 2) + .0006)
patch(kat, np.array([0, 1., 0]), kh, 30, 8, GUARD)
# back-of-hand and finger guards
for f in FING:
    for k, (a0, a1, half) in enumerate([(.34, .84, .0056), (.16, .82, .0052), (.10, .56, .0045)] if f != 'thumb' else [(.55, .95, .0066), (.14, .80, .0060), (.10, .55, .0054)]):
        if f == 'thumb' and k == 0: continue
        a, b, up = SEG[f'{f}{k + 1}']; d = b - a; side = norm(np.cross(up, d)); h = half * (.88 if f == 'pinky' else 1)
        patch(lambda u, vv: a + d * (a0 + (a1 - a0) * (u + 1) / 2) + side * vv * h + up * .03, up,
              lambda u, vv: .0011 + .0007 * (1 - abs(vv) ** 2) + (.0004 if abs(math.sin(u * 4.2)) > .5 else 0), 7, 4, GUARD)

# wrist: neoprene cuff beyond the glove body, then the hook-and-loop strap with its tab
def wring(z, m, off, ph=0):
    r = []
    for t in np.linspace(0, 2 * math.pi, m, endpoint=False) + ph:
        c = np.array([CX, CY, z]); d = np.array([math.cos(t), math.sin(t), 0]); h = drop(c, d)
        r.append(h[0] + d * off if h else c + d * .028)
    return np.array(r)
end = V[np.abs(V[:, 2] - V[:, 2].max()) < .004]; CX, CY = (end[:, 0].max() + end[:, 0].min()) / 2, (end[:, 1].max() + end[:, 1].min()) / 2; Z1 = V[:, 2].max()
def section(z, m):
    t = np.linspace(0, 2 * math.pi, m, endpoint=False); rr = np.full(m, np.nan)
    for i, a in enumerate(t):
        h = drop(np.array([CX, CY, z]), np.array([math.cos(a), math.sin(a), 0]), .05)
        if h: rr[i] = np.linalg.norm(h[0][:2] - [CX, CY])
    ok = ~np.isnan(rr); rr = np.interp(np.arange(m), np.nonzero(ok)[0], rr[ok], period=m)
    for _ in range(3): rr = (np.roll(rr, 1) + 2 * rr + np.roll(rr, -1)) / 4
    return np.stack([CX + np.cos(t) * rr, CY + np.sin(t) * rr, np.full(m, z)], -1)
one = lambda **k: np.array([k.get(n, 0.) for n in JO])
M = 32; r0 = section(Z1 - .010, M); cen = np.array([CX, CY, 0]); rings, rw = [], []
for z, s, o in [(Z1 - .009, 1, -.0010), (Z1 - .006, 1, .0010), (Z1 + .004, 1.0, .0014), (Z1 + .020, .97, .0010), (Z1 + .040, .93, .0008), (Z1 + .052, .90, .0006)]:
    p = r0.copy(); p[:, 2] = z; d = norm((p - cen) * [1, 1, 0]); p = cen * [1, 1, 0] + (p - cen) * [s, s, 0] + d * o + [0, 0, z]; rings.append(p)
def cuffw(p):
    t = np.clip((p[:, 2] + .010) / .030, 0, 1); t = (t * t * (3 - 2 * t))[:, None]; return one(Twist=1) * t + one(Wrist=1) * (1 - t)
cv = np.concatenate(rings); parts.append((cv, grid(len(rings), M, True), cuffw(cv), CUFF))
def bandpart(z0, z1, thick, a0, a1, m, tile, tab=0):
    ts = np.linspace(a0, a1, m); zz = [(0, -.001), (0, thick * .7), (.08, thick), (.5, thick * 1.05), (.92, thick), (1, thick * .7), (1, -.001)]; rv = []
    for i, t in enumerate(ts):
        d = np.array([math.cos(t), math.sin(t), 0]); e = min(i, m - 1 - i); end_ = tab and e == 0
        for s, o in zz:
            z = z0 + (z1 - z0) * (s if not (tab and e < 2) else .5 + (s - .5) * (.72 if e == 0 else .93)); h = drop(np.array([CX, CY, z]), d); q = h[0] if h else np.array([CX, CY, z]) + d * .028
            rv.append(q + d * (o if not end_ else min(o, -.0002)))
    rv = np.array(rv); fc = grid(m, len(zz)); c = (np.cross(rv[fc[:, 1]] - rv[fc[:, 0]], rv[fc[:, 2]] - rv[fc[:, 0]]) * (rv[fc[:, 0]] - [CX, CY, 0])).sum()
    parts.append((rv, fc if c > 0 else fc[:, ::-1], cuffw(rv), tile))
bandpart(.000, .0205, .0019, 0, 2 * math.pi, 41, STRAP)
bandpart(.0015, .0190, .0040, math.radians(48), math.radians(150), 18, STRAP, tab=1)
# outward winding for the cuff
def outward(i, c):
    pv, pf, pw, t = parts[i]; s = (np.cross(pv[pf[:, 1]] - pv[pf[:, 0]], pv[pf[:, 2]] - pv[pf[:, 0]]) * (pv[pf].mean(1) - c) * [1, 1, 0]).sum()
    if s < 0: parts[i] = (pv, pf[:, ::-1], pw, t)
ci = [i for i, p in enumerate(parts) if p[3] == CUFF][0]; outward(ci, np.array([CX, CY, 0]))

# ---------------------------------------------------------------- one mesh, unwrapped
off = 0; av, af, aw, at_, asm = [], [], [], [], []
for pv, pf, pw, t in parts:
    av.append(pv); af.append(pf + off); aw.append(pw); at_.append(np.full(len(pf), t)); off += len(pv)
AV, AF, AW, AT = map(np.concatenate, (av, af, aw, at_)); AW /= AW.sum(1, keepdims=True)
bpy.data.objects.remove(base)
ob = mkobj('hand', AV, AF, AW); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
for p in ob.data.polygons: p.use_smooth = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.006, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')
UV = np.array([l.uv for l in ob.data.uv_layers.active.data]).reshape(-1, 3, 2)
tri = np.array([p.vertices for p in ob.data.polygons]); assert (tri == AF).all()
N = np.concatenate([vnormals(pv, pf) for pv, pf, _, _ in parts])
print('glove tris', len(AF), 'verts', len(AV), {t: int((AT == t).sum()) for t in range(4)})

# ---------------------------------------------------------------- texel positions, then paint
PN = N.copy(); nb = AF[AT == SKIN]
for _ in range(6):
    q = PN.copy()
    for a_, b_ in ((0, 1), (1, 2), (2, 0)): np.add.at(q, nb[:, a_], PN[nb[:, b_]]); np.add.at(q, nb[:, b_], PN[nb[:, a_]])
    PN = norm(q)
def raster(size):
    pos = np.zeros((size, size, 3)); nor = np.zeros((size, size, 3)); tid = np.full((size, size), -1)
    for i, (uv, t) in enumerate(zip(UV * size - .5, AF)):
        x0, y0 = np.floor(uv.min(0)).astype(int) - 1; x1, y1 = np.ceil(uv.max(0)).astype(int) + 1
        x, y = np.meshgrid(np.arange(max(0, x0), min(size, x1 + 1)), np.arange(max(0, y0), min(size, y1 + 1)))
        a, b, c = uv; det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9 or not x.size: continue
        l0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det; l1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det; l2 = 1 - l0 - l1
        m = (l0 > -.02) & (l1 > -.02) & (l2 > -.02); L = np.stack([l0[m], l1[m], l2[m]], -1)
        pos[y[m], x[m]] = L @ AV[t]; nor[y[m], x[m]] = L @ PN[t]; tid[y[m], x[m]] = i
    return pos, norm(nor), tid
pos, nor, tid = raster(TEX); mask = tid >= 0; tile = np.where(mask, AT[np.maximum(tid, 0)], -1)
P, Nn = pos[mask], nor[mask]; T = tile[mask]; print('texel fill', round(mask.mean(), 3))
def noise(p, freq, seed=0):
    """value noise on a hashed lattice"""
    q = p * freq + 100; i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u); r = 0
    def h(a): x = (a[:, 0] * 73856093 ^ a[:, 1] * 19349663 ^ a[:, 2] * 83492791 ^ seed * 2654435761) & 0xffffffff; x = (x ^ (x >> 13)) * 1274126177 & 0xffffffff; return ((x ^ (x >> 16)) & 0xffff) / 65535
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                k = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2]); r = r + k * h(i + [dx, dy, dz])
    return r
def fbm(p, f, o=4, seed=0): return sum(noise(p, f * 2 ** k, seed + k) / 2 ** k for k in range(o)) / sum(1 / 2 ** k for k in range(o))
# nearest bone: finger id, distance along it, dorsal direction
best = np.full(len(P), 9.); along = np.zeros(len(P)); dors = np.tile([0., 1, 0], (len(P), 1)); seg = np.full(len(P), -1); names = list(SEG)
for i, k in enumerate(names):
    a, b, up = SEG[k]; d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); q = np.linalg.norm(P - a - t[:, None] * d, axis=1); m = q < best
    best[m] = q[m]; along[m] = t[m]; dors[m] = up; seg[m] = i
hand = P[:, 2] > np.interp(P[:, 0], sorted(k[0] for k in K), [k[2] for k in sorted(K, key=lambda k: k[0])]) + .001
hand &= ~np.isin(seg, [names.index('thumb2'), names.index('thumb3')])
blend = np.where(hand, 0, 1.)[:, None]; d = norm(dors * blend + np.array([0, 1., 0]) * (1 - blend))
side = np.arcsin(np.clip((Nn * d).sum(1), -1, 1)); rad = np.where(hand, .013, .0088)
seam = (side + .18) * rad                                        # signed metres from the palm / back seam (+ is the back)
leather = seam < 0
tipz = np.isin(seg, [names.index(f + '3') for f in FING]) & (along > .62)   # leather finger caps wrap over the tips
capd = np.where(np.isin(seg, [names.index(f + '3') for f in FING]), (along - .62) * .022, -1.)
leather |= tipz
UVp = np.stack(np.nonzero(mask)[::-1], -1) / TEX
wv = 2 * math.pi * TEX / 5.4                                      # one thread every 5.4 texels
weave = np.sin(UVp[:, 0] * wv) * np.sin(UVp[:, 1] * wv)
grain = fbm(P, 900, 3, 7); big = fbm(P, 70, 4, 3); wear = fbm(P, 160, 4, 11)
H = np.zeros(len(P)); C = np.zeros(len(P)); R = np.full(len(P), .8)
sk_ = T == SKIN; fab = sk_ & ~leather; lea = sk_ & leather
C[fab] = .44 + .05 * weave[fab] + .10 * (big[fab] - .5); H[fab] = .10 * weave[fab]; R[fab] = .90
C[lea] = .33 + .12 * (grain[lea] - .5) + .16 * (big[lea] - .5); H[lea] = .42 * grain[lea]; R[lea] = .62 + .12 * (wear[lea] - .5)
# palm creases under every joint and across the palm, knuckle folds on the back of the fingers
for i, k in enumerate(names):
    a, b, up = SEG[k]
    if k.endswith('1') and k != 'thumb1': continue
    ax = norm(b - a); z = (P - a) @ ax; m = sk_ & (best < .016) & np.isin(seg, [i, i - 1])
    for o_, s_ in ((0, 1.), (-.0032, .55), (.0030, .5)):
        g = np.exp(-((z - o_ + .0008 * (big - .5) * 4) / .00055) ** 2) * m; H -= g * s_ * .55; C *= 1 - .16 * g * s_
for c0, c1 in (((.030, 0, -.055), (-.030, 0, -.070)), ((.034, 0, -.050), (-.012, 0, -.030)), ((.020, 0, -.060), (.004, 0, -.012))):
    a, b = np.array(c0), np.array(c1); d_ = b - a; q = (P - a) * [1, 0, 1]; t = np.clip(q @ d_ / (d_ @ d_), 0, 1); e = np.linalg.norm(q - t[:, None] * d_ + np.stack([0 * t, 0 * t, .004 * np.sin(t * 3.1)], -1), axis=1)
    g = np.exp(-(e / .0008) ** 2) * (lea & (Nn[:, 1] < -.2)); H -= g * .7; C *= 1 - .2 * g
# palm reinforcement panels with their own stitched border
def panel(cx, cz, rx, rz, pw=3.2): return ((np.abs((P[:, 0] - cx) / rx) ** pw + np.abs((P[:, 2] - cz) / rz) ** pw) ** (1 / pw) - 1) * min(rx, rz)
for q in (panel(-.022, -.040, .015, .026), panel(.022, -.026, .013, .024)):
    m = lea & (Nn[:, 1] < -.05); inn = m & (q < 0); H[inn] += .55; C[inn] *= .86; R[inn] += .06
    g = np.exp(-(q / .0005) ** 2) * m; H -= g * .5; C *= 1 - .35 * g
    st = m & (np.abs(q + .0016) < .00035) & (np.sin((np.arctan2(P[:, 2], P[:, 0]) * .03 + P[:, 2] + P[:, 0]) * 2600) > -.2); C[st] = .62; H[st] += .35
# main seam: a welted groove with stitches on the leather side, same around the finger caps
u_ = np.where(hand, P[:, 2] + P[:, 0] * .3, along * .03 + seg * .01)
for e in (seam, np.where(capd > -.5, np.where(seam > 0, capd, 1), 1)):
    g = np.exp(-(e / .00055) ** 2) * sk_; H -= g * .9; C *= 1 - .45 * g; r_ = np.exp(-((np.abs(e) - .0014) / .0007) ** 2) * sk_; H += r_ * .35
    st = sk_ & (np.abs(np.abs(e) - .0017) < .0004) & (np.sin(u_ * 2 * math.pi / .0026) > -.25); C[st] = .60; H[st] += .30
# moulded rubber, webbing strap and neoprene cuff
gm = T == GUARD; C[gm] = .20 + .05 * (grain[gm] - .5); H[gm] = .12 * grain[gm]; R[gm] = .50 + .10 * (wear[gm] - .5)
sm = T == STRAP; rib = np.sin(P[:, 2] * 2 * math.pi / .0017); C[sm] = .27 + .05 * rib[sm] + .04 * weave[sm]; H[sm] = .22 * rib[sm] + .08 * weave[sm]; R[sm] = .86
cm = T == CUFF; C[cm] = .30 + .05 * weave[cm]; H[cm] = .10 * weave[cm] + .5 * (np.sin(P[cm, 2] * 2 * math.pi / .0036) > .2); R[cm] = .92
# handling wear: lighter on raised rubber and finger tips, dust in the weave
C *= 1 + .22 * np.clip(wear - .52, 0, 1) * 2; C = np.clip(C, .03, .95)

def img(a, fill): o_ = np.full((TEX, TEX), float(fill)); o_[mask] = a; return o_
def dilate(a, it=10):
    a = a.copy(); m = mask.copy()
    for _ in range(it):
        s = np.zeros_like(a); c = np.zeros(m.shape)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            mm = np.roll(m, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * (mm if a.ndim == 2 else mm[..., None]); c += mm
        n_ = ~m & (c > 0); a[n_] = (s[n_].T / c[n_]).T; m |= n_
    return a
# ambient occlusion baked in Cycles
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.light_settings.distance = .022
mt = bpy.data.materials.new('m'); mt.use_nodes = True; im = bpy.data.images.new('ao', 512, 512, float_buffer=True); tn = mt.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = im; mt.node_tree.nodes.active = tn; ob.data.materials.append(mt)
sc.render.bake.margin = 6; bpy.ops.object.bake(type='AO')
ao = np.array(im.pixels[:]).reshape(512, 512, 4)[..., 0]; ao = np.array(Image.fromarray((np.clip(ao, 0, 1) * 65535).astype('i4'), 'I').resize((TEX, TEX), Image.BILINEAR)).astype(float) / 65535
ao = .30 + .70 * np.clip(ao, 0, 1) ** .9
col = dilate(img(C, .3) * (.45 + .55 * ao)); h = dilate(img(H, 0)); ro = dilate(img(np.clip(R, .2, 1), .8)); ao = dilate(np.where(mask, ao, 1))
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; nm = norm(np.stack([-gx * 1.5, -gy * 1.5, np.ones_like(h)], -1))
save = lambda a, n_, q=88: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).transpose(Image.FLIP_TOP_BOTTOM).save(os.path.join(OUT, n_), quality=q)
save(np.repeat(col[..., None], 3, 2), 'glove_albedo_v323.jpg'); save(nm * .5 + .5, 'glove_normal_v323.jpg', 90); save(np.stack([ao, ro, np.zeros_like(ro)], -1), 'glove_orm_v323.jpg')

# ---------------------------------------------------------------- sleeve (Twist space: +Y to the elbow)
R0 = np.array([[1, 0, 0], [0, 0, 1.], [0, -1, 0]])                # hand space -> arm space in the straight bind pose
m = 44; ys = np.concatenate([[.050, .0190, .0170, .0178, .0215, .0300, .0312, .0330], np.linspace(.0365, .36, 52)]); L = .36
sv, su = [], []
aa = 2 * math.pi * np.arange(m) / m; ring = np.stack([np.cos(aa), np.sin(aa)], -1)
for i, y in enumerate(ys):
    t = float(np.clip((y - .017) / (L - .017), 0, 1)); bulge = math.sin(min(1, t * 1.2) * math.pi * .5)
    rx, ry = .0330 + .0205 * bulge, .0288 + .0225 * bulge
    # cloth folds: sharp-backed creases that wrap part of the way round and drift down the arm, tighter towards the wrist
    q = np.concatenate([ring * (.9 + .25 * t), np.full((m, 1), y * (30 - 14 * t))], 1); q[:, 2] += .9 * np.sin(aa + 1 + y * 9) + .5 * np.sin(2 * aa + y * 17)
    n1 = 1 - np.abs(2 * noise(q + 7, 1.0, 5) - 1); n2 = 1 - np.abs(2 * noise(q * [1.6, 1.6, 1.9] + 31, 1.0, 9) - 1)
    s = (.0058 * (n1 ** 1.6 - .42) + .0030 * (n2 ** 1.8 - .35)) * (1 - .25 * t) * np.clip((y - .034) / .03, 0, 1)
    if i < 8: s = np.full(m, [-.0022, -.0016, -.0002, .0010, .0013, .0013, .0002, .0008][i])
    for j in range(m + 1):
        k = j % m; sv.append([CX * (1 - t) + ring[k, 0] * (rx + s[k]), y, -CY * (1 - t) - ring[k, 1] * (ry + s[k])]); su.append([j / m, y / .30])
sv, su = np.array(sv), np.array(su); sf = grid(len(ys), m + 1); s = (np.cross(sv[sf[:, 1]] - sv[sf[:, 0]], sv[sf[:, 2]] - sv[sf[:, 0]]) * (sv[sf].mean(1) * [1, 0, 1])).sum()
if s < 0: sf = sf[:, ::-1]
sn = vnormals(sv, sf); q = np.arange(len(ys)) * (m + 1); e = norm(sn[q] + sn[q + m]); sn[q] = e; sn[q + m] = e
print('sleeve tris', len(sf))

# ---------------------------------------------------------------- GLB writer, left and mirrored right
def quat(r):
    K_ = np.array([[r[0, 0] - r[1, 1] - r[2, 2], 0, 0, 0], [r[0, 1] + r[1, 0], r[1, 1] - r[0, 0] - r[2, 2], 0, 0], [r[0, 2] + r[2, 0], r[1, 2] + r[2, 1], r[2, 2] - r[0, 0] - r[1, 1], 0], [r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1], r.trace()]]) / 3
    w_, v_ = np.linalg.eigh(K_ + np.tril(K_, -1).T); q_ = v_[:, -1]; return (q_ if q_[3] >= 0 else -q_)
def write(path, mir):
    S_ = np.diag([-1., 1, 1]) if mir else np.eye(3); flip = lambda f_: f_[:, ::-1] if mir else f_
    # glove vertices are split where the UVs split; stored in the straight bind pose
    corner = np.concatenate([AF.reshape(-1, 1), np.round(UV.reshape(-1, 2) * 1e5).astype(int)], 1); uq, ix, iv = np.unique(corner, axis=0, return_index=True, return_inverse=True); iv = iv.ravel(); vi = uq[:, 0]
    gv, gn, gu, gf = (AV[vi] @ S_) @ R0.T, (N[vi] @ S_) @ R0.T, UV.reshape(-1, 2)[ix], flip(iv.reshape(-1, 3))
    o4 = np.argsort(-AW[vi], 1)[:, :4]; w4 = np.take_along_axis(AW[vi], o4, 1); w4[w4 < .01] = 0; w4 /= w4.sum(1, keepdims=True); o4[w4 == 0] = 0
    pos_ = {k: S_ @ x for k, x in POS.items()}; rot_ = {k: S_ @ x @ S_ for k, x in ROT.items()}
    buf = bytearray(); views, accs = [], []
    def add(a, typ, ct, target=None, mm=False):
        while len(buf) % 4: buf.append(0)
        b = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), **({'target': target} if target else {})}); buf.extend(b)
        accs.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': typ, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(accs) - 1
    f32 = lambda a: np.ascontiguousarray(a, '<f4'); vflip = lambda u: np.stack([u[:, 0], 1 - u[:, 1]], -1)
    def prim(v_, n_, u_v, f_, j_, w_, mat): return {'attributes': {'POSITION': add(f32(v_), 'VEC3', 5126, 34962, True), 'NORMAL': add(f32(n_), 'VEC3', 5126, 34962), 'TEXCOORD_0': add(f32(u_v), 'VEC2', 5126, 34962), 'JOINTS_0': add(np.ascontiguousarray(j_, 'u1'), 'VEC4', 5121, 34962), 'WEIGHTS_0': add(f32(w_), 'VEC4', 5126, 34962)}, 'indices': add(np.ascontiguousarray(f_.reshape(-1, 1), '<u2'), 'SCALAR', 5123, 34963), 'material': mat}
    side_ = 'r' if mir else 'l'
    ones = np.tile([1., 0, 0, 0], (len(sv), 1)); zj = np.zeros((len(sv), 4), int)
    meshes = [{'name': side_ + '_glove', 'primitives': [prim(gv, gn, vflip(gu), gf, o4, w4, 0)]}, {'name': side_ + '_sleeve', 'primitives': [prim(sv @ S_, sn @ S_, su, flip(sf), zj, ones, 1)]}]
    nodes, idx, ibm = [], {}, []
    for k in JO:
        p_ = PARENT[k]
        if k == 'Twist': t_, r_, g_ = np.zeros(3), np.eye(3), np.eye(3)
        elif k == 'Wrist': t_, r_, g_ = np.zeros(3), R0, R0
        else: rp = rot_[p_]; t_ = rp.T @ (pos_[k] - pos_[p_]); r_ = rp.T @ rot_[k]; g_ = R0 @ rot_[k]
        idx[k] = len(nodes); nodes.append({'name': k, 'translation': t_.tolist(), 'rotation': quat(r_).tolist()})
        m4 = np.eye(4); m4[:3, :3] = g_; m4[:3, 3] = R0 @ pos_[k]; ibm.append(np.linalg.inv(m4).T.ravel())
    for k in JO:
        if PARENT[k]: nodes[idx[PARENT[k]]].setdefault('children', []).append(idx[k])
    for i, x in enumerate(meshes): nodes.append({'name': x['name'], 'mesh': i, 'skin': 0})
    nodes.append({'name': 'Arm', 'children': [idx['Twist'], idx['Wrist'], len(JO), len(JO) + 1]})
    # finger tips for the grip solver, in the last joint's space
    tips = {f: (rot_[f + '3'].T @ (S_ @ TIP[f] - pos_[f + '3'])).round(5).tolist() for f in FING}
    g = {'asset': {'version': '2.0', 'generator': 'HOF build_fps_hands_v323', 'copyright': 'Hand anatomy: generic-hand, WebXR Input Profiles, (c) 2019 Amazon, MIT License. Glove, sleeve and textures: HOF.', 'extras': {'tips': tips}},
         'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'skins': [{'joints': [idx[k] for k in JO], 'inverseBindMatrices': add(f32(np.array(ibm)), 'MAT4', 5126)}],
         'materials': [{'name': 'mat_glove', 'pbrMetallicRoughness': {'baseColorFactor': [.1, .1, .1, 1], 'metallicFactor': 0, 'roughnessFactor': .8}}, {'name': 'mat_uniform', 'pbrMetallicRoughness': {'baseColorFactor': [.1, .1, .1, 1], 'metallicFactor': 0, 'roughnessFactor': .92}}], 'accessors': accs, 'bufferViews': views}
    while len(buf) % 4: buf.append(0)
    g['buffers'] = [{'byteLength': len(buf)}]; js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(js) + len(buf), len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
write(os.path.join(OUT, 'fps_arm_left_v323.glb'), False); write(os.path.join(OUT, 'fps_arm_right_v323.glb'), True)
print('written', OUT)
