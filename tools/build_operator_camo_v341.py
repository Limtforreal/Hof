#!/usr/bin/env python3
"""HOF operator camo v3.4.1: seamless fabric patterns for the operator skins.

Each pattern is layered blobs cut from periodic noise (low-passed white noise in
the frequency domain, so every layer tiles), drawn over a base fabric colour
with a fine weave grain. Output: assets/operators/camo/<name>_v341.jpg, 512 px,
one tile per 45 cm of uniform (the operator's box-projected UV scale).
Usage: python3 tools/build_operator_camo_v341.py [out_dir]
"""
import os, sys
import numpy as np
from PIL import Image

N = 512
OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/operators/camo'

def noise(seed, size_px, stretch=1.0):
    """Periodic smooth noise in [0, 1]; size_px sets the blob size."""
    r = np.random.default_rng(seed)
    w = r.standard_normal((N, N))
    fy = np.fft.fftfreq(N)[:, None] * stretch
    fx = np.fft.fftfreq(N)[None, :]
    sigma = 1.0 / size_px
    g = np.exp(-(fx ** 2 + fy ** 2) / (2 * sigma ** 2))
    n = np.real(np.fft.ifft2(np.fft.fft2(w) * g))
    n = (n - n.min()) / (n.max() - n.min())
    return n

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

def pattern(base, layers, seed, grain=7.0):
    img = np.zeros((N, N, 3), np.float32) + hexc(base)
    for k, (col, size, cover, stretch) in enumerate(layers):
        n = noise(seed * 31 + k, size, stretch)
        # a little high-frequency wobble breaks the blob edges like printed camo
        n = n * .85 + noise(seed * 57 + k, size / 4.5) * .15
        cut = np.quantile(n, 1 - cover)
        img[n > cut] = hexc(col)
    r = np.random.default_rng(seed + 999)
    weave = (np.sin(np.arange(N) * np.pi / 2)[None, :] * np.sin(np.arange(N) * np.pi / 2)[:, None]) * 2.0
    img += r.normal(0, grain, (N, N))[..., None] + weave[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))

PATTERNS = {
    # name: base, [(colour, blob size px, coverage, vertical stretch)]
    'desert': ('#c7ae86', [('#a98c64', 108, .42, 1.0), ('#7f6747', 71, .20, 1.25), ('#d9c6a2', 46, .10, 1.0)]),
    'woodland': ('#566241', [('#7a6a45', 99, .36, 1.3), ('#34402a', 81, .30, 1.3), ('#1d1f19', 43, .14, 1.6)]),
    'night': ('#3b4048', [('#2b2f36', 102, .40, 1.0), ('#4d535c', 62, .18, 1.0), ('#1d2025', 40, .12, 1.0)]),
    'arctic': ('#e6eaee', [('#c6cdd4', 108, .38, 1.0), ('#9ea8b2', 62, .16, 1.0), ('#7c8792', 37, .07, 1.0)]),
}

os.makedirs(OUT, exist_ok=True)
for i, (name, (base, layers)) in enumerate(PATTERNS.items()):
    p = os.path.join(OUT, name + '_v341.jpg')
    pattern(base, layers, 101 + i * 13).save(p, quality=86, optimize=True)
    print('wrote', p, os.path.getsize(p))
