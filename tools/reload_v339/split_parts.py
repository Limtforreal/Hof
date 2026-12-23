"""Give the moving parts of each weapon (magazine, bolt, slide, pump, cylinder, barrels) their own node.

The new node shares the vertex buffers of the mesh it was cut from and only gets its own index list, so shape, UVs,
textures and size stay the same. Reads <id>_v4x0.glb (removed after the split; git show 885616c:assets/models/weapons/<file>)
and writes <id>_v430.glb:  python3 split_parts.py [id ...]
"""
import json, pathlib, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import Delaunay

ROOT = pathlib.Path(__file__).resolve().parents[2] / 'assets/models/weapons'
BIG = 9.
# role: loose pieces as primitive*100 + rank by triangle count, and/or a box [x0,x1,y0,y1,z0,z1] that must hold the whole
# piece. 'cut' takes single triangles inside the box from models made of one solid piece.
PARTS = {
    'ak47_v410': {'bolt': [11]},
    'mp5_v420': {'bolt': [21]},
    'uzi_v420': {'bolt': [4]},
    'scarl_v420': {'bolt': [18]},
    'aug_v420': {'bolt': [16]},
    'honey_badger_v420': {'bolt': [1]},
    'a5_carbine_v420': {'bolt': [10]},
    'm16gl_v420': {'bolt': [13]},
    'm16_v420': {'bolt': [206]},
    'vector_v420': {'bolt': [7]},
    'stg44_v420': {'bolt': [17]},
    'deagle_v420': {'slide': [0, 1, 2, 3, 4, 5]},
    'm9_v420': {'slide': [100, 102, 104, 105, 106, 107, 109]},
    'usp_v420': {'slide': [1, 6, 10]},
    'python_v420': {'cylinder': [0, 4, 5, 7]},
    'awp_v420': {'feed': [[-.02, .02, -.11, -.04, -.22, -.12]], 'bolt': [6, 7]},
    'm24_v420': {'bolt': [201, 204, 206]},
    'm870_v420': {'pump': [2, 11, 12, 15]},
    'spas12_v420': {'pump': [101]},
    'm1014_v420': {'bolt': [17]},
    'p90_v420': {'feed': [2, 4, 9, 14]},
    'm249_v420': {'feed': [[-.06, .06, -.18, -.085, -.30, -.215]], 'cover': [[-.04, .04, -.018, .06, -.33, .006]], 'bolt': [10]},
    'minigun_v420': {'barrels': [[-.055, .055, -.12, -.005, -.80, -.215]]},
    'double_barrel_v420': {'barrels': [0]},
    'over_under_v420': {'barrels': [{'cut': [-1, 1, -1, 1, -BIG, -.28399]}]},
    'stg44_godzilla': {'magazine': [{'cut': [-.03, .03, -.30, -.045, -.215, -.07]}]},
}
SAWN = {'over_under_v420': (-.284, (.0211, .0455), .0092)}
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5120: np.int8, 5122: np.int16, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; s = np.dtype(t).itemsize
    r = np.ndarray((a['count'], c), t, b, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or s * c, s))
    return r / {np.int8: 127, np.uint8: 255, np.int16: 32767, np.uint16: 65535}[t] if a.get('normalized') else r


def worlds(j):
    W = {}
    def go(i, P):
        n = j['nodes'][i]; M = np.eye(4)
        if 'matrix' in n: M = np.array(n['matrix'], float).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', [0, 0, 0, 1])
            M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
        W[i] = P @ M
        for c in n.get('children', []): go(c, W[i])
    for r in j['scenes'][j.get('scene', 0)]['nodes']: go(r, np.eye(4))
    return W


def pieces(P, I, tol=2e-4):
    w = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); T = w[I]; n = w.max() + 1; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False)[1][T[:, 0]]; ids, count = np.unique(c, return_counts=True); rank = np.empty(len(ids), int); rank[np.argsort(-count)] = np.arange(len(ids)); return rank[np.searchsorted(ids, c)]


def saw(j, b, z, bores, radius):
    """Saw a one-primitive model through at z: triangles on the plane are clipped and both cut faces are closed.

    The front half keeps the open bores, the rear half gets a solid breech face."""
    pr = j['meshes'][0]['primitives'][0]; P, N, U = (read(j, bytes(b), pr['attributes'][k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = read(j, bytes(b), pr['indices']).reshape(-1, 3).astype(int)
    V = np.concatenate([P, N, U], 1); front = P[:, 2] < z; mixed = front[I].any(1) & ~front[I].all(1); T = [*I[~mixed]]; new = []; seg = []; add = lambda v: (new.append(v), len(V) + len(new) - 1)[1]
    for t in I[mixed]:
        k = next(k for k in range(3) if front[t[k]] != front[t[k - 1]] and front[t[k]] != front[t[k - 2]]); a, c, d = t[k], t[k - 2], t[k - 1]; m = [V[a] + (V[x] - V[a]) * (z - P[a, 2]) / (P[x, 2] - P[a, 2]) for x in (c, d)]
        i, l = add(m[0]), add(m[1]); o, q = add(m[0]), add(m[1]); T += [[a, i, l], [o, c, d], [o, d, q]]; seg.append((m[0][:2], m[1][:2]) if front[a] else (m[1][:2], m[0][:2]))
    A = np.array(seg); ends = np.unique(A.reshape(-1, 2).round(5), axis=0); turn = np.linspace(0, 2 * np.pi, 24, False); ring = np.array([[radius * np.cos(t), y + radius * np.sin(t)] for y in bores for t in turn]); far = np.min([np.hypot(ends[:, 0], ends[:, 1] - y) for y in bores], 0) > radius * 1.04; Q = np.concatenate([ends[far], ring, [[0, y] for y in bores]]); D = Delaunay(Q).simplices; mid = Q[D].mean(1)
    x, y = (A[:, None, 0] - mid).transpose(2, 0, 1), (A[:, None, 1] - mid).transpose(2, 0, 1); wind = np.arctan2(x[0] * y[1] - x[1] * y[0], (x * y).sum(0)).sum(0) / (2 * np.pi); solid = abs(wind) > .5; hole = np.min([np.hypot(mid[:, 0], mid[:, 1] - y) for y in bores], 0) < radius; metal = V[np.argmin(np.abs(P - np.array([.009, bores[1], z])).sum(1)), 6:]
    for keep, side in ((solid & ~hole, 1), (solid | hole, -1)):
        at = [add(np.array([*q, z, 0, 0, side, *metal])) for q in Q]
        for t in D[keep]: a, c, d = Q[t]; ccw = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]) > 0; T.append([at[t[0]], *((at[t[1]], at[t[2]]) if ccw == (side > 0) else (at[t[2]], at[t[1]]))])
    V = np.concatenate([V, new]).astype('<f4'); T = np.array(T, '<u2'); assert len(V) < 65536
    for k, data, target in ((0, T.tobytes(), 34963), (1, V.tobytes(), 34962)): b += b'\0' * (-len(b) % 4); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(data), 'target': target, **({'byteStride': 32} if k else {})}); b += data
    n = len(j['bufferViews']); at = len(j['accessors']); j['accessors'] += [{'type': 'SCALAR', 'componentType': 5123, 'count': T.size, 'bufferView': n - 2}, {'type': 'VEC3', 'componentType': 5126, 'count': len(V), 'bufferView': n - 1, 'byteOffset': 0, 'min': V[:, :3].min(0).tolist(), 'max': V[:, :3].max(0).tolist()}, {'type': 'VEC3', 'componentType': 5126, 'count': len(V), 'bufferView': n - 1, 'byteOffset': 12}, {'type': 'VEC2', 'componentType': 5126, 'count': len(V), 'bufferView': n - 1, 'byteOffset': 24}]
    pr['indices'] = at; pr['attributes'] = {'POSITION': at + 1, 'NORMAL': at + 2, 'TEXCOORD_0': at + 3}; print('sawn', mixed.sum(), 'caps', solid.sum())


def prune(j, b):
    """Drop the buffers the uncut model used."""
    A = sorted({i for m in j['meshes'] for p in m['primitives'] for i in (p['indices'], *p['attributes'].values())}); acc = [j['accessors'][i] for i in A]; V = sorted({a['bufferView'] for a in acc} | {i['bufferView'] for i in j['images']}); out = bytearray(); views = []
    for i in V: v = j['bufferViews'][i]; o = v.get('byteOffset', 0); out += b'\0' * (-len(out) % 4); views.append({**v, 'byteOffset': len(out)}); out += b[o:o + v['byteLength']]
    for x in (*acc, *j['images']): x['bufferView'] = V.index(x['bufferView'])
    for m in j['meshes']:
        for p in m['primitives']: p['indices'] = A.index(p['indices']); p['attributes'] = {k: A.index(i) for k, i in p['attributes'].items()}
    j['accessors'] = acc; j['bufferViews'] = views; out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); return out


def split(name):
    raw = (ROOT / f'{name}.glb').read_bytes(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); b = bytearray(raw[28 + n:]); W = worlds(j); base = 0; report = []; made = name.split('_v4')[0]
    if name in SAWN: saw(j, b, *SAWN[name])
    j['buffers'][0]['byteLength'] = len(b)
    for i, node in list(enumerate(j['nodes'])):
        if 'mesh' not in node: continue
        keep = []
        for pr in j['meshes'][node['mesh']]['primitives']:
            P = read(j, bytes(b), pr['attributes']['POSITION']).astype(float); P = P @ W[i][:3, :3].T + W[i][:3, 3]; raw_index = read(j, bytes(b), pr['indices']); I = raw_index.reshape(-1, 3).astype(np.int64); rank = pieces(P, I); lo = P[I].min(1); hi = P[I].max(1); left = np.ones(len(I), bool); groups = []
            inside = lambda x: (lo >= np.array(x[::2])).all(1) & (hi <= np.array(x[1::2])).all(1)
            for role, want in PARTS[name].items():
                m = np.zeros(len(I), bool)
                for x in want: m |= rank == x - base if isinstance(x, int) else inside(x['cut']) if isinstance(x, dict) else ~np.isin(rank, np.unique(rank[~inside(x)]))
                m &= left
                if m.any(): left &= ~m; groups.append((role, m)); report.append(f"{role}:{m.sum()} {np.round(lo[m].min(0), 3).tolist()}..{np.round(hi[m].max(0), 3).tolist()}")
            base += 100
            if not groups: keep.append(pr); continue
            # The same triangles in a new order: the index buffer keeps its size, each node reads its own run of it.
            a = j['accessors'][pr['indices']]; v = j['bufferViews'][a['bufferView']]; start = a.get('byteOffset', 0); at = v.get('byteOffset', 0) + start; size = raw_index.itemsize; run = 0
            for role, m in [(None, left), *groups]:
                if not m.any(): continue
                data = I[m].astype(raw_index.dtype).tobytes(); b[at + run:at + run + len(data)] = data
                j['accessors'].append({'bufferView': a['bufferView'], 'byteOffset': start + run, 'componentType': a['componentType'], 'count': len(data) // size, 'type': 'SCALAR'}); run += len(data); part = {**pr, 'indices': len(j['accessors']) - 1}
                if role is None: keep.append(part); continue
                j['meshes'].append({'name': role, 'primitives': [part]}); j['nodes'].append({'name': made + '_' + role, 'mesh': len(j['meshes']) - 1, **{q: node[q] for q in ('translation', 'rotation', 'scale', 'matrix') if q in node}})
                parent = next((q for q in j['nodes'] if i in q.get('children', [])), None); (parent['children'] if parent else j['scenes'][j.get('scene', 0)]['nodes']).append(len(j['nodes']) - 1)
        j['meshes'][node['mesh']]['primitives'] = keep
        if not keep: del node['mesh']
    used = sorted({q['mesh'] for q in j['nodes'] if 'mesh' in q}); j['meshes'] = [j['meshes'][k] for k in used]
    for q in j['nodes']:
        if 'mesh' in q: q['mesh'] = used.index(q['mesh'])
    if name in SAWN: b = prune(j, b)
    s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); out = ROOT / (made + '_v430.glb')
    out.write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(s) + len(b)) + struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(b), 0x004E4942) + bytes(b)); print(name, len(raw), '->', out.stat().st_size, *report)


if __name__ == '__main__':
    for x in sys.argv[1:] or PARTS: split(x)
