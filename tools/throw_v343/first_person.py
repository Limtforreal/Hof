"""First-person grenade throw on the HOF arms, keyed and baked in Blender (bpy):  <venv with bpy>/bin/python tools/throw_v343/first_person.py

One clip for every weapon. The free hand leaves the gun, brings a grenade up from the belt, flicks the pin out with the
thumb and cocks the arm; the game waits at `hold` while the button is down. Then back, over the shoulder and out: it leaves
the hand at `out` and the arm swings through and down to the gun. The arcs and spacing follow "Arms throwing" by DJMaesen
(CC BY 4.0, https://sketchfab.com/3d-models/arms-throwing-1f9a5c717aae4d0f9b77232b7da4b875), re-keyed for the left hand.
Everything is seen from the eye: right +X, up +Y, forward -Z, metres. Writes assets/models/hands/throw_v343.json.
"""
import json, math, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'reload_v339')); sys.dont_write_bytecode = True
import numpy as np
from bake import BVHTree, FINGERS, HANDS, REPO, S, V, Vector, aligned, close, fingers, frame, rx, ry, rz, smooth, track
from motion import Gltf, matq, qmat
from pack import pack

FPS = 60; HOLD, OUT, READY, END = .46, .65, .92, 1.1
deg = math.radians

# ---- the grenade in the palm: its fuze sticks out beside the thumb, the spoon lies under the fingers, the ring faces out
g = Gltf(str(REPO / 'assets/models/weapons/frag_v343.glb')); g.tr = {}; mesh = {}
for n in g.nodes:
    if 'mesh' in n: q = g.j['meshes'][n['mesh']]['primitives'][0]; mesh[n['name']] = g.acc(q['attributes']['POSITION'])[:, :3], g.acc(q['indices']).reshape(-1, 3).astype(int)
SEAT = V(-.017, -.0445, -.074); TURN = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1.]]) @ ry(deg(-28))
P, F = zip(*[mesh[k] for k in ('frag', 'spoon')]); tris = np.concatenate([p[f] for p, f in zip(P, F)]) @ TURN.T + SEAT
tree = BVHTree.FromPolygons([Vector(p) for p in tris.reshape(-1, 3)], np.arange(len(tris) * 3).reshape(-1, 3).tolist())
GRIP = close('left', np.zeros(3), np.eye(3), tree, limit=(1.35, 1.5, .9), thumb=dict(start=(-.3, 0, 0), max=(.9, 1.0, .9), oppose=1.0, forward=.5))
REACH = fingers('left', (.30, .45, .30), (.1, .2, .2)); FLICK = GRIP.copy(); FLICK[:3] = fingers('left', (0, 0, 0), (-.35, .05, -.1))[:3]
OPEN = fingers('left', ((.02, .10, .06), (.05, .14, .08), (.12, .20, .12), (.20, .28, .18)), (-.2, .05, .05), .05); LOOSE = fingers('left', (.35, .5, .35), (.2, .3, .25))

# (time, wrist, fingers point to, palm faces, elbow)
HAND = [
    (.00, (-.16, -.24, -.38), (.42, .10, -.90), (.50, .86, .05), (-.30, -.50, -.10)),
    (.10, (-.23, -.37, -.22), (.10, -.55, -.80), (.75, -.45, .30), (-.36, -.52, .02)),
    (.19, (-.20, -.31, -.29), (.22, .30, -.92), (.92, .00, .30), (-.36, -.52, -.05)),
    (.29, (-.145, -.165, -.375), (.30, .76, -.58), (.80, .05, .58), (-.30, -.42, -.24)),
    (.35, (-.150, -.158, -.372), (.27, .80, -.53), (.80, .10, .59), (-.31, -.42, -.24)),
    (HOLD, (-.225, -.115, -.350), (.10, .88, -.46), (.88, .08, .46), (-.36, -.38, -.22)),
    (.545, (-.300, .015, -.175), (.02, .72, .69), (.72, -.52, .46), (-.42, -.24, -.20)),
    (.60, (-.225, .110, -.370), (.10, .93, -.35), (.30, -.36, -.88), (-.36, -.16, -.24)),
    (OUT, (-.105, .055, -.560), (.16, .40, -.90), (.06, -.92, -.39), (-.27, -.18, -.36)),
    (.73, (.005, -.150, -.560), (.34, -.62, -.71), (-.10, -.76, .64), (-.20, -.34, -.36)),
    (.82, (-.02, -.360, -.440), (.36, -.66, -.66), (-.05, -.70, .71), (-.22, -.52, -.24)),
    (END, (-.14, -.30, -.40), (.42, -.10, -.90), (.40, .80, -.10), (-.30, -.52, -.12)),
]
CURL = [(0, REACH), (.10, REACH), (.17, GRIP), (.285, GRIP), (.315, FLICK), (.40, GRIP), (OUT - .035, GRIP), (OUT + .02, OPEN), (.76, OPEN), (.92, LOOSE), (END, LOOSE)]
OFF = [(0, 0), (.09, 1), (.86, 1), (END, 0)]  # how far the hand is away from the gun
# The gun hangs from the other hand: metres, then degrees of pitch, yaw, roll about the grip
GUN = [(0, [0] * 6), (.14, [.045, -.050, .030, -9, -9, -13]), (.30, [.060, -.062, .035, -11, -12, -17]), (HOLD, [.070, -.080, .045, -12, -12, -18]), (.55, [.085, -.070, .020, -9, -16, -20]), (OUT, [.055, -.120, .090, -16, -3, -12]), (.74, [.050, -.125, .085, -16, -2, -10]), (READY, [.008, -.018, .012, -3, -1, -2]), (END, [0] * 6)]
HEAD = [(0, [0] * 3), (.32, [.4, -.3, .3]), (HOLD, [.5, -.5, .6]), (.55, [1.6, -1.0, 1.5]), (OUT, [-2.0, 1.1, -1.5]), (.76, [-1.4, .7, -.8]), (END, [0] * 3)]  # degrees of pitch, yaw, roll

t = np.linspace(0, END, round(END * FPS) + 1); T = [k[0] for k in HAND]
wrist = smooth(track([(k[0], k[1]) for k in HAND], t), .008); elbow = smooth(track([(k[0], k[4]) for k in HAND], t), .02)
turn = smooth(track(list(zip(T, aligned([matq(frame(k[2], k[3])) for k in HAND]))), t), .010); turn /= np.linalg.norm(turn, axis=1, keepdims=True)
bend = np.array([p for _, p in CURL])
for k in range(15): bend[:, k] = aligned(bend[:, k])
bend = smooth(track([(a, b.reshape(-1)) for (a, _), b in zip(CURL, bend)], t), .008).reshape(len(t), 15, 4); bend /= np.linalg.norm(bend, axis=2, keepdims=True)
gun = smooth(track(GUN, t) * np.array([1, 1, 1, *[math.pi / 180] * 3]), .012); gunq = aligned([matq(ry(y) @ rx(x) @ rz(z)) for x, y, z in gun[:, 3:]]); head = smooth(track(HEAD, t) * math.pi / 180, .012)
PIN = .30
file = dict(hold=HOLD, out=OUT, ready=READY, pin=PIN, seat=[*SEAT.round(4).tolist(), *matq(TURN).round(4).tolist()],
            throw=pack(FPS, 30, END, dict(off=smooth(track(OFF, t), .01), left=np.c_[wrist, turn], elbow=elbow, gun=np.c_[gun[:, :3], gunq], head=head), bend.reshape(len(t), -1)))
dst = REPO / 'assets/models/hands/throw_v343.json'; old = json.loads(dst.read_text()) if dst.exists() else {}
if 'body' in old: file['body'] = old['body']
dst.write_text(json.dumps(file, separators=(',', ':'))); print(dst.name, dst.stat().st_size, file['throw']['tracks'], file['throw']['n'])
