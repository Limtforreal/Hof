"""Only the crouched idle, slide and air poses are still used; the walking and running cycles come from tools/operator_v393/mocap.py.

Movement of the HOF operators (walk, jog in four directions, run, crouch, slide, air), keyed and baked in Blender.

  python tools/operator_v338/move.py <repo> [preview dir] [clip ...]      (bpy 5, numpy; PIL for the preview)

Skeleton, solver and preview come from ../operator_v337/death.py; space and units are the same. In place: the root never
moves, the game moves it. A standing foot travels back at exactly the clip's speed (stride per cycle, move_keys.py), so
it stays planted when the game plays the clip at speed / stride. Every cycle has the same length and starts with the left
foot landing, so the game can mix two directions and the steps stay together.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..', 'operator_v337'), HERE]
import death as D
from death import *
from move_keys import CYCLE, GAITS, HOLDS

OUT = 'assets/models/operators/hof_moves_v338.glb'
JOINTS_OUT = [k for k in ORDER if k not in FINGERS and 'socket' not in k]
BALL = {s: Vector((POS[f'mx_{s}ToeBase'].x - POS[f'mx_{s}Foot'].x, -POS[f'mx_{s}Foot'].y, POS[f'mx_{s}ToeBase'].z - POS[f'mx_{s}Foot'].z)) for s in ('Left', 'Right')}
HEEL = Vector((0, -POS['mx_LeftFoot'].y, -.085))


def fcurves(name, data, frames, cyclic):
    """One Blender object per clip, one bezier f-curve per control. A key is (time 0..1, value, slope or None)."""
    ob = bpy.data.objects.new('CTRL_' + name, None); bpy.context.collection.objects.link(ob); full = {}
    for c, ks in data.items():
        ks = sorted(ks, key=lambda k: k[0]); full[c] = sorted([(t + n, v, m) for n in (-1, 0, 1) for t, v, m in ks]) if cyclic else ks
        for t, v, m in full[c]: ob[c] = float(v); ob.keyframe_insert(f'["{c}"]', frame=t * frames)
    act = ob.animation_data.action; act.name = 'CTRL_' + name; fc = {}
    for f in act.layers[0].strips[0].channelbag(ob.animation_data.action_slot).fcurves:
        c = f.data_path[2:-2]; fc[c] = f; ks = full[c]
        for i, (kp, (t, v, m)) in enumerate(zip(f.keyframe_points, ks)):
            kp.interpolation = 'BEZIER'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED' if m is None else 'FREE'
        f.update()
        for i, (kp, (t, v, m)) in enumerate(zip(f.keyframe_points, ks)):
            if m is None: continue
            for side, n in (('left', i - 1), ('right', i + 1)):  # planted foot: it leaves and meets the ground at the ground's speed
                if 0 <= n < len(ks): d = (ks[n][0] - t) / 3; setattr(kp, f'handle_{side}', ((t + d) * frames, v + m * d))
    return lambda c, t: fc[c].evaluate(t * frames)


def ankle(side, flat, pitch, head, lift):
    """Ankle of a foot that rolls over its heel (toes up) or its ball (toes down)."""
    q = euler(0, head); r = euler(pitch, head); p = BALL[side] if pitch > 0 else HEEL; return flat + q @ p - r @ p + Vector((0, lift, 0))


def keyed(rows, t0=None):
    """{phase: {control: tuple}} to per-axis keys."""
    data = {}
    for t, row in rows:
        for c, v in row.items():
            for i, x in enumerate(v): data.setdefault(f'{c}{i}', []).append((t, x, None))
    return data


def finish(get, feet, t):
    """Pose at time t with the feet given as (ankle, heading, pitch, roll, toe pitch)."""
    def g(c, _t, n):
        if c in 'LR': a, h, p, r, _ = feet[c]; return [*a, h, p, r]
        return get(c, t, n)
    M, _ = pose(g, t)
    for c, s in (('L', 'Left'), ('R', 'Right')): _, h, p, r, toe = feet[c]; k = f'mx_{s}ToeBase'; M[k] = Matrix.LocRotScale(M[k].translation, euler(p - toe, h, r) @ ROT[k], Vector((.01, .01, .01)))
    V = skin(M); off = max((M[f'mx_{s}Foot'].translation - feet[c][0]).length for c, s in (('L', 'Left'), ('R', 'Right')))
    return M, V, off


def gait(name, g):
    N_ = CYCLE; phi = rad(g['dir']); d = Vector((math.sin(phi), 0, math.cos(phi))); perp = Vector((math.cos(phi), 0, -math.sin(phi))) * (-1 if math.cos(phi) < -.1 else 1)
    T = g['stride'] * g['duty']; data = keyed(g['body']); feet = {}
    for c, off, sgn in (('L', 0, 1), ('R', .5, -1)):
        a = g['reach'] + sgn * g.get('spread', 0); w = sgn * g['width']; slope = -T / g['duty']
        ks = [(0, a, slope), (g['duty'], a - T, slope)] + [(g['duty'] + u * (1 - g['duty']), a + x, None) for u, x, *_ in g['swing']]
        roll = [(0, g['land'], None), *[(p, v, None) for p, v in g['roll']], (g['duty'], g['leave'], None)] + [(g['duty'] + u * (1 - g['duty']), p, None) for u, _, _, p, *_ in g['swing']]
        lift = [(0, 0, 0), (g['duty'], 0, 0)] + [(g['duty'] + u * (1 - g['duty']), y, None) for u, _, y, *_ in g['swing']]
        toe = [(0, 0, 0), (g['roll'][-1][0], 0, 0), (g['duty'], max(0, g['leave']) * .92, None), (g['duty'] + .45 * (1 - g['duty']), 0, None)]
        for key, rows in (('s', ks), ('p', roll), ('y', lift), ('t', toe)): data[f'F{c}{key}'] = [((t + off) % 1, v, m) for t, v, m in rows]
        feet[c] = (w, g['foot'][0 if c == 'L' else 1])
    ev = fcurves(name, data, N_, True); get = lambda c, t, n: [ev(f'{c}{i}', t) for i in range(n)]; out = []; worst = 0; low_ = 9; slip = 0; prev = None
    for f in range(N_ + 1):
        t = (f % N_) / N_; F = {}
        for c, s in (('L', 'Left'), ('R', 'Right')):
            w, h = feet[c]; p = ev(f'F{c}p', t); base = d * ev(f'F{c}s', t) + perp * w; F[c] = (ankle(s, Vector((base.x, POS['mx_LeftFoot'].y, base.z)), p, h, max(0, ev(f'F{c}y', t))), h, p, 0, max(0, ev(f'F{c}t', t)))
            F['K' + c] = 1
        M, V, off = finish(get, F, t); worst = max(worst, off); low_ = min(low_, float(V[:, 1].min()))
        # how far a planted ball drifts over the ground between two frames
        for i, (c, s, o) in enumerate((('L', 'Left', 0), ('R', 'Right', .5))):
            u = (t - o) % 1; b = M[f'mx_{s}ToeBase'].translation
            if prev and .02 < u < g['duty'] - .02 and prev[2 + i] is not None: slip = max(slip, abs((b - prev[2 + i]).dot(d) + g['stride'] / N_))
            F[c + 'b'] = b.copy() if u < g['duty'] else None
        prev = (0, 0, F['Lb'], F['Rb']); out.append((M, {}, 0))
    print(f'{name:14} stride {g["stride"]:.2f}  foot off target {worst * 100:.1f} cm  lowest {low_ * 100:.1f} cm  slip {slip * 100:.1f} cm/frame  head top {max(float(skin(m)[:, 1].max()) for m, *_ in out[:1]):.2f}'); return out


def hold(name, length, keys, cyclic):
    n = round(length * FPS); ev = fcurves(name, keyed([(t / length, k) for t, k in keys]), n, cyclic); get = lambda c, t, m: [ev(f'{c}{i}', t) for i in range(m)]; out = []; low_ = 9; worst = 0
    for f in range(n + 1):
        t = (f % n) / n if cyclic else f / n; F = {}
        for c, s in (('L', 'Left'), ('R', 'Right')): x, y, z, h, p, r = get(c, t, 6); F[c] = (Vector((x, y, z)), h, p, r, 0)
        M, V, off = finish(get, F, t); low_ = min(low_, float(V[:, 1].min())); worst = max(worst, off); out.append((M, {q: round(float(low(V, q)) * 100, 1) for q in ('trunk', 'legL', 'legR', 'armL', 'armR')}, 0))
    print(f'{name:14} {length} s  foot off target {worst * 100:.1f} cm  lowest {low_ * 100:.1f} cm  head top {float(skin(out[-1][0])[:, 1].max()):.2f}  lowest parts mid-clip {out[n // 2][1]}'); return out


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; clips = {}; ob = armature(); D.preview = preview
    side = ((3.7, .1, .0), (.9, .25, 3.6))
    for name, g in GAITS.items():
        if only and name not in only: continue
        fr = gait(name, g); clips[name] = bake(ob, name, fr)
        if preview: render(ob, name, fr, [i * CYCLE / 8 / FPS for i in range(8)], side, .9)
    for name, (length, cyclic, keys) in HOLDS.items():
        if only and name not in only: continue
        fr = hold(name, length, keys, cyclic); clips[name] = bake(ob, name, fr)
        if preview: render(ob, name, fr, [length * i / 7 for i in range(8)], side, .9)
    if not only: write(f'{repo}/{OUT}', clips, JOINTS_OUT, 'tools/operator_v338/move.py', extras={'stride': {k: g['stride'] for k, g in GAITS.items()}})
    if preview: bpy.ops.wm.save_as_mainfile(filepath=f'{preview}/hof_moves.blend')
