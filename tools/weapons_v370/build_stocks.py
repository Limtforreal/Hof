"""Builds the replacement stocks (v411): heavy, tactical, skeleton and precision, same materials and look as the v370 attachments.

Run: <venv with bpy>/bin/python tools/weapons_v370/build_stocks.py [ids]
Writes assets/models/attachments/v411/att_<id>.glb and its AO atlas (assets/textures/weapons_v370/att_<id>_ao.webp).
The origin is the centre of the receiver's cut rear face (WEAPON_SOCKETS[id].stock); everything runs backwards (f < 0),
except a short plug that hides the joint. No part rises above u = 0.04, so every sight stays clear.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import hofkit as K  # noqa: E402
import build_attachments as A  # noqa: E402

OUT = os.path.join(A.ROOT, 'assets', 'models', 'attachments', 'v411')


def mount(T, parts, small, tube, r=0.0125):
    """Plug, castle nut and buffer tube every stock hangs on."""
    parts.append(A.turned(K.lathe('tube', [(0.006, r), (tube, r)], T['frame'], segs=20)))
    small.append(A.turned(K.lathe('castle nut', [(0.004, r + .004), (-0.009, r + .004)], T['steel'], segs=24, radial=A.flutes(.0014, r, 3))))
    small.append(A.turned(K.lathe('nut ring', [(-0.0105, r + .0028), (-0.0125, r + .0028)], T['accent'], segs=24)))


def pad(T, parts, f, top, toe, width=.032, depth=.013):
    """Rubber butt pad with three grooves."""
    h = (top - toe) / 4
    pts = [(f, top), (f, toe), (f - depth * .8, toe + .002)]
    for i in range(1, 4):
        u = toe + h * i
        pts += [(f - depth, u - .002), (f - depth + .003, u), (f - depth, u + .002)]
    parts.append(K.profile('pad', pts + [(f - depth * .8, top - .002)], width, T['rubber']))


def heavy():
    T = A.mats(); parts, small = [], []
    mount(T, parts, small, -.06, .0135)
    body = K.profile('body', [(-.026, .017), (-.05, .021), (-.196, .021), (-.196, -.103), (-.168, -.103), (-.075, -.052), (-.05, -.024), (-.026, -.017)], .036, T['furniture'])
    for sd in (-1, 1):
        body = K.cut(body, K.profile('pocket', [(-.075, -.012), (-.178, -.012), (-.178, -.078), (-.16, -.078), (-.085, -.036)], .008, T['furniture'], x=sd * .018))
    parts.append(body)
    parts.append(K.profile('weight', [(-.094, -.02), (-.166, -.02), (-.166, -.056), (-.145, -.056)], .031, T['steel']))
    parts.append(K.box('comb', (.026, .006, .11), (0, .0225, -.13), T['grip']))
    pad(T, parts, -.196, .02, -.102, .035, .016)
    for f, u in ((-.045, 0), (-.187, .008), (-.187, -.09)):
        small.append(K.cyl('screw', .0042, -.0186, .0186, T['bright'], center=(u, f), segs=12, axis='x'))
    small.append(K.box('stripe', (.0368, .0035, .05), (0, .0085, -.12), T['accent']))
    return parts, small


def tactical():
    T = A.mats(); parts, small = [], []
    mount(T, parts, small, -.182)
    parts.append(K.section('sleeve', K.rounded_rect(.034, .034, .009, 3), -.19, -.062, T['furniture']))
    leg = K.profile('leg', [(-.062, -.012), (-.19, -.012), (-.19, -.098), (-.172, -.098), (-.084, -.034), (-.062, -.028)], .024, T['furniture'])
    parts.append(K.cut(leg, K.profile('window', [(-.108, -.028), (-.17, -.028), (-.17, -.073)], .05, T['furniture'])))
    parts.append(K.profile('lever', [(-.068, -.026), (-.1, -.03), (-.092, -.04), (-.07, -.037)], .015, T['steel']))
    pad(T, parts, -.19, .017, -.097, .033, .012)
    for i in range(4):
        small.append(K.box('notch', (.007, .003, .006), (0, -.0125, -.022 - i * .010), T['steel']))
    small.append(K.cyl('sling', .0065, -.0178, .0178, T['steel'], center=(-.006, -.172), segs=16, axis='x'))
    small.append(K.cyl('sling eye', .0035, -.0182, .0182, T['accent'], center=(-.006, -.172), segs=12, axis='x'))
    return parts, small


def skeleton():
    T = A.mats(); parts, small = [], []
    mount(T, parts, small, -.05, .0115)
    parts.append(K.profile('knuckle', [(-.034, .012), (-.058, .010), (-.062, -.016), (-.048, -.024), (-.034, -.014)], .024, T['frame']))
    for sd in (-1, 1):
        x = sd * .0075
        parts.append(K.rod('rail', (x, .003, -.05), (x, .003, -.19), [(0, .0042), (.14, .0042)], T['steel'], segs=10))
        parts.append(K.rod('strut', (x, -.014, -.052), (x, -.078, -.19), [(0, .0036), (.152, .0036)], T['steel'], segs=10))
    parts.append(K.profile('brace', [(-.116, .006), (-.126, .006), (-.126, -.05), (-.116, -.045)], .010, T['frame']))
    parts.append(K.profile('plate', [(-.184, .012), (-.195, .012), (-.195, -.09), (-.184, -.09)], .026, T['frame']))
    pad(T, parts, -.195, .011, -.089, .026, .007)
    small.append(K.cyl('pin', .0045, -.0128, .0128, T['accent'], center=(-.002, -.047), segs=14, axis='x'))
    return parts, small


def precision():
    T = A.mats(); parts, small = [], []
    mount(T, parts, small, -.05, .0135)
    beam = K.profile('beam', [(-.026, .015), (-.186, .015), (-.186, -.092), (-.168, -.092), (-.16, -.04), (-.08, -.018), (-.026, -.018)], .030, T['frame'])
    beam = K.cut(beam, *[K.profile('slot', [(a, .007), (a - .026, .007), (a - .026, -.008), (a, -.008)], .05, T['frame']) for a in (-.066, -.102)])
    parts.append(beam)
    parts.append(K.section('cheek', K.arc(0, .022, .015, 0, 180, 8) + [(-.015, .018), (.015, .018)], -.164, -.062, T['grip']))
    for f in (-.082, -.144):
        small.append(K.cyl('post', .0045, .012, .024, T['bright'], center=(0, f), segs=12, axis='u'))
    parts.append(K.profile('carrier', [(-.190, .022), (-.200, .022), (-.200, -.104), (-.190, -.104)], .030, T['steel']))
    for u in (-.004, -.07):
        small.append(K.cyl('guide', .004, -.194, -.180, T['bright'], center=(0, u), segs=12))
    parts.append(A.turned(K.lathe('wheel', [(-.1185 - .013, .0), (-.1185 - .013, .0115), (-.1185, .0115), (-.1185, .0)], T['accent'], segs=20, center=(0, -.036), radial=A.knurl(.0012, .01))))
    pad(T, parts, -.2, .021, -.103, .031, .014)
    small.append(K.box('rail foot', (.018, .006, .03), (0, -.094, -.177), T['steel']))
    return parts, small


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    for name, build in (('heavy_stock', heavy), ('tactical_stock', tactical), ('skeleton_stock', skeleton), ('precision_stock', precision)):
        if only and name not in only:
            continue
        K.reset()
        parts, small = build()
        A.finish_all(parts, small)
        key = 'att_' + name
        ao = key + '_ao.webp'
        split = K.bake_ao(key, parts + small, os.path.join(A.AO, ao), size=256, samples=16, distance=0.02, url='assets/textures/weapons_v370/' + ao)
        path = os.path.join(OUT, key + '.glb')
        K.export(path, split)
        print(key, 'tris', K.tri_count(split), 'bytes', os.path.getsize(path), 'bounds', [[round(v, 4) for v in p] for p in K.bounds(split)])


if __name__ == '__main__':
    main()
