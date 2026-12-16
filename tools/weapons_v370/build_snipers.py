"""Builds HOF's original precision rifles (v370) with Blender's Python module.

  KESTREL .338  bolt-action chassis rifle (catalog id `awp`)
  WARDEN DMR    semi-automatic 7.62 marksman rifle (catalog id `m24`)

Run: <venv with bpy>/bin/python tools/weapons_v370/build_snipers.py
Writes assets/models/weapons/v370/<id>.glb, assets/textures/weapons_v370/<id>_ao.webp and
tools/weapons_v370/sockets_weapons.json (consumed by patch_runtime.py).
Both rifles carry a clean optic rail: no optic is part of a rifle, every optic is an attachment.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import hofkit as K  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'weapons', 'v370')
AO = os.path.join(ROOT, 'assets', 'textures', 'weapons_v370')


def mats(frame, furniture):
    M = K.material
    return {
        'frame': M('hof_frame', frame, 0.5, 0.44),              # camo surface: chassis, receiver, handguard
        'furniture': M('hof_furniture', furniture, 0.1, 0.56),  # camo surface: stock, riser
        'steel': M('hof_steel', (0.03, 0.031, 0.033), 0.85, 0.36),
        'bright': M('hof_bright', (0.5, 0.5, 0.5), 1.0, 0.24),
        'rubber': M('hof_rubber', (0.022, 0.023, 0.025), 0.0, 0.88),
        'grip': M('hof_grip', (0.028, 0.029, 0.031), 0.0, 0.72),
        'mag': M('hof_mag', (0.026, 0.028, 0.03), 0.05, 0.6),
    }


def picatinny(name, f0, f1, u_base, mat, width=0.0212):
    """Picatinny rail: saddle, 45 degree dovetail, cross slots every 10 mm."""
    hw = width / 2
    sec = [(-0.0085, u_base), (0.0085, u_base), (hw, u_base + 0.0035), (hw, u_base + 0.0055), (hw - 0.0028, u_base + 0.0085),
           (-hw + 0.0028, u_base + 0.0085), (-hw, u_base + 0.0055), (-hw, u_base + 0.0035)]
    rail = K.section(name, sec, f0, f1, mat)
    n = int((f1 - f0 - 0.006) / 0.01)
    start = f0 + (f1 - f0 - (n - 1) * 0.01) / 2
    cutter = K.array_cutter(name + ' slots', lambda i: K.box('slot', (0.03, 0.006, 0.0053), (0, u_base + 0.0085, start), None), n, (0, 0, 0.01))
    return K.cut(rail, cutter)


def screw(x, u, f, r=0.0026, mat=None, side=1):
    """Socket-head screw seen from the side (axis across x)."""
    s = K.lathe('screw', [(0.0, 0.0), (0.0, r), (0.0012, r), (0.0016, r * 0.8), (0.0016, 0.0)], mat, segs=14, center=(u, f), axis='x')
    s.location = (K.gx(x * side), 0, 0)
    K._bake_transform(s)
    hexa = K.lathe('hex', [(0.0008, r * 0.45), (0.003, r * 0.45)], None, segs=6, center=(u, f), axis='x')
    hexa.location = (K.gx(x * side), 0, 0)
    K._bake_transform(hexa)
    return K.cut(s, hexa)


def mlok_cut(target, f_list, u, side_x, depth=0.012, length=0.034, height=0.0074):
    for f in f_list:
        c = K.profile('mlok', [(f + a, u + b) for a, b in K.rounded_rect(length, height, height / 2 - 0.0002, 4)], depth, None, x=side_x)
        K.cut(target, c)


def mlok_bottom(target, f_list, u, length=0.034, width=0.0074):
    for f in f_list:
        c = K.plan('mlok', [(a, f + b) for a, b in K.rounded_rect(width, length, width / 2 - 0.0002, 4)], 0.02, None, u=u)
        K.cut(target, c)


def build_kestrel():
    K.reset()
    T = mats((0.05, 0.054, 0.058), (0.05, 0.054, 0.058))  # graphite cerakote (linear albedo)
    parts, small = [], []

    # Barrel: heavy contour with six flutes, thread protector and recessed crown. Bore axis u = 0.
    barrel = K.lathe('barrel', [(0.236, 0.0138), (0.27, 0.0138), (0.282, 0.0131), (0.6, 0.0121), (0.8, 0.0108), (0.806, 0.0102),
                                (0.85, 0.0102), (0.853, 0.0097), (0.862, 0.0097), (0.866, 0.0091), (0.866, 0.0044), (0.86, 0.0038), (0.86, 0.0)],
                     T['steel'], segs=40)
    flutes = [K.box('flute', (0.0048, 0.0048, 0.19), (0.0121 * math.cos(math.radians(30 + 60 * k)), 0.0121 * math.sin(math.radians(30 + 60 * k)), 0.705),
                    None, rot=(0, 30 + 60 * k, 0)) for k in range(6)]
    K.cut(barrel, K.join('flutes', *flutes))
    parts.append(barrel)

    # Action: round receiver, integral rail, ejection port, fluted bolt, shroud, handle with knurled knob.
    action = K.lathe('action', [(-0.046, 0.0), (-0.046, 0.0175), (0.232, 0.0175), (0.24, 0.016), (0.24, 0.0)], T['steel'], segs=40)
    K.cut(action, K.profile('port', [(0.112 + a, 0.0078 + b) for a, b in K.rounded_rect(0.074, 0.0136, 0.0035, 3)], 0.03, None, x=0.018))
    parts.append(action)
    parts.append(picatinny('action rail', -0.044, 0.24, 0.0155, T['steel']))
    bolt = K.lathe('bolt', [(-0.05, 0.0099), (0.17, 0.0099)], T['bright'], segs=28)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        K.cut(bolt, K.box('bolt flute', (0.0032, 0.0032, 0.15), (0.0099 * math.cos(a), 0.0099 * math.sin(a), 0.07), None, rot=(0, 45 + 90 * k, 0)))
    parts.append(bolt)
    parts.append(K.lathe('shroud', [(-0.09, 0.0), (-0.09, 0.0072), (-0.084, 0.0114), (-0.052, 0.012), (-0.046, 0.011), (-0.046, 0.0)], T['steel'], segs=32))
    parts.append(K.lathe('cocking pin', [(-0.098, 0.0), (-0.098, 0.0034), (-0.09, 0.0034), (-0.09, 0.0)], T['bright'], segs=12))
    hu, hf, tilt = 0.003, -0.034, math.radians(30)
    d = (math.cos(tilt), -math.sin(tilt))
    parts.append(K.rod('bolt stem', (0.006, hu, hf), (0.006 + 0.056 * d[0], hu + 0.056 * d[1], hf),
                       [(0.0, 0.0056), (0.014, 0.0056), (0.056, 0.0039)], T['steel'], segs=18))
    kc = (0.006 + 0.064 * d[0], hu + 0.064 * d[1])
    parts.append(K.rod('bolt knob', (kc[0] - 0.011 * d[0], kc[1] - 0.011 * d[1], hf), (kc[0] + 0.011 * d[0], kc[1] + 0.011 * d[1], hf),
                       [(0.0, 0.0), (0.0, 0.0062), (0.004, 0.0102), (0.018, 0.0102), (0.022, 0.0066), (0.022, 0.0)], T['grip'], segs=36,
                       radial=lambda i, r: r - (0.0006 if (i % 2 and r > 0.0095) else 0)))
    parts.append(K.profile('safety', [(-0.014, 0.004), (0.004, 0.004), (0.007, 0.009), (-0.016, 0.009)], 0.0045, T['steel'], x=0.0178))

    # Chassis: V-block body, flared magwell, side pockets, screws, bolt release.
    chassis = K.profile('chassis', [(-0.05, 0.0045), (0.236, 0.0045), (0.236, -0.03), (0.229, -0.05), (0.218, -0.052), (0.132, -0.052),
                                    (0.124, -0.032), (0.072, -0.032), (0.064, -0.028), (0.006, -0.028), (-0.05, -0.023)], 0.046, T['frame'])
    K.cut(chassis, K.lathe('action seat', [(-0.07, 0.0181), (0.25, 0.0181)], None, segs=40))
    K.cut(chassis, K.box('magwell', (0.034, 0.03, 0.086), (0, -0.054, 0.177), None))
    for x in (0.023, -0.023):
        K.cut(chassis, K.profile('pocket', [(0.142, -0.011), (0.224, -0.011), (0.222, -0.027), (0.15, -0.027)], 0.005, None, x=x))
        K.cut(chassis, K.profile('pocket', [(-0.042, -0.006), (0.0, -0.006), (0.0, -0.018), (-0.038, -0.018)], 0.005, None, x=x))
    parts.append(chassis)
    for f in (0.016, 0.2):
        for sd in (1, -1):
            small.append(screw(0.023, -0.016, f, mat=T['bright'], side=sd))
    parts.append(K.profile('bolt release', [(-0.03, 0.006), (-0.014, 0.006), (-0.012, 0.012), (-0.03, 0.012)], 0.003, T['steel'], x=-0.0235))
    guard = K.profile('guard', [(0.128, -0.031), (0.126, -0.043), (0.114, -0.066), (0.062, -0.068), (0.05, -0.06), (0.05, -0.03)], 0.012, T['frame'])
    K.cut(guard, K.profile('guard hole', [(0.118, -0.029), (0.116, -0.041), (0.106, -0.059), (0.066, -0.061), (0.058, -0.055), (0.058, -0.029)], 0.03, None))
    parts.append(guard)
    parts.append(K.profile('trigger', [(0.094, -0.03), (0.1, -0.03), (0.097, -0.041), (0.089, -0.054), (0.084, -0.055), (0.09, -0.042)], 0.0055, T['bright']))
    parts.append(K.profile('mag release', [(0.124, -0.047), (0.131, -0.047), (0.131, -0.062), (0.127, -0.064)], 0.012, T['steel']))
    parts.append(K.ring_tube('barrel nut', 0.0208, 0.0128, 0.236, 0.252, T['steel'], segs=12))

    grip = K.profile('pistol grip', [(0.06, -0.028), (0.004, -0.028), (-0.012, -0.035), (-0.018, -0.053), (-0.02, -0.099), (-0.012, -0.119),
                                     (0.018, -0.122), (0.026, -0.113), (0.028, -0.095), (0.034, -0.084), (0.032, -0.071), (0.036, -0.053),
                                     (0.048, -0.041), (0.06, -0.037)], 0.031, T['grip'])
    parts.append(grip)

    # Folding skeleton stock with adjustable cheek riser and LOP spacers.
    parts.append(K.profile('stock top', [(-0.05, 0.004), (-0.226, 0.004), (-0.226, -0.026), (-0.05, -0.022)], 0.03, T['furniture']))
    parts.append(K.profile('stock brace', [(-0.05, -0.026), (-0.06, -0.034), (-0.21, -0.096), (-0.226, -0.098), (-0.226, -0.118), (-0.205, -0.118),
                                           (-0.052, -0.045)], 0.024, T['furniture']))
    parts.append(K.profile('cheek riser', [(-0.078, 0.01), (-0.086, 0.028), (-0.1, 0.035), (-0.196, 0.036), (-0.21, 0.028), (-0.212, 0.01)], 0.034, T['furniture']))
    for pf in (-0.11, -0.18):
        parts.append(K.cyl('riser post', 0.0034, 0.004, 0.0105, T['bright'], center=(0.0, pf), axis='u'))
    parts.append(K.lathe('riser knob', [(0.0, 0.0), (0.0, 0.0068), (0.008, 0.0068), (0.008, 0.0)], T['grip'], segs=20, center=(0.019, -0.145), axis='x',
                         radial=lambda i, r: r - (0.0005 if i % 2 else 0)))
    plate = K.profile('butt plate', [(-0.222, 0.031), (-0.238, 0.031), (-0.242, 0.019), (-0.242, -0.113), (-0.236, -0.127), (-0.222, -0.127)], 0.038, T['furniture'])
    for uu in (-0.01, -0.04, -0.07, -0.1):
        K.cut(plate, K.box('spacer line', (0.05, 0.0016, 0.0016), (0, uu, -0.238), None))
    parts.append(plate)
    parts.append(K.profile('butt pad', [(-0.241, 0.029), (-0.255, 0.025), (-0.258, 0.009), (-0.258, -0.105), (-0.254, -0.121), (-0.241, -0.125)], 0.04, T['rubber']))
    parts.append(K.cyl('stock hinge', 0.0078, -0.031, 0.006, T['steel'], center=(0.016, -0.054), axis='u'))
    parts.append(K.lathe('monopod', [(-0.125, 0.0), (-0.125, 0.0088), (-0.16, 0.0088), (-0.168, 0.0062), (-0.168, 0.0)], T['steel'], segs=20,
                         center=(0.0, -0.236), axis='u'))

    # Handguard: hollow octagonal free-float tube, through M-LOK slots, top vents, ARCA rail, end cap, QD cup.
    hw, top, bot, ch = 0.025, 0.024, -0.031, 0.009
    oct_pts = [(hw - ch, top), (hw, top - ch), (hw, bot + ch), (hw - ch, bot), (-hw + ch, bot), (-hw, bot + ch), (-hw, top - ch), (-hw + ch, top)]
    guard = K.section('handguard', oct_pts, 0.248, 0.61, T['frame'])
    K.cut(guard, K.lathe('handguard bore', [(0.2, 0.0185), (0.63, 0.0185)], None, segs=32))
    mlok_cut(guard, (0.31, 0.37, 0.43, 0.49, 0.55), -0.0035, hw)
    mlok_cut(guard, (0.31, 0.37, 0.43, 0.49, 0.55), -0.0035, -hw)
    for f in (0.29, 0.34, 0.39):
        K.cut(guard, K.plan('vent', [(a, f + b) for a, b in K.rounded_rect(0.012, 0.03, 0.0055, 4)], 0.02, None, u=top))
    parts.append(guard)
    parts.append(K.section('arca rail', [(-0.019, bot + 0.0004), (0.019, bot + 0.0004), (0.019, bot - 0.004), (0.0165, bot - 0.0066), (-0.0165, bot - 0.0066),
                                         (-0.019, bot - 0.004)], 0.44, 0.6, T['frame']))
    parts.append(K.ring_tube('handguard cap', 0.026, 0.0185, 0.606, 0.616, T['steel'], segs=8))
    qd = K.lathe('qd cup', [(0.0, 0.0), (0.0, 0.0066), (0.006, 0.0066), (0.006, 0.0)], T['steel'], segs=18, center=(-0.004, 0.57), axis='x')
    qd.location = (K.gx(-0.025), 0, 0)
    parts.append(qd)

    # Magazine: polymer 5-round body, steel floorplate.
    parts.append(K.profile('magazine', [(0.138, -0.052), (0.222, -0.052), (0.224, -0.083), (0.136, -0.083)], 0.031, T['mag']))
    parts.append(K.profile('mag floorplate', [(0.132, -0.082), (0.228, -0.082), (0.229, -0.0895), (0.131, -0.0895)], 0.034, T['steel']))

    finish_all(parts, small)
    sockets = {
        'muzzle': [0, 0, -0.866], 'optic': [0, 0.024, -0.1], 'under': [0, round(bot - 0.0066, 4), -0.52], 'laser': [hw, -0.004, -0.47],
        'laserSide': True, 'grip': [0, -0.062, -0.012], 'forend': [-0.013, -0.033, -0.42], 'mag': [0, -0.083, -0.18],
    }
    return parts + small, sockets


def build_warden():
    K.reset()
    T = mats((0.03, 0.032, 0.034), (0.2, 0.148, 0.086))  # black receiver, flat dark earth furniture (linear)
    parts, small = [], []
    barrel = K.lathe('barrel', [(0.2, 0.0118), (0.26, 0.0112), (0.64, 0.0099), (0.74, 0.0095), (0.746, 0.0089), (0.79, 0.0089),
                                (0.794, 0.0084), (0.8, 0.0084), (0.803, 0.0079), (0.803, 0.004), (0.799, 0.0035), (0.799, 0.0)], T['steel'], segs=36)
    fl = [K.box('flute', (0.0042, 0.0042, 0.13), (0.0104 * math.cos(math.radians(60 * k)), 0.0104 * math.sin(math.radians(60 * k)), 0.645), None,
                rot=(0, 60 * k, 0)) for k in range(6)]
    K.cut(barrel, K.join('flutes', *fl))
    parts.append(barrel)

    # Upper receiver: flat-top, ejection port with door, brass deflector, forward assist, charging handle.
    upper = K.profile('upper', [(-0.06, 0.006), (0.13, 0.006), (0.13, -0.004), (0.124, -0.02), (-0.06, -0.02)], 0.036, T['frame'])
    K.cut(upper, K.profile('port', [(0.034 + a, -0.006 + b) for a, b in K.rounded_rect(0.06, 0.012, 0.002, 2)], 0.008, None, x=0.0185))
    parts.append(upper)
    parts.append(picatinny('upper rail', -0.06, 0.13, 0.006, T['frame']))
    parts.append(K.profile('deflector', [(-0.004, -0.006), (0.01, -0.006), (0.004, 0.004), (-0.004, 0.004)], 0.008, T['frame'], x=0.02))
    fa = K.lathe('forward assist', [(0.0, 0.0), (0.0, 0.0068), (0.016, 0.0068), (0.02, 0.0052), (0.02, 0.0)], T['frame'], segs=20,
                 center=(-0.003, -0.032), axis='x')
    fa.location = (K.gx(0.014), 0, 0)
    parts.append(fa)
    parts.append(K.profile('charging handle', [(-0.06, 0.004), (-0.072, 0.004), (-0.078, 0.0), (-0.078, -0.012), (-0.06, -0.012)], 0.05, T['steel']))
    parts.append(K.profile('dust cover', [(0.03, -0.012), (0.096, -0.012), (0.096, -0.0135), (0.03, -0.0135)], 0.002, T['steel'], x=0.0188))

    # Lower receiver: flared magwell, pins, selector, bolt catch, mag release.
    lower = K.profile('lower', [(-0.06, -0.02), (0.13, -0.02), (0.13, -0.03), (0.122, -0.06), (0.112, -0.062), (0.05, -0.062), (0.046, -0.036),
                                (0.0, -0.036), (-0.012, -0.03), (-0.06, -0.03)], 0.034, T['frame'])
    K.cut(lower, K.box('magwell', (0.026, 0.05, 0.062), (0, -0.05, 0.084), None))
    for x in (0.017, -0.017):
        K.cut(lower, K.profile('lower pocket', [(0.058, -0.03), (0.112, -0.03), (0.108, -0.054), (0.062, -0.054)], 0.004, None, x=x))
    parts.append(lower)
    for (f, u) in ((0.118, -0.025), (-0.048, -0.025)):
        for sd in (1, -1):
            small.append(screw(0.017, u, f, r=0.0028, mat=T['steel'], side=sd))
    parts.append(K.profile('selector', [(0.0, -0.022), (0.022, -0.022), (0.024, -0.028), (0.0, -0.028)], 0.003, T['steel'], x=-0.0185))
    parts.append(K.profile('bolt catch', [(0.05, -0.022), (0.064, -0.022), (0.064, -0.032), (0.05, -0.032)], 0.003, T['steel'], x=-0.0185))
    mb = K.lathe('mag button', [(0.0, 0.0), (0.0, 0.0042), (0.003, 0.0042), (0.003, 0.0)], T['steel'], segs=16, center=(-0.044, 0.06), axis='x')
    mb.location = (K.gx(0.017), 0, 0)
    parts.append(mb)
    guard = K.profile('guard', [(0.047, -0.036), (0.044, -0.05), (0.03, -0.066), (-0.012, -0.066), (-0.016, -0.036)], 0.012, T['frame'])
    K.cut(guard, K.profile('guard hole', [(0.038, -0.035), (0.036, -0.047), (0.026, -0.059), (-0.006, -0.059), (-0.008, -0.035)], 0.03, None))
    parts.append(guard)
    parts.append(K.profile('trigger', [(0.018, -0.035), (0.023, -0.035), (0.02, -0.044), (0.013, -0.054), (0.009, -0.054), (0.014, -0.045)], 0.005, T['bright']))
    parts.append(K.profile('pistol grip', [(-0.006, -0.036), (-0.03, -0.036), (-0.048, -0.05), (-0.058, -0.1), (-0.05, -0.117), (-0.024, -0.117),
                                           (-0.018, -0.105), (-0.02, -0.093), (-0.014, -0.083), (-0.016, -0.069), (-0.008, -0.057)], 0.031, T['grip']))

    parts.append(K.profile('magazine', [(0.054, -0.04), (0.114, -0.04), (0.113, -0.1), (0.108, -0.137), (0.052, -0.132), (0.056, -0.1)], 0.028, T['mag']))
    for u in (-0.07, -0.086, -0.102):
        parts.append(K.profile('mag rib', [(0.058, u), (0.111, u), (0.11, u - 0.0035), (0.059, u - 0.0035)], 0.0305, T['mag']))
    parts.append(K.profile('mag floor', [(0.05, -0.131), (0.11, -0.136), (0.112, -0.142), (0.049, -0.137)], 0.031, T['steel']))

    # Free-float M-LOK handguard with continuous top rail.
    hw, top, bot, ch = 0.0235, 0.006, -0.04, 0.008
    hg = K.section('handguard', [(hw - ch, top), (hw, top - ch), (hw, bot + ch), (hw - ch, bot), (-hw + ch, bot), (-hw, bot + ch), (-hw, top - ch),
                                 (-hw + ch, top)], 0.13, 0.53, T['furniture'])
    K.cut(hg, K.lathe('bore', [(0.1, 0.0172), (0.55, 0.0172)], None, segs=32))
    mlok_cut(hg, (0.19, 0.25, 0.31, 0.37, 0.43, 0.49), -0.017, hw)
    mlok_cut(hg, (0.19, 0.25, 0.31, 0.37, 0.43, 0.49), -0.017, -hw)
    mlok_bottom(hg, (0.2, 0.26, 0.32, 0.38, 0.44), bot)
    parts.append(hg)
    parts.append(picatinny('handguard rail', 0.132, 0.528, top, T['furniture']))
    parts.append(K.ring_tube('gas block', 0.0136, 0.0096, 0.534, 0.552, T['steel'], segs=24))
    parts.append(K.ring_tube('barrel nut', 0.0175, 0.012, 0.13, 0.14, T['steel'], segs=24))

    # Precision stock: buffer tube, skeleton body, adjustable riser, pad.
    parts.append(K.lathe('buffer tube', [(-0.06, 0.0145), (-0.2, 0.0145)], T['frame'], segs=24, center=(0.0, -0.012)))
    stock = K.profile('stock', [(-0.095, 0.013), (-0.11, 0.02), (-0.215, 0.022), (-0.228, 0.016), (-0.232, -0.02), (-0.232, -0.108), (-0.222, -0.118),
                                (-0.19, -0.1), (-0.175, -0.06), (-0.155, -0.04), (-0.1, -0.034), (-0.095, -0.025)], 0.038, T['furniture'])
    K.cut(stock, K.profile('stock hole', [(-0.16, -0.034), (-0.205, -0.03), (-0.21, -0.086), (-0.196, -0.092), (-0.172, -0.05)], 0.06, None))
    parts.append(stock)
    parts.append(K.profile('riser', [(-0.12, 0.026), (-0.126, 0.036), (-0.208, 0.038), (-0.216, 0.031), (-0.216, 0.026)], 0.034, T['furniture']))
    for pf in (-0.14, -0.195):
        parts.append(K.cyl('riser post', 0.003, 0.02, 0.027, T['bright'], center=(0.0, pf), axis='u'))
    parts.append(K.profile('butt pad', [(-0.231, 0.03), (-0.244, 0.026), (-0.246, 0.01), (-0.246, -0.106), (-0.24, -0.118), (-0.231, -0.118)], 0.04, T['rubber']))

    finish_all(parts, small)
    sockets = {
        'muzzle': [0, 0, -0.803], 'optic': [0, 0.0145, -0.04], 'under': [0, round(bot, 4), -0.44], 'laser': [hw, -0.017, -0.42],
        'laserSide': True, 'grip': [0, -0.066, 0.03], 'forend': [-0.013, -0.042, -0.36], 'mag': [0, -0.137, -0.084],
    }
    return parts + small, sockets


def finish_all(parts, small):
    soft = ('pistol grip', 'butt pad', 'cheek riser', 'riser', 'stock', 'bolt knob', 'magazine')
    for o in parts:
        name = o.name.split('.')[0]
        if name in soft:
            K.finish(o, bevel=0.003, segments=4)
        else:
            K.finish(o, bevel=0.0008, segments=2)
    for o in small:
        K.finish(o, bevel=0.0003, segments=1)
    for o in parts + small:
        K.box_uv(o)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(AO, exist_ok=True)
    table = {}
    for wid, builder in (('awp', build_kestrel), ('m24', build_warden)):
        objs, sockets = builder()
        split = K.bake_ao(wid, objs, os.path.join(AO, wid + '_ao.webp'), url='assets/textures/weapons_v370/' + wid + '_ao.webp')
        path = os.path.join(OUT, wid + '.glb')
        K.export(path, split)
        b = K.bounds(split)
        sockets['bounds'] = [[round(v, 4) for v in b[0]], [round(v, 4) for v in b[1]]]
        table[wid] = sockets
        print(wid, 'tris', K.tri_count(split), 'bytes', os.path.getsize(path), 'bounds', sockets['bounds'])
    with open(os.path.join(os.path.dirname(__file__), 'sockets_weapons.json'), 'w') as fh:
        json.dump(table, fh, indent=1)


if __name__ == '__main__':
    main()
