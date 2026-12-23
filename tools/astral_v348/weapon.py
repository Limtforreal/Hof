"""A5 ASTRAL (v348): the rifle of the owner's reference picture (gun.jpg), built on "AR-15 Plain" by Rendy K (CC BY 4.0,
https://sketchfab.com/3d-models/ar-15-plain-938b11c34cfc438692779f4107e2f586), fitted to the A5 Carbine so that grips,
reloads and sockets carry over. Colours come from the picture, detail from the camo sheet, line work is drawn here.
Run: <python with bpy, scipy, pillow> tools/astral_v348/weapon.py <folder of the downloaded scene.gltf>"""
import math
import os
import sys
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import camo
SRC = sys.argv[1]; ROOT = camo.ROOT; TMP = sys.argv[2] if len(sys.argv) > 2 else '/tmp/astral348'; os.makedirs(TMP, exist_ok=True)
SCALE, DY, DZ = .164, .144, -.003             # source units to metres, muzzle toward +y (glTF -z)
D, TOP, FRONT, CUT, W = 4100, .085, .600, .2005, 2048   # px per metre; canvas origin; where the painted side splits in two rows
ROW0, ROW1 = 595, 1190                        # px: handguard row, receiver and stock row
DARK = {10: 'steel', 12: 'steel', 14: 'steel', 8: 'steel', 20: 'steel', 24: 'black', 22: 'black', 32: 'black', 47: 'black', 49: 'black', 36: 'black'}
KEEP = {6: .42, 12: .5, 18: .16, 26: .62, 28: .3, 34: .7, 42: .5, 4: .42, 44: .6, 22: .6, 32: .7, 24: .5, 14: 1, 10: .7}
IRONS = {22, 32}
STRIP = {'steel': 0, 'black': 1, 'rubber': 2}


# ------------------------------------------------------------------ paint
def ref(y, z):  # metres on the gun -> pixels of the reference picture
    return (.595 - y) * 1405 + 52, 298 - (z - .010) * 1405


def spot(px, py):  # pixels of the picture -> canvas pixels
    return (FRONT - (.595 - (px - 52) / 1405)) * D, (TOP - (.010 - (py - 298) / 1405)) * D


def low_colour(shape):
    a = np.asarray(Image.open(os.path.join(camo.HERE, 'gun.jpg')).convert('RGB')).astype(float) / 255
    l = a @ [.3, .59, .11]; sat = a.max(-1) - a.min(-1)
    ok = ((l > .085) & (l < .74) & (sat > .10)).astype(float)
    ok[:, :215] = 0; ok[:230] = 0; ok[:, 1262:] = 0
    ok[330:, :555] = 0; ok[440:, :600] = 0; ok[:, 940:1020] = 0  # rings and sparks over the empty background
    ok = nd.binary_erosion(ok > 0, iterations=2).astype(float)
    out, have = np.zeros_like(a), np.zeros(l.shape)
    for s in (2.2, 5, 12, 30, 90, 300):
        w = nd.gaussian_filter(ok, s); c = np.stack([nd.gaussian_filter(a[..., i] * ok, s) for i in range(3)], -1) / np.maximum(w, 1e-6)[..., None]
        k = np.clip(w * 3, 0, 1) * (1 - have); out += c * k[..., None]; have += k
    out /= np.maximum(have, 1e-6)[..., None]
    H, Wc = shape; x, y = np.meshgrid(np.arange(Wc), np.arange(H)); px, py = ref(FRONT - x / D, TOP - y / D)
    return np.stack([nd.map_coordinates(out[..., i], [py, px], order=1, mode='nearest') for i in range(3)], -1)


def tiled(t, shape, metres, ox=0., oy=0.):
    n = t.shape[0]; k = n / (metres * D); y = (np.arange(shape[0]) * k + oy * n) % n; x = (np.arange(shape[1]) * k + ox * n) % n
    g = np.meshgrid(y, x, indexing='ij')
    return np.stack([nd.map_coordinates(t[..., i], g, order=1, mode='wrap') for i in range(t.shape[-1])], -1) if t.ndim == 3 else nd.map_coordinates(t, g, order=1, mode='wrap')


def lines(shape):
    S = 2; im = Image.new('L', (shape[1] * S, shape[0] * S)); d = ImageDraw.Draw(im); u = D / 1405 * S
    P = lambda x, y: tuple(v * S for v in spot(x, y))
    def ring(x, y, r, w=1., v=255, a=(0, 360)):
        cx, cy = P(x, y); r *= u; d.arc([cx - r, cy - r, cx + r, cy + r], *a, fill=v, width=max(1, round(w * u)))
    def dot(x, y, r, v=255):
        cx, cy = P(x, y); r *= u; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=v)
    def line(pts, w=.8, v=230): d.line([P(*p) for p in pts], fill=v, width=max(1, round(w * u)), joint='curve')
    # astrolabe on the magazine well
    x, y = 672, 368
    for r, w, v in ((10.5, 2.2, 255), (15, .8, 220), (20.5, .7, 200), (25, .7, 210), (37, .7, 190)): ring(x, y, r, w, v)
    for k in range(8):
        a = k * math.pi / 4 + .02; c, s = math.cos(a), math.sin(a); e = 43 if k % 2 == 0 else 34
        line([(x + c * 17, y + s * 17), (x + c * e, y + s * e)], .7, 210); dot(x + c * 25, y + s * 25, 1.5); dot(x + c * e, y + s * e, 1.7)
    for s in (-1, 1): ring(x, y + s * 35, 3.2, .9)
    # the net of an astrolabe behind the bolt catch, on the receiver
    for k in range(4): line([(784 + k * 4 + t * (92 - k * 3), 292 + k * 17 - t * (30 - k) - 7 * math.sin(t * math.pi)) for t in np.linspace(0, 1, 14)], .7, 190)
    for k in range(4): line([(800 + k * 25 + t * 26 + 5 * math.sin(t * math.pi), 272 - k * 2 + t * 80) for t in np.linspace(0, 1, 14)], .7, 180)
    ring(838, 318, 54, .7, 170, (150, 300))
    # pendulum and constellation on the magazine
    ring(683, 460, 6.2, 1.2); ring(683, 460, 3.6, .7, 200); line([(685, 432), (683.5, 453)], .7); dot(685, 435, 2); dot(684, 446, 1.4); line([(682.5, 468), (681, 480)], .6, 180); dot(681, 482, 1)
    C = [(661, 546), (670, 562), (692, 555), (696, 568), (688, 575)]; line(C, .8)
    for p in C: dot(*p, 1.7)
    for p in ((659, 572), (699, 537)): dot(*p, 1.5); ring(*p, 3.2, .7)
    line([(647, 446), (651, 442), (650, 450)], .8); ring(658, 520, 9, .6, 130, (200, 330))
    # small marks: handguard, receiver, stock
    ring(595, 297, 7, .9); line([(645, 299), (662, 309), (668, 304)], .7); dot(645, 299, 1.8); dot(662, 309, 1.8); dot(668, 304, 1.6)
    ring(1212, 345, 62, .8, 210, (208, 318)); ring(1226, 340, 46, .6, 150, (215, 300))
    C = [(1108, 294), (1130, 293), (1150, 300), (1172, 290)]; line(C, .5, 130)
    for p in C: dot(*p, 1.5)
    C = [(300, 322), (318, 331), (341, 322)]; line(C, .6, 160)
    for p in C: dot(*p, 1.7)
    line([(902, 440), (898, 455)], 1.6, 235); dot(902, 439, 2.6)  # shooting star on the grip
    return np.asarray(im.resize((shape[1], shape[0]), Image.LANCZOS)).astype(float) / 255


def glints(shape, rng):
    s = np.zeros(shape); tint = np.zeros(shape)
    for n, lo, hi in ((5200, .5, 1.), (900, 1., 1.8), (170, 2., 3.6)):
        for x, y, r, w in zip(rng.uniform(0, shape[1], n), rng.uniform(0, shape[0], n), rng.uniform(lo, hi, n), rng.random(n)):
            R = int(r * 6 + 3); x0, y0 = int(x), int(y); Y, X = np.mgrid[max(0, y0 - R):min(shape[0], y0 + R + 1), max(0, x0 - R):min(shape[1], x0 + R + 1)]
            if not X.size: continue
            dx, dy = abs(X - x), abs(Y - y); g = np.exp(-(dx * dx + dy * dy) / (r * r))
            if lo > 1.9: g += .75 * np.exp(-dx * 1.6 / r * .5 - (dy / .8) ** 2) + .75 * np.exp(-dy * 1.6 / r * .5 - (dx / .8) ** 2)
            v = s[Y[0, 0]:Y[-1, 0] + 1, X[0, 0]:X[0, -1] + 1]; np.maximum(v, g.clip(0, 1), out=v); t = tint[Y[0, 0]:Y[-1, 0] + 1, X[0, 0]:X[0, -1] + 1]; t[g > .05] = w
    return s.clip(0, 1), tint


def paint():
    shape = (ROW1, round((FRONT + .295) * D)); rng = np.random.default_rng(348)
    sky, _, _ = camo.layers(); sky = np.stack([nd.gaussian_filter(nd.grey_opening(sky[..., i], 17, mode='wrap'), 1.5, mode='wrap') for i in range(3)], -1); l = sky @ [.3, .59, .11]
    det = np.clip(l / nd.gaussian_filter(l, 90, mode='wrap'), .45, 1.7)
    low = low_colour(shape); k = .6 * tiled(det, shape, .15) + .4 * tiled(det, shape, .27, .37, .21)
    c = low * (.52 + .5 * k)[..., None]
    c = c * .88 + .12 * np.clip(tiled(sky, shape, .15), 0, 1)
    g = c @ [.3, .59, .11]; c = np.clip(g[..., None] + (c - g[..., None]) * 1.12, 0, 1) ** 1.06 * .9
    st, warm = glints(shape, rng); ln = lines(shape)
    screen = lambda a, b: 1 - (1 - a) * (1 - np.clip(b, 0, 1))
    star = st[..., None] * np.where((warm > .8)[..., None], [1., .86, .66], [.86, .92, 1.])
    gold = np.clip(ln * .9, 0, 1)[..., None] * [.95, .86, .80]
    c = np.clip(c * 1.12, 0, 1)  # the vertices take it back everywhere but on the edges
    rgb = screen(screen(c, star), gold)
    neb = np.clip((c.max(-1) - .42) / .4, 0, 1)
    glow = np.clip(c * neb[..., None] * .3 + star * .6 + gold * .32, 0, 1)
    return rgb, glow, np.clip(st + ln, 0, 1)


def atlas(rgb, glow, fine):
    A, E, M = np.zeros((W, W, 3)), np.zeros((W, W, 3)), np.zeros((W, W, 3)); M[..., 0] = 1; M[..., 1] = .5
    cut = round((FRONT - CUT) * D) + 24; r = np.random.default_rng(7); n = nd.gaussian_filter(r.random((W, W)), 1.2); n = (n - n.mean()) / n.std()
    def put(dst, src): dst[:ROW0, :cut] = src[:ROW0, :cut]; b = src[:, cut - 48:cut - 48 + 2060]; dst[ROW0:ROW0 + ROW1, :b.shape[1]] = b[:, :W]
    put(A, rgb); put(E, glow); m = np.dstack([np.ones(fine.shape), .33 - .1 * fine, .95 - .5 * fine]); put(M, m)
    # plain parts: three patches under the painting
    y0 = ROW0 + ROW1 + 8; h = W - y0; w = W // 3
    for k, (c, ro, me) in enumerate((((.075, .078, .088), .40, 1.), ((.045, .046, .052), .50, .5), ((.030, .030, .033), .85, 0.))):
        s = np.s_[y0:, k * w:(k + 1) * w]; A[s] = np.array(c) * (1 + .12 * n[s][..., None]); E[s] = 0; M[s] = [1, ro, me]; M[..., 1][s] += .03 * n[s]
    return A, E, M


# ------------------------------------------------------------------ shape
def import_parts():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, 'scene.gltf')); out = {}
    for o in list(bpy.data.objects):
        if o.type != 'MESH': continue
        k = int(o.name.split('_')[1])
        if k in (16, 30, 40): continue  # own magazine below; no rail under the handguard in the picture
        me = o.data; P = np.array([o.matrix_world @ v.co for v in me.vertices]); G = np.stack([-P[:, 0] * SCALE, -P[:, 1] * SCALE + DY, P[:, 2] * SCALE + DZ], 1)
        if k in (6, 26, 36): G[:, 1] = np.where(G[:, 1] > .2, .2 + (G[:, 1] - .2) * .81, G[:, 1])  # the picture shows more of the barrel
        if k == 32: G[:, 1] -= .065
        n = bpy.data.meshes.new(f'p{k}'); n.from_pydata(G.tolist(), [], [tuple(p.vertices) for p in me.polygons]); n.validate()
        q = bpy.data.objects.new(f'p{k}', n); bpy.context.scene.collection.objects.link(q); out[k] = q
    for o in list(bpy.data.objects):
        if o not in out.values(): bpy.data.objects.remove(o)
    return out


def magazine():
    prof = [(0, .0060), (.015, .0092), (.05, .0104), (.225, .0104), (.24, .0084), (.285, .0084), (.30, .0113), (.505, .0113), (.52, .0090), (.565, .0090), (.58, .0113), (.765, .0113), (.78, .0088), (.82, .0088), (.835, .0104), (.95, .0104), (.985, .0092), (1, .0060)]
    loop = [(t, h) for t, h in prof] + [(t, -h) for t, h in reversed(prof)]; V, F = [], []; n = len(loop); rows = 12
    def centre(u): z = -.028 - .181 * u; return .1505 + .0055 * u + .019 * u * u, z, .055 + .20 * u
    for j in range(rows + 1):
        u = j / rows; cy, cz, a = centre(u)
        for t, x in loop: s = (.5 - t) * .0725; V.append((x, cy + s * math.cos(a), cz - s * math.sin(a) * .9))
    for j in range(rows):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F.append((a, b, b + n, a + n))
    cy, cz, a = centre(1.); base = len(V)
    for grow, dz in ((1.05, 0), (1.05, -.0065), (.98, -.0085)):
        for t, x in loop: s = (.5 - t) * .0725 * grow; V.append((math.copysign(.0124 if abs(x) > .007 else .009, x), cy + s * math.cos(a) + dz * -.2, cz - s * math.sin(a) * .9 + dz))
    for j in range(2):
        for i in range(n): p, q = base + j * n + i, base + j * n + (i + 1) % n; F.append((p, q, q + n, p + n))
    F.append(tuple(base + i for i in range(n))); F.append(tuple(base + 2 * n + i for i in reversed(range(n))))
    me = bpy.data.meshes.new('mag'); me.from_pydata(V, [], F); o = bpy.data.objects.new('mag', me); bpy.context.scene.collection.objects.link(o); return o


def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def tidy(o, ratio, cut=False):
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.mesh.normals_make_consistent(inside=False)
    if cut: bpy.ops.mesh.bisect(plane_co=(0, CUT, 0), plane_no=(0, 1, 0)); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    m = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))


def patch(k, y, z): w = W // 3; y0 = ROW0 + ROW1 + 8; h = W - y0; return (k * w + 14 + (.6 - y) / .9 * (w - 28)) / W, 1 - (y0 + 14 + (.1 - z) / .32 * (h - 28)) / W


def dress(o, k):
    me = o.data; uv = me.uv_layers.new(name='UVMap'); cut = round((FRONT - CUT) * D) + 24
    for p in me.polygons:
        c, n = p.center, p.normal; kind = DARK.get(k)
        if k == 34 and c.y < -.2705: kind = 'rubber'
        if k == 4 and .040 < c.y < .101 and -.079 < c.z < -.05 and abs(c.x) < .0045: kind = 'black'  # trigger
        if k == 4 and c.x < -.0147 and .094 < c.y < .112 and -.043 < c.z < -.006: kind = 'black'  # bolt catch
        front = c.y > CUT; ax = max(range(3), key=lambda i: abs(n[i]) * (1.25 if i == 0 else 1))
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; y, z = v.y, v.z
            if kind: uv.data[li].uv = patch(STRIP[kind], y, z); continue
            if ax == 2: z += math.copysign(.6 * (v.x + .0225), n.z)
            if ax == 1: y += v.x * .6
            X = (FRONT - y) * D; Y = (TOP - z) * D
            if front: X, Y = min(X, cut - 2), min(max(Y, 2), ROW0 - 3)
            else: X = min(max(X - (cut - 48), 2), W - 3); Y = ROW0 + min(max(Y, 3), ROW1 - 3)
            uv.data[li].uv = X / W, 1 - Y / W


def shade(objs):  # soft contact shadow and brighter worn edges, kept in the vertices
    dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene; rng = np.random.default_rng(1); dirs = rng.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    for o in objs:
        me = o.data; ao = np.zeros(len(me.vertices)); ed = np.zeros(len(me.vertices)); cnt = np.zeros(len(me.vertices))
        nf = {}
        for p in me.polygons:
            for a, b in p.edge_keys: nf.setdefault((a, b), []).append(p)
        for (a, b), f in nf.items():
            if len(f) == 2:
                p, q = f; s = (q.center - p.center).dot(p.normal); ang = p.normal.angle(q.normal, 0); v = min(1, ang / .9) * (1 if s < 0 else -1)
                for i in (a, b): ed[i] = max(ed[i], v)
        for v in me.vertices:
            n = v.normal; o0 = v.co + n * .0006; hit = tot = 0
            for d in dirs:
                w = float(n.x * d[0] + n.y * d[1] + n.z * d[2])
                if w <= .05: continue
                tot += w; hit += w if sc.ray_cast(dg, o0, Vector(d), distance=.035)[0] else 0
            ao[v.index] = 1 - hit / max(tot, 1e-6)
        col = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        for i in range(len(me.vertices)): g = (.30 + .70 * ao[i] ** .8) * (.66 + .34 * ed[i]); col.data[i].color = (g, g, g, 1)


def material(files):
    m = bpy.data.materials.new('astral'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = lambda f, cs: (lambda n: (setattr(n, 'image', bpy.data.images.load(f)), setattr(n.image.colorspace_settings, 'name', cs), n)[-1])(nt.nodes.new('ShaderNodeTexImage'))
    a = im(files['base'], 'sRGB'); nt.links.new(a.outputs[0], b.inputs['Base Color'])
    if 'orm' in files:
        r = im(files['orm'], 'Non-Color'); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    else: b.inputs['Roughness'].default_value = .4; b.inputs['Metallic'].default_value = .3
    e = im(files['glow'], 'sRGB'); nt.links.new(e.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    return m


def join(objs, name):
    active(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o


def export(objs, path, mat):
    for o in objs: o.data.materials.clear(); o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    sc = bpy.context.scene
    sc['license'] = 'CC-BY-4.0'
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=88, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_yup=True, export_extras=False)
    # the credit travels inside the file, as in the other weapons
    import json, struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    j['asset']['extras'] = {'author': 'Rendy K (https://sketchfab.com/RendyK)', 'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'source': 'https://sketchfab.com/3d-models/ar-15-plain-938b11c34cfc438692779f4107e2f586', 'title': 'AR-15 Plain'}
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); rest = b[20 + n:]
    open(path, 'wb').write(b[:8] + struct.pack('<II', 20 + len(t) + len(rest), len(t)) + b'JSON' + t + rest)
    print(path, os.path.getsize(path), sum(a['count'] // 3 for a in (j['accessors'][p['indices']] for m in j['meshes'] for p in m['primitives'])), 'triangles')


def main():
    A, E, M = atlas(*paint()); f = {}
    for n, a, size in (('base', A, 2048), ('glow', E, 1024), ('orm', M, 512), ('base_lo', A, 512), ('glow_lo', E, 512)):
        q = f[n] = f'{TMP}/{n}.png'; Image.fromarray((a.clip(0, 1) * 255 + .5).astype('uint8')).resize((size, size), Image.LANCZOS).save(q)
    if '--paint' in sys.argv: return
    parts = import_parts()
    for k, o in parts.items(): tidy(o, KEEP.get(k, 1), k in (6, 36)); dress(o, k)
    mag = magazine(); tidy(mag, 1); dress(mag, 16); shade(list(parts.values()) + [mag])
    body = join([o for k, o in parts.items() if k not in IRONS and k != 20], 'a5_astral_body'); irons = join([parts[k] for k in IRONS], 'a5_astral_irons')
    parts[20].name = parts[20].data.name = 'a5_astral_bolt'; mag.name = mag.data.name = 'a5_astral_magazine'; objs = [body, mag, irons, parts[20]]
    bpy.ops.wm.save_as_mainfile(filepath=f'{TMP}/a5_astral.blend')
    out = os.path.join(ROOT, 'assets/models/weapons/'); export(objs, out + 'a5_astral_v430.glb', material(f))
    # far view for bots and other players
    one = join(objs, 'a5_astral_lod'); active(one); d = one.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 3600 / len(one.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    export([one], out + 'a5_astral_lod.glb', material({'base': f['base_lo'], 'glow': f['glow_lo']}))


main()
