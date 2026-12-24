"""Builds HOF's original optics line (v370) with Blender's Python module.

  R1 open reflex       (catalog id `red_dot`,   assets/models/optics/v370/optic_reflex.glb)
  H2 holographic       (catalog id `holo`,      optic_holo.glb)
  T3 3x scope          (catalog id `optic_3x`,  optic_t3.glb; also the frost dragon 4x)
  V6 1-6x tactical     (catalog id `optic_6x`,  optic_6x.glb)
  L8 long-range        (catalog id `sniper_8x`, optic_8x.glb)

Run: <venv with bpy>/bin/python tools/weapons_v370/build_optics.py
Writes the models, one baked AO atlas per optic (assets/textures/weapons_v370/optic_<id>_ao.webp) and
tools/weapons_v370/optics.json: the sight geometry the runtime needs (optical axis height above the rail,
rear lens plane and clear aperture), consumed by patch_runtime.py.

Every optic shares one design language: a camo-able anodised body (hof_frame), dark steel mounts and
knobs, a ribbed rubber magnification ring, and one copper accent (ring, lever or zero stop). Lenses are
coated glass (tinted reflections, mostly transparent) and the tubes are hollow, so aiming through a sight
shows the scene, never a black disc. Origin: rail top centre under the mount, +f towards the muzzle.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import hofkit as K  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'optics', 'v370')
AO = os.path.join(ROOT, 'assets', 'textures', 'weapons_v370')

# Lens coating tint: the colour of the reflections on the glass.
COATINGS = {
    'optic_reflex': (0.75, 0.86, 1.0),
    'optic_holo': (0.42, 0.78, 1.0),
    'optic_t3': (0.5, 0.7, 1.0),
    'optic_6x': (0.75, 0.5, 1.0),
    'optic_8x': (0.6, 0.48, 1.0),
}


def mats(coat):
    M = K.material
    T = {
        'frame': M('hof_frame', (0.05, 0.053, 0.057), 0.6, 0.42),     # camo surface: body, hood, tube
        'steel': M('hof_steel', (0.03, 0.031, 0.033), 0.85, 0.36),    # mounts, rings, knobs
        'bright': M('hof_bright', (0.5, 0.5, 0.5), 1.0, 0.24),        # screws, index marks
        'rubber': M('hof_rubber', (0.022, 0.023, 0.025), 0.0, 0.88),  # eye cups, magnification ring
        'accent': M('hof_accent', (0.74, 0.39, 0.17), 0.94, 0.28),    # copper signature
        'glass': M('hof_glass lens', (0.012, 0.016, 0.024), 0.0, 0.03, alpha=0.16),
        'emit': M('hof_emit reticle', (1.0, 0.09, 0.04), 0.0, 0.5, emission=(1.0, 0.09, 0.04)),
    }
    bsdf = T['glass'].node_tree.nodes['Principled BSDF']
    bsdf.inputs['IOR'].default_value = 1.85
    bsdf.inputs['Specular Tint'].default_value = (*coat, 1.0)
    return T


def moved(pts, da, db):
    return [(a + da, b + db) for a, b in pts]


def clamp_section(top, W=0.0125):
    """Picatinny clamp seen from the front (x, u): the rail top is u = 0, the jaws hook under its flanks."""
    return [(-W, top), (W, top), (W, -0.0048), (W - 0.0016, -0.0064), (0.0098, -0.0064), (0.0109, -0.0047),
            (0.0109, -0.0031), (0.0081, 0.0003), (-0.0081, 0.0003), (-0.0109, -0.0031), (-0.0109, -0.0047),
            (-0.0098, -0.0064), (-(W - 0.0016), -0.0064), (-W, -0.0048)]


def cross_bolt(fc, W, small, T, u=-0.0025):
    """Hex nut on the left, socket head on the right."""
    nut = K.lathe('cross nut', [(-W + 0.0004, 0.0), (-W + 0.0004, 0.0043), (-W - 0.0032, 0.0043), (-W - 0.0037, 0.0034), (-W - 0.0037, 0.0)],
                  T['steel'], segs=6, center=(u, fc), axis='x', phase=math.pi / 6)
    small.append(nut)
    small.append(K.lathe('bolt tip', [(-W - 0.0037, 0.0), (-W - 0.0037, 0.0019), (-W - 0.0048, 0.0016), (-W - 0.0048, 0.0)], T['bright'], segs=12,
                         center=(u, fc), axis='x'))
    head = K.lathe('bolt head', [(W - 0.0004, 0.0), (W - 0.0004, 0.0037), (W + 0.0024, 0.0037), (W + 0.0029, 0.003), (W + 0.0029, 0.0)], T['steel'],
                   segs=20, center=(u, fc), axis='x')
    K.cut(head, K.lathe('hex', [(W + 0.001, 0.0017), (W + 0.004, 0.0017)], None, segs=6, center=(u, fc), axis='x'))
    small.append(head)


def lens(name, f, r, axis_u, T, front=True, thick=0.0016, dome=0.0011):
    """Coated glass element: flat inner face, gently domed outer face (front=True: outer face towards +f)."""
    s = 1 if front else -1
    prof = [(f - s * thick / 2, 0.0), (f - s * thick / 2, r), (f + s * thick / 2, r), (f + s * (thick / 2 + dome * 0.62), r * 0.62),
            (f + s * (thick / 2 + dome), 0.0)]
    return K.lathe(name, prof, T['glass'], segs=32, center=(0.0, axis_u))


def knurl(depth, above, step=2):
    """Radial perturbation for lathes: grooves on every `step`-th segment of rings wider than `above`."""
    return lambda i, r: r - depth if (r > above and i % step == 0) else r


def ribs(height, above):
    return lambda i, r: r + height if (r > above and i % 4 < 2) else r


def fin(name, axis_u, f, r, angle, size, mat):
    """Throw lever standing on a ring of radius r at `angle` degrees from the top towards +x."""
    a = math.radians(angle)
    h = size[1]
    c = (math.sin(a) * (r + h / 2 - 0.001), axis_u + math.cos(a) * (r + h / 2 - 0.001), f)
    return K.box(name, size, c, mat, rot=(0, -angle, 0))


def ring_mount(fc, axis_u, r_in, r_out, width, T, parts, small, W=0.0128, clamp_top=0.0095):
    """Single scope ring on its own picatinny clamp, split cap with ears and screws."""
    clamp = K.section('ring clamp', clamp_section(clamp_top, W), fc - 0.011, fc + 0.011, T['steel'])
    parts.append(clamp)
    stem_top = axis_u - r_in * 0.6
    stem = K.profile('ring stem', [(fc - width / 2, clamp_top - 0.001), (fc + width / 2, clamp_top - 0.001), (fc + width / 2, stem_top),
                                   (fc - width / 2, stem_top)], 0.0215, T['steel'])
    K.cut(stem, K.lathe('stem bore', [(fc - 0.02, r_in + 0.0002), (fc + 0.02, r_in + 0.0002)], None, segs=40, center=(0.0, axis_u)))
    parts.append(stem)
    ring = K.ring_tube('ring', r_out, r_in + 0.0001, fc - width / 2, fc + width / 2, T['steel'], center=(0.0, axis_u), segs=36)
    ears = [K.box('ear', (0.0062, 0.0074, width), (sd * (r_out + 0.0018), axis_u, fc), None) for sd in (1, -1)]
    ring = K.union(ring, *ears)
    K.cut(ring, K.box('split', (0.08, 0.0007, width + 0.01), (0.0, axis_u, fc), None))
    parts.append(ring)
    for sd in (1, -1):
        for df in (-width * 0.25, width * 0.25):
            small.append(K.lathe('ring screw', [(axis_u + 0.0035, 0.0), (axis_u + 0.0035, 0.0021), (axis_u + 0.0052, 0.0021), (axis_u + 0.0056, 0.0016),
                                                (axis_u + 0.0056, 0.0)], T['bright'], segs=14, center=(sd * (r_out + 0.0018), fc + df), axis='u'))
    cross_bolt(fc, W, small, T)


def tick_ring(name, axis, center, radius, level, count, mat, long_every=5, size=(0.0006, 0.0032, 0.0005)):
    """Index marks around a knob: `axis` 'u' (centre = (x, f), level = u) or 'x' (centre = (u, f), level = x)."""
    marks = []
    for k in range(count):
        a = 2 * math.pi * k / count
        tall = size[1] * (1.0 if k % long_every == 0 else 0.55)
        if axis == 'u':
            c = (center[0] + math.cos(a) * radius, level - tall / 2, center[1] + math.sin(a) * radius)
            marks.append(K.box('tick', (size[0], tall, size[2]), c, None, rot=(0, 0, -math.degrees(a))))
        else:
            c = (level - tall / 2 * (1 if level > 0 else -1), center[0] + math.cos(a) * radius, center[1] + math.sin(a) * radius)
            marks.append(K.box('tick', (tall, size[0], size[2]), c, None, rot=(math.degrees(a), 0, 0)))
    j = K.join(name, *marks)
    j.data.materials.clear()
    j.data.materials.append(mat)
    return j


# ---------------------------------------------------------------------------------------------
# R1 open reflex: one wide thin-framed window standing in front of a small body. Sizes measured from the owner's
# reference sheet (1 px = 0.1124 mm: its clamp is as wide as the picatinny clamp below).


def build_reflex():
    K.reset()
    T = mats(COATINGS['optic_reflex'])
    # Gunmetal with bare metal on the worn edges, as in the reference.
    edge = K.material('hof_steel edge', (0.3, 0.3, 0.31), 0.9, 0.3)
    dot = K.material('hof_emit amber', (1.0, 0.52, 0.12), 0.0, 0.5, emission=(1.0, 0.52, 0.12))
    A, W = 0.0323, 0.0118
    F0, F1 = 0.0074, 0.0111  # the window frame, rear to front
    parts, small = [], []

    top = 0.0055
    # Wider jaw tips than clamp_section: its 0.4 mm tips make the chamfer close the rail opening.
    half = [(W - 0.0018, top), (W, top - 0.0018), (W, -0.0052), (W - 0.0012, -0.0064), (0.0091, -0.0064), (0.0109, -0.0044), (0.0109, -0.0031), (0.0081, 0.0003)]
    parts.append(K.section('clamp', half + [(-x, u) for x, u in reversed(half)], -0.0142, 0.0142, T['steel']))
    for sd in (1, -1):
        parts.append(K.box('clamp block', (0.0016, 0.0092, 0.0141), (sd * W, 0.0002, 0.0004), T['steel']))

    # Clamp screw: knurled thumb knob on the left, flush slotted head on the right.
    parts.append(K.lathe('screw neck', [(-W + 0.0004, 0.0036), (-W - 0.0028, 0.0036)], T['steel'], segs=24, center=(0.0008, 0.0), axis='x'))
    knob = K.lathe('knob', [(-W - 0.0024, 0.0), (-W - 0.0024, 0.0043), (-W - 0.0051, 0.0043), (-W - 0.0057, 0.0037), (-W - 0.0057, 0.0)], T['steel'],
                   segs=48, center=(0.0008, 0.0), axis='x', radial=knurl(0.0003, 0.004))
    K.cut(knob, K.box('knob slot', (0.0026, 0.0011, 0.02), (-W - 0.0057, 0.0008, 0.0), None))
    parts.append(knob)
    head = K.lathe('screw head', [(W, 0.0), (W, 0.0041), (W + 0.0014, 0.0041), (W + 0.0018, 0.0037), (W + 0.0018, 0.0)], T['steel'], segs=28,
                   center=(0.0004, 0.0002), axis='x')
    K.cut(head, K.box('coin slot', (0.0016, 0.0012, 0.02), (W + 0.0019, 0.0004, 0.0002), None, rot=(37, 0, 0)))
    parts.append(head)

    # Body: a shelf, a front plate and a foot around side pockets that show the battery barrel.
    w = 0.0232
    body = K.profile('body', [(-0.0071, top - 0.0004), (F0 + 0.0002, top - 0.0004), (F0 + 0.0002, 0.019), (0.0046, 0.019), (0.0034, 0.0186), (-0.0071, 0.0186)],
                     w, T['frame'])
    for sd in (1, -1):
        K.cut(body, K.profile('pocket', [(-0.0085, 0.0091), (0.0004, 0.0091), (0.0026, 0.0099), (0.0054, 0.0118), (0.0054, 0.0164), (-0.0085, 0.0164)],
                              0.0052, None, x=sd * w / 2))
    parts.append(body)
    for sd in (1, -1):
        parts.append(K.lathe('battery barrel', [(0.0088, 0.0031), (0.0167, 0.0031)], T['frame'], segs=24, center=(sd * (w / 2 - 0.0035), -0.0037), axis='u'))
    parts.append(K.section('button', moved(K.rounded_rect(0.0129, 0.0097, 0.0026, 5), 0.0, 0.0117), F0 - 0.0004, 0.0104, T['steel']))

    frame = K.section('window frame', moved(K.rounded_rect(0.0463, 0.0296, 0.0068, 8), 0.0, A), F0, F1, T['frame'])
    K.cut(frame, K.section('window', moved(K.rounded_rect(0.0421, 0.0262, 0.0053, 8), 0.0, A), 0.0, 0.03, None))
    parts.append(frame)
    small.append(K.section('glass', moved(K.rounded_rect(0.0423, 0.0264, 0.0054, 6), 0.0, A), 0.0089, 0.0097, T['glass']))
    small.append(K.lathe('reticle dot', [(0.0087, 0.0), (0.0087, 0.00055), (0.0088, 0.00055), (0.0088, 0.0)], dot, segs=12, center=(0.0, A)))
    for o in parts:
        if o.name.split('.')[0] in ('clamp', 'clamp block', 'body', 'button', 'window frame'):
            K.finish(o, bevel=0.00028, segments=1, edge=edge)
        else:
            K.finish(o, bevel=0.0, sharp=34)
    finish_all([], small)
    for o in parts:
        K.box_uv(o, scale=0.08)  # fine grain: the flat rear plate fills the view while aiming
    return parts + small, {'centerY': A, 'rearZ': -F0, 'clearHeight': 0.0262}


# ---------------------------------------------------------------------------------------------
# H2 holographic: square window in an open hood, battery body below, copper QD lever.


def build_holo():
    K.reset()
    T = mats(COATINGS['optic_holo'])
    A = 0.0362
    parts, small = [], []
    W = 0.0125
    clamp = K.section('clamp', clamp_section(0.0072, W), -0.034, 0.02, T['steel'])
    parts.append(clamp)
    lever = K.profile('qd lever', [(-0.034, -0.0034), (0.006, -0.0042), (0.0135, -0.0012), (0.0135, 0.0036), (0.0055, 0.0044), (-0.034, 0.0006)],
                      0.003, T['accent'], x=-(W + 0.0017))
    parts.append(lever)
    small.append(K.lathe('lever pivot', [(-W + 0.0004, 0.0), (-W + 0.0004, 0.0033), (-W - 0.0036, 0.0033), (-W - 0.004, 0.0027), (-W - 0.004, 0.0)],
                         T['steel'], segs=18, center=(0.0008, 0.0095), axis='x'))
    cross_bolt(-0.02, W, small, T)

    base = K.profile('battery body', [(-0.05, 0.0058), (0.035, 0.0058), (0.045, 0.0102), (0.0475, 0.0152), (0.0455, 0.0206), (-0.047, 0.0206),
                                      (-0.0505, 0.0172)], 0.0316, T['frame'])
    for sd in (1, -1):
        K.cut(base, K.profile('body flute', moved(K.rounded_rect(0.05, 0.0034, 0.0016, 3), -0.012, 0.0108), 0.003, None, x=sd * 0.0158))
    parts.append(base)
    hood = K.section('hood', moved(K.rounded_rect(0.0344, 0.0358, 0.0042, 4), 0.0, A + 0.0002), -0.024, 0.026, T['frame'])
    K.cut(hood, K.section('window', moved(K.rounded_rect(0.0272, 0.0272, 0.0026, 3), 0.0, A), -0.05, 0.05, None))
    K.cut(hood, K.profile('side port', moved(K.rounded_rect(0.0255, 0.0175, 0.0045, 4), 0.0005, A + 0.0015), 0.05, None))
    K.cut(hood, K.profile('hood slant', [(0.0195, A + 0.03), (0.04, A + 0.03), (0.04, A - 0.006), (0.0262, A - 0.006)], 0.05, None))
    parts.append(hood)
    parts.append(K.section('hood accent', moved(K.rounded_rect(0.0352, 0.0366, 0.0045, 4), 0.0, A + 0.0002), -0.0222, -0.0208, T['accent']))
    K.cut(parts[-1], K.section('accent window', moved(K.rounded_rect(0.0306, 0.0306, 0.0034, 3), 0.0, A), -0.05, 0.05, None))

    for sd in (1, -1):
        parts.append(K.box('button', (0.0086, 0.0056, 0.003), (sd * 0.0068, 0.0136, -0.0508), T['rubber']))
    parts.append(K.lathe('front cap', [(0.0448, 0.0), (0.0448, 0.0069), (0.0528, 0.0069), (0.0538, 0.006), (0.0538, 0.0)], T['steel'], segs=32,
                         center=(0.0, 0.0134), radial=knurl(0.00045, 0.0066)))
    for f in (0.006, 0.022):
        small.append(K.lathe('adjuster', [(0.0156, 0.0), (0.0156, 0.0024), (0.0171, 0.0024), (0.0171, 0.0)], T['bright'], segs=14, center=(0.0135, f),
                             axis='x'))
    small.append(K.section('glass', moved(K.rounded_rect(0.0268, 0.0268, 0.0024, 3), 0.0, A), 0.0168, 0.0181, T['glass']))
    small.append(K.ring_tube('reticle ring', 0.0046, 0.0041, 0.01652, 0.01672, T['emit'], center=(0.0, A), segs=36))
    small.append(K.lathe('reticle dot', [(0.01665, 0.0), (0.01665, 0.0006), (0.0167, 0.0006), (0.0167, 0.0)], T['emit'], segs=12, center=(0.0, A)))
    finish_all(parts, small, bevel=0.0006)
    return parts + small, {'centerY': A, 'rearZ': 0.024, 'clearHeight': 0.0272}


# ---------------------------------------------------------------------------------------------
# T3 3x scope (v369): the owner's reference sheet, side / front / rear view. Sizes are measured on its side view.


def build_3x():
    """Everything ahead of the eyepiece is a skin without inner walls, and what still stands in the line of sight is made
    of '... front' materials: the game hides those while the player aims, so the eyepiece frames the open scene."""
    K.reset()
    T = mats(COATINGS['optic_t3'])
    S = 0.00023                                  # metres per pixel of the sheet
    # The owner asked for a lower, smaller mount than the sheet's: its legs keep 46 of their 124 pixels.
    low = lambda y: y + 78 if y <= 219 else 297 + (y - 219) * 46 / 124 if y < 343 else y
    F, U = lambda px: (447 - px) * S, lambda py: (378 - low(py)) * S
    A = U(159)
    parts, small = [], []
    far = {k: K.material('hof_' + k + ' front', *v) for k, v in (('frame', ((0.05, 0.053, 0.057), 0.6, 0.42)), ('steel', ((0.03, 0.031, 0.033), 0.85, 0.36)),
                                                                ('bright', ((0.5, 0.5, 0.5), 1.0, 0.24)), ('rubber', ((0.006, 0.007, 0.009), 0.0, 0.12)))}
    tube = lambda name, pts, mat, **k: K.lathe(name, [(F(x), r * S) for x, r in pts], mat, segs=40, center=(0.0, A), **k)
    # Eyepiece: the thick ring of the rear view, dark inside, one lens.
    parts.append(tube('eyepiece', [(753, 48.5), (763, 51), (765, 53.5), (763, 56), (757, 57), (641, 57), (603, 45.5), (560, 45)], T['frame'], caps=False))
    parts.append(tube('eye bore', [(753, 48.5), (735, 50.5)], T['rubber'], caps=False))
    parts.append(tube('main tube', [(560, 45), (245, 45), (196, 60), (190, 61), (45, 61), (41, 60), (40, 58), (41, 55), (60, 54)], far['frame'], caps=False))
    small.append(tube('eyepiece lens', [(749, 49), (746, 30), (745, 0)], T['glass']))
    small.append(tube('eye dark', [(738, 50), (737, 0)], far['rubber']))
    small.append(tube('objective lens', [(58, 54.5), (52, 34), (50, 0)], far['rubber']))
    # Turret housing, knurled elevation cap with its engraved drum, slotted windage dial on the left.
    parts.append(tube('turret saddle', [(502, 45), (498, 48.5), (409, 48.5), (405, 45)], far['steel'], caps=False))
    top = U(108)
    parts.append(K.lathe('elevation drum', [(top - 0.0035, 0.0), (top - 0.0035, 36 * S), (U(90), 37 * S), (U(90), 0.0)], far['steel'], segs=40, center=(0.0, F(453)), axis='u'))
    parts.append(K.lathe('elevation', [(U(90), 0.0), (U(90), 37 * S), (U(89), 40 * S), (U(74), 40 * S), (U(69), 37 * S), (U(69), 0.0)],
                         T['steel'], segs=56, center=(0.0, F(453)), axis='u', radial=knurl(0.00055, 38.5 * S)))
    small.append(tick_ring('elevation ticks', 'u', (0.0, F(453)), 37 * S, U(93), 24, far['bright'], size=(0.0004, 0.0024, 0.0004)))
    boss = -45 * S
    parts.append(K.lathe('windage base', [(boss + 0.004, 0.0), (boss + 0.004, 34 * S), (boss - 0.0036, 34 * S), (boss - 0.0036, 0.0)], far['steel'], segs=40, center=(A, F(453)), axis='x'))
    parts.append(K.lathe('windage', [(boss - 0.0035, 0.0), (boss - 0.0035, 36 * S), (boss - 0.0039, 38 * S), (boss - 0.0068, 38 * S),
                                     (boss - 0.0076, 35 * S), (boss - 0.0076, 0.0)], T['steel'], segs=52, center=(A, F(453)), axis='x', radial=knurl(0.0005, 36.5 * S)))
    small.append(K.lathe('windage slot disc', [(boss - 0.0075, 0.0), (boss - 0.0075, 15 * S), (boss - 0.0083, 14 * S), (boss - 0.0083, 0.0)], T['frame'], segs=28,
                         center=(A, F(453)), axis='x'))
    small.append(K.box('windage slot', (0.0004, 25 * S, 4 * S), (boss - 0.0083, A, F(453)), T['rubber']))
    # Two square clamp rings; their lower halves grow out of the mount.
    for x0, x1, mat in ((318, 372, far), (542, 596, far)):
        ring = K.section('clamp ring', [(x, u + A + 1.5 * S) for x, u in K.rounded_rect(108 * S, 108 * S, 15 * S, 3)], F(x1), F(x0), mat['steel'])
        K.cut(ring, K.lathe('ring bore', [(F(x1) - 0.01, 44.5 * S), (F(x0) + 0.01, 44.5 * S)], None, segs=40, center=(0.0, A)))
        K.cut(ring, *[K.box('ring split', (0.012, 2.4 * S, 0.02), (sd * 0.0155, U(168), F((x0 + x1) / 2)), None) for sd in (1, -1)])
        parts.append(ring)
        for sd in (1, -1):
            small.append(K.lathe('ring screw', [(sd * 53 * S, 0.0), (sd * 53 * S, 11 * S), (sd * 56.5 * S, 10 * S), (sd * 56.5 * S, 0.0)], mat['bright'], segs=16,
                                 center=(U(144), F((x0 + x1) / 2)), axis='x'))
            small.append(K.lathe('hex', [(sd * 56 * S, 0.0), (sd * 56 * S, 5 * S), (sd * 57 * S, 5 * S), (sd * 57 * S, 0.0)], T['rubber'], segs=6,
                                 center=(U(144), F((x0 + x1) / 2)), axis='x'))
    # The mount: a low bridge on two short legs, an open arch between them.
    out = [(318, 176), (322, 205), (332, 250), (331, 300), (324, 346), (594, 346), (584, 300), (582, 250), (590, 205), (596, 176), (542, 176), (542, 208), (530, 219),
           (386, 219), (372, 208), (372, 176)]
    legs = K.profile('mount legs', [(F(x), U(y)) for x, y in out], 0.0142, T['steel'])
    K.cut(legs, K.profile('arch', [(F(x), (378 - y) * S) for x, y in ((376, 350), (384, 324), (392, 315), (526, 315), (534, 324), (542, 350))], 0.05, None))
    K.cut(legs, K.box('sight window', (0.0075, 0.0028, 0.2), (0.0, (378 - 329) * S, 0.0), None))
    K.cut(legs, K.lathe('tube bed', [(-0.1, 44.5 * S), (0.1, 44.5 * S)], None, segs=40, center=(0.0, A)))
    saddle = legs.copy()
    saddle.data = legs.data.copy()
    saddle.name = 'saddle'
    K.bpy.context.scene.collection.objects.link(saddle)
    K.cut(legs, K.lathe('line of sight', [(-0.1, 68 * S), (0.1, 68 * S)], None, segs=40, center=(0.0, A)))
    K.cut(saddle, K.ring_tube('outside', 0.2, 68 * S, -0.1, 0.1, None, center=(0.0, A), segs=40))
    saddle.data.materials.clear()
    saddle.data.materials.append(far['steel'])
    parts += [legs, saddle]
    # Rail clamp with its long slot and the knurled wheel in it.
    W = 0.0125
    base = K.section('clamp', clamp_section(U(343), W), F(607), F(287), T['steel'])
    for sd in (1, -1):
        K.cut(base, K.profile('clamp slot', [(F(434) + a, U(369.5) + b) for a, b in K.rounded_rect(156 * S, 22 * S, 4 * S, 3)], 0.007, None, x=sd * W))
    parts.append(base)
    parts.append(K.lathe('clamp wheel', [(U(378), 0.0), (U(378), 0.0112), (U(376), 0.0118), (U(367), 0.0118), (U(365), 0.0112), (U(365), 0.0)], T['bright'], segs=60,
                         center=(0.0, F(464)), axis='u', radial=knurl(0.0004, 0.0114)))
    knob = lambda at, axis, centre: K.lathe('thumbscrew', [(at[0], 0.0), (at[0], 14 * S), (at[1], 14 * S), (at[2], 23 * S), (at[3], 23 * S), (at[4], 19 * S), (at[4], 0.0)],
                                            T['steel'], segs=40, center=centre, axis=axis, radial=knurl(0.0005, 22 * S))
    parts.append(knob([F(x) for x in (604, 611, 613, 639, 643)], 'f', (0.0, U(371))))
    parts.append(knob([-W + 0.001, -W - 0.0012, -W - 0.0016, -W - 0.0064, -W - 0.0072], 'x', (U(380), F(320))))
    # Quick-release lever on the left: thin arm, broad thumb pad.
    lever = K.profile('qd lever', [(F(x), (378 - y) * S) for x, y in ((437, 325), (500, 325), (512, 318), (530, 304), (540, 302), (645, 302), (655, 308), (659, 320), (657, 334), (648, 343),
                                                            (520, 343), (500, 338), (437, 338))], 0.0052, T['steel'], x=-0.0128)
    parts.append(lever)
    small.append(K.lathe('lever pin', [(-0.0104, 0.0), (-0.0104, 6 * S), (-0.0162, 6 * S), (-0.0162, 0.0)], T['bright'], segs=16, center=((378 - 332) * S, F(463)), axis='x'))
    finish_all(parts, small, bevel=0.0005)
    return parts + small, {'centerY': A, 'rearZ': -F(765), 'clearHeight': 2 * 48.5 * S}


# ---------------------------------------------------------------------------------------------
# V6 1-6x: 30 mm tube on a one-piece cantilever mount, capped turrets, copper throw lever.


def scope_turrets(A, Rs, T, parts, small, r_cap, h_cap, exposed=False):
    """Elevation (top), windage (right) and a left dial. Rs is the saddle radius."""
    if exposed:
        parts.append(K.lathe('elevation collar', [(A + Rs - 0.002, 0.0), (A + Rs - 0.002, r_cap * 0.79), (A + Rs + 0.0045, r_cap * 0.79),
                                                  (A + Rs + 0.0045, 0.0)], T['steel'], segs=32, center=(0.0, 0.0), axis='u'))
        k0 = A + Rs + 0.0045
        parts.append(K.lathe('elevation knob', [(k0, 0.0), (k0, r_cap * 0.96), (k0 + 0.0016, r_cap), (k0 + h_cap - 0.002, r_cap),
                                                (k0 + h_cap - 0.0006, r_cap * 0.95), (k0 + h_cap, r_cap * 0.78), (k0 + h_cap, 0.0)],
                             T['steel'], segs=48, center=(0.0, 0.0), axis='u', radial=knurl(0.0007, r_cap * 0.99, 3)))
        small.append(K.ring_tube('zero stop', r_cap * 1.015, r_cap * 0.9, k0 - 0.0002, k0 + 0.0014, T['accent'], center=(0.0, 0.0), segs=40, axis='u'))
        small.append(tick_ring('elevation ticks', 'u', (0.0, 0.0), r_cap * 0.79 + 0.00015, k0 - 0.0006, 30, T['bright']))
        small.append(K.lathe('elevation screw', [(k0 + h_cap - 0.0002, 0.0), (k0 + h_cap - 0.0002, 0.0042), (k0 + h_cap + 0.0009, 0.0038),
                                                 (k0 + h_cap + 0.0009, 0.0)], T['bright'], segs=20, center=(0.0, 0.0), axis='u'))
        w0 = Rs + 0.0035
        parts.append(K.lathe('windage collar', [(Rs - 0.002, 0.0), (Rs - 0.002, r_cap * 0.74), (w0, r_cap * 0.74), (w0, 0.0)], T['steel'], segs=30,
                             center=(A, 0.0), axis='x'))
        wr = r_cap * 0.86
        parts.append(K.lathe('windage knob', [(w0, 0.0), (w0, wr * 0.96), (w0 + 0.0014, wr), (w0 + h_cap * 0.72, wr), (w0 + h_cap * 0.72 + 0.0014, wr * 0.8),
                                              (w0 + h_cap * 0.72 + 0.0014, 0.0)], T['steel'], segs=42, center=(A, 0.0), axis='x',
                             radial=knurl(0.0006, wr * 0.99, 3)))
        small.append(tick_ring('windage ticks', 'x', (A, 0.0), r_cap * 0.74 + 0.00015, w0 - 0.0005, 24, T['bright']))
        # Side focus with a wide wheel.
        parts.append(K.lathe('focus collar', [(-Rs + 0.002, 0.0), (-Rs + 0.002, r_cap * 0.8), (-Rs - 0.004, r_cap * 0.8), (-Rs - 0.004, 0.0)], T['steel'],
                             segs=30, center=(A, 0.0), axis='x'))
        parts.append(K.lathe('focus knob', [(-Rs - 0.004, 0.0), (-Rs - 0.004, r_cap * 0.9), (-Rs - 0.017, r_cap * 0.9), (-Rs - 0.0178, r_cap * 0.8),
                                            (-Rs - 0.0178, 0.0)], T['steel'], segs=40, center=(A, 0.0), axis='x', radial=knurl(0.0005, r_cap * 0.85)))
        wheel = K.lathe('focus wheel', [(-Rs - 0.0172, 0.0), (-Rs - 0.0172, 0.0302), (-Rs - 0.0182, 0.0312), (-Rs - 0.0206, 0.0312), (-Rs - 0.0214, 0.0302),
                                        (-Rs - 0.0214, 0.0)], T['frame'], segs=48, center=(A, 0.0), axis='x')
        holes = [K.lathe('wheel hole', [(-Rs - 0.03, 0.0052), (-Rs - 0.01, 0.0052)], None, segs=20,
                         center=(A + 0.0206 * math.cos(math.radians(30 + 60 * k)), 0.0206 * math.sin(math.radians(30 + 60 * k))), axis='x')
                 for k in range(6)]
        K.cut(wheel, K.join('wheel holes', *holes))
        parts.append(wheel)
        small.append(K.lathe('focus hub', [(-Rs - 0.0212, 0.0), (-Rs - 0.0212, 0.0085), (-Rs - 0.0226, 0.0078), (-Rs - 0.0226, 0.0)], T['accent'], segs=32,
                             center=(A, 0.0), axis='x'))
        return
    # Capped turrets for the 1-6x.
    top = A + Rs - 0.0015
    parts.append(K.lathe('elevation', [(top, 0.0), (top, r_cap * 1.08), (top + 0.0036, r_cap * 1.08), (top + 0.0036, r_cap), (top + h_cap - 0.0012, r_cap),
                                       (top + h_cap, r_cap * 0.9), (top + h_cap, 0.0)], T['steel'], segs=40, center=(0.0, 0.0), axis='u',
                         radial=knurl(0.0004, r_cap * 0.99)))
    side = Rs - 0.0015
    parts.append(K.lathe('windage', [(side, 0.0), (side, r_cap * 1.08), (side + 0.0036, r_cap * 1.08), (side + 0.0036, r_cap), (side + h_cap - 0.0012, r_cap),
                                     (side + h_cap, r_cap * 0.9), (side + h_cap, 0.0)], T['steel'], segs=36, center=(A, 0.0), axis='x',
                         radial=knurl(0.0004, r_cap * 0.99)))
    parts.append(K.lathe('illumination', [(-side, 0.0), (-side, r_cap * 1.12), (-side - h_cap * 1.05, r_cap * 1.12), (-side - h_cap * 1.05 - 0.001, r_cap),
                                          (-side - h_cap * 1.05 - 0.001, 0.0)], T['steel'], segs=36, center=(A, 0.0), axis='x',
                         radial=knurl(0.0005, r_cap * 1.1)))
    small.append(K.lathe('illumination cap', [(-side - h_cap * 1.05 - 0.0008, 0.0), (-side - h_cap * 1.05 - 0.0008, r_cap * 0.42),
                                              (-side - h_cap * 1.05 - 0.0016, r_cap * 0.38), (-side - h_cap * 1.05 - 0.0016, 0.0)], T['accent'], segs=24,
                         center=(A, 0.0), axis='x'))


def build_6x():
    K.reset()
    T = mats(COATINGS['optic_6x'])
    A, R, Rin = 0.0405, 0.015, 0.0128
    parts, small = [], []
    body = [(-0.116, 0.0184), (-0.099, 0.0195), (-0.089, 0.0195), (-0.0855, 0.0181), (-0.0855, 0.0176), (-0.0675, 0.0176), (-0.061, R),
            (0.052, R), (0.067, 0.0168), (0.081, 0.0183), (0.101, 0.0183), (0.1045, 0.0176),
            (0.1045, 0.0158), (0.081, 0.0156), (0.062, Rin), (-0.061, Rin), (-0.08, 0.015), (-0.116, 0.016)]
    parts.append(K.lathe('scope body', body, T['frame'], segs=42, center=(0.0, A), closed=True))
    parts.append(K.lathe('saddle', [(-0.023, R - 0.0003), (-0.019, 0.0186), (0.019, 0.0186), (0.023, R - 0.0003), (0.023, Rin), (-0.023, Rin)], T['frame'],
                         segs=42, center=(0.0, A), closed=True))
    parts.append(K.lathe('eye cup', [(-0.1255, 0.0158), (-0.1255, 0.0187), (-0.1243, 0.0197), (-0.1155, 0.0197), (-0.1155, 0.0158)], T['rubber'], segs=42,
                         center=(0.0, A), closed=True))
    parts.append(K.lathe('diopter', [(-0.1135, 0.0186), (-0.1135, 0.02), (-0.1035, 0.02), (-0.1035, 0.0186)], T['steel'], segs=44, center=(0.0, A), closed=True,
                         radial=knurl(0.0004, 0.0198)))
    parts.append(K.lathe('magnification ring', [(-0.0855, 0.0176), (-0.0855, 0.0191), (-0.0675, 0.0191), (-0.0675, 0.0176)], T['rubber'], segs=40,
                         center=(0.0, A), closed=True, radial=ribs(0.0007, 0.019)))
    parts.append(fin('throw lever', A, -0.0765, 0.0191, 38, (0.0036, 0.0118, 0.0082), T['accent']))
    parts.append(K.ring_tube('objective accent', 0.0187, 0.0181, 0.0885, 0.0905, T['accent'], center=(0.0, A), segs=40))
    scope_turrets(A, 0.0186, T, parts, small, r_cap=0.0116, h_cap=0.0128)
    # One-piece cantilever mount.
    W = 0.0128
    parts.append(K.section('mount clamp', clamp_section(0.0095, W), -0.046, 0.012, T['steel']))
    arm = K.profile('mount arm', [(-0.046, 0.0085), (0.012, 0.0085), (0.031, 0.0172), (0.0535, 0.0172), (0.0535, A - R - 0.0005), (-0.04, A - R - 0.0005),
                                  (-0.046, 0.0175)], 0.0205, T['steel'])
    for sd in (1, -1):
        K.cut(arm, K.profile('arm pocket', moved(K.rounded_rect(0.026, 0.0062, 0.0029, 4), -0.016, 0.0166), 0.003, None, x=sd * 0.0103))
        K.cut(arm, K.profile('arm pocket', moved(K.rounded_rect(0.014, 0.0045, 0.002, 3), 0.04, 0.0205), 0.003, None, x=sd * 0.0103))
    parts.append(arm)
    for fc in (-0.033, 0.0455):
        ring = K.ring_tube('ring', 0.0191, R + 0.0001, fc - 0.0058, fc + 0.0058, T['steel'], center=(0.0, A), segs=36)
        ring = K.union(ring, *[K.box('ear', (0.0056, 0.0068, 0.0116), (sd * 0.0204, A, fc), None) for sd in (1, -1)])
        K.cut(ring, K.box('split', (0.08, 0.0007, 0.02), (0.0, A, fc), None))
        parts.append(ring)
        for sd in (1, -1):
            small.append(K.lathe('ring screw', [(A + 0.0034, 0.0), (A + 0.0034, 0.0019), (A + 0.0049, 0.0019), (A + 0.0053, 0.0015), (A + 0.0053, 0.0)],
                                 T['bright'], segs=14, center=(sd * 0.0204, fc), axis='u'))
    for fc in (-0.033, -0.003):
        cross_bolt(fc, W, small, T)
    small.append(lens('objective lens', 0.0985, 0.0157, A, T))
    small.append(lens('eyepiece lens', -0.1125, 0.0158, A, T, front=False))
    finish_all(parts, small, bevel=0.0006)
    return parts + small, {'centerY': A, 'rearZ': 0.1255, 'clearHeight': 0.0316}


# ---------------------------------------------------------------------------------------------
# L8 long-range: 34 mm tube, 56 mm objective with sunshade, exposed turrets, side focus wheel, two rings.


def build_8x():
    K.reset()
    T = mats(COATINGS['optic_8x'])
    A, R, Rin = 0.0465, 0.017, 0.0149
    parts, small = [], []
    body = [(-0.192, 0.0204), (-0.178, 0.0218), (-0.163, 0.0218), (-0.1585, 0.0205), (-0.1525, 0.0196), (-0.1315, 0.0196), (-0.1235, R),
            (0.098, R), (0.11, 0.0186), (0.123, 0.0226), (0.136, 0.0272), (0.147, 0.0296), (0.156, 0.0306), (0.179, 0.0306), (0.1825, 0.0298),
            (0.2135, 0.0298), (0.2155, 0.0305), (0.2215, 0.0305), (0.2235, 0.0297),
            (0.2235, 0.0274), (0.182, 0.0274), (0.172, 0.0268), (0.14, 0.0236), (0.11, 0.0156), (-0.1235, Rin), (-0.1315, 0.017), (-0.192, 0.0176)]
    parts.append(K.lathe('scope body', body, T['frame'], segs=42, center=(0.0, A), closed=True))
    parts.append(K.lathe('saddle', [(-0.0345, R - 0.0003), (-0.0305, 0.0215), (0.0305, 0.0215), (0.0345, R - 0.0003), (0.0345, Rin), (-0.0345, Rin)],
                         T['frame'], segs=42, center=(0.0, A), closed=True))
    parts.append(K.lathe('eye cup', [(-0.2035, 0.0176), (-0.2035, 0.0205), (-0.202, 0.0215), (-0.1915, 0.0215), (-0.1915, 0.0176)], T['rubber'], segs=42,
                         center=(0.0, A), closed=True))
    parts.append(K.lathe('diopter', [(-0.189, 0.0216), (-0.189, 0.0226), (-0.1795, 0.0226), (-0.1795, 0.0216)], T['steel'], segs=44, center=(0.0, A),
                         closed=True, radial=knurl(0.0005, 0.0222)))
    parts.append(K.lathe('magnification ring', [(-0.1525, 0.0196), (-0.1525, 0.0213), (-0.1315, 0.0213), (-0.1315, 0.0196)], T['rubber'], segs=40,
                         center=(0.0, A), closed=True, radial=ribs(0.0008, 0.021)))
    parts.append(fin('throw lever', A, -0.142, 0.0213, 34, (0.004, 0.0128, 0.0094), T['accent']))
    parts.append(K.ring_tube('objective accent', 0.0312, 0.0302, 0.1585, 0.1615, T['accent'], center=(0.0, A), segs=40))
    parts.append(K.ring_tube('sunshade lip', 0.0307, 0.0275, 0.2155, 0.2215, T['steel'], center=(0.0, A), segs=42))
    scope_turrets(A, 0.0215, T, parts, small, r_cap=0.0194, h_cap=0.0172, exposed=True)
    for fc in (-0.078, 0.068):
        ring_mount(fc, A, R, 0.022, 0.0165, T, parts, small)
    small.append(lens('objective lens', 0.1755, 0.0266, A, T))
    small.append(lens('eyepiece lens', -0.1865, 0.0174, A, T, front=False))
    finish_all(parts, small, bevel=0.0007)
    return parts + small, {'centerY': A, 'rearZ': 0.2035, 'clearHeight': 0.0352}


# Flat-faced machined parts get a real chamfer; turned parts (lathes) get crisp edges from sharp-edge
# normals instead, which costs no geometry: that keeps every optic within a phone's budget.
CHAMFERED = {'riser', 'housing', 'hood', 'accent band', 'rear bezel', 'base', 'clamp', 'qd lever', 'battery body', 'hood accent', 'button',
             'clamp ring', 'mount legs', 'mount clamp', 'mount arm', 'ring clamp', 'ring stem', 'throw lever'}


def finish_all(parts, small, bevel=0.0006):
    for o in parts:
        if o.name.split('.')[0] in CHAMFERED:
            K.finish(o, bevel=bevel, segments=1)
        else:
            K.finish(o, bevel=0.0, sharp=34)
    for o in small:
        name = o.data.materials[0].name if o.data.materials else ''
        K.finish(o, bevel=0.0, sharp=None if name.startswith('hof_glass') else 34)
    for o in parts + small:
        K.box_uv(o)


# ---------------------------------------------------------------------------------------------
# Riser rail for weapons that carry no optic rail of their own (AK, shotguns, SMGs...). The rail top is
# the optic socket; the base hangs below it and the runtime stretches it (node `mount base`, origin at its
# top) down into the receiver, by however far that weapon's socket sits above the metal.


def build_mount(length, center):
    K.reset()
    T = mats(COATINGS['optic_reflex'])
    f0, f1 = center - length / 2, center + length / 2
    hw = 0.0106
    sec = [(-0.0085, -0.0085), (0.0085, -0.0085), (hw, -0.005), (hw, -0.003), (hw - 0.0028, 0.0), (-hw + 0.0028, 0.0), (-hw, -0.003), (-hw, -0.005)]
    rail = K.section('mount rail', sec, f0, f1, T['steel'])
    n = int((length - 0.006) / 0.01)
    start = f0 + (length - (n - 1) * 0.01) / 2
    K.cut(rail, K.array_cutter('slots', lambda i: K.box('slot', (0.03, 0.006, 0.0053), (0, 0.0, start), None), n, (0, 0, 0.01)))
    K.finish(rail, bevel=0.0004, segments=1)
    # Base: unit height 0.02 m below its own origin (the rail's foot), flared skirt, lightening slots.
    top = -0.0084
    base = K.section('mount base', [(-0.0098, 0.0), (0.0098, 0.0), (0.0118, -0.006), (0.0124, -0.02), (-0.0124, -0.02), (-0.0118, -0.006)],
                     f0 + 0.004, f1 - 0.004, T['steel'])
    k = max(1, int((length - 0.03) / 0.034))
    for i in range(k):
        fc = f0 + 0.015 + (length - 0.03) * (i + 0.5) / k
        K.cut(base, K.profile('base slot', moved(K.rounded_rect(min(0.022, (length - 0.03) / k - 0.008), 0.0052, 0.0024, 3), fc, -0.0105), 0.05, None))
    K.finish(base, bevel=0.0005, segments=1)
    base.location = (0, 0, top)
    for o in (rail, base):
        K.box_uv(o)
    return [rail, base]


def export_mounts(table):
    for key, length, center in (('mount_short', 0.084, -0.008), ('mount_long', 0.19, -0.005)):
        objs = build_mount(length, center)
        path = os.path.join(OUT, key + '.glb')
        K.export(path, objs)
        table[key] = {'length': length, 'center': center, 'baseUnit': 0.02}
        print(key, 'tris', K.tri_count(objs), 'bytes', os.path.getsize(path))


BUILDERS = (
    ('optic_reflex', build_reflex),
    ('optic_holo', build_holo),
    ('optic_t3', build_3x),
    ('optic_6x', build_6x),
    ('optic_8x', build_8x),
)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(AO, exist_ok=True)
    only = set(sys.argv[1:])
    path_json = os.path.join(os.path.dirname(__file__), 'optics.json')
    table = json.load(open(path_json)) if os.path.exists(path_json) else {}
    for key, builder in BUILDERS:
        if only and key not in only:
            continue
        objs, geo = builder()
        url = 'assets/textures/weapons_v370/' + key + '_ao.webp'
        split = K.bake_ao(key, objs, os.path.join(AO, key + '_ao.webp'), size=512, samples=20, distance=0.02, url=url)
        path = os.path.join(OUT, key + '.glb')
        K.export(path, split)
        b = K.bounds(split)
        geo = {k: round(v, 5) for k, v in geo.items()}
        geo['bounds'] = [[round(v, 4) for v in b[0]], [round(v, 4) for v in b[1]]]
        table[key] = geo
        print(key, 'tris', K.tri_count(split), 'bytes', os.path.getsize(path), geo)
    if not only or 'mounts' in only:
        export_mounts(table)
    with open(path_json, 'w') as fh:
        json.dump(table, fh, indent=1)


if __name__ == '__main__':
    main()
