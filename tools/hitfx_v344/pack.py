"""Adds the dust to the Blender pictures and lays out the game's sheets (original work).

    python3 tools/hitfx_v344/pack.py <work dir> [preview.png]

hit_v344.webp / _hi / _lo: 8 rows of 16 moments. Sparks: R streaks, G glow round them, B heat. The rest: R sun, G open sky
(square roots), B wet shine; A cover. marks_v344.webp: 4 x 2 bullet marks, how much the hit darkens or lightens what is
there (half is no change). tracer_v344.webp: R core, G flame, B smoke."""
import os, sys
import numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); WORK = os.path.abspath(sys.argv[1]); PX, FRAMES = 256, 16
# solid parts, dust volume, how much dust
ROWS = [('spark_f', None, 0), ('spark_s', None, 0), ('wall_f', 'wall', .62), ('wall_s', 'wall', .62), ('wood_f', 'wall', .24), ('dirt_s', 'dirt', .8), ('flesh_f', 'wall', .26), ('water_s', 'dirt', .16)]
soft = lambda t: .62 * np.exp(-t) + .26 * np.exp(-t * .32) + .12 * np.exp(-t * .09)      # light that bounced inside still gets through

def march(v, to, steps, length, step):
    g = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in v.shape], indexing='ij')); d = (np.array(to) / np.linalg.norm(to)).astype(np.float32).reshape(3, 1, 1, 1); tau = np.zeros_like(v); prev = 0.
    for i in range(steps): t = length * ((i + 1) / steps) ** 1.5; tau += map_coordinates(v, g + d * ((t + prev) / 2 / step), order=1, mode='constant') * (t - prev); prev = t
    return tau

def cloud(kind, i, amount, front):
    v = np.load(f'{WORK}/{kind}{i:02d}.npy').astype(np.float32) * amount; H = {'wall': 1.25, 'dirt': 1.5}[kind] / v.shape[0]
    v = v.transpose(2, 1, 0)[:, :, ::-1] if front else v[::-1]                        # [down, right, away from the camera]
    if front: v = v[::-1]
    small = zoom(v, .5, order=1); h = H * v.shape[0] / small.shape[0]
    sun = soft(march(small, (-.62, -.62, -.55), 14, .55, h)); sky = np.mean([soft(march(small, d, 6, .35, h) * .8) for d in ((-1, 0, 0), (0, 0, -1), (0, 1, -.6), (0, -1, -.6), (.8, 0, -.6))], 0)
    up = np.array(v.shape) / np.array(small.shape); sun, sky = (np.clip(zoom(a, up, order=1), 0, 1) for a in (sun, sky)); T = np.ones(v.shape[:2], np.float32); img = np.zeros(v.shape[:2] + (2,), np.float32)
    for z in range(v.shape[2]): o = 1 - np.exp(-v[:, :, z] * H); w = T * o; img[..., 0] += w * sun[:, :, z]; img[..., 1] += w * sky[:, :, z]; T *= 1 - o
    k = PX / v.shape[0]; return zoom(img, (k, k, 1), order=1).clip(0), zoom(1 - T, k, order=1).clip(0, 1)

def cell(job):
    r, i = job; name, dust, amount = ROWS[r]; a = np.load(f'{WORK}/{name}{i:02d}.npy').astype(np.float32)
    if dust is None:
        s = a[..., 0]; heat = a[..., 1]; w = gaussian_filter(a[..., 3], 5) + 1e-4; glow = gaussian_filter(s, 3) * 1.3 + gaussian_filter(s, 11) * 2.6 + gaussian_filter(s, 28) * 2.2
        return np.dstack([np.minimum(1, s ** .7), np.minimum(1, glow) ** .6, np.minimum(1, gaussian_filter(heat, 5) / w), np.ones_like(s)])
    c = a[..., 3]; light = np.dstack([a[..., 0] * .62, a[..., 1] * 1.0]); wet = np.zeros_like(c)
    if name in ('flesh_f', 'water_s'): wet = np.clip(a[..., 0] - .95, 0, 2.) * .8; light[..., 0] = np.minimum(light[..., 0], .75)
    d, dc = cloud(dust, i, amount, name[-1] == 'f'); half = 1 - (1 - dc) ** .3; share = (half / np.maximum(dc, 1e-4))[..., None]          # most of the dust is behind the bits
    rgb = d * share + (1 - half)[..., None] * (light + (1 - c)[..., None] * d * (1 - (1 - dc) ** .7)[..., None] / np.maximum(dc, 1e-4)[..., None]); cov = half + (1 - half) * (c + (1 - c) * (1 - (1 - dc) ** .7))
    w = gaussian_filter(cov, 4) + 1e-4; own = rgb / np.maximum(cov, 1e-3)[..., None]
    out = np.dstack([np.where(cov > .08, own[..., k], gaussian_filter(rgb[..., k], 4) / w) for k in range(2)] + [wet * (1 - half), cov]); out[..., :2] = np.sqrt(np.clip(out[..., :2] * 1.25, 0, 1)); return out.clip(0, 1)

def main():
    with Pool(4) as pool: cells = pool.map(cell, [(r, i) for r in range(len(ROWS)) for i in range(FRAMES)], 4)
    ramp = np.minimum(1, np.minimum(np.arange(PX), PX - 1 - np.arange(PX)) / 14); edge = np.minimum.outer(ramp, ramp)
    foot = edge.copy(); foot[PX // 2:] = np.minimum(1, ramp)[None]; sheet = np.zeros((len(ROWS) * PX, FRAMES * PX, 4), np.float32)
    for n, c in enumerate(cells):
        r, i = divmod(n, FRAMES); e = foot if ROWS[r][0].endswith('_s') else edge
        if ROWS[r][1] is None: c[..., :2] *= e[..., None]
        else: c[..., 3] *= e
        sheet[r * PX:(r + 1) * PX, i * PX:(i + 1) * PX] = c
    out = f'{ROOT}/assets/textures/'
    for tag, px, q in (('_hi', 192, 84), ('', 128, 84), ('_lo', 64, 80)):
        im = np.dstack([np.asarray(Image.fromarray(sheet[..., k]).resize((FRAMES * px, len(ROWS) * px), Image.BOX if px * 2 <= PX else Image.LANCZOS)) for k in range(4)]); Image.fromarray((im * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{out}hit{tag}_v344.webp', quality=q, alpha_quality=88, method=6, exact=True)
    M = np.zeros((256, 512, 4), np.float32)
    for i in range(8):
        a = np.load(f'{WORK}/mark{i}.npy').astype(np.float32); v = a[..., 0] * .5 + a[..., 1] * .5; v = v / np.median(np.concatenate([v[:6].ravel(), v[-6:].ravel(), v[:, :6].ravel(), v[:, -6:].ravel()])); v = np.clip(v, 0, 4) ** (1 / 2.2)
        ax = np.linspace(-1, 1, PX); R = np.hypot(*np.meshgrid(ax, ax)); on = np.clip((1 - R) / .2, 0, 1); v = 1 + (v - 1) * on; s = np.asarray(Image.fromarray(v.clip(0, 2) / 2).resize((128, 128), Image.BOX)); y, x = divmod(i, 4); M[y * 128:y * 128 + 128, x * 128:x * 128 + 128] = np.dstack([s, s, s, np.ones_like(s)])
    Image.fromarray((M[..., :3] * 255 + .5).astype(np.uint8)).save(out + 'marks_v344.webp', quality=90, method=6)
    T = np.dstack([np.load(f'{WORK}/tracer{k}.npy').astype(np.float32)[..., 0] for k in range(3)]); print('tracer peaks', [round(float(T[..., k].max()), 2) for k in range(3)]); T = T / np.percentile(T.reshape(-1, 3), (99.6), axis=0); Image.fromarray((np.sqrt(T.clip(0, 1)) * 255).astype(np.uint8)).save(out + 'tracer_v344.webp', quality=88, method=6)
    if len(sys.argv) > 2:      # over a mid grey, in warm light
        show = sheet[::2, ::2]; bg = np.full(show.shape[:2] + (3,), .32); 
        for r, row in enumerate(ROWS):
            y = slice(r * 128, r * 128 + 128); c = show[y]; tint = {'wall': (.92, .84, .74), 'wood': (.85, .62, .40), 'dirt': (.52, .38, .27), 'fles': (.62, .035, .03), 'wate': (.75, .85, .95)}.get(row[0][:4], (1, 1, 1))
            if row[1] is None: h = c[..., 2]; hot = np.dstack([np.ones_like(h), .32 + .62 * h, .06 + .75 * h ** 3]); bg[y] = .08 + (c[..., :1] ** 1.2 * 1.5 + .0) * hot + (c[..., 1:2] ** 1.8 * .55) * np.array([1, .52, .18])
            else: lit = (c[..., :1] ** 2 * np.array([1.25, 1.05, .82]) + c[..., 1:2] ** 2 * np.array([.42, .46, .55])) * np.array(tint) + c[..., 2:3] * .8; bg[y] = bg[y] * (1 - c[..., 3:]) + np.sqrt(lit.clip(0, 1)) * c[..., 3:]
        Image.fromarray((bg.clip(0, 1) * 255).astype(np.uint8)).save(sys.argv[2])
    for f in ('hit_hi', 'hit', 'hit_lo', 'marks', 'tracer'): print(f, os.path.getsize(f'{out}{f}_v344.webp') // 1024, 'KB')

if __name__ == '__main__': main()
