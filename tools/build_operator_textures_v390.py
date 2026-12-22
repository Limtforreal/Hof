# Seamless uniform fabric (albedo + normal) at 4K and 2K for the first-person sleeves; tools/operator_v327/build.py also
# weaves it into the operator's cloth. Original, procedurally generated.
#   python3 tools/build_operator_textures_v390.py
import os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'assets/operators/v390')
os.makedirs(OUT, exist_ok=True)


def noise(size, cells, octaves=4, seed=0):
    """Seamless value noise in [0,1]: wrapped random grids upscaled and summed."""
    r = np.random.default_rng(seed)
    acc = np.zeros((size, size), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = max(2, cells * 2 ** o)
        g = r.random((c, c)).astype(np.float32)
        big = np.tile(g, (3, 3))
        im = Image.fromarray((big * 255).astype(np.uint8)).resize((size * 3, size * 3), Image.BICUBIC)
        a = np.asarray(im, np.float32)[size:2 * size, size:2 * size] / 255
        acc += a * amp
        tot += amp
        amp *= .5
    return acc / tot


def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * .5 + .5) * 255).clip(0, 255).astype(np.uint8)


def save(name, rgb, nrm):
    for size, tag in ((4096, '4k'), (2048, '2k')):
        a = Image.fromarray(rgb)
        b = Image.fromarray(nrm)
        if size != rgb.shape[0]:
            a = a.resize((size, size), Image.LANCZOS)
            b = b.resize((size, size), Image.LANCZOS)
        a.save(f'{OUT}/{name}_albedo_{tag}.jpg', quality=90)
        b.save(f'{OUT}/{name}_normal_{tag}.jpg', quality=92)


def weave(n, period, angle=0.0):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    u = x * np.cos(angle) + y * np.sin(angle)
    v = -x * np.sin(angle) + y * np.cos(angle)
    return (np.sin(u * 2 * np.pi / period) * np.sin(v * 2 * np.pi / period)) * .5 + .5


def lin(srgb):
    return (np.array(srgb, np.float32) / 255) ** 2.2


# ------------------------------------------------------------------ uniform fabric (seamless, one tile = 45 cm)
N = 4096
twill = weave(N, 7.0, np.pi / 4)
g = noise(N, 6, 5, 11)
mott = noise(N, 24, 3, 12)
v = (.88 + .12 * g) * (.94 + .06 * twill) * (.95 + .05 * mott)
base = lin((47, 47, 50))
rgb = np.clip(v[..., None] * base[None, None], 0, 1) ** (1 / 2.2)
hgt = twill * .6 + g * .5 + mott * .3
save('uniform', (rgb * 255).astype(np.uint8), normal_from_height(hgt, 1.6))
print('textures written to', OUT)
