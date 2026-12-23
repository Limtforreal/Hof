"""Hands, magazine and bolt of a first-person clip, read from its glTF and put on the HOF hand.

Every source rig is reduced to landmarks (wrist, three joints a finger, fingertips), so no bone names or axes leak out:
the result is camera space with the gun's own axes (right +X, up +Y, muzzle -Z), metres of the HOF hand.
"""
import base64, json, math, os
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')
FLIP = np.diag([-1., 1., -1.])  # the packs look along +Z


def qmat(q):
    x, y, z, w = np.asarray(q, float) / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def matq(m):
    t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0, 0, 0, 0]
        q[i] = s / 4; q[3] = (m[k, j] - m[j, k]) / s; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s
    q = np.array(q); return q / np.linalg.norm(q)


def unit(v): return v / (np.linalg.norm(v) + 1e-12)


def between(a, b):
    """Smallest rotation from direction a to direction b."""
    a, b = unit(a), unit(b); v = np.cross(a, b); c = a @ b
    if c < -.99999: return -np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


class Gltf:
    def __init__(self, path):
        raw = open(path, 'rb').read(); self.dir = os.path.dirname(path)
        if raw[:4] == b'glTF':
            n = int.from_bytes(raw[12:16], 'little'); self.j = json.loads(raw[20:20 + n]); self.bin = [raw[28 + n:]]
        else:
            self.j = json.loads(raw); self.bin = [open(os.path.join(self.dir, os.path.basename(b['uri'])), 'rb').read() for b in self.j['buffers']]
        self.nodes = self.j['nodes']; self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}; self.cache = {}

    def acc(self, i):
        if i in self.cache: return self.cache[i]
        a = self.j['accessors'][i]; v = self.j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or np.dtype(t).itemsize * c
        b = self.bin[v['buffer']]; r = np.ndarray((a['count'], c), t, b, o, (st, np.dtype(t).itemsize)).astype(float); self.cache[i] = r; return r

    def find(self, name, nth=0):
        hit = [i for i, n in enumerate(self.nodes) if n.get('name', '') == name] or [i for i, n in enumerate(self.nodes) if n.get('name', '').startswith(name)]
        if not hit: raise KeyError(name)
        return hit[nth]

    def clip(self, name):
        a = next(a for a in self.j['animations'] if a['name'] == name); self.tr = {}
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; k = self.acc(s['input'])[:, 0]; v = self.acc(s['output'])
            if s.get('interpolation') == 'CUBICSPLINE': v = v[1::3]
            self.tr.setdefault(c['target'].get('node'), {})[c['target']['path']] = (k, v)
        return self

    def value(self, i, path, t):
        n = self.nodes[i]; tr = self.tr.get(i, {}).get(path)
        if tr is None: return np.array(n.get(path, [0, 0, 0, 1] if path == 'rotation' else [1, 1, 1] if path == 'scale' else [0, 0, 0]), float)
        k, v = tr; j = int(np.clip(np.searchsorted(k, t) - 1, 0, max(0, len(k) - 2)))
        if len(k) == 1: return v[0]
        u = float(np.clip((t - k[j]) / (k[j + 1] - k[j] + 1e-9), 0, 1)); a, b = v[j], v[j + 1]
        if path == 'rotation' and a @ b < 0: b = -b
        r = a + (b - a) * u; return r / np.linalg.norm(r) if path == 'rotation' else r

    def world(self, i, t, memo):
        if i in memo: return memo[i]
        n = self.nodes[i]; M = np.eye(4)
        if 'matrix' in n and i not in self.tr: M = np.array(n['matrix'], float).reshape(4, 4).T
        else: M[:3, :3] = qmat(self.value(i, 'rotation', t)) * self.value(i, 'scale', t); M[:3, 3] = self.value(i, 'translation', t)
        p = self.parent.get(i); memo[i] = M if p is None else self.world(p, t, memo) @ M; return memo[i]

    def cloud(self, joint, t, memo):
        """World points of the mesh that rides on a node: skinned to it or hanging below it."""
        out = []; under = {joint}
        for i in range(len(self.nodes)):
            p = i
            while p is not None and p not in under: p = self.parent.get(p)
            if p is not None: under.add(i)
        for i, n in enumerate(self.nodes):
            if 'mesh' not in n: continue
            for pr in self.j['meshes'][n['mesh']]['primitives']:
                P = self.acc(pr['attributes']['POSITION'])
                if 'skin' in n and 'JOINTS_0' in pr['attributes']:
                    sk = self.j['skins'][n['skin']]; J = self.acc(pr['attributes']['JOINTS_0']).astype(int); w = self.acc(pr['attributes']['WEIGHTS_0']); top = J[np.arange(len(J)), w.argmax(1)]
                    ib = self.acc(sk['inverseBindMatrices']) if 'inverseBindMatrices' in sk else None
                    for s, node in enumerate(sk['joints']):
                        if node not in under: continue
                        m = top == s
                        if m.any(): M = self.world(node, t, memo) @ ib[s].reshape(4, 4).T; out.append(P[m] @ M[:3, :3].T + M[:3, 3])
                elif 'skin' not in n and i in under: M = self.world(i, t, memo); out.append(P @ M[:3, :3].T + M[:3, 3])
        return np.concatenate(out) if out else np.zeros((0, 3))


def hand_basis(w, f):
    """Same landmarks on every hand: knuckles forward -Z, back of the hand +Y."""
    z = -unit((f['index'][0] + f['middle'][0] + f['ring'][0] + f['pinky'][0]) / 4 - w); x = f['pinky'][0] - f['index'][0]; return z, x


def basis(w, f, side):
    z, x = hand_basis(w, f); x = x if side == 'right' else -x; x = unit(x - z * (x @ z)); return np.stack([x, np.cross(z, x), z], 1)


class Hand:
    """The HOF hand at rest: joint offsets and rotations of assets/models/hands/fps_arm_*_v323.glb, in wrist space."""
    def __init__(self, repo, side):
        g = Gltf(f'{repo}/assets/models/hands/fps_arm_{side}_v323.glb'); g.tr = {}; self.side = side; self.t = {}; self.q = {}
        for f in FINGERS:
            for k in (1, 2, 3): n = g.nodes[g.find(f'{f}{k}')]; self.t[f, k] = np.array(n['translation'], float); self.q[f, k] = qmat(n['rotation'])
        f, _ = self.points(self.q); self.B = basis(np.zeros(3), f, side); self.size = np.linalg.norm(f['middle'][0])

    def points(self, q, scale=1):
        out = {}; rot = {}
        for f in FINGERS:
            p = np.zeros(3); R = np.eye(3); L = []
            for k in (1, 2, 3): p = p + R @ self.t[f, k] * scale; R = R @ q[f, k]; L.append(p); rot[f, k] = R
            L.append(p + R @ np.array([0, 0, -.024 * scale])); out[f] = L
        return out, rot

    def fit(self, w, f):
        """Wrist rotation and local finger rotations that put this hand on the landmarks."""
        R = basis(w, f, self.side) @ self.B.T; q = {}
        for n in FINGERS:
            P = np.eye(3)
            for k in (1, 2, 3):
                rest = P @ self.q[n, k]; d = R.T @ (f[n][k] - f[n][k - 1]); Q = between(rest @ np.array([0, 0, -1.]), d) @ rest; q[n, k] = P.T @ Q; P = Q
        return R, q


def landmarks(g, src, side, t, memo):
    n = src['names'](side); w = g.world(g.find(n['wrist']), t, memo)[:3, 3]; out = {}
    for f in FINGERS:
        ids = [g.find(x) for x in n[f][:3]]; M = [g.world(i, t, memo) for i in ids]; p = [m[:3, 3] for m in M]
        if len(n[f]) > 3: p.append(g.world(g.find(n[f][3]), t, memo)[:3, 3])
        else:
            a = unit(np.linalg.inv(M[1][:3, :3]) @ (p[2] - p[1])); a = unit(M[2][:3, :3] @ a); p.append(p[2] + a * np.linalg.norm(p[2] - p[1]) * .85)
        out[f] = p
    return w, out


def gun_axes(g, src, t, memo):
    """Muzzle, up and right of the gun from its own shape: long axis, thin axis, and the side the magazine hangs on."""
    P = g.cloud(g.find(src['gun']), t, memo); P = P[np.random.default_rng(1).permutation(len(P))[:20000]]; c = P.mean(0); w, V = np.linalg.eigh(np.cov((P - c).T))
    f = V[:, 2] * np.sign(V[2, 2] or 1); r = V[:, 0]
    if 'forward' in src: f = unit(np.array(src['forward'], float))
    r = unit(r - f * (r @ f)); u = np.cross(f, r) * -1  # camera looks along +Z, so right is -X
    if u[1] < 0: u = -u
    r = np.cross(f, u); return np.stack([r, u, -f], 1)


def extract(repo, root, src, clip, t0=None, t1=None, fps=30):
    g = Gltf(os.path.join(root, src['dir'], 'scene.gltf')).clip(clip); H = {s: Hand(repo, s) for s in ('left', 'right')}
    end = max(k[-1] for tr in g.tr.values() for k, _ in tr.values()); beg = min(k[0] for tr in g.tr.values() for k, _ in tr.values()); t0 = beg if t0 is None else t0; t1 = end if t1 is None else t1
    n = int(round((t1 - t0) * fps)) + 1; T = np.linspace(t0, t1, n); rest = src.get('rest', t0); m0 = {}
    w, f = landmarks(g, src, 'left', rest, m0); size = np.linalg.norm(f['middle'][0] - w); s = H['left'].size * .93 / size
    G0 = gun_axes(g, src, rest, m0); gun0 = g.world(g.find(src['gun']), rest, m0); cam = src.get('cam'); C0 = g.world(g.find(cam), rest, m0) if cam else np.eye(4)
    rw = landmarks(g, src, 'right', rest, m0)[0]; mags = [m for m in src.get('mags', [])]; seat = {}
    for m in mags:
        P = g.cloud(g.find(m), rest, m0)
        if len(P): Q = (P - rw) @ G0; top = Q[:, 1].max(); q = Q[Q[:, 1] > top - .02 / s]; seat[m] = [[*(Q.min(0) * s)], [*(Q.max(0) * s)], [*(q.mean(0) * s)]]
    out = dict(clip=clip, dir=src['dir'], fps=fps, dur=t1 - t0, scale=s, seat=seat, frames=[]); inv = np.linalg.inv
    for t in T:
        memo = {}; C = g.world(g.find(cam), t, memo) @ inv(C0) if cam else np.eye(4); Ci = inv(C)
        def cp(p): return (Ci[:3, :3] @ p + Ci[:3, 3])
        e = C0[:3, 3]; gw = Ci @ g.world(g.find(src['gun']), t, memo); D = gw @ inv(gun0); DR = np.stack([unit(D[:3, k]) for k in range(3)], 1); G = DR @ G0; o = D[:3, :3] @ rw + D[:3, 3]  # gun axes and the grip point riding on the gun
        fr = dict(t=round(t - t0, 4), gun=[*((FLIP @ (o - e)) * s), *matq(FLIP @ G)])
        for side in ('left', 'right'):
            w, f = landmarks(g, src, side, t, memo); R, q = H[side].fit(cp(w), {k: [cp(p) for p in v] for k, v in f.items()})
            fr[side] = [*(G.T @ (cp(w) - o) * s), *matq(G.T @ R)]; fr[side + 'F'] = [x for f in FINGERS for k in (1, 2, 3) for x in matq(q[f, k])]
        for i, m in enumerate(mags + src.get('parts', [])):
            M = Ci @ g.world(g.find(m), t, memo); M0 = g.world(g.find(m), rest, m0); d = M @ inv(M0); R = np.stack([unit(d[:3, k]) for k in range(3)], 1); R = G.T @ R @ G0
            p0 = np.array(seat[m][2]) if m in seat else (M0[:3, 3] - rw) @ G0 * s; c = rw + G0 @ (p0 / s); p = G.T @ (d[:3, :3] @ c + d[:3, 3] - o) * s; fr[m] = [*(p - p0), *matq(R), float(np.linalg.norm(M[:3, 0]) / np.linalg.norm(M0[:3, 0]))]
        out['frames'].append(fr)
    return out


def names(wrist, finger, tips=False):
    def f(side):
        S, s = side.capitalize(), side[0]; return {'wrist': wrist.format(S=S, s=s, U=s.upper()), **{k: [finger(S, s, k, i) for i in range(1, 5 if tips else 4)] for k in FINGERS}}
    return f


mixamo = lambda pre: names(pre + '{S}Hand_', lambda S, s, f, k: f'{pre}{S}Hand{f.capitalize()}{k}_')
rigify = names('DEF-hand.{U}', lambda S, s, f, k: ('DEF-thumb.0%d.%s' if f == 'thumb' else 'DEF-f_' + f + '.0%d.%s') % (k, s.upper()))
lowmid = names('{s}_wrist', lambda S, s, f, k: f'{s}_{f}_' + ('low', 'mid', 'tip')[k - 1])
SOURCES = {
    'm4': dict(dir='m4', names=names('{S}Hand_', lambda S, s, f, k: f'{S}Hand{f.capitalize()}{k}_', True), gun='Main_j', cam='FPS_Camera_j', mags=['Mag1_j', 'Mag2_j'], parts=['Bolt_j', 'BoltCatch_j']),
    'ak74m': dict(dir='ak74m', names=lowmid, gun='Gun_', cam='Camera_49', mags=['Magazine_51'], parts=['Slide_53']),
    'scorpion': dict(dir='scorpion', names=rigify, gun='Weapon_0725', cam='Camera_0733', mags=['Magazine_0730', 'Magazine_2_0732']),
    'uzi': dict(dir='uzi', names=rigify, gun='Weapon', mags=['Magazine']),
    'deagle': dict(dir='deagle', names=rigify, gun='Weapon_0726', mags=['Magazine_0732', 'Magazine_2_0713']),
    'p9mm': dict(dir='p9mm', names=rigify, gun='Weapon_922', mags=['Magazine_924', 'Magazine_2_926']),
    'hk416': dict(dir='hk416', names=mixamo('mixamorig2:'), gun='ARMA_043', mags=['CARGADOR_051'], parts=['PALANCAARGA_045']),
    'sniper': dict(dir='sniper', names=mixamo('mixamorig2:'), gun='BODY_043', mags=['MAG_044'], parts=['CHAMBER_047']),
    'shotgun': dict(dir='shotgun', names=lowmid, gun='root_046'),
}
