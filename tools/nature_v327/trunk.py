"""Reduce the scanned trunk and boughs of the courtyard tree (bpy): python trunk.py <work dir> <textures dir>
Both bark textures go side by side into one map: trunk on the left half, boughs on the right."""
import sys
import bpy, numpy as np
work, texdir = sys.argv[-2:]


def weld(P, U):
    key = np.round(np.concatenate([P.reshape(-1, 3) * 1e4, U.reshape(-1, 2) * 4096], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return P.reshape(-1, 3)[first], U.reshape(-1, 2)[first], inv.reshape(-1, 3)


def islands(P, T):
    """Connected piece of every triangle, by passing the smallest corner label around until it settles."""
    _, inv = np.unique(np.round(P * 1e4).astype(np.int64), axis=0, return_inverse=True); F = inv.ravel()[T]; L = np.arange(F.max() + 1)
    while True:
        m = L[F].min(1); N = L.copy()
        for k in range(3): np.minimum.at(N, F[:, k], m)
        N = N[N]
        if (N == L).all(): return np.unique(L[F[:, 0]], return_inverse=True)[1]
        L = N


for lod, budget in (('hi', (2600, 2200)), ('lo', (520, 360))):
    out = []
    for k, part in enumerate(('trunk', 'branches')):
        d = np.load(f'{work}/tree_{part}.npz'); P, U, T = weld(d['P'], d['U'])
        if part == 'branches':
            # Twigs live in the leaf cards; keep only boughs long enough to be seen between them.
            lab = islands(P, T); C = P[T].mean(1); size = np.array([np.ptp(C[lab == i], 0).max() if (lab == i).sum() > 60 else 0 for i in range(lab.max() + 1)]); keep = np.argsort(-size)[:46 if lod == 'hi' else 14]; T = T[np.isin(lab, keep[size[keep] > .3])]
        bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new(part); me.from_pydata(P.tolist(), [], T.tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', U[T].astype(np.float32).ravel()); me.update(); me.validate()
        o = bpy.data.objects.new(part, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0002; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, budget[k] / len(T))
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
        for p in e.polygons: p.use_smooth = True
        li = np.array([t.loops[:] for t in e.loop_triangles]); vi = np.array([t.vertices[:] for t in e.loop_triangles]); V = np.array([v.co[:] for v in e.vertices]); VN = np.array([v.normal[:] for v in e.vertices]); UV = np.array([x.uv[:] for x in e.uv_layers[0].data])
        out.append((V[vi].reshape(-1, 3), VN[vi].reshape(-1, 3), UV[li].reshape(-1, 2) * (.5, 1) + (.5 * k, 0))); print('##', lod, part, len(T), '->', len(vi))
    P, N, U = (np.concatenate(x) for x in zip(*out)); key = np.round(np.concatenate([P * 1e4, U * 8192, N * 50], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    yup = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32); np.savez(f'{work}/trunk_{lod}.npz', P=yup(P[first]), N=yup(N[first]), U=U[first].astype(np.float32), I=inv.astype(np.uint32).ravel())
