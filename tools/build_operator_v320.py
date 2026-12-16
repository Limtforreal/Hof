#!/usr/bin/env python3
"""HOF operator v3.2: low-poly black tactical operator.

Builds a flat-shaded, skinned mesh on the 49-joint rig and its clips
(Idle, Walk, Run, Idle_Gun, Run_Shoot) read from the source GLB, and writes a
GLB with only the new body. The source can be the shipped v320 file itself
(its rig and clips are kept), so the model can be rebuilt after edits:
  python3 tools/build_operator_v320.py assets/models/operators/hof_operator_v320.glb /tmp/op.glb

Primitives (one draw call each):
  OP_Uniform  shirt, pants, balaclava, hood. Box-projected UVs so a skin can
              put any fabric or camo texture on it at runtime.
  OP_Kit      plate carrier, pouches, belt, helmet, headset, knee pads,
              gloves, boots and the face. Vertex coloured.
  OP_Team     arm band and helmet IR patch, tinted per team at runtime.

Bind space of the rig: centimetres, +Z up, +Y forward, character's left at -X.
Usage: python3 tools/build_operator_v320.py <source glb> <out glb>
"""
import json, math, struct, sys
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
raw = open(SRC, 'rb').read()
jl = struct.unpack('<I', raw[12:16])[0]
G = json.loads(raw[20:20 + jl])
BIN = raw[20 + jl + 8:]

def read_acc(i):
    a = G['accessors'][i]; bv = G['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(BIN, dt, a['count'] * n, off).reshape(a['count'], n).copy()

skin = G['skins'][0]
JOINT_NAMES = [G['nodes'][j]['name'] for j in skin['joints']]
IBM = read_acc(skin['inverseBindMatrices']).reshape(-1, 4, 4)
JP = {}
for name, m in zip(JOINT_NAMES, IBM):
    JP[name] = np.linalg.inv(m.T)[:3, 3]
JI = {n: i for i, n in enumerate(JOINT_NAMES)}

def P(name):
    return JP[name].copy()

# --------------------------------------------------------------- palette
def hexc(h):
    h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
def lin(c):
    return [((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c]
COL = {k: lin(hexc(v)) for k, v in {
    'gear': '#1c1e20', 'gear2': '#141517', 'web': '#232528', 'strap': '#0f1011',
    'rubber': '#0b0b0c', 'helmet': '#191b1d', 'metal': '#2c2e31', 'skin': '#b07e62',
    'eye': '#140f0d', 'brow': '#2a1d16', 'sole': '#080808', 'glove': '#151617',
}.items()}

# --------------------------------------------------------------- geometry
class Part:
    def __init__(self):
        self.pos = []; self.nrm = []; self.uv = []; self.col = []; self.j = []; self.w = []
PRIMS = {'OP_Uniform': Part(), 'OP_Kit': Part(), 'OP_Team': Part()}

def norm(v):
    l = np.linalg.norm(v); return v / l if l > 1e-9 else v

def tri(prim, a, b, c, wa, wb, wc, color=None):
    """Flat-shaded triangle, counter-clockwise seen from outside."""
    pr = PRIMS[prim]
    n = norm(np.cross(b - a, c - a))
    ax = int(np.argmax(np.abs(n)))
    for p, w in ((a, wa), (b, wb), (c, wc)):
        pr.pos.append(p); pr.nrm.append(n)
        u, v = [(p[1], p[2]), (p[0], p[2]), (p[0], p[1])][ax]
        pr.uv.append((u / 45.0, -v / 45.0))
        pr.col.append(color or [1, 1, 1])
        js = sorted(w.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(x for _, x in js)
        jj = [JI[k] for k, _ in js] + [0] * (4 - len(js))
        ww = [x / tot for _, x in js] + [0.0] * (4 - len(js))
        pr.j.append(jj); pr.w.append(ww)

def quad(prim, a, b, c, d, wa, wb, wc, wd, color=None):
    tri(prim, a, b, c, wa, wb, wc, color); tri(prim, a, c, d, wa, wc, wd, color)

def W(*pairs):
    """W('Bone') or W(('A',.7),('B',.3))."""
    if len(pairs) == 1 and isinstance(pairs[0], str):
        return {pairs[0]: 1.0}
    out = {}
    for k, v in pairs:
        if v > 1e-4: out[k] = out.get(k, 0) + v
    return out

def ring(center, axis, ref, rx, ry, n, phase=0.0, offsets=None):
    """Points of an n-gon ellipse around `axis`; rx along `ref`, ry along axis x ref."""
    axis = norm(np.asarray(axis, float)); ref = norm(np.asarray(ref, float))
    side = norm(np.cross(axis, ref))
    pts = []
    for i in range(n):
        t = phase + 2 * math.pi * i / n
        o = offsets(t) if offsets else 0.0
        pts.append(np.asarray(center, float) + ref * rx * math.cos(t) + side * ry * math.sin(t) + axis * o)
    return pts

def loft(prim, rings, weights, color=None, cap0=False, cap1=False, mats=None):
    """Connect rings of equal size. weights[i] is a dict per ring (or a list of dicts per vertex).
    mats(i, k) may return (prim, color) for the quad between ring i..i+1 at segment k."""
    n = len(rings[0])
    def wv(i, k):
        w = weights[i]; return w[k] if isinstance(w, list) else w
    for i in range(len(rings) - 1):
        A, Bn = rings[i], rings[i + 1]
        for k in range(n):
            k2 = (k + 1) % n
            pm, cc = (prim, color)
            if mats:
                r = mats(i, k)
                if r: pm, cc = r
            quad(pm, A[k], A[k2], Bn[k2], Bn[k], wv(i, k), wv(i, k2), wv(i + 1, k2), wv(i + 1, k), cc)
    for flag, idx, rev in ((cap0, 0, True), (cap1, len(rings) - 1, False)):
        if not flag: continue
        R = rings[idx]; c = sum(R) / n; wc = wv(idx, 0)
        for k in range(n):
            a, b = R[k], R[(k + 1) % n]
            if rev: tri(prim, c, b, a, wc, wv(idx, (k + 1) % n), wv(idx, k), color)
            else: tri(prim, c, a, b, wc, wv(idx, k), wv(idx, (k + 1) % n), color)

def box(prim, center, size, w, color=None, rot=None, taper=1.0):
    """Axis box (optionally rotated by 3x3 `rot`); `taper` shrinks the +Z face in X/Y."""
    c = np.asarray(center, float); hx, hy, hz = [s / 2 for s in size]
    R = np.eye(3) if rot is None else np.asarray(rot, float)
    corners = []
    for z in (-hz, hz):
        t = taper if z > 0 else 1.0
        for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
            corners.append(c + R @ np.array([x * t, y * t, z]))
    b0, b1, b2, b3, t0, t1, t2, t3 = corners
    for f in ((b0, b3, b2, b1), (t0, t1, t2, t3), (b0, b1, t1, t0), (b1, b2, t2, t1), (b2, b3, t3, t2), (b3, b0, t0, t3)):
        quad(prim, *f, w, w, w, w, color)

def tube(prim, p0, p1, r0, r1, n, w0, w1, color=None, ref=(0, 0, 1), caps=(False, False), mid=None):
    axis = norm(np.asarray(p1, float) - np.asarray(p0, float))
    rings = [ring(p0, axis, ref, r0, r0, n, math.pi / n), ring(p1, axis, ref, r1, r1, n, math.pi / n)]
    ws = [w0, w1]
    if mid:
        for t, r, wm in mid:
            pass
    loft(prim, rings, ws, color, *caps)

def limb(prim, p0, p1, radii, wfun, n=8, ref=(0, 0, 1), color=None, caps=(False, False), squash=1.0):
    """Tube through stations [(t, r)], weights from wfun(t)."""
    p0 = np.asarray(p0, float); p1 = np.asarray(p1, float); axis = norm(p1 - p0)
    rings, ws = [], []
    for t, r in radii:
        rings.append(ring(p0 + (p1 - p0) * t, axis, ref, r, r * squash, n, math.pi / n)); ws.append(wfun(t))
    loft(prim, rings, ws, color, *caps)

def rot_z(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot_x(a):
    c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rot_y(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

U, K, T = 'OP_Uniform', 'OP_Kit', 'OP_Team'
v = lambda x, y, z: np.array([x, y, z], float)

# --------------------------------------------------------------- torso
# Rings (z, half width, half depth, centre y, weights). The shirt is mostly under the carrier.
TORSO = [
    (93.0, 15.2, 10.5, -0.6, W('mx_Hips')),
    (100.0, 17.0, 11.5, -0.4, W('mx_Hips')),
    (108.0, 16.6, 11.0, -0.8, W(('mx_Hips', .55), ('mx_Spine', .45))),
    (116.0, 15.6, 10.6, -1.4, W('mx_Spine')),
    (125.0, 16.4, 11.2, -2.4, W(('mx_Spine', .3), ('mx_Spine1', .7))),
    (135.0, 18.2, 12.2, -3.6, W(('mx_Spine1', .35), ('mx_Spine2', .65))),
    (144.0, 19.6, 11.6, -4.6, W('mx_Spine2')),
    (149.5, 17.4, 9.6, -5.4, W('mx_Spine2')),
    (153.0, 9.6, 7.4, -5.6, W(('mx_Spine2', .6), ('mx_Neck', .4))),
]
NT = 12
rings = [ring(v(0, cy, z), (0, 0, 1), (1, 0, 0), hw, hd, NT, math.pi / NT) for z, hw, hd, cy, _ in TORSO]
loft(U, rings, [t[4] for t in TORSO], cap0=True)

# hood / neck gaiter rolled around the neck (the reference has a thick collar under the helmet)
GAIT = [(149.0, 10.6, 9.4, -5.4, W(('mx_Spine2', .7), ('mx_Neck', .3))),
        (152.5, 10.0, 9.4, -5.2, W(('mx_Spine2', .35), ('mx_Neck', .65))),
        (155.5, 8.2, 8.4, -4.8, W('mx_Neck')),
        (159.5, 7.4, 8.0, -4.0, W(('mx_Neck', .5), ('mx_Head', .5)))]
loft(U, [ring(v(0, cy, z), (0, 0, 1), (1, 0, 0), hw, hd, NT, math.pi / NT) for z, hw, hd, cy, _ in GAIT], [g[4] for g in GAIT])

# --------------------------------------------------------------- head (balaclava + eye opening)
NH = 12
HEAD = [(158.5, 6.8, 7.6, -3.6), (161.5, 7.6, 8.8, -3.2), (164.5, 8.0, 9.4, -3.0), (166.6, 8.1, 9.6, -3.0),
        (170.2, 8.1, 9.5, -3.2), (173.5, 7.7, 9.0, -3.6), (176.5, 6.6, 7.8, -4.0), (178.6, 4.4, 5.4, -4.2)]
hr = [ring(v(0, cy, z), (0, 0, 1), (1, 0, 0), hw, hd, NH, 0.0) for z, hw, hd, cy in HEAD]
# ring points start at +X and go towards +Y: segment k spans angles k*30..(k+1)*30 deg. Front (+Y) = 90 deg.
def head_mat(i, k):
    if i == 3 and k in (2, 3):  # 60-120 deg: the eye opening band
        return (K, COL['skin'])
    return None
loft(U, hr, [W('mx_Head')] * len(hr), cap1=True, mats=head_mat)
# nose bridge under the balaclava, brow ridge, eyes
hc = HEAD[3]
fy = hc[3] + hc[2] * math.sin(math.radians(75))  # front plane of the eye band
for sx in (-1, 1):
    box(K, v(sx * 3.1, 5.75, 168.4), (2.5, 0.5, 1.15), W('mx_Head'), COL['eye'])
    box(K, v(sx * 3.2, 5.85, 169.9), (3.2, 0.6, 0.55), W('mx_Head'), COL['brow'])
box(U, v(0, fy + 0.6, 165.4), (2.6, 2.0, 2.6), W('mx_Head'), taper=.7)

# --------------------------------------------------------------- helmet (high-cut), headset, NVG mount
HC = (0.0, -3.6)
def hel_off(t):  # lower edge: high at the front, cut over the ears, low at the back
    f = math.sin(t)          # +1 front, -1 back
    return 1.6 * f + (-1.4 if f < -0.3 else 0.0)
HEL = [(169.0, 9.7, 11.0, True), (172.6, 9.9, 11.2, False), (176.2, 9.0, 10.3, False),
       (179.2, 7.0, 8.2, False), (181.2, 3.8, 4.6, False)]
helr = [ring(v(HC[0], HC[1], z), (0, 0, 1), (1, 0, 0), a, b, 14, 0.0, hel_off if low else None) for z, a, b, low in HEL]
loft(K, helr, [W('mx_Head')] * len(helr), COL['helmet'], cap1=True)
# inner lip so the shell reads as a shell from below
lip = [ring(v(HC[0], HC[1], 169.6), (0, 0, 1), (1, 0, 0), 8.6, 9.8, 14, 0.0, hel_off)]
loft(K, [helr[0], lip[0]], [W('mx_Head')] * 2, COL['strap'])
for sx in (-1, 1):
    box(K, v(sx * 10.0, HC[1] - 0.6, 172.4), (1.1, 11.5, 1.5), W('mx_Head'), COL['metal'])   # ARC rails
    # ear cup + mount arm
    tube(K, v(sx * 8.4, -2.6, 165.2), v(sx * 11.6, -2.6, 165.2), 3.9, 3.5, 8, W('mx_Head'), W('mx_Head'), COL['rubber'], ref=(0, 0, 1), caps=(False, True))
    box(K, v(sx * 11.0, -2.6, 169.0), (1.0, 1.6, 5.0), W('mx_Head'), COL['rubber'])
    box(K, v(sx * 11.7, -2.6, 165.2), (0.6, 2.6, 2.6), W('mx_Head'), COL['metal'])
box(K, v(0, HC[1] + 11.0, 174.4), (4.2, 1.6, 3.2), W('mx_Head'), COL['metal'])           # NVG shroud
box(K, v(0, HC[1] + 11.6, 172.3), (3.0, 1.4, 1.6), W('mx_Head'), COL['rubber'])
box(K, v(0, HC[1] - 9.2, 177.0), (5.6, 2.0, 3.6), W('mx_Head'), COL['gear2'], rot=rot_x(.5))  # counterweight pouch
box(T, v(0, HC[1] - 8.4, 179.6), (3.0, 0.5, 2.0), W('mx_Head'), rot=rot_x(.75))                 # IR patch
box(K, v(0, HC[1] + 1.0, 181.0), (4.5, 6.0, 0.7), W('mx_Head'), COL['web'])                     # velcro top

# --------------------------------------------------------------- arms
def arm(side):
    L = side == 'L'; sx = -1 if L else 1
    up, lo, wr = P('UpperArm' + side), P('LowerArm' + side), P('Wrist' + side)
    sh = P('mx_' + ('Left' if L else 'Right') + 'Shoulder')
    up_name, lo_name, wr_name = 'UpperArm' + side, 'LowerArm' + side, 'Wrist' + side
    start = up + v(-sx * 3.0, 0, 0.2)
    def wu(t):
        return W(('mx_Spine2', .45 * (1 - smooth(0, .3, t))), (up_name, 1 - .45 * (1 - smooth(0, .3, t)) - .5 * smooth(.82, 1.0, t)), (lo_name, .5 * smooth(.82, 1.0, t)))
    limb(U, start, lo, [(0, 6.6), (.18, 6.7), (.55, 6.3), (.85, 5.6), (1.0, 5.3)], wu, n=8, ref=(0, 0, 1))
    def wl(t):
        return W((up_name, .5 * (1 - smooth(0, .18, t))), (lo_name, 1 - .5 * (1 - smooth(0, .18, t)) - .35 * smooth(.85, 1, t)), (wr_name, .35 * smooth(.85, 1, t)))
    limb(U, lo, wr + v(-sx * 1.0, 0, 0), [(0, 5.3), (.3, 5.1), (.75, 4.4), (1.0, 4.2)], wl, n=8, ref=(0, 0, 1))
    # sleeve wrinkles at the elbow and the forearm
    limb(U, lo + v(-sx * 1.4, 0, 0), lo + v(sx * 1.6, 0, 0), [(0, 5.6), (.5, 5.9), (1, 5.4)], lambda t: W((up_name, .5 * (1 - t)), (lo_name, .5 + .5 * t)), n=8)
    # shoulder pocket with patch on the outer upper arm
    pc = up + (lo - up) * .32
    box(U, pc + v(0, 1.2, 6.0), (8.5, 7.0, 1.4), W(up_name), rot=rot_x(-.35))
    box(K, pc + v(0, 1.0, 6.9), (5.0, 4.0, 0.5), W(up_name), COL['web'], rot=rot_x(-.35))
    # glove: cuff, back of hand, knuckle guard, four fingers in two segments, thumb
    limb(K, wr + v(-sx * 3.2, 0, 0), wr + v(sx * 1.0, 0, 0), [(0, 4.9), (1, 4.7)], lambda t: W((lo_name, .6 * (1 - t)), (wr_name, .4 + .6 * t)), n=8, color=COL['glove'], caps=(False, False))
    mid = P('Middle1' + side)
    hand_len = abs(mid[0] - wr[0])
    box(K, v(wr[0] + sx * hand_len / 2, wr[1] + 0.4, wr[2] - 0.3), (hand_len + 1.0, 8.6, 3.4), W(wr_name), COL['glove'])
    box(K, v(mid[0] - sx * 1.6, wr[1] + 0.4, wr[2] + 1.6), (3.0, 8.0, 0.9), W(wr_name), COL['rubber'])
    fingers = [('Index', 1.0), ('Middle', 1.0), ('Ring', .95), ('Pinky', .8)]
    for fname, s in fingers:
        n1 = ('mx_' + ('Left' if L else 'Right') + 'Hand' + fname + '1') if fname != 'Middle' else 'Middle1' + side
        n2 = 'mx_' + ('Left' if L else 'Right') + 'Hand' + fname + '2'
        a, b = P(n1), P(n2)
        tip = b + (b - a) * 1.55
        limb(K, a - (b - a) * .15, b, [(0, 1.15 * s), (1, 1.05 * s)], lambda t, n1=n1: W(n1), n=6, color=COL['glove'], squash=.85)
        limb(K, b, tip, [(0, 1.05 * s), (1, .9 * s)], lambda t, n2=n2: W(n2), n=6, color=COL['glove'], caps=(False, True), squash=.85)
    t1 = 'mx_' + ('Left' if L else 'Right') + 'HandThumb1'; t2 = 'mx_' + ('Left' if L else 'Right') + 'HandThumb2'
    a, b = P(t1), P(t2)
    limb(K, a - (b - a) * .5, b, [(0, 1.7), (1, 1.3)], lambda t: W(t1), n=6, color=COL['glove'])
    limb(K, b, b + (b - a) * 1.25, [(0, 1.3), (1, 1.05)], lambda t: W(t2), n=6, color=COL['glove'], caps=(False, True))
    # team arm band on the upper arm
    bc = up + (lo - up) * .62
    limb(T, bc - v(sx * 1.6, 0, 0), bc + v(sx * 1.6, 0, 0), [(0, 6.55), (1, 6.4)], lambda t: W(up_name), n=8)
arm('L'); arm('R')

# --------------------------------------------------------------- legs
def leg(side):
    L = side == 'L'; sx = -1 if L else 1; pre = 'mx_' + ('Left' if L else 'Right')
    hip, knee, ank, toe = P(pre + 'UpLeg'), P(pre + 'Leg'), P(pre + 'Foot'), P(pre + 'ToeBase')
    th, sh, ft, tb = pre + 'UpLeg', pre + 'Leg', pre + 'Foot', pre + 'ToeBase'
    top = hip + v(sx * 0.2, -0.4, 3.0)
    def wt(t):
        a = .4 * (1 - smooth(0, .22, t)); c = .5 * smooth(.86, 1.0, t)
        return W(('mx_Hips', a), (th, 1 - a - c), (sh, c))
    limb(U, top, knee + v(0, .8, 0), [(0, 9.6), (.25, 9.3), (.6, 8.2), (.88, 7.2), (1, 7.0)], wt, n=10, ref=(1, 0, 0))
    def ws(t):
        a = .5 * (1 - smooth(0, .14, t)); c = .3 * smooth(.85, 1, t)
        return W((th, a), (sh, 1 - a - c), (ft, c))
    limb(U, knee + v(0, .8, 0), ank + v(0, 0.6, 12.0), [(0, 7.4), (.35, 7.2), (.8, 6.6), (.92, 7.3), (1, 6.9)], ws, n=10, ref=(1, 0, 0))
    # cargo pocket with flap on the outer thigh, smaller one on the shin
    cp = hip + (knee - hip) * .52
    box(U, cp + v(sx * 8.4, 1.2, 0), (2.4, 10.5, 13.0), W(th), rot=rot_y(sx * .08))
    box(U, cp + v(sx * 9.4, 1.2, 6.0), (1.2, 11.0, 3.0), W(th))
    sp = knee + (ank - knee) * .45
    box(U, sp + v(sx * 6.6, 1.0, 0), (1.6, 6.5, 8.0), W(sh))
    # knee pad: hard cap over a soft pad, strap around the knee
    kp = knee + v(0, 7.0, -0.5)
    box(K, kp, (10.4, 2.8, 13.0), W(sh), COL['gear2'], rot=rot_x(.12))
    box(K, kp + v(0, 1.4, 0.3), (8.2, 1.6, 9.4), W(sh), COL['rubber'], rot=rot_x(.12), taper=.86)
    limb(K, knee + v(0, .8, -5.6), knee + v(0, .8, -7.2), [(0, 7.25), (1, 7.2)], lambda t: W(sh), n=10, color=COL['strap'], ref=(1, 0, 0))
    limb(K, knee + v(0, .8, 4.6), knee + v(0, .8, 6.0), [(0, 7.6), (1, 7.5)], lambda t: W((th, .4), (sh, .6)), n=10, color=COL['strap'], ref=(1, 0, 0))
    # boot: shaft, upper, toe box, sole, laces
    limb(K, ank + v(0, 0.6, -2.0), ank + v(0, 0.6, 11.0), [(0, 6.0), (1, 6.3)], lambda t: W((sh, .3 + .5 * t), (ft, .7 - .5 * t)), n=10, color=COL['rubber'], ref=(1, 0, 0))
    heel_y = ank[1] - 8.2; mid_y = toe[1] - 2.0; toe_y = toe[1] + 6.0
    box(K, v(ank[0], (heel_y + mid_y) / 2, 5.6), (10.6, mid_y - heel_y, 9.6), W(ft), COL['rubber'])
    box(K, v(toe[0] * .5 + ank[0] * .5, (mid_y + toe_y) / 2, 3.6), (10.2, toe_y - mid_y, 6.4), W(tb), COL['rubber'], taper=.82)
    box(K, v(ank[0], (heel_y + mid_y) / 2, 1.0), (11.4, mid_y - heel_y + 0.8, 2.0), W(ft), COL['sole'])
    box(K, v(toe[0] * .5 + ank[0] * .5, (mid_y + toe_y) / 2 + .4, 1.0), (11.0, toe_y - mid_y + .8, 2.0), W(tb), COL['sole'])
    for i in range(4):
        y = ank[1] + 1.5 + i * 2.6
        box(K, v(ank[0], y + 4.0, 10.6 - i * 1.4), (5.0, 0.7, 0.6), W(ft), COL['strap'])
leg('L'); leg('R')

# --------------------------------------------------------------- plate carrier
S1, S2 = 'mx_Spine1', 'mx_Spine2'
FW = W((S1, .45), (S2, .55))
front_y = 10.2
box(K, v(0, front_y, 134.0), (30.0, 3.4, 25.0), FW, COL['gear'])                       # front plate bag
box(K, v(0, -17.8, 135.0), (31.0, 3.4, 28.0), FW, COL['gear'])                         # back plate bag
box(K, v(0, -20.2, 133.0), (25.0, 2.6, 21.0), FW, COL['gear2'])                        # back panel
# cummerbund: ring around the ribs that joins the plates
CB = [(119.0, 18.3, 13.0, -3.2), (130.0, 19.6, 13.8, -3.8)]
loft(K, [ring(v(0, cy, z), (0, 0, 1), (1, 0, 0), a, b, NT, math.pi / NT) for z, a, b, cy in CB], [W((S1, .7), ('mx_Spine', .3)), FW], COL['gear2'])
for z in (122.0, 126.5):  # MOLLE rows on the cummerbund
    loft(K, [ring(v(0, -3.4, z), (0, 0, 1), (1, 0, 0), 19.3, 13.8, NT, math.pi / NT), ring(v(0, -3.4, z + 1.0), (0, 0, 1), (1, 0, 0), 19.3, 13.8, NT, math.pi / NT)], [W(S1)] * 2, COL['strap'])
# shoulder straps over the trapezius, padded
for sx in (-1, 1):
    x = sx * 9.6
    box(K, v(x, front_y - 1.0, 145.6), (6.2, 2.6, 6.0), W(S2), COL['gear'], rot=rot_x(-.25))
    box(K, v(x, -4.2, 151.2), (6.4, 15.0, 2.4), W(S2), COL['gear'])
    box(K, v(x, -15.6, 146.8), (6.2, 2.6, 7.0), W(S2), COL['gear'], rot=rot_x(.3))
    box(K, v(x, front_y + 1.0, 146.2), (2.4, 1.2, 4.0), W(S2), COL['metal'])           # buckles
# admin / MOLLE panel above the pouches: raised webbing strips
box(K, v(0, front_y + 2.0, 141.0), (24.0, 1.0, 8.0), W(S2), COL['gear2'])
for i in range(3):
    box(K, v(0, front_y + 2.7, 138.4 + i * 2.6), (24.4, 0.6, 1.0), W(S2), COL['strap'])
# four rifle mag pouches with flaps and pull tabs
for i, x in enumerate((-10.8, -3.6, 3.6, 10.8)):
    pc = v(x, front_y + 4.4, 127.0)
    box(K, pc, (6.6, 5.4, 15.0), FW, COL['web'])
    box(K, pc + v(0, 0.3, 7.6), (6.9, 6.0, 1.6), FW, COL['gear2'])
    box(K, pc + v(0, 3.0, 5.8), (5.6, 0.6, 3.4), FW, COL['gear2'])
    box(K, pc + v(0, 3.4, 4.2), (2.2, 0.6, 1.6), FW, COL['strap'])
    for z in (-3.5, 1.0):
        box(K, pc + v(0, 2.9, z), (6.8, 0.5, 0.8), FW, COL['strap'])
# radio pouch + antenna on the left back, IFAK on the right
box(K, v(-15.0, -14.6, 131.0), (6.4, 6.0, 12.0), FW, COL['web'])
limb(K, v(-15.8, -15.2, 137.0), v(-17.4, -16.8, 166.0), [(0, .55), (1, .35)], lambda t: W(S2), n=5, color=COL['rubber'], caps=(False, True))
box(K, v(15.6, -13.8, 129.0), (6.6, 6.4, 9.0), FW, COL['web'])

# --------------------------------------------------------------- belt, buckle, waist pouches
BELT = [(100.0, 18.5, 12.7, -0.4), (105.6, 18.2, 12.5, -0.6)]
loft(K, [ring(v(0, cy, z), (0, 0, 1), (1, 0, 0), a, b, NT, math.pi / NT) for z, a, b, cy in BELT], [W('mx_Hips')] * 2, COL['strap'])
box(K, v(0, 12.4, 102.8), (6.4, 1.6, 4.4), W('mx_Hips'), COL['metal'])
box(K, v(0, 13.0, 102.8), (3.8, 0.8, 2.6), W('mx_Hips'), COL['rubber'])
for sx in (-1, 1):
    # big utility pouch on each hip, slightly forward like the reference
    box(K, v(sx * 18.6, 5.4, 99.0), (4.8, 8.6, 10.6), W('mx_Hips'), COL['web'], rot=rot_z(sx * .45))
    box(K, v(sx * 19.0, 5.8, 104.4), (5.2, 9.0, 1.8), W('mx_Hips'), COL['gear2'], rot=rot_z(sx * .45))
    box(K, v(sx * 15.6, -10.6, 100.0), (6.0, 4.2, 7.4), W('mx_Hips'), COL['web'])         # pistol-mag pouch
    # thigh drop strap
    limb(K, P('mx_' + ('Left' if sx < 0 else 'Right') + 'UpLeg') + v(0, 0, -18.0), P('mx_' + ('Left' if sx < 0 else 'Right') + 'UpLeg') + v(0, 0, -20.0), [(0, 9.25), (1, 9.15)],
         lambda t, sx=sx: W('mx_' + ('Left' if sx < 0 else 'Right') + 'UpLeg'), n=10, color=COL['strap'], ref=(1, 0, 0))

# --------------------------------------------------------------- write glb
out = {'asset': {'version': '2.0', 'generator': 'HOF build_operator_v320.py'}, 'scene': 0,
       'scenes': [{'name': 'Scene', 'nodes': G['scenes'][0]['nodes']}],
       'nodes': json.loads(json.dumps(G['nodes'])), 'skins': [], 'animations': [], 'meshes': [], 'materials': [],
       'accessors': [], 'bufferViews': [], 'buffers': []}
blob = bytearray()

def push_view(data, target=None):
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob.extend(data)
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: bv['target'] = target
    out['bufferViews'].append(bv); return len(out['bufferViews']) - 1

def push_acc(arr, ctype, typ, target=None, minmax=False, normalized=False):
    arr = np.ascontiguousarray(arr)
    view = push_view(arr.tobytes(), target)
    a = {'bufferView': view, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if normalized: a['normalized'] = True
    if minmax:
        a['min'] = [float(x) for x in arr.min(0)]; a['max'] = [float(x) for x in arr.max(0)]
    out['accessors'].append(a); return len(out['accessors']) - 1

def copy_acc(i):
    a = dict(G['accessors'][i]); src = read_acc(i)
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    view = push_view(src.astype(dt).tobytes())
    a.pop('byteOffset', None); a['bufferView'] = view
    out['accessors'].append(a); return len(out['accessors']) - 1

sk = dict(skin); sk['inverseBindMatrices'] = copy_acc(skin['inverseBindMatrices']); out['skins'].append(sk)
for an in G['animations']:
    remap = {}
    samplers = []
    for s in an['samplers']:
        for key in ('input', 'output'):
            if s[key] not in remap: remap[s[key]] = copy_acc(s[key])
        samplers.append({'input': remap[s['input']], 'output': remap[s['output']], 'interpolation': s.get('interpolation', 'LINEAR')})
    out['animations'].append({'name': an['name'], 'channels': an['channels'], 'samplers': samplers})

MATS = {
    'OP_Uniform': {'name': 'OP_Uniform', 'pbrMetallicRoughness': {'baseColorFactor': lin(hexc('#25272a')) + [1], 'metallicFactor': 0, 'roughnessFactor': .92}},
    'OP_Kit': {'name': 'OP_Kit', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': .78}},
    'OP_Team': {'name': 'operator_team_patch', 'pbrMetallicRoughness': {'baseColorFactor': lin(hexc('#2f6fd6')) + [1], 'metallicFactor': 0, 'roughnessFactor': .6}},
}
prims = []
stats = {}
for name, pr in PRIMS.items():
    if not pr.pos: continue
    out['materials'].append(MATS[name]); mi = len(out['materials']) - 1
    pos = np.array(pr.pos, np.float32); nrm = np.array(pr.nrm, np.float32)
    attrs = {'POSITION': push_acc(pos, 5126, 'VEC3', 34962, True), 'NORMAL': push_acc(nrm, 5126, 'VEC3', 34962),
             'TEXCOORD_0': push_acc(np.array(pr.uv, np.float32), 5126, 'VEC2', 34962),
             'JOINTS_0': push_acc(np.array(pr.j, np.uint8), 5121, 'VEC4', 34962),
             'WEIGHTS_0': push_acc(np.array(pr.w, np.float32), 5126, 'VEC4', 34962)}
    if name == 'OP_Kit':
        attrs['COLOR_0'] = push_acc(np.array(pr.col, np.float32), 5126, 'VEC3', 34962)
    idx = np.arange(len(pos), dtype=np.uint16 if len(pos) < 65536 else np.uint32)
    ia = push_acc(idx, 5123 if idx.dtype == np.uint16 else 5125, 'SCALAR', 34963)
    prims.append({'attributes': attrs, 'indices': ia, 'material': mi})
    stats[name] = len(pos) // 3
out['meshes'].append({'name': 'hof_operator_lowpoly', 'primitives': prims})
# node 1 carries the body; node 2 (the old visor) stays as an empty attach node so node indices hold
out['nodes'][1] = {'name': 'hof_operator_lowpoly', 'mesh': 0, 'skin': 0}
out['nodes'][2] = {'name': 'operator_attach'}
while len(blob) % 4: blob.append(0)
out['buffers'].append({'byteLength': len(blob)})
js = json.dumps(out, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
open(OUT, 'wb').write(glb)
print('wrote', OUT, len(glb), 'bytes; triangles', stats, 'total', sum(stats.values()))
