#!/usr/bin/env python3
"""Build the photoreal End Game foliage and weathering textures.

Foliage comes from CC0 Poly Haven scans (https://polyhaven.com/license), fetched
from Poly Haven's public file host and cached under $HOF_PH_CACHE (default: a
temp folder):

  fir_tree_01      twig atlas (diffuse + alpha)  -> fir branch sprays
  grass_medium_01  diffuse, dry diffuse, alpha    -> grass clumps
  island_tree_02   leaves atlas                   -> leaf clusters and ivy

The weathering maps are procedural (seeded noise), so they need no download.

Outputs in assets/textures/endgame/ (RGBA WebP, colour bled under the alpha so
mipmaps keep clean edges):

  fir_twigs_v350.webp  1024x1024, 2x2 cells, one spray per cell, base at the
                       bottom centre of the cell and tip at the top
  grass_v350.webp      768x384 clump, roots on the bottom edge
  grass_dry_v350.webp  768x384 dry clump
  leaves_v350.webp     1024x1024, 2x2 dense leaf clusters
  ivy_v350.webp        512x512 hanging ivy, tiles horizontally

and two Babylon detail maps (R albedo, B roughness, G/A a flat detail normal; 0.5 is neutral):

  wall_macro_v350.webp   one tile spans 6.4 m along a wall and 6.4 m up; the
                         lower half is the wall from the ground to 3.2 m: rain
                         streaks under the coping and splash dirt at the foot
  ground_macro_v350.webp 24 m tile: damp dark patches and dry pale ground

Run: python3 tools/build_endgame_photoreal_v350.py
"""
import math
import os
import random
import tempfile
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'textures', 'endgame')
CACHE = os.environ.get('HOF_PH_CACHE') or os.path.join(tempfile.gettempdir(), 'hof_polyhaven')
HOST = 'https://dl.polyhaven.org/file/ph-assets/Models'


def fetch(asset, name, fmt='jpg', res='2k'):
    os.makedirs(CACHE, exist_ok=True)
    file = f'{asset}_{name}_{res}.{fmt}'
    path = os.path.join(CACHE, file)
    if not os.path.exists(path):
        url = f'{HOST}/{fmt}/{res}/{asset}/{file}'
        req = urllib.request.Request(url, headers={'User-Agent': 'hof-asset-build'})
        with urllib.request.urlopen(req, timeout=120) as r, open(path + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(path + '.part', path)
    return path


def load_rgba(asset, diff='diff', alpha='alpha', res='2k'):
    rgb = np.asarray(Image.open(fetch(asset, diff, 'jpg', res)).convert('RGB')).astype(np.float32) / 255
    a = np.asarray(Image.open(fetch(asset, alpha, 'png', res))).astype(np.float32)
    if a.ndim == 3:
        a = a[..., 0]
    a /= max(a.max(), 1)
    return rgb, a


def bleed(rgb, a, thr=0.5):
    """Fill RGB under transparent pixels with the nearest opaque colour."""
    solid = a > thr
    if not solid.any():
        return rgb
    _, (iy, ix) = nd.distance_transform_edt(~solid, return_indices=True)
    out = rgb[iy, ix]
    return np.where(solid[..., None], rgb, out)


def to_image(rgb, a):
    rgb = bleed(rgb, a)
    arr = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    return Image.fromarray((arr * 255 + .5).astype(np.uint8), 'RGBA')


def main_part(a, close=8, keep=.04):
    """Keep the connected parts that belong to the main cut-out (drops stray atlas neighbours)."""
    lab, n = nd.label(nd.binary_dilation(a > .2, iterations=close))
    if n <= 1:
        return a
    sizes = nd.sum(np.ones_like(a), lab, range(1, n + 1))
    big = sizes.max()
    ok = np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v >= big * keep and v == big])
    return a * ok


def crop(rgb, a, box):
    x0, y0, x1, y1 = box
    return rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]


def fit_cell(rgb, a, size, pad=4, anchor='bottom'):
    """Scale a cut-out into a square cell, base on the bottom edge."""
    img = to_image(rgb, a)
    w, h = img.size
    s = min((size - 2 * pad) / w, (size - pad) / h)
    img = img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    cell = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    x = (size - img.width) // 2
    y = size - img.height if anchor == 'bottom' else (size - img.height) // 2
    cell.alpha_composite(img, (x, y))
    return cell


def save_webp(img, name, quality=86):
    # colour under alpha=0 is bled again after resampling so the WebP edges stay clean
    arr = np.asarray(img).astype(np.float32) / 255
    out = to_image(arr[..., :3], arr[..., 3])
    path = os.path.join(OUT, name)
    out.save(path, 'WEBP', quality=quality, method=6, alpha_quality=95, exact=False)
    print(f'{name:22s} {out.size[0]}x{out.size[1]}  {os.path.getsize(path) / 1024:.0f} KB')


def fir_twigs():
    rgb, a = load_rgba('fir_tree_01', 'twig_diff', 'twig_alpha')
    # four whole sprays of the scanned twig atlas, in atlas cell order 0..3
    boxes = [(616, 810, 1329, 1598), (1289, 917, 1970, 1659), (1327, 73, 1930, 765), (378, 86, 887, 647)]
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    for q, box in enumerate(boxes):
        c_rgb, c_a = crop(rgb, a, box)
        # a little extra coverage so the sprays do not thin out in the smaller mip levels
        c_a = np.clip(main_part(c_a) * 1.2, 0, 1)
        cell = fit_cell(c_rgb, c_a, 512)
        # cell q: u from (q%2)/2, v (bottom origin) from floor(q/2)/2
        atlas.alpha_composite(cell, ((q % 2) * 512, (1 - q // 2) * 512))
    save_webp(atlas, 'fir_twigs_v350.webp')


def grass():
    rgb, a = load_rgba('grass_medium_01', 'diff', 'alpha')
    dry = np.asarray(Image.open(fetch('grass_medium_01', 'dry_diff')).convert('RGB')).astype(np.float32) / 255
    # the two full clumps on the bottom of the scanned atlas, side by side, roots on the bottom edge
    # boxes stop on the root line: the scan's UV padding below it is cut away
    clumps = [(400, 1525, 1030, 1800), (485, 1815, 1025, 2003)]

    def sheet(src, name, tint):
        canvas = Image.new("RGBA", (768, 384), (0, 0, 0, 0))
        for i, box in enumerate(clumps):
            c_rgb, c_a = crop(src, a, box)
            c_rgb = c_rgb * np.array(tint, np.float32)
            img = to_image(c_rgb, np.clip(main_part(c_a, close=5) * 1.15, 0, 1))
            w, h = img.size
            s = (640 if i == 0 else 500) / w
            img = img.resize((round(w * s), round(h * s)), Image.LANCZOS)
            x = 0 if i == 0 else 768 - img.width
            paste(canvas, img, x, 384 - img.height)
        save_webp(canvas, name)

    # green scan pulled toward the olive of late-summer grass so it sits in the sunset grade
    sheet(rgb, 'grass_v350.webp', (1.02, 1.0, .86))
    sheet(dry, 'grass_dry_v350.webp', (1.0, .97, .9))


def scanned_leaves():
    rgb, a = load_rgba('island_tree_02', 'leaves_diff', 'leaves_alpha')
    boxes = [(31, 39, 300, 1048), (335, 39, 693, 806), (737, 61, 991, 743), (1057, 99, 1332, 746),
             (1419, 39, 1673, 850), (442, 1178, 729, 2048), (33, 1287, 375, 2048), (863, 1232, 1152, 2048)]
    leaves = []
    for box in boxes:
        c_rgb, c_a = crop(rgb, a, box)
        img = to_image(c_rgb, c_a)
        bb = img.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        leaves.append(img.crop(bb))
    return leaves


def paste(dst, src, x, y):
    """alpha_composite that clips a source hanging over any edge."""
    x0, y0 = max(0, -x), max(0, -y)
    x1, y1 = min(src.width, dst.width - x), min(src.height, dst.height - y)
    if x1 <= x0 or y1 <= y0:
        return
    dst.alpha_composite(src.crop((x0, y0, x1, y1)), (x + x0, y + y0))


def shade(img, k):
    rgb = ImageEnhance.Brightness(img.convert('RGB')).enhance(k)
    out = rgb.convert('RGBA')
    out.putalpha(img.getchannel('A'))
    return out


def leaf_cluster(leaves, size, rng):
    """A dense cluster of scanned leaves radiating from the centre, darker inside."""
    cell = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    cx = cy = size / 2
    items = []
    for _ in range(64):
        ang = rng.uniform(0, 2 * math.pi)
        r = size * .34 * math.sqrt(rng.random())
        x, y = cx + math.cos(ang) * r, cy + math.sin(ang) * r * .9
        # leaves point away from the cluster centre with some scatter
        rot = -math.degrees(ang) - 90 + rng.uniform(-80, 80)
        length = size * rng.uniform(.16, .25)
        depth = r / (size * .34)
        items.append((depth + rng.uniform(-.25, .25), x, y, rot, length, depth))
    items.sort(key=lambda t: t[0])
    for _, x, y, rot, length, depth in items:
        leaf = rng.choice(leaves)
        s = length / leaf.height
        lf = leaf.resize((max(2, round(leaf.width * s)), max(2, round(leaf.height * s))), Image.LANCZOS)
        lf = lf.rotate(rot, resample=Image.BICUBIC, expand=True)
        lf = shade(lf, .62 + .5 * depth + rng.uniform(-.08, .08))
        paste(cell, lf, round(x - lf.width / 2), round(y - lf.height / 2))
    return cell


def leaves_atlas(leaves):
    rng = random.Random(350)
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    for q in range(4):
        atlas.alpha_composite(leaf_cluster(leaves, 512, rng), ((q % 2) * 512, (q // 2) * 512))
    save_webp(atlas, 'leaves_v350.webp')


def ivy(leaves):
    """Hanging ivy: thin vines from the top edge with small scanned leaves; wraps left-right."""
    W = H = 512
    rng = random.Random(77)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    vines = []
    for i in range(9):
        x = (i + rng.uniform(-.3, .3)) * W / 9
        length = H * rng.uniform(.55, 1.0)
        pts = []
        for k in range(41):
            t = k / 40
            pts.append((x + math.sin(t * 2.3 + i * 1.7) * 7 + math.sin(t * 7.9 + i) * 2 + t * 10 * math.sin(i * 2.9), t * length))
        vines.append(pts)
    draw_layers = []
    for pts in vines:
        for dx in (-W, 0, W):
            draw_layers.append([(px + dx, py) for px, py in pts])
    d = ImageDraw.Draw(img)
    for pts in draw_layers:
        d.line(pts, fill=(64, 52, 36, 235), width=3)
    small = [lf for lf in leaves]
    items = []
    for pts in vines:
        for k in range(2, len(pts), 2):
            px, py = pts[k]
            t = py / H
            if rng.random() < .25 + .35 * t:
                continue
            side = -1 if k % 4 else 1
            rot = side * rng.uniform(40, 80) + rng.uniform(-15, 15)
            length = rng.uniform(26, 44) * (1.1 - .35 * t)
            items.append((rng.random(), px, py, rot, length, t))
    # extra canopy along the top where ivy spills over the wall coping
    for _ in range(70):
        px, py = rng.uniform(0, W), rng.uniform(0, H * .22)
        items.append((rng.random(), px, py, rng.uniform(-180, 180), rng.uniform(30, 46), 0))
    items.sort()
    for _, px, py, rot, length, t in items:
        leaf = rng.choice(small)
        s = length / leaf.height
        lf = leaf.resize((max(2, round(leaf.width * s)), max(2, round(leaf.height * s))), Image.LANCZOS)
        lf = lf.rotate(rot + 180, resample=Image.BICUBIC, expand=True)
        lf = shade(lf, rng.uniform(.62, 1.0) * (1 - .15 * t))
        for dx in (-W, 0, W):
            paste(img, lf, round(px + dx - lf.width / 2), round(py - lf.height / 2))
    save_webp(img, 'ivy_v350.webp')


def periodic_noise(n, scale, seed, octaves=4, falloff=.55):
    """Tileable fractal noise in [-1, 1] built from random Fourier phases."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f, f)
    k = np.hypot(fx, fy)
    out = np.zeros((n, n))
    for o in range(octaves):
        band = scale * 2 ** o
        amp = falloff ** o
        spec = np.exp(-((k - band) / (band * .6)) ** 2) * (rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n)))
        layer = np.real(np.fft.ifft2(spec))
        out += amp * layer / (np.abs(layer).max() + 1e-9)
    return out / (np.abs(out).max() + 1e-9)


def save_detail(albedo, rough, name):
    """Babylon detail map: R albedo, B roughness; G and A carry the detail normal's y and x, kept flat at 0.5
    (the shader rebuilds z from them, so an opaque A=1 would tip every normal sideways)."""
    flat = np.full_like(albedo, .5)
    rgba = np.dstack([albedo, flat, rough, flat])
    img = Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    path = os.path.join(OUT, name)
    img.save(path, 'WEBP', quality=90, method=6, alpha_quality=100, exact=True)
    print(f'{name:22s} {img.size[0]}x{img.size[1]}  {os.path.getsize(path) / 1024:.0f} KB')


def wall_macro():
    n = 512
    rng = np.random.default_rng(350)
    # image row 0 is the top of the texture; v (bottom origin) = 1 - row/n; wall height y = v * 6.4 m
    y = (1 - (np.arange(n) + .5) / n)[:, None] * 6.4 * np.ones((1, n))
    x = (np.arange(n) / n * 6.4)[None, :] * np.ones((n, 1))
    blot = periodic_noise(n, 3, 1, octaves=4)
    albedo = .5 + .07 * blot
    rough = .5 + .04 * blot
    # rain streaks running down from the coping (3.2 m), each a soft vertical band that fades with length
    streak = np.zeros((n, n))
    for _ in range(70):
        cx = rng.uniform(0, 6.4)
        width = rng.uniform(.04, .32)
        length = rng.uniform(.5, 2.3)
        depth = rng.uniform(.4, 1.0)
        wob = rng.uniform(0, 6.28)
        dx = (x - cx - .03 * np.sin(y * 2.1 + wob) + 3.2) % 6.4 - 3.2
        band = np.exp(-(dx / width) ** 2)
        top = 3.2
        fall = np.clip((y - (top - length)) / length, 0, 1) ** .8 * (y <= top + .02)
        streak = np.maximum(streak, band * fall * depth)
    streak *= .75 + .25 * periodic_noise(n, 24, 2, octaves=2)
    albedo -= .25 * streak
    rough -= .05 * streak
    # splash dirt and damp rising from the ground, ragged on top
    edge = .55 + .18 * periodic_noise(n, 6, 3, octaves=3)
    foot = np.clip(1 - y / edge, 0, 1) ** 1.4 * (y < 3.2)
    albedo -= .2 * foot * (.8 + .2 * periodic_noise(n, 30, 4, octaves=2))
    rough += .05 * foot
    # a little sun bleaching in the middle of the wall
    albedo += .03 * np.clip(1 - np.abs(y - 1.9) / 1.0, 0, 1) * (y < 3.2)
    save_detail(albedo, rough, 'wall_macro_v350.webp')


def ground_macro():
    n = 512
    low = periodic_noise(n, 2, 11, octaves=3)
    mid = periodic_noise(n, 9, 12, octaves=3)
    damp = np.clip((low - .1) * 2.2, 0, 1)
    dry = np.clip((-low - .25) * 2.5, 0, 1)
    albedo = .5 - .17 * damp + .09 * dry + .05 * mid
    rough = .5 - .1 * damp + .04 * dry
    save_detail(albedo, rough, 'ground_macro_v350.webp')


def main():
    wall_macro()
    ground_macro()
    fir_twigs()
    grass()
    leaves = scanned_leaves()
    leaves_atlas(leaves)
    ivy(leaves)


if __name__ == '__main__':
    main()
