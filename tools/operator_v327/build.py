"""Black operator: turns the fitted parts (fit.py) into the game's GLBs and texture atlas.

  python tools/operator_v327/build.py <work dir> <source texture dir> <repo> <skeleton glb>      (bpy, numpy, PIL)

The texture dir holds the images of the source GLB as s0..s6.png (0 body colour, 1 body ORM, 2 body normal, 3 head
colour, 4 head ORM, 6 head normal). The skeleton glb is any earlier HOF operator: its nodes, skin and clips are copied.
"""
import json, os, struct, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import load

work, tex, repo, rig = sys.argv[1:5]
CREDIT = {'author': 'Mateusz Woliński (https://sketchfab.com/jeandiz); gloves by bobeer, night vision goggles by VassKacsoHunor, helmet by Simon Coenen, uniform by Bzovius, boots by Albin, balaclava by Shedmon',
          'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'title': 'S.W.A.T. Operator- 4k Followers Special Remaster',
          'source': 'https://sketchfab.com/3d-models/swat-operator-4k-followers-special-remaster-f6923917c8014578b1c1cb2b4c249268',
          'changes': 'recoloured black, fitted to the HOF skeleton, simplified, goggles lens and team patches added'}
# colour of each material in the black outfit (sRGB); gloves follow the first-person gloves
TONE = {'cloth': (43, 43, 45), 'vest': (37, 37, 39), 'glove': (47, 48, 50), 'boot': (39, 38, 38), 'gear': (44, 45, 47), 'hood': (33, 33, 35), 'lens': (16, 62, 42)}
# triangles kept per material: desktop, weak devices and phones
KEEP = {'cloth': (1039, 640), 'vest': (3900, 1350), 'glove': (1900, 440), 'boot': (1250, 300), 'gear': (6200, 760), 'hood': (560, 170), 'lens': (360, 0), 'skin': (320, 90)}


def pieces(q, F):
    """Connected piece of each triangle."""
    l = np.arange(q.max() + 1)
    while True:
        m = l[q[F]].min(1); n = l.copy()
        for k in range(3): np.minimum.at(n, q[F[:, k]], m)
        n = n[n]
        if (n == l).all(): return l[q[F[:, 0]]]
        l = n


def classify(part, z, img):
    F, UV = z['F'], z['UV']; _, q = np.unique(z['src'].round(5), axis=0, return_inverse=True); q = q.ravel()
    piece = pieces(q, F); c = (np.clip(UV[F].mean(1), 0, .999) * img.shape[0]).astype(int); col = img[c[:, 1], c[:, 0]].astype(float)
    kind = np.full(len(F), 'vest' if part == 'body' else 'gear', dtype=object); joint = z['joints'][z['W'].argmax(1)]
    for i in np.unique(piece):
        m = piece == i; r, g, b = col[m].mean(0); j = joint[F[m].ravel()]; u = UV[F[m]].reshape(-1, 2)
        if part == 'body':
            if np.mean([('Wrist' in x or 'Hand' in x or 'Middle1' in x) for x in j]) > .5: kind[m] = 'glove'
            elif np.mean([('Foot' in x or 'Toe' in x) for x in j]) > .5: kind[m] = 'boot'
            elif m.sum() > 400 and g > b * 1.25: kind[m] = 'cloth'
        elif b > r * 1.3 or m.sum() == 428: kind[m] = 'lens'  # 428: the four front glasses
        elif u[:, 1].max() < .5 and u[:, 0].min() > .4 and r > 70 and m.sum() > 400: kind[m] = 'skin'
        elif u[:, 0].max() < .4 and u[:, 1].max() < .5: kind[m] = 'hood'
    return q, piece, kind


def paint(kind, z, colour, orm, normal, part, low):
    """Recolours one half of the atlas; the light and dark of the scan stay as wear and folds."""
    n = colour.shape[0]; L = colour.astype(float).mean(2) / 255; out = colour.astype(float) / 255; o = orm.astype(float) / 255
    nx, ny = normal[..., 0] / 127.5 - 1, normal[..., 1] / 127.5 - 1
    edge = np.clip(np.gradient(nx, axis=1) - np.gradient(ny, axis=0), -.6, .6)
    for k in TONE:
        f = kind == k
        if not f.any(): continue
        m = Image.new('L', (n, n)); d = ImageDraw.Draw(m)
        for t in z['UV'][z['F'][f]]: d.polygon([tuple(p) for p in np.clip(t, 0, 1) * (n - 1)], fill=255)
        a = np.asarray(m.filter(ImageFilter.MaxFilter(9))) > 0; inside = np.asarray(m) > 0
        if k == 'cloth':  # the scan is printed with camouflage: plain woven cloth instead
            w = Image.open(f'{repo}/assets/operators/v390/uniform_albedo_2k.jpg').convert('L').resize((188, 188), Image.LANCZOS)
            w = np.asarray(w, float); v = np.tile(w / w.mean(), (n // 188 + 1,) * 2)[:n, :n] ** 1.6
        else: v = (L / L[inside].mean()) ** (.35 if k == 'lens' else .8)
        v = np.clip(v, .45, 2.4) * (1 + edge * (1.1 if k != 'cloth' else .7))
        out[a] = (np.array(TONE[k]) / 255 * v[..., None])[a]
        if k == 'lens': o[a] = (1, .07, 0)
        elif k in ('cloth', 'hood'): o[a, 1] = np.clip(o[a, 1], .82, 1); o[a, 2] = 0
        else: o[a, 1] = np.clip(o[a, 1], .42, .95); o[a, 2] *= .5
    if part == 'body': o[..., 0] = np.where(o[..., 0] > 0, o[..., 0], 1)
    out *= (o[..., :1] if low else .75 + .25 * o[..., :1])
    return np.clip(out, 0, 1), o


def simplify(V, F, UV, W, want):
    """Blender's collapse decimation on the welded surface; UVs and weights come along."""
    keep, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); V, UV, W = V[keep], UV[keep], W[keep]; me = bpy.data.meshes.new('p'); q, inv = np.unique(V.round(5), axis=0, return_inverse=True); inv = inv.ravel(); f = inv[F]
    good = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); f = f[good]; uv = UV[F[good]]
    me.from_pydata(q.tolist(), [], f.tolist()); ul = me.uv_layers.new(name='uv'); ul.data.foreach_set('uv', uv.reshape(-1).astype('f4'))
    ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob); first = np.zeros(len(q), int); first[inv] = np.arange(len(V)); w = W[first]
    used = np.flatnonzero(w.sum(0) > 0)
    for j in used:
        g = ob.vertex_groups.new(name=str(j))
        for v in np.flatnonzero(w[:, j] > 1e-4): g.add([int(v)], float(w[v, j]), 'REPLACE')
    if want < len(f):
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(f); m.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles()
    P = np.empty(len(r.vertices) * 3); r.vertices.foreach_get('co', P); T = np.array([t.vertices[:] for t in r.loop_triangles]); lp = np.array([t.loops[:] for t in r.loop_triangles])
    u = np.empty(len(r.loops) * 2); r.uv_layers[0].data.foreach_get('uv', u); w2 = np.zeros((len(r.vertices), W.shape[1]))
    for i, v in enumerate(r.vertices):
        for g in v.groups: w2[i, used[g.group]] = g.weight
    P = P.reshape(-1, 3); u = u.reshape(-1, 2)[lp]; e.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return P, T, u, w2


def share(sizes, counts, want, floor):
    """Triangles per loose piece: by its size, never more than it has, `want` in total."""
    lo, hi = 0, 1e6
    for _ in range(50):
        k = (lo + hi) / 2; n = np.minimum(counts, np.maximum(floor, k * sizes)); lo, hi = (k, hi) if n.sum() < want else (lo, k)
    return n


def pieced(V, F, UV, W, pc, want, floor, smallest):
    """Simplifies every loose piece on its own, so thin gear keeps its outline; pieces below `smallest` metres go."""
    ids = [i for i in np.unique(pc) if np.linalg.norm(np.ptp(V[F[pc == i]].reshape(-1, 3), axis=0)) > smallest]
    size = np.array([np.linalg.norm(np.ptp(V[F[pc == i]].reshape(-1, 3), axis=0)) for i in ids]); cnt = np.array([(pc == i).sum() for i in ids]); size = size * cnt ** .5; out = []; at = 0
    for i, n in zip(ids, share(size, cnt, want, floor)):
        P, T, u, w = simplify(V, F[pc == i], UV, W, n); out.append((P, T + at, u, w)); at += len(P)
    return [np.concatenate(x) for x in zip(*out)]


def hulls(V, F, UV, W, groups, want):
    """Low model gear: one simple convex shape per group of points, in one plain colour."""
    out = []; at = 0
    for f, (uv, joint_w) in groups:
        b = bmesh.new(); [b.verts.new(v) for v in np.unique(V[f].reshape(-1, 3).round(4), axis=0)]; r = bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.delete(b, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
        bmesh.ops.triangulate(b, faces=b.faces); b.verts.index_update(); P = np.array([v.co[:] for v in b.verts]); T = np.array([[v.index for v in x.verts] for x in b.faces]); b.free()
        P, T, u, w = simplify(P, T, np.tile(uv, (len(P), 1)), np.tile(joint_w, (len(P), 1)), want); out.append((P, T + at, u, w)); at += len(P)
    return [np.concatenate(x) for x in zip(*out)]


def corners(P, T, u, w, src, mat):
    """Corner attributes; normals come from the detailed surface under each corner."""
    tree, N, F, V = src; c = P[T].mean(1, keepdims=True); at = P[T] * .93 + c * .07; fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    out = np.empty((len(T), 3, 3))
    for i in range(len(T)):
        for k in range(3):
            n = Vector(fn[i]); best = None
            for co, tn, j, d in tree.find_nearest_range(Vector(at[i, k]), .02):
                s = d + .012 * (1 - tn.dot(n))
                if best is None or s < best[0]: best = (s, co, j)
            if best is None or not N.any(): out[i, k] = fn[i]; continue
            a, b, cc = V[F[best[2]]]; v0, v1, v2 = b - a, cc - a, np.array(best[1]) - a
            d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q = d00 * d11 - d01 * d01 or 1e-12; y = (d11 * d20 - d01 * d21) / q; x = (d00 * d21 - d01 * d20) / q
            m = N[F[best[2]]]; nn = m[0] * (1 - x - y) + m[1] * y + m[2] * x; nn = nn / (np.linalg.norm(nn) + 1e-9); out[i, k] = nn if nn @ fn[i] > .1 else fn[i]
    # neighbouring corners with nearly the same normal share one vertex
    _, inv = np.unique(np.c_[P[T].reshape(-1, 3).round(5), u.reshape(-1, 2).round(4)], axis=0, return_inverse=True); flat = out.reshape(-1, 3)
    for ids in np.split(np.argsort(inv.ravel(), kind='stable'), np.cumsum(np.bincount(inv.ravel()))[:-1]):
        while len(ids):
            near = flat[ids] @ flat[ids[0]] > .86; m = flat[ids[near]].sum(0); flat[ids[near]] = m / np.linalg.norm(m); ids = ids[~near]
    return dict(p=P[T].reshape(-1, 3), n=out.reshape(-1, 3), u=u.reshape(-1, 2), w=w[T].reshape(-1, w.shape[1]), m=np.full(len(T) * 3, mat))


def patch(tree, V, W, x, y, w, h, z):
    """Team patch: a small panel laid on the vest, 4 x 2 cells, front (z > 0) or back."""
    g = []; s = np.sign(z)
    for r in range(3):
        for c in range(5):
            o = Vector((x + (c / 4 - .5) * w * s, y + (r / 2 - .5) * h, z)); hit = tree.ray_cast(o, Vector((0, 0, -s)))
            g.append((o.x, o.y, hit[0].z))
    g = np.array(g); g[:, 2] = (np.sort(g[:, 2] * s)[-4:].mean() * .6 + g[:, 2] * s * .4) * s + .006 * s
    f = np.array([t for r in range(2) for c in range(4) for a in [r * 5 + c] for t in ((a, a + 1, a + 6), (a, a + 6, a + 5))]); near = [int(np.argmin(((V - p) ** 2).sum(1))) for p in g]
    return dict(p=g[f].reshape(-1, 3), n=np.tile((0, 0, s), (f.size, 1)).astype(float), u=np.zeros((f.size, 2)), w=W[near][f].reshape(-1, W.shape[1]), m=np.full(f.size, 2))


def write(path, parts, rig):
    j, acc, blob = load(rig); C = {k: np.concatenate([p[k] for p in parts]) for k in 'pnuwm'}; views, accs, data = [], [], bytearray()

    def put(a, kind, ct, target=None, bounds=False):
        while len(data) % 4: data.append(0)
        v = {'buffer': 0, 'byteOffset': len(data), 'byteLength': a.nbytes};
        if target: v['target'] = target
        views.append(v); data.extend(a.tobytes()); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': a.shape[0] if kind != 'SCALAR' else a.size, 'type': kind}
        if bounds: d |= {'min': a.min(0).reshape(-1).tolist(), 'max': a.max(0).reshape(-1).tolist()}
        accs.append(d); return len(accs) - 1
    prims = []; tris = 0
    for m in range(3):
        s = C['m'] == m; w = C['w'][s]; o = np.argsort(-w, axis=1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww[ww < .02] = 0; ww /= ww.sum(1, keepdims=True); o[ww == 0] = 0
        key = np.c_[C['p'][s].round(5), C['n'][s].round(2), C['u'][s].round(4)]; _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); tris += len(inv) // 3
        prims.append({'attributes': {'POSITION': put(C['p'][s][i].astype('<f4'), 'VEC3', 5126, 34962, True), 'NORMAL': put(C['n'][s][i].astype('<f4'), 'VEC3', 5126, 34962), 'TEXCOORD_0': put(C['u'][s][i].astype('<f4'), 'VEC2', 5126, 34962),
                      'JOINTS_0': put(o[i].astype('u1'), 'VEC4', 5121, 34962), 'WEIGHTS_0': put(ww[i].astype('<f4'), 'VEC4', 5126, 34962)}, 'indices': put(inv.astype('<u2'), 'SCALAR', 5123, 34963), 'material': m})
    ct = {5126: '<f4'}
    keep = {}
    def copy(i):
        if i not in keep: a = j['accessors'][i]; keep[i] = put(acc(i).astype('<f4'), a['type'], 5126, bounds='min' in a)
        return keep[i]
    j['skins'][0]['inverseBindMatrices'] = copy(j['skins'][0]['inverseBindMatrices'])
    for a in j['animations']:
        for s in a['samplers']: s['input'] = copy(s['input']); s['output'] = copy(s['output'])
    mat = lambda n, two: {'name': n, 'doubleSided': two, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}}
    j['materials'] = [mat('OP_Uniform', True), mat('OP_Kit', True), mat('operator_team_patch', False)]; j['meshes'] = [{'name': 'hof_operator', 'primitives': prims}]
    for n in j['nodes']:
        if 'mesh' in n: n['name'] = 'hof_operator'
    for k in ('images', 'textures', 'samplers'): j.pop(k, None)
    j['asset'] = {'version': '2.0', 'generator': 'tools/operator_v327/build.py', 'extras': CREDIT}; j['accessors'] = accs; j['bufferViews'] = views
    while len(data) % 4: data.append(0)
    j['buffers'] = [{'byteLength': len(data)}]; t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(t) + len(data), len(t), 0x4E4F534A) + t + struct.pack('<II', len(data), 0x004E4942) + data)
    print(os.path.basename(path), tris, 'tris', sum(accs[p['attributes']['POSITION']]['count'] for p in prims), 'vertices', os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); im = lambda k: np.asarray(Image.open(f'{tex}/s{k}.png').convert('RGB')); info = {}
    halves = {False: [], True: []}; Z = {}
    for part, ids in (('body', (0, 1, 2)), ('head', (3, 4, 6))):
        z = dict(np.load(f'{work}/{part}.npz')); Z[part] = z; maps = [im(i) for i in ids]; q, piece, kind = classify(part, z, maps[0]); info[part] = (piece, kind)
        print(part, {k: int((kind == k).sum()) for k in sorted(set(kind))})
        for low in (False, True): halves[low].append((*paint(kind, z, *maps, part, low), maps[2]))
    os.makedirs(f'{repo}/assets/operators/v327', exist_ok=True)
    for low, size, name in ((False, (2048, 1024), '2k'), (True, (1024, 512), '1k')):
        for k, i in (('albedo', 0), ('orm', 1), ('normal', 2)):
            if low and k == 'orm': continue
            a = np.concatenate([h[i] for h in halves[low]], 1); a = a.astype(float) / 255 if k == 'normal' else a
            if k == 'normal': a[..., 1] = 1 - a[..., 1]  # the game reads textures bottom up
            Image.fromarray((a * 255).round().astype('u1')).resize(size, Image.LANCZOS).save(f'{repo}/assets/operators/v327/{k}_{name}.webp', quality={'albedo': 90, 'orm': 84, 'normal': 88}[k], method=6)
            # phones in a match: the full (not the Low, shading painted in) albedo and the ORM at half size
            if not low and k != 'normal': Image.fromarray((a * 255).round().astype('u1')).resize((1024, 512), Image.LANCZOS).save(f"{repo}/assets/operators/v327/{k}_{'1kp' if k == 'albedo' else '1k'}.webp", quality=88, method=6)
    every = np.concatenate([Z['body']['V'], Z['head']['V']]); ef = np.concatenate([Z['body']['F'], Z['head']['F'] + len(Z['body']['V'])]); shell = BVHTree.FromPolygons(every.tolist(), ef.tolist())
    rng = np.random.default_rng(327); rays = rng.normal(size=(72, 3)); rays /= np.linalg.norm(rays, axis=1, keepdims=True); models = {0: [], 1: []}
    for pi, part in enumerate(('body', 'head')):
        z = Z[part]; piece, kind = info[part]; V, F = z['V'], z['F']; UV = np.clip(z['UV'], 0, 1); UV = np.c_[(UV[:, 0] + pi) / 2, 1 - UV[:, 1]]
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; c = V[F].mean(1); seen = np.ones(len(F), bool)
        for i in np.flatnonzero(np.isin(kind, ('gear', 'hood', 'lens', 'skin', 'vest'))):  # what no one can ever see goes
            seen[i] = any(shell.ray_cast(Vector(c[i] + (r if r @ n[i] > 0 else -r) * 1e-3), Vector(r if r @ n[i] > 0 else -r), 3)[0] is None for r in rays)
        print(part, 'hidden', int((~seen).sum())); F, kind, piece = F[seen], kind[seen], piece[seen]
        for k in sorted(set(kind)):
            f = F[kind == k]; pc = piece[kind == k]; tree = BVHTree.FromPolygons(V.tolist(), f.tolist()); src = (tree, z['N'], f, V); mat = 0 if k == 'cloth' else 1
            models[0].append(corners(*pieced(V, f, UV, z['W'], pc, KEEP[k][0], 10, .004), src, mat))
            if k in ('gear', 'lens'): continue
            models[1].append(corners(*pieced(V, f, UV, z['W'], pc, KEEP[k][1], 12, .05 if k == 'vest' else .01), src, mat))
    # head gear of the low model: the real helmet shell, everything around it as plain shapes
    piece, kind = info['head']; F = z['F']; c = V[F].mean(1); gear = kind == 'gear'; ids, cnt = np.unique(piece[gear], return_counts=True); ext = {i: np.ptp(V[F[piece == i]].reshape(-1, 3), axis=0) for i in ids}
    shell_id = max(ids, key=lambda i: ext[i].min()); f = F[piece == shell_id]; helmet = (BVHTree.FromPolygons(V.tolist(), f.tolist()), z['N'], f, V)
    models[1].append(corners(*simplify(V, f, UV, z['W'], 300), helmet, 1))
    dark = lambda k: UV[F[kind == k]].reshape(-1, 2)[0]; g = Image.open(f'{repo}/assets/operators/v327/albedo_1k.webp').convert('L'); a = np.asarray(g, float)
    uvs = UV[F[gear]].mean(1); tone = a[np.clip(((1 - uvs[:, 1]) * a.shape[0]).astype(int), 0, a.shape[0] - 1), np.clip((uvs[:, 0] * a.shape[1]).astype(int), 0, a.shape[1] - 1)]; plain = uvs[np.argmin(abs(tone - 40))]
    head_w = np.zeros(z['W'].shape[1]); head_w[list(z['joints']).index('mx_Head')] = 1; groups = []; taken = np.zeros(len(F), bool)
    front = [i for i in np.unique(piece[kind == 'lens']) if V[F[piece == i]][..., 2].mean() > .12 and (piece == i).sum() == 428]
    for i in front:  # one tube of the goggles around each front lens
        m = V[F[piece == i]].reshape(-1, 3).mean(0); near = gear & (abs(c[:, 0] - m[0]) < .021) & (abs(c[:, 1] - m[1]) < .024) & (c[:, 2] > m[2] - .035) & (c[:, 2] < m[2] + .03); taken |= near; groups.append((F[near], (plain, head_w)))
        t = V[F[near]].reshape(-1, 3); zf = t[:, 2].max() + .0006; a = np.arange(6) / 6 * 2 * np.pi; P = np.c_[m[0] + np.cos(a) * .0125, m[1] + np.sin(a) * .0125, np.full(6, zf)]; T = np.array([(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)])
        lens = UV[F[piece == i]][0].mean(0); models[1].append(dict(p=P[T].reshape(-1, 3), n=np.tile((0, 0, 1.), (12, 1)), u=np.tile(lens, (12, 1)), w=np.tile(head_w, (12, 1)), m=np.full(12, 1)))
    for i in ids:
        f = F[(piece == i) & ~taken]
        if i != shell_id and len(f) and np.linalg.norm(ext[i]) > .055 and not (ext[i][0] > .15 and ext[i][2] > .15): groups.append((f, (plain, head_w)))
    P, T, u, w = hulls(V, F, UV, z['W'], groups, 26); models[1].append(corners(P, T, u, w, (BVHTree.FromPolygons(P.tolist(), T.tolist()), np.zeros_like(P), T, P), 1))
    vest = Z['body']; tree = BVHTree.FromPolygons(vest['V'].tolist(), vest['F'].tolist())
    for lod in (0, 1):
        models[lod] += [patch(tree, vest['V'], vest['W'], 0, 1.33, .12, .045, .6), patch(tree, vest['V'], vest['W'], 0, 1.435, .15, .055, -.6)]
        write(f'{repo}/assets/models/operators/hof_operator{"_low" if lod else ""}_v327.glb', models[lod], rig)
