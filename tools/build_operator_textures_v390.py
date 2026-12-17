# 4K textures for the HOF operator v3.9.0: a 4x4 gear atlas (albedo + normal) and a seamless uniform fabric
# (albedo + normal). Each is also written at 2K for touch devices. Original, procedurally generated; the tile
# layout matches tools/build_operator_v390.py (T_* constants). Tones follow the reference sheet: charcoal gear,
# a slightly darker uniform, lighter helmet and knee pads, light grey buckles, skin and eyes in the face window.
#   python3 tools/build_operator_textures_v390.py
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


# ------------------------------------------------------------------ gear atlas (one tile = 1024 px)
T = 1024
atlas = np.zeros((4 * T, 4 * T, 3), np.float32)
height = np.zeros((4 * T, 4 * T), np.float32)


def put(tile, rgb, h):
    tx, ty = tile % 4, tile // 4
    atlas[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T] = rgb
    height[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T] = h


def tint(base, var):
    return np.clip(np.asarray(base, np.float32)[None, None] * var[..., None], 0, 1)


yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)
grain = noise(T, 8, 5, 1)
fine = noise(T, 64, 3, 2)
# 0 nylon (Cordura): fine plain weave, soft mottling
w = weave(T, 5.0)
put(0, tint(lin((62, 62, 64)), .86 + .14 * grain + .05 * w), w * .35 + grain * .45)
# 1 hard polymer: smooth with a light speckle
sp = (noise(T, 160, 1, 3) > .78).astype(np.float32)
put(1, tint(lin((60, 60, 62)), .9 + .1 * grain - .05 * sp), grain * .25 + sp * .15)
# 2 boot leather: creases
cre = np.abs(np.sin((xx * .02 + noise(T, 6, 3, 4) * 9))) ** 8
put(2, tint(lin((56, 56, 57)), .84 + .16 * grain + .1 * cre), grain * .5 + cre * .6)
# 3 gloves: synthetic leather with seams
seam = ((np.abs((xx % 256) - 128) < 2) | (np.abs((yy % 340) - 170) < 2)).astype(np.float32)
put(3, tint(lin((56, 56, 58)), .86 + .14 * fine - .14 * seam), fine * .5 - seam * .8)
# 4 skin
put(4, tint(lin((222, 190, 162)), .92 + .08 * noise(T, 24, 4, 5)), noise(T, 48, 3, 6) * .3)
# 5 webbing straps: long weave lines
ws = (np.sin(yy * 2 * np.pi / 5.0) * .5 + .5) * .6 + (np.sin(xx * 2 * np.pi / 3.0) * .5 + .5) * .2
put(5, tint(lin((58, 58, 60)), .84 + .16 * ws * grain), ws * .7)
# 6 helmet: matte bump-coated shell, a touch lighter than the rest of the gear
put(6, tint(lin((74, 74, 76)), .9 + .1 * noise(T, 90, 2, 7)), noise(T, 120, 2, 8) * .6)
# 7 dark accents (mic, cup cushions, NVG recess, lace panel)
put(7, tint(lin((30, 30, 31)), .92 + .08 * grain), grain * .2)


# 8 face window: skin, eyes and brows painted in metric space (x -0.058..0.058 m, z 1.692..1.724 m) then
#   stretched onto the tile, which the face band's UVs span exactly
def face_tile():
    PPM = 9000  # px per metre in the metric canvas
    Wm, Hm = .116, .032
    W, H = int(Wm * PPM), int(Hm * PPM)
    ss = 3
    im = Image.new('RGB', (W * ss, H * ss), (222, 190, 162))
    d = ImageDraw.Draw(im)

    def P(x, z):  # metres -> canvas px
        return ((x + .058) * PPM * ss, (1.724 - z) * PPM * ss)

    # soft shading: darker at the window edges and under the brow
    arr = np.asarray(im, np.float32)
    gy, gx = np.mgrid[0:H * ss, 0:W * ss].astype(np.float32)
    ux, vz = gx / (W * ss), gy / (H * ss)
    shade = 1 - .22 * np.clip(np.abs(ux - .5) * 2 - .62, 0, 1) / .38 - .10 * np.clip(.25 - vz, 0, .25) / .25 \
        - .10 * np.clip(vz - .82, 0, .18) / .18
    nose = np.exp(-((ux - .5) / .05) ** 2) * np.clip(vz - .55, 0, .45) / .45
    arr = arr * (shade - .05 * nose)[..., None]
    im = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for sx in (-1, 1):
        cx, cz = sx * .0295, 1.7069
        ew, eh = .0140, .0062  # half sizes of the eye opening
        # almond eye: upper lid arc and lower lid arc
        up = [P(cx + ew * np.cos(t), cz + eh * np.sin(t) * (1.0 if np.sin(t) > 0 else .75)) for t in np.linspace(0, 2 * np.pi, 48)]
        d.polygon(up, fill=(236, 232, 226))
        r = .0078
        d.ellipse([P(cx - r, cz + r), P(cx + r, cz - r)], fill=(36, 26, 22))
        r2 = .0042
        d.ellipse([P(cx - r2, cz + r2), P(cx + r2, cz - r2)], fill=(10, 8, 7))
        hx = cx - .0022 * sx
        d.ellipse([P(hx - .0011, cz + .0029), P(hx + .0011, cz + .0007)], fill=(230, 226, 220))
        # upper lid line, heavier toward the outer corner
        lid = [P(cx + ew * np.cos(t), cz + eh * np.sin(t)) for t in np.linspace(0, np.pi, 24)]
        d.line(lid, fill=(40, 28, 24), width=int(.0013 * PPM * ss))
        # brow: thick inner end, tapering outward, inner end a little lower (sheet row 192-194)
        inner, outer = (sx * .0115, 1.7148), (sx * .0525, 1.7178)
        for k in range(24):
            t = k / 23
            x = inner[0] + (outer[0] - inner[0]) * t
            z = inner[1] + (outer[1] - inner[1]) * t + .0012 * np.sin(np.pi * t)
            th = .0034 * (1 - .25 * t)
            d.ellipse([P(x - .0022, z + th), P(x + .0022, z - th)], fill=(32, 24, 21))
    im = im.filter(ImageFilter.GaussianBlur(ss * .8)).resize((T, T), Image.LANCZOS)
    rgb = lin(np.asarray(im, np.float32))
    return rgb, noise(T, 32, 3, 9) * .15


put(8, *face_tile())
# 9 knee pad: polymer with a raised rim and four rivets (UVs span the pad)
k = np.full((T, T), .9, np.float32) + .1 * grain
hk = grain * .2
rim = np.clip(1 - np.minimum.reduce([xx, yy, T - xx, T - yy]) / 40, 0, 1)
hk += rim * .8
for u, v in ((.2, .21), (.8, .21), (.2, .79), (.8, .79)):
    dd = np.hypot(xx - u * T, yy - (1 - v) * T)
    k = np.where(dd < 26, 1.55, np.where(dd < 34, .55, k))
    hk += np.clip(1 - dd / 30, 0, 1) * 1.2
put(9, tint(lin((70, 70, 72)), k), hk)
# 10 buckles: light grey plastic
put(10, tint(lin((98, 98, 100)), .9 + .1 * grain), grain * .2)
# 11 boot sole: rubber with lugs along the lower edge (UVs span the sole's height and length)
s = np.full((T, T), .9, np.float32) + .1 * grain
hs = grain * .2
lug = ((yy > T * .62) & (((xx / T * 14) % 1) < .45)).astype(np.float32)
groove = (np.abs(yy - T * .45) < 10).astype(np.float32)
s = s - .45 * lug - .3 * groove
hs = hs - lug * 1.2 - groove * .8
put(11, tint(lin((60, 60, 61)), s), hs)
# 12 balaclava knit: fine vertical ribs
rib = np.sin(xx * 2 * np.pi / 6.0) * .5 + .5
put(12, tint(lin((46, 46, 48)), .88 + .08 * rib + .06 * grain), rib * .5 + grain * .3)
# 13 magazines: slightly lighter polymer with fine ribs
mr = (np.sin(yy * 2 * np.pi / 9.0) * .5 + .5)
put(13, tint(lin((76, 76, 78)), .9 + .06 * mr + .06 * grain), mr * .4 + grain * .2)
for t in (14, 15):
    put(t, tint(lin((60, 60, 62)), np.ones((T, T), np.float32)), np.zeros((T, T), np.float32))
srgb = np.clip(atlas, 0, 1) ** (1 / 2.2)
save('kit', (srgb * 255).astype(np.uint8), normal_from_height(height, 2.2))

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
