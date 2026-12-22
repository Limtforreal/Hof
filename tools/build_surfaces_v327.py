#!/usr/bin/env python3
"""Real surfaces with height for both maps (v327), from CC0 Poly Haven scans.

  height  : rewrites the 2K/4K normal maps of endgame4k/ and harbor4k/ with the scan's displacement in alpha,
            which Ultra and Epic use for parallax occlusion.
  cargo   : Harbor container sides from the rusty_painted_metal scan (real corrugated, painted, rusted steel) in the
            four game colours. The small JPGs carry the light of the ribs, for the tiers without normal maps.
  doors   : keeps the painted doors and rebuilds their height from their own normal map.
  turf    : the moss, grass and litter layer that is blended over End Game's mud (height in alpha).

Run: python3 tools/build_surfaces_v327.py [height] [cargo] [doors] [turf]
"""
import sys

import cv2
import numpy as np
from PIL import Image

import build_map_textures_4k_v410 as base

TEX = base.TEX + '/'
KINDS = {'red': '#a8362b', 'blue': '#42597f', 'green': '#4e6438', 'dark': '#544c55'}
G = 2.2


def scan(asset, kind, size=None):
    a = np.asarray(Image.open(base.fetch(asset, kind)))
    a = a.astype(np.float32) / (65535 if a.dtype == np.uint16 or a.max() > 255 else 255)
    if size:
        a = cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA)
    return a


def height(asset, size):
    h = scan(asset, 'disp', size)
    # The normals carry the grain; a smooth height marches cleaner and packs to half the size.
    h = cv2.GaussianBlur(h if h.ndim == 2 else h[..., 0], (0, 0), 1.6 * size / 2048)
    lo, hi = np.percentile(h, (.3, 99.7))
    return np.clip((h - lo) / (hi - lo), 0, 1)


def u8(a):
    return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)


def webp(rgb, path, quality=88, alpha=None):
    a = rgb if alpha is None else np.dstack([rgb, alpha // 4 * 4 + 3])
    # exact: colour under a low height must survive. 64 levels are half a millimetre each and pack far smaller.
    Image.fromarray(a).save(TEX + path, 'WEBP', quality=quality, method=4, exact=True)
    print(path)


def heights(part=0, parts=1):
    for key, out, asset, *_ in base.SURFACES[part::parts]:
        if key in ('tarp', 'bark'):
            continue
        n = scan(asset, 'nor_gl')
        h = height(asset, 2048)
        for size in (4096, 2048):
            nn = n if size == 4096 else cv2.resize(n, (size, size), interpolation=cv2.INTER_AREA)
            webp(u8(nn), f'{out}/{key}_n_{size}.webp', 88, u8(cv2.resize(h, (size, size), interpolation=cv2.INTER_CUBIC)))


def variants(a, normal=False):
    """Four copies of the scan side by side that do not read as a repeat: as is, mirrored, shifted three ribs, both."""
    def mirror(x):
        x = x[:, ::-1].copy()
        if normal:
            x[..., 0] = 1 - x[..., 0]
        return x
    shift = np.roll(a, a.shape[1] * 3 // 8, 1)
    return np.concatenate([a, mirror(a), shift, mirror(shift)], 1)


def frame_shape(w, h):
    """1 on the rails, posts and corner castings of the painted sides, 0 on the corrugated panel."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    ex, ey = np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h
    soft = lambda d: np.clip(d * h / 6 + .5, 0, 1)
    post = soft((.0235 - ex) * w / h)
    return np.maximum(post, soft(np.where(y < h / 2, .054, .050) - ey)).astype(np.float32)


def cargo():
    W, H = 4096, 2048
    top, bottom = 108, 100
    panel = H - top - bottom
    fit = lambda a: cv2.copyMakeBorder(cv2.resize(a, (1024, panel), interpolation=cv2.INTER_AREA), top, bottom, 0, 0, cv2.BORDER_REFLECT)
    d = variants(fit(scan('rusty_painted_metal', 'diff'))) ** G
    n = variants(fit(scan('rusty_painted_metal', 'nor_gl')), True)
    a = variants(fit(scan('rusty_painted_metal', 'arm')))
    h = variants(fit(height('rusty_painted_metal', 2048)))
    rust = np.tile(scan('rusty_metal_02', 'diff', 2048), (1, 2, 1)) ** G
    frame = frame_shape(W, H)
    # Where the scan shows its own red paint it is repainted; grime, bare rust and holes stay as photographed.
    ref = np.median(d.reshape(-1, 3)[::97], 0)
    lum = d.mean(-1)
    red = d[..., 0] / (d.sum(-1) + 1e-4)
    paint = np.clip((red - .47) / .10, 0, 1) * np.clip((lum - ref.mean() * .28) / (ref.mean() * .3), 0, 1)
    paint = cv2.GaussianBlur(paint, (0, 0), 1.2)
    # Rusted steel is worst in one copy of the scan, so the sides do not repeat.
    x = np.linspace(0, 4, W, dtype=np.float32)
    dirt = np.interp(x, [0, .9, 1.1, 1.9, 2.1, 2.9, 3.1, 4], [1, 1, .35, .35, .8, .8, .5, .5]).astype(np.float32)[None]
    paint = 1 - (1 - paint) * dirt
    tone = np.clip(lum / ref.mean(), .5, 1.6) ** 1.25 * (.72 + .5 * cv2.GaussianBlur(rust.mean(-1), (0, 0), 1.5) / rust.mean())
    # Pinhole rust from a second scan, thickest along the bottom edge.
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    spot = np.clip((rust[..., 0] - rust[..., 2] * 2.6) * 4 - 1.62 + 1.4 * y ** 6 + .5 * (1 - y) ** 9, 0, 1)
    # Paint rubbed off the crests of the ribs down to bright primer.
    crest = np.clip((cv2.GaussianBlur(h, (0, 0), 3) - .62) * 4, 0, 1)
    grit = np.roll(rust.mean(-1), 700, 1)
    rub = np.clip((grit / cv2.GaussianBlur(grit, (0, 0), 24) - 1.10) * 5, 0, 1) * crest
    # The painted frame stays; only the panel between its rails is replaced.
    old = {k: np.asarray(Image.open(TEX + f'harbor4k/{k}_4096.webp').convert('RGB')).astype(np.float32) / 255 for k in KINDS}
    dark = cv2.GaussianBlur(old['red'].max(-1), (0, 0), 3)
    ph = (h * (1 - frame) + frame * np.clip(dark * 3 - .15, 0, 1)).astype(np.float32)
    under = cv2.GaussianBlur(np.roll(frame, 34, 0), (0, 0), 22) * (1 - frame)
    shade = (.5 + .5 * cv2.GaussianBlur(h, (0, 0), 6)) * (1 - .6 * under)
    oldn = np.asarray(Image.open(TEX + 'harbor4k/red_n_4096.webp').convert('RGB')).astype(np.float32) / 127.5 - 1
    gx = cv2.Sobel(cv2.GaussianBlur(ph, (0, 0), 2), cv2.CV_32F, 1, 0) * 1.1
    gy = cv2.Sobel(cv2.GaussianBlur(ph, (0, 0), 2), cv2.CV_32F, 0, 1) * 1.1
    f3 = frame[..., None]
    rim = np.clip(cv2.GaussianBlur(frame, (0, 0), 6) * 2, 0, 1)[..., None] * (1 - f3)
    nv = (n * 2 - 1) * (1 - f3) + oldn * f3 + np.dstack([-gx, gy, 0 * gx]) * np.maximum(rim, f3)
    nv = (nv / np.linalg.norm(nv, axis=-1, keepdims=True)).astype(np.float32)
    # Low tiers have no normal maps and flat baked light: their ribs are lit from the upper left in the picture.
    lit = np.clip(.04 + 1.32 * (nv @ np.float32([-.68, .25, .69])), .16, 1.5) * (.66 + .34 * h) * (1 - frame) + frame
    for kind, colour in KINDS.items():
        c = np.float32([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** G
        side = (c * tone[..., None]) * paint[..., None] + d * (1 - paint[..., None])
        side = side * (1 - .4 * rub[..., None]) + .30 * .4 * rub[..., None]
        side = side * (1 - .85 * spot[..., None]) + np.float32([.105, .040, .018]) * (.5 + 1.4 * rust[..., :1]) * .85 * spot[..., None]
        out = side * shade[..., None]
        keep = old[kind] ** G * f3
        # Night lamps rarely rake the ribs, so most of their light and shade is in the paint here too.
        hi = u8((out * (.3 + .7 * lit[..., None]) * (1 - f3) + keep) ** (1 / G))
        webp(hi, f'harbor4k/{kind}_4096.webp', 86)
        webp(cv2.resize(hi, (2048, 1024), interpolation=cv2.INTER_AREA), f'harbor4k/{kind}_2048.webp', 86)
        lo = u8((out * lit[..., None] * (1 - f3) + keep) ** (1 / G))
        for size in (1024, 512, 256):
            Image.fromarray(cv2.resize(lo, (size * 2, size), interpolation=cv2.INTER_AREA)).save(TEX + f'hof175/{kind}_{size}.jpg', quality=88 if size > 256 else 82)
    a[..., 1] = np.clip(a[..., 1] - .10 * paint + .1 * spot, 0, 1) * (1 - frame) + .72 * frame
    a[..., 0] = np.clip(.45 + .55 * shade, 0, 1)
    a[..., 2] = 0
    nn, orm = u8(nv * .5 + .5), u8(a)
    webp(nn, 'harbor4k/red_n_4096.webp', 88, u8(ph))
    webp(cv2.resize(nn, (2048, 1024), interpolation=cv2.INTER_AREA), 'harbor4k/red_n_2048.webp', 88, u8(cv2.resize(ph, (2048, 1024), interpolation=cv2.INTER_AREA)))
    webp(cv2.resize(orm, (2048, 1024), interpolation=cv2.INTER_AREA), 'harbor4k/red_orm_2048.webp', 86)
    for size in (1024, 512):
        for name, m in (('normal', nn), ('mr', orm)):
            Image.fromarray(cv2.resize(m, (size * 2, size), interpolation=cv2.INTER_AREA)).save(TEX + f'hof175/red_{name}_{size}.jpg', quality=88)


def doors():
    for size in (4096, 2048):
        path = f'harbor4k/door_n_{size}.webp'
        n = np.asarray(Image.open(TEX + path).convert('RGB'))
        v = cv2.resize(n, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 127.5 - 1
        # Frankot-Chellappa: the height whose slopes fit the normals best.
        p, q = -v[..., 0] / np.maximum(v[..., 2], .2), v[..., 1] / np.maximum(v[..., 2], .2)
        fx, fy = np.meshgrid(np.fft.fftfreq(1024) * 2 * np.pi, np.fft.fftfreq(1024) * 2 * np.pi)
        den = fx ** 2 + fy ** 2 + 2e-4
        h = np.real(np.fft.ifft2((-1j * fx * np.fft.fft2(p) - 1j * fy * np.fft.fft2(q)) / den))
        lo, hi = np.percentile(h, (1, 99.5))
        webp(n, path, 88, u8(cv2.resize(np.clip((h - lo) / (hi - lo), 0, 1).astype(np.float32), (size, size), interpolation=cv2.INTER_CUBIC)))


def turf():
    a = 'forrest_ground_01'
    c, h, n, ao = scan(a, 'diff', 2048) ** G, height(a, 2048), scan(a, 'nor_gl', 2048), scan(a, 'arm', 2048)[..., 0]
    # Late-summer grass as deep as the mud beside it: litter browner, moss greener, and the hollows keep their shade.
    green = np.clip((c[..., 1] - c[..., 0]) * 14 + .45, 0, 1)[..., None]
    c = c * (np.float32([.50, .56, .30]) * green + np.float32([.56, .43, .30]) * (1 - green))
    c = c * ((.45 + .95 * h) * (.5 + .5 * ao))[..., None]
    c = u8(c ** (1 / G))
    webp(c, 'endgame4k/turf_2048.webp', 88, u8(h))
    webp(u8(n), 'endgame4k/turf_n_2048.webp', 88)
    for size in (1024, 512):
        webp(cv2.resize(c, (size, size), interpolation=cv2.INTER_AREA), f'endgame/turf_v327_{size}.webp', 84, u8(cv2.resize(h, (size, size), interpolation=cv2.INTER_AREA)))


if __name__ == '__main__':
    todo = {'height': heights, 'cargo': cargo, 'doors': doors, 'turf': turf}
    for name in sys.argv[1:] or todo:
        todo[name]()
