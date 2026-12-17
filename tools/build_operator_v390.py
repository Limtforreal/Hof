# Build the HOF operator v3.9.0 in Blender 5.3 (bpy) from the low-poly tactical operator reference sheet
# (front, side and back T-pose views, 1448x1086). Every size below is measured on that sheet in pixels and
# converted with one scale, S metres per pixel. Heights are mapped piecewise onto the game's 49-joint skeleton
# (sole, ankle, knee, crotch, shoulder axis, helmet top), so every clip (Idle, Idle_Gun, Walk, Run, Run_Shoot),
# the lobby grip solver and the bots keep working: arm and leg lengths stay the skeleton's, all else follows the sheet.
# Skin weights come from the previous operator body; rigid gear is bound to one bone. The gear atlas UVs and the
# uniform's box projection are filled by tools/build_operator_textures_v390.py's 4K/2K textures at runtime.
#   git show a1c60e1:assets/models/operators/hof_operator_v320.glb > /tmp/hof_rig.glb
#   HOF_RIG_SOURCE=/tmp/hof_rig.glb env/bin/python tools/build_operator_v390.py      (bpy 5.3 in a Python 3.11 venv)
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.environ.get('HOF_RIG_SOURCE', '')
OUT = os.environ.get('HOF_OUT') or os.path.join(ROOT, 'assets/models/operators/hof_operator_v390.glb')
if not os.path.exists(SRC):
    raise SystemExit('Set HOF_RIG_SOURCE to the previous operator GLB (see the header of this file).')

# ---------------------------------------------------------------- sheet pixels -> model metres
S = 0.00215                                                   # metres per sheet pixel (widths and depths)
ZK = [(131, 1.849), (303, 1.479), (596, 0.930), (745, 0.575), (930, 0.132), (986, 0.0)]  # sheet row -> height


def Z(p):
    for (p0, z0), (p1, z1) in zip(ZK, ZK[1:]):
        if p <= p1 or p1 == ZK[-1][0]:
            return z0 + (z1 - z0) * (p - p0) / (p1 - p0)


def XF(p):  # front view column -> x (+x is the operator's left)
    return (p - 320.5) * S


def XB(p):  # back view column -> x
    return -(p - 1126.5) * S


# side view (operator's right side, facing image right): body centre line per row -> skeleton centre line
SK = [(131, 715.5, .035), (205, 715.5, .035), (245, 714, .042), (303, 712, .030), (360, 712.5, .015),
      (525, 714.5, .000), (596, 713, -.004), (745, 706, -.015), (930, 690, .028), (986, 690, .028)]


def YS(px, row):  # side view column at a sheet row -> y (the front is -y)
    for (r0, x0, y0), (r1, x1, y1) in zip(SK, SK[1:]):
        if row <= r1:
            t = max(0.0, (row - r0) / (r1 - r0))
            xc, yc = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            return yc - (px - xc) * S
    return SK[-1][2] - (px - SK[-1][1]) * S


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = bpy.data.objects['Character']
old = bpy.data.objects['hof_operator_lowpoly']
mats = list(old.data.materials)  # OP_Uniform, OP_Kit, operator_team_patch
assert [m.name for m in mats] == ['OP_Uniform', 'OP_Kit', 'operator_team_patch'], [m.name for m in mats]
UNI, KIT, PATCH = 0, 1, 2
# gear atlas tiles (4x4), painted by build_operator_textures_v390.py
T_NYLON, T_HARD, T_BOOT, T_GLOVE, T_SKIN, T_STRAP, T_HELMET, T_DARK = 0, 1, 2, 3, 4, 5, 6, 7
T_FACE, T_KNEE, T_METAL, T_SOLE, T_KNIT, T_MAG = 8, 9, 10, 11, 12, 13

bm = bmesh.new()
PART = bm.faces.layers.int.new('part')
PIECE = bm.faces.layers.int.new('piece')
VPIECE = bm.verts.layers.int.new('vpiece')
PIECES = {}
rng = random.Random(390)


def piece(color=1.0, fit=False, bone=None, jitter=0.0, blend=None):
    pid = len(PIECES) + 1
    PIECES[pid] = dict(color=color if isinstance(color, tuple) else (color, color, color), fit=fit, bone=bone,
                       jitter=jitter, blend=blend)
    return pid


def V(co, pc):
    v = bm.verts.new(Vector(co))
    v[VPIECE] = pc
    return v


def F(vs, mat, tile, pc):
    f = bm.faces.new(vs)
    f.material_index = mat
    f[PART] = tile
    f[PIECE] = pc
    return f


def sring(c, u, v, ru, rv_pos, rv_neg, n, pc, p=2.0, phase=-math.pi / 2):
    """Superellipse ring in the (u, v) plane around c; the +v and -v halves have their own radius."""
    out = []
    for k in range(n):
        t = phase + 2 * math.pi * k / n
        ct, st = math.cos(t), math.sin(t)
        a = math.copysign(abs(ct) ** (2 / p), ct)
        b = math.copysign(abs(st) ** (2 / p), st)
        out.append(V(Vector(c) + u * (ru * a) + v * ((rv_pos if b > 0 else rv_neg) * b), pc))
    return out


def loft(rings, mat, tile, pc, caps=(True, True)):
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            F([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], mat, tile, pc)
    if caps[0]:
        F(list(reversed(rings[0])), mat, tile, pc)
    if caps[1]:
        F(rings[-1], mat, tile, pc)


X3, Y3, Z3 = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


def hloft(levels, n, mat, tile, pc, p=2.4, cx=0.0, caps=(True, True), phase=-math.pi / 2):
    """Horizontal rings stacked in z: levels of (z, half width, front y, back y)."""
    rings = []
    for z, hw, yf, yb in levels:
        yc = (yf + yb) / 2
        rings.append(sring((cx, yc, z), X3, Y3, hw, yb - yc, yc - yf, n, pc, p, phase))
    loft(rings, mat, tile, pc, caps)
    return rings


def obox(c, size, mat, tile, pc, R=None, bevel=0.0, taper=1.0):
    """Box at c, size (x, y, z) in the frame R (columns are the box axes); taper scales the +z face."""
    c = Vector(c)
    R = R or Matrix.Identity(3)
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    vs = []
    for z in (-hz, hz):
        k = taper if z > 0 else 1.0
        for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
            vs.append(V(c + R @ Vector((x * k, y * k, z)), pc))
    b, t = vs[:4], vs[4:]
    fs = [F(list(reversed(b)), mat, tile, pc), F(t, mat, tile, pc)]
    for i in range(4):
        j = (i + 1) % 4
        fs.append(F([b[i], b[j], t[j], t[i]], mat, tile, pc))
    if bevel > 0:
        res = bmesh.ops.bevel(bm, geom=list({e for f in fs for e in f.edges}) + vs, offset=bevel, segments=1,
                              affect='EDGES', clamp_overlap=True)
        for f in res['faces']:
            f.material_index, f[PART], f[PIECE] = mat, tile, pc
        for v in res['verts']:
            v[VPIECE] = pc
    return pc


def slab(outline, u, v, n, base, depth, mat, tile, pc, front_scale=1.0):
    """Extrude a 2D outline (in the u, v plane through base) along n by depth; the far face can shrink."""
    base = Vector(base)
    cu = sum(p[0] for p in outline) / len(outline)
    cv = sum(p[1] for p in outline) / len(outline)
    back = [V(base + u * a + v * b, pc) for a, b in outline]
    front = [V(base + n * depth + u * (cu + (a - cu) * front_scale) + v * (cv + (b - cv) * front_scale), pc)
             for a, b in outline]
    m = len(outline)
    F(list(reversed(back)), mat, tile, pc)
    F(front, mat, tile, pc)
    for i in range(m):
        j = (i + 1) % m
        F([back[i], back[j], front[j], front[i]], mat, tile, pc)
    return back, front


def octagon(w, h, cut, cx=0.0, cy=0.0):
    return [(cx - w / 2 + cut, cy - h / 2), (cx + w / 2 - cut, cy - h / 2), (cx + w / 2, cy - h / 2 + cut),
            (cx + w / 2, cy + h / 2 - cut), (cx + w / 2 - cut, cy + h / 2), (cx - w / 2 + cut, cy + h / 2),
            (cx - w / 2, cy + h / 2 - cut), (cx - w / 2, cy - h / 2 + cut)]


def basis(d):
    d = d.normalized()
    up = Z3 if abs(d.z) < .9 else Y3
    u = d.cross(up).normalized()
    return u, d.cross(u).normalized()


def tube(pts, radii, n, mat, tile, pc, caps=(True, True), p=2.0):
    rings = []
    for i, q in enumerate(pts):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        u, v = basis(d)
        r = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append(sring(q, u, v, r[0], r[1], r[1], n, pc, p, phase=math.pi / n))
    loft(rings, mat, tile, pc, caps)


def frame(c, u, v, n, w, h, t, d, mat, tile, pc):
    """Rectangular buckle frame of bar width t, facing n."""
    R = Matrix((u, v, n)).transposed()
    c = Vector(c)
    obox(c + v * (h / 2 - t / 2), (w, t, d), mat, tile, pc, R)
    obox(c - v * (h / 2 - t / 2), (w, t, d), mat, tile, pc, R)
    obox(c + u * (w / 2 - t / 2), (t, h - 2 * t, d), mat, tile, pc, R)
    obox(c - u * (w / 2 - t / 2), (t, h - 2 * t, d), mat, tile, pc, R)


def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 3, axis)


SIDES = ((1, 'Left', 'L'), (-1, 'Right', 'R'))  # +x is the operator's left

# ================================================================ HEAD
# Balaclava: knit, sheet rows 184-265 (front widths 286-355, side 652-772).
HEAD = [(1.565, .058, -.022, .110), (1.605, .061, -.060, .118), (1.632, .069, -.078, .126),
        (1.662, .072, -.087, .132), (1.690, .071, -.087, .136), (1.697, .068, -.071, .137),
        (1.722, .067, -.071, .139), (1.731, .072, -.079, .140), (1.760, .074, -.076, .140),
        (1.800, .064, -.055, .125), (1.830, .040, -.020, .095)]
hloft(HEAD, 12, KIT, T_KNIT, piece(jitter=.0015), p=2.2)

# Eye window: sheet x 294-348, rows 189-204 (z 1.692-1.724); eyes at x 307 / 334.5, brows at row 192.
pc = piece(fit=True, bone='mx_Head')
xs = [-.058, -.04, -.02, 0, .02, .04, .058]
fy = [-.0785 + 13.0 * x * x for x in xs]
rows = []
for z in (1.692, 1.724):
    rows.append([V((x, y, z), pc) for x, y in zip(xs, fy)])
    rows.append([V((x, y + .004, z), pc) for x, y in zip(xs, fy)])
f0, b0, f1, b1 = rows
for i in range(len(xs) - 1):
    F([f0[i], f0[i + 1], f1[i + 1], f1[i]], KIT, T_FACE, pc)
    F([b0[i + 1], b0[i], b1[i], b1[i + 1]], KIT, T_FACE, pc)
    F([f1[i], f1[i + 1], b1[i + 1], b1[i]], KIT, T_FACE, pc)
    F([b0[i], b0[i + 1], f0[i + 1], f0[i]], KIT, T_FACE, pc)
F([f0[0], f1[0], b1[0], b0[0]], KIT, T_FACE, pc)
F([b0[-1], b1[-1], f1[-1], f0[-1]], KIT, T_FACE, pc)

# Helmet shell: big flat facets (sheet front rows 131-184, side front 707-779 / back 653-701); a flat front face
# carries the NVG shroud, the back skirt drops to row 207 (z 1.677) over the nape.
# Rows are (z, half width, front y, back y) of the flat side, front and back faces; the ring vertices sit 15 degrees
# either side of them, so the radii are divided by cos 15.
HELMET_FACES = [(1.728, .111, -.096, .158), (1.752, .116, -.097, .162), (1.787, .098, -.088, .150),
                (1.815, .074, -.066, .126), (1.836, .050, -.040, .098), (1.849, .026, -.018, .066)]
C15 = math.cos(math.radians(15))
HELMET = [(z, hw / C15, (yf + yb) / 2 - ((yf + yb) / 2 - yf) / C15, (yf + yb) / 2 + (yb - (yf + yb) / 2) / C15)
          for z, hw, yf, yb in HELMET_FACES]
HN = 12
hp = piece(bone='mx_Head')
rings = hloft(HELMET, HN, KIT, T_HELMET, hp, p=2.0, phase=-math.pi / 2 + math.pi / HN)
for v in rings[0]:  # level over the ear cups, then the skirt turns down behind them to the nape
    v.co.z -= .050 * min(1.0, max(0.0, (v.co.y - .080) / .060))


def helm_ring(z):
    for a, b in zip(HELMET, HELMET[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return [a[i] + (b[i] - a[i]) * t for i in range(4)]
    return list(HELMET[0])


def helm_pt(z, ang, grow, sx=1):
    """Point on the shell at height z, angle ang (0 = the side, -90 = the front), pushed out by grow."""
    _, hw, yf, yb = helm_ring(z)
    yc = (yf + yb) / 2
    t = math.radians(ang)
    r = (yb - yc) if math.sin(t) > 0 else (yc - yf)
    return Vector((sx * (hw * C15 + grow) * math.cos(t), yc + (r * C15 + grow) * math.sin(t), z))


def helm_band(z0, z1, a0, a1, n, g0, g1, mat, tile, pc, sx=1):
    """A raised strip following the shell between angles a0..a1 (rails, brim lip)."""
    angs = [a0 + (a1 - a0) * k / n for k in range(n + 1)]
    grid = [[V(helm_pt(z, a, g, sx), pc) for z, g in ((z0, g0), (z0, g1), (z1, g1), (z1, g0))] for a in angs]
    for A, B in zip(grid, grid[1:]):
        for i in range(4):
            j = (i + 1) % 4
            q = [A[i], A[j], B[j], B[i]]
            F(q if sx > 0 else list(reversed(q)), mat, tile, pc)
    F(grid[0] if sx > 0 else list(reversed(grid[0])), mat, tile, pc)
    F(list(reversed(grid[-1])) if sx > 0 else grid[-1], mat, tile, pc)


# brim lip round the front (side 779 at row 184) and the side rails with their bolts (front x 265-277, rows 162-185)
helm_band(1.728, 1.738, -145, -35, 6, -.002, .006, KIT, T_HELMET, piece(.88, bone='mx_Head'))
for sx, _, _ in SIDES:
    helm_band(1.742, 1.764, -46, 42, 5, -.002, .007, KIT, T_HARD, piece(.8, bone='mx_Head'), sx)
    # accessory block at the rail's front end and the shroud bolt behind it
    a = math.radians(-40)
    nrm = Vector((sx * math.cos(a), math.sin(a), 0)).normalized()
    obox(helm_pt(1.756, -40, .012, sx), (.016, .022, .030), KIT, T_HARD, piece(.75, bone='mx_Head'),
         R=Matrix((nrm, Z3.cross(nrm), Z3)).transposed(), bevel=.002)
    b0 = helm_pt(1.752, -12, .007, sx)
    nb = Vector((sx * math.cos(math.radians(-12)), math.sin(math.radians(-12)), 0)).normalized()
    tube([b0, b0 + nb * .005], [.0055, .0055], 6, KIT, T_METAL, piece(.7, bone='mx_Head'))
# NVG shroud on the flat front face (front x 309-333, rows 144-170, side front 779) with its dark window and wings
SH = rot('X', -16)  # the shroud leans back with the shell
obox(Vector((0, -.089, 1.789)), (.050, .016, .054), KIT, T_HARD, piece(bone='mx_Head'), R=SH, bevel=.003)
obox(Vector((0, -.089, 1.789)) + SH @ Vector((0, -.0085, .003)), (.030, .003, .032), KIT, T_DARK,
     piece(bone='mx_Head'), R=SH)
for sx, _, _ in SIDES:
    obox((sx * .031, -.093, 1.766), (.020, .010, .009), KIT, T_HARD, piece(bone='mx_Head'), R=rot('Y', -35 * sx))
# counterweight pouch on the back (back x 1100-1152, rows 164-197), darker than the shell
obox((0, .160, 1.744), (.100, .022, .072), KIT, T_NYLON, piece(.72, bone='mx_Head'), R=rot('X', 14), bevel=.005)
for sx, _, _ in SIDES:
    # ear cup (front x 265-288, rows 186-232; side 696-734): rounded octagon with a deep bevel, dark cushion,
    # headband wire up under the rail
    oc = Vector((sx * .070, .036, 1.680))
    slab(octagon(.086, .098, .030), Y3, Z3, X3 * sx, oc + X3 * sx * .012, .037, KIT, T_HARD,
         piece(.78, bone='mx_Head'), front_scale=.70)
    slab(octagon(.076, .088, .026), Y3, Z3, X3 * sx, oc - X3 * sx * .006, .020, KIT, T_DARK, piece(bone='mx_Head'))
    obox((sx * .101, .036, 1.737), (.005, .008, .022), KIT, T_DARK, piece(bone='mx_Head'))
# Mic boom from the left cup (front 364,221) round the mask to the capsule (front 329-345, row 229; side 780).
mic = [Vector(p) for p in ((.096, -.004, 1.652), (.091, -.048, 1.645), (.070, -.084, 1.638), (.046, -.103, 1.634),
                           (.040, -.106, 1.633))]
tube(mic, [.0058] * 5, 6, KIT, T_DARK, piece(bone='mx_Head'))
tube([Vector((.046, -.107, 1.632)), Vector((.039, -.108, 1.632)), Vector((.012, -.109, 1.632)), Vector((.005, -.109, 1.632))],
     [.0075, .0102, .0102, .007], 8, KIT, T_DARK, piece(bone='mx_Head'))

# ================================================================ UNIFORM: collar, torso, arms, legs
# Mock-neck collar: front rows 239-265 (x 286-355), side 675-747, top slopes up to the back.
cp = piece(jitter=.001)
rings = hloft([(1.552, .077, -.042, .122), (1.585, .076, -.041, .121), (1.612, .074, -.039, .118)], 10, UNI, -1,
              cp, p=2.6)
for v in rings[-1]:
    v.co.z = 1.609 + (v.co.y + .039) / .157 * .016
TORSO = [(0.915, .140, -.075, .105), (0.960, .172, -.106, .132), (1.020, .176, -.114, .138),
         (1.080, .168, -.118, .134), (1.150, .158, -.108, .130), (1.250, .166, -.110, .134),
         (1.350, .172, -.112, .138), (1.420, .182, -.110, .140), (1.490, .200, -.098, .140),
         (1.548, .170, -.072, .132), (1.576, .090, -.036, .118)]
hloft(TORSO, 10, UNI, -1, piece(jitter=.004), p=2.6)
# arms along the skeleton (shoulder 0.209, elbow 0.44, wrist 0.681 at z 1.479, y 0.057);
# thickness from the sheet's arm profile (front and back columns): upper arm 0.115 m with its top at 1.530,
# elbow 0.10, forearm tapering to 0.07 at the cuff; the sheet's shorter forearm is stretched onto the skeleton's
ARM = [(.120, .075, .085, .010), (.180, .066, .080, .002), (.240, .064, .074, -.004), (.300, .062, .070, -.006),
       (.370, .062, .068, -.006), (.440, .056, .062, -.005), (.515, .050, .056, -.003), (.590, .043, .048, -.003),
       (.650, .039, .044, -.003)]
for sx, _, _ in SIDES:
    pc = piece(jitter=.004)
    rings = [sring((sx * x, .057, 1.479 + dz), Y3, Z3, ry, rz, rz, 8, pc, 2.2, phase=math.pi / 8)
             for x, rz, ry, dz in ARM]
    loft(rings, UNI, -1, pc)
# legs: (z, outward offset from the skeleton's leg line at x 0.098, centre y, half width, half depth).
# The sheet stands in an A stance: knees 0.133 and ankles 0.148 off the centre line (front and back views),
# widths from the front view (thigh 0.166 m, knee 0.13, calf 0.16, bloused cuff 0.117 m at z 0.265),
# depths from the side view (thigh 0.25 m deep at z 0.85, calf bulging back to y 0.118 at z 0.37).
LEG = [(0.985, .000, -.004, .095, .112), (0.920, .006, -.009, .094, .120), (0.849, .010, -.012, .094, .125),
       (0.778, .019, -.0175, .089, .1095), (0.706, .0235, -.010, .083, .101), (0.635, .0285, -.015, .0705, .080),
       (0.575, .0345, -.0095, .066, .0805), (0.515, .0375, -.002, .0675, .088), (0.443, .045, .0185, .083, .0915),
       (0.371, .0515, .032, .0795, .086), (0.336, .0545, .0325, .0745, .0815), (0.300, .047, .021, .068, .079),
       (0.265, .0485, .029, .058, .070)]


def leg_at(z):
    for a, b in zip(LEG, LEG[1:]):
        if b[0] <= z <= a[0]:
            t = (a[0] - z) / (a[0] - b[0])
            return [a[i] + (b[i] - a[i]) * t for i in range(5)]
    return list(LEG[-1])


for sx, _, _ in SIDES:
    pc = piece(jitter=.0065)
    rings = [sring((sx * (.098 + ox), cy, z), X3, Y3, hw, hd, hd, 8, pc, 2.2) for z, ox, cy, hw, hd in LEG]
    loft(rings, UNI, -1, pc)


def leg_band(sx, z0, z1, grow, mat, tile, pc):
    rings = []
    for z in (z0, z1):
        _, ox, cy, hw, hd = leg_at(z)
        rings.append(sring((sx * (.098 + ox), cy, z), X3, Y3, hw + grow, hd + grow, hd + grow, 8, pc, 2.2))
    loft(rings, mat, tile, pc)


# ================================================================ GLOVES (cuff 74-92 px, mitten hand, thumb)
for sx, L, s in SIDES:
    tube([Vector((sx * .632, .057, 1.477)), Vector((sx * .662, .057, 1.477)), Vector((sx * .698, .057, 1.476))],
         [(.044, .046), (.045, .047), (.043, .044)], 8, KIT, T_GLOVE, piece())
    pc = piece()
    secs = [(.690, .052, .030, .027), (.760, .054, .030, .026), (.830, .051, .025, .021), (.875, .048, .019, .016),
            (.915, .040, .013, .011)]
    rings = [sring((sx * x, .068, 1.474 - (x - .69) * .03), Y3, Z3, w, t, b, 8, pc, 3.0, phase=math.pi / 8)
             for x, w, t, b in secs]
    loft(rings, KIT, T_GLOVE, pc)
    tube([Vector((sx * .715, .040, 1.462)), Vector((sx * .755, .021, 1.443)), Vector((sx * .792, .005, 1.424)),
          Vector((sx * .815, -.003, 1.415))], [.020, .018, .015, .012], 6, KIT, T_GLOVE, piece())
    # shoulder pad on the deltoid (front x 190-245, top 1.556 at x .19 falling to 1.541 at x .25)
    obox((sx * .212, .057, 1.535), (.096, .118, .026), KIT, T_NYLON, piece(.92, bone='UpperArm' + s),
         R=rot('Y', 16 * sx), bevel=.006)

# ================================================================ PLATE CARRIER
# front plate: x 258-382, top row 287 (chamfered to row 300), bottom behind the belly pouch; front face side 781
fo = [(-.093, 1.513), (.093, 1.513), (.133, 1.484), (.133, 1.165), (.118, 1.150), (-.118, 1.150), (-.133, 1.165),
      (-.133, 1.484)]
slab(fo, X3, Z3, -Y3, (0, -.104, 0), .028, KIT, T_NYLON, piece(), front_scale=.985)
obox((0, -.1335, 1.395), (.262, .004, .006), KIT, T_STRAP, piece())                     # seam, row 348
obox((0, -.1345, 1.446), (.124, .004, .047), PATCH, T_DARK, piece())                    # name tape x 292-350, rows 308-333
# back plate: back x 1072-1187, rows 287-443; top panel, dark ID panel, four MOLLE rows
bo = [(-.098, 1.513), (.098, 1.513), (.125, 1.484), (.125, 1.230), (.112, 1.216), (-.112, 1.216), (-.125, 1.230),
      (-.125, 1.484)]
slab(bo, X3, Z3, Y3, (0, .134, 0), .028, KIT, T_NYLON, piece(), front_scale=.985)
obox((0, .1635, 1.4875), (.136, .006, .051), KIT, T_NYLON, piece(.95))
obox((0, .1635, 1.4375), (.140, .004, .049), PATCH, T_DARK, piece())
for zc in (1.399, 1.343, 1.287, 1.231):
    obox((0, .1645, zc), (.200, .007, .028), KIT, T_STRAP, piece())
# cummerbund round the sides (side rows 365-483) with four MOLLE rows (side rows 370-483)
hloft([(1.140, .178, -.110, .142), (1.364, .178, -.110, .142)], 12, KIT, T_NYLON, piece(.94), p=2.6)
for sx, _, _ in SIDES:
    for zc in (1.338, 1.281, 1.225, 1.160):
        obox((sx * .181, .000, zc), (.008, .200, .028), KIT, T_STRAP, piece())
    # side pouches: front x 218-262 / 380-422, rows 398-460, side 743-783
    pc = piece()
    obox((sx * .173, -.094, 1.243), (.094, .086, .116), KIT, T_NYLON, pc, bevel=.008)
    obox((sx * .173, -.139, 1.280), (.090, .006, .044), KIT, T_NYLON, piece(.9), bevel=.002)
    # shoulder straps: front x 263-297 up over the shoulder (row 263) and down the back (back x 1065-1103)
    obox((sx * .088, -.100, 1.537), (.072, .012, .066), KIT, T_STRAP, piece(), R=rot('X', -18))
    obox((sx * .090, .020, 1.574), (.072, .210, .012), KIT, T_STRAP, piece())
    obox((sx * .100, .148, 1.540), (.072, .012, .070), KIT, T_STRAP, piece(), R=rot('X', 15) @ rot('Y', 14 * sx))
    # ladder-lock buckle: x 263-295, rows 268-290
    lean = Z3 * math.cos(math.radians(18)) + Y3 * math.sin(math.radians(18))
    frame((sx * .0895, -.110, 1.530), X3, lean, X3.cross(lean), .066, .047, .009, .007, KIT, T_METAL, piece())
# triple mag pouches: centres x 286 / 320.5 / 355, mags rows 358-392, band 392-407, pouch to row 442
for xc in (-.074, 0.0, .074):
    obox((xc, -.159, 1.266), (.066, .054, .094), KIT, T_NYLON, piece(), bevel=.006)
    obox((xc, -.188, 1.298), (.068, .007, .028), KIT, T_STRAP, piece())
    obox((xc, -.154, 1.344), (.050, .032, .064), KIT, T_MAG, piece(), R=rot('Y', 4), bevel=.003)
# belly (admin) pouch: x 272-372, rows 450-507, front side 789
ad = [(-.106, 1.204), (.106, 1.204), (.106, 1.135), (.078, 1.097), (-.078, 1.097), (-.106, 1.135)]
slab(ad, X3, Z3, -Y3, (0, -.108, 0), .041, KIT, T_NYLON, piece(), front_scale=.96)
obox((0, -.150, 1.189), (.206, .007, .032), KIT, T_NYLON, piece(.9), bevel=.002)
# back pouch: back x 1082-1177, rows 445-522; reaches the side view's column 620
bp = [(-.102, 1.213), (.102, 1.213), (.102, 1.110), (.080, 1.069), (-.080, 1.069), (-.102, 1.110)]
slab(bp, X3, Z3, Y3, (0, .160, 0), .054, KIT, T_NYLON, piece(), front_scale=.95)
obox((0, .2155, 1.193), (.196, .007, .040), KIT, T_NYLON, piece(.9), bevel=.002)
for sx, _, _ in SIDES:
    obox((sx * .022, .2175, 1.160), (.016, .006, .034), KIT, T_STRAP, piece())
    obox((sx * .022, .2175, 1.120), (.016, .006, .030), KIT, T_STRAP, piece())

# ================================================================ BELT and leg gear
hloft([(1.039, .177, -.140, .145), (1.097, .177, -.140, .145)], 12, KIT, T_STRAP, piece(bone='mx_Hips'), p=2.6)
frame((0, -.144, 1.063), X3, Z3, -Y3, .071, .048, .009, .008, KIT, T_METAL, piece(bone='mx_Hips'))  # x 305-338
for sx, L, s in SIDES:
    # front belt pouches x 245-273 / 368-398, rows 495-528
    obox((sx * .132, -.155, 1.088), (.060, .036, .062), KIT, T_NYLON, piece(bone='mx_Hips'), bevel=.006)
    # hip pouches x 218-245, rows 485-542, side 710-742
    obox((sx * .191, -.0245, 1.0845), (.058, .069, .107), KIT, T_NYLON, piece(bone='mx_Hips'), bevel=.008)
    obox((sx * .221, -.0245, 1.118), (.006, .064, .036), KIT, T_NYLON, piece(.88, bone='mx_Hips'))
    # drop-leg hanger: from the belt (x 245-273, row 527) down to the thigh gear (x 228-253, row 587)
    d = Vector((sx * .040, .025, -.100))
    ez = d.normalized()
    ex = (X3 - ez * X3.dot(ez)).normalized()
    R = Matrix((ex, ez.cross(ex), ez)).transposed()
    obox((sx * .152, -.133, .995), (.052, .008, d.length), KIT, T_STRAP,
         piece(blend=('mx_Hips', 'mx_' + L + 'UpLeg', 1.03, .96)), R=R)
    # knee pad: flat octagon x 230-292, rows 710-780 (z 0.491-0.658), front y -0.119 (side 757): a bevelled shell
    # and a raised face with four rivets; strap behind the knee (back rows 727-755)
    kx = sx * (.098 + .0345)
    back, _ = slab(octagon(.134, .167, .036, kx, .5745), X3, Z3, -Y3, (0, -.086, 0), .026, KIT, T_HARD,
                   piece(1.02, bone='mx_' + L + 'Leg'), front_scale=.89)
    for vv in back:  # the hidden back face hugs the leg
        vv.co.y += 6 * (vv.co.x - kx) ** 2
    slab(octagon(.108, .138, .028, kx, .5745), X3, Z3, -Y3, (0, -.1115, 0), .007, KIT, T_KNEE,
         piece(bone='mx_' + L + 'Leg', fit=True), front_scale=.94)
    leg_band(sx, .556, .598, .006, KIT, T_STRAP, piece(bone='mx_' + L + 'Leg'))
# right thigh: tall pouch x 200-240 (rows 587-675; side 680-745) and two straps (rows 612-642, 650-680)
up = 'mx_RightUpLeg'
obox((-.222, -.009, .845), (.070, .140, .205), KIT, T_NYLON, piece(bone=up), bevel=.010)
obox((-.226, -.009, .930), (.068, .146, .042), KIT, T_NYLON, piece(.9, bone=up), bevel=.006)
obox((-.258, -.009, .860), (.006, .060, .110), KIT, T_STRAP, piece(bone=up))
leg_band(-1, .835, .880, .007, KIT, T_STRAP, piece(bone=up))
leg_band(-1, .742, .787, .007, KIT, T_STRAP, piece(bone=up))
for z in (.8575, .7645):  # side-release buckles on the front of both straps (front x 260-275)
    _, ox, cy, hw, hd = leg_at(z)
    obox((-(.098 + ox) + .030, cy - hd - .009, z), (.022, .008, .034), KIT, T_METAL, piece(.75, bone=up), bevel=.002)
# left thigh: pouch x 382-432 (rows 582-680; back x 1015-1062) with its flap and one strap
up = 'mx_LeftUpLeg'
obox((.215, -.030, .835), (.056, .120, .190), KIT, T_NYLON, piece(bone=up), bevel=.010)
obox((.218, -.030, .932), (.062, .126, .048), KIT, T_NYLON, piece(.9, bone=up), bevel=.006)

# ================================================================ BOOTS
# Front view: shaft x 0.100-0.195 (centre 0.1475) from the bloused cuff (z 0.265) down to the instep (z 0.134),
# foot and sole wider to the outside (sole x 0.085-0.229, centre 0.157), toes straight ahead.
# Side view: heel y 0.112, toe -0.181, toe box top falls from z 0.134 at the instep to 0.086 at the tip;
# sole 0-0.047 with lugs, darker rand 0.047-0.071; shaft y -0.025..0.087 with two straps and a lace panel.
SOLE = [(-.052, .0817), (.052, .0817), (.070, .060), (.0736, -.020), (.0736, -.150), (.060, -.195), (.030, -.2094),
        (-.030, -.2094), (-.060, -.195), (-.0736, -.150), (-.0736, -.020), (-.070, .060)]
for sx, L, s in SIDES:
    O = Vector((sx * .156, .030, 0))
    shx = sx * .1475

    def W(x, y, z):
        return O + Vector((x, y, z))

    pc = piece(fit=True)
    slab(SOLE, X3, Y3, Z3, O, .047, KIT, T_SOLE, pc)
    slab([(x * .965, y * .965 - .002) for x, y in SOLE], X3, Y3, Z3, O + Z3 * .047, .024, KIT, T_BOOT, piece(.78))
    # foot upper: sections (y from O, half width, top z) from the heel to the toe, bottom inside the rand
    pc = piece()
    secs = [(.078, .050, .118), (.050, .060, .136), (-.010, .066, .150), (-.075, .067, .131), (-.115, .068, .110),
            (-.150, .066, .097), (-.180, .059, .089), (-.200, .046, .082)]
    rings = [sring(W(0, y, (zt + .060) / 2), X3, Z3, hw, (zt - .060) / 2, (zt - .060) / 2, 8, pc, 3.0,
                   phase=math.pi / 8) for y, hw, zt in secs]
    loft(rings, KIT, T_BOOT, pc)
    # shaft up into the cuff
    pc = piece()
    rings = [sring(Vector((shx, .031, z)), X3, Y3, .0475, .056, .056, 8, pc, 2.6) for z in (.100, .190, .278)]
    loft(rings, KIT, T_BOOT, pc)
    # lace panel, two shaft straps (z 0.239, 0.192), the instep strap (z 0.142) and a heel pull tab
    obox((shx, -.0255, .192), (.040, .006, .112), KIT, T_DARK, piece())
    for z in (.239, .192):
        obox((shx, -.027, z), (.090, .010, .016), KIT, T_STRAP, piece())
        obox((shx + sx * .040, -.020, z), (.012, .022, .022), KIT, T_METAL, piece(.7))
    obox((shx, -.040, .140), (.096, .012, .017), KIT, T_STRAP, piece(), R=rot('X', 32))
    obox((shx, .088, .215), (.020, .008, .070), KIT, T_STRAP, piece())

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.normal_update()
# low-poly facets: nudge cloth vertices along their normals so each triangle catches the light differently
for v in bm.verts:
    j = PIECES[v[VPIECE]]['jitter']
    if j:
        v.co += v.normal * rng.uniform(-j, j)
cloth = [f for f in bm.faces if PIECES[f[PIECE]]['jitter']]
bmesh.ops.triangulate(bm, faces=cloth, quad_method='BEAUTY', ngon_method='BEAUTY')
bm.normal_update()

# ---------------------------------------------------------------- UVs and vertex colours
uv = bm.loops.layers.uv.new('UVMap')
col = bm.loops.layers.color.new('Color')
ATLAS = 4
acc = {}
for v in bm.verts:
    a = acc.setdefault(v[VPIECE], [Vector(), 0, Vector((9, 9, 9)), Vector((-9, -9, -9))])
    a[0] += v.co
    a[1] += 1
    for i in range(3):
        a[2][i] = min(a[2][i], v.co[i])
        a[3][i] = max(a[3][i], v.co[i])
for f in bm.faces:
    n = f.normal
    ax = max(range(3), key=lambda i: abs(n[i]))
    a, b = [(1, 2), (0, 2), (0, 1)][ax]
    tile = f[PART]
    spec = PIECES[f[PIECE]]
    c = [x for x in spec['color']]
    lo, hi = acc[f[PIECE]][2], acc[f[PIECE]][3]
    cen = acc[f[PIECE]][0] / acc[f[PIECE]][1]
    for l in f.loops:
        p = l.vert.co
        if tile < 0:  # uniform: box projection, one texture repeat per 45 cm, skins tile on top
            l[uv].uv = (p[a] / .45, p[b] / .45)
            l[col] = (1, 1, 1, 1)
            continue
        if spec['fit']:  # the whole tile spans the piece (eyes, rivets, lugs line up)
            u = (p[a] - lo[a]) / max(1e-6, hi[a] - lo[a])
            w = (p[b] - lo[b]) / max(1e-6, hi[b] - lo[b])
        else:  # one atlas tile spans 55 cm of gear
            u = .5 + (p[a] - cen[a]) / .55
            w = .5 + (p[b] - cen[b]) / .55
        u = min(.99, max(.01, u))
        w = min(.99, max(.01, w))
        tx, ty = tile % ATLAS, tile // ATLAS
        l[uv].uv = ((tx + u) / ATLAS, 1 - (ty + 1 - w) / ATLAS)
        l[col] = (c[0], c[1], c[2], 1)
for f in bm.faces:
    f.smooth = False

me = bpy.data.meshes.new('hof_operator_v390')
bm.to_mesh(me)
vp = [d.value for d in me.attributes['vpiece'].data]
bm.free()
for m in mats:
    me.materials.append(m)
new = bpy.data.objects.new('hof_operator_v390', me)
bpy.context.scene.collection.objects.link(new)
print('faces', len(me.polygons), 'tris', sum(len(p.vertices) - 2 for p in me.polygons))

# ---------------------------------------------------------------- skinning
for g in old.vertex_groups:
    new.vertex_groups.new(name=g.name)
dt = new.modifiers.new('weights', 'DATA_TRANSFER')
dt.object = old
dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'
dt.layers_vgroup_select_dst = 'NAME'
dt.use_object_transform = True
for m in old.modifiers:
    if m.type == 'ARMATURE':
        m.show_viewport = False
bpy.context.view_layer.objects.active = new
new.select_set(True)
with bpy.context.temp_override(object=new, active_object=new, selected_objects=[new]):
    bpy.ops.object.modifier_apply(modifier='weights')
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
groups = {g.name: g for g in new.vertex_groups}


def bind(vi, weights):
    for g in list(me.vertices[vi].groups):
        new.vertex_groups[g.group].remove([vi])
    for name, w in weights.items():
        if w > 0:
            groups[name].add([vi], w, 'REPLACE')


for vi, pid in enumerate(vp):
    spec = PIECES[pid]
    if spec['bone']:
        bind(vi, {spec['bone']: 1.0})
    elif spec['blend']:
        top, bot, z1, z0 = spec['blend']
        t = min(1.0, max(0.0, (me.vertices[vi].co.z - z0) / (z1 - z0)))
        bind(vi, {top: t, bot: 1 - t})
for name in ('vpiece', 'part', 'piece'):
    if name in me.attributes:
        me.attributes.remove(me.attributes[name])

new.parent = arm
new.matrix_parent_inverse = arm.matrix_world.inverted()
mod = new.modifiers.new('Armature', 'ARMATURE')
mod.object = arm
bpy.data.objects.remove(old, do_unlink=True)
me.name = 'hof_operator_lowpoly'
new.name = 'hof_operator_lowpoly'

# Fallback colours if a texture is missing; at runtime the kit atlas and uniform textures replace them.
for name, rgb in (('OP_Kit', (.05, .05, .053)), ('OP_Uniform', (.04, .041, .044)), ('operator_team_patch', (.02, .02, .022))):
    bsdf = bpy.data.materials[name].node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = .8
    bsdf.inputs['Metallic'].default_value = 0

if os.environ.get('PREVIEW'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['PREVIEW'])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_skins=True, export_yup=True,
                          export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=False)
print('wrote', OUT)
