"""End Game grass from scanned blades (v327): python3 grass.py <textures dir with g1/ and g2/> <work dir>

g1 = Poly Haven grass_medium_01, g2 = grass_medium_02 (CC0), each with a green and a dry colour map. Real blades, turf
clumps and seed heads are cut out of the scans into one atlas, and three tufts are built from them blade by blade.
Ultra and Epic draw those blades; every other tier draws cards photographed from the same tufts (bake_cards.py grass).
"""
import json, sys
import cv2, numpy as np
from scipy import ndimage as nd

src, out = sys.argv[1:3]
rng = np.random.default_rng(3270)


def load(g, name):
    a = cv2.imread(f'{src}/{g}/{name}', -1); a = a.astype(np.float32) / (65535 if a.dtype == np.uint16 else 255)
    return a if a.ndim == 2 or a.shape[2] == 3 else a[..., :3]


def bleed(rgb, a):
    """Fill transparent texels with the nearest opaque colour so mip levels never pull in a dark fringe."""
    i = nd.distance_transform_edt(a < .5, return_distances=False, return_indices=True); return rgb[i[0], i[1]]


W = 1024
atlas = {k: np.zeros((W, W, 4 if k == 'c' else 3), np.float32) for k in ('c', 'n')}; atlas['n'][:] = (1, .5, .5)
cells = {'blade': [[], []], 'turf': [[], []], 'seed': [[], []]}
scans = {}
for g in ('g1', 'g2'):
    A = load(g, 'Alpha.png'); A = A if A.ndim == 2 else A[..., 0]; A = np.clip((A - .15) / .6, 0, 1); lab, _ = nd.label(A > .3)
    N = load(g, 'nor_gl.jpg'); scans[g] = (A, lab, [bleed(load(g, f), A) for f in ('Diffuse.jpg', 'dry_diff.jpg')], N)


def cut(g, box, dry, rot=0):
    A, lab, col, N = scans[g]; x0, x1, y0, y1 = box; s = np.s_[y0:y1, x0:x1]; ids = lab[s]; keep = np.argmax(np.bincount(ids[ids > 0]))
    a = A[s] * (ids == keep); img = np.dstack([col[dry][s], a]); nrm = np.where(a[..., None] > .1, N[s], np.float32((1, .5, .5)))
    if rot: img, nrm = np.rot90(img, rot), np.rot90(nrm, rot)
    return img, nrm


def put(kind, dry, piece, cell):
    img, nrm = piece; x, y, w, h = cell; p = 3; size = (w - 2 * p, h - 2 * p)
    atlas['c'][y + p:y + h - p, x + p:x + w - p] = np.clip(cv2.resize(img, size, interpolation=cv2.INTER_AREA), 0, 1)
    atlas['n'][y + p:y + h - p, x + p:x + w - p] = np.clip(cv2.resize(nrm, size, interpolation=cv2.INTER_AREA), 0, 1)
    cells[kind][dry].append([(x + p) / W, 1 - (y + h - p) / W, (x + w - p) / W, 1 - (y + p) / W, img.shape[1] / img.shape[0]])  # u0 v0 u1 v1 aspect


# Whole scanned blades, root at the bottom: six stay green or turn with the season, two are always straw.
BLADES = [('g2', (1759, 2006, 47, 2047), 0), ('g2', (66, 354, 34, 1975), 0), ('g2', (304, 613, 338, 1880), 0), ('g2', (1374, 1696, 352, 1829), 0),
          ('g2', (739, 833, 476, 1487), 0), ('g2', (578, 1589, 1886, 1981), 1), ('g2', (923, 1254, 116, 1561), 0), ('g2', (1130, 1293, 918, 1646), 0)]
for dry in (0, 1):
    for i, (g, b, rot) in enumerate(BLADES): put('blade', dry, cut(g, b, dry, rot), ((i + dry * 8) * 64, 0, 64, 512))
    for i, b in enumerate([(411, 985, 1520, 1838), (1199, 1650, 1551, 1764), (489, 1021, 1820, 2040), (1181, 1617, 1766, 2040)]):
        put('turf', dry, cut('g1', b, dry), ((i % 2) * 256 + dry * 512, 512 + (i // 2) * 192, 256, 192))
    for i, b in enumerate([(1064, 1247, 633, 1228), (1919, 1995, 459, 1137), (1685, 1813, 41, 341)]): put('seed', dry, cut('g1', b, dry), (i * 96 + dry * 288, 896, 96, 128))
atlas['c'][..., :3] = bleed(atlas['c'][..., :3], atlas['c'][..., 3])
cv2.imwrite(f'{out}/grass_atlas.png', (atlas['c'] * 255 + .5).astype(np.uint8)); cv2.imwrite(f'{out}/grass_atlas_n.png', (atlas['n'] * 255 + .5).astype(np.uint8))

unit = lambda v: v / (np.linalg.norm(v) + 1e-9)


def tuft(blades, turf, seeds, dry, height, radius):
    """One tuft, y up, about 1 m across: curved three-step blades, short turf at the foot, a few seed heads."""
    P, N, U, C, I = [], [], [], [], []
    def strip(cell, root, yaw, h, w, lean, steps, low=.42):
        u0, v0, u1, v1, _ = cell; d = np.array([np.cos(yaw), 0, np.sin(yaw)]); face = yaw + rng.uniform(-.9, .9); s = np.array([-np.sin(face), 0, np.cos(face)])
        if rng.random() < .5: u0, u1 = u1, u0
        b = len(P); tone = rng.uniform(.86, 1.12)
        for k in range(steps + 1):
            t = k / steps; c = root + d * h * lean * t * t + np.array([0, h * (t - .32 * lean * t * t), 0]); n = unit(np.array([0, 1., 0]) + d * (.35 + .4 * t))
            for q in (-1, 1): P.append(c + s * w / 2 * q); N.append(n); U.append((u0 if q < 0 else u1, v0 + (v1 - v0) * t)); C.append(tone * (low + (1 - low) * min(1, t * 1.5)))
        for k in range(steps): a = b + k * 2; I.extend((a, a + 1, a + 3, a, a + 3, a + 2))
    def spot(k=1.): r = radius * k * np.sqrt(rng.random()) * rng.uniform(.6, 1); a = rng.uniform(0, 2 * np.pi); return np.array([np.cos(a) * r, -.015, np.sin(a) * r]), a, r / radius
    for _ in range(blades):
        root, a, r = spot(); straw = int(rng.random() < dry); i = rng.integers(8); cell = cells['blade'][straw][i]; h = height * rng.uniform(.5, 1.05) * (1.1 - .35 * r)
        strip(cell, root, a + rng.uniform(-.7, .7), h, max(.026, min(.062, h * cell[4])), rng.uniform(.12, .5) + .3 * r, 3)
    for _ in range(turf):
        root, a, r = spot(.85); cell = cells['turf'][int(rng.random() < dry)][rng.integers(4)]; w = rng.uniform(.34, .5); strip(cell, root, a, w * .5, w, .15, 1, .5)
    for _ in range(seeds):
        root, a, r = spot(.6); cell = cells['seed'][1][rng.integers(3)]; h = height * rng.uniform(1.0, 1.25); strip(cell, root, a, h, h * .34, .22, 2, .6)
    return dict(P=np.array(P, np.float32), N=np.array(N, np.float32), U=np.array(U, np.float32), C=np.array(C, np.float32), I=np.array(I, np.uint32))


tufts = {'green': tuft(64, 9, 0, .10, .40, .42), 'mixed': tuft(60, 8, 2, .5, .50, .42), 'dry': tuft(56, 7, 4, .92, .56, .40)}
np.savez(f'{out}/grass_tufts.npz', **{f'{k}_{a}': v for k, t in tufts.items() for a, v in t.items()})
print({k: len(t['I']) // 3 for k, t in tufts.items()})
