"""Fits the CC BY operator by Mateusz Wolinski to the skeleton of the HOF operator, so every clip, socket and hand
solver of the game keeps working. Writes one .npz per part (body, head) in the rest pose of that skeleton.

  python3 -I tools/operator_v327/fit.py <source m.glb> <any HOF operator glb> <work dir>
"""
import json, struct, sys
import numpy as np


def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); blob = b[28 + n:]

    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        t = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}[a['componentType']]
        c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0); step = v.get('byteStride') or np.dtype(t).itemsize * c
        raw = np.frombuffer(blob, 'u1', (a['count'] - 1) * step + np.dtype(t).itemsize * c, off)
        out = np.lib.stride_tricks.as_strided(raw, (a['count'], np.dtype(t).itemsize * c), (step, 1)).copy().view(t).reshape(-1, c)
        return out / np.iinfo(t).max if a.get('normalized') else out
    return j, acc, blob


def joints(j, acc):
    s = j['skins'][0]; ib = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    return [j['nodes'][i]['name'] for i in s['joints']], np.linalg.inv(ib)[:, :3, 3]


unit = lambda v: v / np.linalg.norm(v)


def between(a, b):
    """Smallest rotation from direction a to direction b."""
    v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


if __name__ == '__main__':
    src, dst, work = sys.argv[1:4]
    sj, sa, _ = load(src); dj, da, _ = load(dst)
    names, sp = joints(sj, sa); names = [n.split(':')[-1].rsplit('_', 1)[0] for n in names]; dn, dp = joints(dj, da)
    S = dict(zip(names, sp)); D = dict(zip(dn, dp))
    # bone -> (joint of the game, bone that ends the segment, joint that ends it, width scale)
    bone = {'Hips': ('mx_Hips', 'Spine', 'mx_Spine', 1.04), 'Spine': ('mx_Spine', 'Spine1', 'mx_Spine1', 1.04), 'Spine1': ('mx_Spine1', 'Neck', 'mx_Neck', 1.04),
            'Neck': ('mx_Neck', 'Head', 'mx_Head', 1.02), 'Head': ('mx_Head', None, None, 1.0), 'HeadTop_End': ('mx_Head', None, None, 1.0)}
    for side, l in (('Left', 'L'), ('Right', 'R')):
        m = f'mx_{side}'
        bone |= {f'{side}Shoulder': (m + 'Shoulder', f'{side}Arm', 'UpperArm' + l, 1.04), f'{side}Arm': ('UpperArm' + l, f'{side}ForeArm', 'LowerArm' + l, 1.04),
                 f'{side}ForeArm': ('LowerArm' + l, f'{side}Hand', 'Wrist' + l, 1.04), f'{side}Hand': ('Wrist' + l, f'{side}HandMiddle1', 'Middle1' + l, 1.06),
                 f'{side}UpLeg': (m + 'UpLeg', f'{side}Leg', m + 'Leg', 1.04), f'{side}Leg': (m + 'Leg', f'{side}Foot', m + 'Foot', 1.06),
                 f'{side}Foot': (m + 'Foot', f'{side}ToeBase', m + 'ToeBase', 1.0), f'{side}ToeBase': (m + 'ToeBase', None, None, 1.0), f'{side}Toe_End': (m + 'ToeBase', None, None, 1.0)}
        for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for k in range(1, 5):
                joint = lambda q: 'Middle1' + l if f == 'Middle' and q == 1 else f'{m}Hand{f}{q}'
                q = k
                while joint(q) not in D: q -= 1
                nxt = joint(k + 1) if joint(k + 1) in D else None
                bone[f'{side}Hand{f}{k}'] = (joint(q), f'{side}Hand{f}{k + 1}' if nxt else None, nxt, 1.06)
    T = {}

    def place(n):
        """Affine map of one bone: its segment lands on the segment of the game's skeleton."""
        if n in T: return T[n]
        to, end, dend, wide = bone[n]
        if end:
            a = S[end] - S[n]; b = D[dend] - D[to]; ua, ub = unit(a), unit(b)
            if n in ('Hips', 'Spine', 'Spine1', 'Neck'): R = np.eye(3)
            else: R = between(ua, ub)
            if n.endswith('Hand'):  # palms keep facing down: turn about the finger axis until the knuckle row matches
                side = n[:-4]; row = lambda P, i, p: unit((v := P[i] - P[p]) - ub * (v @ ub))
                x = R @ (S[side + 'HandIndex1'] - S[side + 'HandPinky1']); x = unit(x - ub * (x @ ub)); R = between(x, row(D, f'mx_{side}HandIndex1', f'mx_{side}HandPinky1')) @ R
            stretch = np.linalg.norm(b) / np.linalg.norm(a)
            M = R @ (np.eye(3) * wide + np.outer(ua, ua) * (stretch - wide))
            if n in ('Hips', 'Spine', 'Spine1', 'Neck'): M = np.diag([wide, b[1] / a[1], wide]); M[0, 1] = (b[0] - a[0] * wide) / a[1]; M[2, 1] = (b[2] - a[2] * wide) / a[1]
            T[n] = (M, D[to] - M @ S[n]); return T[n]
        up = {'Head': 'Neck', 'HeadTop_End': 'Head'}.get(n) or (n.replace('Toe_End', 'ToeBase') if 'Toe_End' in n else n.replace('ToeBase', 'Foot') if 'ToeBase' in n else n[:-1] + str(int(n[-1]) - 1))
        M, t = place(up)
        if n == 'Head': M = np.eye(3); return T.setdefault(n, (M, D['mx_Head'] - M @ S[n]))
        if 'ToeBase' in n: q, _ = np.linalg.qr(M); M = q * np.sign(np.diag(q)) if np.linalg.det(q) > 0 else M
        same = bone[up][0] == to
        T[n] = (M, M @ S[n] + t - M @ S[n]) if same or not end and 'Hand' in n and D.get(to) is None else (M, D[to] - M @ S[n])
        return T[n]
    A = np.stack([np.c_[place(n)[0], place(n)[1]] if n in bone else np.c_[np.eye(3), np.zeros(3)] for n in names])
    to = np.array([dn.index(bone[n][0]) if n in bone else 0 for n in names])
    ids = [i for i, m in enumerate(sj['meshes']) if sj['materials'][m['primitives'][0]['material']]['name'] in ('Body.001', 'HeadGear.001')]
    for i, part in zip(ids, ('body', 'head')):
        p = sj['meshes'][i]['primitives'][0]; a = {k: sa(v) for k, v in p['attributes'].items()}; f = sa(p['indices']).reshape(-1, 3).astype(int)
        P = a['POSITION'].astype(float); J = a['JOINTS_0'].astype(int); W = a['WEIGHTS_0'].astype(float); W /= W.sum(1, keepdims=True)
        M = np.einsum('vk,vkij->vij', W, A[J]); V = np.einsum('vij,vj->vi', M[:, :, :3], P) + M[:, :, 3]
        N = np.einsum('vij,vj->vi', np.linalg.inv(M[:, :, :3]).transpose(0, 2, 1), a['NORMAL']); N /= np.linalg.norm(N, axis=1, keepdims=True)
        full = np.zeros((len(P), len(dn))); np.add.at(full, (np.arange(len(P))[:, None], to[J]), W)
        # the scan has one chest bone, the game two: share it by height
        a1, a2 = dn.index('mx_Spine1'), dn.index('mx_Spine2'); y1, y2 = D['mx_Spine1'][1], D['mx_Spine2'][1]
        k = np.clip((V[:, 1] - y1) / (y2 - y1), 0, 1); k = k * k * (3 - 2 * k); c = full[:, a1].copy(); full[:, a2] = c * k; full[:, a1] = c * (1 - k)
        np.savez(f'{work}/{part}.npz', V=V, N=N, UV=a['TEXCOORD_0'], F=f, W=full, joints=dn, src=P)
        print(part, len(f), 'tris', V.min(0).round(3), V.max(0).round(3), 'source', P.min(0).round(3), P.max(0).round(3))
