"""Procedural, tileable textures for the v370 weapons: micro-normal maps for the surface roles and
the HOF camo set (RGB = albedo in sRGB, A = effect mask used by the camo shader).

Every pattern is generated on a torus (spectral noise, wrapped distances), so it tiles without seams in
the triplanar camo projection. Run: python3 tools/weapons_v370/build_textures.py
"""
import math
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(__file__)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
MICRO = os.path.join(ROOT, 'assets', 'textures', 'weapons_v370')
CAMO = os.path.join(ROOT, 'assets', 'textures', 'camos370')
THUMB = os.path.join(ROOT, 'assets', 'ui', 'camos370')
N = 1024


# ------------------------------------------------------------------------------------------------
# Tileable building blocks

def freq(n):
    f = np.fft.fftfreq(n) * n
    return f[None, :], f[:, None]


def spectral(seed, n=N, size=64.0, beta=0.0, aniso=(1.0, 1.0)):
    """Gaussian-filtered white noise with an optional 1/f^beta tail. `size` ~ feature size in px.
    Returns zero-mean, unit-std noise that tiles."""
    rng = np.random.default_rng(seed)
    w = rng.standard_normal((n, n))
    fx, fy = freq(n)
    fx = fx * aniso[0]
    fy = fy * aniso[1]
    f = np.sqrt(fx * fx + fy * fy)
    amp = np.exp(-(f * size / n) ** 2 * 4.0)
    if beta:
        amp = amp + 0.0 * f
        tail = np.where(f > 0, (np.maximum(f, 1.0) / max(n / size, 1.0)) ** -beta, 0)
        amp = np.maximum(amp, tail * 0.35)
    amp[0, 0] = 0
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * amp))
    return (out - out.mean()) / (out.std() + 1e-9)


def fbm(seed, size=256.0, octaves=5, gain=0.5, aniso=(1.0, 1.0), n=N):
    out = np.zeros((n, n))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        out += amp * spectral(seed * 31 + o, n, size / (2 ** o), aniso=aniso)
        total += amp
        amp *= gain
    return out / total


def norm01(a, lo=1.0, hi=99.0):
    p0, p1 = np.percentile(a, [lo, hi])
    return np.clip((a - p0) / (p1 - p0 + 1e-9), 0, 1)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def quantile_mask(a, coverage, soft=0.04):
    """Mask covering `coverage` of the area with an anti-aliased edge."""
    t = np.quantile(a, 1 - coverage)
    s = soft * a.std()
    return smooth(t - s, t + s, a)


def grid(n=N):
    y, x = np.mgrid[0:n, 0:n].astype(np.float64)
    return x / n, y / n


def torus_d(x, y, px, py):
    dx = np.abs(x - px)
    dx = np.minimum(dx, 1 - dx)
    dy = np.abs(y - py)
    dy = np.minimum(dy, 1 - dy)
    return dx, dy


def voronoi(seed, count, n=N, metric='euclid', stretch=(1.0, 1.0)):
    """Tileable Voronoi: returns F1, F2 distances and the nearest cell id."""
    rng = np.random.default_rng(seed)
    pts = rng.random((count, 2))
    x, y = grid(n)
    f1 = np.full((n, n), 9.0)
    f2 = np.full((n, n), 9.0)
    ids = np.zeros((n, n), dtype=np.int32)
    for i, (px, py) in enumerate(pts):
        dx, dy = torus_d(x, y, px, py)
        dx *= stretch[0]
        dy *= stretch[1]
        if metric == 'cheb':
            d = np.maximum(dx, dy)
        else:
            d = np.sqrt(dx * dx + dy * dy)
        closer = d < f1
        f2 = np.where(closer, f1, np.minimum(f2, d))
        ids = np.where(closer, i, ids)
        f1 = np.where(closer, d, f1)
    return f1, f2, ids


def warp(field, dx, dy):
    """Sample `field` at (x+dx, y+dy) in pixels, wrapping; bilinear."""
    n = field.shape[0]
    y, x = np.mgrid[0:n, 0:n].astype(np.float64)
    sx = (x + dx) % n
    sy = (y + dy) % n
    x0 = np.floor(sx).astype(int)
    y0 = np.floor(sy).astype(int)
    fx = sx - x0
    fy = sy - y0
    x1 = (x0 + 1) % n
    y1 = (y0 + 1) % n
    a = field[y0, x0] * (1 - fx) + field[y0, x1] * fx
    b = field[y1, x0] * (1 - fx) + field[y1, x1] * fx
    return a * (1 - fy) + b * fy


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255.0


def layer(base, color, mask):
    return base * (1 - mask[..., None]) + rgb(color)[None, None, :] * mask[..., None] if isinstance(color, str) \
        else base * (1 - mask[..., None]) + color * mask[..., None]


def paint_grain(img, seed, amount=0.03, size=2.0):
    g = spectral(seed, size=size)
    return np.clip(img * (1 + amount * g[..., None]), 0, 1)


def save(name, img, mask=None):
    os.makedirs(CAMO, exist_ok=True)
    rgb8 = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
    a = np.zeros(img.shape[:2]) if mask is None else mask
    a8 = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    im = Image.fromarray(np.dstack([rgb8, a8]), 'RGBA')
    # exact: keep RGB under transparent texels (A is an effect mask, not opacity).
    im.save(os.path.join(CAMO, name + '.webp'), quality=90, alpha_quality=100, method=6, exact=True)
    return im


# ------------------------------------------------------------------------------------------------
# Standard tier: field patterns, matte coatings

def forest_raid():
    base = np.ones((N, N, 3)) * rgb('#7c7a55')
    g = fbm(11, 300, 5, 0.55)
    b = fbm(12, 260, 5, 0.55)
    k = fbm(13, 200, 5, 0.6, aniso=(0.75, 1.3))
    img = layer(base, '#45512f', quantile_mask(g, 0.42, 0.05))
    img = layer(img, '#5b4330', quantile_mask(b, 0.30, 0.05))
    img = layer(img, '#1d1d1a', quantile_mask(k, 0.17, 0.05))
    return paint_grain(img, 14, 0.05, 1.6), None


def dune_stripe():
    base = np.ones((N, N, 3)) * rgb('#c3a676')
    s1 = fbm(21, 170, 5, 0.55, aniso=(0.22, 1.6))
    s2 = fbm(22, 120, 5, 0.6, aniso=(0.25, 1.8))
    band1 = 1 - smooth(0.0, 0.35, np.abs(s1 - 0.25))
    band2 = 1 - smooth(0.0, 0.22, np.abs(s2 + 0.35))
    img = layer(base, '#98764b', smooth(0.45, 0.6, band1))
    img = layer(img, '#4d3825', smooth(0.5, 0.66, band2))
    return paint_grain(img, 23, 0.04, 1.4), None


def city_grid():
    cells = 128
    rng = np.random.default_rng(31)
    lo = spectral(32, cells, 12.0)
    lo += 0.55 * spectral(33, cells, 4.0)
    q = np.digitize(lo, np.quantile(lo, [0.3, 0.58, 0.82]))
    pal = np.array([rgb('#9a9d9c'), rgb('#6c7074'), rgb('#44484c'), rgb('#232528')])
    small = pal[q]
    # Break the block edges with single pixels, like printed digital camo.
    flip = rng.random((cells, cells)) < 0.08
    jitter = pal[np.clip(q + rng.choice([-1, 1], (cells, cells)), 0, 3)]
    small = np.where(flip[..., None], jitter, small)
    img = np.kron(small, np.ones((N // cells, N // cells, 1)))
    return paint_grain(img, 34, 0.035, 1.2), None


def ice_splinter():
    f1, f2, ids = voronoi(41, 46, stretch=(0.55, 1.0))
    rng = np.random.default_rng(42)
    pal = np.array([rgb('#e3e8ec'), rgb('#bfcad3'), rgb('#8796a4'), rgb('#4b5866')])
    choice = rng.choice(4, 46, p=[0.36, 0.30, 0.22, 0.12])
    img = pal[choice[ids]]
    edge = smooth(0.0, 0.004, f2 - f1)
    img = img * (0.9 + 0.1 * edge[..., None])
    # Short horizontal rain dashes, the splinter signature.
    x, y = grid()
    dash = (np.sin(y * N * math.pi / 6) > 0.92) & (spectral(43, size=10, aniso=(0.1, 1.0)) > 1.1)
    img = layer(img, '#36414d', dash.astype(float) * 0.85)
    return paint_grain(img, 44, 0.025, 1.2), None


def contour():
    h = fbm(51, 380, 5, 0.5)
    h = norm01(h)
    k = 14
    v = h * k
    d = np.abs(v - np.round(v)) / k
    grad = np.hypot(*np.gradient(h)) + 1e-6
    # Distance to the nearest contour level in pixels keeps every line the same width.
    line = 1 - smooth(0.7, 1.7, d / grad)
    major = np.abs(np.round(v) % 5) < 0.5
    base = np.ones((N, N, 3)) * rgb('#5b6150')
    shade = norm01(fbm(52, 200, 4))
    base = base * (0.86 + 0.18 * shade[..., None])
    img = layer(base, '#2a2d26', line * (~major))
    img = layer(img, '#b49c6a', line * major)
    return paint_grain(img, 53, 0.03, 1.2), line * major


# ------------------------------------------------------------------------------------------------
# Elite tier: materials and live effects

def carbon_weave():
    w = 16
    x, y = np.mgrid[0:N, 0:N]
    i, j = x // w, y // w
    warp_top = ((i + j) % 4) < 2
    u = (x % w + 0.5) / w
    v = (y % w + 0.5) / w
    prof_warp = np.sin(v * math.pi) ** 0.6
    prof_weft = np.sin(u * math.pi) ** 0.6
    fib_x = spectral(61, size=1.4, aniso=(0.05, 1.0))
    fib_y = spectral(62, size=1.4, aniso=(1.0, 0.05))
    lum = np.where(warp_top, 0.35 + 0.65 * prof_warp + 0.12 * fib_x, 0.18 + 0.5 * prof_weft + 0.12 * fib_y)
    lum = np.clip(lum, 0, 1.2)
    img = rgb('#0c0d10')[None, None, :] + lum[..., None] * (rgb('#3f434b') - rgb('#0c0d10'))[None, None, :]
    mask = warp_top.astype(float)
    return img, mask


def noir_marble():
    x, y = grid()
    t = fbm(71, 360, 6, 0.55)
    t2 = fbm(72, 120, 5, 0.6)
    phase = (x * 2 + y * 1) * 2 * math.pi + t * 3.2
    vein = np.abs(np.sin(phase))
    gold = 1 - smooth(0.0, 0.05, vein)
    gold *= smooth(-0.3, 0.6, t2)
    phase2 = (x * 3 - y * 2) * 2 * math.pi + fbm(73, 200, 6, 0.6) * 4.0
    white = (1 - smooth(0.0, 0.035, np.abs(np.sin(phase2)))) * smooth(0.2, 1.0, fbm(74, 300, 4))
    cloud = norm01(fbm(75, 240, 6, 0.6))
    base = rgb('#0b0c0e')[None, None, :] + (cloud ** 2.2)[..., None] * (rgb('#3a3d44') - rgb('#0b0c0e'))[None, None, :]
    img = layer(base, '#8c9096', white * 0.55)
    img = layer(img, '#d9a94a', gold)
    return img, gold


def lapis():
    t = norm01(fbm(81, 260, 6, 0.6))
    base = rgb('#0f1d5c')[None, None, :] + (t ** 1.3)[..., None] * (rgb('#2c4cbb') - rgb('#0f1d5c'))[None, None, :]
    streak = smooth(0.62, 0.9, norm01(fbm(82, 300, 6, 0.65, aniso=(0.5, 1.4))))
    img = layer(base, '#aab4cc', streak * 0.5)
    rng = np.random.default_rng(83)
    fleck_field = spectral(84, size=1.6)
    flecks = smooth(2.6, 3.3, fleck_field) * smooth(-0.2, 0.6, fbm(85, 160, 4))
    img = layer(img, '#e3bb57', flecks)
    return paint_grain(img, 86, 0.04, 1.5), flecks


def magma_core():
    f1, f2, ids = voronoi(91, 38)
    crack = 1 - smooth(0.0, 0.012, f2 - f1)
    f1b, f2b, _ = voronoi(92, 120)
    crack2 = (1 - smooth(0.0, 0.006, f2b - f1b)) * smooth(0.1, 0.7, norm01(fbm(93, 220, 4)))
    heat = np.maximum(crack, crack2 * 0.8)
    glow = np.clip(heat + (1 - smooth(0.0, 0.035, f2 - f1)) * 0.35, 0, 1)
    rock = norm01(fbm(94, 90, 6, 0.6))
    base = rgb('#151110')[None, None, :] + (rock ** 1.6)[..., None] * (rgb('#3c302a') - rgb('#151110'))[None, None, :]
    hot = np.stack([np.ones_like(glow), 0.36 + 0.5 * heat, 0.08 + 0.3 * heat ** 3], -1)
    img = base * (1 - glow[..., None]) + hot * glow[..., None]
    return img, glow


def circuit():
    rng = np.random.default_rng(101)
    cell = 32
    m = N // cell
    img = np.ones((N, N, 3)) * rgb('#0a141c')
    sub = norm01(fbm(102, 160, 4))
    img = img * (0.8 + 0.4 * sub[..., None])
    trace = np.zeros((N, N))
    pads = np.zeros((N, N))
    y, x = np.mgrid[0:N, 0:N]
    for _ in range(170):
        cx, cy = rng.integers(0, m, 2)
        length = rng.integers(3, 11)
        horiz = rng.random() < 0.6
        pts = [(cx, cy)]
        for _ in range(length):
            if rng.random() < 0.25:
                horiz = not horiz
            dx, dy = (1, 0) if horiz else (0, 1)
            if rng.random() < 0.5:
                dx, dy = -dx, -dy
            cx, cy = (cx + dx) % m, (cy + dy) % m
            pts.append((cx, cy))
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            px0, py0 = ax * cell + cell // 2, ay * cell + cell // 2
            px1, py1 = bx * cell + cell // 2, by * cell + cell // 2
            if abs(px1 - px0) > cell or abs(py1 - py0) > cell:
                continue
            xa, xb = sorted((px0, px1))
            ya, yb = sorted((py0, py1))
            trace[max(ya - 2, 0):yb + 3, max(xa - 2, 0):xb + 3] = 1
        for (px, py) in (pts[0], pts[-1]):
            ox, oy = px * cell + cell // 2, py * cell + cell // 2
            dx = np.minimum(np.abs(x - ox), N - np.abs(x - ox))
            dy = np.minimum(np.abs(y - oy), N - np.abs(y - oy))
            r = np.hypot(dx, dy)
            pads = np.maximum(pads, 1 - smooth(4.0, 6.0, r))
    lines = np.clip(np.maximum(trace, pads), 0, 1)
    img = layer(img, '#2a4c55', lines)
    img = layer(img, '#7fe3f0', pads * 0.6)
    return img, lines


def oil_slick():
    t = fbm(111, 320, 6, 0.6)
    t2 = fbm(112, 120, 5, 0.55)
    film = norm01(t + 0.35 * t2)
    phase = film * 2.6
    pal = 0.5 + 0.5 * np.cos(2 * math.pi * (phase[..., None] + np.array([0.0, 0.33, 0.67])[None, None, :]))
    dark = rgb('#101116')
    img = dark[None, None, :] * 0.6 + pal * 0.55
    img = img * (0.55 + 0.45 * smooth(0.15, 0.8, film)[..., None])
    return img, film


def cryo():
    r = fbm(121, 220, 6, 0.62)
    ridge = 1 - np.abs(r)
    ridge = norm01(ridge) ** 3
    r2 = 1 - np.abs(fbm(122, 90, 5, 0.6))
    crystal = np.clip(ridge * 0.8 + (norm01(r2) ** 4) * 0.6, 0, 1)
    base = rgb('#3b6a9b')[None, None, :] + norm01(fbm(123, 300, 4))[..., None] ** 1.2 * (rgb('#a8cbe6') - rgb('#3b6a9b'))[None, None, :]
    img = layer(base, '#f2f8fd', crystal)
    return paint_grain(img, 124, 0.03, 1.2), crystal


# ------------------------------------------------------------------------------------------------
# Mastery tier: engraved metal, inlay, prism, deep space

def khatam_lines(cell=128, width=2.2):
    """Eight-point star and octagon interlace on a square lattice, as an anti-aliased line mask."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float64)
    lx = (x % cell) - cell / 2 + 0.5
    ly = (y % cell) - cell / 2 + 0.5
    a = cell * 0.31
    d1 = np.maximum(np.abs(lx), np.abs(ly)) - a
    d2 = np.maximum(np.abs(lx + ly), np.abs(lx - ly)) / math.sqrt(2) - a
    star = np.minimum(d1, d2)
    octa = np.maximum(d1, d2)
    inner = np.minimum(np.maximum(np.abs(lx), np.abs(ly)) - a * 0.52,
                       np.maximum(np.abs(lx + ly), np.abs(lx - ly)) / math.sqrt(2) - a * 0.52)
    # Links from the star tips to the lattice corners make the continuous interlace.
    cx = (x % cell) - cell / 2 + 0.5
    cy = (y % cell) - cell / 2 + 0.5
    diag = np.minimum(np.abs(cx - cy), np.abs(cx + cy)) / math.sqrt(2)
    outside = np.maximum(np.abs(cx), np.abs(cy)) > a * 1.25
    lines = np.minimum.reduce([np.abs(star), np.abs(octa), np.abs(inner), np.where(outside, diag, 99)])
    return 1 - smooth(width - 0.8, width + 0.8, lines)


def gilded():
    lines = khatam_lines(128, 2.0)
    brush = spectral(131, size=1.3, aniso=(0.04, 1.0))
    t = norm01(fbm(132, 300, 4))
    base = rgb('#c99a3e')[None, None, :] * (0.92 + 0.12 * t[..., None]) * (1 + 0.03 * brush[..., None])
    groove = rgb('#6d4b17')
    img = base * (1 - lines[..., None]) + groove[None, None, :] * lines[..., None]
    return np.clip(img, 0, 1), lines


def hex_star_lines(scale=150.0, width=2.0):
    """Six-point stars on a triangular lattice (hexagram interlace)."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float64)
    # Tile period must divide N in both axes: use a rectangular cell of the hex lattice.
    w = N / round(N / scale)
    h = w * math.sqrt(3)
    rows = round(N / h)
    h = N / rows
    best = np.full((N, N), 1e9)
    for ox, oy in ((0, 0), (w / 2, h / 2)):
        lx = ((x - ox) % w) - w / 2
        ly = ((y - oy) % h) - h / 2
        r = w * 0.36
        k = math.sqrt(3)
        # Two equilateral triangles (up and down) as SDFs.
        def tri(px, py):
            px = np.abs(px)
            return np.maximum(px * k / 2 + py / 2, -py) - r / 2
        star = np.minimum(tri(lx, ly), tri(lx, -ly))
        hexa = np.maximum(tri(lx, ly), tri(lx, -ly))
        ring = np.abs(np.hypot(lx, ly) - r * 1.05)
        best = np.minimum.reduce([best, np.abs(star), np.abs(hexa), ring])
    return 1 - smooth(width - 0.8, width + 0.8, best)


def onyx_inlay():
    lines = hex_star_lines(170, 1.8)
    band = fbm(141, 400, 5, 0.55, aniso=(0.4, 1.2))
    bands = 0.5 + 0.5 * np.sin(band * 7.0)
    base = rgb('#060607')[None, None, :] + (bands ** 3)[..., None] * (rgb('#24201d') - rgb('#060607'))[None, None, :]
    img = layer(base, '#e0b458', lines)
    return img, lines


def aurora():
    f1, f2, ids = voronoi(151, 70)
    rng = np.random.default_rng(152)
    hue = rng.random(70)[ids] + 0.25 * norm01(fbm(153, 260, 4))
    facet = 0.5 + 0.5 * np.cos(2 * math.pi * (hue[..., None] + np.array([0.0, 0.33, 0.67])[None, None, :]))
    shade = rng.random(70)[ids]
    img = 0.55 + 0.45 * facet
    img = img * (0.78 + 0.22 * shade[..., None])
    edge = 1 - smooth(0.0, 0.004, f2 - f1)
    img = layer(img, '#ffffff', edge * 0.8)
    return np.clip(img, 0, 1), np.clip(edge + 0.25 * shade, 0, 1)


def nexus():
    t = norm01(fbm(161, 340, 6, 0.6))
    t2 = norm01(fbm(162, 180, 6, 0.62))
    neb = np.zeros((N, N, 3)) + rgb('#03050b')[None, None, :]
    neb = layer(neb, '#0d3a5c', smooth(0.35, 0.9, t) * 0.9)
    neb = layer(neb, '#2b1059', smooth(0.55, 0.95, t2) * 0.7)
    neb = layer(neb, '#38c9d8', smooth(0.82, 1.0, t) * smooth(0.4, 0.9, t2) * 0.8)
    rng = np.random.default_rng(163)
    stars = np.zeros((N, N))
    for size, count in ((1.0, 900), (1.6, 160), (2.6, 30)):
        xs = rng.integers(0, N, count)
        ys = rng.integers(0, N, count)
        y, x = np.mgrid[-4:5, -4:5]
        k = np.exp(-(x * x + y * y) / (size * size))
        for sx, sy in zip(xs, ys):
            iy = (np.arange(-4, 5) + sy) % N
            ix = (np.arange(-4, 5) + sx) % N
            stars[np.ix_(iy, ix)] = np.maximum(stars[np.ix_(iy, ix)], k * rng.uniform(0.5, 1.0))
    img = layer(neb, '#f6f1ff', stars * 0.9)
    return img, np.clip(stars + smooth(0.75, 1.0, t) * 0.35, 0, 1)


CAMOS = [
    ('forest_raid', forest_raid), ('dune_stripe', dune_stripe), ('city_grid', city_grid),
    ('ice_splinter', ice_splinter), ('contour', contour),
    ('carbon_weave', carbon_weave), ('noir_marble', noir_marble), ('lapis', lapis),
    ('magma_core', magma_core), ('circuit', circuit), ('oil_slick', oil_slick), ('cryo', cryo),
    ('gilded', gilded), ('onyx_inlay', onyx_inlay), ('aurora', aurora), ('nexus', nexus),
]


# ------------------------------------------------------------------------------------------------
# Micro-normal maps for the role finishes (512, tiling)

def normal_from_height(h, strength):
    gy, gx = np.gradient(h)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.dstack([nx / l, ny / l, nz / l]) * 0.5 + 0.5


def save_normal(name, h, strength):
    os.makedirs(MICRO, exist_ok=True)
    n = normal_from_height(h, strength)
    Image.fromarray((n * 255 + 0.5).astype(np.uint8), 'RGB').save(
        os.path.join(MICRO, name + '.webp'), quality=94, method=6)


def micro_maps():
    n = 512
    # Cerakote: fine orange-peel grain.
    save_normal('micro_cerakote_n', spectral(201, n, 3.0) + 0.5 * spectral(202, n, 9.0), 0.9)
    # Polymer: soft mould texture.
    save_normal('micro_polymer_n', spectral(203, n, 2.2) * 0.8 + spectral(204, n, 14.0), 0.7)
    # Brushed steel: long streaks along U.
    save_normal('micro_brushed_n', spectral(205, n, 1.5, aniso=(0.03, 1.0)), 1.1)
    # Stipple: dense raised dots for grips and pads.
    rng = np.random.default_rng(206)
    h = np.zeros((n, n))
    y, x = np.mgrid[0:n, 0:n]
    pts = rng.random((900, 2)) * n
    k = np.exp(-((np.mgrid[-6:7, -6:7] ** 2).sum(0)) / 9.0)
    for px, py in pts.astype(int):
        iy = (np.arange(-6, 7) + py) % n
        ix = (np.arange(-6, 7) + px) % n
        h[np.ix_(iy, ix)] = np.maximum(h[np.ix_(iy, ix)], k)
    save_normal('micro_stipple_n', h + 0.15 * spectral(207, n, 2.0), 3.2)


def thumb(name, im):
    """Swatch for the UI: the pattern under a soft studio sheen."""
    os.makedirs(THUMB, exist_ok=True)
    a = np.asarray(im.convert('RGB').resize((256, 256), Image.LANCZOS)).astype(np.float64) / 255.0
    y, x = np.mgrid[0:256, 0:256] / 255.0
    sheen = 0.82 + 0.3 * np.exp(-((x - 0.3) ** 2 + (y - 0.25) ** 2) / 0.08) - 0.18 * y
    out = np.clip(a * sheen[..., None], 0, 1)
    Image.fromarray((out * 255).astype(np.uint8), 'RGB').save(os.path.join(THUMB, name + '.webp'), quality=86, method=6)


def main():
    import sys
    only = set(sys.argv[1:])
    if not only or 'micro' in only:
        micro_maps()
    for name, fn in CAMOS:
        if only and name not in only:
            continue
        img, mask = fn()
        im = save(name, img, mask)
        thumb(name, im)
        print(name, os.path.getsize(os.path.join(CAMO, name + '.webp')) // 1024, 'KB')


if __name__ == '__main__':
    main()
