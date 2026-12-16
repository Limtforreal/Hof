#!/usr/bin/env python3
"""Build the Harbor rain-night detail maps (v360).

Both are Babylon PBR detail maps (RGBA WebP): R scales the albedo
(albedo *= (2 * R)^2, so 0.5 is neutral and lower is darker), B moves the
roughness (0.5 is neutral, lower is smoother and wetter, higher is rougher),
and G/A carry a flat detail normal (0.5): the shader rebuilds the normal's z
from G and A, so an opaque A would tip every normal sideways.

  harbor3/wet_v360.webp    512x512 tile over 25.6 m of quay asphalt:
                           standing water in the low spots, damp patches
                           around them, and drier, rougher crowns between.
  harbor3/cargo_rain_v360.webp
                           256x256 over one container face (U along the
                           face, V up): water running down the corrugation
                           from the roof rail, and splash grime at the foot.

The maps are procedural (seeded tileable noise), so they need no download.
Run: python3 tools/build_harbor_photoreal_v360.py
"""
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'textures', 'harbor3')


def periodic_noise(n, scale, seed, octaves=4, falloff=.55, aspect=(1, 1)):
    """Tileable fractal noise in [-1, 1] built from random Fourier phases.
    aspect stretches the spectrum: (1, 8) gives long vertical streaks."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f, f)
    k = np.hypot(fx * aspect[0], fy / aspect[1])
    out = np.zeros((n, n))
    for o in range(octaves):
        band = scale * 2 ** o
        amp = falloff ** o
        spec = np.exp(-((k - band) / (band * .6)) ** 2) * (rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n)))
        layer = np.real(np.fft.ifft2(spec))
        out += amp * layer / (np.abs(layer).max() + 1e-9)
    return out / (np.abs(out).max() + 1e-9)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save_detail(albedo, rough, name):
    flat = np.full_like(albedo, .5)
    rgba = np.dstack([albedo, flat, rough, flat])
    img = Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    path = os.path.join(OUT, name)
    img.save(path, 'WEBP', quality=90, method=6, alpha_quality=100, exact=True)
    print(f'{name:22s} {img.size[0]}x{img.size[1]}  {os.path.getsize(path) / 1024:.0f} KB')
    return img


def wet_quay():
    n = 512
    low = periodic_noise(n, 2, 360, octaves=3, falloff=.5)      # ~10 m dips in the slab
    mid = periodic_noise(n, 7, 361, octaves=3)                  # ~3 m damp blotches
    fine = periodic_noise(n, 40, 362, octaves=2)                # grit-scale speckle
    # Standing water: the lowest dips, with a ragged shoreline.
    shore = low + .16 * mid + .05 * fine
    puddle = smooth(.33, .43, shore)
    # Damp ground spreads around the water and in its own patches; crowns between dry off.
    damp = np.clip(smooth(-.1, .33, shore) * .8 + smooth(.0, .5, mid) * .5, 0, 1) * (1 - puddle)
    dry = smooth(-.25, -.6, shore) * (1 - damp)
    albedo = .5 - .07 * damp - .12 * puddle + .025 * dry + .012 * fine
    rough = .5 - .2 * damp - .44 * puddle + .07 * dry + .02 * fine * (1 - puddle)
    save_detail(albedo, rough, 'wet_v360.webp')
    print(f'  standing water {puddle.mean() * 100:.0f}%  damp {damp.mean() * 100:.0f}%  dry {dry.mean() * 100:.0f}%')


def cargo_rain():
    n = 256
    v = (1 - (np.arange(n) + .5) / n)[:, None] * np.ones((1, n))     # 0 at the foot, 1 at the roof rail
    runs = periodic_noise(n, 6, 370, octaves=3, aspect=(1, 10))       # long vertical runs
    wob = periodic_noise(n, 3, 371, octaves=2)
    # Water sheets down from the rail; each run fades out at its own length.
    reach = .35 + .45 * (wob * .5 + .5)
    run = smooth(.1, .55, runs) * smooth(1 - reach, 1, v) ** .7
    grime = smooth(.0, .5, runs) * smooth(.55, 1, v) * .6
    foot = smooth(.16, 0, v + .04 * wob)                             # splash dirt at the base
    albedo = .5 - .09 * grime - .05 * run - .1 * foot
    rough = .5 - .26 * run + .06 * foot
    save_detail(albedo, rough, 'cargo_rain_v360.webp')


def main():
    wet_quay()
    cargo_rain()


if __name__ == '__main__':
    main()
