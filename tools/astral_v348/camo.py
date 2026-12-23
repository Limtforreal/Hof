"""Astral camo (v348). Cuts the repeat out of the owner's sheet (sheet.jpg), closes its top seam and takes it to 1024 px.
RGB is the paint, alpha the glow mask. Run: python3 tools/astral_v348/camo.py"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); N = 1024
PERIOD, TOP, BOTTOM = 474, 20, 489  # the main panel holds the repeat twice, side by side


def wrap(f, a, *k, **q):
    return np.stack([f(a[..., i], *k, mode='wrap', **q) for i in range(a.shape[-1])], -1) if a.ndim == 3 else f(a, *k, mode='wrap', **q)


def noise(rng, cells, n=N):
    g = rng.random((cells, cells)); g = np.pad(g, ((3, 4), (3, 4)), 'wrap')
    c = np.arange(n) * cells / n + 3
    return nd.map_coordinates(g, np.meshgrid(c, c, indexing='ij'), order=3)


def tile():
    a = np.asarray(Image.open(os.path.join(HERE, 'sheet.jpg')).convert('RGB')).astype(float) / 255
    p = a[TOP:BOTTOM, 19:19 + 2 * PERIOD]
    # Start in the middle of the first copy: the wrap then falls where both copies show the same place.
    t = p[:, 230:230 + PERIOD].copy()
    # Top meets bottom: lay a strip from elsewhere in the sky over the seam, where it fits best.
    h, w = t.shape[:2]; band = 30; s = np.roll(t, h // 2, 0); mid = h // 2; best = None
    soft = wrap(nd.gaussian_filter, t, 3)
    for dy in range(band + 4, h - band - 4, 6):
        for dx in range(0, w, 12):
            q = np.roll(soft, (0, dx), (0, 1)); e = 0
            sr = np.roll(soft, h // 2, 0)
            for y in (-band, band):
                e += np.abs(q[dy + y] - sr[mid + y]).mean()
            if best is None or e < best[0]: best = (e, dy, dx)
    _, dy, dx = best; q = np.roll(t, dx, 1); y = np.arange(-band, band + 1)
    edge = 10 * noise(np.random.default_rng(3), 14, w)[0] - 5
    m = np.clip((band - 4 - np.abs(y[:, None] + edge[None])) / 14, 0, 1); m = (m * m * (3 - 2 * m))[..., None]
    s[mid - band:mid + band + 1] = s[mid - band:mid + band + 1] * (1 - m) + q[dy - band:dy + band + 1] * m
    return s


def enlarge(t):
    h, w = t.shape[:2]; big = np.pad(t, ((40, 40), (40, 40), (0, 0)), 'wrap')
    c = lambda n: (np.arange(N) + .5) * n / N - .5 + 40
    g = np.meshgrid(c(h), c(w), indexing='ij')
    return np.stack([nd.map_coordinates(big[..., i], g, order=3) for i in range(3)], -1).clip(0, 1)


def layers():
    rng = np.random.default_rng(348); t = tile(); lum = t @ [.3, .59, .11]
    base = np.stack([nd.median_filter(t[..., i], 7, mode='wrap') for i in range(3)], -1)
    sky = wrap(nd.gaussian_filter, enlarge(base), 1.6)
    ink = np.clip(enlarge(np.clip(t - base, 0, 1)) - .035, 0, 1)  # stars and drawn lines
    k = ink.max(-1, keepdims=True); ink = ink / np.maximum(k, 1e-4) * np.clip(k * 1.55, 0, 1) ** 1.25
    # The clouds lost their finest detail with the size: give them some back.
    f = sum(noise(rng, c) * a for c, a in ((64, .5), (128, .3), (256, .2))); f = (f - f.mean()) / f.std()
    l = sky @ [.3, .59, .11]; sky = sky * (1 + .11 * f * np.clip(l * 4, .2, 1))[..., None]
    dust = np.zeros((N, N))
    for n, a in ((900, .30), (320, .6), (90, 1.)):
        y, x = rng.integers(0, N, (2, n)); dust[y, x] = np.maximum(dust[y, x], a * rng.uniform(.6, 1, n))
    dust = np.clip(wrap(nd.gaussian_filter, dust, .62) * 2.6, 0, 1)
    return sky.clip(0, 1), ink, dust


def save(name, rgb, glow):
    im = Image.fromarray((np.dstack([rgb, glow]).clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA')
    d = os.path.join(ROOT, 'assets/textures/camos370'); im.save(f'{d}/{name}.webp', quality=88, alpha_quality=80, method=6, exact=True)
    im.resize((512, 512), Image.LANCZOS).save(f'{d}/lo/{name}.webp', quality=84, alpha_quality=75, method=6, exact=True)
    im.convert('RGB').crop((250, 200, 890, 840)).resize((256, 256), Image.LANCZOS).save(os.path.join(ROOT, f'assets/ui/camos370/{name}.webp'), quality=86, method=6)


def main():
    sky, ink, dust = layers(); l = sky @ [.3, .59, .11]; il = ink.max(-1); star = np.maximum(il, dust)
    screen = lambda a, b: 1 - (1 - a) * (1 - b)
    m = np.clip((l - .30) / .45, 0, 1); glow = np.clip(np.maximum(star, m * .55), 0, 1)
    save('astral', screen(np.clip(sky * 1.06, 0, 1), np.clip(ink * 1.1 + dust[..., None] * [.8, .88, 1.], 0, 1)), glow)


if __name__ == '__main__':
    main()
