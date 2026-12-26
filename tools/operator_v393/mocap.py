"""Movement of the HOF operators from recorded motion, fitted to the game's skeleton. Supersedes the hand-keyed cycles of operator_v338.

  python tools/operator_v393/mocap.py <repo> <source dir> [preview dir] [clip ...]      (bpy 5, numpy; PIL for the preview)

Sources, in <source dir>:
  AnimationLibrary_Godot_Standard.glb   Universal Animation Library by Quaternius (CC0): walk, run, crouched walk
  <Style>_<Way>.bvh                     the 100STYLE dataset by Ian Mason (CC BY 4.0): jog, steps back
Torso, pelvis, feet and knees come from the source; steps are lengthened or shortened to `stride`, the legs solved again and the
mean lean and heading set to a rifle stance (in play the rifle places the hands). Slide, air and crouched idle stay the v338 ones.
A cycle lasts .8 s at rate 1 and starts with the left foot landing; a standing foot travels back at the clip's own speed.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'operator_v338'), os.path.join(HERE, '..', 'operator_v337')]
src = sys.argv.pop(2)
import numpy as np
import death as D, move as V
from death import *
from move_keys import HOLDS, CARRY
import bvh, glb

OUT = 'assets/models/operators/hof_moves_v393.glb'; N_ = 24; UP3 = np.array([0., 1, 0])
SIDES = (('L', 'Left'), ('R', 'Right'))
UAL = dict(hips='DEF-hips', chest='DEF-spine.003', head='DEF-head', L=('DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-toe.L'), R=('DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R', 'DEF-toe.R'), arm=('DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L'))
STYLE = dict(hips='Hips', chest='Chest4', head='Head', L=('LeftHip', 'LeftKnee', 'LeftAnkle', 'LeftToe'), R=('RightHip', 'RightKnee', 'RightAnkle', 'RightToe'), arm=('LeftShoulder', 'LeftElbow', 'LeftWrist'))
lib = None


def yaw(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def source(name, way):
    """One cycle from the left foot landing: turns since the T-pose and places, walking `way` with the mean travel taken out."""
    global lib
    if name.endswith('_Loop'):
        lib = lib or glb.G(f'{src}/AnimationLibrary_Godot_Standard.glb'); J = UAL; r = lib.rest(); e, T = lib.clip(name)
        R = {k: v[0] @ np.swapaxes(r[k][0], 1, 2) for k, v in e.items()}; X = {k: v[1] for k, v in e.items()}; n = len(X['root']) - 1; toe = X[J['L'][3]]
        d = toe[:, 1] < toe[:, 1].min() + .02; speed = -np.median((np.gradient(toe[:, 2]) * 60)[d]); land = next(i for i in range(n) if d[i] and not d[i - 1 if i else n - 1]); ix = (land + np.arange(n + 1)) % n
        return J, {k: v[ix] for k, v in R.items()}, {k: v[ix] for k, v in X.items()}, speed * n / 60, r[J['hips']][1][0, 1]
    names, par, off, G, X = bvh.load(f'{src}/{name}.bvh'); J = STYLE; I = names.index; at = lambda k: X[:, I(k)]; ax = at('LeftHip') - at('RightHip'); sh = at('LeftShoulder') - at('RightShoulder')
    unit = lambda v: v / np.linalg.norm(v, axis=1)[:, None]; fw = np.cross(unit(ax) + unit(sh), UP3); fw = unit(bvh.smooth(fw, 61)); head = np.unwrap(np.arctan2(fw[:, 0], fw[:, 2])); hips = at('Hips'); path = bvh.smooth(hips, 61)
    toe = bvh.smooth(at('LeftToe'), 5); fast = np.linalg.norm(np.gradient(toe, axis=0), axis=1) * 60; sp = np.linalg.norm(np.gradient(path, axis=0)[:, [0, 2]], axis=1) * 60; down = fast < np.maximum(.35 * sp, .25)
    land = [i for i in range(400, len(down) - 60) if down[i] and not down[i - 6:i].any()]; best = None
    for a, b in zip(land, land[1:]):
        if not 24 < b - a < 100 or abs(head[b] - head[a]) > .16: continue
        v = (path[b] - path[a]) / (b - a) * 60; h = head[a:b].mean(); go = math.atan2(v[0], v[2]) - h; miss = abs(math.remainder(go - rad(way), math.tau)); speed = math.hypot(v[0], v[2])
        if miss > .42: continue
        seam = np.abs(G[a] @ yaw(0) - G[b]).max(axis=(1, 2)).mean(); score = speed * (1.6 if 'Crouched' not in name else 1) - seam * 2.5 - miss * .8 - abs(head[b] - head[a]) * 2
        if best is None or score > best[0]: best = (score, a, b, math.atan2(v[0], v[2]), speed, seam)
    _, a, b, go, speed, seam = best; n = b - a; Y = yaw(rad(way) - go); t = np.arange(n + 1)[:, None] / 60; start = hips[a] * [1, 0, 1]; vel = np.array([math.sin(rad(way)), 0, math.cos(rad(way))]) * speed
    R = {k: Y @ G[a:b + 1, i] for i, k in enumerate(names)}; P = {k: (X[a:b + 1, i] - start) @ Y.T - vel * t for i, k in enumerate(names)}
    c = P['Hips'].mean(0) * [1, 0, 1]; P = {k: v - c for k, v in P.items()}; w = np.linspace(-.5, .5, n + 1)[:, None]   # the two ends meet half way
    P = {k: v - w * (v[-1] - v[0]) for k, v in P.items()}
    print(f'   {name} frames {a}-{b}  {speed:.2f} m/s  seam {seam:.3f}'); return J, R, P, speed * n / 60, .95


def sample(v, t): x = t * (len(v) - 1); i = min(int(x), len(v) - 2); return v[i] * (1 - x + i) + v[i + 1] * (x - i)
def turns(R):
    """Rotation matrices of a cycle as a closed list of quaternions."""
    q = [Matrix(m).to_quaternion() for m in R]
    for a, b in zip(q, q[1:]):
        if a.dot(b) < 0: b.negate()
    n = len(q) - 1; e = q[0].copy(); e = e if e.dot(q[-1]) >= 0 else -e; gap = e @ q[-1].conjugated()
    return [Quaternion((1, 0, 0, 0)).slerp(gap, i / n) @ x for i, x in enumerate(q)]
def at(q, t): x = t * (len(q) - 1); i = min(int(x), len(q) - 2); return q[i].slerp(q[i + 1], x - i)
def mean(q):
    s = q[0].copy() * 0
    for x in q[:-1]: s = s + (x if x.dot(q[0]) >= 0 else -x)
    return s.normalized()


def cycle(name, g):
    J, R, X, own, high = source(g['src'], g.get('way', 0))
    way = g.get('way', 0); add = g['go'] - way; Y = yaw(rad(add)); size = POS['mx_Hips'].y / high; K = g['stride'] / (own * size)
    X = {k: v @ Y.T * size for k, v in X.items()}; R = {k: Y @ v for k, v in R.items()}; d = np.array([math.sin(rad(g['go'])), 0, math.cos(rad(g['go']))]); n = len(X[J['hips']]) - 1
    hip = X[J['hips']]; mid = hip[:-1].mean(0); pel, che, hea = (turns(R[J[k]]) for k in ('hips', 'chest', 'head')); mp, mc = mean(pel), mean(che); feet = {}
    for c, s in SIDES:
        an = X[J[c][2]]; fr = turns(R[J[c][2]]); tr = turns(R[J[c][3]]); s_ = (an - mid) @ d; w = an - mid - s_[:, None] * d; w[:, 1] = 0; y = an[:, 1]; toe = X[J[c][3]]
        kn = X[J[c][1]] - (X[J[c][0]] + an) / 2; low_ = toe[:, 1] < toe[:, 1].min() + (.03 if g['src'].endswith('_Loop') else .045)
        # landing and leaving, then the stance made exactly even: the ground does not speed up or slow down under a boot
        i0 = 0 if c == 'L' else next((i for i in range(n // 4, n) if low_[i] and not low_[i - 1]), n // 2); m = 1
        while m < n * .75 and low_[(i0 + m) % n]: m += 1
        reach = s_.copy() * K; T = np.arange(n); u = ((T - i0) % n) / n; duty = m / n; line = -g['stride'] * u; k = u < duty; base = (reach[:n][k] - line[k]).mean() if k.any() else 0; into = np.where(u < duty, 1 - 0 * u, 0) ; edge = .10
        into = np.where(u < duty, 1, np.maximum(ease(1 - (u - duty) / edge), ease(1 - (1 - u) / edge))); fall = np.where(u > 1 - edge * 1.01, -g['stride'] * (u - 1), line); reach[:n] = reach[:n] * (1 - into) + (base + fall) * into; reach[n] = reach[0]
        feet[c] = dict(s=reach, w=w * g.get('wide', 1), y=(y - y[:-1].min()) * max(.75, min(1.25, K ** .5)), q=fr, t=tr, k=kn, duty=duty, on=lambda t, i0=i0, duty=duty: ((t * n - i0) % n) / n < duty * .75)
    lean, turn, pitch, chest = g['hold']; rows = []; toes = euler(0, g.get('toes', 0))
    for f in range(N_ + 1):
        t = (f % N_) / N_; F = {}
        tilt = lambda q, m, p, h, k: euler(p, h) @ Quaternion((1, 0, 0, 0)).slerp(m.conjugated() @ at(q, t), k)   # the source's swing round the stance's own mean
        hp = sample(hip, t) - mid; F['h'] = Vector((hp[0] * .8, hp[1] * g.get('bob', 1), hp[2] * .8)); F['p'] = tilt(pel, mp, lean, turn, .9); F['c'] = tilt(che, mc, pitch, chest, .6); F['n'] = tilt(hea, mean(hea), 2, 0, .35)
        for c, s in SIDES:
            q = feet[c]; F[c] = (Vector(d * sample(q['s'], t) + sample(q['w'], t)), float(sample(q['y'], t)), toes @ at(q['q'], t), toes @ at(q['t'], t), Vector(sample(q['k'], t)))
        rows.append(F)

    lift = {c: np.zeros(N_ + 1) for c in 'LR'}

    def build(drop):
        out = []; short = 0
        for f, F in enumerate(rows):
            Q, M = {}, {}; M['mx_Hips'] = Vector((0, g['high'] - drop, 0)) + F['h']; Q['mx_Hips'] = F['p'] @ ROT['mx_Hips']

            def fk(k): p = UP[k]; Q.setdefault(k, Q[p] @ ROT[p].conjugated() @ ROT[k]); M[k] = M[p] + Q[p] @ ROT[p].conjugated() @ (POS[k] - POS[p])
            for i, k in enumerate(('mx_Spine', 'mx_Spine1', 'mx_Spine2')): Q[k] = F['p'].slerp(F['c'], (i + 1) / 3) @ ROT[k]; fk(k)
            for i, k in enumerate(('mx_Neck', 'mx_Head')): Q[k] = F['c'].slerp(F['n'], (i + 1) / 2) @ ROT[k]; fk(k)
            for i, (side, l, c, e, x) in enumerate((('Left', 'L', 'A', 'EA', -1), ('Right', 'R', 'B', 'EB', 1))):
                fk(f'mx_{side}Shoulder'); fk('UpperArm' + l); q = limb(Q, M, ('UpperArm' + l, 'LowerArm' + l, 'Wrist' + l), Vector((0, x, 0)), M['UpperArm' + l] + F['c'] @ Vector(CARRY[c]), F['c'] @ Vector(CARRY[e])); Q['Wrist' + l] = q @ ROT['Wrist' + l]
            for c, s in SIDES:
                m = 'mx_' + s; fk(m + 'UpLeg'); a, y, q, tq, kn = F[c]; goal = Vector((a.x, POS[m + 'Foot'].y + y + lift[c][f], a.z)); long = (POS[m + 'Leg'] - POS[m + 'UpLeg']).length + (POS[m + 'Foot'] - POS[m + 'Leg']).length
                over = (goal - M[m + 'UpLeg']).length / long; short = max(short, over if y < .05 else 0); fw = q @ Vector((0, 0, 1)); fw.y = 0; pole = kn * 6 + fw.normalized() * .5
                limb(Q, M, (m + 'UpLeg', m + 'Leg', m + 'Foot'), Vector((1, 0, 0)), goal, pole); Q[m + 'Foot'] = q @ ROT[m + 'Foot']; Q[m + 'ToeBase'] = tq @ ROT[m + 'ToeBase']; fk(m + 'ToeBase')
            for k in FINGERS:
                f = next(f for f in CURL if f in k); s = 1 if 'Left' in k or k.endswith('L') else -1; ax = ROT[k].conjugated() @ (Vector((0, 0, -s)) if f != 'Thumb' else Vector((0, s, 0))); p = UP[k]; Q[k] = Q[p] @ ROT[p].conjugated() @ ROT[k] @ Quaternion(ax, rad(CURL[f] * (.7 if p.startswith('Wrist') else 1))); fk(k)
            out.append(({k: Matrix.LocRotScale(M[k], Q[k], Vector((.01, .01, .01))) for k in ORDER}, {}, 0))
        return out, short
    drop = 0
    for k in range(10):   # a standing boot rests on the ground, none goes through it, no knee locks
        out, short = build(drop); V_ = [skin(m) for m, *_ in out[:-1]]
        for c in 'LR':
            y = np.array([low(v, 'leg' + c) for v in V_]); on = np.array([feet[c]['on'](f / N_) for f in range(N_)]); d_ = np.where((y < 0) | on, -y, 0)
            if k < 7: d_ = (np.roll(d_, 1) + 2 * d_ + np.roll(d_, -1)) / 4
            lift[c][:-1] += d_; lift[c][-1] = lift[c][0]
        if short > .985: drop += (short - .985) * .6
    lows = [min(low(v, 'legL'), low(v, 'legR')) for v in V_]
    slip = 0
    for c, s in SIDES:
        p = np.array([np.array(m[f'mx_{s}Foot'].translation) @ d for m, *_ in out]); st = np.array([feet[c]['on'](f / N_) for f in range(N_ + 1)]); st[-1] = False; v = np.diff(p)[st[1:] & st[:-1]]; slip = max(slip, float(np.abs(v + g['stride'] / N_).max()) if len(v) else 9)
    print(f'{name:15} from {g["src"]:16} step x{K:.2f} stride {g["stride"]:.2f} duty {feet["L"]["duty"]:.2f}/{feet["R"]["duty"]:.2f} hips {g["high"] - drop:.2f} lowest {min(lows) * 100:.1f}..{max(lows) * 100:.1f} cm slip {slip * 100:.1f} cm/frame reach {short:.2f} feet apart {max((m["mx_LeftFoot"].translation - m["mx_RightFoot"].translation).length for m, *_ in out):.2f} m'); return out


# go: way the clip moves, degrees to the left; way: the way the source moves; hold: pelvis lean, pelvis heading, chest lean, chest heading
RUN, JOG, BACK = 'Jog_Fwd_Loop', 'Rushed_FR', 'Neutral_BR'
CLIPS_ = {
    'Move_Walk': dict(src='Walk_Loop', go=0, stride=1.62, high=.96, hold=(3, -8, 6, -12)),
    'Move_Run': dict(src=RUN, bob=.6, go=0, stride=3.9, high=.93, hold=(13, 0, 17, -3)),
    'Move_Run_FL': dict(src=RUN, bob=.6, go=45, stride=3.7, high=.93, hold=(13, 34, 17, 6)),
    'Move_Run_FR': dict(src=RUN, bob=.6, go=-45, stride=3.7, high=.93, hold=(13, -38, 17, -14)),
    'Move_Jog': dict(src=JOG, go=0, stride=2.1, high=.92, hold=(8, -14, 14, -14)),
    'Move_Jog_FL': dict(src=JOG, go=45, stride=2.0, high=.92, hold=(8, 26, 14, -4)),
    'Move_Jog_L': dict(src=JOG, go=90, toes=-24, stride=1.7, high=.91, hold=(7, 54, 14, 2)),
    'Move_Jog_BL': dict(src=BACK, way=180, go=135, stride=1.45, high=.91, hold=(4, -40, 12, -20)),
    'Move_Jog_B': dict(src=BACK, way=180, go=180, stride=1.45, high=.91, hold=(4, -14, 12, -14)),
    'Move_Jog_BR': dict(src=BACK, way=180, go=-135, stride=1.45, high=.91, hold=(4, 24, 12, -6)),
    'Move_Jog_R': dict(src=JOG, go=-90, toes=22, stride=1.7, high=.91, hold=(7, -62, 14, -26)),
    'Move_Jog_FR': dict(src=JOG, go=-45, stride=2.0, high=.92, hold=(8, -42, 14, -20)),
}
CR = dict(high=.56)
CLIPS_ |= {
    'Move_Crouch': dict(src='Crouch_Fwd_Loop', go=0, stride=1.2, hold=(19, -14, 34, -18), **CR),
    'Move_Crouch_FL': dict(src='Crouch_Fwd_Loop', go=45, stride=1.2, hold=(19, 20, 34, -10), **CR),
    'Move_Crouch_L': dict(src='Crouch_Fwd_Loop', go=90, toes=-24, stride=1.1, hold=(19, 50, 34, -4), **CR),
    'Move_Crouch_BL': dict(src='Crouched_BW', way=180, go=135, stride=1.05, hold=(18, -40, 33, -22), **CR),
    'Move_Crouch_B': dict(src='Crouched_BW', way=180, go=180, stride=1.05, hold=(18, -16, 33, -18), **CR),
    'Move_Crouch_BR': dict(src='Crouched_BW', way=180, go=-135, stride=1.05, hold=(18, 18, 33, -12), **CR),
    'Move_Crouch_R': dict(src='Crouch_Fwd_Loop', go=-90, toes=22, stride=1.1, hold=(19, -62, 34, -30), **CR),
    'Move_Crouch_FR': dict(src='Crouch_Fwd_Loop', go=-45, stride=1.2, hold=(19, -44, 34, -24), **CR),
}

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; clips = {}; ob = armature(); side = ((3.7, .1, .0), (.9, .25, 3.6))
    for name, g in CLIPS_.items():
        if only and name not in only: continue
        fr = cycle(name, g); clips[name] = bake(ob, name, fr)
        if preview: render(ob, name, fr, [i * N_ / 8 / FPS for i in range(8)], side, .9)
    if not only:
        for name, (length, cyclic, keys) in HOLDS.items(): clips[name] = bake(ob, name, V.hold(name, length, keys, cyclic))
        write(f'{repo}/{OUT}', clips, V.JOINTS_OUT, 'tools/operator_v393/mocap.py', extras={'stride': {k: g['stride'] for k, g in CLIPS_.items()}, 'credits': 'Universal Animation Library by Quaternius (CC0); 100STYLE by Ian Mason (CC BY 4.0)'})
