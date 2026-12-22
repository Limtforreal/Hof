"""Death animations of the HOF operator, keyed and baked in Blender, written as one animation-only GLB.

  python tools/operator_v337/death.py <repo> [preview dir] [clip ...]      (bpy 5, numpy; PIL for the preview)

The controls (hips, spine, neck, feet, hands) are bezier f-curves; legs and arms are solved from them, the hands trail
with their own weight, and nothing goes through the floor. Everything is in the game's space: metres, y up, z forward,
x to the operator's left. Root motion: none on the root, the hips carry the fall. 30 fps, body down by about 0.95 s.
"""
import json, math, os, struct, sys
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'operator_v327')); sys.path.insert(0, HERE)
from fit import load
from death_keys import CLIPS, STANCE

FPS = 30
repo = sys.argv[1]; preview = sys.argv[2] if len(sys.argv) > 2 else None; only = sys.argv[3:]
rad = math.radians


# ---------------------------------------------------------------- the game's skeleton and body
j, acc, _ = load(f'{repo}/assets/models/operators/hof_operator_low_v327.glb')
N = j['nodes']; PAR = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; JOINTS = j['skins'][0]['joints']; NAME = {i: N[i]['name'] for i in JOINTS}
ID = {n: i for i, n in NAME.items()}


def local(n):
    x, y, z, w = n.get('rotation', (0, 0, 0, 1)); q = Quaternion((w, x, y, z)); q.normalize(); return Matrix.LocRotScale(Vector(n.get('translation', (0, 0, 0))), q, Vector(n.get('scale', (1, 1, 1))))


def world(i): return world(PAR[i]) @ local(N[i]) if i in PAR else local(N[i])


BASE = world(PAR[ID['mx_Hips']]); REST = {NAME[i]: world(i) for i in JOINTS}; UP = {NAME[i]: NAME.get(PAR[i]) for i in JOINTS}
POS = {k: m.translation.copy() for k, m in REST.items()}; ROT = {k: m.to_quaternion() for k, m in REST.items()}
ORDER = sorted(REST, key=lambda k: (lambda f: f(f, k))(lambda f, k: 0 if UP[k] is None else 1 + f(f, UP[k])))
FINGERS = [k for k in ORDER if 'Hand' in k or k.startswith('Middle1')]


def body():
    P, W, F, at = [], [], [], 0
    for p in j['meshes'][0]['primitives']:
        a = p['attributes']; v = acc(a['POSITION']); w = np.zeros((len(v), len(JOINTS))); np.add.at(w, (np.arange(len(v))[:, None], acc(a['JOINTS_0']).astype(int)), acc(a['WEIGHTS_0']))
        P.append(v); W.append(w); F.append(acc(p['indices']).astype(int).reshape(-1, 3) + at); at += len(v)
    return np.concatenate(P), np.concatenate(W), np.concatenate(F)


ib = acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); V0, W0, F0 = body(); V1 = np.c_[V0, np.ones(len(V0))]
PART = {}
for i, n in enumerate(JOINTS):
    k = NAME[n]; PART[i] = 'leg' + ('L' if 'Left' in k else 'R') if any(s in k for s in ('Leg', 'Foot', 'Toe')) else 'arm' + ('L' if 'Left' in k or k.endswith('L') else 'R') if any(s in k for s in ('Hand', 'Arm', 'Wrist', 'Middle')) else 'head' if k in ('mx_Head', 'mx_Neck') else 'trunk'
PV = np.array([PART[i] for i in W0.argmax(1)])


def skin(M):
    """Vertices of a pose, in metres."""
    S = np.array([np.array(M[NAME[n]]) for n in JOINTS]) @ ib; return np.einsum('vj,jab,vb->va', W0, S, V1)[:, :3]


# ---------------------------------------------------------------- controls
def curves(name, keys):
    """One Blender object per clip: every control is a custom property with a bezier f-curve."""
    ob = bpy.data.objects.new('CTRL_' + name, None); bpy.context.collection.objects.link(ob); data = {}
    for t, k in [(0, STANCE)] + keys:
        for c, v in k.items():
            if c == 'hit': continue
            for i, x in enumerate(v): data.setdefault(f'{c}{i}', []).append((t, float(x), c in k.get('hit', ())))
    for c, ks in data.items():
        for t, x, hit in ks: ob[c] = x; ob.keyframe_insert(f'["{c}"]', frame=t * FPS)
    act = ob.animation_data.action; act.name = 'CTRL_' + name; fc = {}
    for f in act.layers[0].strips[0].channelbag(ob.animation_data.action_slot).fcurves:
        c = f.data_path[2:-2]; fc[c] = f
        for kp, (t, x, hit) in zip(f.keyframe_points, sorted(data[c])):
            kp.interpolation = 'BEZIER'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
            if hit: kp.handle_left_type = kp.handle_right_type = 'VECTOR'  # ground contact: no easing into the floor
        f.update()
    return lambda c, t, n: [fc[f'{c}{i}'].evaluate(t * FPS) for i in range(n)]


def euler(p, h, r=0, tw=0): return Quaternion((0, 1, 0), rad(h)) @ Quaternion((1, 0, 0), rad(p)) @ Quaternion((0, 0, 1), rad(r)) @ Quaternion((0, 1, 0), rad(tw))


def frame(a, b):
    a = a.normalized(); b = (b - a * a.dot(b)).normalized(); return Matrix((a, b, a.cross(b))).transposed().to_quaternion()


def limb(Q, M, names, hinge, target, pole):
    """Two bones reaching `target`, the middle joint towards `pole`; `hinge` is the bending axis in the rest pose."""
    a, b, c = names; u0, v0 = POS[b] - POS[a], POS[c] - POS[b]; A = M[a]; la, lb = u0.length, v0.length; d = target - A; L = min(max(d.length, abs(la - lb) + .02), (la + lb) * .996); d.normalize()
    p = pole - d * d.dot(pole); p.normalize(); ca = (la * la + L * L - lb * lb) / (2 * la * L); mid = A + (d * ca + p * math.sqrt(max(0, 1 - ca * ca))) * la; end = A + d * L
    u, v = mid - A, end - mid; h = u.cross(v)
    if h.length < 1e-6: h = p.cross(d)
    q = frame(u, h) @ frame(u0, hinge).conjugated(); Q[a] = q @ ROT[a]; M[b] = mid; q2 = frame(v, h) @ frame(v0, hinge).conjugated(); Q[b] = q2 @ ROT[b]; M[c] = end; return q2


CURL = {'Thumb': 14, 'Index': 26, 'Middle': 34, 'Ring': 40, 'Pinky': 42}


def pose(get, t, hands=None, lift=0, feet=(0, 0)):
    """World rotation and position of every joint at time t."""
    Q, M = {}, {}; M['mx_Hips'] = Vector(get('h', t, 3)) + Vector((0, lift, 0)); Q['mx_Hips'] = euler(*get('r', t, 4)) @ ROT['mx_Hips']; s = get('s', t, 3); n = get('n', t, 3)
    turn = {**{k: euler(s[0] / 3, s[1] / 3, s[2] / 3) for k in ('mx_Spine', 'mx_Spine1', 'mx_Spine2')}, 'mx_Neck': euler(*[x * .45 for x in n]), 'mx_Head': euler(*[x * .55 for x in n])}

    def fk(k, extra=None):
        p = UP[k]; rel = ROT[p].conjugated() @ ROT[k]; Q[k] = Q[p] @ rel @ extra if extra else Q[p] @ rel; M[k] = M[p] + Q[p] @ ROT[p].conjugated() @ (POS[k] - POS[p])
    for k in ('mx_Spine', 'mx_Spine1', 'mx_Spine2', 'mx_Neck', 'mx_Head'): fk(k, turn[k])
    chest = Q['mx_Spine2'] @ ROT['mx_Spine2'].conjugated(); want = []
    for i, (side, l, c, e, x) in enumerate((('Left', 'L', 'A', 'EA', -1), ('Right', 'R', 'B', 'EB', 1))):
        fk(f'mx_{side}Shoulder'); fk('UpperArm' + l); goal = M['UpperArm' + l] + chest @ Vector(get(c, t, 3)); want.append(goal)
        q = limb(Q, M, ('UpperArm' + l, 'LowerArm' + l, 'Wrist' + l), Vector((0, x, 0)), hands[i] if hands else goal, chest @ Vector(get(e, t, 3))); Q['Wrist' + l] = q @ ROT['Wrist' + l]
    for i, (side, c, kn) in enumerate((('Left', 'L', 'KL'), ('Right', 'R', 'KR'))):
        m = 'mx_' + side; fk(m + 'UpLeg'); x, y, z, h, p, r = get(c, t, 6); limb(Q, M, (m + 'UpLeg', m + 'Leg', m + 'Foot'), Vector((1, 0, 0)), Vector((x, y + feet[i], z)), Vector(get(kn, t, 3))); Q[m + 'Foot'] = euler(p, h, r) @ ROT[m + 'Foot']; fk(m + 'ToeBase')
    for k in FINGERS:  # hands go loose: a soft curl towards the palm (down in the rest pose)
        f = next(f for f in CURL if f in k); s = 1 if 'Left' in k or k.endswith('L') else -1; root = UP[k].startswith('Wrist'); axis = ROT[k].conjugated() @ (Vector((0, 0, -s)) if f != 'Thumb' else Vector((0, s, 0)))
        fk(k, Quaternion(axis, rad(CURL[f] * (.7 if root else 1))))
    return {k: Matrix.LocRotScale(M[k], Q[k], Vector((.01, .01, .01))) for k in ORDER}, want


def low(V, part): m = PV == part; return V[m, 1].min()


def solve(name, keys, length):
    get = curves(name, keys); out = []; hands = None; vel = [Vector((0, 0, 0))] * 2; sub = 4
    for f in range(round(length * FPS) + 1):
        t = f / FPS
        for s in range(sub if f else 1):  # the hands trail behind the body on a soft spring, with their weight
            ts = t - (sub - 1 - s) / sub / FPS if f else 0; _, want = pose(get, ts, hands)
            if hands is None: hands = [w.copy() for w in want]; continue
            dt = 1 / FPS / sub; limp = min(1, ts / .25)
            for i in (0, 1): k = 420 - 240 * limp; a = (want[i] - hands[i]) * k - vel[i] * 2 * .62 * math.sqrt(k); vel[i] = vel[i] + a * dt; hands[i] = hands[i] + vel[i] * dt
        lift = 0; feet = [0, 0]; push = [Vector((0, 0, 0)) for _ in hands]
        for _ in range(5):  # nothing under the floor: trunk first, then every limb on its own
            M, _w = pose(get, t, [h + p for h, p in zip(hands, push)], lift, feet); V = skin(M); lift += max(0, -min(low(V, 'trunk'), low(V, 'head')))
            for i, l in enumerate('LR'): push[i].y += max(0, .004 - low(V, 'arm' + l)); feet[i] += max(0, -low(V, 'leg' + l))
        out.append((M, {p: round(float(low(V, p)), 3) for p in ('trunk', 'head', 'armL', 'armR', 'legL', 'legR')}, lift))
    return out


def mirror(frames):
    """The same fall to the other side."""
    S = Matrix.Diagonal((-1, 1, 1)); swap = lambda k: k.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right') if 'Left' in k or 'Right' in k else k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]] if k[-1] in 'LR' else k
    out = []
    for M, *_ in frames:
        R = {}
        for k in ORDER:
            if swap(k) not in M: R[k] = R[UP[k]] @ REST[UP[k]].inverted() @ REST[k]; continue  # finger tips only one hand has
            o = M[swap(k)]; d = S @ (o.to_quaternion() @ ROT[swap(k)].conjugated()).to_matrix() @ S; R[k] = Matrix.LocRotScale(S @ o.translation, d.to_quaternion() @ ROT[k], Vector((.01, .01, .01)))
        out.append((R, {}, 0))
    return out


# ---------------------------------------------------------------- Blender armature, baked actions and preview
def armature():
    a = bpy.data.armatures.new('ARM_HOF_Operator'); ob = bpy.data.objects.new('ARM_HOF_Operator', a); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for k in ORDER:
        b = a.edit_bones.new(k); b.head = POS[k]; b.tail = POS[k] + ROT[k] @ Vector((0, .05, 0)); b.matrix = Matrix.LocRotScale(POS[k], ROT[k], None)
        if UP[k]: b.parent = a.edit_bones[UP[k]]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob


def bake(ob, name, frames):
    act = bpy.data.actions.new('AN_HOF_' + name); act.use_fake_user = True; ob.animation_data_create(); ob.animation_data.action = act; loc = []
    for f, (M, *_) in enumerate(frames):
        row = {}
        for k in ORDER:
            m = M[k].to_quaternion(); u = UP[k]; b = ob.pose.bones[k]; b.rotation_mode = 'QUATERNION'
            q = (M[u].to_quaternion().conjugated() if u else BASE.to_quaternion().conjugated()) @ m; q.normalize(); prev = loc[-1][k][0] if loc else None
            if prev and prev.dot(q) < 0: q.negate()
            row[k] = (q, BASE.inverted() @ M[k].translation if not u else None); r = (ROT[u].conjugated() if u else BASE.to_quaternion().conjugated()) @ ROT[k]; b.rotation_quaternion = r.conjugated() @ q; b.keyframe_insert('rotation_quaternion', frame=f)
            if not u: b.location = ROT[k].conjugated() @ (M[k].translation - POS[k]); b.keyframe_insert('location', frame=f)
        loc.append(row)
    return loc


def write(path, clips, joints=ORDER, by='tools/operator_v337/death.py', **more):
    """Animation-only GLB: quaternions as normalised shorts, the hips path as floats, the loose fingers once."""
    data, views, accs, anims = bytearray(), [], [], []

    def put(a, kind, ct, norm=False, bounds=False):
        while len(data) % 4: data.append(0)
        views.append({'buffer': 0, 'byteOffset': len(data), 'byteLength': a.nbytes}); data.extend(a.tobytes()); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': kind}
        if norm: d['normalized'] = True
        if bounds: d |= {'min': [float(a.min())], 'max': [float(a.max())]}
        accs.append(d); return len(accs) - 1
    nodes = [{'name': 'mx_deaths', 'children': []}]; at = {}
    for k in ORDER:
        n = N[ID[k]]; at[k] = len(nodes); nodes.append({'name': k, **{p: n[p] for p in ('translation', 'rotation', 'scale') if p in n}}); nodes[at[UP[k]] if UP[k] else 0].setdefault('children', []).append(at[k])
    for name, loc in clips.items():
        T = put(np.arange(len(loc), dtype='<f4') / FPS, 'SCALAR', 5126, bounds=True); E = put(np.array([0, (len(loc) - 1) / FPS], '<f4'), 'SCALAR', 5126, bounds=True); ch, sm = [], []
        for k in joints:
            rows = loc if k not in FINGERS else [loc[-1]] * 2; q = np.array([(r[k][0].x, r[k][0].y, r[k][0].z, r[k][0].w) for r in rows]); sm.append({'input': T if k not in FINGERS else E, 'output': put((q * 32767).round().astype('<i2'), 'VEC4', 5122, True), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': at[k], 'path': 'rotation'}})
        sm.append({'input': T, 'output': put(np.array([tuple(r['mx_Hips'][1]) for r in loc], '<f4'), 'VEC3', 5126), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': at['mx_Hips'], 'path': 'translation'}}); anims.append({'name': name, 'channels': ch, 'samplers': sm})
    while len(data) % 4: data.append(0)
    g = {'asset': {'version': '2.0', 'generator': by}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}], **more}
    t = json.dumps(g, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(t) + len(data), len(t), 0x4E4F534A) + t + struct.pack('<II', len(data), 0x004E4942) + data)
    print(path, os.path.getsize(path) // 1024, 'KB', {k: round((len(v) - 1) / FPS, 2) for k, v in clips.items()})


def render(ob, name, frames, times, views=((2.6, 1.0, 1.9), (-3.2, 1.3, .2)), aim=.55):
    from PIL import Image, ImageDraw
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 300, 240; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'
    if 'BODY' not in bpy.data.objects:
        me = bpy.data.meshes.new('BODY'); me.from_pydata(V0.tolist(), [], F0.tolist()); b = bpy.data.objects.new('BODY', me); sc.collection.objects.link(b); sc.frame_set(0)
        g = bpy.data.meshes.new('FLOOR'); g.from_pydata([(-6, 0, -6), (-6, 0, 6), (6, 0, 6), (6, 0, -6)], [], [(0, 1, 2, 3)]); sc.collection.objects.link(bpy.data.objects.new('FLOOR', g))
        s = bpy.data.lights.new('SUN', 'SUN'); s.energy = 3.4; s.angle = .1; so = bpy.data.objects.new('SUN', s); so.rotation_euler = (rad(-125), rad(25), 0); sc.collection.objects.link(so); w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .62, 1)
        sc.camera = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.camera.data.lens = 40; sc.collection.objects.link(sc.camera)
        for o, c in (('BODY', (.16, .17, .2, 1)), ('FLOOR', (.42, .4, .37, 1))): m = bpy.data.materials.new(o); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = c; bpy.data.objects[o].data.materials.append(m)
    sheet = Image.new('RGB', (300 * len(times), 240 * len(views)))
    for c, t in enumerate(times):
        M = frames[min(round(t * FPS), len(frames) - 1)][0]; bpy.data.meshes['BODY'].vertices.foreach_set('co', skin(M).astype('f4').ravel()); bpy.data.meshes['BODY'].update(); h = M['mx_Hips'].translation; look = Vector((h.x * .7, aim, h.z * .7))
        for r, v in enumerate(views):
            e = look + Vector(v) - Vector((0, .0, 0)); z = (e - look).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); sc.camera.matrix_world = Matrix.LocRotScale(e, Matrix((x, y, z)).transposed().to_quaternion(), None); f = f'{preview}/_{name}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); im = Image.open(f).convert('RGB'); ImageDraw.Draw(im).text((6, 4), f'{name} {t:.2f}s', fill=(255, 255, 255)); sheet.paste(im, (300 * c, 240 * r))
    sheet.save(f'{preview}/{name}.png')


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; clips = {}; ob = armature()
    for name, (length, keys) in CLIPS.items():
        if only and name not in only: continue
        fr = solve(name, keys, length); clips[name] = bake(ob, name, fr)
        if preview:
            for f in range(0, len(fr), 3): print(name, f'{f / FPS:.2f}', fr[f][1], 'lift', round(fr[f][2], 3))
            render(ob, name, fr, [0, .1, .2, .33, .46, .6, .75, .9, 1.03, length])
        if name == 'Death_Left': clips['Death_Right'] = bake(ob, 'Death_Right', mirror(fr))
    if not only: write(f'{repo}/assets/models/operators/hof_deaths_v337.glb', clips)
    if preview: bpy.ops.wm.save_as_mainfile(filepath=f'{preview}/hof_deaths.blend')
