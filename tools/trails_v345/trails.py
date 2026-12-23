"""The trail every special finish leaves behind its bullets, modelled in Blender (original work).

    <bpy python> trails.py render <work dir> [name...]        one picture a trail, 1024 x 128, repeats along x
    python3 trails.py pack <work dir> <tracer dir> [preview]  assets/textures/trails_v345.webp

The sheet has 16 rows of 512 x 64: row 0 is the plain streak (tools/hitfx_v344/parts.py tracer, R core, G flame, B smoke),
the rest are NAMES in order, colour as seen; alpha says how much a row hides what is behind it (1 nothing, .25 all)."""
import sys, os, math
import numpy as np

# name: how solid it is against a bright sky
NAMES = {'circuit': .55, 'helix': .55, 'lava': .8, 'ice': .5, 'aurora': .25, 'prism': .45, 'oil': .8, 'gold': .85, 'onyx': 1., 'atomic': .3, 'claw': .85, 'phantom': .45, 'marble': 1., 'stars': .45, 'braid': .9}
PX, PY, L = 1024, 128, 8.
rgb = lambda h, k=1.: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]) ** 2.2 * k
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
SUN = unit(np.array([-.35, .55, .75]))

class Art:
    """Meshes with their light painted on: `solid` things hide each other, `glow` things add up."""
    def __init__(self, name): self.name = name; self.rng = np.random.default_rng(345 + sum(map(ord, name))); self.parts = {'solid': [], 'glow': []}
    def add(self, V, F, C, kind='solid'): self.parts[kind].append((np.asarray(V, float), F, np.asarray(C, float)))
    def lit(self, C, N, shine=.5, low=.30):
        d = np.clip(N @ SUN, 0, 1)[..., None]; h = np.clip(N @ unit(SUN + [0, 0, 1]), 0, 1)[..., None] ** 24; return C * (low + (1.15 - low) * d) + h * shine
    def tube(self, P, r, C, kind='solid', shine=.5, sides=10, low=.30):
        P = np.asarray(P, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), n); C = np.broadcast_to(np.asarray(C, float), (n, 3)); T = unit(np.gradient(P, axis=0)); a = unit(np.cross(T, np.where(np.abs(T[:, 2:3]) > .9, [[1., 0, 0]], [[0, 0, 1.]]))); b = np.cross(T, a)
        an = np.arange(sides) / sides * 2 * np.pi; N = a[:, None] * np.cos(an)[None, :, None] + b[:, None] * np.sin(an)[None, :, None]; V = P[:, None] + N * r[:, None, None]; col = np.repeat(C[:, None], sides, 1)
        if kind == 'solid': col = self.lit(col, N, shine, low)
        i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing='ij'); k = (j + 1) % sides; F = np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4); self.add(V.reshape(-1, 3), F, col.reshape(-1, 3), kind)
    def strip(self, A, B_, CA, CB, kind='solid', light=True):       # a band between two lines
        A, B_ = np.asarray(A, float), np.asarray(B_, float); n = len(A); CA, CB = (np.broadcast_to(np.asarray(c, float), (n, 3)) for c in (CA, CB))
        if light: N = unit(np.cross(np.gradient(A, axis=0), B_ - A)); N = N * np.where(N[:, 2:3] < 0, -1, 1); CA, CB = self.lit(CA, N, .9, .16), self.lit(CB, N, .9, .16)
        i = np.arange(n - 1); self.add(np.concatenate([A, B_]), np.stack([i, i + 1, n + i + 1, n + i], -1), np.concatenate([CA, CB]), kind)
    def fan(self, pts, C, z=0., kind='solid'): pts = np.asarray(pts, float); n = len(pts); V = np.column_stack([pts, np.full(n, z)]); self.add(np.vstack([V.mean(0), V]), [(0, i + 1, (i + 1) % n + 1) for i in range(n)], np.vstack([np.broadcast_to(np.asarray(C[0], float), 3)] + [np.broadcast_to(np.asarray(C[-1], float), 3)] * n), kind)
    def ball(self, p, r, C, stretch=1., z=1.): an = np.linspace(0, 2 * np.pi, 15)[:-1]; self.fan(np.column_stack([p[0] + np.cos(an) * r * stretch, p[1] + np.sin(an) * r]), C, p[2] if len(p) > 2 else z)
    def star(self, x, y, r, C, z=.9, points=4, thin=.16, turn=0.): a = np.arange(points * 2) * np.pi / points + turn; q = np.where(np.arange(points * 2) % 2, r * thin, r); self.fan(np.column_stack([x + np.cos(a) * q, y + np.sin(a) * q]), [np.asarray(C) * 2.2, np.asarray(C) * .7], z)
    def spots(self, n, spread, low=0.): r = self.rng; return [(x, y * (1 if r.random() < .5 else -1)) for x, y in zip(r.uniform(-L / 2, L / 2, n), r.uniform(low, spread, n))]
    def wrap(self, x, reach): return [x + k * L for k in (-1, 0, 1) if -L / 2 - reach < x + k * L < L / 2 + reach]

X = np.linspace(-4.4, 4.4, 900); W = 2 * np.pi / L; ZERO = np.zeros_like(X)
def smooth_noise(rng, x, first, last, power=1.):      # repeats every tile
    a = sum(rng.normal() * k ** -power * np.cos(W * k * x + rng.uniform(0, 6.3)) for k in range(first, last)); return a / (np.abs(a).max() + 1e-9)
line = lambda y, z=ZERO, x=X: np.column_stack([x, np.broadcast_to(y, x.shape), np.broadcast_to(z, x.shape)])

def circuit(a):        # printed tracks that turn at 45 degrees, pads, and pulses running along them
    r = a.rng; at = np.sort(r.uniform(-3.8, 3.8, 9)); go = np.array([.13, -.13, -.13, .13, .13, -.13, .13, -.13, 0])
    for i in range(5):
        y = np.full_like(X, .115 * (i - 2)); xx = (X + 4) % L - 4
        for p, g in zip(at, go): y = y + np.clip(xx - p - .05 * i * np.sign(g + 1e-9), 0, abs(g)) * np.sign(g)
        pulse = np.clip(np.cos(W * (4 * X) + i * 2.1) * 6 - 4.6, 0, 1)[:, None]; a.tube(line(y), .021 if i % 2 else .030, rgb('2affc8', 1.1) * (1 - pulse) + pulse * np.array([3., 3.4, 3.2]), low=.8)
        for j in range(5):
            p = r.uniform(-4, 4); k = np.argmin(np.abs(X - p)); d = 1 if i > 2 or (i == 2 and j % 2) else -1; e = np.array([p + .10, y[k] + d * .10])
            if i in (0, 4) or j < 1:
                for q in a.wrap(p, .3):
                    s = np.linspace(0, 1, 5)[:, None]; a.tube(np.array([q, y[k], .05]) * (1 - s) + np.array([q + .10, e[1], .05]) * s, .016, rgb('2affc8'), low=.8); an = np.linspace(0, 2 * np.pi, 25); a.tube(np.column_stack([q + .10 + .036 * np.cos(an), e[1] + d * .036 + .036 * np.sin(an), np.full(25, .06)]), .013, rgb('9affea', 1.6), low=.8)

def helix(a):          # two strands and their rungs
    k = 5
    for s, c in ((0, 'ff4fd2'), (np.pi, '6a3dff')): f = W * k * X + s; z = np.cos(f) * .26; a.tube(line(np.sin(f) * .27, z), .050, rgb(c, 1.5) * (.35 + 1.0 * (z / .52 + .5))[:, None], shine=.9, low=.55)
    for i in range(-44, 45):
        f = i * np.pi / 6 + .26; x = f / (W * k)
        if abs(x) > 4.3: continue
        s = np.linspace(-1, 1, 9); a.tube(np.column_stack([np.full(9, x), np.sin(f) * .27 * s, np.cos(f) * .26 * s]), .014, np.outer(1 - np.abs(s), [2., 1.7, 2.6]) + np.outer(np.abs(s), rgb('a050ff', .9)), low=.8)

def lava(a):           # a molten rope: dark crust, bright cracks, flames torn backwards, drops
    from mathutils import noise, Vector
    r = a.rng; sides = 40; xs = np.linspace(-4.2, 4.2, 700); an = np.arange(sides) / sides * 2 * np.pi; V, C = [], []
    for x in xs:
        t = x * W; o = Vector((math.cos(t) * 3.2, math.sin(t) * 3.2, 0))
        for b in an:
            q = o + Vector((0, 0, 0)); p = Vector((q.x, q.y, 0)); d = (math.cos(b), math.sin(b)); n1 = noise.noise(p * 1.1 + Vector((d[0] * .8, 0, d[1] * .8))); n2 = noise.noise(p * 2.6 + Vector((d[0] * 1.9 + 9, 3, d[1] * 1.9))); rad = .165 + .10 * n1 + .03 * n2; V.append((x, d[0] * rad, d[1] * rad)); h = math.exp(-(n2 / .10) ** 2) + max(0, -n1 * 1.6); C.append(np.array([.10, .012, .004]) * (1.2 + d[1]) * (1 - min(1, h)) + min(1.4, h) * np.array([2.6, .75, .06]))
    n = len(xs); i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing='ij'); k = (j + 1) % sides; a.add(V, np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4), C)
    for x, y in a.spots(46, 1, 1):
        l, b, w = r.uniform(.25, .75), r.uniform(.08, .26), r.uniform(.018, .045); s = np.linspace(0, 1, 16)
        for q in a.wrap(x, .8): a.tube(np.column_stack([q - l * s, y * (.10 + b * s ** .6 + .035 * np.sin(s * 9 + x)), np.full(16, -.05)]), w * (1 - s) ** .8 + .001, np.outer(1 - s, [1.6, .62, .06]) + np.outer(s, [.7, .05, .0]), 'glow')
    for x, y in a.spots(40, .42, .2):
        for q in a.wrap(x, .1): a.ball((q, y, .5), r.uniform(.008, .024), [[3, 1.4, .25], [1.5, .25, .02]], 1.9)

def ice(a):            # crystals that grow backwards off a frozen core
    r = a.rng; a.tube(line(ZERO), .022, rgb('dff8ff', 2.2), low=.9)
    for i in range(150):
        x = r.uniform(-4, 4); al, ph = r.uniform(.25, .95), r.uniform(0, 6.3); d = np.array([-math.cos(al), math.sin(al) * math.cos(ph), math.sin(al) * math.sin(ph)]); ln = r.uniform(.12, .50) * (1.2 - al * .5); w = r.uniform(.014, .040); u = unit(np.cross(d, [0, .3, 1.])); v = np.cross(d, u); tint = [rgb('7fe6ff', .9), rgb('2a86e0', 1.), rgb('ffffff', 1.1)][r.integers(3)]
        for q in a.wrap(x, .5):
            o = np.array([q, 0, 0]); ring = [u * math.cos(t) * w + v * math.sin(t) * w for t in np.arange(6) * np.pi / 3]; V, F, C = [], [], []
            for j in range(6):
                p, s = ring[j], ring[(j + 1) % 6]; f = unit(p + s); c = tint * (.25 + 1.1 * max(0, f @ SUN)) + (max(0, f @ unit(SUN + [0, 0, 1])) ** 12) * 1.4; m = len(V); V += [o + p * .5, o + s * .5, o + d * ln * .72 + s, o + d * ln * .72 + p, o + d * ln]; F += [(m, m + 1, m + 2, m + 3), (m + 3, m + 2, m + 4)]; C += [c * .8, c * .8, c, c, c * 1.4 + .3]
            a.add(V, F, C)
    for x, y in a.spots(13, .40, .24):
        for q in a.wrap(x, .1): a.star(q, y, r.uniform(.035, .06), rgb('d8f6ff', 1.2), points=6, thin=.22, turn=r.uniform(0, 1))

def aurora(a):         # three hanging curtains of light
    r = a.rng
    for i, (lo, hi, top) in enumerate((('5dff9a', '39e0c0', '8f5cff'), ('38ffb0', '4db4ff', 'c05cff'), ('9dff6a', '40ffc0', '6a6cff'))):
        base = -.27 + .10 * i + .085 * smooth_noise(r, X, 2, 9, .8); tall = .52 + .16 * smooth_noise(r, X, 2, 12, .6); ray = (.30 + .70 * np.abs(smooth_noise(r, X, 18, 60, .1))) * (.55 + .45 * smooth_noise(r, X, 1, 5)); lean = .10 * smooth_noise(r, X, 2, 6); prev = None
        for s, c, k in ((-.035, lo, 0), (0, lo, 1.5), (.10, lo, .85), (.38, hi, .42), (.70, top, .24), (1, top, 0)):
            now = (np.column_stack([X + lean * s, base + tall * s, ZERO - .1 * i]), rgb(c, k) * ray[:, None])
            if prev: a.strip(prev[0], now[0], prev[1], now[1], 'glow', False)
            prev = now

def prism(a):          # white light, a glass wedge, the colours fanned out, a second wedge, white again
    hue = ['ff2a2a', 'ff6a1a', 'ffb01a', 'fff23a', '7dff3a', '2affa0', '2ad8ff', '3a7dff', '6a4aff', 'b03aff']
    for q in (-6, -2, 2):
        for x, d in ((q + .0, 1), (q + 2.5, -1)):
            t = np.array([[x - .24, -.24 * d], [x + .24, -.24 * d], [x, .24 * d], [x - .24, -.24 * d]]); a.fan(t[:3], [[.30, .36, .50], [.10, .12, .20]], -.1)
            for i in range(3): s = np.linspace(0, 1, 4)[:, None]; a.tube(np.column_stack([t[i] * (1 - s) + t[i + 1] * s, np.full(4, .1)]), .016, [1.5, 1.7, 2.1], low=.8)
        s = np.linspace(0, 1, 5); a.tube(np.column_stack([q + 2.5 + s * 1.5, 0 * s, 0 * s + .2]), .034, [2.6, 2.6, 2.6], low=.9)
        for i, h in enumerate(hue):
            y = .30 * (i / (len(hue) - 1) * 2 - 1); s = np.linspace(0, 1, 40); e = np.clip(np.minimum(s, 1 - s) / .30, 0, 1); a.tube(np.column_stack([q + .02 + s * 2.46, y * e * e * (3 - 2 * e), 0 * s + .2 - .001 * i]), .012 + .017 * e, rgb(h, 1.7), low=.85)

def oil(a):            # a twisting film with the colours of oil on water, and bubbles
    r = a.rng; film = lambda f: np.stack([.5 + .5 * np.cos(6.283 * (f + d)) for d in (0, .36, .70)], -1) ** 1.6
    for s, w in ((0, .27), (2.1, .21), (4.2, .16)):
        f = W * 3 * X + s + .5 * smooth_noise(r, X, 1, 5); mid = .10 * np.sin(W * 2 * X + s * 1.7); ph = 1.0 * smooth_noise(r, X, 1, 7) + W * 6 * X / 6.283; prev = None
        for t in np.linspace(-1, 1, 9): now = (line(mid + np.cos(f) * w * t, np.sin(f) * w * t + s * .03), film(ph + t * .55 + s) * 1.0 + .03); prev and a.strip(prev[0], now[0], prev[1], now[1]); prev = now
        for t in (-1, 1): a.tube(line(mid + np.cos(f) * w * t, np.sin(f) * w * t + s * .03), .010, film(ph + t * .55 + s + .4) * 1.6 + .25, low=.8)
    for x, y in a.spots(22, .42, .26):
        R = r.uniform(.02, .05); an = np.linspace(0, 2 * np.pi, 25)
        for q in a.wrap(x, .1): a.tube(np.column_stack([q + R * np.cos(an), y + R * np.sin(an), np.full(25, .5)]), .008, film(an / 6.283 + x) * 1.6 + .1, low=.8); a.ball((q - R * .35, y + R * .35, .6), R * .2, [[2.5] * 3, [1.4] * 3])

def gold(a):           # a gold ribbon spinning on itself, sparkles and leaf
    r = a.rng; full = rgb('ffb01e', 1.1)
    for k, w, s, g in ((4, .25, 0, full), (-4, .13, 1.2, full * .35)):
        f = W * k * X + s; o = np.column_stack([ZERO, np.cos(f) * w, np.sin(f) * w]); c = line(ZERO); a.strip(c - o, c, g, g * 1.15); a.strip(c, c + o, g * 1.15, g)
        for t in (-1, 1): a.tube(c + o * t, .014, g * 2 + .12, low=.6)
    for x, y in a.spots(90, .42, .06):
        t, w = r.uniform(0, 6.3), r.uniform(.008, .022); p = np.array([[-1, -.6], [1, -.7], [.8, .7], [-.9, .6]]) @ np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]]) * w
        for q in a.wrap(x, .1): a.fan(p + [q, y], [full * r.uniform(.5, 2.4)] * 2, r.uniform(-.5, .5))
    for x, y in a.spots(13, .36, .05):
        R = r.uniform(.06, .17)
        for q in a.wrap(x, .2): a.star(q, y, R, [1.7, 1.45, .85], thin=.09)

def onyx(a):           # black lacquer with gold scrolls
    g = rgb('f6c35a', 1.35); a.tube(line(ZERO), .165, [.020, .019, .022], shine=.30, sides=28, low=.2)
    for s in (-1, 1): a.tube(line(ZERO + s * .180, ZERO + .1), .013, g, low=.5)
    f = W * 6 * X; a.tube(line(.105 * np.sin(f), ZERO + .19), .012, g, low=.5)
    for i in range(-14, 15):
        x = i * L / 12 / 1.0 / 1.0; s = 1 if i % 2 else -1; t = np.linspace(0, 1, 46)
        if abs(x) > 4.4: continue
        an = t * 9.5; R = .10 * (1 - t) ** .75 + .004; a.tube(np.column_stack([x + .33 + R * np.cos(an + 1.57) * .95, s * (.285 + R * np.sin(an + 1.57) * -.95), 0 * t + .12]), .011 * (1 - .5 * t), g, low=.5); a.ball((x + .33, s * .285, .3), .016, [g * 2, g])
        q = .055; a.fan([[x - q, 0], [x, q], [x + q, 0], [x, -q]], [g * 2.0, g * .8], .22)

def atomic(a):         # a roaring beam: hot core, plasma threads, shock rings, plates of light swept back
    r = a.rng; a.tube(line(.012 * smooth_noise(r, X, 3, 20, .4)), .034 + .012 * smooth_noise(r, X, 4, 30, .3), [2.2, 3.4, 3.8], low=.95)
    for i in range(16): R = .07 + .13 * r.random(); f = W * r.integers(3, 8) * X * r.choice((-1, 1)) + r.uniform(0, 6.3); a.tube(line(np.sin(f) * R + .05 * smooth_noise(r, X, 5, 26, .4), np.cos(f) * R), .010 + .009 * r.random(), rgb(('16e5ff', '006cfa', '1a78ff')[i % 3], .42) * (.55 + .45 * smooth_noise(r, X, 3, 14, .4))[:, None], 'glow')
    an = np.linspace(0, 2 * np.pi, 49)
    for i in range(-5, 6):
        x = i * 1.; R = .33 - .05 * (i % 2); a.tube(np.column_stack([x + .09 * np.cos(an) - .05 * np.sin(an) ** 2, R * np.sin(an), R * np.cos(an)]), .015, rgb('3ad4ff', 1.5) * (.35 + .65 * (np.cos(an) * .5 + .5))[:, None], 'glow')
        for s in (-1, 1):
            for j in range(3): b = x + .22 + j * .24; h = (.17, .24, .14)[j]; a.fan([[b + .11, s * .09], [b - .02, s * .10], [b - .20, s * (.10 + h)]], [rgb('0090ff', .55), rgb('5fe6ff', .75)], -.2, 'glow')

def claw(a):           # three torn slashes
    r = a.rng
    for i, y in enumerate((-.23, .0, .23)):
        for j in range(-2, 3):
            x0 = j * L / 3 + (.0, .55, 1.1)[i] - .8; ln = 2.5; s = np.linspace(0, 1, 60); w = .092 * np.sin(np.pi * s ** 1.35) ** .7; jag = np.random.default_rng(i * 7 + j % 3); u, d = (w * (1 - .55 * jag.random(60) * (jag.random(60) < .45)) for _ in range(2)); mid = y + .05 * np.sin(s * 3.1 + i) + .06 * (s - .5); x = x0 + s * ln; hot = rgb('ff3b2e', 1.7); dark = rgb('7a0010', .55)
            a.strip(line(mid - d, ZERO[:60], x), line(mid, ZERO[:60], x), hot * .55, dark, light=False); a.strip(line(mid, ZERO[:60], x), line(mid + u, ZERO[:60], x), dark, hot * .8, light=False)
            a.tube(line(mid + u, ZERO[:60] + .05, x), .012 * np.sin(np.pi * s) ** .5 + .001, [2.6, .62, .42], low=.9); a.tube(line(mid - d, ZERO[:60] + .05, x), .008 * np.sin(np.pi * s) ** .5 + .001, hot, low=.9)
    for x, y in a.spots(60, .44, .02):
        for q in a.wrap(x, .1): a.ball((q, y, .2), r.uniform(.006, .020), [rgb('ff4a34', 1.4), rgb('9a0f1a', 1.)], r.uniform(1, 3))

def phantom(a):        # curling wisps, and the faces in them
    r = a.rng; a.tube(line(.03 * smooth_noise(r, X, 2, 10, .6)), .020, rgb('c79bff', .9), 'glow')
    for i in range(44):
        x = r.uniform(-4, 4); s = r.choice((-1, 1)); R = r.uniform(.09, .20); t = np.linspace(0, 1, 60); an = t * r.uniform(6, 9); rad = R * (1 - t) ** .8 + .004; c = np.array([x - R * 1.6, s * (.05 + R)])
        for q in a.wrap(0, 1.) + ([] if abs(x) < 3 else [-L, L]):
            lead = np.linspace(0, 1, 14)[:-1]; P = np.vstack([np.column_stack([c[0] + R * 2.2 * (1 - lead), s * .01 + lead ** 2 * 0]), np.column_stack([c[0] - np.sin(an) * rad, c[1] - s * np.cos(an) * rad])]); n = len(P); w = np.linspace(0, 1, n); a.tube(np.column_stack([P[:, 0] + q, P[:, 1], np.full(n, -.2)]), .019 * (1 - w) ** .6 + .002, rgb(('b77dff', '7a3cff', 'd8b8ff')[i % 3], .75) * (1 - .55 * w)[:, None], 'glow')
    for i in range(5):
        x, y = -3.3 + i * 1.6, (.10, -.12, .13, -.09, .02)[i]; t = np.linspace(0, 2 * np.pi, 40)[:-1]; h = .115; p = np.column_stack([np.cos(t) * h * np.where(np.cos(t) < 0, 2.3, 1.) , np.sin(t) * h * np.where(np.cos(t) < 0, (1 + np.cos(t)) ** .6, 1.)])
        for q in a.wrap(x, .3):
            a.fan(p + [q, y], [rgb('f0e2ff', 1.25), rgb('9a5cff', .8)], .3)
            for s in (-1, 1): e = np.linspace(0, 2 * np.pi, 13)[:-1]; a.fan(np.column_stack([q + .035 + np.cos(e) * .034, y + s * .046 + np.sin(e) * .024 + np.cos(e) * s * .008]), [[.03, .0, .07]] * 2, .4)
            a.fan([[q - .045, y - .016], [q - .030, y + .018], [q - .085, y + .012], [q - .090, y - .010]], [[.03, .0, .07]] * 2, .4)

def marble(a):         # black ink with white and gold veins
    r = a.rng; hi, lo = .25 + .075 * smooth_noise(r, X, 2, 26, .5), -.25 - .075 * smooth_noise(r, X, 2, 26, .5); a.strip(line(lo, ZERO - .1), line(hi, ZERO - .1), [.012] * 3, [.020] * 3, light=False)
    for x, y in a.spots(50, .42, .27):
        for q in a.wrap(x, .1): a.ball((q, y, -.1), r.uniform(.008, .026), [[.015] * 3] * 2, r.uniform(1, 2.6))
    def vein(x, y, d, w, n, c, deep=0):
        P = [(x, y)]
        for i in range(n):
            d = d * .80 + r.normal() * .42 - y * .8; x += .055 * math.cos(d); y = float(np.clip(y + .055 * math.sin(d), -.27, .27)); P.append((x, y))
            if deep < 2 and r.random() < .085: vein(x, y, d + r.choice((-1, 1)) * r.uniform(.5, 1.1), w * .55, n // 3, c, deep + 1)
        P = np.array(P); t = np.linspace(0, 1, len(P))
        for q in (-L, 0, L): a.tube(np.column_stack([P[:, 0] + q, P[:, 1], np.full(len(P), .1)]), w * (1 - .8 * t) + .0015, c, low=.85)
    for i in range(9): vein(-4 + i * .9, r.uniform(-.14, .14), r.uniform(-.6, .6), .021, 32, np.array([1.7, 1.62, 1.5]) if i % 3 else rgb('ffc23a', 1.8))

def stars(a):          # a royal-blue constellation with gold dust
    r = a.rng; P = np.array([(x, r.uniform(-.31, .31)) for x in np.arange(-4, 4, .20) + r.uniform(-.07, .07, 40)]); Q = np.vstack([P + [k * L, 0] for k in (-1, 0, 1)])
    for i, p in enumerate(P):
        big = i % 4 == 0
        for q in a.wrap(p[0], .2): a.star(q, p[1], .125 if big else .05, [1.3, 1.5, 2.2], thin=.12 if big else .3); a.ball((q, p[1], .95), .026 if big else .016, [[2.6, 2.8, 3.4], rgb('7f9dff', 1.4)])
        d = np.linalg.norm(Q - p, axis=1)
        for j in np.argsort(d)[1:4]:
            if d[j] < .62: s = np.linspace(0, 1, 3)[:, None]; a.tube(np.column_stack([p * (1 - s) + Q[j] * s, np.full(3, .1)]), .010, rgb('5f7dff', 1.3), low=.9)
    a.tube(line(.05 * smooth_noise(r, X, 1, 6)), .10 + .04 * smooth_noise(r, X, 2, 9), rgb('2a3fc4', .55), 'glow'); a.tube(line(.05 * smooth_noise(r, X, 1, 6)), .20, rgb('1a2a9a', .30), 'glow')
    for x, y in a.spots(80, .40, 0):
        for q in a.wrap(x, .1): a.ball((q, y, .5), r.uniform(.005, .013), [rgb('ffd76a', 2.2), rgb('d09a20', 1.)])

def braid(a):          # three cords of carbon fibre plaited together, their edges lit
    for j, c in enumerate(('2b3440', '39485a', '20262e')):
        f = W * 4 * X + j * 2 * np.pi / 3; P = line(.21 * np.sin(f), .10 * np.sin(2 * f)); T = unit(np.gradient(P, axis=0)); up = unit(np.cross([0, 0, 1.], T)); a.tube(P, .078, rgb(c, 1.0), shine=.8, sides=16, low=.25)
        for s in np.linspace(-.7, .7, 5): h = math.sqrt(1 - s * s); a.tube(P + up * .078 * s + np.array([0, 0, .078 * h]), .0065, (rgb('a8c8e8', .5) * (.3 + .7 * (np.sin(W * 90 * X + s * 9 + j) > 0))[:, None]), low=.9)
        for s in (-1, 1): a.tube(P + up * .080 * s, .010, rgb('6fb8ff', 1.5), low=.9)

def render(work, names):
    import bpy
    for name in names:
        a = Art(name); globals()[name](a); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
        s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 64; s.render.threads_mode = 'FIXED'; s.render.threads = 1; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = PX, PY; s.view_settings.view_transform = 'Raw'
        s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; c = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = L; c.location = (0, 0, 8)
        for kind, parts in a.parts.items():
            if not parts: continue
            m = bpy.data.materials.new('MAT_' + kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, link = t.nodes.new, t.links.new; col = N('ShaderNodeVertexColor'); col.layer_name = 'col'; e = N('ShaderNodeEmission'); link(col.outputs[0], e.inputs[0]); out = N('ShaderNodeOutputMaterial'); last = e
            if kind == 'glow': tr = N('ShaderNodeBsdfTransparent'); last = N('ShaderNodeAddShader'); link(e.outputs[0], last.inputs[0]); link(tr.outputs[0], last.inputs[1])
            link(last.outputs[0], out.inputs[0]); V, F, C, n = [], [], [], 0
            for v, f, k in parts: V.append(v); F += [tuple(int(i) + n for i in q) for q in f]; C.append(k); n += len(v)
            me = bpy.data.meshes.new('FX_' + name); me.from_pydata(np.concatenate(V).tolist(), [], F); at = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); cc = np.concatenate(C); at.data.foreach_set('color', np.hstack([cc, np.ones((len(cc), 1))]).ravel().astype(np.float32)); o = bpy.data.objects.new('FX_' + name, me); me.materials.append(m); s.collection.objects.link(o)
        s.render.filepath = f'{work}/{name}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(s.render.filepath); p = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(p); np.save(f'{work}/{name}.npy', p.reshape(PY, PX, 4)[::-1].astype(np.float16)); os.remove(s.render.filepath); print(name, 'done', flush=True)

def pack(work, tracer, preview=None):
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    y = np.abs((np.arange(PY) + .5) / PY * 2 - 1); edge = np.clip((1 - y) / .16, 0, 1)[:, None]; edge = edge * edge * (3 - 2 * edge); rows = []
    T = np.dstack([np.load(f'{tracer}/tracer{k}.npy').astype(np.float32)[..., 0] for k in range(3)]); T = np.sqrt((T / np.percentile(T.reshape(-1, 3), 99.6, axis=0)).clip(0, 1)); rows.append(np.dstack([T, np.ones(T.shape[:2])]))
    for name, solid in NAMES.items():
        a = np.load(f'{work}/{name}.npy').astype(np.float32); c, cover = a[..., :3].clip(0, 6), a[..., 3].clip(0, 1); blur = lambda s: np.dstack([gaussian_filter(c[..., k], s, mode=('constant', 'wrap')) for k in range(3)])
        halo = 1 - np.exp(-(blur(3) * .30 + blur(8) * .34 + blur(18) * .36) * 1.1); c = c + np.maximum(0, c.max(-1, keepdims=True) - 1) * .16; c = (1 - np.exp(-c * 1.35)) ** (1 / 2.2)
        c = 1 - (1 - c) * (1 - .62 * halo ** .85 * (1 - cover * solid * .8)[..., None]); c *= edge[..., None]; cover = np.maximum(cover * solid * edge, .8 * c.max(-1))      # what shines also hides, so colours hold against a bright sky
        out = np.dstack([c, 1 - .75 * cover]); rows.append(out.reshape(PY // 2, 2, PX // 2, 2, 4).mean((1, 3)))
    sheet = np.concatenate(rows); assert sheet.shape == (1024, 512, 4); root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'textures', 'trails_v345.webp')
    Image.fromarray((sheet.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(root, quality=80, alpha_quality=60, method=6, exact=True); print(os.path.getsize(root) // 1024, 'KB')
    if preview:
        big = [np.concatenate([np.full((8, 1024, 3), .5)] + [np.repeat(np.repeat((bg * (1 - (1 - r[..., 3:]) / .75) + r[..., :3] * 1.0).clip(0, 1), 2, 0), 2, 1) for r in rows[1:]]) for bg in (.10, .62)]; Image.fromarray((np.concatenate(big, 1) * 255).astype(np.uint8)).save(preview, quality=92)

if __name__ == '__main__':
    if sys.argv[1] == 'render': render(os.path.abspath(sys.argv[2]), sys.argv[3:] or list(NAMES))
    else: pack(*sys.argv[2:])
