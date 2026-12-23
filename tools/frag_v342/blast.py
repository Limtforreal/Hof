"""The grenade's explosion as a flipbook (original work, no source images): a small fire-and-dust fluid simulation, 36 frames on
a 6 x 6 sheet.

    python3 tools/frag_v342/blast.py <work dir> sim          simulates and keeps 36 volumes (about 5 min)
    python3 tools/frag_v342/blast.py <work dir> sheet        lights them and packs assets/textures/blast_v342.webp

Channels (square roots): R sun from the left, G open sky, B fire; A cover. The game picks the colours, so one sheet serves the
night map and the day map. The lower edge is the ground."""
import os, sys
import numpy as np
from multiprocessing import Pool
from scipy import fft
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WORK, N, SIZE, FRAMES, SIDE, CELL = os.path.abspath(sys.argv[1]), 128, 3.4, 36, 6, 170
H = SIZE / N                                                    # units per voxel; arrays are [up, right, deep]
CLOCK = 1.75 * (np.arange(FRAMES) / (FRAMES - 1)) ** 1.55 + .03   # seconds shown by each frame: dense at the start

def simulate():
    rng = np.random.default_rng(342); w = 4; f4 = np.float32
    c = (np.arange(N) + .5) * H; Z, X, Y = np.meshgrid(c, c - SIZE / 2, c - SIZE / 2, indexing='ij'); Z, X, Y = (a.astype(f4) for a in (Z, X, Y))
    grid = np.stack(np.meshgrid(*[np.arange(N, dtype=f4)] * 3, indexing='ij'))
    kx = 2 * np.pi * fft.fftfreq(N, H)[None, :, None]; ky = 2 * np.pi * fft.rfftfreq(N, H)[None, None, :]; kz = (np.pi * np.arange(N) / (N * H))[:, None, None]; K2 = kx ** 2 + ky ** 2 + kz ** 2; K2[0, 0, 0] = 1
    flat = lambda a: fft.rfft2(a, axes=(1, 2), workers=w); back = lambda a: fft.irfft2(a, s=(N, N), axes=(1, 2), workers=w)
    def project(u, src):
        # Cosines up the picture for the sideways flow, sines for the upward one: nothing passes through the ground.
        a = [fft.dct(flat(u[i]), axis=0, norm='ortho', workers=w) for i in (1, 2)]; b = np.roll(fft.dst(flat(u[0]), axis=0, norm='ortho', workers=w), 1, 0); b[0] = 0
        p = (1j * kx * a[0] + 1j * ky * a[1] + kz * b - fft.dct(flat(src), axis=0, norm='ortho', workers=w)) / -K2; p[0, 0, 0] = 0
        a[0] -= 1j * kx * p; a[1] -= 1j * ky * p; b += kz * p
        return np.stack([back(fft.idst(np.roll(b, -1, 0), axis=0, norm='ortho', workers=w)), back(fft.idct(a[0], axis=0, norm='ortho', workers=w)), back(fft.idct(a[1], axis=0, norm='ortho', workers=w))]).astype(f4)
    def move(q, at): return map_coordinates(q, at, order=1, mode='nearest')
    def carry(q, u, dt):       # MacCormack: one step there, one back, and the difference corrects the blur
        a = move(q, grid - u * (dt / H)); b = move(a, grid + u * (dt / H)); r = a + .5 * (q - b); lo, hi = q.min(), q.max(); return np.clip(r, lo, hi)
    def lumps(sigma): a = gaussian_filter(rng.standard_normal((N, N, N)).astype(f4), sigma, mode='wrap'); return a / a.std()
    # Hot gas in uneven jets, wrapped in the dirt it throws up.
    R = np.sqrt(X ** 2 + Y ** 2 + (Z - .12) ** 2) + 1e-4; dirs = np.stack([Z - .12, X, Y]) / R; jets = np.zeros_like(R)
    for i in range(34):
        up = (i + .5) / 34; a = i * 2.39996 + rng.normal() * .3; r = np.sqrt(1 - up * up); d = (up, r * np.cos(a), r * np.sin(a)); jets += rng.uniform(.3, 1) * np.exp((dirs[0] * d[0] + dirs[1] * d[1] + dirs[2] * d[2] - 1) * 34)
    jets = .55 + jets * .85; core = np.clip((.44 * (.75 + .25 * jets) - R) / .10, 0, 1); heat = core * (1 + .25 * lumps(3)); dust = np.clip((.62 * (.7 + .3 * jets) - R) / .12, 0, 1) * (.8 + .45 * lumps(2.5)).clip(.1, 2) * 1.7
    u = (dirs * (np.clip(1.25 - R, 0, 1) * np.minimum(R / .22, 1) * 19 * jets * (.8 + .5 * np.maximum(dirs[0], 0)))).astype(f4) + np.stack([gaussian_filter(rng.standard_normal((N, N, N)), 2.2) for _ in range(3)]).astype(f4) * 16 * (R < .95)
    heat, dust = heat.astype(f4), dust.astype(f4); t, k = 0., 0; u = project(u, 0 * heat)
    while k < FRAMES:
        dt = float(min(.028, 1.9 * H / (np.abs(u).max() + 1e-3), max(CLOCK[k] - t, 1e-3)))
        burn = np.clip(heat - .30, 0, 1) * np.exp(-t / .12) * 24                                          # still burning gas swells
        curl = np.stack([np.gradient(u[2], H, axis=1) - np.gradient(u[1], H, axis=2), np.gradient(u[0], H, axis=2) - np.gradient(u[2], H, axis=0), np.gradient(u[1], H, axis=0) - np.gradient(u[0], H, axis=1)]); size = np.sqrt((curl ** 2).sum(0)) + 1e-5
        g = np.stack(np.gradient(size, H)); g /= np.sqrt((g ** 2).sum(0)) + 1e-3; push = np.stack([g[1] * curl[2] - g[2] * curl[1], g[2] * curl[0] - g[0] * curl[2], g[0] * curl[1] - g[1] * curl[0]])
        u += (push * (.55 * H * dt * 5.5)).astype(f4); u[0] += dt * (heat * 11.5 + .9 * np.minimum(dust, 1) * np.exp(-t) - .35 * dust)
        u *= np.float32(np.exp(-dt * (2.6 if t < .3 else .9)))
        u = project(u, burn.astype(f4)); at = grid - u * (dt / H); v = np.stack([move(a, at) for a in u]); heat = carry(heat, u, dt); dust = carry(dust, u, dt); u = v
        heat = np.maximum(0, heat - dt * (.45 + 1.7 * heat ** 2)); dust *= np.float32(np.exp(-dt * .34)); dust += np.float32(dt * 2.4) * np.clip(heat - .1, 0, .6) * np.exp(-t / .5); t += dt
        if t >= CLOCK[k] - 1e-6: np.savez_compressed(f'{WORK}/v{k:02d}.npz', dust=dust.astype(np.float16), heat=heat.astype(np.float16)); print(k, round(t, 3), 'speed', round(float(np.abs(u).max()), 1), 'dust', round(float(dust.sum() * H ** 3), 3), 'heat', round(float(heat.max()), 2), flush=True); k += 1

def light(vol, to, steps, length):
    """Optical depth from every voxel towards a direction (up, right, deep)."""
    g = np.stack(np.meshgrid(*[np.arange(n, dtype=np.float32) for n in vol.shape], indexing='ij')); d = (np.array(to) / np.linalg.norm(to)).astype(np.float32).reshape(3, 1, 1, 1); tau = np.zeros_like(vol); prev = 0.
    for i in range(steps): t = length * ((i + 1) / steps) ** 1.6; tau += map_coordinates(vol, g + d * ((t + prev) / 2 * vol.shape[0] / SIZE), order=1, mode='constant') * (t - prev); prev = t
    return tau

def frame(i):
    a = np.load(f'{WORK}/v{i:02d}.npz'); dust, heat = a['dust'].astype(np.float32), a['heat'].astype(np.float32); up = CELL / N
    thick = np.clip(dust - .02, 0, 3) * 7.5; fire = np.clip(heat - .16, 0, 1) ** 1.7 * 9; small = zoom(gaussian_filter(thick, .7), .5, order=1); soft = lambda tau: .62 * np.exp(-tau) + .26 * np.exp(-tau * .32) + .12 * np.exp(-tau * .09)
    sun = soft(light(small, (.62, -.70, -.35), 18, 3.0)); sky = np.mean([soft(light(small, d, 7, 1.8) * .8) for d in ((1, 0, 0), (.6, .8, 0), (.6, -.8, 0), (.5, 0, -1), (.25, .6, -.8))], 0)
    glow = gaussian_filter(fire, 3) * .55 + gaussian_filter(fire, 9) * 1.1                                     # the smoke around the fire is lit by it
    big = lambda v, k=1: np.maximum(0, zoom(v, up * k, order=1)); thick, fire, glow, sun, sky = big(thick), big(fire), big(glow), big(sun, 2), big(sky, 2); step = SIZE / CELL
    n = min(v.shape[0] for v in (thick, sun)); img = np.zeros((n, n, 3)); T = np.ones((n, n))
    for y in range(n):                                                                                        # from the camera into the picture
        o = 1 - np.exp(-(thick[:n, :n, y] + fire[:n, :n, y] * .9) * step); w = T * o; img[..., 0] += w * sun[:n, :n, y]; img[..., 1] += w * sky[:n, :n, y]; img[..., 2] += T * fire[:n, :n, y] * step * 1.6 + w * glow[:n, :n, y] * .16; T *= 1 - o
    return np.dstack([img, 1 - T])[::-1][:CELL, :CELL]

def sheet():
    from PIL import Image
    with Pool(4) as pool: raw = pool.map(frame, range(FRAMES), 1)
    cells = []
    for a in raw:
        cover = a[..., 3]; w = gaussian_filter(cover, 3) + 1e-5; rgb = a[..., :3] / np.maximum(cover, 1e-3)[..., None]       # colour runs past the edge, so filtering never picks up black
        cells.append(np.dstack([np.where(cover > .06, rgb[..., c], gaussian_filter(rgb[..., c] * cover, 3) / w) for c in range(3)] + [cover]))
    top = [np.percentile(np.concatenate([c[..., k][c[..., 3] > .5] for c in cells]), q) for k, q in ((0, 99.7), (1, 99.7), (2, 99))]; print('peaks', top)
    ramp = np.minimum(1, np.minimum(np.arange(CELL), CELL - 1 - np.arange(CELL)) / 7); e = np.minimum(np.minimum.outer(np.minimum(1, np.arange(CELL) / 7), ramp), 1); out = np.zeros((SIDE * CELL, SIDE * CELL, 4))
    for i, c in enumerate(cells): y, x = i // SIDE * CELL, i % SIDE * CELL; out[y:y + CELL, x:x + CELL] = np.dstack([np.sqrt(np.clip(c[..., k] / top[k], 0, 1)) for k in range(3)] + [np.clip(c[..., 3] * 1.02, 0, 1) * e])
    im = Image.fromarray((out * 255 + .5).astype('uint8'), 'RGBA').resize((1024, 1024), Image.LANCZOS); im.save(ROOT + '/assets/textures/blast_v342.webp', quality=80, method=6, alpha_quality=86)
    a = np.asarray(im).astype(float) / 255; r, g, b = (a[..., i:i + 1] ** 2 for i in range(3)); al = a[..., 3:]; fire = np.concatenate([b * 3.4, b ** 1.6 * 1.9, b ** 3], -1)
    look = lambda sun, sky, bg: np.clip((r * np.array(sun) + g * np.array(sky) + fire) * al + np.array(bg) * (1 - al), 0, 1) ** (1 / 2.2)
    Image.fromarray((np.concatenate([look((.55, .40, .27), (.14, .14, .16), (.42, .34, .26)), look((.02, .02, .03), (.03, .035, .045), (.02, .025, .035))], 1) * 255).astype('uint8')).save(WORK + '/look.png')

if __name__ == '__main__': os.makedirs(WORK, exist_ok=True); (simulate if sys.argv[2] == 'sim' else sheet)()
