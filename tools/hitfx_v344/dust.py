"""Dust thrown out by a bullet, as 16 small volumes for each kind of hit (original work, no source images).

    python3 tools/hitfx_v344/dust.py <work dir> [voxels per side]        about 1 min at 128

Clumps of dust leave the crater in uneven jets, the air stops them within a few centimetres, and they swell, drift and break
up. The surface is the floor of the box with its normal up; arrays are [up, right, deep], metres. sheet.py lights them."""
import os, sys
import numpy as np
from multiprocessing import Pool
from scipy.ndimage import gaussian_filter, map_coordinates

FRAMES = 16
KIND = {'wall': dict(size=1.25, life=1.05, reach=(.20, .74), lean=(.05, 1.42), jets=23, drag=12, fall=.05, swell=.068),
        'dirt': dict(size=1.50, life=1.10, reach=(.35, 1.30), lean=(.02, .62), jets=19, drag=5.5, fall=.12, swell=.074)}
clock = lambda life: life * ((np.arange(FRAMES) + .55) / FRAMES) ** 1.7            # dense at the start

def lumps(rng, n, octaves):
    """Folded noise that repeats at the edges: round lumps with sharp creases between them."""
    out = 0.
    for o in range(octaves):
        a = gaussian_filter(rng.standard_normal((n, n, n)).astype(np.float32), n / 13 / 2 ** o, mode='wrap'); out = out + np.abs(a / a.std()) * .56 ** o
    return (out - out.mean()) / out.std()

def frame(job):
    kind, n, N = job; k = KIND[kind]; rng = np.random.default_rng(len(kind) * 100 + 44); H = k['size'] / N; t = clock(k['life'])[n]; d = np.zeros((N, N, N), np.float32)
    noise = lumps(np.random.default_rng(7), 96, 4); slow = 1 - np.exp(-k['drag'] * t)
    for j in range(k['jets']):
        a = j * 2.39996 + rng.normal() * .4; lean = k['lean'][0] + (k['lean'][1] - k['lean'][0]) * rng.random() ** .8; reach = rng.uniform(*k['reach']) * (1 - .35 * (lean > 1.1)); fat = rng.uniform(.6, 1.3); bend = rng.normal(size=3) * .16
        for i in range(60):
            s = rng.random() ** .85; j3 = rng.normal(size=3) * (.022 + .035 * s); mass = rng.uniform(.5, 1.4) * (1.15 - .6 * s)
            v = np.array([np.cos(lean), np.sin(lean) * np.cos(a), np.sin(lean) * np.sin(a)]) + j3; far = reach * s * slow
            p = v * far + bend * far * s + np.array([.02, 0, 0]) + rng.normal(size=3) * .055 * np.sqrt(t) * np.array([.5, 1, 1]); p[0] += (.07 * np.sqrt(t) * rng.random() - k['fall'] * 4.9 * t * t * (.4 + s)); p[0] = max(p[0], .012)
            r = (.008 + .010 * s + k['swell'] * fat * (.45 + .75 * s) * t ** .55); mass *= (.03 / r) ** 1.8
            c = np.array([p[0] / H, (p[1] + k['size'] / 2) / H, (p[2] + k['size'] / 2) / H]) - .5; q = max(r / H, .75); lo = np.maximum(0, np.floor(c - 2.6 * q)).astype(int); hi = np.minimum(N, np.ceil(c + 2.6 * q) + 1).astype(int)
            if (hi <= lo).any(): continue
            e = [np.exp(-.5 * ((np.arange(lo[x], hi[x]) - c[x]) / q) ** 2) for x in range(3)]; d[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]] += (mass * np.einsum('i,j,k->ijk', *e)).astype(np.float32)
    # The lumps swell with the cloud, and eat into it as it thins.
    grow = .30 + .62 * slow + .30 * t; g = np.stack(np.meshgrid(*[(np.arange(N, dtype=np.float32) + .5) * H - o for o in (0, k['size'] / 2, k['size'] / 2)], indexing='ij')) / grow
    b = map_coordinates(noise, g * 96 * 1.15 + np.array([5., 31., 62.]).reshape(3, 1, 1, 1), order=1, mode='grid-wrap') + .55 * map_coordinates(noise, g * 96 * 2.9 + 17., order=1, mode='grid-wrap')
    u = t / k['life']; d = np.maximum(0, (d * .03) ** .85 * (1 + .62 * b) - .010 - .06 * u) * (1.1 - .9 * u ** .8) * 30; d *= np.clip((np.arange(N) + .5) / 2.5, 0, 1)[:, None, None]
    np.save(f'{WORK}/{kind}{n:02d}.npy', d.astype(np.float16)); return kind, n, round(float(t), 3), round(float(d.max()), 2)

if __name__ == '__main__':
    WORK = os.path.abspath(sys.argv[1]); N = int(sys.argv[2]) if len(sys.argv) > 2 else 128; os.makedirs(WORK, exist_ok=True)
    with Pool(4) as pool:
        for r in pool.imap(frame, [(k, n, N) for k in KIND for n in range(FRAMES)]): print(*r, flush=True)
