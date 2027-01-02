"""Bake the first-person reloads of every weapon onto the HOF arms, in Blender (bpy):  python bake.py <motions> [id ...]

<motions> holds the clips motion.py read from the reference animations. Each one is re-aimed at our own weapon: the hand
closes on our magazine, handle or shell instead of the one it was animated with, and starts and ends on the grip the
game solves for that weapon (grips.json, dumped from the running game). Families without a reference are keyed here.
Writes assets/models/hands/reload_v339/<id>.json; everything is in the view rig's space (right +X, up +Y, muzzle -Z).
"""
import base64, json, math, pathlib, sys
import bpy  # noqa: F401  (brings mathutils)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = pathlib.Path(__file__).resolve().parent; REPO = HERE.parents[1]; sys.path.insert(0, str(HERE)); sys.dont_write_bytecode = True
from motion import FINGERS, Gltf, Hand, between, matq, qmat, unit  # noqa: E402

FPS = 60; OUT = 30; S = .93; V = lambda *a: np.array(a, float)
RADIUS = dict(index=.0088, middle=.0090, ring=.0085, pinky=.0076, thumb=.0100); TIP = dict(index=.0115, middle=.0121, ring=.0119, pinky=.0116, thumb=.0160)
PALM = [V(0, -.013, -.045), V(.018, -.013, -.060), V(-.018, -.013, -.062), V(.010, -.012, -.078), V(-.012, -.012, -.074)]
HANDS = {s: Hand(str(REPO), s) for s in ('left', 'right')}; GRIPS = json.loads((HERE / 'grips.json').read_text()); SCALE = dict(uzi=.84, mp5=.93, p90=.92, vector=.92, deagle=.88, m9=.84, python=.86, usp=.74)
ease = lambda u: (lambda c: c * c * (3 - 2 * c))(min(1., max(0., u)))


def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot(d): x, y, z = np.radians(d); return ry(y) @ rx(x) @ rz(z)


def slerp(a, b, u):
    if a @ b < 0: b = -b
    d = min(1., a @ b)
    if d > .9995: r = a + (b - a) * u; return r / np.linalg.norm(r)
    t = math.acos(d); return (math.sin((1 - u) * t) * a + math.sin(u * t) * b) / math.sin(t)


def frame(f, n):
    """Hand whose fingers point along f with the palm facing n (handFrame323 in the game)."""
    z = -unit(V(*f)); y = -V(*n); y = unit(y - z * (y @ z)); return np.stack([np.cross(y, z), y, z], 1)


class Pose:
    """Wrist position and rotation plus the fifteen finger rotations."""
    def __init__(self, p, q, F): self.p = np.array(p, float); self.q = np.array(q, float); self.F = F
    def mix(self, o, u): return Pose(self.p + (o.p - self.p) * u, slerp(self.q, o.q, u), np.array([slerp(a, b, u) for a, b in zip(self.F, o.F)]))
    def moved(self, p, R, about=np.zeros(3)): return Pose(R @ (self.p - about) + about + p, matq(R @ qmat(self.q)), self.F)
    def off(self, p=(0, 0, 0), d=(0, 0, 0), F=None): return Pose(self.p + V(*p), matq(rot(d) @ qmat(self.q)), self.F if F is None else F)


def fingers(side, curl, thumb=(.25, .35, .3), splay=0):
    """Finger rotations from three curl angles a finger (one row for all four, or a row each)."""
    H = HANDS[side]; rows = np.broadcast_to(np.array(curl, float), (4, 3)); out = []
    for i, f in enumerate(FINGERS):
        for k in (1, 2, 3): out.append(matq(H.q[f, k] @ (ry(splay * (i - 2.5)) if i and k == 1 else np.eye(3)) @ rx(-(thumb if i == 0 else rows[i - 1])[k - 1])))
    return np.array(out)


# Guns that get a magazine well with their magazine (v434): <id>_mag is the same gun with it fitted. Top of the magazine (y, z), as `well` in the game's CALIBRATION.
WELL = dict(hellrider=(-.045, -.155), m870=(.012, -.192), spas12=(-.019, -.215), m1014=(-.022, -.210))


class Gun:
    def __init__(self, id):
        boxed = id.endswith('_mag'); id = id.removesuffix('_mag'); self.id = id; path = REPO / 'assets/models/weapons'; f = next(p for p in (path / f'{id}_v430.glb', path / f'{id}_v431.glb', path / f'{id}_v400.glb', path / f'{id}_v420.glb') if p.exists()); g = Gltf(str(f)); g.tr = {}; k = SCALE.get(id, 1); gr = V(*GRIPS[id]['grip']); self.k = k; self.shift = gr * (1 - k); self.tri = {}
        for i, n in enumerate(g.nodes):
            if 'mesh' not in n: continue
            name = n.get('name', ''); role = next((r for r, keys in dict(mag=('magazine', 'feed', 'bullet'), bolt=('bolt',), slide=('_slide',), pump=('_pump',), cylinder=('_cylinder',), barrels=('_barrels',), cover=('_cover',)).items() if any(x in name for x in keys)), 'body'); M = g.world(i, 0, {})
            for pr in g.j['meshes'][n['mesh']]['primitives']: P = g.acc(pr['attributes']['POSITION'])[:, :3] @ M[:3, :3].T + M[:3, 3]; self.tri.setdefault(role, []).append((P * k + self.shift)[g.acc(pr['indices']).reshape(-1, 3).astype(int)])
        if boxed:
            m = Gltf(str(REPO / ('assets/models/attachments/v433/att_%s.glb' % ('sn_ext' if id == 'hellrider' else 'sg_box')))); m.tr = {}
            for i, n in enumerate(m.nodes):
                if 'mesh' not in n: continue
                M = m.world(i, 0, {})
                for pr in m.j['meshes'][n['mesh']]['primitives']: P = m.acc(pr['attributes']['POSITION'])[:, :3] @ M[:3, :3].T + M[:3, 3]; self.tri.setdefault('mag', []).append((P * (1, .525 if id == 'hellrider' else 1, 1) + (0, *WELL[id]))[m.acc(pr['indices']).reshape(-1, 3).astype(int)])
        self.tri = {r: np.concatenate(t) for r, t in self.tri.items()}; self.tree = {}
        self.grip = {s: Pose(GRIPS[id][s]['p'], GRIPS[id][s]['q'], np.array([GRIPS[id][s]['F'].get(f'{f}{j}') or matq(HANDS[s].q[f, j]) for f in FINGERS for j in (1, 2, 3)])) for s in ('left', 'right')}

    def bvh(self, *roles):
        if roles not in self.tree: T = np.concatenate([self.tri[r] for r in roles if r in self.tri]); self.tree[roles] = BVHTree.FromPolygons([Vector(p) for p in T.reshape(-1, 3)], np.arange(len(T) * 3).reshape(-1, 3).tolist())
        return self.tree[roles]

    def box(self, role): P = self.tri[role].reshape(-1, 3); return P.min(0), P.max(0)

    def magazine(self):
        """Top centre of the magazine, its axis (down and out of the gun) and where it leaves the magazine well."""
        P = self.tri['mag'].reshape(-1, 3); hi, lo = P[:, 1].max(), P[:, 1].min(); top = P[P[:, 1] > hi - .012].mean(0); bot = P[P[:, 1] < lo + .02].mean(0); top[0] = bot[0] = (P[:, 0].min() + P[:, 0].max()) / 2
        if (hi - lo) < .04: return top, V(0, -1, 0), hi
        z0, z1 = P[:, 2].min(), P[:, 2].max(); B = self.tri['body'].reshape(-1, 3); near = B[(abs(B[:, 0]) < .02) & (B[:, 2] > z0 + .01) & (B[:, 2] < z1 - .01) & (B[:, 1] < hi) & (B[:, 1] > lo)]
        return top, unit(bot - top), float(np.percentile(near[:, 1], 4)) if len(near) else hi


def touches(tree, p, r): return tree.find_nearest(Vector(p), r)[0] is not None


def close(side, p, R, tree, start=0, limit=(1.45, 1.75, 1.05), thumb=dict(start=(-.25, 0, 0), max=(.5, .6, .6), oppose=0, forward=0), pad=0):
    """Close each finger joint by joint until it meets the surface (closeHand323 in the game)."""
    H = HANDS[side]; out = []
    for f in FINGERS:
        o = thumb if f == 'thumb' else dict(start=(start,) * 3, max=limit); cur = list(o['start']); frm = list(cur); top = o['max']; r = RADIUS[f] * S * .94 + pad; m = -1 if side == 'left' else 1; lens = [np.linalg.norm(H.t[f, 2]), np.linalg.norm(H.t[f, 3]), TIP[f]]
        def local(k):
            q = H.q[f, k + 1]
            if k == 0 and f == 'thumb': q = rz(m * o.get('oppose', 0)) @ ry(-m * o.get('forward', 0)) @ q
            return q @ rx(-cur[k])
        def hit(lo=0):
            Q, x = R, p
            for k in range(3):
                x = x + Q @ H.t[f, k + 1] * S; Q = Q @ local(k)
                if k >= lo and any(touches(tree, x + Q @ V(0, 0, -lens[k] * S * t), r * (.92 if k == 2 else 1)) for t in ((.35, .8) if k == 2 else (.5, .95))): return k
            return 3
        for _ in range(8):
            if hit() == 3: break
            cur[0] -= .07
        free = 0
        for _ in range(40):
            old = list(cur); moved = False
            for k in range(free, 3):
                if cur[k] < top[k] - 1e-4: cur[k] += (top[k] - frm[k]) / 26; moved = True
            if not moved: break
            h = hit(free)
            if h < 3: cur[free:] = old[free:]; free = max(free, h) + 1
            if free > 2: break
        out += [matq(local(k)) for k in range(3)]
    return np.array(out)


def lay(side, target, R, tree, back=.05, anchor=V(0, -.013, -.052), pad=0, **kw):
    """Bring the palm onto `target` along its own normal until it rests on the surface, then close the fingers."""
    N = R @ V(0, -1, 0); p = target - R @ (anchor * V(-1 if side == 'left' else 1, 1, 1)) * S - N * back
    for _ in range(int((back + .05) / .0015)):
        if any(touches(tree, p + N * .0015 + R @ (o * S), .0035 + pad) for o in PALM): break
        p = p + N * .0015
    return Pose(p, matq(R), close(side, p, R, tree, pad=pad, **kw))


def track(keys, t, width=None):
    """Smooth curve through (time, values) keys: Hermite with flattened extremes, so nothing overshoots."""
    T = np.array([k[0] for k in keys], float); Y = np.array([np.atleast_1d(k[1]) for k in keys], float); t = np.clip(t, T[0], T[-1]); i = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(T) - 2); h = np.diff(T)[:, None]; d = np.diff(Y, axis=0) / h; m = np.zeros_like(Y)
    for k in range(1, len(T) - 1): a, b = d[k - 1], d[k]; m[k] = np.where(a * b > 0, 2 * a * b / (a + b + 1e-12 * np.sign(a + b)), 0)
    u = ((t - T[i])[:, None] / h[i]); return Y[i] * (1 + 2 * u) * (1 - u) ** 2 + m[i] * h[i] * u * (1 - u) ** 2 + Y[i + 1] * u * u * (3 - 2 * u) + m[i + 1] * h[i] * u * u * (u - 1)


def smooth(X, sigma):
    if sigma <= 0: return X
    n = int(3 * sigma * FPS) + 1; w = np.exp(-.5 * (np.arange(-n, n + 1) / (sigma * FPS)) ** 2); w /= w.sum(); P = np.concatenate([np.repeat(X[:1], n, 0), X, np.repeat(X[-1:], n, 0)]); return np.stack([np.convolve(P[:, k], w, 'valid') for k in range(X.shape[1])], 1)


def aligned(Q):
    Q = np.array(Q)
    for i in range(1, len(Q)):
        if Q[i] @ Q[i - 1] < 0: Q[i] = -Q[i]
    return Q


class Clip:
    """One animation sampled at FPS. left/right: (time, pose or function of time) keys; a pose shared by two keys is held."""
    def __init__(self, gun, dur):
        self.g = gun; self.dur = dur; self.t = np.linspace(0, dur, FPS // OUT * round(dur * OUT) + 1); n = len(self.t); self.gun = np.zeros((n, 6)); self.mag = None; self.show = None; self.parts = {}; self.cues = []; self.hand = {}; self.free = {}; self.seat = None; self.ready = dur

    def keys(self, side, keys, sigma=.028):
        """Blend from key to key. Between two keys with the same generator the hand is locked to it (a contact)."""
        G = [(k[0], (lambda q: (lambda t: q))(k[1]) if isinstance(k[1], Pose) else k[1], k[1], V(*(k[2] if len(k) > 2 else (0, 0, 0)))) for k in keys]; out = []; lock = np.zeros(len(self.t))
        for i, t in enumerate(self.t):
            j = max(0, min(len(G) - 2, sum(k[0] <= t + 1e-9 for k in G) - 1)); a, b = G[j], G[j + 1]
            if a[2] is b[2]: out.append(a[1](t)); lock[i] = 1; continue
            u = (t - a[0]) / (b[0] - a[0]); q = a[1](t).mix(b[1](t), ease(u)); q.p = q.p + b[3] * math.sin(math.pi * min(1, max(0, u))); out.append(q)
        P = np.array([q.p for q in out]); Q = aligned([q.q for q in out]); F = np.array([q.F for q in out])
        for k in range(15): F[:, k] = aligned(F[:, k])
        soft = np.minimum(1, smooth(lock[:, None], .012)[:, 0] * 2) * lock; soft = soft[:, None]; Ps = smooth(P, sigma); Qs = smooth(Q, sigma); P = Ps + (P - Ps) * soft; Q = Qs + (Q - Qs) * soft; F = smooth(F.reshape(len(F), -1), sigma).reshape(F.shape)
        home = self.g.grip[side]; self.hand[side] = P, Q / np.linalg.norm(Q, axis=1, keepdims=True), F / np.linalg.norm(F, axis=2, keepdims=True); self.free[side] = np.array([1 - self.homing(side, G, t) for t in self.t]); return self

    def homing(self, side, G, t):
        j = max(0, min(len(G) - 2, sum(k[0] <= t + 1e-9 for k in G) - 1)); a, b = G[j], G[j + 1]; h = lambda k: 1. if k[2] is self.g.grip[side] else 0.; u = ease((t - a[0]) / (b[0] - a[0])); return h(a) + (h(b) - h(a)) * u

    def move(self, keys, sigma=.02): self.gun = self.gun + smooth(track(keys, self.t) * np.array([1, 1, 1, *[math.pi / 180] * 3]), sigma); return self

    def knock(self, t, v, tau=.055):
        """The jolt of a part hitting home: a fast hit that rings out (metres, degrees)."""
        d = np.clip(self.t - t, 0, None) / tau; self.gun = self.gun + (d * np.exp(1 - d) * np.cos(d * .9))[:, None] * np.array(v) * np.array([1, 1, 1, *[math.pi / 180] * 3]); return self

    def data(self):
        step = FPS // OUT; I = np.arange(0, len(self.t), step); cols = [self.gun[:, :3], aligned([matq(ry(y) @ rx(x) @ rz(z)) for x, y, z in self.gun[:, 3:]])]; head = ['gun:7']; bend = []
        for s in ('left', 'right'):
            if s in self.hand: P, Q, F = self.hand[s]; cols += [P, Q, self.home(s)[:, None]]; bend.append(F.reshape(len(F), -1)); head.append(s + ':8')
        if self.mag is not None: P, Q = self.mag; cols += [P, aligned(Q), (np.ones(len(P)) if self.show is None else self.show)[:, None]]; head.append('mag:8')
        for k, (_, P, Q) in getattr(self, 'pose', {}).items(): cols += [P, Q, np.ones((len(P), 1))]; head.append(k + ':8')
        if hasattr(self, 'prop'): X = np.array(self.prop); X[:, 3:7] = aligned(X[:, 3:7]); cols.append(X); head.append('prop:8')
        for k, v in self.parts.items(): cols.append(np.asarray(v, float)[:, None]); head.append(k + ':1')
        X = np.concatenate(cols, 1)[I]; assert np.isfinite(X).all() and abs(X).max() <= 1.001, (self.g.id, abs(X).max()); return dict(dur=round(self.dur, 3), ready=round(self.ready, 3), seat=self.seat and round(self.seat, 3), n=len(X), tracks=head, cues=[[round(t / self.dur, 3), *c] for t, *c in self.cues], data=base64.b64encode((np.clip(X, -1, 1) * 32767).round().astype('<i2').tobytes()).decode(), fingers=base64.b64encode((np.concatenate(bend, 1)[I] * 127).round().astype('i1').tobytes()).decode())

    def home(self, s): n = len(self.t); return np.maximum(1 - self.free[s], [ease(1 - min(i, n - 1 - i) / 9) for i in range(n)])


class Source:
    """A reference clip: gun motion plus the hand track, re-aimed at our grip and magazine."""
    def __init__(self, gun, folder, name, mag, hold, window, grips, hold_pose=None):
        d = json.loads((folder / f'{name}.json').read_text()); self.F = d['frames']; self.T = np.array([f['t'] for f in self.F]); self.mag = mag; self.seat = V(*d['seat'][mag][2]); self.t0, self.t1 = window; self.hold = hold; self.grips = grips; self.g = gun; self.R0 = qmat(self.F[0]['gun'][3:]); self.p0 = V(*self.F[0]['gun'][:3])
        ref = self.raw(sum(hold[0]) / 2); m, Rm = self.magraw(sum(hold[0]) / 2); self.K = (Rm.T @ (ref.p - self.seat - m), matq(Rm.T @ qmat(ref.q))); self.G = self.raw(0); top, axis, well = gun.magazine(); self.top = top; self.axis = axis
        if hold_pose is None:
            y = well - .050; at = top + axis * ((y - top[1]) / axis[1]); hold_pose = lay('left', at, qmat(self.K[1]), gun.bvh('mag'))
        self.Ko = hold_pose

    def at(self, key, t):
        i = int(np.clip(np.searchsorted(self.T, t) - 1, 0, len(self.T) - 2)); u = float(np.clip((t - self.T[i]) / (self.T[i + 1] - self.T[i]), 0, 1)); return V(*self.F[i][key]), V(*self.F[i + 1][key]), u

    def raw(self, t, side='left'):
        a, b, u = self.at(side, t); fa, fb, _ = self.at(side + 'F', t); return Pose(a[:3], a[3:], fa.reshape(15, 4)).mix(Pose(b[:3], b[3:], fb.reshape(15, 4)), u)

    def magraw(self, t):
        a, b, u = self.at(self.mag, t); return a[:3] + (b[:3] - a[:3]) * u, qmat(slerp(a[3:7], b[3:7], u))

    def weight(self, spans, t, pad): return max(ease(1 - (s - t) / pad) if t < s else ease(1 - (t - e) / pad) if t > e else 1. for s, e in spans)

    def left(self, t):
        """Position and turn are kept relative to whatever the hand is on: our grip, or our magazine wherever it is."""
        h = self.raw(t); m, Rm = self.magraw(t); R = qmat(h.q); g = Pose(self.g.grip['left'].p + h.p - self.G.p, matq(R @ qmat(self.G.q).T @ qmat(self.g.grip['left'].q)), h.F); rel = Rm.T @ (h.p - self.seat - m) - self.K[0]; turn = Rm.T @ R @ qmat(self.K[1]).T; q = Pose(self.top + m + Rm @ (self.Ko.p - self.top + rel), matq(Rm @ turn @ qmat(self.Ko.q)), h.F)
        after = [s for s in self.hold if s[0] <= t]; e = [x for s in self.hold for x in s]; edges = sorted([x for s in self.grips for x in s] + e); wm = self.weight(self.hold, t, .30); wg = self.weight(self.grips, t, .30); w = wm / (wm + wg) if wm + wg > 1e-6 else ease(.5 + (0 if not after else .0)); o = g.mix(q, w)
        fm = self.weight(self.hold, t, .13); fg = self.weight(self.grips, t, .13); F = o.F
        for u, target in ((fm, self.Ko.F), (fg, self.g.grip['left'].F)): F = np.array([slerp(a, b, u) for a, b in zip(F, target)])
        return Pose(o.p, o.q, F)

    def gunmove(self, t):
        a, b, u = self.at('gun', t); R = qmat(slerp(a[3:], b[3:], u)) @ self.R0.T; x = math.asin(max(-1, min(1, -R[1, 2]))); y = math.atan2(R[0, 2], R[2, 2]); z = math.atan2(R[1, 0], R[1, 1]); return np.array([*(a[:3] + (b[:3] - a[:3]) * u - self.p0), x, y, z])

    def play(self, c, warp, k=(1, 1, 1, 1)):
        """Fill the clip from this source; warp maps clip time to source time."""
        c.gun = np.array([self.gunmove(warp(t)) for t in c.t]) * np.array([*k[:3], *[k[3]] * 3]); M = [self.magraw(warp(t)) for t in c.t]; c.mag = np.array([m for m, _ in M]), aligned([matq(r) for _, r in M]); return lambda t: self.left(warp(t))

    def right(self, t, handle, grab, bolt):
        """Firing hand leaving the grip for the charging handle: thumb and fingertips land on our handle."""
        h = self.raw(t, 'right'); g0 = self.raw(0, 'right'); G = self.g.grip['right']; R = qmat(h.q); g = Pose(G.p + h.p - g0.p, matq(R @ qmat(g0.q).T @ qmat(G.q)), h.F)
        if not hasattr(self, 'pinch'): r = self.raw(sum(grab) / 2, 'right'); self.pinch = r.p + qmat(r.q) @ pads('right', r.F) - bolt(sum(grab) / 2)
        q = Pose(h.p + handle - self.pinch, h.q, h.F); w = self.weight([grab], t, .16); o = g.mix(q, w); u = 1 - ease(np.linalg.norm(h.p - g0.p) / .012); return Pose(o.p, o.q, np.array([slerp(a, b, u) for a, b in zip(o.F, G.F)]))


def pads(side, F):
    """Where the index finger and thumb meet, from the wrist."""
    H = HANDS[side]; f, _ = H.points({(n, k): qmat(F[i * 3 + k - 1]) for i, n in enumerate(FINGERS) for k in (1, 2, 3)}, S); return (f['index'][3] + f['index'][2]) / 2


MOTIONS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
linear = lambda a, b, dur: (lambda t: a + (b - a) * t / dur)


AK_VIEW = (1, .35, .5, .75)


def ak_tac(g, dur):
    s = Source(g, MOTIONS, 'ak74m_Reload_Fast', 'Magazine_51', [(.36, 1.28)], (0, 1.62), [(-1, .02), (1.58, 9)]); c = Clip(g, dur); w = linear(0, 1.62, dur); inv = lambda t: t / 1.62 * dur
    L = s.play(c, w, AK_VIEW); c.move([(0, [0] * 6), (inv(.3), [-.012, .022, -.03, 0, 6, -13]), (inv(1.2), [-.012, .024, -.03, 0, 6, -15]), (dur, [0] * 6)]).knock(inv(1.16), [0, .007, .004, 1.8, 0, 1.2]); c.keys('left', [(0, g.grip['left']), (.04, L), (dur - .04, L), (dur, g.grip['left'])], 0); c.seat = inv(1.19); c.ready = dur - .12; c.cues = [(inv(.43), 'mag_out', 1), (inv(1.13), 'mag_in', 1)]; return c


def ak_empty(g, dur):
    s = Source(g, MOTIONS, 'ak74m_Reload_Complete', 'Magazine_51', [(.33, 1.36)], (0, 2.68), [(-1, .02), (1.68, 9)]); c = Clip(g, dur); w = linear(0, 2.68, dur); inv = lambda t: t / 2.68 * dur
    L = s.play(c, w, AK_VIEW); c.move([(0, [0] * 6), (inv(.3), [-.012, .022, -.03, 0, 6, -13]), (inv(1.25), [-.012, .024, -.03, 0, 6, -15]), (inv(1.7), [.01, .02, -.03, 0, 0, 7]), (inv(2.2), [.01, .02, -.03, 0, 0, 7]), (dur, [0] * 6)]).knock(inv(1.16), [0, .007, .004, 1.8, 0, 1.2]).knock(inv(2.2), [0, .002, -.006, -1.2, 0, 0]); c.keys('left', [(0, g.grip['left']), (.04, L), (inv(1.72), L), (inv(1.74), g.grip['left']), (dur, g.grip['left'])], 0)
    lo, hi = g.box('bolt'); handle = V(hi[0] - .008, *((g.tri['bolt'].reshape(-1, 3)[g.tri['bolt'].reshape(-1, 3)[:, 0] > hi[0] - .008]).mean(0)[1:])); pull = lambda t: s.at('Slide_53', t)
    bolt = lambda t: (lambda a, b, u: a[:3] + (b[:3] - a[:3]) * u)(*pull(t)); R = lambda t: s.right(w(t), handle, (1.88, 2.16), bolt); G = g.grip['right']
    c.keys('right', [(0, G), (inv(1.42), G), (inv(1.44), R), (dur - .03, R), (dur, G)], 0); v = np.array([bolt(w(t))[2] for t in c.t]); c.parts['bolt'] = np.clip(v / .05, 0, 1); c.moves = {'bolt': {'move': [0, 0, .05]}}
    c.seat = inv(1.19); c.ready = dur - .15; c.cues = [(inv(.45), 'mag_out', 1), (inv(1.13), 'mag_in', 1), (inv(1.95), 'charge', 1)]; return c


def ar_lift(c, inv):
    """Bring the magazine well up into view."""
    up = [.012, .040, -.060, 4, 3, -5]; c.move([(0, [0] * 6), (inv(.75), up), (inv(2.15), up), (c.dur, [0] * 6)]).knock(inv(2.09), [0, .008, .004, 1.8, 0, 1.2])


def ar_tac(g, dur):
    a, b = .17, 2.72; s = Source(g, MOTIONS, 'm4_Reload', 'Mag1_j', [(.62, 2.2)], (a, b), [(-1, .2), (2.66, 9)]); c = Clip(g, dur); w = linear(a, b, dur); inv = lambda t: (t - a) / (b - a) * dur
    L = s.play(c, w); ar_lift(c, inv); c.keys('left', [(0, g.grip['left']), (.04, L), (dur - .04, L), (dur, g.grip['left'])], 0); c.seat = inv(2.12); c.ready = dur - .12; c.cues = [(inv(.82), 'mag_out', 1), (inv(2.05), 'mag_in', 1)]; return c


def ar_empty(g, dur):
    a, b = .2, 3.2; s = Source(g, MOTIONS, 'm4_Reload_Empty', 'Mag1_j', [(.62, 2.2)], (a, b), [(-1, .25), (3.14, 9)]); c = Clip(g, dur); w = linear(a, b, dur); inv = lambda t: (t - a) / (b - a) * dur
    L = s.play(c, w); ar_lift(c, inv); c.keys('left', [(0, g.grip['left']), (.04, L), (dur - .04, L), (dur, g.grip['left'])], 0); c.seat = inv(2.12); c.ready = dur - .14; c.cues = [(inv(.85), 'mag_out', 1), (inv(2.08), 'mag_in', 1), (inv(2.62), 'charge', .9)]; return c


# ---- keyed by hand: families without a reference clip ----
HOLD, PISTOL, HEAVY = V(.09, -.154, -.205), V(.085, -.110, -.320), V(.09, -.154, -.265); LMG = V(.110, -.180, -.290)  # where the game holds the firing grip, from the eye
RELAX = lambda side='left': fingers(side, (.38, .55, .35))


def steps(*k): return [(t, v) for t, v in k]
def curve(keys): return lambda t: track(keys, np.array([t]))[0]


def pull(t, a, b, c, d):
    """0 to 1 over a..b, held to c, snapped back by d."""
    return ease((t - a) / (b - a)) if t < c else 1 - min(1, max(0, (t - c) / (d - c))) ** 2


class Keyed(Clip):
    def eye(self, p, t):
        """The point of the weapon's space that sits at p in front of the eye at time t."""
        i = min(len(self.t) - 1, int(round(t * FPS))); m = self.gun[i]; R = ry(m[4]) @ rx(m[3]) @ rz(m[5]); return R.T @ (V(*p) - (PISTOL if self.g.id in ('deagle', 'm9', 'usp', 'python', 'uzi') else HEAVY if self.g.id in ('awp', 'm24', 'hellrider') else LMG if self.g.id == 'm249' else HOLD) - m[:3]) + self.grip

    @property
    def grip(self): return V(*GRIPS[self.g.id]['grip'])

    def away(self, t, p=(-.10, -.40, -.12), f=(.45, .55, -.7), n=(.3, .75, .4)): return Pose(self.eye(p, t), matq(frame(f, n)), RELAX())

    def carry(self, keys, show=None, top=None):
        """Magazine motion from keys of (x, y, z, turn x, y, z); returns the hold that follows it."""
        f = curve([(t, [*v[:3], *np.radians(v[3:] if len(v) > 3 else (0, 0, 0))]) for t, v in keys]); top = self.g.magazine()[0] if top is None else top; at = lambda t: (lambda x: (x[:3], ry(x[4]) @ rx(x[3]) @ rz(x[5])))(f(t))
        M = [at(t) for t in self.t]; self.mag = np.array([m for m, _ in M]), aligned([matq(R) for _, R in M]); self.show = np.array([1. if show is None or show(t) else 0. for t in self.t]); return lambda K: (lambda t: K.moved(*at(t), top))


def hook(g, point, side='left', f=(.80, .30, -.52), n=(.30, -.30, .90), curl=(.75, .95, .55), ahead=.010):
    """Index and middle finger hooked in front of a charging handle, thumb over it."""
    R = frame(f, n); F = fingers(side, curl, (.35, .5, .4)); return Pose(V(*point) + V(0, 0, -ahead) - R @ pads(side, F), matq(R), F)


def charge(c, side, t0, t1, t2, t3, travel, K, part='bolt'):
    """Hand on the handle at t0, pulled by t1, let go at t2, home at t3."""
    v = lambda t: pull(t, t0, t1, t2, t3); c.parts[part] = np.array([v(t) if t >= t0 else 0. for t in c.t]); c.moves = {**getattr(c, 'moves', {}), part: {'move': [0, 0, travel]}}
    return lambda t: K.off((0, 0, travel * min(1, v(t)) if t0 <= t <= t2 else (travel if t > t2 else 0)))


def handle(g, part='bolt', side=-1):
    P = g.tri[part].reshape(-1, 3); x = P[:, 0] * side; return P[x > x.max() - .012].mean(0)


def magazine_then_charge(src, clip, mag, hold, end, view, cues, travel, hand=None):
    """Reference magazine change, then the support hand works the charging handle on its way back to the grip."""
    def make(g, dur):
        cut = hold[1]; tail = .95; w = lambda t: min(t * scale, cut + .02); scale = (cut + tail) / dur; s = Source(g, MOTIONS, clip, mag, [hold], (0, end), [(-1, .02 if src == 'ak' else .25)]); c = Keyed(g, dur); inv = lambda t: t / scale
        L = s.play(c, w, view); c.move([(0, [0] * 6), (inv(.3), [-.012, .022, -.03, 0, 6, -11 if src == 'ak' else 0]), (inv(cut - .05), [-.012, .024, -.03, 0, 6, -11 if src == 'ak' else 0]), (inv(cut + .25), [.012, .026, -.02, -3, -5, 6]), (inv(cut + .5), [.012, .026, -.02, -3, -5, 6]), (dur, [0] * 6)])
        back = np.array([1 - ease((t * scale - cut - .5) / (tail - .5)) for t in c.t])[:, None]; keep = c.gun.copy(); c.gun = keep * back; K = (hand or hook)(g, handle(g)); H = charge(c, 'left', inv(cut + .30), inv(cut + .46), inv(cut + .49), inv(cut + .54), travel, K); c.keys('left', [(0, g.grip['left']), (.04, L), (inv(cut), L), (inv(cut + .28), H, (-.03, 0, 0)), (inv(cut + .50), H), (dur - .03, g.grip['left'], (-.03, -.01, 0)), (dur, g.grip['left'])], .02)
        c.knock(inv(cues[1]), [0, .007, .004, 1.8, 0, 1.2]).knock(inv(cut + .46), [0, 0, .008, 1.2, 0, 0]).knock(inv(cut + .53), [0, .001, -.008, -1.4, 0, 0]); c.seat = inv(cues[1] + .06); c.ready = dur - .14; c.cues = [(inv(cues[0]), 'mag_out', 1), (inv(cues[1]), 'mag_in', 1), (inv(cut + .36), 'charge', 1)]; return c
    return make


ak_left = lambda travel: magazine_then_charge('ak', 'ak74m_Reload_Fast', 'Magazine_51', (.36, 1.28), 1.62, AK_VIEW, (.43, 1.13), travel)
ar_left = lambda travel: magazine_then_charge('ar', 'm4_Reload', 'Mag1_j', (.62, 2.2), 2.72, (1, 1, 1, 1), (.82, 2.05), travel)


def pistol(empty, knob=0):
    """The spent magazine drops free; a new one comes up in the palm, goes in and is seated with the heel of the hand."""
    def make(g, dur):
        c = Keyed(g, dur); T = lambda u: u * (dur if not knob else dur * .72); G = g.grip['left']; top, ax, _ = g.magazine(); lo = g.box('mag')[0][1]; L = (top[1] - lo) / -ax[1]; base = top + ax * L; q = [-.01, .065, -.02, 14, 6, -20] if knob else [0, .035, -.01, 14, 10, -24]
        c.move([(0, [0] * 6), (T(.16), [0, .030, .005, 17, 8, -20]), (T(.42), q), (T(.74), q), (T(.95) if knob else dur, [0, .02, 0, 4, 2, -4] if knob else [0] * 6), (dur, [0] * 6)] if knob else [(0, [0] * 6), (T(.16), [0, .030, .005, 17, 8, -20]), (T(.42), q), (T(.76), q), (dur, [0] * 6)])
        R = frame((.42, .38, -.82), (.12, .90, .42)); K = lay('left', base, R, g.bvh('mag'), back=.04, anchor=V(.006, -.013, -.058), limit=(1.2, 1.3, .8), thumb=dict(start=(-.2, 0, 0), max=(.7, .8, .6), oppose=.5, forward=0)); open_ = Pose(K.p, K.q, fingers('left', ((.10, .25, .2), (.12, .3, .2), (.16, .34, .25), (.2, .4, .3)), (-.15, .15, .1)))
        t0 = T(.10); fall = lambda t: min(.75, 4.8 * (t - t0) ** 2 + .35 * (t - t0)); gone = T(.34); axis = lambda d: list(ax * d); out = L * .98; hand = c.eye((-.09, -.36, -.13), T(.36)) - top; keys = [(0, [0, 0, 0]), (t0, [0, 0, 0])]
        for k in range(1, 8): t = t0 + (gone - t0) * k / 7; d = fall(t); down = ax * min(d, L) + V(0, -1, 0) * max(0, d - L); keys.append((t, [*down, 0, 0, -30 * max(0, d - L)]))
        keys += [(gone + .012, [*hand, 0, 0, 14]), (T(.38), [*hand, 0, 0, 14]), (T(.545), [*(ax * out + V(-.004, 0, .004)), 0, 0, 2]), (T(.60), axis(L * .72)), (T(.665), axis(L * .16)), (T(.70), axis(L * .15)), (T(.745), [0, 0, 0]), (dur, [0, 0, 0])]
        on = c.carry(keys, lambda t: t < gone or t > gone + .012); A = c.away(T(.34)); H = on(K); O = on(open_); seq = [(0, G), (T(.05), G), (T(.33), A, (-.02, .01, .02)), (T(.40), H), (T(.60), H), (T(.67), O), (T(.77), O)]
        if knob: h = hook(g, handle(g, side=1) * V(0, 1, 1), f=(.90, -.10, -.42), n=(.12, -.72, .68)); N = charge(c, 'left', T(.99), T(1.09), T(1.11), T(1.16), knob, h); c.keys('left', seq + [(T(.97), N, (-.05, .03, 0)), (T(1.12), N), (dur - .03, G, (-.04, .02, 0)), (dur, G)], .022)
        else: c.keys('left', seq + [(dur - .05, G, (-.02, -.01, .01)), (dur, G)], .022)
        c.knock(T(.745), [0, .012, .004, 3.5, 0, 1.5]); c.seat = T(.75); c.ready = dur - .12; c.cues = [(T(.09), 'mag_out', 1), (T(.735), 'mag_in', 1)]
        if knob: c.cues.append((T(1.0), 'charge', 1.1)); c.knock(T(1.15), [0, 0, -.006, -1.5, 0, 0])
        if 'slide' in g.tri:
            c.moves = {'slide': {'move': [0, 0, .034], 'shot': 1, 'lock': 1}}
            if empty: r = T(.84); c.parts['slide'] = np.array([1 - ease((t - r) / .035) for t in c.t]); c.cues.append((r, 'slide', 1.05)); c.knock(r + .03, [0, -.002, -.007, -3, 0, 0])
        return c
    return make


def rounds(end):
    """Tube shotguns: three trips from the belt to the loading port, thumb pushing each shell in; `end` works the action."""
    def make(g, dur):
        c = Keyed(g, dur); G = g.grip['left']; T = lambda u: u * dur; body = g.tri['body'].reshape(-1, 3); port = V(0, float(np.percentile(body[(abs(body[:, 0]) < .012) & (abs(body[:, 2] + PORT[g.id]) < .02) & (body[:, 1] > -.05) & (body[:, 1] < .03), 1], 3)), -PORT[g.id]); q = [-.01, .045, -.02, 16, 14, -34]
        last = .74 if end else .82; c.move([(0, [0] * 6), (T(.13), q), (T(last), q), (T(last + .1), [0, .012, 0, 3, 2, -4]), (dur, [0] * 6)]); R = frame((.52, .34, -.78), (.30, .82, .48)); F = fingers('left', ((.55, .75, .5), (.65, .85, .55), (.85, 1.0, .6), (.95, 1.1, .6)), (.35, .3, .2)); tip = pads('left', F)
        seat = Pose(port + V(0, -.012, .030) - R @ tip, matq(R), F); K = [(0, G), (T(.02), G)]; shell = np.zeros((len(c.t), 8)); shell[:, 6] = 1; n = 3; a, b = .16, last - .03; d = (b - a) / n; c.cues = []
        for i in range(n):
            t = a + i * d; A = c.away(T(t), (-.06, -.33, -.16), (.52, .34, -.78), (.30, .82, .48)); P = Pose(A.p, A.q, F); near = seat.off((0, -.022, .052)); deep = seat.off((.002, .010, -.030)); K += [(T(t), P), (T(t + d * .50), near, (-.01, -.01, 0)), (T(t + d * .74), deep), (T(t + d * .82), deep.off((0, -.012, .012)))]; c.cues.append((T(t + d * .60), 'shell_in', 1 + .03 * i)); c.knock(T(t + d * .74), [0, .006, -.004, 1.6, 0, .8])
        K += [(T(last + .09), G, (-.02, -.01, 0)), (dur, G)]
        if end == 'pump':
            v = lambda t: pull(t, T(last + .11), T(last + .165), T(last + .175), T(last + .225)) if t > T(last + .11) else 0; mv = lambda t: G.off((0, 0, .075 * v(t))); K = K[:-1] + [(T(last + .10), mv), (T(last + .23), mv), (dur, G)]; c.parts['pump'] = np.array([v(t) for t in c.t]); c.moves = {'pump': {'move': [0, 0, .075]}}; c.cues.append((T(last + .11), 'pumpcycle', 1)); c.knock(T(last + .16), [0, -.004, .010, 2, 0, 0]).knock(T(last + .225), [0, .002, -.010, -1.5, 0, 0])
        elif end == 'bolt': c.parts['bolt'] = np.array([1. if t < T(last + .06) else 1 - ease((t - T(last + .06)) / .04) for t in c.t]); c.cues.append((T(last + .06), 'charge', 1.05)); c.knock(T(last + .09), [0, 0, -.008, -1.5, 0, 0])
        if 'bolt' in g.tri: c.moves = {'bolt': {'move': [0, 0, .06], 'shot': 1, 'lock': 1}}
        c.keys('left', K, .02); H = c.hand['left']
        for j, t in enumerate(c.t):
            u = (t / dur - a) / d; k = int(max(0, min(n - 1, math.floor(u)))); f = u - k; R_ = qmat(H[1][j]); p = H[0][j] + R_ @ tip; shell[j] = [*p, *matq(np.eye(3)), 1 if 0 <= f < .76 and u >= 0 and u < n else 0]
        c.prop = shell; c.seat = T(b); c.ready = dur - .1; return c
    return make


def pump_cycle(g, dur):
    c = Keyed(g, dur); G = g.grip['left']; v = lambda t: pull(t, .28 * dur, .56 * dur, .60 * dur, .88 * dur) if t > .28 * dur else 0; mv = lambda t: G.off((0, 0, .075 * v(t))); c.keys('left', [(0, G), (.1 * dur, mv), (.9 * dur, mv), (dur, G)], .01); c.parts['pump'] = np.array([v(t) for t in c.t]); c.moves = {'pump': {'move': [0, 0, .075]}}
    return c.move([(0, [0] * 6), (.54 * dur, [0, -.006, .012, 3.2, 1, -4]), (.86 * dur, [0, .002, -.008, -.8, 0, 1]), (dur, [0] * 6)]).knock(.56 * dur, [0, 0, .006, 1, 0, 0])


def bolt_work(c, t, between=()):
    """Right hand lifts the bolt handle, draws it back, runs it home and turns it down; t = (reach, up, back, home, down[, let go from the back]).
    `between` holds what the hand does while the bolt stays open."""
    g = c.g; G = g.grip['right']; P = g.tri['bolt'].reshape(-1, 3); knob = P[P[:, 0] > P[:, 0].max() - .010].mean(0); axis = V(0, BORE[g.id], knob[2]); travel = .085; back = t[5] if len(t) > 5 else t[2] + .03; turn = curve([(0, 0), (t[0], 0), (t[1], 1), (t[3], 1), (t[4], 0), (c.dur + 1, 0)]); draw = curve([(0, 0), (t[1], 0), (t[2], 1), (back, 1), (t[3], 0), (c.dur + 1, 0)])
    at = lambda x: (V(0, 0, travel * draw(x)[0]), rz(math.radians(52) * turn(x)[0])); K = hook(g, knob, 'right', **KNOB); roll = lambda x: rz(math.radians(20) * turn(x)[0]); H = lambda x: (lambda d, R: Pose(R @ (knob - axis) + axis + d + roll(x) @ (K.p - knob), matq(roll(x) @ qmat(K.q)), K.F))(*at(x))
    M = [at(x) for x in c.t]; c.pose = {**getattr(c, 'pose', {}), 'bolt': (axis, np.array([m for m, _ in M]), aligned([matq(R) for _, R in M]))}
    c.keys('right', [(0, G), (max(.01, t[0] - .16), G), (t[0], H, (.02, .02, .01)), *([(t[2] + .03, H), *between, (back - .02, H, (.02, .01, .01))] if between else []), (t[4] + .01, H), (min(c.dur - .01, t[4] + .19), G, (.02, 0, .01)), (c.dur, G)], .016)
    if 'slide' in g.tri: c.parts['slide'] = np.array([draw(x)[0] for x in c.t]); c.moves = {**getattr(c, 'moves', {}), 'slide': {'move': [0, 0, travel]}}  # the cocking piece goes back with the bolt but does not turn
    return c


KNOB = dict(f=(-0.325, 0.514, -0.79), n=(-0.931, -0.098, 0.32), curl=(.80, 1.0, .6), ahead=.004)


def bolt_cycle(g, dur):
    c = Keyed(g, dur); k = dur / .95; t = [.20 * k, .29 * k, .43 * k, .60 * k, .70 * k]; c.move([(0, [0] * 6), (t[0], [-.004, .004, .004, 1.5, 2, -7]), (t[2], [-.004, .002, .014, 3.2, 3, -9]), (t[3], [-.002, .004, -.004, .5, 1, -6]), (dur, [0] * 6)]); return bolt_work(c, t)


def sniper(empty):
    def make(g, dur):
        swap = dur if empty in (0, 'bolt') else dur - .44 if empty == 'pump' else dur * .64; m = Keyed(g, dur); s = Source(g, MOTIONS, 'ak74m_Reload_Fast', 'Magazine_51', [(.36, 1.28)], (0, 1.62), [(-1, .02), (1.58, 9)]); w = lambda t: min(1.62, t * 1.62 / swap); inv = lambda t: t / 1.62 * swap; L = s.play(m, w, AK_VIEW)
        m.move([(0, [0] * 6), (inv(.3), [-.01, .03, -.02, 0, 8, -18]), (inv(1.2), [-.01, .032, -.02, 0, 8, -20]), (swap, [0] * 6), (dur + .01, [0] * 6)]).knock(inv(1.16), [0, .007, .004, 1.8, 0, 1.2]); G = g.grip['left']; m.keys('left', [(0, G), (.04, L), (swap - .04, L), (swap - .001, G), (dur, G)] if empty else [(0, G), (.04, L), (dur - .04, L), (dur, G)], 0); m.seat = inv(1.19); m.ready = dur - .12; m.cues = [(inv(.43), 'mag_out', 1), (inv(1.13), 'mag_in', 1)]
        if 'bolt' in g.tri and g.id not in BORE: m.moves = {'bolt': {'move': [0, 0, .06], 'shot': 1, 'lock': 1}}
        if empty == 'bolt': b = inv(1.36); m.parts['bolt'] = np.array([1. if t < b else 1 - ease((t - b) / .04) for t in m.t]); m.cues.append((b, 'charge', 1.05)); m.knock(b + .03, [0, 0, -.008, -1.5, 0, 0])
        elif empty == 'pump':
            v = lambda t: pull(t, swap + .04, swap + .15, swap + .17, swap + .29) if t > swap + .04 else 0; mv = lambda t: G.off((0, 0, .075 * v(t))); m.keys('left', [(0, G), (.04, L), (swap - .04, L), (swap, mv), (swap + .30, mv), (dur, G)], .004); m.parts['pump'] = np.array([v(t) for t in m.t]); m.moves = {'pump': {'move': [0, 0, .075]}}
            m.cues.append((swap + .04, 'pumpcycle', 1)); m.knock(swap + .14, [0, -.004, .010, 2, 0, 0]).knock(swap + .28, [0, .002, -.010, -1.5, 0, 0])
        elif empty: t0 = inv(1.42); k = (dur - t0) / 1.0; t = [t0 + x * k for x in (.20, .32, .48, .66, .77)]; bolt_work(m, t); m.move([(0, [0] * 6), (t[0] - .15, [0] * 6), (t[0], [-.004, .006, .004, 1.5, 2, -8]), (t[2], [-.004, .004, .014, 3.2, 3, -10]), (t[3], [-.002, .004, -.004, .5, 1, -6]), (dur, [0] * 6)]); m.cues.append((t[1], 'boltcycle', 1.1))
        return m
    return make


def cartridge(g):
    """Right hand holding one rifle round between thumb and fingers: (pose with the round at a point, the round's place in the hand)."""
    R = LOADING; F = fingers('right', ((.50, .70, .45), (.62, .85, .5), (.85, 1.0, .6), (.95, 1.1, .6)), (.22, .35, .3)); tip = pads('right', F)
    return (lambda p: Pose(V(*p) + V(0, 0, -.028) - R @ tip, matq(R), F)), tip


CHAMBER = V(0, .012, -.132); LOADING = frame((-0.382, 0.631, -0.67), (-0.909, -0.358, 0.2))


def held_round(c, tip, on):
    """The cartridge rides in the right hand while on(t); its place in the hand is that of cartridge()."""
    P, Q, _ = c.hand['right']; out = np.zeros((len(c.t), 8))
    for j, t in enumerate(c.t): R = qmat(Q[j]); T = R @ LOADING.T; out[j] = [*(P[j] + R @ tip + T @ V(0, 0, .028)), *matq(T), 1. if on(t) else 0.]
    c.prop = out; c.kind = 'round'


def round_load(g, dur):
    """The support hand keeps the rifle; the firing hand opens the bolt, thumbs three rounds down into the magazine and runs the bolt home."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; q = [-.050, .076, -.060, 3, 34, 42]; K, tip = cartridge(g)
    c.move([(0, [0] * 6), (T(.13), q), (T(.22), [q[0], q[1], q[2] + .012, q[3] + 3, q[4], q[5] + 2]), (T(.40), [q[0] + .004, q[1] - .006, q[2], q[3] - 2, q[4] + 2, q[5] + 4]), (T(.76), q), (T(.88), [-.020, .030, -.020, 3, 6, 4]), (dur, [0] * 6)])
    first, step = .40, .115; a = c.eye((.13, -.40, -.16), T(.31)); seq = [(T(.315), Pose(a, K(CHAMBER).q, K(CHAMBER).F), (.02, 0, .02))]; press = []
    for i in range(3):
        b = first + i * step; high = CHAMBER + (V(.016, .034, .014) if i else V(.040, .060, .030)); seq += [(T(b), K(high), (.01, .01, .01)), (T(b + step * .42), K(CHAMBER + V(0, .004, 0))), (T(b + step * .68), K(CHAMBER + V(0, -.016, -.004)))]; press.append(b + step * .62); c.knock(T(b + step * .66), [0, -.006, 0, -1.6, 0, .5], .045)
    bolt_work(c, [T(.10), T(.145), T(.205), T(.845), T(.885), T(.80)], seq); u = lambda t: t / dur
    held_round(c, tip, lambda t: .30 < u(t) and u(t) < press[-1] + .012 and not any(p + .012 < u(t) < p + step * .26 for p in press[:2])); c.keys('left', [(0, G), (dur, G)], 0)
    c.knock(T(.205), [0, 0, .010, 1.6, 0, 0]).knock(T(.845), [0, .002, -.010, -1.8, 0, 0]).knock(T(.885), [0, -.004, 0, 0, 0, -2.5]); c.seat = T(press[-1]); c.ready = dur - .14
    c.cues = [(T(.12), 'slide', .85), *[(T(p - .02), 'shell_in', 1 + .04 * i) for i, p in enumerate(press)], (T(.81), 'charge', .95)]; return c


def R0(c, j): return qmat(c.hand['left'][1][j])


def break_open(g, dur):
    """Break-action shotguns: the barrels swing down with the support hand, two shells go in, and they snap shut."""
    c = Keyed(g, dur); G = g.grip['left']; T = lambda u: u * dur; hinge = V(0, HINGE[g.id][0], HINGE[g.id][1]); ang = math.radians(34); side = g.id == 'double_barrel'; v = lambda t: 1.06 * ease((t - T(.09)) / T(.12)) - .06 * ease((t - T(.21)) / T(.06)) if t < T(.80) else 1 - ease((t - T(.80)) / T(.075)); A = lambda t: rx(-ang * v(t)); q = [-.015, .055, -.01, 16, 12, -10]
    c.move([(0, [0] * 6), (T(.17), q), (T(.76), q), (T(.90), [0, .004, 0, -2, 0, 1]), (dur, [0] * 6)]).knock(T(.21), [0, -.012, 0, -3, 0, 1]).knock(T(.875), [0, .010, .004, 3.5, 0, -1.2]); fore = lambda t: G.moved(V(0, 0, 0), A(t), hinge); breech = V(0, *BREECH[g.id]); R = frame((.40, .06, -.91), (.55, .72, .30)); F = fingers('left', ((.50, .70, .45), (.55, .75, .5), (.8, .95, .6), (.9, 1.05, .6)), (.30, .35, .25)); tip = pads('left', F)
    B = lambda t, back, up=0: A(t) @ (breech + V(0, up, back) - hinge) + hinge; K = lambda back: (lambda t: Pose(B(t, back) - A(t) @ R @ tip, matq(A(t) @ R), F)); away = c.away(T(.40), (-.06, -.34, -.16)); away = Pose(away.p, away.q, F); near, inn = K(.075), K(-.008); out = inn
    c.keys('left', [(0, fore), (T(.27), fore), (T(.42), away, (-.02, 0, .02)), (T(.545), near, (-.02, .01, 0)), (T(.63), inn), (T(.655), inn), (T(.74), fore, (-.03, -.01, 0)), (dur, fore)], .018); c.parts['barrels'] = np.array([v(t) / 1.07 for t in c.t]); c.moves = {'barrels': {'at': hinge.round(4).tolist(), 'axis': [1, 0, 0], 'angle': round(-ang * 1.07, 4)}}
    prop = np.zeros((len(c.t), 8)); prop[:, 6] = 1; shell = .030
    for j, t in enumerate(c.t):
        u = t / dur; x = (t - T(.20)); e = u < .42; Rp = A(t)
        if u < .195: p = B(t, -shell - .001); on = v(t) > .02
        elif e: p = B(T(.2), -shell) + A(T(.2)) @ V(0, 1.1 * x - 5.5 * x * x, 2.1 * x); on = x < .30; Rp = rx(-ang + 9 * x)
        elif u < .63: p = c.hand['left'][0][j] + qmat(c.hand['left'][1][j]) @ tip + Rp @ V(0, 0, -.022); on = True
        else: p = B(t, -shell - .001 - .008 * 0); on = u < .885
        if .60 < u < .63: k = ease((u - .60) / .03); p = p * (1 - k) + B(t, -shell - .001) * k
        prop[j] = [*np.clip(p, -.95, .95), *matq(Rp), 1. if on else 0.]
    c.prop = prop; c.pair = [.0115, 0] if side else [0, .0122]; c.seat = T(.64); c.ready = dur - .1; c.cues = [(T(.09), 'slide', .8), (T(.56), 'shell_in', 1), (T(.60), 'shell_in', 1.06), (T(.83), 'charge', 1)]; return c


def revolver(g, dur):
    """Cylinder out to the left, cases knocked out with the palm, six rounds in from a loader, cylinder shut."""
    c = Keyed(g, dur); G = g.grip['left']; T = lambda u: u * dur; piv = V(0, -.004, 0); ang = math.radians(82); v = lambda t: ease((t - T(.10)) / T(.10)) if t < T(.78) else 1 - ease((t - T(.78)) / T(.07)); A = lambda t: rz(ang * v(t)); P = g.tri['cylinder'].reshape(-1, 3); lo, hi = P.min(0), P.max(0); mid = V(0, .0175, 0); rear = hi[2]; rod = lo[2]
    c.move([(0, [0] * 6), (T(.12), [0, .040, -.01, 12, 14, -16]), (T(.24), [0, .045, .01, 44, 10, -14]), (T(.36), [0, .045, .01, 44, 10, -14]), (T(.52), [0, .040, -.02, -10, 14, -18]), (T(.72), [0, .040, -.02, -10, 14, -18]), (dur, [0] * 6)]); at = lambda t, z, r=1: A(t) @ (V(mid[0], mid[1] * r, z) - piv) + piv
    push = Pose(V(-.040, -.040, -.030), matq(frame((.62, .50, -.60), (.50, .30, .80))), fingers('left', ((.35, .5, .3), (.35, .5, .3), (.5, .7, .4), (.6, .8, .5)), (.1, .2, .2))); R = frame((.30, .15, .94), (.10, .97, -.18)); palm = lambda d: (lambda t: Pose(at(t, rod - .020 + d) - frame((.55, .72, -.42), (.05, .47, .88)) @ V(0, -.018, -.060) * S, matq(frame((.55, .72, -.42), (.05, .47, .88))), fingers('left', (.18, .3, .2), (-.1, .2, .1))))
    Rl = frame((.62, .20, -.76), (.62, -.38, .68)); F = fingers('left', ((.60, .80, .5), (.65, .85, .55), (.8, .95, .6), (.95, 1.1, .6)), (.35, .4, .3)); tip = pads('left', F); load = lambda b: (lambda t: Pose(at(t, rear + b) - Rl @ tip, matq(Rl), F)); away = c.away(T(.44), (-.08, -.36, -.14)); away = Pose(away.p, away.q, F); near, inn = load(.075), load(.026)
    c.keys('left', [(0, G), (T(.03), G), (T(.11), push), (T(.17), push.off((-.03, -.012, 0))), (T(.255), palm(-.03), (-.02, -.02, 0)), (T(.295), palm(.022)), (T(.335), palm(-.02)), (T(.45), away, (-.02, 0, 0)), (T(.57), near, (-.02, 0, .02)), (T(.64), inn), (T(.66), inn), (T(.70), near.__call__(T(.7)).off((-.02, -.03, .02))), (T(.775), push.off((-.040, .004, 0), (0, 0, 14))), (T(.845), push.off((-.004, .014, 0))), (T(.95), G, (-.01, -.01, 0)), (dur, G)], .02)
    c.parts['cylinder'] = np.array([v(t) for t in c.t]); c.moves = {'cylinder': {'at': piv.tolist(), 'axis': [0, 0, 1], 'angle': ang}}; prop = np.zeros((len(c.t), 8))
    for j, t in enumerate(c.t): u = t / dur; p = c.hand['left'][0][j] + qmat(c.hand['left'][1][j]) @ tip; prop[j] = [*p, *matq(A(t)), 1. if .43 < u < .665 else 0.]
    c.prop = prop; c.loader = True; c.knock(T(.30), [0, .010, .004, 4, 0, 0]).knock(T(.65), [0, 0, -.006, -2, 0, 0]).knock(T(.85), [.004, 0, 0, 0, 0, 3]); c.seat = T(.66); c.ready = dur - .1; c.cues = [(T(.10), 'slide', .8), (T(.29), 'mag_out', 1.15), (T(.64), 'shell_in', 1.1), (T(.84), 'charge', 1.1)]; return c


def top_magazine(empty):
    """P90: the magazine lies on top, so the hand lifts its tail, draws it off and presses a new one down."""
    def make(g, dur):
        c = Keyed(g, dur); G = g.grip['left']; T = lambda u: u * dur; P = g.tri['mag'].reshape(-1, 3); lo, hi = P.min(0), P.max(0); front = V(0, (lo[1] + hi[1]) / 2, lo[2]); q = [-.02, -.005, -.10, -8, 8, -18]; c.move([(0, [0] * 6), (T(.16), q), (T(.74), q), (dur, [0] * 6)])
        K = lay('left', V(-.004, hi[1], lo[2] * .62 + hi[2] * .38), frame((.93, -.06, -.36), (.05, -.98, .18)), g.bvh('mag'), limit=(1.0, 1.2, .8), thumb=dict(start=(-.1, 0, 0), max=(.8, .8, .6), oppose=.6, forward=0)); off = c.eye((-.16, -.36, -.12), T(.42)) - front; gone = T(.40)
        on = c.carry([(0, [0] * 6), (T(.19), [0] * 6), (T(.25), [0, .002, .004, -11, 0, 0]), (T(.31), [-.02, .045, .075, -14, 6, 8]), (gone, [*off, -10, 20, 40]), (gone + .012, [*off, -10, 20, 40]), (T(.58), [-.012, .040, .060, -12, 4, 6]), (T(.65), [0, .003, .004, -10, 0, 0]), (T(.68), [0, .002, .002, -9, 0, 0]), (T(.73), [0] * 6), (dur, [0] * 6)], top=front); H = on(K); slap = K.off((0, .05, .01)); keys = [(0, G), (T(.03), G), (T(.17), H, (-.05, .05, .02)), (T(.75), H)]
        c.keys('left', keys + ([(T(.80), slap), (T(.845), K), (T(.86), K)] if empty else []) + [(dur - .04, G, (-.05, .03, .02)), (dur, G)], .022); c.mag_at = front; c.knock(T(.73), [0, -.010, 0, -2.5, 0, 0]); c.seat = T(.73); c.ready = dur - .12; c.cues = [(T(.22), 'mag_out', 1), (T(.70), 'mag_in', 1)]
        if empty: c.knock(T(.845), [0, -.008, 0, -2, 0, 0]); c.cues.append((T(.83), 'charge', 1.14))
        return c
    return make


def belt(empty):
    """M249: cover up, old box off, new box on, cover slammed shut, and the bolt drawn when it ran dry."""
    def make(g, dur):
        c = Keyed(g, dur); G = g.grip['left']; e = .84 if empty else 1.; T = lambda u: u * dur * e; lo, hi = g.box('cover'); hinge = V(0, .002, lo[2] + .006); ang = math.radians(62); v = lambda t: ease((t - T(.13)) / T(.10)) if t < T(.80) else 1 - ease((t - T(.80)) / T(.06)); A = lambda t: rx(-ang * v(t)); q = [-.02, .015, -.09, 1, 8, -14]
        c.move([(0, [0] * 6), (T(.10), q), (T(.74), q), (T(.90), [0, .012, 0, 0, 2, -4]), (dur, [0] * 6)]); tail = V(-.012, hi[1] - .012, hi[2] - .090); C = lay('left', tail, frame((.90, -.08, -.42), (.12, -.95, .28)), g.bvh('cover'), limit=(.9, 1.1, .7)); on_cover = lambda t: C.moved(V(0, 0, 0), A(t), hinge)
        mlo, mhi = g.box('mag'); mid = (mlo + mhi) / 2; K = lay('left', V(mlo[0], mid[1] - .006, mid[2]), frame((.55, .15, -.82), (.80, .30, .52)), g.bvh('mag'), limit=(1.0, 1.2, .8)); gone = T(.44); off = c.eye((-.12, -.42, -.14), gone) - mid; on = c.carry([(0, [0] * 3), (T(.34), [0] * 3), (T(.38), [0, -.05, 0]), (gone, off), (gone + .012, off), (T(.60), [-.01, -.07, .01]), (T(.665), [0, 0, 0]), (dur, [0] * 3)], top=mid)
        keys = [(0, G), (T(.02), G), (T(.12), on_cover, (-.06, .02, 0)), (T(.17), lambda t: on_cover(min(t, T(.17)))), (T(.33), on(K), (-.06, 0, 0)), (T(.685), on(K)), (T(.835), lambda t: on_cover(max(t, T(.835))), (-.06, .01, 0)), (T(.87), on_cover)]
        if empty: H = charge(c, 'left', T(.97), T(1.05), T(1.06), T(1.10), .09, hook(g, handle(g))); keys += [(T(.955), H, (-.04, 0, .02)), (T(1.07), H)]; c.cues = [(T(.98), 'charge', 1)]; c.knock(T(1.05), [0, 0, .008, 1, 0, 0]).knock(T(1.10), [0, 0, -.008, -1, 0, 0])
        c.keys('left', keys + [(dur - .04, G, (-.04, 0, 0)), (dur, G)], .022); c.parts['cover'] = np.array([v(t) for t in c.t]); c.moves = {**getattr(c, 'moves', {}), 'cover': {'at': hinge.round(4).tolist(), 'axis': [1, 0, 0], 'angle': -ang}}; c.mag_at = mid
        c.knock(T(.66), [0, .008, 0, 1.5, 0, 1]).knock(T(.86), [0, -.012, 0, -2.5, 0, 0]); c.seat = T(.67); c.ready = dur - .14; c.cues = [(T(.13), 'slide', .7), (T(.36), 'mag_out', .9), (T(.64), 'mag_in', .9), (T(.83), 'charge', .8), *c.cues]; return c
    return make


def spin_up(g, dur):
    """Minigun: the feed on the left is cleared and locked again, then the barrels run up."""
    c = Keyed(g, dur); G = g.grip['left']; T = lambda u: u * dur; q = [-.03, .035, -.03, 4, 14, -14]; c.move([(0, [0] * 6), (T(.16), q), (T(.70), q), (dur, [0] * 6)]); body = g.tri['body'].reshape(-1, 3); box = body[(body[:, 0] < -.055) & (body[:, 1] < -.06) & (body[:, 2] < 0)]; at = V(box[:, 0].min(), (box[:, 1].min() + box[:, 1].max()) / 2, box[:, 2].mean()); K = lay('left', at, frame((.40, .30, -.86), (.86, .20, .47)), g.bvh('body'), limit=(1.0, 1.2, .8)); away = c.away(T(.44), (-.16, -.38, -.12)); H = lambda t: K.off((-.012 * ease((t - T(.20)) / T(.05)) if t < T(.4) else -.012 * (1 - ease((t - T(.60)) / T(.05))), 0, .02 * ease((t - T(.24)) / T(.05)) if t < T(.4) else .02 * (1 - ease((t - T(.60)) / T(.05)))))
    c.keys('left', [(0, G), (T(.02), G), (T(.19), H, (-.04, 0, 0)), (T(.30), H), (T(.44), away), (T(.58), H, (-.03, 0, 0)), (T(.68), H), (T(.84), G, (-.04, 0, 0)), (dur, G)], .022); c.parts['barrels'] = np.array([ease((t - T(.70)) / T(.30)) for t in c.t]); c.moves = {'barrels': {'at': [0, -.062, 0], 'axis': [0, 0, 1], 'angle': round(-4 * math.pi, 4), 'spin': 1}}
    c.knock(T(.65), [.008, 0, 0, 0, 0, -3]); c.seat = T(.66); c.ready = dur - .15; c.cues = [(T(.22), 'mag_out', .85), (T(.62), 'mag_in', .85), (T(.78), 'charge', .8)]; return c


# ---- looking the weapon over (inspect): it comes up, something comes off it, is turned in front of the eye and goes back on ----
def turned(c, t):
    """Turns from the eye's space into the weapon's at time t."""
    m = c.gun[min(len(c.t) - 1, int(round(t * FPS)))]; return (ry(m[4]) @ rx(m[3]) @ rz(m[5])).T


def shown(c, R, tip, F, keys):
    """A hand holding something at its fingertips before the eye; keys of (x, y, z, turns) place the thing, starting from how it lies in the weapon."""
    E = curve(keys)
    def at(t): e = E(t); H = turned(c, t) @ rot(e[3:]) @ R; return Pose(c.eye(e[:3], t) - H @ tip, matq(H), F)
    return at


def carried(c, side, R, tip, at, on, rest=None):
    """Rounds riding in the hand: `at` is their place from the fingertips when the hand is turned by R (either may change with t: the fingers roll it); rest(t) gives (point, turn) while they lie in the weapon."""
    out = np.zeros((len(c.t), 8)); P, Q, _ = c.hand[side]
    for j, t in enumerate(c.t):
        r = rest(t) if rest else None
        if r: p, X = r
        else: H = qmat(Q[j]); X = H @ (R(t) if callable(R) else R).T; p = P[j] + H @ tip + X @ V(*(at(t) if callable(at) else at))
        out[j] = [*np.clip(p, -.95, .95), *matq(X), 1. if on(t) else 0.]
    c.prop = out


def held(c, top, axis, out, eye, w):
    """A part drawn out along its axis (out: metres), then carried in front of the eye (eye: x, y, z, turns; w: how much), so it can be looked at while the weapon moves."""
    O, E, W = curve(out), curve(eye), curve(w)
    def at(t):
        d = axis * O(t)[0]; u = W(t)[0]; e = E(t); p = c.eye(e[:3], t) - top; return d + (p - d) * u, qmat(slerp(V(0, 0, 0, 1), matq(turned(c, t) @ rot(e[3:])), u))
    M = [at(t) for t in c.t]; return (np.array([m for m, _ in M]), aligned([matq(R) for _, R in M])), lambda K: (lambda t: K.moved(*at(t), top))


LEFT, RIGHT = [.010, .098, -.105, 10, 62, -4], [-.120, .015, -.150, 34, -34, 8]  # the weapon showing its left side, then its right
SHOW = [(-.120, .000, -.300, 14, 74, -4), (-.105, .010, -.290, 40, -20, -14)]  # the part before the eye: its flat side, then its other side and the rounds


def look_mag(g, dur):
    """Rifles and machine pistols: the magazine is pulled, checked on both sides and slapped home, then the weapon rolls over to its other side."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; top, axis, _ = g.magazine(); lo, hi = g.box('mag'); L = min(.17, (hi - lo)[1]) + .015; s = Source(g, MOTIONS, 'ak74m_Reload_Fast', 'Magazine_51', [(.36, 1.28)], (0, 1.62), [(-1, .02), (1.58, 9)]); K = s.Ko
    aside = [LEFT[0] + .050, LEFT[1] - .035, LEFT[2] - .030, 4, 52, -24]; c.move([(0, [0] * 6), (T(.13), LEFT), (T(.21), [*LEFT[:3], 14, 63, -8]), (T(.33), aside), (T(.50), [aside[0], aside[1] - .004, *aside[2:]]), (T(.59), LEFT), (T(.66), LEFT), (T(.78), RIGHT), (T(.88), [RIGHT[0], RIGHT[1] + .004, RIGHT[2], 38, -40, 4]), (dur, [0] * 6)])
    c.mag, on = held(c, top, axis, [(0, 0), (T(.225), 0), (T(.285), L), (T(.585), L), (T(.625), L * .25), (T(.645), 0), (dur, 0)], [(0, SHOW[0]), (T(.38), SHOW[0]), (T(.49), SHOW[1]), (T(.53), SHOW[1]), (dur, SHOW[1])], [(0, 0), (T(.265), 0), (T(.36), 1), (T(.52), 1), (T(.59), 0), (dur, 0)])
    c.keys('left', [(0, G), (T(.10), G), (T(.195), on(K), (-.02, -.01, 0)), (T(.665), on(K)), (T(.76), c.away(T(.78))), (T(.86), c.away(T(.86))), (dur - .04, G, (-.02, -.01, 0)), (dur, G)], .022); c.knock(T(.23), [0, -.005, 0, -1.5, 0, 0]).knock(T(.64), [0, .010, .004, 2.5, 0, 1.5])
    c.seat = T(.65); c.ready = dur; c.cues = [(T(.215), 'mag_out', .95), (T(.615), 'mag_in', 1)]; return c


def look_pistol(g, dur):
    """The magazine slides out into the palm, is checked and pushed home; then the slide (or the top knob) is drawn back a little for a look into the chamber."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; top, ax, _ = g.magazine(); L = (top[1] - g.box('mag')[0][1]) / -ax[1]; base = top + ax * L; q = [-.020, .062, .010, 12, 54, -12]; low = [.020, .040, .000, 6, 50, -24]; peek = [-.050, .075, .020, 10, 24, 26]
    c.move([(0, [0] * 6), (T(.14), q), (T(.33), low), (T(.50), low), (T(.60), q), (T(.67), q), (T(.77), peek), (T(.90), [*peek[:3], 13, 22, 30]), (dur, [0] * 6)])
    K = lay('left', base, frame((.42, .38, -.82), (.12, .90, .42)), g.bvh('mag'), back=.04, anchor=V(.006, -.013, -.058), limit=(1.2, 1.3, .8), thumb=dict(start=(-.2, 0, 0), max=(.7, .8, .6), oppose=.5, forward=0))
    a, b = (-.085, .025, -.300, 10, 66, -6), (-.075, .032, -.290, 34, 10, -16); c.mag, on = held(c, top, ax, [(0, 0), (T(.22), 0), (T(.29), L * 1.05), (T(.585), L * 1.05), (T(.63), L * .2), (T(.655), 0), (dur, 0)], [(0, a), (T(.38), a), (T(.48), b), (T(.53), b), (dur, b)], [(0, 0), (T(.27), 0), (T(.365), 1), (T(.515), 1), (T(.59), 0), (dur, 0)]); H = on(K); seq = [(0, G), (T(.08), G), (T(.19), H, (-.02, -.02, .01)), (T(.67), H)]
    if 'slide' in g.tri:
        lo, hi = g.box('slide'); N = lay('left', V(0, hi[1], hi[2] - .030), frame((.94, -.05, -.34), (.04, -.98, .18)), g.bvh('slide'), limit=(1.1, 1.3, .8), thumb=dict(start=(-.1, 0, 0), max=(.8, .9, .6), oppose=.6, forward=0)); travel = .034; part = 'slide'; c.moves = {part: {'move': [0, 0, travel], 'shot': 1, 'lock': 1}}
    else: N = hook(g, handle(g, side=1) * V(0, 1, 1), f=(.90, -.10, -.42), n=(.12, -.72, .68)); travel = .055; part = 'bolt'; c.moves = {part: {'move': [0, 0, travel]}}
    v = lambda t: .62 * (ease((t - T(.80)) / T(.045)) if t < T(.875) else 1 - ease((t - T(.875)) / T(.02))); c.parts[part] = np.array([v(t) for t in c.t]); S_ = lambda t: N.off((0, 0, travel * v(t)))
    c.keys('left', seq + [(T(.785), S_, (-.05, .04, .01)), (T(.895), S_), (dur - .04, G, (-.03, .01, .01)), (dur, G)], .022); c.knock(T(.655), [0, .010, .004, 3, 0, 1.2]).knock(T(.895), [0, 0, -.004, -1.2, 0, 0])
    c.seat = T(.66); c.ready = dur; c.cues = [(T(.21), 'mag_out', 1.05), (T(.635), 'mag_in', 1.05), (T(.80), 'slide', 1)]; return c


def look_cylinder(g, dur):
    """The cylinder swings out, a flick of the hand sets it spinning, and it is closed again."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; piv, mid, ang = V(0, -.004, 0), V(0, .0175, 0), math.radians(82); P = g.tri['cylinder'].reshape(-1, 3); lo, hi = P.min(0), P.max(0); zc = (lo[2] + hi[2]) / 2; v = lambda t: ease((t - T(.17)) / T(.07)) if t < T(.72) else 1 - ease((t - T(.72)) / T(.06)); A = lambda t: rz(ang * v(t)); turn = lambda t: -6 * math.pi * (1 - (1 - min(1, max(0, (t - T(.36)) / T(.30)))) ** 2.2)
    q = [-.030, .075, .030, 20, 34, -14]; c.move([(0, [0] * 6), (T(.14), q), (T(.30), [-.030, .080, .050, 38, 26, -8]), (T(.62), [-.030, .080, .055, 44, 20, -6]), (T(.76), q), (T(.88), [-.050, .070, .020, 14, 16, 24]), (dur, [0] * 6)])
    R = [rz(ang * v(t) + turn(t)) for t in c.t]; c.pose = {'cylinder': (piv, np.array([A(t) @ (mid - piv) - r @ (mid - piv) for t, r in zip(c.t, R)]), aligned([matq(r) for r in R]))}
    push = Pose(V(-.040, -.040, -.030), matq(frame((.62, .50, -.60), (.50, .30, .80))), fingers('left', ((.35, .5, .3), (.35, .5, .3), (.5, .7, .4), (.6, .8, .5)), (.1, .2, .2))); side = A(T(.4)) @ (mid - piv) + piv + V(-(hi[0] - lo[0]) / 2, 0, zc); Rf = frame((.70, .30, -.64), (.62, -.40, .66)); Ff = fingers('left', ((.15, .3, .2), (.2, .35, .25), (.35, .5, .3), (.45, .6, .4)), (0, .2, .1)); flick = Pose(side - Rf @ pads('left', Ff), matq(Rf), Ff)
    c.keys('left', [(0, G), (T(.07), G), (T(.17), push, (-.01, -.01, 0)), (T(.24), push.off((-.030, -.012, 0))), (T(.33), flick.off((-.012, .050, 0)), (-.02, .01, 0)), (T(.385), flick), (T(.42), flick.off((-.020, -.050, .01))), (T(.52), flick.off((-.060, -.075, .02))), (T(.63), flick.off((-.060, -.065, .02))), (T(.715), push.off((-.040, .004, 0), (0, 0, 14))), (T(.785), push.off((-.004, .014, 0))), (T(.90), G, (-.01, -.01, 0)), (dur, G)], .02)
    c.knock(T(.24), [-.004, 0, 0, 0, 0, -2.5]).knock(T(.785), [.005, 0, 0, 0, 0, 4]); c.seat = T(.8); c.ready = dur; c.cues = [(T(.17), 'slide', .85), (T(.37), 'boltcycle', 1.35), (T(.77), 'charge', 1.1)]; return c


def look_top(g, dur):
    """P90: the long magazine is lifted off the top, held up to the light and pressed back down."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; P = g.tri['mag'].reshape(-1, 3); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2 * V(0, 1, 1); front = V(0, mid[1], lo[2]); q = [-.010, .085, -.130, 2, 36, -14]; low = [.040, .040, -.140, 2, 38, -22]
    c.move([(0, [0] * 6), (T(.14), q), (T(.34), low), (T(.51), low), (T(.60), q), (T(.67), q), (T(.77), RIGHT), (T(.88), [*RIGHT[:3], 38, -40, 4]), (dur, [0] * 6)])
    K = lay('left', V(-.004, hi[1], lo[2] * .62 + hi[2] * .38), frame((.93, -.06, -.36), (.05, -.98, .18)), g.bvh('mag'), limit=(1.0, 1.2, .8), thumb=dict(start=(-.1, 0, 0), max=(.8, .8, .6), oppose=.6, forward=0)); a, b = (-.090, .045, -.340, 10, 40, -20), (-.080, .055, -.330, 62, 30, -10)
    c.mag, on = held(c, mid, V(0, .75, .66), [(0, 0), (T(.215), 0), (T(.28), .045), (T(.59), .045), (T(.645), 0), (dur, 0)], [(0, a), (T(.38), a), (T(.48), b), (T(.53), b), (dur, b)], [(0, 0), (T(.26), 0), (T(.365), 1), (T(.515), 1), (T(.60), 0), (dur, 0)]); H = on(K); c.mag = np.array([p + qmat(r) @ (front - mid) - (front - mid) for p, r in zip(*c.mag)]), c.mag[1]; c.mag_at = front  # turned about its middle, stored about the reload's point
    c.keys('left', [(0, G), (T(.07), G), (T(.19), H, (-.05, .05, .02)), (T(.665), H), (T(.76), c.away(T(.78)), (-.04, 0, 0)), (T(.86), c.away(T(.86))), (dur - .04, G, (-.02, -.01, 0)), (dur, G)], .022); c.knock(T(.645), [0, -.010, 0, -2.5, 0, 0]); c.seat = T(.65); c.ready = dur; c.cues = [(T(.205), 'mag_out', 1), (T(.625), 'mag_in', 1)]; return c


def look_belt(g, dur):
    """M249: cover up for a look at the feed tray, the box off, checked and hung back, cover shut."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; lo, hi = g.box('cover'); hinge = V(0, .002, lo[2] + .006); ang = math.radians(62); v = lambda t: ease((t - T(.15)) / T(.07)) if t < T(.84) else 1 - ease((t - T(.84)) / T(.045)); A = lambda t: rx(-ang * v(t)); q = [-.030, .045, -.080, 4, 34, -8]; low = [.030, .020, -.090, 2, 36, -18]
    c.move([(0, [0] * 6), (T(.12), q), (T(.38), low), (T(.60), low), (T(.70), q), (T(.86), q), (dur, [0] * 6)]); C = lay('left', V(-.012, hi[1] - .012, hi[2] - .090), frame((.90, -.08, -.42), (.12, -.95, .28)), g.bvh('cover'), limit=(.9, 1.1, .7)); cover = lambda t: C.moved(V(0, 0, 0), A(t), hinge)
    mlo, mhi = g.box('mag'); mid = (mlo + mhi) / 2; K = lay('left', V(mlo[0], mid[1] - .006, mid[2]), frame((.55, .15, -.82), (.80, .30, .52)), g.bvh('mag'), limit=(1.0, 1.2, .8)); a, b = (-.120, -.020, -.400, 12, 60, -4), (-.110, -.010, -.390, 40, 6, -10); c.mag, on = held(c, mid, V(0, -1, 0), [(0, 0), (T(.34), 0), (T(.38), .07), (T(.68), .07), (T(.735), 0), (dur, 0)], [(0, a), (T(.46), a), (T(.56), b), (T(.60), b), (dur, b)], [(0, 0), (T(.36), 0), (T(.45), 1), (T(.59), 1), (T(.68), 0), (dur, 0)]); c.mag_at = mid; H = on(K)
    c.keys('left', [(0, G), (T(.04), G), (T(.145), cover, (-.06, .02, 0)), (T(.22), cover), (T(.32), H, (-.06, 0, 0)), (T(.75), H), (T(.835), cover, (-.06, .01, 0)), (T(.89), cover), (dur - .04, G, (-.04, 0, 0)), (dur, G)], .022); c.parts['cover'] = np.array([v(t) for t in c.t]); c.moves = {'cover': {'at': hinge.round(4).tolist(), 'axis': [1, 0, 0], 'angle': -ang}}
    c.knock(T(.735), [0, .008, 0, 1.5, 0, 1]).knock(T(.885), [0, -.012, 0, -2.5, 0, 0]); c.seat = T(.74); c.ready = dur; c.cues = [(T(.15), 'slide', .7), (T(.35), 'mag_out', .9), (T(.71), 'mag_in', .9), (T(.86), 'charge', .8)]; return c


def look_spin(g, dur):
    """Minigun: raised and rolled to one side and the other while the motor turns the barrels over."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; c.move([(0, [0] * 6), (T(.18), [-.050, .090, -.060, 14, 30, -16]), (T(.45), [-.050, .095, -.060, 18, 34, -20]), (T(.64), [-.060, .080, -.070, 16, 4, 22]), (T(.82), [-.060, .084, -.070, 20, 0, 26]), (dur, [0] * 6)]); c.keys('left', [(0, G), (dur, G)], 0)
    c.parts['barrels'] = np.array([ease((t - T(.20)) / T(.62)) for t in c.t]); c.moves = {'barrels': {'at': [0, -.062, 0], 'axis': [0, 0, 1], 'angle': round(-4 * math.pi, 4), 'spin': 1}}; c.seat = T(.8); c.ready = dur; c.cues = [(T(.19), 'charge', .8), (T(.78), 'mag_in', .8)]; return c


def look_shell(g, dur):
    """Tube shotguns: a shell comes back out of the loading port, is turned in the fingers and thumbed in again; pump guns are then worked once."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; body = g.tri['body'].reshape(-1, 3); port = V(0, float(np.percentile(body[(abs(body[:, 0]) < .012) & (abs(body[:, 2] + PORT[g.id]) < .02) & (body[:, 1] > -.05) & (body[:, 1] < .03), 1], 3)), -PORT[g.id]); q = [-.020, .105, -.090, 16, 44, -30]; low = [.060, .012, -.130, 6, 46, -34]
    c.move([(0, [0] * 6), (T(.14), q), (T(.30), q), (T(.38), low), (T(.52), low), (T(.60), q), (T(.70), q), (T(.80), [-.040, .050, -.090, 14, 10, 26]), (T(.90), [-.040, .050, -.080, 16, 6, 28]), (dur, [0] * 6)])
    R = frame((.52, .34, -.78), (.30, .82, .48)); F = fingers('left', ((.55, .75, .5), (.65, .85, .55), (.85, 1.0, .6), (.95, 1.1, .6)), (.35, .3, .2)); tip = pads('left', F); seat = Pose(port + V(0, -.012, .030) - R @ tip, matq(R), F); near = seat.off((0, -.022, .052)); deep = seat.off((.002, .010, -.030)); R2 = frame((.40, .06, -.91), (.55, .72, .30)); see = shown(c, R2, tip, F, [(0, (-.112, .036, -.275, 8, -70, 6)), (T(.40), (-.112, .036, -.275, 8, -70, 6)), (T(.50), (-.102, .042, -.262, 40, -48, 24)), (dur, (-.102, .042, -.262, 40, -48, 24))]); roll = lambda t: ease((t - T(.27)) / T(.09)) * (1 - ease((t - T(.53)) / T(.08)))
    keys = [(0, G), (T(.06), G), (T(.18), deep.off((0, -.012, .012)), (-.02, -.02, 0)), (T(.215), deep), (T(.27), near), (T(.37), see), (T(.52), see), (T(.61), near), (T(.665), deep), (T(.69), deep.off((0, -.012, .012)))]; c.cues = [(T(.215), 'shell_in', .85), (T(.64), 'shell_in', 1)]
    if 'pump' in g.tri: v = lambda t: pull(t, T(.80), T(.845), T(.855), T(.89)) if t > T(.80) else 0; mv = lambda t: G.off((0, 0, .075 * v(t))); keys += [(T(.785), mv, (-.02, -.01, 0)), (T(.90), mv)]; c.parts['pump'] = np.array([v(t) for t in c.t]); c.moves = {'pump': {'move': [0, 0, .075]}}; c.cues.append((T(.80), 'pumpcycle', 1)); c.knock(T(.845), [0, -.004, .010, 2, 0, 0]).knock(T(.89), [0, .002, -.010, -1.5, 0, 0])
    else: keys += [(T(.80), G, (-.02, -.01, 0))]
    c.keys('left', keys + [(dur, G)], .02); carried(c, 'left', lambda t: qmat(slerp(matq(R), matq(R2), roll(t))), tip, lambda t: (0, 0, -.022 * roll(t)), lambda t: T(.225) < t < T(.655)); c.knock(T(.665), [0, .006, -.004, 1.6, 0, .8]); c.seat = T(.67); c.ready = dur; return c


def look_break(g, dur):
    """Break-action shotguns: open, both shells drawn and looked at, back in the chambers and snapped shut."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; hinge = V(0, HINGE[g.id][0], HINGE[g.id][1]); ang = math.radians(34); v = lambda t: 1.06 * ease((t - T(.12)) / T(.08)) - .06 * ease((t - T(.20)) / T(.04)) if t < T(.80) else 1 - ease((t - T(.80)) / T(.05)); A = lambda t: rx(-ang * v(t)); q = [-.030, .070, -.020, 18, 24, -10]; low = [.010, .040, -.030, 14, 26, -16]
    c.move([(0, [0] * 6), (T(.14), q), (T(.34), q), (T(.42), low), (T(.56), low), (T(.64), q), (T(.78), q), (T(.90), [-.020, .030, -.020, 8, 6, 14]), (dur, [0] * 6)]); fore = lambda t: G.moved(V(0, 0, 0), A(t), hinge); breech = V(0, *BREECH[g.id]); R = frame((.40, .06, -.91), (.55, .72, .30)); F = fingers('left', ((.50, .70, .45), (.55, .75, .5), (.8, .95, .6), (.9, 1.05, .6)), (.30, .35, .25)); tip = pads('left', F)
    B = lambda t, back: A(t) @ (breech + V(0, 0, back) - hinge) + hinge; K = lambda back: (lambda t: Pose(B(t, back) - A(t) @ R @ tip, matq(A(t) @ R), F)); inn, near = K(-.008), K(.075); see = shown(c, R, tip, F, [(0, (-.055, .000, -.290, 8, -70, 6)), (T(.44), (-.055, .000, -.290, 8, -70, 6)), (T(.54), (-.048, .006, -.275, 40, -48, 24)), (dur, (-.048, .006, -.275, 40, -48, 24))])
    c.keys('left', [(0, fore), (T(.21), fore), (T(.29), inn, (-.03, .02, .02)), (T(.31), inn), (T(.355), near), (T(.43), see), (T(.56), see), (T(.645), near), (T(.695), inn), (T(.715), inn), (T(.79), fore, (-.03, -.01, 0)), (dur, fore)], .018); c.parts['barrels'] = np.array([v(t) / 1.07 for t in c.t]); c.moves = {'barrels': {'at': hinge.round(4).tolist(), 'axis': [1, 0, 0], 'angle': round(-ang * 1.07, 4)}}
    carried(c, 'left', R, tip, (0, 0, -.022), lambda t: v(t) > .02, lambda t: None if T(.31) < t < T(.695) else (B(t, -.031), A(t))); c.knock(T(.20), [0, -.012, 0, -3, 0, 1]).knock(T(.85), [0, .010, .004, 3.5, 0, -1.2]); c.pair = [.0115, 0] if g.id == 'double_barrel' else [0, .0122]
    c.seat = T(.70); c.ready = dur; c.cues = [(T(.13), 'slide', .8), (T(.31), 'shell_in', .85), (T(.68), 'shell_in', 1.05), (T(.83), 'charge', 1)]; return c


def look_round(g, dur):
    """HELLRIDER: bolt open, one long cartridge taken out, turned in the light and put back, bolt run home."""
    c = Keyed(g, dur); T = lambda u: u * dur; G = g.grip['left']; q = [-.050, .076, -.060, 3, 34, 42]; low = [-.070, .040, -.070, 1, 36, 36]; K, tip = cartridge(g); F = K(CHAMBER).F
    c.move([(0, [0] * 6), (T(.12), q), (T(.30), q), (T(.40), low), (T(.56), low), (T(.66), q), (T(.80), q), (T(.90), [-.020, .030, -.020, 3, 6, 4]), (dur, [0] * 6)]); see = shown(c, LOADING, tip, F, [(0, (.030, .020, -.290, 6, 64, 0)), (T(.42), (.030, .020, -.290, 6, 64, 0)), (T(.53), (.026, .026, -.275, 34, 30, -20)), (dur, (.026, .026, -.275, 34, 30, -20))])
    bolt_work(c, [T(.11), T(.15), T(.205), T(.80), T(.835), T(.76)], [(T(.29), K(CHAMBER), (.01, .01, .01)), (T(.31), K(CHAMBER)), (T(.345), K(CHAMBER + V(.016, .034, .014))), (T(.42), see), (T(.55), see), (T(.635), K(CHAMBER + V(.016, .034, .014))), (T(.68), K(CHAMBER + V(0, -.016, -.004)))]); held_round(c, tip, lambda t: T(.30) < t < T(.675)); c.keys('left', [(0, G), (dur, G)], 0)
    c.knock(T(.205), [0, 0, .010, 1.6, 0, 0]).knock(T(.675), [0, -.006, 0, -1.6, 0, .5]).knock(T(.80), [0, .002, -.010, -1.8, 0, 0]).knock(T(.835), [0, -.004, 0, 0, 0, -2.5]); c.seat = T(.68); c.ready = dur; c.cues = [(T(.13), 'slide', .85), (T(.66), 'shell_in', 1), (T(.77), 'charge', .95)]; return c


PORT = dict(m870=.170, spas12=.160, m1014=.170); BORE = dict(awp=.0, m24=.0, hellrider=.0); HINGE = dict(double_barrel=(.004, -.185), over_under=(-.006, -.270)); BREECH = dict(double_barrel=(.040, -.186), over_under=(.0333, -.284))
# id: ((tactical, seconds), (empty, seconds)[, (after each shot, seconds)]).
# Bolts that run with every shot.
SHOT = {'ak47': {'bolt': {'shot': 1}}, 'stg44': {'bolt': {'shot': 1}}, 'stg_solstice': {'bolt': {'shot': 1}}, 'venomous_hole': {'bolt': {'shot': 1}}, 'mp40': {'bolt': {'shot': 1}}, 'uzi': {'bolt': {'shot': 1}}, 'scarl': {'bolt': {'move': [0, 0, .05], 'shot': 1}}, 'm24': {'bolt': {'move': [0, 0, .05], 'shot': 1}}}
WEAPONS = {
    'ak47': ((ak_tac, 1.9), (ak_empty, 2.6)), 'stg44': ((ak_tac, 1.85), (ak_left(.07), 2.5)), 'stg_solstice': ((ak_tac, 1.8), (ak_left(.07), 2.45)), 'venomous_hole': ((ak_tac, 1.75), (ak_empty, 2.4)), 'mp5': ((ak_tac, 1.5), (ak_left(.075), 2.1)), 'mp40': ((ak_tac, 1.55), (ak_left(.085), 2.15)),
    'm16': ((ar_tac, 1.85), (ar_empty, 2.35)), 'm16gl': ((ar_tac, 1.9), (ar_empty, 2.4)), 'scarl': ((ar_tac, 1.9), (ar_empty, 2.4)), 'honey_badger': ((ar_tac, 1.65), (ar_empty, 2.1)), 'a5_carbine': ((ar_tac, 1.7), (ar_empty, 2.15)), 'aug': ((ar_tac, 1.9), (ar_left(.06), 2.6)), 'vector': ((ar_tac, 1.55), (ar_left(.05), 2.15)),
    'deagle': ((pistol(0), 1.5), (pistol(1), 1.8)), 'm9': ((pistol(0), 1.3), (pistol(1), 1.6)), 'usp': ((pistol(0), 1.3), (pistol(1), 1.6)), 'uzi': ((pistol(0), 1.4), (pistol(1, .055), 2.0)), 'python': ((revolver, 2.2),), 'p90': ((top_magazine(0), 1.8), (top_magazine(1), 2.2)),
    'awp': ((sniper(0), 2.3), (sniper(1), 3.1), (bolt_cycle, .95)), 'hellrider': ((round_load, 2.4), (round_load, 2.4), (bolt_cycle, .95)), 'm24': ((sniper(0), 2.0), (sniper(1), 2.8)), 'm870': ((rounds(None), 2.2), (rounds('pump'), 2.6), (pump_cycle, .55)), 'spas12': ((rounds(None), 2.1), (rounds('pump'), 2.5)), 'm1014': ((rounds(None), 2.1), (rounds('bolt'), 2.4)),
    'hellrider_mag': ((sniper(0), 2.3), (sniper(1), 3.1), (bolt_cycle, .95)), 'm870_mag': ((sniper(0), 2.0), (sniper('pump'), 2.45), (pump_cycle, .55)), 'spas12_mag': ((sniper(0), 1.95), (sniper('pump'), 2.4)), 'm1014_mag': ((sniper(0), 1.9), (sniper('bolt'), 2.1)),
    'double_barrel': ((break_open, 1.9),), 'over_under': ((break_open, 1.95),), 'm249': ((belt(0), 3.3), (belt(1), 4.1)), 'minigun': ((spin_up, 3.0),),
}


LOOK = {**{id: (look_mag, 3.7) for id in ('ak47', 'stg44', 'stg_solstice', 'venomous_hole', 'mp5', 'mp40', 'm16', 'm16gl', 'scarl', 'honey_badger', 'a5_carbine', 'aug', 'vector', 'awp', 'm24', 'hellrider_mag', 'm870_mag', 'spas12_mag', 'm1014_mag')}, **{id: (look_pistol, 3.3) for id in ('deagle', 'm9', 'usp', 'uzi')}, **{id: (look_shell, 3.5) for id in ('m870', 'spas12', 'm1014')},
        'double_barrel': (look_break, 3.6), 'over_under': (look_break, 3.6), 'hellrider': (look_round, 3.9), 'python': (look_cylinder, 3.2), 'p90': (look_top, 3.6), 'm249': (look_belt, 4.3), 'minigun': (look_spin, 3.2)}


def bake(id):
    g = Gun(id); out = {}
    for name, (make, dur) in [*zip(('tac', 'empty', 'cycle'), WEAPONS[id]), ('look', LOOK[id])]:
        c = make(g, dur); wrap(c); out[name] = c.data(); parts = out.setdefault('parts', {}); parts.update(getattr(c, 'moves', {})); [parts.setdefault(k, {}).update(at=v[0].round(4).tolist()) for k, v in getattr(c, 'pose', {}).items()]
        if hasattr(c, 'prop'): out['prop'] = 'loader' if hasattr(c, 'loader') else getattr(c, 'kind', getattr(c, 'pair', []))
        at = getattr(c, 'mag_at', None)
        if 'mag' in g.tri: parts['mag'] = {'at': [round(float(x), 4) for x in (g.magazine()[0] if at is None else at)]}
    for k, v in SHOT.get(id, {}).items(): out['parts'].setdefault(k, {}).update(v)
    return out


def wrap(c):
    """End exactly where the clip starts, so playing it leaves the weapon untouched."""
    n = len(c.t); u = np.array([ease(min(i, n - 1 - i) / 3) for i in range(n)])[:, None]; c.gun = c.gun * u
    if c.mag is not None: P, Q = c.mag; c.mag = P * u, np.array([slerp(V(0, 0, 0, 1), q, k) for q, k in zip(Q, u[:, 0])])


if __name__ == '__main__':
    dst = REPO / 'assets/models/hands/reload_v339'; dst.mkdir(exist_ok=True)
    for id in sys.argv[2:] or WEAPONS:
        d = bake(id); f = dst / f'{id}.json'; f.write_text(json.dumps(d, separators=(',', ':')))
        if id == 'a5_carbine': (dst / 'a5_astral.json').write_bytes(f.read_bytes())  # the same weapon underneath
        print(id, f.stat().st_size, {k: (d[k]['dur'], d[k]['n'], d[k]['tracks']) for k in ('tac', 'empty') if k in d}, flush=True)
