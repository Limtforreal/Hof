"""Textures of one stage out of its picture: what glows, what is bare metal (the picture's own light taken out), its relief."""
import numpy as np, cv2
from scipy import ndimage as nd
S = 4; X0, Y0 = 40, 240                                # canon_k.webp (the picture, enlarged and laid over the first one): 4 px to the pixel, from this corner
f = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)
ease = lambda t: t * t * (3 - 2 * t)
blur = lambda a, x, y=None: cv2.GaussianBlur(a, (0, 0), sigmaX=x, sigmaY=y or x)
at = lambda x, y: (int(round((x - X0) * S)), int(round((y - Y0) * S)))

def box(shape, x0, x1, y0, y1, soft=6):
    m = np.zeros(shape, np.float32); a, b = at(x0, y0), at(x1, y1); m[max(a[1], 0):b[1], max(a[0], 0):b[0]] = 1; return blur(m, soft) if soft else m

def layers(path, stage, inside):
    """inside: where the gun is. Returns colour, glow, height, rough, metal, alpha; all laid out like the picture."""
    c = cv2.imread(path)[..., ::-1].astype(np.float32) / 255; sh = c.shape[:2]; c = c[tuple(nd.distance_transform_edt(~nd.binary_erosion(inside, iterations=5), return_distances=False, return_indices=True))]
    r, g, b = [c[..., i] for i in range(3)]; lum = c @ np.float32([.3, .5, .2]); yy, xx = np.mgrid[:sh[0], :sh[1]].astype(np.float32); px, py = xx / S + X0, yy / S + Y0; rng = np.random.default_rng(425)
    hole = np.hypot(px - 711, py - 321); tube = box(sh, 50, 531, 281, 339, 3)
    e = g - 1.06 * np.maximum(r, b); hot = f(lum, .62, .82) * f(blur(e, 14), .03, .10); M = np.clip(ease(f(e, .045, .20)) + hot, 0, 1)
    if stage != 'base': M = np.clip(M + f(b - g, .03, .12) * f(lum, .12, .35) * f(hole, 120, 80) * .8 + f(lum, .5, .7) * f(hole, 66, 50), 0, 1)
    if stage == 'base': M *= 1 - box(sh, 120, 189, 279, 342, 5)          # the ring of light round the barrel is an effect, not paint
    if stage == 'adv': M *= 1 - box(sh, 112, 156, 279, 342, 5)
    if stage == 'max': M *= 1 - box(sh, 50, 150, 240, 345, 8)
    M *= 1 - .8 * box(sh, 940, 1022, 262, 372, 6)                        # the hinge is a hand from the eye
    M *= 1 - box(sh, 610, 815, 240, 276, 5)                              # the top of the cover: no light smeared over it
    # dark metal shows through at the edges of a crack; only its heart is white, and its light lies on the metal beside it
    halo = .6 * blur(M, 16) + .4 * blur(M, 46); core = f(blur(M, 1.5) * lum, .56, .92)[..., None]; glow = np.clip(c, 0, 1) ** 1.05 * (M ** 1.25)[..., None]; glow += (np.float32([.78, 1, .70]) - glow) * core * .5
    # bare metal: no green light on it, and no painted highlight along the gun
    L = .62 * r + .38 * np.minimum(b, g); mag = box(sh, 616, 758, 372, 566, 0) * (py > 372 + (px - 668) * .32); grip = (box(sh, 850, 950, 349, 496, 0) * ((py > 359) | (px < 875) & (py > 398))).astype(np.float32)
    if stage == 'base':
        i, j, t, u = at(127, 0)[0], at(192, 0)[0], at(0, 281)[1], at(0, 339)[1]; a = blur(L[t:u, i - 40:i - 6].mean(1)[:, None].repeat(3, 1), .1, 2)[:, :1]; z = blur(L[t:u, j + 30:j + 90].mean(1)[:, None].repeat(3, 1), .1, 2)[:, :1]; k = np.linspace(0, 1, j - i)[None]
        L[t:u, i:j] = (a * (1 - k) + z * k) * (1 + .5 * blur(rng.normal(0, 1, (u - t, j - i)).astype(np.float32), 1.5))
    low = .7 * blur(L, 60, 14) + .3 * blur(L, 26); ratio = (L + .03) / (low + .03); flat = np.clip(ratio, .12, 2.4) ** .9; keep = np.clip(L / .25, .25, 1.6)
    # the light the picture has along the top edge would lie over the whole top
    # polished black metal: the relief of the picture stays in the colour, deep in the grooves and bright on the ridges
    tone = .060 * ratio.clip(.10, 3.2) ** 1.75 * (.45 + .55 * keep); tone = np.minimum(tone, .62); tone *= (1 - .55 * M) * (1 - .55 * box(sh, 536, 942, 240, 275, 4)); col = tone[..., None] * np.float32([.93, 1, 1.06])
    if stage == 'adv': col *= (1 + .35 * box(sh, 156, 408, 276, 344, 8))[..., None]      # the broken skin is lighter stone
    col += (f(b - g, .03, .13) * f(r - g, -.02, .03) * (.35 + .65 * f(lum, .05, .45)))[..., None] * np.float32([.060, .022, .135])      # the violet in the relief
    seg = lambda p, q: (lambda t: np.hypot(px - p[0] - t * (q[0] - p[0]), py - p[1] - t * (q[1] - p[1])))(np.clip(((px - p[0]) * (q[0] - p[0]) + (py - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2), 0, 1))
    brown = f(np.minimum(seg((1052, 348), (1104, 375)) - 12.5, seg((1129, 329), (1118, 364)) - 15), 0, -1.5) if stage == 'base' else 0 * L; col += (np.float32([.040, .042, .040]) * flat[..., None] * .8 - col) * brown[..., None]
    col *= f(hole, 15, 27)[..., None]; spill = np.clip(halo * 1.5, 0, 1) * (1 - M) * np.clip(ratio, .25, 2.2) ** .9 * f(hole, 20, 30); glow += spill[..., None] * np.float32([.05, .34, .10])
    grain = blur(rng.normal(0, 1, sh).astype(np.float32), 1.1) * 2; col *= (1 + .05 * grain)[..., None]
    d = np.log(np.clip(ratio, .15, 3)); h = blur(d, 1.3) * 1.5 + (blur(d, 4) - blur(d, 24)) * 2.2 - blur(M, 3) * 1.1 + .05 * grain
    h[mag > 0] *= .3; h += grip * f(px, 862, 872) * .55 * blur(rng.normal(0, 1, sh).astype(np.float32), 2.6) * 5.2
    metal = .94 * (1 - .7 * M) * (1 - .25 * grip) * (1 - .6 * brown); metal = np.maximum(metal, 1 - f(hole, 20, 27)); rough = .36 + .20 * f(tone, .16, .03) + .05 * grain; rough += (.80 - rough) * np.clip(grip + brown, 0, 1); col *= (1 - .55 * grip)[..., None] * (1 - .42 * brown)[..., None] * np.float32([.80, .95, 1.06])       # the cold steel of the pictures
    alpha = np.ones(sh, np.float32); glass = mag > 0
    # the magazine is glass: its lines and rims stay, the middle lets the cartridges through
    gl = np.clip(c * 1.25, 0, 1); edge = ease(f(blur(lum, 1) / (blur(lum, 22) + .02), 1.15, 1.9)); tint = {'base': (.10, .20, .12), 'adv': (.10, .42, .16), 'max': (.20, .50, .36)}[stage]
    col[glass] = (.34 * gl ** 1.5 + .20 * np.float32(tint))[glass]; yellow = f(r - .8 * b, .12, .3) * f(r / (g + .01), .7, .95); alpha[glass] = np.clip({'base': .46, 'adv': .38, 'max': .34}[stage] + .5 * edge - .25 * yellow + .55 * M * (stage != 'base') + .5 * M, .2, .95)[glass]
    glow[glass] = (c ** .9 * (np.clip(M * (1 - yellow), 0, 1) * {'base': .9, 'adv': .8, 'max': .7}[stage])[..., None])[glass]; metal[glass] = 0; rough[glass] = .16
    return np.clip(col, .004, 1), np.clip(glow, 0, 1), h, np.clip(rough, .08, 1), np.clip(metal, 0, 1), alpha, M, c
