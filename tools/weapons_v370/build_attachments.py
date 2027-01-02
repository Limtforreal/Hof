"""Builds HOF's attachment line (v370) with Blender's Python module.

  muzzle       monolithic suppressor, compensator, muzzle brake  (att_monolithic / att_compensator / att_muzzle_brake)
  underbarrel  vertical, angled and stubby grips, bipod          (att_vert_grip / att_angled_grip / att_stubby_grip / att_bipod)
  laser        PEQ-style laser and illuminator box               (att_peq_laser, both laser colours)
  mag          extended, fast-pull and drum magazines            (att_ext_mag / att_fast_mag / att_drum_mag)
  shotguns     choke, breacher, duckbill, tube extension and three side saddles  (att_sg_*)

Run: <venv with bpy>/bin/python tools/weapons_v370/build_attachments.py [ids]
Writes assets/models/attachments/v370/att_<id>.glb and one baked AO atlas per part
(assets/textures/weapons_v370/att_<id>_ao.webp). Every part keeps the envelope and origin of the alpha08
part it replaces, so the runtime offsets (muzzle tips, grip hand drops, laser emitter) still fit:
  muzzle devices start at the origin and run forward (+f); grips and the bipod hang below the rail (u < 0);
  the laser sits on the shooter's right of its side rail (+x) with its emitter at (0.019, 0, 0.045).

Same design language as the v370 optics: camo-able anodised bodies (hof_frame, hof_furniture), dark steel
hardware, stippled rubber where a hand goes, and one copper accent per part.

Since v433 the plain muzzles, grips, laser and magazines are real models (tools/attachments_v433); run this to get the older shapes
back as the sources of the wheel weapons' looks (tools/kits_v371).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import hofkit as K  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'attachments', 'v370')
AO = os.path.join(ROOT, 'assets', 'textures', 'weapons_v370')


def mats():
    M = K.material
    T = {
        'frame': M('hof_frame', (0.05, 0.053, 0.057), 0.6, 0.42),          # camo surface: tubes, housings
        'furniture': M('hof_furniture', (0.042, 0.044, 0.047), 0.03, 0.56),  # camo surface: polymer bodies
        'steel': M('hof_steel', (0.03, 0.031, 0.033), 0.85, 0.36),          # clamps, baffles, hardware
        'bright': M('hof_bright', (0.5, 0.5, 0.5), 1.0, 0.24),              # screws, pins
        'rubber': M('hof_rubber', (0.022, 0.023, 0.025), 0.0, 0.88),        # feet, switch pads
        'grip': M('hof_grip', (0.034, 0.035, 0.037), 0.0, 0.74),            # stippled hand surfaces
        'mag': M('hof_mag', (0.04, 0.042, 0.045), 0.06, 0.5),               # magazine bodies
        'accent': M('hof_accent', (0.74, 0.39, 0.17), 0.94, 0.28),          # copper signature
        'glass': M('hof_glass lens', (0.012, 0.016, 0.024), 0.0, 0.03, alpha=0.2),
    }
    bsdf = T['glass'].node_tree.nodes['Principled BSDF']
    bsdf.inputs['IOR'].default_value = 1.7
    bsdf.inputs['Specular Tint'].default_value = (1.0, 0.55, 0.4, 1.0)
    return T


def moved(pts, da, db):
    return [(a + da, b + db) for a, b in pts]


def knurl(depth, above, step=2):
    return lambda i, r: r - depth if (r > above and i % step == 0) else r


def flutes(depth, above, every=3):
    return lambda i, r: r - depth if (r > above and i % every == 0) else r


def screw_x(x, u, f, r, T, side=1, mat='bright'):
    """Socket head screw whose axis runs along x, head facing `side`."""
    head = K.lathe('screw', [(x, 0.0), (x, r), (x + side * r * 0.55, r * 0.92), (x + side * r * 0.62, 0.0)], T[mat], segs=12,
                   center=(u, f), axis='x')
    return head


def finish_all(parts, small, bevel=0.0005):
    for o in parts:
        # Turned parts: lathe facets sit under 11 degrees, so 14 marks only machined features (flats,
        # grooves, chamfers) sharp. Without it a flat's normals bleed across the long can facets as streaks.
        K.finish(o, bevel=bevel, segments=1, sharp=14 if o.get('turn') else None)
    for o in small:
        name = o.data.materials[0].name if o.data.materials else ''
        K.finish(o, bevel=0.0, sharp=None if name.startswith('hof_glass') else 34)
    for o in parts + small:
        axis = o.get('turn')
        if axis:
            K.cyl_uv(o, axis, scale=0.12)
        else:
            K.box_uv(o, scale=0.12)


def turned(ob, axis='f'):
    """Mark a turned part for the cylindrical UV projection."""
    ob['turn'] = axis
    return ob


# ---------------------------------------------------------------------------------------------
# Muzzle devices: origin = thread shoulder on the barrel axis, +f forward.


def build_monolithic():
    T = mats()
    parts, small = [], []
    L, R = 0.176, 0.0205
    # QD collar: knurled lock ring and a taper seat that hides the barrel junction.
    collar = turned(K.lathe('qd collar', [(0.0, 0.0), (0.0, 0.0112), (0.0035, 0.0136), (0.006, 0.0142), (0.019, 0.0142), (0.021, 0.0158),
                                   (0.0255, 0.0158), (0.0255, 0.0)], T['steel'], segs=40, radial=knurl(0.0006, 0.0141, 2)))
    parts.append(collar)
    parts.append(K.ring_tube('accent ring', 0.0186, 0.012, 0.0255, 0.0292, T['accent'], segs=40))
    body = turned(K.lathe('can body', [(0.029, 0.0), (0.029, 0.0182), (0.032, R), (L - 0.019, R), (L - 0.017, 0.0198), (L - 0.017, 0.0)],
                   T['frame'], segs=44))
    # Machined index grooves and a flat witness band: reads as one billet tube.
    grooves = [K.ring_tube('groove', R + 0.002, R - 0.0006, f, f + 0.0012, None, segs=44) for f in (0.037, 0.0412, 0.0454, L - 0.031)]
    K.cut(body, *grooves)
    flat = K.box('witness flat', (0.006, 0.05, 0.07), (R + 0.0021, 0.0, 0.098), None)
    K.cut(body, flat)
    parts.append(body)
    cap = turned(K.lathe('front cap', [(L - 0.0172, 0.0), (L - 0.0172, 0.0199), (L - 0.0035, 0.0199), (L, 0.0168), (L, 0.0)], T['steel'], segs=44))
    bore = K.lathe('bore', [(L - 0.02, 0.0056), (L + 0.01, 0.0056)], None, segs=24)
    teeth = [K.box('notch', (0.0048, 0.006, 0.006), (math.cos(a) * 0.0175, math.sin(a) * 0.0175, L - 0.0005), None, rot=(0, -math.degrees(a) + 90, 0))
             for a in (math.radians(30 + 60 * k) for k in range(6))]
    K.cut(cap, bore, *teeth)
    parts.append(cap)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        small.append(K.cyl('cap pin', 0.0012, L - 0.0015, L + 0.0004, T['bright'], center=(math.cos(a) * 0.0128, math.sin(a) * 0.0128), segs=10))
    finish_all(parts, small)
    return parts + small


def build_compensator():
    T = mats()
    parts, small = [], []
    L, R = 0.08, 0.0128
    parts.append(K.lathe('jam nut', [(0.0, 0.0), (0.0, 0.0134), (0.0075, 0.0134), (0.0082, 0.0122), (0.0082, 0.0)], T['accent'], segs=6,
                         phase=math.pi / 6))
    body = turned(K.lathe('comp body', [(0.0082, 0.0), (0.0082, 0.0112), (0.0105, R), (L - 0.007, R), (L - 0.0015, 0.0113), (L, 0.0104), (L, 0.0)],
                   T['steel'], segs=36))
    cutters = [K.lathe('bore', [(L - 0.035, 0.0053), (L + 0.01, 0.0053)], None, segs=20)]
    # Three top ports angled back, two side windows per side and wrench flats at the rear.
    for f in (0.036, 0.0485, 0.061):
        cutters.append(K.box('top port', (0.0062, 0.016, 0.0052), (0.0, 0.0105, f), None, rot=(-18, 0, 0)))
    for f in (0.041, 0.0575):
        cutters.append(K.box('side window', (0.034, 0.0072, 0.0096), (0.0, -0.0012, f), None))
    for sd in (1, -1):
        cutters.append(K.box('flat', (0.006, 0.03, 0.013), (sd * (R + 0.0018), 0.0, 0.0178), None))
    K.cut(body, *cutters)
    parts.append(body)
    small.append(K.ring_tube('crown', 0.0107, 0.0072, L - 0.0006, L + 0.0004, T['bright'], segs=36))
    finish_all(parts, small, bevel=0.0004)
    return parts + small


def build_muzzle_brake():
    T = mats()
    parts, small = [], []
    L = 0.072
    parts.append(K.lathe('jam nut', [(0.0, 0.0), (0.0, 0.0128), (0.0066, 0.0128), (0.0072, 0.0118), (0.0072, 0.0)], T['accent'], segs=6,
                         phase=math.pi / 6))
    sec = K.rounded_rect(0.0318, 0.0262, 0.0058, 4)
    body = K.section('brake body', sec, 0.0072, L - 0.004, T['steel'])
    cutters = [K.lathe('bore', [(0.0, 0.0056), (L + 0.01, 0.0056)], None, segs=20)]
    for f in (0.0215, 0.0365, 0.0515):
        cutters.append(K.box('baffle', (0.05, 0.0172, 0.0094), (0.0, 0.0, f), None))
    for f in (0.029, 0.044):
        cutters.append(K.cyl('top hole', 0.0024, 0.0, 0.03, None, center=(0.0, f), segs=12, axis='u'))
    K.cut(body, *cutters)
    parts.append(body)
    face = K.section('front plate', K.rounded_rect(0.0296, 0.024, 0.0052, 4), L - 0.004, L, T['frame'])
    K.cut(face, K.lathe('bore', [(L - 0.01, 0.006), (L + 0.01, 0.006)], None, segs=20))
    parts.append(face)
    for sd in (1, -1):
        small.append(screw_x(sd * 0.0158, -0.0072, 0.0122, 0.0017, T, side=sd))
    finish_all(parts, small, bevel=0.00045)
    return parts + small


# ---------------------------------------------------------------------------------------------
# Underbarrel: origin = rail underside centre, the part hangs below (u < 0), +f forward.


def rail_clamp(f0, f1, T, parts, small, depth=0.0115, W=0.0122):
    """Picatinny clamp seen from the front, hooked under a rail above u = 0."""
    sec = [(-W, -depth), (W, -depth), (W, -0.0016), (W - 0.0012, -0.0005), (0.0094, -0.0005), (0.0094, -0.0024), (-0.0094, -0.0024),
           (-0.0094, -0.0005), (-(W - 0.0012), -0.0005), (-W, -0.0016)]
    clamp = K.section('clamp', sec, f0, f1, T['frame'])
    parts.append(clamp)
    fc = (f0 + f1) / 2
    small.append(K.lathe('cross nut', [(-W, 0.0), (-W, 0.0038), (-W - 0.0026, 0.0038), (-W - 0.003, 0.003), (-W - 0.003, 0.0)], T['steel'], segs=6,
                         center=(-depth * 0.52, fc), axis='x', phase=math.pi / 6))
    head = K.lathe('bolt head', [(W, 0.0), (W, 0.0034), (W + 0.0022, 0.0034), (W + 0.0026, 0.0028), (W + 0.0026, 0.0)], T['steel'], segs=16,
                   center=(-depth * 0.52, fc), axis='x')
    K.cut(head, K.lathe('hex', [(W + 0.001, 0.0015), (W + 0.004, 0.0015)], None, segs=6, center=(-depth * 0.52, fc), axis='x'))
    small.append(head)


def build_vert_grip():
    T = mats()
    parts, small = [], []
    rail_clamp(-0.0195, 0.0195, T, parts, small)
    collar = K.lathe('grip collar', [(-0.0114, 0.0), (-0.0114, 0.0128), (-0.0136, 0.0146), (-0.0208, 0.0146), (-0.0208, 0.0)], T['furniture'],
                     segs=36, axis='u')
    parts.append(collar)
    parts.append(K.ring_tube('accent ring', 0.0149, 0.011, -0.0222, -0.0208, T['accent'], segs=36, axis='u'))
    # Stippled body with vertical grooves and three finger swells on the front.
    prof = [(-0.0222, 0.0), (-0.0222, 0.0141), (-0.04, 0.0138), (-0.06, 0.0134), (-0.08, 0.0137), (-0.0878, 0.0142), (-0.0878, 0.0)]
    body = turned(K.lathe('grip body', prof, T['grip'], segs=40, axis='u', radial=flutes(0.0007, 0.013, 4)), 'u')
    swells = [K.lathe('swell', [(u - 0.0058, 0.0), (u - 0.0058, 0.0036), (u, 0.0052), (u + 0.0058, 0.0036), (u + 0.0058, 0.0)], None, segs=18,
                      center=(0.0, 0.0105), axis='u') for u in (-0.04, -0.054, -0.068)]
    body = K.union(body, *swells)
    K._single_material(body)
    parts.append(body)
    cap = turned(K.lathe('end cap', [(-0.0878, 0.0), (-0.0878, 0.0158), (-0.0975, 0.0158), (-0.1005, 0.0136), (-0.102, 0.009), (-0.102, 0.0)], T['steel'],
                  segs=40, axis='u', radial=knurl(0.0005, 0.0157, 2)), 'u')
    parts.append(cap)
    small.append(K.lathe('cap screw', [(-0.1015, 0.0), (-0.1015, 0.0034), (-0.1027, 0.003), (-0.1027, 0.0)], T['bright'], segs=12, axis='u'))
    finish_all(parts, small)
    return parts + small


def build_stubby_grip():
    T = mats()
    parts, small = [], []
    rail_clamp(-0.0195, 0.0195, T, parts, small, depth=0.0105)
    prof = [(-0.0104, 0.0), (-0.0104, 0.0152), (-0.013, 0.0166), (-0.048, 0.0146), (-0.0505, 0.0146), (-0.0505, 0.0)]
    body = turned(K.lathe('stubby body', prof, T['furniture'], segs=8, axis='u', phase=math.pi / 8), 'u')
    rings = [K.lathe('rib cut', [(u - 0.0009, 0.0139), (u - 0.0009, 0.02), (u + 0.0009, 0.02), (u + 0.0009, 0.0139)], None, segs=8, axis='u',
                     closed=True, phase=math.pi / 8) for u in (-0.021, -0.028, -0.035, -0.042)]
    K.cut(body, *rings)
    parts.append(body)
    parts.append(K.lathe('accent band', [(-0.0108, 0.012), (-0.0108, 0.0164), (-0.0122, 0.0164), (-0.0122, 0.012)], T['accent'], segs=8, axis='u',
                         closed=True, phase=math.pi / 8))
    foot = K.lathe('hand stop', [(-0.0505, 0.0), (-0.0505, 0.0156), (-0.054, 0.0178), (-0.0595, 0.0178), (-0.062, 0.0158), (-0.062, 0.0)],
                   T['rubber'], segs=32, axis='u')
    parts.append(foot)
    finish_all(parts, small)
    return parts + small


def build_angled_grip():
    T = mats()
    parts, small = [], []
    # Rail claws along the whole length, then the wedge body with a finger stop at the front.
    for sd in (1, -1):
        claw = K.section('claw', [(sd * 0.0094, 0.0035), (sd * 0.0128, 0.0035), (sd * 0.0128, -0.0045), (sd * 0.0094, -0.0045)],
                         -0.044, 0.044, T['steel'])
        parts.append(claw)
    pts = [(-0.046, -0.0035), (0.041, -0.0035), (0.046, -0.008), (0.046, -0.019), (0.0395, -0.0492), (0.0345, -0.0535), (0.0285, -0.0535),
           (0.0255, -0.048), (0.0185, -0.0315), (0.006, -0.0255), (-0.0395, -0.0132), (-0.046, -0.0098)]
    body = K.profile('wedge', pts, 0.0262, T['furniture'])
    parts.append(body)
    pad = K.profile('palm pad', [(0.017, -0.0305), (0.006, -0.0262), (-0.038, -0.0143), (-0.0376, -0.0118), (0.006, -0.0234), (0.017, -0.0276)],
                    0.0226, T['grip'])
    parts.append(pad)
    lip = K.profile('stop lip', [(0.0412, -0.0482), (0.0452, -0.0218), (0.0466, -0.0218), (0.0426, -0.0488)], 0.0236, T['accent'])
    parts.append(lip)
    for f in (-0.026, 0.024):
        small.append(screw_x(0.0131, -0.0006, f, 0.0019, T, side=1, mat='steel'))
        small.append(screw_x(-0.0131, -0.0006, f, 0.0019, T, side=-1, mat='steel'))
    finish_all(parts, small)
    return parts + small


def build_bipod():
    T = mats()
    parts, small = [], []
    rail_clamp(-0.02, 0.02, T, parts, small, depth=0.0105)
    parts.append(K.section('yoke', moved(K.rounded_rect(0.034, 0.012, 0.004, 3), 0.0, -0.0165), -0.016, 0.016, T['steel']))
    parts.append(K.cyl('pivot', 0.0058, -0.024, 0.024, T['frame'], center=(-0.0175, 0.0), segs=24, axis='x'))
    small.append(K.lathe('tension knob', [(0.024, 0.0), (0.024, 0.0066), (0.0285, 0.0066), (0.0295, 0.0056), (0.0295, 0.0)], T['accent'], segs=24,
                         center=(-0.0175, 0.0), axis='x', radial=knurl(0.0004, 0.0065, 2)))
    for sd in (1, -1):
        top = (sd * 0.0185, -0.0195, 0.0)
        foot = (sd * 0.0745, -0.1335, 0.0)
        d = [foot[i] - top[i] for i in range(3)]
        n = math.sqrt(sum(v * v for v in d))
        unit = [v / n for v in d]

        def at(t, unit=unit, top=top):
            return tuple(top[i] + unit[i] * t for i in range(3))
        parts.append(K.rod('leg upper', at(0.0), at(0.064), [(0.0, 0.0047), (0.064, 0.0047)], T['frame'], segs=16))
        parts.append(K.rod('leg lower', at(0.058), at(n - 0.006), [(0.0, 0.0036), (n - 0.064, 0.0036)], T['steel'], segs=14))
        for t in (0.074, 0.084, 0.094, 0.104):
            small.append(K.rod('detent ring', at(t), at(t + 0.0012), [(0.0, 0.0041), (0.0012, 0.0041)], T['steel'], segs=14))
        small.append(K.rod('lock collar', at(0.056), at(0.064), [(0.0, 0.0057), (0.008, 0.0057)], T['steel'], segs=6))
        small.append(K.rod('foot', at(n - 0.009), at(n + 0.004), [(0.0, 0.0), (0.0, 0.005), (0.009, 0.0062), (0.013, 0.004), (0.013, 0.0)], T['rubber'],
                           segs=16))
    finish_all(parts, small, bevel=0.0004)
    return parts + small


# ---------------------------------------------------------------------------------------------
# Laser: origin = side rail socket, the box sits on the shooter's right (+x), emitter at (0.019, 0, 0.045).


def build_peq_laser():
    T = mats()
    parts, small = [], []
    plate = K.section('rail plate', [(0.001, -0.0105), (0.0082, -0.0105), (0.0082, 0.0155), (0.001, 0.0155)], -0.03, 0.03, T['steel'])
    parts.append(plate)
    body = K.section('laser body', moved(K.rounded_rect(0.0262, 0.028, 0.0042, 4), 0.0213, 0.0025), -0.035, 0.0405, T['frame'])
    cutters = [K.box('side groove', (0.004, 0.0016, 0.052), (0.0345, u, -0.002), None) for u in (-0.0035, 0.0012, 0.0059)]
    K.cut(body, *cutters)
    parts.append(body)
    bezel = K.section('front bezel', moved(K.rounded_rect(0.0248, 0.0266, 0.0036, 4), 0.0213, 0.0025), 0.0405, 0.0448, T['steel'])
    K.cut(bezel, K.lathe('emitter bore', [(0.03, 0.0047), (0.06, 0.0047)], None, segs=24, center=(0.019, 0.0)),
          K.lathe('ir bore', [(0.03, 0.0029), (0.06, 0.0029)], None, segs=18, center=(0.0225, 0.0105)))
    parts.append(bezel)
    small.append(K.lathe('emitter lens', [(0.0418, 0.0), (0.0418, 0.0046), (0.0436, 0.0046), (0.0441, 0.0)], T['glass'], segs=24, center=(0.019, 0.0)))
    small.append(K.ring_tube('emitter ring', 0.0058, 0.0046, 0.0436, 0.0452, T['accent'], segs=24, center=(0.019, 0.0)))
    small.append(K.lathe('ir lens', [(0.0418, 0.0), (0.0418, 0.0029), (0.0438, 0.0029), (0.0441, 0.0)], T['glass'], segs=18, center=(0.0225, 0.0105)))
    for f in (-0.012, 0.004):
        small.append(K.box('button', (0.0075, 0.0022, 0.0098), (0.0213, 0.0172, f), T['rubber']))
    small.append(K.box('mode switch', (0.006, 0.0026, 0.004), (0.0213, 0.0174, 0.019), T['accent']))
    for u, f in ((0.0035, -0.022), (-0.0045, -0.008)):
        small.append(K.lathe('adjuster', [(0.0344, 0.0), (0.0344, 0.0032), (0.0362, 0.0032), (0.0366, 0.0026), (0.0366, 0.0)], T['steel'], segs=14,
                             center=(u, f), axis='x', radial=knurl(0.0003, 0.003, 2)))
    small.append(K.lathe('switch port', [(-0.035, 0.0), (-0.035, 0.0042), (-0.0392, 0.0042), (-0.0398, 0.0034), (-0.0398, 0.0)], T['rubber'], segs=16,
                         center=(0.0213, -0.004)))
    finish_all(parts, small, bevel=0.00045)
    return parts + small


# ---------------------------------------------------------------------------------------------
# Magazines: origin = top centre of the magazine (inside the well), the body runs down -u, +f forward.
# Unit sizes (the runtime scales them to the stock magazine they replace): width 0.022 (x), depth 0.06 (f);
# the extended body is 0.2 long, the fast-pull body 0.15, the drum keeps its proportions.

MAG_W, MAG_D = 0.022, 0.06


def mag_body(name, length, T, parts, small, window=True):
    sec = K.rounded_rect(MAG_D, MAG_W, 0.0042, 3)  # (f, x) outline
    body = K.plan(name, [(b, a) for a, b in sec], length - 0.008, T['mag'], u=-(length - 0.008) / 2 - 0.004)
    cutters = []
    for k in range(int((length - 0.03) / 0.012)):
        u = -0.016 - 0.012 * k
        for sd in (1, -1):
            cutters.append(K.box('rib', (0.003, 0.0034, MAG_D - 0.016), (sd * (MAG_W / 2 + 0.0008), u, -0.003), None))
    if window:
        for sd in (1, -1):
            cutters.append(K.box('window', (0.0096, length - 0.05, 0.0062), (sd * 0.0088, -length / 2 - 0.004, 0.0185), None))
    K.cut(body, *cutters)
    parts.append(body)
    lips = K.plan('feed lips', [(b, a) for a, b in K.rounded_rect(MAG_D - 0.012, MAG_W - 0.004, 0.003, 3)], 0.008, T['steel'], u=-0.004)
    parts.append(lips)
    if window:
        for sd in (1, -1):
            small.append(K.box('window glass', (0.0012, length - 0.052, 0.0058), (sd * (MAG_W / 2 - 0.0012), -length / 2 - 0.004, 0.0185), T['glass']))
        # Brass rounds stacked behind the witness windows.
        n = int((length - 0.06) / 0.0105)
        for k in range(n):
            u = -0.03 - 0.0105 * k
            small.append(K.cyl('round', 0.0048, 0.002, 0.032, T['accent'], center=((-1) ** k * 0.0032, u), segs=10))
    return body


def baseplate(u_top, T, parts, small, tab=False):
    plate = K.plan('baseplate', [(b, a) for a, b in K.rounded_rect(MAG_D + 0.006, MAG_W + 0.004, 0.005, 4)], 0.0075, T['frame'],
                   u=u_top - 0.00375)
    parts.append(plate)
    small.append(K.plan('accent stripe', [(b, a) for a, b in K.rounded_rect(MAG_D + 0.0066, MAG_W + 0.0046, 0.0052, 4)], 0.0014, T['accent'],
                        u=u_top - 0.0012))
    if tab:
        loop = K.lathe('pull loop', [(-0.011, 0.0), (-0.011, 0.0056), (0.011, 0.0056), (0.011, 0.0)], T['rubber'], segs=6, axis='x',
                       center=(u_top - 0.017, -0.03))
        hole = K.lathe('loop hole', [(-0.02, 0.0029), (0.02, 0.0029)], None, segs=12, axis='x', center=(u_top - 0.0185, -0.03))
        K.cut(loop, hole)
        small.append(loop)
        small.append(K.box('loop anchor', (0.014, 0.0055, 0.008), (0.0, u_top - 0.009, -0.03), T['steel']))


def build_ext_mag():
    T = mats()
    parts, small = [], []
    L = 0.2
    mag_body('mag body', L, T, parts, small)
    baseplate(-L + 0.004, T, parts, small)
    finish_all(parts, small)
    return parts + small


def build_fast_mag():
    T = mats()
    parts, small = [], []
    L = 0.15
    mag_body('mag body', L, T, parts, small)
    baseplate(-L + 0.004, T, parts, small, tab=True)
    finish_all(parts, small)
    return parts + small


def build_drum_mag():
    T = mats()
    parts, small = [], []
    mag_body('feed tower', 0.05, T, parts, small, window=False)
    A, R, W = -0.098, 0.05, 0.052
    drum = turned(K.lathe('drum shell', [(-W / 2, 0.0), (-W / 2, R - 0.006), (-W / 2 + 0.004, R), (W / 2 - 0.004, R), (W / 2, R - 0.006), (W / 2, 0.0)],
                   T['mag'], segs=48, axis='x', center=(A, 0.004), radial=lambda i, r: r - 0.0012 if (r > R - 0.001 and i % 4 == 0) else r), 'x')
    parts.append(drum)
    for sd in (1, -1):
        face = K.lathe('drum cover', [(sd * (W / 2 - 0.001), 0.0), (sd * (W / 2 - 0.001), R - 0.009), (sd * (W / 2 + 0.0035), R - 0.013),
                                      (sd * (W / 2 + 0.0035), 0.0)], T['frame'], segs=48, axis='x', center=(A, 0.004))
        parts.append(face)
        small.append(K.lathe('cover ring', [(sd * (W / 2 + 0.003), R - 0.016), (sd * (W / 2 + 0.003), R - 0.0125), (sd * (W / 2 + 0.0042), R - 0.0125),
                                            (sd * (W / 2 + 0.0042), R - 0.016)], T['accent'], segs=48, axis='x', center=(A, 0.004), closed=True))
    key = K.lathe('winding key', [(W / 2 + 0.0035, 0.0), (W / 2 + 0.0035, 0.0105), (W / 2 + 0.0075, 0.0105), (W / 2 + 0.0085, 0.008),
                                  (W / 2 + 0.0085, 0.0)], T['accent'], segs=24, axis='x', center=(A, 0.004))
    parts.append(key)
    small.append(K.box('key wing', (0.004, 0.006, 0.03), (W / 2 + 0.0105, A, 0.004), T['steel']))
    finish_all(parts, small)
    return parts + small


# ---------------------------------------------------------------------------------------------
# Shotguns (4.2.6). The muzzle pieces slide over a 12 gauge barrel; the break-open guns wear one on each bore.


def build_sg_choke():
    """Full choke: a long tube that narrows towards the front, knurled at the back, ported."""
    T = mats()
    parts, small = [], []
    L, R = 0.066, 0.0134
    parts.append(turned(K.lathe('choke collar', [(0.0, 0.0), (0.0, 0.0129), (0.0012, R + 0.0009), (0.0142, R + 0.0009), (0.0154, 0.0129), (0.0154, 0.0)], T['steel'],
                                segs=48, radial=knurl(0.0008, R + 0.0005, 2))))
    parts.append(K.ring_tube('accent ring', 0.0137, 0.009, 0.0154, 0.0182, T['accent'], segs=40))
    body = turned(K.lathe('choke body', [(0.0182, 0.0), (0.0182, R), (0.046, R), (0.058, 0.0114), (L - 0.0012, 0.0114), (L, 0.0104), (L, 0.0)], T['frame'], segs=40))
    cutters = [K.lathe('bore', [(0.03, 0.0084), (L + 0.01, 0.0084)], None, segs=24)]
    for k in range(6):
        a = math.radians(30 + 60 * k)
        for f in (0.0255, 0.036):
            cutters.append(K.rod('port', (0, 0, f), (math.cos(a), math.sin(a), f + 0.35), [(0.006, 0.0021), (0.02, 0.0021)], None, segs=10))
    K.cut(body, *cutters)
    parts.append(body)
    small.append(K.ring_tube('crown', 0.0108, 0.0082, L - 0.0008, L + 0.0005, T['bright'], segs=36))
    finish_all(parts, small, bevel=0.0004)
    return parts + small


def build_sg_breacher():
    """Stand-off breacher: a heavy slotted sleeve with a ring of teeth."""
    T = mats()
    parts, small = [], []
    L, R = 0.074, 0.0146
    parts.append(K.lathe('jam nut', [(0.0, 0.0), (0.0, 0.0146), (0.008, 0.0146), (0.0088, 0.0134), (0.0088, 0.0)], T['accent'], segs=6, phase=math.pi / 6))
    body = turned(K.lathe('breacher body', [(0.0088, 0.0), (0.0088, 0.0132), (0.0112, R), (L - 0.001, R), (L, 0.0138), (L, 0.0)], T['steel'], segs=48))
    cutters = [K.lathe('bore', [(0.02, 0.0104), (L + 0.01, 0.0104)], None, segs=28)]
    for k in range(8):  # the gaps between the teeth
        a = 45 * k + 22.5
        x, u = math.cos(math.radians(a)) * 0.0135, math.sin(math.radians(a)) * 0.0135
        cutters.append(K.box('gap', (0.0064, 0.0064, 0.0064), (x, u, L), None, rot=(0, -a, 45)))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        for f in (0.022, 0.037, 0.052):
            cutters.append(K.rod('vent', (0, 0, f), (math.cos(a), math.sin(a), f), [(0.006, 0.0036), (0.02, 0.0036)], None, segs=14))
    K.cut(body, *cutters)
    parts.append(body)
    finish_all(parts, small, bevel=0.0004)
    return parts + small


def build_sg_duckbill():
    """Duckbill: the round barrel opens into a wide flat mouth, so the shot leaves in a fan."""
    T = mats()
    parts, small = [], []
    L = 0.092
    parts.append(turned(K.lathe('collar', [(0.0, 0.0), (0.0, 0.0132), (0.0012, 0.0142), (0.0165, 0.0142), (0.0178, 0.0132), (0.0178, 0.0)], T['steel'], segs=44,
                                radial=flutes(0.0008, 0.0138, 4))))
    parts.append(K.ring_tube('accent ring', 0.0146, 0.009, 0.0178, 0.0205, T['accent'], segs=44))
    bill = K.profile('bill', [(0.0205, -0.0136), (0.0205, 0.0136), (0.03, 0.0136), (0.066, 0.0092), (L, 0.0092), (L, -0.0092), (0.066, -0.0092), (0.03, -0.0136)], 0.07, T['frame'])
    cutters = []
    for sd in (1, -1):  # the outline from above: narrow at the barrel, wide at the mouth
        cutters.append(K.plan('side', [(sd * 0.0136, 0.01), (sd * 0.0136, 0.03), (sd * 0.029, 0.078), (sd * 0.029, 0.11), (sd * 0.06, 0.11), (sd * 0.06, 0.01)], 0.05, None))
    cutters.append(K.plan('throat', [(-0.0095, 0.03), (0.0095, 0.03), (0.0255, 0.08), (0.0255, 0.11), (-0.0255, 0.11), (-0.0255, 0.08)], 0.0112, None))
    for x in (-0.0125, 0.0, 0.0125):  # vents through both lips
        cutters.append(K.box('vent', (0.0048, 0.05, 0.014), (x, 0.0, 0.074), None))
    K.cut(bill, *cutters)
    parts.append(bill)
    for sd in (1, -1):
        for u in (1, -1):
            small.append(K.lathe('rivet', [(u * 0.0118, 0.0), (u * 0.0118, 0.0021), (u * 0.0131, 0.0016), (u * 0.0131, 0.0)], T['bright'], segs=10, center=(sd * 0.0112, 0.0425), axis='u'))
    finish_all(parts, small)
    return parts + small


def build_sg_tube():
    """Magazine tube extension: origin 20 mm behind the front of the gun's own tube, with the clamp that holds it to the barrel."""
    T = mats()
    parts, small = [], []
    R = 0.0134
    parts.append(turned(K.lathe('extension', [(0.0, 0.0), (0.0, R - 0.0006), (0.001, R), (0.0735, R), (0.0735, 0.0)], T['frame'], segs=36)))
    parts.append(turned(K.lathe('coupling nut', [(0.012, 0.0), (0.012, R + 0.0012), (0.013, R + 0.002), (0.026, R + 0.002), (0.027, R + 0.0012), (0.027, 0.0)], T['steel'], segs=40,
                                radial=knurl(0.0008, R + 0.0015, 2))))
    parts.append(K.ring_tube('accent ring', R + 0.0008, 0.008, 0.0735, 0.0762, T['accent'], segs=36))
    parts.append(turned(K.lathe('end cap', [(0.0762, 0.0), (0.0762, R), (0.084, R), (0.0872, R - 0.0032), (0.0872, 0.0)], T['steel'], segs=36, radial=flutes(0.0009, R - 0.0006, 3))))
    for f in (0.036, 0.046, 0.056):
        parts.append(K.ring_tube('witness ring', R + 0.0003, R - 0.0012, f, f + 0.0014, T['rubber'], segs=36))
    finish_all(parts, small, bevel=0.0004)
    return parts + small


def side_saddle(hull, hull2=None, tip=None):
    """Shell holder: origin on the inner face of the plate, shells stand on +x. Six 12 gauge shells, brass down."""
    T = mats()
    parts, small = [], []
    hull = K.material('hof_shell hull', hull, 0.0, 0.42)
    hull2 = K.material('hof_shell crimp', hull2, 0.0, 0.5) if hull2 else hull
    brass = K.material('hof_shell brass', (0.62, 0.41, 0.15), 1.0, 0.26)
    W, pitch, r = 0.128, 0.0206, 0.0098
    plate = K.box('plate', (0.0026, 0.036, W), (0.0013, 0.0, 0.0), T['frame'])
    parts.append(plate)
    holder = K.box('holder', (0.0118, 0.019, W - 0.004), (0.0085, -0.001, 0.0), T['furniture'])
    K.cut(holder, *[K.cyl('seat', r + 0.0003, -0.03, 0.03, None, center=(0.0026 + r + 0.0006, (k - 2.5) * pitch), segs=24, axis='u') for k in range(6)])
    parts.append(holder)
    for k in range(6):
        c = (0.0026 + r + 0.0006, (k - 2.5) * pitch)
        small.append(K.lathe('shell', [(-0.0215, r), (0.0315, r), (0.0335, r - 0.0012), (0.0335, 0.0)], hull, segs=18, center=c, axis='u', caps=False))
        small.append(K.lathe('crimp', [(0.0336, r - 0.0014), (0.0326, 0.0042), (0.0318, 0.0)], hull2, segs=12, center=c, axis='u', caps=False))
        small.append(K.lathe('head', [(-0.0345, 0.0), (-0.0345, r + 0.0009), (-0.033, r + 0.0009), (-0.033, r + 0.0002), (-0.0215, r + 0.0002), (-0.0215, r)], brass, segs=18, center=c, axis='u', caps=False))
        if tip:
            small.append(K.ring_tube('band', r + 0.0003, r - 0.0004, 0.006, 0.0125, K.material('hof_shell band', tip, 0.0, 0.5), center=c, segs=18, axis='u'))
    for f in (-W / 2 + 0.006, W / 2 - 0.006):
        small.append(screw_x(0.0026, 0.0145, f, 0.0026, T))
    finish_all(parts, small, bevel=0.0004)
    return parts + small


def build_sg_caddy():
    return side_saddle((0.42, 0.018, 0.014))


def build_sg_dragon():
    return side_saddle((0.028, 0.028, 0.030), (0.9, 0.16, 0.01), (0.95, 0.20, 0.015))


def build_sg_buck():
    return side_saddle((0.020, 0.075, 0.032), (0.05, 0.14, 0.07), (0.72, 0.66, 0.50))


BUILDERS = (
    ('att_monolithic', build_monolithic),
    ('att_compensator', build_compensator),
    ('att_muzzle_brake', build_muzzle_brake),
    ('att_vert_grip', build_vert_grip),
    ('att_stubby_grip', build_stubby_grip),
    ('att_angled_grip', build_angled_grip),
    ('att_bipod', build_bipod),
    ('att_peq_laser', build_peq_laser),
    ('att_ext_mag', build_ext_mag),
    ('att_fast_mag', build_fast_mag),
    ('att_drum_mag', build_drum_mag),
    ('att_sg_choke', build_sg_choke),
    ('att_sg_breacher', build_sg_breacher),
    ('att_sg_duckbill', build_sg_duckbill),
    ('att_sg_tube', build_sg_tube),
    ('att_sg_caddy', build_sg_caddy),
    ('att_sg_dragon', build_sg_dragon),
    ('att_sg_buck', build_sg_buck),
)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(AO, exist_ok=True)
    only = set(sys.argv[1:])
    for key, builder in BUILDERS:
        if only and key not in only:
            continue
        K.reset()
        objs = builder()
        url = 'assets/textures/weapons_v370/' + key + '_ao.webp'
        split = K.bake_ao(key, objs, os.path.join(AO, key + '_ao.webp'), size=256, samples=16, distance=0.012, url=url)
        path = os.path.join(OUT, key + '.glb')
        K.export(path, split)
        b = K.bounds(split)
        print(key, 'tris', K.tri_count(split), 'bytes', os.path.getsize(path), 'bounds', [[round(v, 4) for v in p] for p in b])


if __name__ == '__main__':
    main()
