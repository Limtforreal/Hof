"""End Game trees from photoscans (v327). Run with Blender's Python (bpy) and Cycles:
  python bake_cards.py fir|tree|grass <models dir> <textures dir> <out dir>

The scans are real trees with 0.4 to 2 million triangles (Poly Haven, CC0: fir_sapling_medium, tree_small_02).
Every tree is cut into natural sprays. A few sprays are photographed straight on into an atlas (colour, alpha,
normal, occlusion) and each spray of the tree becomes two bent cards at its true place, so the game tree keeps the
real silhouette and gaps at a few hundred triangles. compose.py packs the passes and writes the GLBs.
"""
import sys, json
import numpy as np, bpy

kind, models, texdir, out = sys.argv[-4:]
rng = np.random.default_rng(327)
TEX = {
    'fir': {'fir_sapling_medium_branches': ('branches_diff.jpg', None), 'fir_sapling_medium_twigs': ('twigs_diff.jpg', 'twigs_alpha.png'),
            'fir_sapling_medium_branches_dead': ('branches_diff.jpg', None)},
    'tree': {'tree_small_02_branches': ('branch_diff.jpg', None), 'tree_small_02_leaves': ('leaves_diff.jpg', 'leaves_alpha.png'),
             'tree_small_02_trunk': ('Diffuse.jpg', None)},
    'grass': {'grass': ('grass_atlas.png', 'grass_atlas.png')},
}[kind]


def scan(name):
    """World-space triangles of every object in a scan: positions, corner normals, corner uvs, material names."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{models}/{name}/{name}_1k.gltf')
    res = {}
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        m = o.data; W = np.array(o.matrix_world)[:3, :3]; nl, np_ = len(m.loops), len(m.polygons)
        def get(col, attr, n, k, t=np.float32):
            a = np.empty(n * k, t); col.foreach_get(attr, a); return a.reshape(n, k)
        V = get(m.vertices, 'co', len(m.vertices), 3) @ W.T
        T = get(m.polygons, 'vertices', np_, 3, np.int32); M = get(m.polygons, 'material_index', np_, 1, np.int32)[:, 0]
        N = (get(m.corner_normals, 'vector', nl, 3) @ W.T).reshape(-1, 3, 3); U = get(m.uv_layers[0].data, 'uv', nl, 2).reshape(-1, 3, 2)
        res[o.name] = dict(P=V[T], N=N, U=U, M=M, mats=[x.name for x in m.materials])
    return res


def kmeans(F, k, it=12, sub=60000):
    S = F[rng.choice(len(F), min(sub, len(F)), False)]; C = S[rng.choice(len(S), k, False)].copy()
    near = lambda X: np.concatenate([np.argmin(((x[:, None] - C[None]) ** 2).sum(-1), 1) for x in np.array_split(X, max(1, len(X) // 4000))])
    for _ in range(it):
        a = near(S)
        for j in range(k):
            q = S[a == j]
            if len(q): C[j] = q.mean(0)
    return near(F)


class Atlas:
    """All cells sit side by side on the z=0 plane of one scene, one unit per cell pixel row, and render in one shot."""
    def __init__(self, w, h):
        self.w, self.h, self.parts = w, h, []

    def add(self, t, sel, origin, right, up, size, cell, bend=None):
        """Photograph triangles `sel` looking down -z of the frame (right, up, right x up); size is (width, height) in metres."""
        toward = np.cross(right, up); R = np.stack([right, up, toward])          # rows map world to card space
        P = (t['P'][sel] - origin) @ R.T; N = t['N'][sel] @ R.T
        if bend is not None: P[..., 2] -= bend(P[..., 0])          # a drooping spray is photographed straight
        x, y, w, h = cell; s = np.array([w / size[0], h / size[1]]); P = np.concatenate([P[..., :2] * s, P[..., 2:] * s.min()], -1)
        P[..., 0] += x + w / 2; P[..., 1] += y; ok = ((P[..., 0] > x) & (P[..., 0] < x + w) & (P[..., 1] > y) & (P[..., 1] < y + h)).all(1); P, N, sel = P[ok], N[ok], sel[ok]
        # Leaves are seen from either side: keep the normal that faces the camera.
        N = np.where(N[..., 2:] < 0, -N, N); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
        self.parts.append((P, N, t['U'][sel], np.array([t['mats'][i] for i in t['M'][sel]])))

    def render(self, prefix):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
        P = np.concatenate([p[0] for p in self.parts]); N = np.concatenate([p[1] for p in self.parts]); U = np.concatenate([p[2] for p in self.parts]); M = np.concatenate([p[3] for p in self.parts])
        for name in np.unique(M):
            s = M == name; n = int(s.sum()); me = bpy.data.meshes.new(name)
            me.vertices.add(n * 3); me.vertices.foreach_set('co', P[s].astype(np.float32).ravel())
            me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype=np.int32))
            me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
            me.uv_layers.new(name='uv').data.foreach_set('uv', U[s].astype(np.float32).ravel())
            a = me.attributes.new('nrm', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', N[s].astype(np.float32).ravel()); me.update()
            o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); m = bpy.data.materials.new(name); m.use_nodes = True; me.materials.append(m)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
        cam.data.ortho_scale = max(self.w, self.h); cam.data.clip_end = 1e5; cam.location = (self.w / 2, self.h / 2, 5000)
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
        sc.render.engine = 'CYCLES'; c = sc.cycles; c.use_denoising = False; c.max_bounces = 0; c.transparent_max_bounces = 64; c.pixel_filter_type = 'BOX'
        sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = self.w, self.h; sc.render.image_settings.color_mode = 'RGBA'
        for mode in ('albedo', 'normal', 'ao'):
            c.samples = 24 if mode == 'ao' else 12
            sc.view_settings.view_transform = 'Standard' if mode == 'albedo' else 'Raw'
            for m in bpy.data.materials:
                nt = m.node_tree; nt.nodes.clear(); L = nt.links.new; nd = lambda k: nt.nodes.new('ShaderNode' + k)
                diff, alpha = TEX[m.name]; o = nd('OutputMaterial')
                def img(f, data):
                    n = nd('TexImage'); n.image = bpy.data.images.load(f'{texdir}/{f}', check_existing=True); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n.outputs[0]
                if mode == 'ao': sh = nd('BsdfDiffuse'); sh.inputs[0].default_value = (1, 1, 1, 1)
                else:
                    sh = nd('Emission')
                    if mode == 'albedo': L(img(diff, False), sh.inputs[0])
                    else:
                        a = nd('Attribute'); a.attribute_name = 'nrm'; v = nd('VectorMath'); v.operation = 'MULTIPLY_ADD'; L(a.outputs['Vector'], v.inputs[0])
                        v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); L(v.outputs[0], sh.inputs[0])
                src = sh.outputs[0]
                if alpha:
                    mix = nd('MixShader'); i = nd('TexImage'); i.image = bpy.data.images.load(f'{texdir}/{alpha}'); i.image.colorspace_settings.name = 'Non-Color'; L(i.outputs[1 if kind == 'grass' else 0], mix.inputs[0]); L(nd('BsdfTransparent').outputs[0], mix.inputs[1]); L(src, mix.inputs[2]); src = mix.outputs[0]
                L(src, o.inputs['Surface'])
            sc.render.filepath = f'{out}/{prefix}_{mode}.png'; bpy.ops.render.render(write_still=True)


unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
UP = np.array([0., 0., 1.])

if kind == 'grass':
    # Side views of the three blade-by-blade tufts grass.py built, for the tiers that draw cards.
    d = np.load(f'{out}/grass_tufts.npz'); atlas = Atlas(1024, 1024)
    for i, (k, yaw) in enumerate([('green', 0), ('green', 1.05), ('green', 2.1), ('mixed', 0), ('mixed', 1.57), ('dry', 0), ('dry', 1.05), ('dry', 2.1)]):
        I = d[f'{k}_I'].reshape(-1, 3); t = dict(P=d[f'{k}_P'][I].astype(float), N=d[f'{k}_N'][I], U=d[f'{k}_U'][I], M=np.zeros(len(I), int), mats=['grass'])
        atlas.add(t, np.arange(len(I)), np.array([0, -.02, 0]), np.array([np.cos(yaw), 0, np.sin(yaw)]), np.array([0., 1, 0]), (1.28, .64), (i % 2 * 512 + 3, i // 2 * 256, 506, 252))
    atlas.render('grass')
elif kind == 'fir':
    trees = scan('fir_sapling_medium'); atlas = Atlas(1024, 1024); cards = {}
    for ti, (name, t) in enumerate(sorted(trees.items())):
        C = t['P'].mean(1); base = C[C[:, 2] < 1.0]; axis = np.median(base[np.hypot(base[:, 0], base[:, 1]) < .25][:, :2], 0) if len(base) else np.zeros(2)
        t['P'][..., :2] -= axis; C[:, :2] -= axis; r = np.hypot(C[:, 0], C[:, 1]); H = C[:, 2].max()
        twig = np.array([('twig' in t['mats'][i]) for i in range(len(t['mats']))])[t['M']]; idx = np.flatnonzero(twig)
        A = np.arctan2(C[idx, 1], C[idx, 0]); rm = np.maximum(.25, .3 * (H - C[idx, 2]) * .8)
        F = np.stack([C[idx, 2] * 2.1, np.cos(A) * rm, np.sin(A) * rm, r[idx] * .3], 1)
        for lod, k in (('hi', (78, 66, 56)[ti]), ('lo', (34, 30, 26)[ti])):
            lab = kmeans(F, k); rows = []
            for j in range(k):
                s = idx[lab == j]
                if len(s) < 150: continue
                q = C[s]; er = unit(np.append(q[:, :2].mean(0), 0)); et = np.cross(UP, er); a = q @ er; tt = q @ et
                r0, r1 = max(.02, np.quantile(a, .01) - .12), np.quantile(a, .992)
                if r1 - r0 < .18: continue
                co = np.polyfit(a, q[:, 2], 2 if len(s) > 800 and r1 - r0 > .8 else 1); z = np.polyval(co, a)
                rows.append(dict(co=co, s=s, er=er, et=et, r=(r0, r1), z=[float(np.polyval(co, r0 + (r1 - r0) * f)) for f in (0, .5, 1)], c=float(np.median(tt)), w=float(np.quantile(abs(tt - np.median(tt)), .985)), h=float(np.quantile(abs(q[:, 2] - z), .985)), n=len(s)))
            cards[f'{name}|{lod}'] = [{k2: (v.tolist() if hasattr(v, 'tolist') else v) for k2, v in c.items() if k2 not in ('s', 'co')} for c in rows]
            if ti == 0 and lod == 'hi':
                # Eight full sprays from the bottom to the top of the largest tree fill the atlas, photographed from above.
                big = sorted([c for c in rows if c['r'][1] - c['r'][0] > .75], key=lambda c: -c['n'] / (c['w'] * (c['r'][1] - c['r'][0])))[:8]; big = sorted(big, key=lambda c: c['z'][1])
                for i, c in enumerate(big):
                    (r0, r1), ln = c['r'], c['r'][1] - c['r'][0]; along = unit(c['er'] * ln + UP * (c['z'][2] - c['z'][0])); L = ln / (along @ c['er'])
                    near = np.flatnonzero((abs(C @ c['et'] - c['c']) < c['w'] * 1.1) & (C @ c['er'] > r0) & (C @ c['er'] < r1) & (abs(C[:, 2] - np.interp(C @ c['er'], [r0, (r0 + r1) / 2, r1], c['z'])) < c['h'] * 1.2) & ~twig)
                    s = np.concatenate([c['s'], near]); o = c['er'] * r0 + c['et'] * c['c'] + UP * c['z'][0]
                    # u runs trunk to tip, v across
                    g = np.linspace(0, L, 9); gz = np.polyval(c['co'], r0 + g * (along @ c['er'])) - c['z'][0] - g * along[2]; bend = lambda u, g=g, gz=gz, L=L: np.interp(u + L / 2, g, gz)
                    atlas.add(t, s, o + along * L / 2 - c['et'] * c['w'], along, c['et'], (L, c['w'] * 2), (i % 2 * 512 + 4, i // 2 * 256 + 6, 504, 244), bend)
        cards[f'{name}|H'] = float(H)
    json.dump(cards, open(f'{out}/fir_cards.json', 'w')); atlas.render('fir')
else:
    t = scan('tree_small_02')['tree_small_02_LOD0']; C = t['P'].mean(1); leaf = np.array(['leaves' in m for m in t['mats']])[t['M']]; idx = np.flatnonzero(leaf)
    crown = np.median(C[idx], 0); atlas = Atlas(2048, 1024); cards = {'crown': crown.tolist()}
    for lod, k in (('hi', 240), ('lo', 96)):
        lab = kmeans(C[idx], k); rows = []
        for j in range(k):
            s = idx[lab == j]
            if len(s) < 200: continue
            q = C[s]; c = q.mean(0); rows.append(dict(s=s, c=c, r=float(np.quantile(np.linalg.norm(q - c, axis=1), .97)), n=len(s)))
        cards[lod] = [dict(c=c['c'].tolist(), r=c['r'], n=c['n']) for c in rows]
        if lod == 'lo':
            dense = sorted(rows, key=lambda c: -c['n'] / c['r'] ** 2)[:24:3]
            for i, c in enumerate(dense):
                o = unit(c['c'] - crown + UP * .15); right = unit(np.cross(UP, o)); up = np.cross(o, right); d = C - c['c']
                s = np.concatenate([c['s'], np.flatnonzero((np.linalg.norm(d, axis=1) < c['r'] * .7) & ~leaf)]); g = c['r'] * 1.04
                atlas.add(t, s, c['c'] - up * g, right, up, (g * 2, g * 2), ((i % 4) * 512 + 6, (i // 4) * 512 + 6, 500, 500))
    # Trunk and boughs: the scanned bark mesh itself, reduced.
    for part in ('trunk', 'branches'):
        s = np.array([part in m for m in t['mats']])[t['M']]; np.savez(f'{out}/tree_{part}.npz', P=t['P'][s], U=t['U'][s], N=t['N'][s])
    json.dump(cards, open(f'{out}/tree_cards.json', 'w')); atlas.render('tree')
