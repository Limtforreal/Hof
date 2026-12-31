"""Four cloud puffs, simulated as lit density (original work). Run: python3 tools/event_v419/clouds.py
Writes assets/textures/event/clouds_v419.webp, 2 x 2 pictures: colour is how much daylight reaches the cloud, alpha its cover."""
import os
import numpy as np
from scipy.ndimage import zoom, gaussian_filter
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets/textures/event'); N = 128
def noise(rng):
    out = np.zeros((N, N, N)); a = 1
    for k in (4, 8, 16, 32, 64):
        g = rng.random((k + 1,) * 3); out += a * zoom(g, N / (k + 1), order=1 if k > 16 else 3)[:N, :N, :N]; a *= .55
    return (out - out.mean()) / out.std()
def cloud(seed):
    rng = np.random.default_rng(seed); z, y, x = np.mgrid[0:N, 0:N, 0:N] / (N - 1) * 2 - 1; d = np.full((N,) * 3, -9.)
    for i in range(9):                                                                    # heaps on a flat foot, y up
        cx, r = (i / 8 * 2 - 1) * .58 + rng.normal() * .06, .20 + .22 * rng.random() * (1 - abs(i / 8 * 2 - 1) * .6); cy = -.35 + r * .75 + rng.random() * .18; cz = rng.normal() * .14
        d = np.maximum(d, 1 - np.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / r)
    edge = np.clip((.97 - np.maximum(abs(x), abs(y))) / .22, 0, 1); dens = np.clip((d + .30 * noise(rng) - .06) * 2.6, 0, 1) * edge * np.clip((y + .62) / .25, 0, 1)
    dens = gaussian_filter(dens, .7); step = 2 / N; shade = np.exp(-(np.cumsum(dens[:, ::-1], 1)[:, ::-1] * .75 + np.cumsum(dens, 0) * .35) * step * 5.5)  # light from above and from the viewer's side
    take = dens * step * 15; left = np.exp(-np.cumsum(take, 0)); w = np.concatenate([np.ones((1, N, N)), left[:-1]]) * (1 - np.exp(-take)); a = w.sum(0); l = (w * shade).sum(0) / np.maximum(a, 1e-3)
    return np.clip(l, 0, 1)[::-1], np.clip(a, 0, 1)[::-1]
os.makedirs(OUT, exist_ok=True); im = np.zeros((512, 512, 4), np.uint8)
for i in range(4):
    l, a = (zoom(c, 2, order=1) for c in cloud(419 + i)); r, c = 1 - i // 2, i % 2; l = (l - l[a > .3].min()) / (l[a > .3].max() - l[a > .3].min()); im[r * 256:r * 256 + 256, c * 256:c * 256 + 256] = (np.stack([np.clip(l, 0, 1)] * 3 + [a], 2) * 255).astype(np.uint8)
Image.fromarray(im).save(os.path.join(OUT, 'clouds_v419.webp'), quality=86, alpha_quality=88, exact=True)
