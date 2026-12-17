#!/usr/bin/env python3
"""Build the 4K / 2K map surface textures from CC0 Poly Haven scans.

Every source is a Poly Haven texture (https://polyhaven.com/license, CC0), fetched
from Poly Haven's public file host at 4K and cached under $HOF_PH_CACHE (default:
a temp folder). Each set has a diffuse, an OpenGL normal and an AO/Rough/Metal map
(R=AO, G=roughness, B=metal: the same layout the game's ORM maps use).

The End Game and Harbor 512/1024 maps already come from most of these scans. So the
new maps keep the map's look: diffuse and ORM are histogram-matched per channel to
the existing 1024 map (the same tint and roughness remap), and only the resolution
changes. Normals are Poly Haven's OpenGL normals as they are.

Outputs (WebP):
  <dir>/<key>_4096.webp    albedo, 4096
  <dir>/<key>_n_4096.webp  normal, 4096
  <dir>/<key>_2048.webp    albedo, 2048
  <dir>/<key>_n_2048.webp  normal, 2048
  <dir>/<key>_orm_2048.webp AO/rough/metal, 2048 (both tiers)

Containers (Harbor): the painted container sides and doors are the game's own art,
not scans. Their 4K maps are the existing 2048x1024 / 1024 maps upscaled with
Lanczos, with the fine grain of Poly Haven rusty_painted_metal (4K) added as a
high-pass on top, so the extra resolution carries real paint and rust detail.

Run: python3 tools/build_map_textures_4k_v410.py [key ...]
"""
import os
import sys
import tempfile
import urllib.request

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'assets', 'textures')
CACHE = os.environ.get('HOF_PH_CACHE') or os.path.join(tempfile.gettempdir(), 'hof_polyhaven')
HOST = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg'

# key, output dir, Poly Haven asset, reference albedo, reference ORM (None = keep source levels)
SURFACES = [
    ('plaster', 'endgame4k', 'damaged_plaster', 'endgame/plaster_1024.jpg', 'endgame/plaster_orm_1024.jpg'),
    ('wall', 'endgame4k', 'concrete_wall_008', 'endgame/wall_1024.jpg', 'endgame/wall_orm_1024.jpg'),
    ('slab', 'endgame4k', 'concrete_floor_damaged_01', 'endgame/slab_1024.jpg', 'endgame/slab_orm_1024.jpg'),
    ('planks', 'endgame4k', 'old_planks_02', 'endgame/planks_1024.jpg', 'endgame/planks_orm_1024.jpg'),
    ('wood', 'endgame4k', 'weathered_brown_planks', 'endgame/wood_1024.jpg', 'endgame/wood_orm_1024.jpg'),
    ('tin', 'endgame4k', 'worn_corrugated_iron', 'endgame/tin_1024.jpg', 'endgame/tin_orm_1024.jpg'),
    ('ground', 'endgame4k', 'brown_mud_dry', 'endgame/ground_1024.jpg', 'endgame/ground_orm_1024.jpg'),
    ('bark', 'endgame4k', 'bark_brown_02', 'endgame/bark_512.jpg', 'endgame/bark_orm_512.jpg'),
    ('tarp', 'endgame4k', 'rough_linen', 'endgame/tarp.jpg', None),
    ('asphalt', 'harbor4k', 'asphalt_02', 'harbor3/asphalt_1024.jpg', 'harbor3/asphalt_orm_1024.jpg'),
    ('concrete', 'harbor4k', 'concrete_wall_004', 'hof175/concrete_1024.jpg', 'hof175/concrete_mr_1024.jpg'),
    ('wood', 'harbor4k', 'weathered_brown_planks', 'hof175/wood_1024.jpg', 'hof175/wood_mr_1024.jpg'),
]
# Harbor painted art: key -> (albedo source, normal source, ORM source)
CONTAINERS = {
    'red': ('hof175/red_1024.jpg', 'hof175/red_normal_1024.jpg', 'hof175/red_mr_1024.jpg'),
    'blue': ('hof175/blue_1024.jpg', None, None),
    'green': ('hof175/green_1024.jpg', None, None),
    'dark': ('hof175/dark_1024.jpg', None, None),
    'door': ('hof175/door_1024.jpg', 'hof175/door_normal_1024.jpg', 'hof175/door_mr_1024.jpg'),
    'door_red': ('hof175/door_red_1024.jpg', None, None),
    'door_green': ('hof175/door_green_1024.jpg', None, None),
    'door_dark': ('hof175/door_dark_1024.jpg', None, None),
}
GRAIN = 'rusty_painted_metal'


def fetch(asset, kind):
    os.makedirs(CACHE, exist_ok=True)
    name = f'{asset}_{kind}_4k.jpg'
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(f'{HOST}/4k/{asset}/{name}', headers={'User-Agent': 'hof-asset-build'})
        with urllib.request.urlopen(req, timeout=300) as r, open(path + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(path + '.part', path)
    return path


def rgb(path):
    return np.asarray(Image.open(path).convert('RGB'))


def match(src, ref):
    """Per-channel histogram match of src (uint8 HxWx3) to ref (uint8)."""
    out = np.empty_like(src)
    for c in range(3):
        s_hist = np.bincount(src[..., c].ravel(), minlength=256).astype(np.float64)
        r_hist = np.bincount(ref[..., c].ravel(), minlength=256).astype(np.float64)
        s_cdf = np.cumsum(s_hist) / s_hist.sum()
        r_cdf = np.cumsum(r_hist) / r_hist.sum()
        lut = np.clip(np.searchsorted(r_cdf, s_cdf), 0, 255).astype(np.uint8)
        out[..., c] = lut[src[..., c]]
    return out


def save(arr, rel, size, quality):
    path = os.path.join(TEX, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.fromarray(arr)
    if im.size != size:
        im = im.resize(size, Image.LANCZOS)
    im.save(path, 'WEBP', quality=quality, method=4)
    return path


def build_surface(key, out, asset, ref_albedo, ref_orm):
    d = rgb(fetch(asset, 'diff'))
    d = match(d, rgb(os.path.join(TEX, ref_albedo)))
    n = rgb(fetch(asset, 'nor_gl'))
    a = rgb(fetch(asset, 'arm'))
    if ref_orm and os.path.exists(os.path.join(TEX, ref_orm)):
        a = match(a, rgb(os.path.join(TEX, ref_orm)))
    for size in (4096, 2048):
        save(d, f'{out}/{key}_{size}.webp', (size, size), 86)
        save(n, f'{out}/{key}_n_{size}.webp', (size, size), 90)
    save(a, f'{out}/{key}_orm_2048.webp', (2048, 2048), 86)
    print('surface', out, key, '<-', asset)


def grain():
    g = rgb(fetch(GRAIN, 'diff')).astype(np.float32).mean(2)
    blur = np.asarray(Image.fromarray(g.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32)
    hp = (g - blur) / 255.0  # fine paint chips, pits and rust speckle, zero mean
    n = rgb(fetch(GRAIN, 'nor_gl')).astype(np.float32) / 127.5 - 1
    return hp, n


def tile_to(arr, w, h):
    reps = (int(np.ceil(h / arr.shape[0])), int(np.ceil(w / arr.shape[1]))) + ((1,) if arr.ndim == 3 else ())
    return np.tile(arr, reps)[:h, :w]


def build_container(key, albedo, normal, orm, g):
    hp, gn = g
    src = Image.open(os.path.join(TEX, albedo)).convert('RGB')
    w, h = src.size[0] * 2, src.size[1] * 2
    if src.size[0] == src.size[1]:
        w = h = 4096
    up = np.asarray(src.resize((w, h), Image.LANCZOS), np.float32)
    detail = tile_to(hp, w, h)[..., None]
    lum = up.mean(2, keepdims=True) / 255.0
    up = np.clip(up * (1 + 0.55 * detail) + 255 * 0.10 * detail * (1 - lum), 0, 255).astype(np.uint8)
    save(up, f'harbor4k/{key}_4096.webp', (w, h), 86)
    save(up, f'harbor4k/{key}_2048.webp', (w // 2, h // 2), 86)
    if normal:
        nb = np.asarray(Image.open(os.path.join(TEX, normal)).convert('RGB').resize((w, h), Image.LANCZOS), np.float32) / 127.5 - 1
        dn = tile_to(gn, w, h)
        # Whiteout blend of the fine metal normal over the painted panel normal.
        x = nb[..., 0] + dn[..., 0] * 0.6
        y = nb[..., 1] + dn[..., 1] * 0.6
        z = nb[..., 2] * dn[..., 2]
        l = np.sqrt(x * x + y * y + z * z) + 1e-6
        nn = np.stack([x / l, y / l, z / l], -1)
        nn = ((nn + 1) * 127.5).clip(0, 255).astype(np.uint8)
        save(nn, f'harbor4k/{key}_n_4096.webp', (w, h), 90)
        save(nn, f'harbor4k/{key}_n_2048.webp', (w // 2, h // 2), 90)
    if orm:
        o = Image.open(os.path.join(TEX, orm)).convert('RGB')
        save(np.asarray(o.resize((w // 2, h // 2), Image.LANCZOS)), f'harbor4k/{key}_orm_2048.webp', (w // 2, h // 2), 86)
    print('container', key, (w, h))


def main(only):
    for key, out, asset, ra, ro in SURFACES:
        if not only or key in only or f'{out}/{key}' in only:
            build_surface(key, out, asset, ra, ro)
    if not only or any(k in CONTAINERS for k in only):
        g = grain()
        for key, (a, n, o) in CONTAINERS.items():
            if not only or key in only:
                build_container(key, a, n, o, g)


if __name__ == '__main__':
    main(set(sys.argv[1:]))
