"""The same throw seen from outside, for the other players and the bots:  python3 tools/throw_v343/third_person.py <folder of the source glTF>

Upper body only (spine to fingers); the legs keep walking. The motion is the clip "throwing_nade" of "Tactical Soldier (game
ready) low poly" by MissingTray1151 (CC BY 4.0, https://sketchfab.com/3d-models/tactical-soldier-game-ready-low-poly-2bfce585144d4403a3ddf76a0e65767a):
mirrored, because the right hand keeps the gun, put on the HOF skeleton and timed to the first-person clip, whose hold and
release moments it reads. Writes `body` into assets/models/hands/throw_v343.json: joint rotations relative to the parent.
"""
import json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'reload_v339')); sys.dont_write_bytecode = True
import numpy as np
from motion import Gltf, between, matq, qmat, unit
from pack import pack

REPO = HERE.parents[1]; FPS = 30; DST = REPO / 'assets/models/hands/throw_v343.json'; F = json.loads(DST.read_text()); HOLD, OUT, END = F['hold'], F['out'], 1.1
# Moment of the game's clip -> second of the source. Between two of them the pose is blended when the source took a detour there.
CLOCK = [(0, 1.40), (.12, 1.40), (.30, 1.58), (HOLD, 3.27), (.52, 3.33), (OUT, 3.56), (.73, 3.65), (.90, 3.78), (END, 3.86)]; BLEND = (.30, HOLD)
TURN, HEAD = .62, .30  # how much of the source's body turn is kept (the other hand still carries a gun), and how much of that the head follows

src = Gltf(sys.argv[1] + '/scene.gltf').clip('throwing_nade'); sk = src.j['skins'][0]; inv = src.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
node = {src.nodes[n]['name'].split(':')[-1].rsplit('_', 1)[0]: (n, np.linalg.inv(m)) for n, m in zip(sk['joints'], inv) if ':' in src.nodes[n]['name']}
hof = Gltf(str(REPO / 'assets/models/operators/hof_operator_low_v327.glb')); hof.tr = {}; at = {n.get('name'): i for i, n in enumerate(hof.nodes)}
rot = lambda m: np.stack([unit(m[:3, i]) for i in range(3)], 1); M = np.diag([-1., 1, 1])
rest = lambda k: hof.world(at[k], 0, {}); up = lambda k: hof.nodes[hof.parent[at[k]]]['name']


def turned(name, t, memo):
    """How far a source joint has turned from its bind pose, mirrored to the other side of the body."""
    n, b = node[name]; return M @ rot(src.world(n, t, memo)) @ rot(b).T @ M


def half(R, k): q = matq(R); q = q if q[3] > 0 else -q; q = q * k + np.array([0, 0, 0, 1 - k]); return qmat(q)


ARM = {'mx_LeftShoulder': ('RightShoulder', None), 'UpperArmL': ('RightArm', 'RightForeArm'), 'LowerArmL': ('RightForeArm', 'RightHand'), 'WristL': ('RightHand', 'RightHandMiddle1')}
CHILD = {'UpperArmL': 'LowerArmL', 'LowerArmL': 'WristL', 'WristL': 'Middle1L'}
JOINTS = ['mx_Spine', 'mx_Spine1', 'mx_Spine2', 'mx_Neck', 'mx_Head', *ARM]


def pose(t):
    memo = {}; chest = turned('Spine2', t, memo); body = half(chest, TURN); W = {}
    for i, k in enumerate(JOINTS[:3]): W[k] = half(body, (i + 1) / 3) @ rot(rest(k))
    for k, s in (('mx_Neck', (1 + HEAD) / 2), ('mx_Head', HEAD)): W[k] = half(body, s) @ rot(rest(k))
    for k, (a, b) in ARM.items():
        fix = np.eye(3)
        if b: fix = between(rest(CHILD[k])[:3, 3] - rest(k)[:3, 3], M @ (node[b][1] - node[a][1])[:3, 3])  # both skeletons stand with the arms out, not at quite the same angle
        W[k] = body @ chest.T @ turned(a, t, memo) @ fix @ rot(rest(k))
    return np.array([matq((W[up(k)] if up(k) in W else rot(rest(up(k)))).T @ W[k]) for k in JOINTS])


def mix(a, b, k): b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b); q = a + (b - a) * k; return q / np.linalg.norm(q, axis=1, keepdims=True)


t = np.linspace(0, END, round(END * FPS) + 1); T, S = zip(*CLOCK); rows = []
for x in t:
    if BLEND[0] < x < BLEND[1]: k = (x - BLEND[0]) / (BLEND[1] - BLEND[0]); rows.append(mix(pose(np.interp(BLEND[0], T, S)), pose(np.interp(BLEND[1], T, S)), k * k * (3 - 2 * k)))
    else: rows.append(pose(np.interp(x, T, S)))
rows = np.array(rows)
for i in range(1, len(rows)): rows[i] = np.where((rows[i] * rows[i - 1]).sum(1, keepdims=True) < 0, -rows[i], rows[i])
F['body'] = pack(FPS, FPS, END, {k: rows[:, i] for i, k in enumerate(JOINTS)}); DST.write_text(json.dumps(F, separators=(',', ':'))); print(DST.name, DST.stat().st_size, len(rows))
