"""The clouds of Air Assault as a volume (original work). Run: python3 tools/event_v420/clouds.py
Writes assets/textures/event/clouds_v420.webp: grey, 32 slices of 128 x 128 from the bottom up, 8 in a row,
three times: how thick the cloud is, how much of the low sun reaches the place, how much of the sky above. The volume repeats in x and z."""
import os
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets/textures/event/clouds_v420.webp')
N, H, SIDE, TALL = 128, 32, 340., 64.                                                      # cells, metres
SUN = np.array([-.62, .46, -.63]); rng = np.random.default_rng(420)
y, z, x = np.meshgrid((np.arange(H) + .5) / H * TALL, (np.arange(N) + .5) / N * SIDE, (np.arange(N) + .5) / N * SIDE, indexing='ij')
wrap = lambda d: d - SIDE * np.round(d / SIDE)
def billows(cells):                                                                        # round heads: distance to the nearest of scattered points, repeating
    s = SIDE / cells; ny = max(1, round(TALL / s)); p = rng.random((ny + 2, cells, cells, 3)); out = np.full(x.shape, 9.)
    iy, iz, ix = np.floor(y / s).astype(int), np.floor(z / s).astype(int), np.floor(x / s).astype(int)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = p[np.clip(iy + a + 1, 0, ny + 1), (iz + b) % cells, (ix + c) % cells]
                out = np.minimum(out, (y / s - iy - a - q[..., 0]) ** 2 + (z / s - iz - b - q[..., 1]) ** 2 + (x / s - ix - c - q[..., 2]) ** 2)
    return 1 - np.sqrt(out)
rough = billows(17) * .62 + billows(34) * .38
d = np.full(x.shape, -9.)
heaps = []
while len(heaps) < 17:                                                                     # clear lanes between the heaps to fly through
    c = rng.random(2) * SIDE; r = rng.uniform(19, 40)
    if all(np.hypot(*wrap(c - h[0])) > (r + h[1]) * .92 for h in heaps): heaps.append((c, r, rng.uniform(4, 26)))
for c, r, foot in heaps:                                                                   # a flat foot, a few towers on it
    for k in range(9):
        a, far = rng.random() * 6.283, r * np.sqrt(rng.random()) * .95; ball = r * rng.uniform(.46, .74) * (1.15 - .55 * far / r); cx, cz = c[0] + np.cos(a) * far, c[1] + np.sin(a) * far; cy = foot + ball * rng.uniform(.35, 1.15) * (1.25 - .7 * far / r)
        e = 1 - np.sqrt(wrap(x - cx) ** 2 + (y - cy) ** 2 * 1.25 + wrap(z - cz) ** 2) / ball
        d = np.maximum(d, e - np.clip((foot - y) / 5, 0, 9))
dens = np.clip((d * 1.15 + rough * .62 - .30) * 2.1, 0, 1) * np.clip((TALL - y) / 6, 0, 1) * np.clip(y / 5, 0, 1)
dens = gaussian_filter(dens, .55, mode=('nearest', 'wrap', 'wrap'))
def through(v, length=70, step=2.6):                                                       # how much cloud stands between here and the light
    t, pad = 0, np.pad(dens, ((1, 1), (1, 1), (1, 1)), mode='wrap'); pad[0] = pad[-1] = 0
    for k in range(1, int(length / step)):
        s = (k - .5) * step; t = t + step * map_coordinates(pad, [np.clip((y + v[1] * s) / TALL * H + .5, 0, H + 1), ((z + v[2] * s) / SIDE * N - .5) % N + 1, ((x + v[0] * s) / SIDE * N - .5) % N + 1], order=1)
    return gaussian_filter(t, (.6, .8, .8), mode=('nearest', 'wrap', 'wrap'))
lit = lambda t, k: .72 * np.exp(-t * k) + .28 * np.exp(-t * k * .22)                       # light that has bounced around inside reaches deeper
sun, sky = lit(through(SUN), .085), lit(through(np.array([0, 1., 0])), .05)
v = (np.clip(np.stack([dens, sun, sky], -1), 0, 1) * 255).astype(np.uint8)
im = np.zeros((N * 12, N * 8), np.uint8)
for i in range(H * 3): im[i // 8 * N:(i // 8 + 1) * N, i % 8 * N:(i % 8 + 1) * N] = v[i % H, ..., i // H]
Image.fromarray(np.stack([im] * 3, -1)).save(OUT, quality=88, method=6)
print('cover', round(float((dens.max(0) > .3).mean()), 2), 'filled', round(float((dens > .1).mean()), 3), os.path.getsize(OUT) // 1024, 'KB')
