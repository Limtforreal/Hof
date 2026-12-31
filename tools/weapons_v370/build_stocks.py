"""Builds the replacement stocks (v412: soft shapes): heavy, tactical, skeleton and precision, same materials and look as the v370 attachments.

Run: <venv with bpy>/bin/python tools/weapons_v370/build_stocks.py [ids]
Writes assets/models/attachments/v412/att_<id>.glb and its AO atlas (assets/textures/weapons_v370/att_<id>_412_ao.webp).
The origin is the centre of the receiver's cut rear face (WEAPON_SOCKETS[id].stock); everything runs backwards (f < 0),
except a short plug that hides the joint. No part rises above u = 0.04, so every sight stays clear.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import hofkit as K  # noqa: E402
import build_attachments as A  # noqa: E402

OUT = os.path.join(A.ROOT, 'assets', 'models', 'attachments', 'v412')


def mats():
    """The v370 finishes, darker on the big polymer faces: a whole stock reads lighter than a small attachment."""
    T = A.mats()
    for k, c in (('furniture', .031), ('grip', .022), ('frame', .038)):
        T[k].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (c, c * 1.04, c * 1.1, 1)
    return T


def fillet(pts, n=5):
    """Outline from (f, u, radius) corners: every corner becomes an arc, so no silhouette has a hard point."""
    out = []
    for i, (px, py, r) in enumerate(pts):
        ax, ay, _ = pts[i - 1]
        bx, by, _ = pts[(i + 1) % len(pts)]
        la, lb = math.hypot(ax - px, ay - py), math.hypot(bx - px, by - py)
        a, b = ((ax - px) / la, (ay - py) / la), ((bx - px) / lb, (by - py) / lb)
        half = math.acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1]))) / 2
        t = min(r / math.tan(half), la * .49, lb * .49)
        r = t * math.tan(half)
        mx, my = a[0] + b[0], a[1] + b[1]
        lm = math.hypot(mx, my)
        cx, cy = px + mx / lm * r / math.sin(half), py + my / lm * r / math.sin(half)
        a0 = math.atan2(py + a[1] * t - cy, px + a[0] * t - cx)
        d = (math.atan2(py + b[1] * t - cy, px + b[0] * t - cx) - a0 + math.pi) % (2 * math.pi) - math.pi
        k = max(1, min(n, math.ceil(abs(d) / .28)))
        out += [(cx + r * math.cos(a0 + d * j / k), cy + r * math.sin(a0 + d * j / k)) for j in range(k + 1)]
    return out


def soft(name, pts, width, mat, round_=.008, holes=(), taper=(0, 0), x=0.0, segments=4, butt=None, front=None):
    """Rounded slab. taper = width change per metre along f and u; it is linear, so the sides stay flat.
    Every corner radius must be at least round_, or Blender clamps the rounding of the whole part: a part that ends flat
    against the pad is drawn too long and cut at f = butt. The finger holes get their own small rounding."""
    ob = K.finish(K.profile(name, fillet(pts), width, mat, x=x), bevel=round_, segments=segments, angle=50, weighted=False)
    for h in holes:
        ob = K.finish(K.cut(ob, K.profile('hole', fillet(h), .1, mat)), bevel=.0028, segments=3, angle=50, weighted=False)
    if butt is not None:
        ob = K.cut(ob, K.box('butt', (.1, .3, .1), (0, 0, butt - .05), mat))
    if front is not None:
        ob = K.cut(ob, K.box('front', (.1, .3, .1), (0, 0, front + .05), mat))
    for v in ob.data.vertices:
        v.co.x *= 1 + taper[0] * v.co.y + taper[1] * v.co.z
    K.finish(ob, bevel=0, sharp=50)
    ob['soft'] = 1
    return ob


def plate(name, f0, f1, top, toe, width, mat, taper=(0, 0), r=.0095):
    """Thin upright plate with round corners, across the end of the stock."""
    mid = (top + toe) / 2
    ob = K.section(name, [(x, u + mid) for x, u in K.rounded_rect(width, top - toe, r, 6)], f0, f1, mat)
    for v in ob.data.vertices:
        v.co.x *= 1 + taper[0] * v.co.y + taper[1] * v.co.z
    K.finish(ob, bevel=.0008, segments=2, angle=50)
    ob['soft'] = 1
    return ob


def tube_loop(name, pts, rx, ru, mat, segs=12):
    """Closed bent tube through a filleted path."""
    import bmesh
    path = fillet(pts, 6)
    bm, rings, n = bmesh.new(), [], len(path)
    for i, (f, u) in enumerate(path):
        df, du = path[(i + 1) % n][0] - path[i - 1][0], path[(i + 1) % n][1] - path[i - 1][1]
        l = math.hypot(df, du)
        nf, nu = -du / l, df / l
        rings.append([bm.verts.new((rx * math.cos(a), f + nf * ru * math.sin(a), u + nu * ru * math.sin(a))) for a in (2 * math.pi * k / segs for k in range(segs))])
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(segs):
            bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = K.finish(K._link(name, bm, mat), bevel=0)
    ob['soft'] = 1
    return ob


def mount(T, parts, small, tube, r=0.0125):
    """Plug, castle nut and buffer tube every stock hangs on."""
    parts.append(A.turned(K.lathe('tube', [(0.006, r), (tube, r)], T['frame'], segs=32)))
    small.append(A.turned(K.lathe('castle nut', [(0.004, r + .0022), (.003, r + .0035), (-0.008, r + .0035), (-.0095, r + .002)], T['steel'], segs=32, radial=A.flutes(.0009, r + .003, 4))))


def pad(T, parts, f, top, toe, width=.034, depth=.015, taper=(0, 0)):
    """Rubber butt pad: a thin spacer, then one soft cushion with a shallow shoulder curve."""
    mid = (top + toe) / 2
    parts.append(plate('spacer', f - .0035, f + .001, top - .0008, toe + .0008, width * .95, T['steel'], taper))
    parts.append(soft('pad', [(f + .02, top, .01), (f + .02, toe, .01), (f - depth, toe + .001, .0105), (f - depth + .0035, mid, .16), (f - depth, top - .001, .0105)], width, T['rubber'], .0095, taper=taper, front=f - .003))


def cup(T, small, f, u, half, r=.006):
    """Flush sling socket on both sides."""
    small.append(K.lathe('cup', [(-half - .0008, r * .62), (-half - .0008, r * .9), (-half + .0004, r), (half - .0004, r), (half + .0008, r * .9), (half + .0008, r * .62)], T['accent'], segs=24, center=(u, f), axis='x'))
    small.append(K.cyl('cup core', r * .6, -half - .0003, half + .0003, T['steel'], center=(u, f), segs=20, axis='x'))


HT, TT = (-.8, .8), (-.2, 2.6)  # width tapers shared by a body and its pad


def heavy():
    T = mats(); parts, small = [], []
    mount(T, parts, small, -.05, .0135)
    parts.append(soft('body', [(-.02, .0165, .014), (-.075, .021, .08), (-.23, .021, .02), (-.23, -.104, .02), (-.178, -.104, .035), (-.095, -.044, .09), (-.052, -.018, .05), (-.02, -.0165, .014)], .037, T['furniture'], .0135, taper=HT, segments=6, butt=-.194))
    parts.append(soft('panel', [(-.088, -.008, .012), (-.178, -.008, .012), (-.178, -.080, .014), (-.163, -.080, .02), (-.1, -.032, .03)], .0386, T['grip'], .0008, taper=HT, segments=2))
    parts.append(soft('comb', [(-.06, .010, .009), (-.188, .010, .009), (-.186, .0285, .0095), (-.13, .0295, .1), (-.068, .022, .012)], .030, T['grip'], .0085))
    pad(T, parts, -.194, .021, -.103, .0375, .018, HT)
    cup(T, small, -.06, 0, .0185 * (1 - .06 * HT[0]) + .0004)
    return parts, small


def tactical():
    T = mats(); parts, small = [], []
    mount(T, parts, small, -.18)
    parts.append(soft('body', [(-.06, .0185, .0165), (-.23, .0185, .02), (-.23, -.099, .02), (-.172, -.099, .024), (-.108, -.044, .06), (-.084, -.0205, .03), (-.06, -.0185, .0165)], .037, T['furniture'], .0155, taper=TT,
                      holes=[[(-.112, -.024, .008), (-.171, -.024, .010), (-.171, -.078, .012)]], segments=7, butt=-.188))
    parts.append(soft('lever', [(-.066, -.018, .003), (-.104, -.030, .006), (-.098, -.038, .006), (-.07, -.027, .005)], .016, T['steel'], .003, segments=3))
    pad(T, parts, -.188, .018, -.098, .036, .015, TT)
    cup(T, small, -.17, -.002, .0185 * (1 - .17 * TT[0]) + .0002)
    return parts, small


def skeleton():
    T = mats(); parts, small = [], []
    mount(T, parts, small, -.05, .0115)
    parts.append(soft('knuckle', [(-.026, .0125, .008), (-.066, .0115, .010), (-.07, -.019, .012), (-.05, -.025, .014), (-.026, -.0125, .008)], .026, T['frame'], .0078, segments=5))
    parts.append(tube_loop('frame', [(-.045, .004, .004), (-.188, .004, .016), (-.188, -.086, .016), (-.168, -.086, .024), (-.05, -.014, .01)], .0085, .0058, T['steel']))
    parts.append(soft('cheek', [(-.086, .0135, .0085), (-.168, .0135, .0085), (-.168, -.0045, .0085), (-.086, -.0045, .0085)], .024, T['grip'], .0083, segments=6))
    pad(T, parts, -.192, .013, -.093, .028, .013)
    cup(T, small, -.05, -.004, .0131, .0055)
    return parts, small


def precision():
    T = mats(); parts, small = [], []
    mount(T, parts, small, -.05, .0135)
    parts.append(soft('beam', [(-.02, .0165, .012), (-.184, .0165, .012), (-.184, -.094, .012), (-.155, -.094, .0125), (-.15, -.05, .035), (-.095, -.022, .05), (-.02, -.0165, .012)], .034, T['frame'], .0115, taper=(-.3, .8),
                      holes=[[(-.112, -.001, .0055), (-.17, -.001, .007), (-.17, -.034, .010), (-.150, -.029, .02), (-.112, -.013, .0055)]], segments=5))
    parts.append(soft('cheek', [(-.066, .0185, .0085), (-.168, .0185, .0085), (-.165, .0355, .0085), (-.115, .037, .12), (-.072, .034, .0085)], .033, T['grip'], .0083, segments=5))
    for f in (-.09, -.144):
        small.append(K.cyl('post', .0045, .012, .024, T['bright'], center=(0, f), segs=16, axis='u'))
    for u in (.002, -.07):
        small.append(K.cyl('guide', .0045, -.196, -.178, T['bright'], center=(0, u), segs=16))
    parts.append(plate('carrier', -.199, -.189, .021, -.104, .032, T['steel']))
    small.append(K.lathe('wheel', [(-.0188, .0075), (-.0188, .0088), (-.0178, .0098), (.0178, .0098), (.0188, .0088), (.0188, .0075)], T['accent'], segs=40, center=(-.006, -.055), axis='x', radial=A.knurl(.0005, .0097)))
    pad(T, parts, -.2, .021, -.103, .034, .016)
    return parts, small


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    for name, build in (('heavy_stock', heavy), ('tactical_stock', tactical), ('skeleton_stock', skeleton), ('precision_stock', precision)):
        if only and name not in only:
            continue
        K.reset()
        parts, small = build()
        A.finish_all([p for p in parts if not p.get('soft')], small)
        for p in parts:
            if p.get('soft'):
                K.box_uv(p, scale=0.12)
        key = 'att_' + name
        ao = key + '_412_ao.webp'
        split = K.bake_ao(key, parts + small, os.path.join(A.AO, ao), size=256, samples=16, distance=0.02, url='assets/textures/weapons_v370/' + ao)
        path = os.path.join(OUT, key + '.glb')
        K.export(path, split)
        print(key, 'tris', K.tri_count(split), 'bytes', os.path.getsize(path), 'bounds', [[round(v, 4) for v in p] for p in K.bounds(split)])


if __name__ == '__main__':
    main()
