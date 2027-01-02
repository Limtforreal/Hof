"""Attachment looks of the wheel weapons (v371): every plain scope, muzzle, grip, magazine and laser again, in the look of one weapon.
Since v434 from the real models of v433, whose own fine detail (normal map, light and dark) is carried into the new paint.
The shapes stay the same (sight lines, sockets and scaling still fit); a look adds its own ornaments and paints everything into one
512 px atlas, so a dressed attachment is one draw call where the plain one needs four to six. Lenses and reticles are kept as they are.
Run: <python with bpy, scipy, pillow, opencv> tools/kits_v371/kit.py <astral|hell|solstice|venom> [piece ...] [--out folder]"""
import io, json, math, os, struct, sys
import bpy, cv2
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); MODELS = os.path.join(ROOT, 'assets/models')
arg = sys.argv[1:]; OUT = arg.pop(arg.index('--out') + 1) if '--out' in arg else os.path.join(MODELS, 'attachments'); arg = [a for a in arg if a[0] != '-']; THEME = arg[0]; OUT = os.path.join(OUT, THEME + '_v434'); os.makedirs(OUT, exist_ok=True)
S = 512; TMP = os.environ.get('TMPDIR', '/tmp') + '/kit_' + THEME; os.makedirs(TMP, exist_ok=True)
MUZZLES, GRIPS, MAGS = ('monolithic', 'compensator', 'muzzle_brake'), ('vert_grip', 'stubby_grip', 'angled_grip', 'bipod'), ('ext_mag', 'drum_mag', 'fast_mag') if THEME != 'hell' else ('sn_ext', 'sn_drum', 'sn_fast')      # hell is a sniper rifle
OPTICS = {'optic_t3': .03243, 'optic_6x': .03558, 'optic_8x': .03769, 'optic_holo': .03946, 'optic_reflex': .0323}   # height of the line of sight
PIECES = ['att_' + n for n in MUZZLES + GRIPS + MAGS + ('peq_laser',)] + list(OPTICS) + ['mount_short', 'mount_long']
if THEME in ('hell', 'astral'): PIECES = [p for p in PIECES if p[:5] != 'mount']      # these two have a rail of their own
G = lambda p: Vector((p[0], -p[2], p[1]))        # game (right, up, back) -> Blender
rng = np.random.default_rng(371); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
_v = [(lambda n: (n - n.mean()) / n.std())(nd.gaussian_filter(rng.random((48, 48, 48)), 1.1, mode='wrap')) for _ in range(3)]
noise = lambda P, size, k=0: nd.map_coordinates(_v[k], (P / size * 3).T, order=1, mode='grid-wrap')
fbm = lambda P, size, k=0: (noise(P, size, k) + .55 * noise(P, size * .47, (k + 1) % 3) + .3 * noise(P, size * .21, (k + 2) % 3)) / 1.2


# ------------------------------------------------------------------ shapes
def new(name, V, F, role):
    m = bpy.data.meshes.new(name); m.from_pydata([G(v) for v in V], [], F); m.validate(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.materials.append(mat(role))
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); return o


def mat(name): return bpy.data.materials.get('hof_' + name) or bpy.data.materials.new('hof_' + name)


def tube(C, R, role, n=6, closed=False, flat=1.):
    """A round bar along the points C; `flat` squeezes it across its first normal."""
    C = np.array(C, float); R = np.broadcast_to(R, len(C)); V, F = [], []; ref = np.array([.31, .22, .92]); L = len(C)
    for i in range(L):
        d = C[(i + 1) % L if closed else min(i + 1, L - 1)] - C[(i - 1) % L if closed else max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-12
        a = ref - d * (ref @ d); a /= np.linalg.norm(a); ref = a; b = np.cross(d, a)
        V += [C[i] + max(R[i], 1e-5) * (math.cos(k * math.tau / n) * a * flat + math.sin(k * math.tau / n) * b) for k in range(n)]
        if i or closed: j = (i - 1) % L; F += [[j * n + k, j * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k] for k in range(n)]
    if not closed: F += [list(range(n))[::-1], [(L - 1) * n + k for k in range(n)]]
    return new(role, V, F, role)


def ball(c, r, role, n=8, k=(1, 1, 1)):
    rows = max(3, n // 2); V = [(c[0], c[1] + r * k[1], c[2])]; F = []
    for i in range(1, rows): t = math.pi * i / rows; V += [(c[0] + r * k[0] * math.sin(t) * math.cos(j * math.tau / n), c[1] + r * k[1] * math.cos(t), c[2] + r * k[2] * math.sin(t) * math.sin(j * math.tau / n)) for j in range(n)]
    V.append((c[0], c[1] - r * k[1], c[2])); e = len(V) - 1
    F += [[0, 1 + (j + 1) % n, 1 + j] for j in range(n)] + [[e, e - n + j, e - n + (j + 1) % n] for j in range(n)] + [[1 + i * n + j, 1 + i * n + (j + 1) % n, 1 + (i + 1) * n + (j + 1) % n, 1 + (i + 1) * n + j] for i in range(rows - 2) for j in range(n)]
    return new(role, V, F, role)


def star(c, axis, r, role, points=8, thick=.0011):
    """A raised star with long and short rays, lying on a face that looks along `axis`."""
    a = np.array(axis, float); a /= np.linalg.norm(a); u = np.cross(a, [0, 0, 1] if abs(a[2]) < .8 else [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(a, u); c = np.array(c, float); V = [c + a * thick, c - a * thick * .6]
    for i in range(points * 2): q = r * ((1 if i % 4 == 0 else .62) if i % 2 == 0 else .24); t = i * math.pi / points; V.append(c + (math.cos(t) * u + math.sin(t) * w) * q)
    n = points * 2; return new(role, V, [[0, 2 + i, 2 + (i + 1) % n] for i in range(n)] + [[1, 2 + (i + 1) % n, 2 + i] for i in range(n)], role)


class Skin:
    """Points on the outside of a piece, asked by the place along an axis and the angle round it (0 = up, or forward for upright pieces)."""
    def __init__(s, objs, upright=False, cy=0., cx=0.):
        V, F = [], []
        for o in objs: b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
        s.t = BVHTree.FromPolygons(V, F); s.up, s.cy, s.cx = upright, cy, cx; s.last = .012
    def frame(s, t, a, r): return np.array([s.cx + math.sin(a) * r, t, s.cy - math.cos(a) * r] if s.up else [s.cx + math.sin(a) * r, s.cy + math.cos(a) * r, t])
    def r(s, t, a):
        o, c = s.frame(t, a, .09), s.frame(t, a, 0); h = s.t.ray_cast(G(o), (G(c) - G(o)).normalized(), .0899)
        if h[0] is None: return s.last
        s.last = .09 - h[3]; return s.last
    def at(s, t, a, lift=0.): return s.frame(t, a, s.r(t, a) + lift)
    def widest(s, t, lift=0.): return max(s.r(t, k * math.tau / 16) for k in range(16)) + lift


def crust(sk, t0, t1, half, thick, role='ice', n=26, m=9, seed=1):
    """Snow lying along the top of a tube, thinning out towards its edges."""
    r = np.random.default_rng(seed); h = nd.gaussian_filter(r.random((n, m)), (1.1, .9)); h = (h - h.min()) / np.ptp(h); e = nd.gaussian_filter1d(r.random((n, 2)), 1.3, axis=0); e = (e - e.min()) / np.ptp(e); V, F = [], []
    for i in range(n):
        u = i / (n - 1); a0, a1 = -half * (.55 + .6 * e[i, 0]), half * (.55 + .6 * e[i, 1]); q = [sk.r(t0 + (t1 - t0) * u, a0 + (a1 - a0) * j / (m - 1)) for j in range(m)]
        for j in range(m): v = j / (m - 1); k = (min(1, 4.5 * min(u, 1 - u)) * min(1, 3.2 * min(v, 1 - v))) ** .5; V.append(sk.frame(t0 + (t1 - t0) * u, a0 + (a1 - a0) * v, max(q[j], nd.gaussian_filter1d(q, 1)[j]) - .0006 + thick * k * (.45 + .8 * h[i, j])))
    F = [[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(n - 1) for j in range(m - 1)]
    o = new(role, V, F, role)
    # an open sheet has no inside: point it away from the axis
    p = o.data.polygons[len(o.data.polygons) // 2]; c = p.center; axis = G(sk.frame((t0 + t1) / 2, 0, 0)); axis = Vector((axis.x, c.y, axis.z)) if not sk.up else Vector((axis.x, axis.y, c.z))
    if p.normal.dot(c - axis) < 0: o.data.flip_normals()
    return o


def orbit(c, r, tilt, turn, k=1., beads=2):
    """A light ring like the ones round the A5: one wide band, one thin one beside it, small stars on them."""
    n = 40; out = []; a, b = tilt, turn; X = np.array([math.cos(b), 0, -math.sin(b)]); N = np.array([math.sin(b) * math.sin(a), math.cos(a), math.cos(b) * math.sin(a)]); Y = np.cross(N, X); c = np.array(c, float); P = lambda t, q: c + q * (math.cos(t) * X + math.sin(t) * Y)
    for q, w in ((r, .00085), (r * 1.09, .00035)): out.append(tube([P(i * math.tau / n, q) for i in range(n)], [w * k * (.45 + .55 * abs(math.sin(i * math.pi / n + .6))) for i in range(n)], 'ring', 5, True))
    return out + [ball(P(1.1 + i * 2.4, r * (1 if i % 2 else 1.09)), .0017 * k, 'gem', 6) for i in range(beads)]


def helix(sk, t0, t1, turns, bulbs, lift=.0010):
    """The light string of the base gun: a green wire with warm bulbs."""
    n = int(turns * 26); q = [(t0 + (t1 - t0) * i / n, .7 + turns * math.tau * i / n) for i in range(n + 1)]; out = [tube([sk.at(t, a, lift) for t, a in q], .00065, 'wire', 5)]
    for i in range(bulbs): t, a = q[int((i + .5) / bulbs * n)]; out += [ball(sk.at(t, a, lift + .0014), .0019, 'bulb', 8), ball(sk.at(t, a, lift), .0013, 'gold', 6)]
    return out


def icicles(sk, t0, t1, n, length, seed=3):
    r = np.random.default_rng(seed); out = []
    for i in range(n): t = t0 + (t1 - t0) * (i + .5 + .4 * (r.random() - .5)) / n; a = math.pi + .5 * (r.random() - .5); b = sk.at(t, a, -.0008); l = length * (.45 + .55 * r.random()); out.append(tube([b, b - [0, l * .5, 0], b - [0, l, 0]], [.0017, .0010, 0], 'ice', 6))
    return out


def rib(sk, t, lean, w=.0021, lift=.0006, a0=.12, a1=2.75, n=13):
    """A pair of ribs from the spine on top, round the piece, open below."""
    return [tube([sk.at(t + lean * (i / (n - 1)) ** 1.5, m * (a0 + (a1 - a0) * i / (n - 1)), lift + .0011 * math.sin(math.pi * i / (n - 1))) for i in range(n)], [w * (1 - .72 * (i / (n - 1)) ** 1.6) * (1.25 if i == 0 else 1) for i in range(n)], 'bone', 7) for m in (1, -1)]


def spine(sk, t0, t1, n, r=.0026, a=0.):
    return [ball(sk.at(t0 + (t1 - t0) * i / (n - 1), a, .0006), r, 'bone', 8, (1.05, .85, .62) if not sk.up else (1.05, .62, .85)) for i in range(n)] + [tube([sk.at(t0 + (t1 - t0) * i / 12, a, .0002) for i in range(13)], .0015, 'bone', 6)]


def claws(sk, t0, t1, n, w=.0024, skip=()):
    """Bone fingers that hold a tube from behind; the tips come off its rim."""
    return [tube([sk.at(t0 + (t1 - t0) * u, a + .12 * math.sin(u * 3), l) for u, l in ((0, .0002), (.3, .0016), (.6, .0012), (.85, .0014), (1, .0006))], [w * .8, w * 1.1, w * .8, w * .6, 0], 'bone', 7) for i in range(n) for a in [(i + .5) * math.tau / n] if i not in skip]


def band(sk, t, w, role, lift=.0003, n=32): return tube([sk.at(t, i * math.tau / n, lift) for i in range(n)], w, role, 6, True)


def chip(c, out, size, seed):
    """A splinter of the gun's broken stone: a cut, flat-sided slab that stands off the surface. `out`: away from the piece."""
    r = np.random.default_rng(seed); n = 6; a = np.array(out, float); a /= np.linalg.norm(a); u = np.array([0, 0, 1.]) if abs(a[2]) < .8 else np.array([0, 1., 0]); u = u - a * (a @ u); u /= np.linalg.norm(u); w = np.cross(a, u); c = np.array(c, float); V = []
    for h, k in ((-.16, .62), (.06, 1.), (.34, .48)):
        for i in range(n): t = (i + .5 * r.random()) * math.tau / n; q = size * k * (.78 + .44 * r.random()); V.append(c + a * h * size * (.8 + .5 * r.random()) + u * math.cos(t) * q * 1.45 + w * math.sin(t) * q * .85)
    o = new('rock', V, [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in (0, 1) for i in range(n)] + [list(range(n))[::-1], [2 * n + i for i in range(n)]], 'rock'); o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons)); return o


def shell(sk, t0, t1, rows, size, seed=1, lift=.0012, arc=math.tau, a0=0.):
    """Broken stone all round a piece, laid like bricks, light between them."""
    r = np.random.default_rng(seed); out = []; cols = max(3, round(arc * np.median([sk.r((t0 + t1) / 2, a0 + k * arc / 8) for k in range(8)]) / (size * 2.15)))
    for i in range(rows):
        for j in range(cols):
            t = t0 + (t1 - t0) * (i + .5 + .25 * (r.random() - .5)) / rows; a = a0 + (j + (i % 2) * .5 + .2 * (r.random() - .5)) * arc / cols; p, q = sk.at(t, a, lift + .0012 * r.random()), sk.frame(t, a, 0); out.append(chip(p, p - q, size * (.78 + .4 * r.random()), int(r.integers(1e6))))
    return out


def eye(c, axis, r, tilt=.22):
    """The black hole of the gun, as a badge: a black lens, its ring of light and the disc that crosses it."""
    a = np.array(axis, float); a /= np.linalg.norm(a); u = np.array([0, 0, 1.]) if abs(a[2]) < .8 else np.array([0, 1., 0]); w = np.cross(a, u); c = np.array(c, float); n = 28; P = lambda t, q, h=0: c + a * h + (math.cos(t) * u + math.sin(t) * w) * q
    x = math.cos(tilt) * u + math.sin(tilt) * w; y = np.cross(a, x); k = np.linspace(-1, 1, 15)
    return [new('inner', [P(i * math.tau / n, r * .96, .0007) for i in range(n)] + [P(i * math.tau / n, r, -.0006) for i in range(n)], [list(range(n))] + [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)], 'inner'), tube([P(i * math.tau / n, r, .0007) for i in range(n)], [.085 * r * (1 + .35 * math.sin(i * math.tau / n + 1)) for i in range(n)], 'ring', 6, True), tube([c + a * (.0011 + .0004 * (1 - s * s)) + x * s * r * 2.0 - y * r * .26 * (1 - s * s) for s in k], [max(.13 * r * (1 - s * s) ** .9, 1e-5) for s in k], 'ring', 6)]


def dress(name, objs):
    k = name.replace('att_', ''); o = []; T = THEME
    if k in MUZZLES:
        sk = Skin(objs); a, b = {'monolithic': (-.036, -.152), 'compensator': (-.010, -.046), 'muzzle_brake': (-.014, -.084)}[k]; big = k == 'monolithic'; m = (a + b) / 2
        if T == 'astral': o += orbit((0, 0, m + (.022 if big else .004)), sk.widest(m, .0065), .95, .35, 1 if big else .75) + (orbit((0, 0, m - .034), sk.widest(m, .0052), -.85, -.4, .8, 1) if big else []) + [band(sk, a, .0008, 'ring'), band(sk, b, .0008, 'ring')]
        if T == 'hell':
            n = 7 if big else 4; o += spine(sk, a, b, n * 2 - 1, .0026 if big else .0019)
            for i in range(n): o += rib(sk, a + (b - a) * (i + .2) / n, -.007 if big else -.004, .0021 if big else .0015)
            o += claws(sk, b + .012, b - .010, 5, .0021 if big else .0016) if big else []
        if T == 'venom': o += shell(sk, a - .012 if big else a - .004, b + (.018 if big else .010), 6 if big else 3, .0105 if big else .0080, 4, .0006) + [band(sk, a, .0009, 'ring'), band(sk, b, .0009, 'ring')]
        if T == 'solstice': o += [crust(sk, a - .004, b + (.03 if big else .02), .85, .0026 if big else .0018), band(sk, a, .0011, 'gold'), band(sk, b, .0011, 'gold')] + helix(sk, a - .006, b + .006, 3.4 if big else 1.8, 8 if big else 4) + icicles(sk, b + .004, b + (.05 if big else .025), 5 if big else 3, .010 if big else .007)
    elif k in ('vert_grip', 'stubby_grip'):
        sk = Skin(objs, True); a, b = (-.024, -.090) if k == 'vert_grip' else (-.014, -.050); end = min(v[1] for v in verts(objs)); c = (0, end - .0004, 0)
        if T == 'astral': o += [band(sk, a, .0009, 'ring'), band(sk, b, .0009, 'ring'), ball(c, .0048, 'gem', 10, (1, .55, 1))] + orbit((0, end + .007, 0), sk.widest(b, .005), .25, .3, .75, 1)
        if T == 'hell': o += spine(sk, a, b, 9 if k == 'vert_grip' else 6, .0022) + claws(sk, end + .018, end - .001, 5, .0023) + [band(sk, a + .001, .0016, 'bone')]
        if T == 'venom': o += shell(sk, b + (.030 if k == 'vert_grip' else .016), b - .002, 2, .0085, 6, .0004) + [band(sk, a, .0009, 'ring'), band(sk, end + .004, .0009, 'ring')] + eye((0, end + .0002, 0), (0, -1, 0), .0062)
        if T == 'solstice': o += [band(sk, a, .0012, 'gold'), band(sk, b, .0012, 'gold'), star(c, (0, -1, 0), .010, 'gold')] + helix(sk, a - .006, b + .006, 1.6, 3, .0005)
    elif k == 'angled_grip':
        # ornaments sit in the middle of its widest solid part, never in the open arch
        sk = Skin(objs); P = verts(objs); side = lambda y, z: (lambda h: None if h[0] is None or h[0].x < .002 else h[0].x)(sk.t.ray_cast(G((.09, y, z)), G((-1, 0, 0)), .0899))
        ys, zs = (np.arange(a, b, .0008) for a, b in zip(P.min(0)[1:], P.max(0)[1:])); solid = np.pad([[side(y, z) is not None for z in zs] for y in ys], 1); i, j = np.unravel_index(nd.distance_transform_edt(solid).argmax(), solid.shape); y, z = ys[i - 1], zs[j - 1]; w = side(y, z)
        if T == 'astral': o += [star((s * w, y, z), (s, 0, 0), .006, 'gem', 4, .0008) for s in (1, -1)]
        if T == 'hell': sk = Skin(objs, cy=y); o += [x for i in range(3) for x in rib(sk, z + .006 * (i - 1), -.002, .0014, .0004, .9, 2.3, 8)]
        if T == 'venom': o += [q for s in (1, -1) for q in eye((s * w, y, z), (s, 0, 0), .0046)] + [chip((s * (side(a, b) + .0004), a, b), (s, 0, 0), .0042, t * 7 + (s > 0)) for s in (1, -1) for t in range(12) for a, b in [(y + .011 * math.sin(t * 2.4), z + (.010 + .003 * t) * math.cos(t * 2.4))] if side(a, b)]
        if T == 'solstice': o += [star((s * w, y, z), (s, 0, 0), .0075, 'gold') for s in (1, -1)]
    elif k in MAGS:
        P = verts(objs); mid = lambda q: (q[:, 2].min() + q[:, 2].max()) / 2; Q = np.concatenate([p + (q - p) * np.linspace(0, 1, 60)[:, None] for o in objs for V in [verts([o])] for e in o.data.edges for p, q in [V[list(e.vertices)]]]); row = lambda y: Q[abs(Q[:, 1] - y) < .01]; w = lambda y: P[abs(P[:, 1] - y) < .02][:, 0].max(); end = P[:, 1].min(); drum = 'drum' in k; sk = Skin(objs, True); y = end * (.62 if drum else .5); zc = P[abs(P[:, 1] - y) < .02][:, 2]; zc = (zc.min() + zc.max()) / 2; sk.cy = zc
        if T == 'astral': o += orbit((0, end * .72, mid(row(end * .72))), np.ptp(row(end * .72)[:, 2]) / 2 + .008, .35, .5, .95) + ([] if drum else orbit((0, end * .34, mid(row(end * .34))), np.ptp(row(end * .34)[:, 2]) / 2 + .006, -.3, .2, .7, 1)) + [star((s * (w(y) + .0002), y, zc), (s, 0, 0), .010, 'gem', 4, .0009) for s in (1, -1)]
        if T == 'hell': o += spine(sk, end * (.30 if drum else .22), end * .93, 9 if drum else 13, .0024) + claws(sk, end + .018, end - .001, 6, .0022) + ([] if drum else [x for i in range(4) for x in rib(sk, end * (.30 + .15 * i), -.004, .0016, .0005, .5, 2.6, 10)])
        if T == 'venom': o += [q for s in (1, -1) for q in eye((s * (w(y) + .0002), y, zc), (s, 0, 0), .0105 if not drum else .0135)] + shell(sk, end * (.80 if not drum else .86), end * .99, 2, .0085, 9, .0003)
        if T == 'solstice': o += [star((s * (w(y) + .0004), y, zc), (s, 0, 0), .013, 'gold') for s in (1, -1)] + [band(sk, end * .9, .0011, 'gold'), crust(sk, end * .93, end * .72, 2.6, .0026, 'ice', 12, 20, 5)]
    elif k in OPTICS:
        cy = OPTICS[k]; P = verts(objs)
        if k in ('optic_holo', 'optic_reflex'):
            sk = Skin(objs, cy=cy); top = P[P[:, 1] > P[:, 1].max() - .002]; z = top[:, 2].mean()   # the frame of the window, not the foot under it
            sides = []
            for m in (1, -1):
                h = sk.t.ray_cast(G((m * .09, cy * .28, 0)), G((-m, 0, 0)), .0899)
                if h[0] is not None: sides.append((h[0].x, m))
            if T == 'astral': o += [star((x, cy * .28, 0), (m, 0, 0), .0055, 'gem', 4, .0008) for x, m in sides]
            if T == 'hell': o += [tube([sk.at(z, m * (.15 + 1.75 * i / 13), .0002) for i in range(14)], [.0017 - .0009 * i / 13 for i in range(14)], 'bone', 7) for m in (1, -1)] + [ball(sk.at(z, 0, .0004), .0027, 'bone', 8, (1.2, .8, 1))]
            if T == 'venom': o += [q for x, m in sides for q in eye((x, cy * .28, 0), (m, 0, 0), .0052)] + [chip(sk.at(z, a, .0004), sk.at(z, a) - sk.frame(z, a, 0), .0046, 31 + i) for i, a in enumerate((-1.5, -1.05, -.62, .62, 1.05, 1.5))]
            if T == 'solstice': o += [star((x, cy * .28, 0), (m, 0, 0), .0075, 'gold') for x, m in sides] + [crust(sk, max(z - .006, top[:, 2].min() + .0004), min(z + .006, top[:, 2].max() - .0004), .62, .0016, 'ice', 8, 14, 4)]
        else:
            sk = Skin(objs, cy=cy); f, m, b = {'optic_t3': (-.090, -.062, .064), 'optic_6x': (P[:, 2].min() + .004, P[:, 2].min() + .034, P[:, 2].max() - .008), 'optic_8x': (P[:, 2].min() + .004, P[:, 2].min() + .042, P[:, 2].max() - .008)}[k]; big = k != 'optic_t3'
            if T == 'astral': o += orbit((0, cy, m), sk.widest(m, .0050), .95, .3, .85) + [band(sk, f + .001, .0008, 'ring'), band(sk, b, .0007, 'ring')]
            if T == 'hell': o += claws(sk, m + .006, f - .001, 7, .0021 if big else .0017) + [x for i in range(4 if big else 3) for x in rib(sk, m + (.016 if big else .012) + i * (.010 if big else .0075), -.003, .0015, .0004, .15, 2.2, 10)] + claws(sk, b - .016, b + .003, 6, .0015)
            if T == 'venom': o += shell(sk, f + .006, m + (.012 if big else .004), 3, .0078 if big else .0066, 12, .0004) + shell(sk, b - .012, b - .002, 1, .0066, 13, .0003) + [band(sk, f + .001, .0008, 'ring'), band(sk, b, .0007, 'ring')]
            if T == 'solstice': o += [crust(sk, f + .002, m + (.02 if big else .012), .95, .0024), crust(sk, b - .014, b, .8, .0016, 'ice', 10, 9, 7), band(sk, f + .001, .0010, 'gold'), band(sk, b, .0009, 'gold')] + helix(sk, m + .012, f + .006, 1.7, 5) + icicles(sk, f + .003, m, 4, .006)
    elif k == 'bipod' or k == 'peq_laser':
        P = verts(objs); w = P[:, 0].max(); q = P[P[:, 0] > w - .004].mean(0)
        if T == 'venom': o += eye((w, q[1], q[2]), (1, 0, 0), .0042 if k == 'bipod' else .0058)
        elif T != 'hell': o += [star((w, q[1], q[2]), (1, 0, 0), .0050 if T == 'astral' else .0065, 'gem' if T == 'astral' else 'gold', 4 if T == 'astral' else 8, .0008)]
        elif k == 'peq_laser': sk = Skin(objs, cy=.002, cx=.0105); o += [x for i in range(4) for x in rib(sk, .026 - i * .014, -.004, .0016, .0004, .2, 2.4, 10)]
        if k == 'peq_laser' and T == 'solstice': sk = Skin(objs, cy=.002, cx=.0105); o += [crust(sk, .030, -.034, .55, .0018, 'ice', 16, 8, 9)]
    return o


def verts(objs): return np.array([(p.x, p.z, -p.y) for o in objs for v in o.data.vertices for p in [o.matrix_world @ v.co]])


# ------------------------------------------------------------------ paint
def texture(path): return np.asarray(Image.open(os.path.join(ROOT, path)).convert('RGBA')).astype(np.float32) / 255


def look_up(t, u, v): h, w = t.shape[:2]; return np.stack([nd.map_coordinates(t[..., i], [(v % 1) * h, (u % 1) * w], order=1, mode='grid-wrap') for i in range(t.shape[2])], -1)


def three(t, P, N, k):
    """The same three-way projection the game's paint uses, so pieces and gun share one pattern."""
    w = abs(N) ** 4; w /= w.sum(1, keepdims=True); return look_up(t, P[:, 2] * k, P[:, 1] * k) * w[:, :1] + look_up(t, P[:, 0] * k, P[:, 2] * k) * w[:, 1:2] + look_up(t, P[:, 0] * k, P[:, 1] * k) * w[:, 2:]


def scrolls():
    """One repeat of a gold vine, drawn: a wave, a curl and leaves at every turn, a fine line on both sides."""
    W, H = 768, 384; im = np.zeros((H, W * 3), np.uint8); L = lambda p, w: cv2.polylines(im, [np.round(np.array(p) * 16).astype(np.int32)], False, 255, w, cv2.LINE_AA, 4)
    x = np.linspace(0, W * 3, 600); y = H / 2 + 62 * np.sin(x / W * math.tau); L(np.stack([x, y], 1), 13)
    for i in range(-1, 8):
        s = 1 if i % 2 else -1; cx, cy = (i + .25) * W / 2, H / 2 + s * 8; t = np.linspace(0, 2.15 * math.tau, 90); r = 74 * (1 - t / t[-1] * .86); q = np.stack([cx + r * np.cos(t * s + 1.9 * s), cy + r * np.sin(t * s + 1.9 * s)], 1); L(q, 11); cv2.circle(im, (int(q[-1][0]), int(q[-1][1])), 14, 255, -1, cv2.LINE_AA)
        for dx, a in ((-105, 38), (-70, -30), (92, 145), (128, -148)): px, py = cx + dx, H / 2 + 62 * math.sin((cx + dx) / W * math.tau); a = math.radians(a); cv2.ellipse(im, (int(px + 32 * math.cos(a)), int(py + 32 * math.sin(a))), (36, 13), math.degrees(a), 0, 360, 255, -1, cv2.LINE_AA)
    im = im[:, W:2 * W].copy(); im[14:22] = 255; im[-22:-14] = 255; return cv2.GaussianBlur(im, (0, 0), 1.2).astype(np.float32)[..., None] / 255


def paint(P, N, role, ao, edge, kind):
    n = len(P); col = np.zeros((n, 3)); glow = np.zeros((n, 3)); ro = np.full(n, .5); me = np.zeros(n); h = np.zeros(n); R = lambda *a: np.isin(role, a); L = lambda c: np.array(c)
    body, metal = R('frame', 'furniture', 'mag', 'grip'), R('steel'); trim = R('accent', 'bright'); fine = noise(P, .0012, 1) * .5 + noise(P, .0035, 2) * .5; rim = 1 - st(.00012, .00065, edge)
    if THEME == 'astral':
        t = texture('assets/textures/camos370/astral.webp'); s = three(t, P + [.031, .017, .043], N, 6.5); sky, line = s[:, :3], s[:, 3]; g = (sky @ [.3, .59, .11])[:, None]; sky = np.clip(g + (sky - g) * 1.15, 0, 1); cloud = fbm(P, .03)[:, None]; sky = np.clip(sky * (.95 + .22 * cloud) + [.030, .010, .055], 0, 1)
        for m, c, r, k in ((body, sky, .34, .4), (metal, sky * .30 + [.045, .040, .085], .36, .8), (trim, sky * .35 + [.42, .34, .74], .24, 1.), (R('rubber'), sky * .22 + [.030, .024, .048], .72, 0.)): col[m] = c[m] if np.ndim(c) == 2 else c; ro[m] = r; me[m] = k
        glow = sky ** 1.6 * (.10 + .75 * line[:, None]) * (body * 1. + metal * .3)[:, None] + trim[:, None] * L([.10, .07, .22]); e = rim * (body | metal); col = mix(col, [.62, .52, .95], e * .55); glow += e[:, None] * L([.10, .07, .24]); h -= line * body * .00006
        m = R('ring'); q = .5 + .5 * np.sin(P[:, 1] * 95 + P[:, 2] * 40 + P[:, 0] * 130); c = mix([.62, .36, 1.], [.30, .72, 1.], q); col[m] = c[m] * .5; glow[m] = c[m]; ro[m] = .4
        m = R('gem'); glow[m] = [.62, .80, 1.]; col[m] = [.6, .7, .9]; ro[m] = .2
    if THEME == 'hell':
        lo, hi = P.min(0) - .02, P.max(0) + .02; c = .0105; q = np.stack(np.meshgrid(*[np.arange(a, b, c) for a, b in zip(lo, hi)], indexing='ij'), -1).reshape(-1, 3); q = q + np.random.default_rng(9).uniform(-.45, .45, q.shape) * c
        W = P * [1, 1, .5] + .0019 * np.stack([noise(P, .010, i) for i in range(3)], 1) + .0006 * np.stack([noise(P, .0032, i) for i in range(3)], 1); d = cKDTree(q * [1, 1, .5]).query(W, k=2)[0]; d = d[:, 1] - d[:, 0]; open_ = st(-.15, 1.1, fbm(P, .026, 1) + .25 * noise(P, .004, 2)); crack = (1 - st(.00004, .00030 + .0011 * open_, d)) * st(.02, .4, open_); halo = (1 - st(.0003, .0040, d)) * (.35 + .65 * open_)
        grain = noise(P * [1, 1, .22], .0016, 2); tone = np.clip(.50 + .20 * fbm(P, .016) + .11 * grain, 0, 1); bone = mix([.115, .070, .045], [.60, .45, .29], tone); bone = mix(bone, [.045, .024, .016], np.clip(halo * .9 + .5 * st(.3, 1.3, fbm(P, .02, 2)), 0, 1)); rust = st(.35, 1.4, fbm(P, .006, 2))
        iron = mix([.070, .066, .064], [.21, .085, .035], rust * .75) * (1 + .12 * fine[:, None])
        for m, cc, r, k in ((body, bone, .66, 0.), (metal, iron, .42, .85), (trim, iron * 1.5 + [.05, .02, 0], .34, 1.), (R('rubber'), L([.030, .024, .022]) * (1 + .3 * fine[:, None]), .85, 0.)): col[m] = cc[m]; ro[m] = r; me[m] = k
        fire = mix([.55, .035, .002], [1., .40, .06], st(.45, 1., crack) * (.35 + .65 * open_)); amt = np.where(body, crack, np.where(metal, crack * .55, np.where(R('rubber'), crack * .4, 0))); col = mix(col, fire * .5, amt); glow = fire * amt[:, None] + (halo * open_ * body * .13)[:, None] * L([1., .22, .03]) + (trim * (.16 + .10 * np.clip(fine, -1, 1)))[:, None] * L([1., .26, .04]); h = -.00030 * amt - .00012 * halo + .00005 * grain * body
        col = mix(col, [.74, .60, .42], rim * body * .55); col = mix(col, [.34, .31, .29], rim * metal * .7)
        m = R('bone'); t = np.clip(.62 + .16 * fbm(P, .007) + .12 * grain - .75 * (1 - st(.35, .95, ao)), 0, 1); col[m] = mix([.13, .070, .038], [.72, .57, .38], t)[m]; ro[m] = .52; h[m] = (.00006 * grain)[m]; glow[m] = ((1 - st(.25, .75, ao))[:, None] * L([.34, .07, .008]))[m]
    if THEME == 'venom':
        # the gun's own surface: black metal, grooves that run towards the light, cracks with a white heart and green light beside them
        lo, hi = P.min(0) - .02, P.max(0) + .02; c = .0125; q = np.stack(np.meshgrid(*[np.arange(a, b, c) for a, b in zip(lo, hi)], indexing='ij'), -1).reshape(-1, 3); q = q + np.random.default_rng(5).uniform(-.48, .48, q.shape) * c
        W = P * [1, 1, .62] + .0024 * np.stack([noise(P, .012, i) for i in range(3)], 1) + .0008 * np.stack([noise(P, .0034, i) for i in range(3)], 1); d = cKDTree(q * [1, 1, .62]).query(W, k=2)[0]; d = d[:, 1] - d[:, 0]; lit = st(.05, 1.0, fbm(P, .030, 1) + .3 * noise(P, .005, 2)); cut = 1 - st(.00005, .00045, d); crack = (1 - st(.00005, .00055 + .0010 * lit, d)) * st(.05, .45, lit); halo = (1 - st(.0002, .0052, d)) * lit
        g = fbm(P * [1, 1, .55] + .004 * np.stack([noise(P, .018, i) for i in range(3)], 1), .010, 2); groove = 1 - st(.0, .22, abs(g)); ridge = st(.10, .30, abs(g)) * (1 - st(.30, .75, abs(g))); wear = np.clip(.5 + .22 * fine + .3 * fbm(P, .013), 0, 1)
        steel = L([.15, .162, .176]) * (.55 + .9 * wear)[:, None]; steel = steel * (1 - .72 * groove * body - .5 * cut)[:, None] + (ridge * body * .16)[:, None] * L([.9, 1., 1.06])
        for m, cc, r, k in ((body, steel, .34, .94), (metal, steel * .75, .30, .95), (trim, steel * 1.9 + .03, .26, 1.), (R('rubber'), L([.016, .019, .018]) * (1 + .4 * fine[:, None]), .82, 0.)): col[m] = cc[m]; ro[m] = r; me[m] = k
        ro = ro + .22 * groove * body; fire = mix([.02, .42, .10], [.62, 1., .66], st(.45, 1., crack) * (.25 + .75 * lit)); amt = np.where(body, crack, np.where(metal, crack * .85, np.where(R('rubber'), crack * .5, 0))); col = mix(col, [0, .02, .005], amt); me = me * (1 - amt); glow = fire * amt[:, None] + (halo * (1 - amt) * (body * .30 + metal * .24 + R('rubber') * .10))[:, None] * L([.10, 1., .30]) + (trim * .05)[:, None] * L([.1, 1., .3])
        if kind != 'box': glow += (((1 - st(.25, .78, ao)) * st(.0, .5, ao + .3) * (body | metal)) * (STONE * .85))[:, None] * mix([.05, .62, .18], [.45, 1., .45], np.clip(.5 + .5 * noise(P, .009), 0, 1))      # light between the stones
        violet = st(.5, 1.4, fbm(P, .02, 0)) * body * (1 - amt); col += violet[:, None] * L([.030, .010, .060]); h = -.00034 * amt - .00012 * cut - .00022 * groove * body + .00003 * fine; col = mix(col, [.46, .50, .52], rim * (body | metal) * .75)
        m = R('rock'); up = np.clip(.42 + .62 * N[:, 1], .12, 1); s_ = np.clip(.55 + .25 * fbm(P, .004, 1) + .12 * fine, 0, 1); col[m] = (mix([.022, .026, .030], [.155, .170, .185], s_ * up))[m]; ro[m] = .58; me[m] = .25; h[m] = (.00010 * fbm(P, .0022, 2))[m]; low = 1 - st(.30, .92, ao); glow[m] = (low[:, None] * L([.015, .17, .05]))[m]; col = mix(col, [.40, .44, .46], rim * m * .55)
        m = R('ring'); glow[m] = mix([.18, .95, .36], [.72, 1., .76], np.clip(.5 + .5 * noise(P, .006), 0, 1))[m]; col[m] = [.02, .05, .03]; ro[m] = .5
    if THEME == 'solstice':
        v = VINE; k = 1 / .030; round_ = kind in ('muzzle', 'scope', 'grip')
        if round_:
            up = kind == 'grip'; y = P[:, 1] - (OPTICS.get(NAME, 0) if not up else 0); a = np.arctan2(P[:, 0], -P[:, 2] if up else y); r = np.hypot(P[:, 0], P[:, 2] if up else y); t = P[:, 1] if up else P[:, 2]; rr = np.median(r[body]) if body.any() else .015; vine = look_up(v, t * k, a / math.tau * max(2, round(math.tau * rr / .015)))[:, 0] * st(.55, .8, abs(np.where(up, N[:, 0] * np.sin(a) - N[:, 2] * np.cos(a), N[:, 0] * np.sin(a) + N[:, 1] * np.cos(a))))
        elif kind == 'mag': vine = np.where(abs(N[:, 0]) > .7, look_up(v[30:-30], P[:, 1] / .046, P[:, 2] / .0235 + .5)[:, 0], 0)
        else: vine = np.where(abs(N[:, 0]) > .7, look_up(v, P[:, 2] * k, P[:, 1] / .015)[:, 0], np.where(abs(N[:, 1]) > .7, look_up(v, P[:, 2] * k, P[:, 0] / .015)[:, 0], 0))
        red, green = L([.36, .012, .022]) * (1 + .10 * fine[:, None]), L([.014, .105, .050]) * (1 + .12 * fine[:, None]); grain = noise(P * ([1, .12, 1] if kind == 'grip' else [1, 1, .12]), .0016); wood = mix([.095, .036, .016], [.27, .118, .052], np.clip(.5 + .28 * grain + .2 * fbm(P, .01), 0, 1)); gold = L([.83, .56, .20]) * (1 + .10 * fine[:, None])
        first = green if kind in ('mag', 'grip', 'under') else red; plain = kind == 'muzzle' and R('frame').mean() < .2
        for m, cc, r, q in ((R('frame', 'furniture', 'mag'), first, .30, .25), (metal, red if first is green or plain else green, .32, .3), (R('grip', 'rubber'), wood, .48, 0.), (trim, gold, .27, 1.)): col[m] = cc[m]; ro[m] = r; me[m] = q
        body = body | (metal & plain); g = np.maximum(vine * (R('frame', 'furniture', 'mag') | (metal & plain)) * .95, rim * (body | metal | R('rubber')) * .9); col = mix(col, gold, g); ro = ro * (1 - g) + .29 * g; me = me * (1 - g) + g; h = .00016 * vine * body + .00004 * grain * R('grip', 'rubber')
        z = (P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2]); low = (P[:, 1] - P[:, 1].min()) / np.ptp(P[:, 1]); wet = fbm(P, .011, 1); f = {'mag': 1 - st(.10, .40, low + wet * .07), 'grip': (1 - st(.04, .22, low + wet * .05)) * .8}.get(kind, st(.35, 1.25, N[:, 1] * 1.1 + wet * .45 - z * .35)) * (body | metal | trim | R('rubber'))
        snow = mix([.40, .60, .70], [.86, .94, .98], np.clip(.55 + .4 * fbm(P, .003, 2), 0, 1)); col = mix(col, snow, f * .82); ro = ro * (1 - f) + .38 * f; me *= 1 - f; h += f * .00012 * noise(P, .0022, 1)
        m = R('ice'); t = np.clip(.5 + .33 * fbm(P, .005, 1), 0, 1); col[m] = mix([.36, .62, .74], [.90, .97, 1.], t)[m]; ro[m] = .20; h[m] = (.00022 * noise(P, .003))[m]; glow[m] = (mix([.03, .09, .13], [.10, .15, .17], t))[m]
        m = R('gold'); col[m] = gold[m]; ro[m] = .25; me[m] = 1; m = R('wire'); col[m] = [.05, .12, .05]; ro[m] = .5; m = R('bulb'); col[m] = [1., .78, .42]; glow[m] = [1., .66, .26]; ro[m] = .2
    m = R('inner'); col[m] = [.012, .012, .014]; glow[m] = 0; ro[m] = .92; me[m] = 0; h[m] = 0
    col *= (.42 + .58 * ao)[:, None] * (1 + .10 * rim)[:, None]
    return np.clip(col, 0, 1), np.clip(glow, 0, 1), np.clip(ro + .05 * fine, .12, 1), np.clip(me, 0, 1), h


def bake(o, kind):
    """One texel at a time: where it lies on the piece, which way it looks, how open it is and how far the next sharp edge is."""
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers['atlas'].data; roles = [m.name[4:].split()[0].split('.')[0] for m in me.materials]
    pos = np.zeros((S, S, 3)); nor = np.zeros((S, S, 3)); rol = np.full((S, S), -1); size = np.full((S, S), 1e-4); CN = np.zeros(len(me.loops) * 3); me.corner_normals.foreach_get('vector', CN); CN = CN.reshape(-1, 3); game = lambda q: np.stack([q[..., 0], q[..., 2], -q[..., 1]], -1); V = game(np.array([v.co for v in me.vertices])); CN = game(CN)
    src = me.uv_layers.get('src'); which = [int(m.name.split()[1][1:].split('.')[0]) if ' s' in m.name else -1 for m in me.materials]; suv = np.zeros((S, S, 2)); sid = np.full((S, S), -1); turn = np.zeros((S, S, 2, 2)); unit = lambda a: a / (np.linalg.norm(a) + 1e-12)
    def frame(A, u):      # which way the picture's right and up run over the triangle
        (a, b), (c, d) = u[1] - u[0], u[2] - u[0]; k = a * d - b * c; k = k if abs(k) > 1e-12 else 1e-12; e, f = A[1] - A[0], A[2] - A[0]; return np.stack([unit((d * e - b * f) / k), unit((a * f - c * e) / k)])
    for t in me.loop_triangles:
        q = np.array([uv[i].uv for i in t.loops]) * S; q[:, 1] = S - q[:, 1]; A = V[list(t.vertices)]; B = CN[list(t.loops)]; lo = np.maximum(np.floor(q.min(0) - 1), 0).astype(int); hi = np.minimum(np.ceil(q.max(0) + 1), S).astype(int); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
        if abs(d) < 1e-9 or (hi <= lo).any(): continue
        y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]] + .5; b1 = ((x - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (y - q[0, 1])) / d; b2 = ((q[1, 0] - q[0, 0]) * (y - q[0, 1]) - (x - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; b0 = 1 - b1 - b2; tol = -.75 / max(math.sqrt(abs(d)), 1.5); m = (b0 >= tol) & (b1 >= tol) & (b2 >= tol)
        if not m.any(): continue
        W = np.clip(np.stack([b0[m], b1[m], b2[m]], 1), 0, 1); W /= W.sum(1, keepdims=True); s = np.s_[lo[1]:hi[1], lo[0]:hi[0]]
        if which[t.material_index] >= 0: su = np.array([src.data[i].uv for i in t.loops]); suv[s][m] = W @ su; sid[s][m] = which[t.material_index]; turn[s][m] = frame(A, np.array([uv[i].uv for i in t.loops])) @ frame(A, su).T
        pos[s][m] = W @ A; nor[s][m] = W @ B; rol[s][m] = t.material_index; size[s][m] = math.sqrt(np.linalg.norm(np.cross(A[1] - A[0], A[2] - A[0])) / abs(d))
    has = rol >= 0; ao = occlusion(o)[has]; P, N = pos[has], nor[has]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; role = np.array(roles)[rol[has]]
    # edges that stand out: both faces fall away from them
    pts = []; faces = {}
    for p in me.polygons:
        for e in p.edge_keys: faces.setdefault(e, []).append(p)
    PV = np.array([v.co for v in me.vertices]); key = {}; # split vertices: the same edge is found by its place
    for (a, b), ps in faces.items(): k = tuple(sorted((tuple(np.round(PV[a], 5)), tuple(np.round(PV[b], 5))))); key.setdefault(k, []).extend(ps)
    for (a, b), ps in key.items():
        if len(ps) == 2 and ps[0].normal.dot(ps[1].normal) < .82 and (ps[1].center - ps[0].center).dot(ps[0].normal) < 0: a, b = np.array(a), np.array(b); c = max(2, int(np.linalg.norm(b - a) / .0003)); pts.append(a + (b - a) * np.linspace(0, 1, c)[:, None])
    edge = cKDTree(game(np.concatenate(pts))).query(P, distance_upper_bound=.004)[0] if pts else np.full(len(P), 1.); edge = np.minimum(edge, .004)
    if kind in ('scope', 'sight'):   # the inside of a sight stays black: nothing may shine into the view
        cy = OPTICS[NAME]; r = np.stack([P[:, 0], P[:, 1] - cy], 1); d = np.hypot(*r.T); inside = (P[:, 1] > cy * (.55 if kind == 'sight' else -1)) & ((N[:, :2] * r).sum(1) / (d + 1e-9) < -.25) & (d < (.0125 if NAME == 'optic_t3' else .034)); role = np.where(inside, 'inner', role)
    global STONE
    near_ = cKDTree(P[role == 'rock']).query(P, distance_upper_bound=.0045)[0] if (role == 'rock').any() else np.full(len(P), 1.); STONE = 1 - st(.0015, .0045, np.minimum(near_, 1.))
    c, g, ro, met, h = paint(P, N, role, ao, edge, kind)
    sx, sy = suv[has].T; sid = sid[has]; fine = np.zeros((len(P), 2))      # the real model's own light and dark, and its small shapes
    for i, (b, f) in enumerate(SOURCE):
        m = sid == i
        if not m.any(): continue
        y = look_up(b, sx[m], 1 - sy[m]) @ [.3, .59, .11]; c[m] = np.clip(c[m] * np.clip((y + .03) / (np.median(y) + .03), .35, 2.2)[:, None] ** .6, 0, 1); q = look_up(f, sx[m], 1 - sy[m])[:, :2] * 2 - 1; fine[m] = np.einsum('nij,nj->ni', turn[has][m], q)
    if THEME == 'venom' and NAME[:5] == 'mount': g *= .22      # the rail lies right before the eye
    if kind in ('scope', 'sight'): g = g * np.where((N[:, 2] > .55) & (np.hypot(P[:, 0], P[:, 1] - OPTICS[NAME]) < .03), .25, 1.)[:, None]
    near = nd.distance_transform_edt(~has, return_distances=False, return_indices=True); full = lambda a: (lambda f: (f.__setitem__(has, a), f[tuple(near)])[1])(np.zeros((S, S) + a.shape[1:]))
    H = full(h); q = full(size[has]); isl = nd.binary_erosion(has, iterations=1); gy, gx = np.gradient(H); k = isl / q; fx, fy = np.moveaxis(full(fine), -1, 0); nm = np.stack([-gx * k + fx * isl, gy * k + fy * isl, np.ones_like(H)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True); orm = np.stack([np.ones_like(H), full(ro), full(met)], -1)
    out = {}
    for k, a in (('base', full(c) ** (1 / 1.0)), ('glow', full(g)), ('orm', orm), ('normal', nm * .5 + .5)): out[k] = f'{TMP}/{NAME}_{k}.png'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(out[k])
    return out


def lean(objs, most):
    """Fine bevels and engraved text give way to the paint; flat faces lose their extra triangles."""
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.object.mode_set(mode='OBJECT')
        if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    n = sum(len(o.data.polygons) for o in objs)
    for o in objs:
        if n > most and len(o.data.polygons) > 300:
            bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = most / n; bpy.ops.object.modifier_apply(modifier='d')
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(36))


def occlusion(o):
    im = bpy.data.images.new('ao', S, S, float_buffer=True); sc = bpy.context.scene
    for m in o.data.materials: m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .012; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1; bpy.ops.object.bake(type='AO', margin=4); a = np.array(im.pixels[:], np.float32).reshape(S, S, 4)[::-1, :, 0]; bpy.data.images.remove(im); return np.clip(a, 0, 1)


def material(f):
    m = bpy.data.materials.new('kit ' + THEME); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f[k]); n.image.colorspace_settings.name = cs; return n.outputs[0]
    L(im('base', 'sRGB'), b.inputs['Base Color']); L(im('glow', 'sRGB'), b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1; s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color'), s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color'), n.inputs['Color']); L(n.outputs[0], b.inputs['Normal']); return m


def pack(path):
    """Smaller file: normals as bytes, texture places as shorts (KHR_mesh_quantization), detail maps packed harder than the colours."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    if 'KHR_mesh_quantization' in j.get('extensionsUsed', []): return
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
    for p in (p for m in j['meshes'] for p in m['primitives']):
        for k, a in p['attributes'].items():
            a = j['accessors'][a]; i = a['bufferView']
            if a['componentType'] != 5126 or not k.startswith(('NORMAL', 'TEXCOORD')): continue
            v = np.frombuffer(views[i], np.float32).reshape(a['count'], -1)
            if k == 'NORMAL': views[i] = np.pad(np.round(v * 127).clip(-127, 127).astype(np.int8), ((0, 0), (0, 1))).tobytes(); a['componentType'] = 5120; j['bufferViews'][i]['byteStride'] = 4
            elif v.min() >= 0 and v.max() <= 1: views[i] = np.round(v * 65535).astype(np.uint16).tobytes(); a['componentType'] = 5123
            else: continue
            a['normalized'] = True; a.pop('min', None); a.pop('max', None)
    for im in j.get('images', []):
        if not im['name'].rsplit('_', 1)[0].endswith(('orm', 'normal')): continue
        o = io.BytesIO(); Image.open(io.BytesIO(views[im['bufferView']])).convert('RGB').save(o, 'WEBP', quality=72, method=6); views[im['bufferView']] = o.getvalue()
    out = b''
    for v, d in zip(j['bufferViews'], views): out += b'\0' * (-len(out) % 4); v['byteOffset'], v['byteLength'] = len(out), len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out)
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted({*j.get(k, []), 'KHR_mesh_quantization'})
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(t) + len(out), len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out)


def source(m):
    """Colour and normal picture of a real material, small enough that one texel of the atlas reads about one of theirs."""
    out = []; b = m.node_tree.nodes['Principled BSDF'] if 'Principled BSDF' in m.node_tree.nodes else next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for k in ('Base Color', 'Normal'):
        n = b.inputs[k].links[0].from_node
        while n.type != 'TEX_IMAGE': n = next(i for i in n.inputs if i.is_linked and i.type in ('RGBA', 'VECTOR')).links[0].from_node
        w, h = n.image.size; a = np.array(n.image.pixels[:], np.float32).reshape(h, w, -1)[::-1, :, :3]; out.append(cv2.resize(a, (min(w, 768), min(h, 768)), interpolation=cv2.INTER_AREA))
    return out


def build(name):
    global NAME
    NAME = name; SOURCE.clear(); real = os.path.join(MODELS, 'attachments/v433', name + '.glb'); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=real if os.path.exists(real) else os.path.join(MODELS, 'optics/v370', name + '.glb')); objs = [o for o in bpy.data.objects if o.type == 'MESH']
    keep = [o for o in objs if o.data.materials[0].name[4:].startswith(('glass', 'emit'))]; objs = [o for o in objs if o not in keep]; foot = [o for o in objs if 'mount base' in o.name]
    for o in objs:
        m = o.data.materials[0]; is_real = m.name.startswith('real'); role = m.name[4:].split()[0].split('.')[0]
        if is_real: role = ('grip' if 'grip' in name else 'steel' if name[4:] in ('compensator', 'muzzle_brake') or 'mount34' in m.name or 'Bolts' in m.name else 'frame') + ' s%d' % len(SOURCE); SOURCE.append(source(m))
        o.data.materials.clear(); o.data.materials.append(mat(role)); o['hofAo'] = 0; del o['hofAo']
        while len(o.data.uv_layers) > is_real: o.data.uv_layers.remove(o.data.uv_layers[-1])
        if is_real: o.data.uv_layers[0].name = 'src'
    lean(objs, 5600 if name in OPTICS else 3600)
    bpy.context.view_layer.update(); kind = 'muzzle' if name[4:] in MUZZLES else 'mag' if name[4:] in MAGS else 'grip' if name[4:] in ('vert_grip', 'stubby_grip') else 'under' if name[4:] in ('angled_grip', 'bipod') else 'sight' if name in ('optic_holo', 'optic_reflex') else 'scope' if name in OPTICS else 'box'
    extra = dress(name, objs); parts = [o for o in objs if o not in foot] + extra; shown = []
    for group, title in ((parts, 'kit ' + name), (foot, 'mount base')):
        if not group: continue
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in group]; bpy.context.view_layer.objects.active = group[0]; at = group[0].location.copy() if title == 'mount base' else None
        if at is None: bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = title; m = o.modifiers.new('t', 'TRIANGULATE'); m.keep_custom_normals = True; bpy.ops.object.modifier_apply(modifier='t')
        o.data.uv_layers.active = o.data.uv_layers.new(name='atlas'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.004, area_weight=0., scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); f = bake(o, kind); f = material({k: (os.rename(v, v.replace('.png', '_%d.png' % len(shown))), v.replace('.png', '_%d.png' % len(shown)))[1] for k, v in f.items()}); o.data.materials.clear(); o.data.materials.append(f); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); shown.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in shown + keep]; path = os.path.join(OUT, name + '.glb')
    for o in shown:
        if 'src' in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers['src'])
    for o in keep:
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=84, export_animations=False, export_yup=True, export_extras=False); pack(path); print(THEME, name, os.path.getsize(path), sum(len(o.data.polygons) for o in shown + keep), 'triangles', flush=True)


VINE = scrolls() if THEME == 'solstice' else None; NAME = ''; SOURCE = []
if __name__ == '__main__':
    for p in arg[1:] or PIECES: build(p)
