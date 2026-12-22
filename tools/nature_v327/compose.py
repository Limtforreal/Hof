"""Pack the photographed cards and blades into the game's files (v327): python3 compose.py <work dir> <repo> <textures dir>

Textures (assets/textures/endgame): <name>_v327_<size>.webp colour with alpha and <name>_n_v327_<size>.webp normals.
Model: assets/models/endgame/nature_v327.glb, one mesh per plant and tier, y up, v up in the UVs (the game's textures
are flipped on load), vertex colours carry the occlusion of the whole plant.
"""
import json, struct, sys
import cv2, numpy as np
from scipy import ndimage as nd

work, repo, scans = sys.argv[1:4]
rng = np.random.default_rng(3271)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def bleed(rgb, a):
    if a.min() > .99: return rgb
    i = nd.distance_transform_edt(a < .5, return_distances=False, return_indices=True); return rgb[i[0], i[1]]


def save(name, rgb, a, nrm, sizes, gain=1.6):
    """Alpha is widened a little so thin needles and blades survive the small mip levels. The 512 files are for the low
    tier, which draws at a low resolution with one light: there the cover is fuller and the colour lifted."""
    if 512 in sizes and len(sizes) > 1:
        full = a.min() > .99; save(name, np.clip(rgb * (1.12 if full else 1.3), 0, 1), a if full else np.clip(nd.gaussian_filter(a, a.shape[1] / 700) * 1.7, 0, 1), nrm, (512,), gain); sizes = [q for q in sizes if q != 512]
    a = np.clip(a * gain, 0, 1); rgb = bleed(rgb, a); nrm = bleed(nrm, a); h, w = a.shape
    for s in sizes:
        d = (s, s * h // w); q = lambda im: np.clip(cv2.resize(im.astype(np.float32), d, interpolation=cv2.INTER_AREA) * 255 + .5, 0, 255).astype(np.uint8)
        out = f'{repo}/assets/textures/endgame/{name}'
        cv2.imwrite(f'{out}_v327_{s}.webp', q(rgb) if a.min() > .99 else np.dstack([q(rgb), q(a)]), [cv2.IMWRITE_WEBP_QUALITY, 88])
        if s >= 1024: cv2.imwrite(f'{out}_n_v327_{s}.webp', q(nrm), [cv2.IMWRITE_WEBP_QUALITY, 90])


def baked(kind, tint, depth, sat=1.):
    c, n, o = (cv2.imread(f'{work}/{kind}_{m}.png', -1).astype(np.float32) / 255 for m in ('albedo', 'normal', 'ao'))
    ao = nd.gaussian_filter(o[..., 1], .7); ao = np.clip(ao / np.quantile(ao[c[..., 3] > .5], .9), 0, 1)
    rgb = c[..., :3] ** 2.2; g = rgb.mean(-1, keepdims=True); rgb = np.clip(g + (rgb - g) * sat, 0, 1) * np.float32(tint[::-1]) * (1 - depth + depth * ao[..., None])
    return np.clip(rgb, 0, 1) ** (1 / 2.2), c[..., 3], n[..., :3]


class Mesh:
    def __init__(self): self.P, self.N, self.U, self.C, self.I = [], [], [], [], []

    def grid(self, rows, normals, uv, shade):
        """rows: list of (left, right) points from root to tip; uv: u0 v0 u1 v1 with v along the rows unless swapped."""
        b = len(self.P); k = len(rows) - 1
        for i, (l, r) in enumerate(rows):
            for j, p in enumerate((l, r)): self.P.append(p); self.N.append(normals[i]); self.U.append(uv(i / k, j)); self.C.append(shade[i])
        for i in range(k): a = b + i * 2; self.I.extend((a, a + 1, a + 3, a, a + 3, a + 2))

    def arrays(self): return [np.array(x, np.float32) for x in (self.P, self.N, self.U, self.C)] + [np.array(self.I, np.uint32)]


meshes = {}
yup = lambda p: np.array([p[0], p[2], -p[1]])

# ---- fir: every spray of the scan becomes a drooping card and a crossing one, 13.5 m tall like the forest expects ----
save('fir', *baked('fir', (.95, 1.0, .92), .62), (1024, 512), 1.5)
fir = json.load(open(f'{work}/fir_cards.json'))
for v, (name, scale) in enumerate((('a', 13.5 / 8.737), ('b', 13.5 / 7.676))):
    for lod in ('hi', 'lo'):
        m = Mesh(); H = fir[f'fir_sapling_medium_{name}_LOD0|H']
        for i, c in enumerate(fir[f'fir_sapling_medium_{name}_LOD0|{lod}']):
            er, et = np.array(c['er']), np.array(c['et']); (r0, r1), w, h = c['r'], c['w'] * 1.12, max(c['h'], .16) * 1.12; z = c['z']
            steps = (0, .5, 1) if lod == 'hi' else (0, 1); mid = [np.interp(t, (0, .5, 1), z) for t in steps]
            cen = [er * (r0 + (r1 - r0) * t) + et * c['c'] + np.array([0, 0, q]) for t, q in zip(steps, mid)]
            rel = np.clip(np.mean(z) / H, 0, 1); ao = .52 + .48 * rel; tone = ao * rng.uniform(.88, 1.1); sh = [tone * (.5 + .5 * t) for t in steps]
            nr = [unit(np.array([q[0], q[1], .62 * max(.4, np.hypot(q[0], q[1]))])) for q in cen]
            flip = rng.random() < .5; pad = .012
            for half, axis in ((w, et), (max(h, w * .55), unit(np.cross(er * (r1 - r0) + np.array([0, 0, z[2] - z[0]]), et) + et * rng.uniform(-.35, .35)))):
                cell = rng.integers(8); u0, v0 = cell % 2 * .5 + 4 / 1024, cell // 2 * .25 + pad / 2
                uv = lambda t, j, u0=u0, v0=v0, f=flip: (u0 + t * 504 / 1024, v0 + (1 - j if f else j) * (.25 - pad))
                m.grid([(yup((q - axis * half) * scale), yup((q + axis * half) * scale)) for q in cen], [yup(n) for n in nr], uv, sh)
        meshes[f'fir_{name}_{lod}'] = m.arrays()

# ---- courtyard tree: scanned trunk and boughs, leaf sprays where the scan has them ----
save('leaves', *baked('tree', (1.22, 1.05, .74), .6, .92), (2048, 1024, 512), 1.25)
tree = json.load(open(f'{work}/tree_cards.json')); crown = np.array(tree['crown'])
for lod, grow, floor in (('hi', 1.2, .27), ('lo', 1.12, .3)):
    m = Mesh(); L = tree[lod]; reach = np.quantile([np.linalg.norm(np.array(c['c']) - crown) for c in L], .95)
    for c in L:
        p = np.array(c['c']); o = unit(p - crown + np.array([0, 0, .12])); half = max(c['r'], floor) * grow; e = np.linalg.norm(p - crown) / reach
        tone = (.42 + .58 * min(1, e) ** 1.5) * (.82 + .18 * np.clip((p[2] - crown[2]) / 1.2 + .5, 0, 1)) * rng.uniform(.9, 1.1); a = unit(np.cross(o, unit(rng.normal(size=3))))
        for k in range(2):
            face = o if k == 0 else unit(np.cross(o, a)); face = unit(face + rng.normal(size=3) * .25); x = unit(np.cross(face, a + rng.normal(size=3) * .2)); y = np.cross(x, face)
            cell = rng.integers(8); u0, v0 = (cell % 4) * .25 + .003, (cell // 4) * .5 + .006
            uv = lambda t, j, u0=u0, v0=v0: (u0 + j * .244, v0 + t * .488)
            m.grid([(yup(p - x * half - y * half), yup(p + x * half - y * half)), (yup(p - x * half + y * half), yup(p + x * half + y * half))], [yup(unit(o + face * .25 * np.sign(face @ o + 1e-6)))] * 2, uv, [tone * .86, tone])
    meshes[f'leaves_{lod}'] = m.arrays()
bark = lambda k: [cv2.resize(cv2.imread(f'{scans}/{f}').astype(np.float32) / 255, (1024, 1024), interpolation=cv2.INTER_AREA) for f in k]
(tc, tn, to), (bc, bn, bo) = bark(('Diffuse.jpg', 'nor_gl.jpg', 'AO.jpg')), bark(('branch_diff.jpg', 'branch_nor_gl.jpg', 'branch_ao.jpg'))
save('trunk', np.hstack([tc * (.45 + .55 * to), bc * (.45 + .55 * bo)]), np.ones((1024, 2048), np.float32), np.hstack([tn, bn]), (2048, 1024, 512))
for lod in ('hi', 'lo'):
    t = np.load(f'{work}/trunk_{lod}.npz'); z = t['P'][:, 1]; meshes[f'trunk_{lod}'] = [t['P'], t['N'], t['U'], np.clip(.62 + .5 * z / .8, .62, 1).astype(np.float32) * np.where(z > 2.6, .8, 1).astype(np.float32), t['I']]

# ---- grass: blades for the top tiers, photographed cards for the rest ----
g = cv2.imread(f'{work}/grass_atlas.png', -1).astype(np.float32) / 255; gn = cv2.imread(f'{work}/grass_atlas_n.png').astype(np.float32) / 255
warm = lambda c: np.clip((c ** 2.2) * np.float32((.80, 1.02, 1.12)), 0, 1) ** (1 / 2.2)
save('blades', warm(g[..., :3]), g[..., 3], gn, (1024,), 1.3)
rgb, a, n = baked('grass', (1.12, 1.02, .80), .5); foot = np.tile(np.linspace(1, .45, 256) ** .8, 4)[:, None, None]; save('grass', rgb * np.maximum(foot, .55), a, n, (1024, 512), 1.5)
d = np.load(f'{work}/grass_tufts.npz')
for k, views in (('green', (0, 1, 2)), ('mixed', (3, 4)), ('dry', (5, 6, 7))):
    meshes[f'{k}_blades'] = [d[f'{k}_{x}'] for x in 'PNUCI']
    for lod, turns in (('cards', 4), ('lo', 2)):
        m = Mesh()
        for q in range(turns):
            yaw = q * np.pi / turns + .3; x = np.array([np.cos(yaw), 0, np.sin(yaw)]); off = np.array([-x[2], 0, x[0]]) * (.1 * (-1) ** q if turns > 2 else 0); cell = views[q % len(views)]; u0, v0 = cell % 2 * .5 + .003, 1 - (cell // 2 + 1) * .25 + .003
            uv = lambda t, j, u0=u0, v0=v0: (u0 + j * .494, v0 + t * .244)
            m.grid([(off - x * .64 + [0, -.02, 0], off + x * .64 + [0, -.02, 0]), (off * 1.6 - x * .64 + [0, .62, 0], off * 1.6 + x * .64 + [0, .62, 0])], [unit(off * 3 + [0, 1., 0])] * 2, uv, [.8, 1.05])
        meshes[f'{k}_{lod}'] = m.arrays()

# ---- GLB ----
blob, views, acc, ms, nodes = b'', [], [], [], []
def push(a, comp, typ, norm=False, target=34962):
    global blob; raw = a.tobytes(); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=target)); e = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=typ)
    if norm: e['normalized'] = True
    if typ == 'VEC3' and comp == 5126: e['min'], e['max'] = a.min(0).tolist(), a.max(0).tolist()
    blob += raw + b'\0' * (-len(raw) % 4); acc.append(e); return len(acc) - 1
for name, (P, N, U, C, I) in meshes.items():
    nq = np.zeros((len(N), 4), np.int8); nq[:, :3] = np.round(N * 127); cq = np.repeat(np.clip(C * 200 + .5, 0, 255).astype(np.uint8)[:, None], 4, 1); cq[:, 3] = 255
    at = dict(POSITION=push(P.astype(np.float32), 5126, 'VEC3'), NORMAL=push(N.astype(np.float32), 5126, 'VEC3'), TEXCOORD_0=push(U.astype(np.float32), 5126, 'VEC2'), COLOR_0=push(cq, 5121, 'VEC4', True))
    ms.append(dict(name=name, primitives=[dict(attributes=at, indices=push(I.astype(np.uint16), 5123, 'SCALAR', target=34963))])); nodes.append(dict(name=name, mesh=len(ms) - 1)); print(name, len(I) // 3, 'tris', np.round(P.min(0), 2), np.round(P.max(0), 2))
js = json.dumps(dict(asset=dict(version='2.0', generator='tools/nature_v327', extras=dict(source='Poly Haven fir_sapling_medium, tree_small_02, grass_medium_01, grass_medium_02', license='CC0-1.0')), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=ms, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]), separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
open(f'{repo}/assets/models/endgame/nature_v327.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
