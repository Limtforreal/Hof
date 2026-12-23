"""The solid parts of every hit, the bullet marks and the tracer, modelled and drawn in Blender (original work).

    python parts.py <work dir> <row>...        needs bpy; rows: spark_f spark_s wall_f wall_s wood_f dirt_s flesh_f water_s marks0..3 tracer

16 moments a row, seen straight on (_f) or from the side (_s), 256 px. The sun is red, the open sky green, so one picture
holds both lights apart; pack.py adds the dust and lays out the sheets. Metres."""
import sys, os, math
import numpy as np
import bpy, mathutils

WORK = os.path.abspath(sys.argv[1]); FRAMES, PX = 16, 256
def draw(s, name):
    s.render.filepath = f'{WORK}/{name}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(s.render.filepath); a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a)
    np.save(f'{WORK}/{name}.npy', a.reshape(i.size[1], i.size[0], 4)[::-1].astype(np.float16)); os.remove(s.render.filepath)

clock = lambda life: life * ((np.arange(FRAMES) + .55) / FRAMES) ** 1.7
ROWS = {'spark_f': (1.7, .42), 'spark_s': (1.7, .42), 'wall_f': (1.25, 1.05), 'wall_s': (1.25, 1.05), 'wood_f': (1.25, .80), 'dirt_s': (1.50, 1.10), 'flesh_f': (1.05, .55), 'water_s': (1.10, .62)}      # metres across, seconds

def scene(px_w, px_h, width, side, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.max_bounces = 3; s.render.threads_mode = 'FIXED'; s.render.threads = 1
    s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = px_w, px_h; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    c = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = width
    # The picture is x right, y up, z towards the camera; a side view stands the surface on the lower edge.
    c.location = (0, width / 2 if side else 0, 8); w = bpy.data.worlds.new('sky'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 1, 0, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
    l = bpy.data.lights.new('LGT_sun', 'SUN'); l.color = (1, 0, 0); l.energy = math.pi; l.angle = .05; o = bpy.data.objects.new('LGT_sun', l); s.collection.objects.link(o); o.rotation_euler = mathutils.Vector((-.62, .62, .55)).to_track_quat('Z', 'Y').to_euler()
    return s

def material(kind):
    m = bpy.data.materials.new('MAT_' + kind); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; col = t.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'col'
    if kind == 'spark':
        t.nodes.clear(); col = t.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'col'; e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(col.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    else: t.links.new(col.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .16 if kind == 'wet' else .9; b.inputs['Specular IOR Level'].default_value = .9 if kind == 'wet' else .2
    return m

def mesh(s, name, V, F, C, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(V).tolist(), [], [tuple(f) for f in F]); a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c = np.concatenate(C); a.data.foreach_set('color', np.hstack([c, np.ones((len(c), 1))]).ravel().astype(np.float32))
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); me.materials.append(mat); s.collection.objects.link(o)

def fly(v, k, g, t):          # thrown at v, slowed by the air, pulled by g
    e = (1 - np.exp(-k * t)) / k; return v * e + g * (t - e) / k, v * np.exp(-k * t) + g * e

def cone(rng, side, lean, spread=1.):
    """A direction off the surface. Front: the surface faces the camera. Side: its normal points up the picture."""
    a = rng.uniform(0, 2 * np.pi); n, x, y = np.cos(lean), np.sin(lean) * np.cos(a) * spread, np.sin(lean) * np.sin(a) * spread
    return np.array([x, n, y]) if side else np.array([x, y, n])

BLOB = None
def blob():
    global BLOB
    if BLOB is None:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); o = bpy.context.object; BLOB = (np.array([v.co[:] for v in o.data.vertices]), [tuple(p.vertices) for p in o.data.polygons]); bpy.data.objects.remove(o)
    return BLOB

def turn(rng_axis, angle): return np.array(mathutils.Matrix.Rotation(angle, 3, mathutils.Vector(rng_axis)))

def sparks(s, side, t, rng):
    V, F, C, n = [], [], [], 0; sh = .015; g = np.array([0, -9.8 if not side else -3, 0])
    def streak(p0, p1, w, heat, bright):
        nonlocal n; d = p1 - p0; l = np.hypot(d[0], d[1]); d2 = d / l if l > w else np.array([0, 1, 0]); q = np.array([-d2[1], d2[0], 0]) * w; mid = p1 - d * .28; tip = p1 + d2 * w * 1.2
        V.append(np.array([p0, mid + q, tip, mid - q])); F.append((n, n + 1, n + 2, n + 3)); C.append(np.array([[bright * .25, heat * .6, 0], [bright, heat, 0], [bright, heat, 0], [bright, heat, 0]])); n += 4
    for i in range(150):
        lean = rng.uniform(.15, 1.5) ** 1.0; v = cone(rng, side, lean) * rng.lognormal(1.75, .55); life = rng.uniform(.10, .46); k = rng.uniform(3.5, 7.5); w = rng.uniform(.0022, .0050); pop = rng.random() < .34; kids = [(rng.normal(size=3) * 2.4, rng.uniform(.03, .09)) for _ in range(6)]
        if t < life:
            a, _ = fly(v, k, g, max(0, t - sh)); b, _ = fly(v, k, g, t); u = t / life; b[2] = a[2] = 0; streak(a, b, w * (1 - .55 * u), max(.05, 1 - u * .95), (1 - u) ** .6)
        elif pop and t < life + .10:      # carbon in the steel makes some of them burst
            at, vel = fly(v, k, g, life); at[2] = 0
            for kv, kl in kids:
                x = t - life
                if x < kl: kv = kv * np.array([1, 1, 0]) + vel * .4 * np.array([1, 1, 0]); streak(at + kv * max(0, x - .012), at + kv * x, w * .62, 1 - .6 * x / kl, 1 - x / kl)
    f = np.exp(-t / .022)             # the flash: long and short needles round a hot heart
    if f > .02:
        for i in range(26):
            a = rng.uniform(0, 2 * np.pi) if not side else rng.uniform(.05, math.pi - .05); l = rng.uniform(.05, .34) * (1.1 if i % 5 == 0 else .55) * (.55 + .8 * (1 - f)); w = rng.uniform(.006, .015) * f ** .5; d = np.array([math.cos(a), math.sin(a), 0]); q = np.array([-d[1], d[0], 0]) * w
            V.append(np.array([-d * .01, d * l * .22 + q, d * l, d * l * .22 - q])); F.append((n, n + 1, n + 2, n + 3)); C.append(np.array([[f, 1, 0], [f, 1, 0], [f * .3, .8, 0], [f, 1, 0]])); n += 4
    if V: mesh(s, 'FX_sparks', V, F, C, material('spark'))

def chunks(s, side, t, rng, count, size, speed, lean, drag, grav, tone, wet=False, long=0., life=(.5, 1.1)):
    """Broken bits: stone and earth as cut lumps, wood as long torn chips, liquids as stretched drops."""
    V, F, C, n = [], [], [], 0; bv, bf = blob(); g = np.array([0, -grav, 0.])
    for i in range(count):
        z = rng.uniform(*size) if not wet else size[0] * (size[1] / size[0]) ** (rng.random() ** 2.4); d = cone(rng, side, rng.uniform(*lean)); v0 = d * rng.uniform(*speed) * (size[0] / z) ** .18; k = rng.uniform(*drag); ax = rng.normal(size=3); ax /= np.linalg.norm(ax); spin = rng.uniform(4, 26); ph = rng.uniform(0, 6.3); shape = 1 + rng.normal(size=(len(bv), 1)) * .24; sq = rng.uniform(.5, 1, 3); cl = rng.uniform(*tone); end = rng.uniform(*life); lag = rng.uniform(0, .02); wl = rng.uniform(.6, 1.5)
        x = t - lag
        if x < 0 or x > end: continue
        p, v = fly(v0, k, g, x); p[2] *= .5; fade = min(1, (end - x) / (end * .45)); z = z * fade ** .7; sp = np.linalg.norm(v)
        if long:                      # a chip: a strip with torn, slanted ends
            L, w, h = long * wl * fade, z * .5, z * .16; q = np.array([[-L, -w, -h], [-L * .72, w, -h], [L, -w * .3, -h], [L * .7, w * .8, -h], [-L, -w, h], [-L * .72, w, h], [L, -w * .3, h], [L * .7, w * .8, h]]) @ turn(ax, ph + spin * x).T; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6)]
        elif wet:
            e = v / (sp + 1e-6); st = 1 + min(5., sp * .010 / z); q = bv * z / st ** .33; al = q @ e; q = q + np.outer(al * (st - 1), e); q += np.outer(np.minimum(0, al) * .0, e); f = bf
        else: q = (bv * shape * sq * z) @ turn(ax, ph + spin * x).T; al = q @ v; q = q + np.outer(al * .010 / (z + .004) / (sp + 1e-6) * min(sp, 8) / (sp + 1e-6), v) * .35; f = bf
        V.append(q + p); F += [tuple(n + j for j in tri) for tri in f]; C.append(np.full((len(q), 3), cl)); n += len(q)
        if wet and i % 4 == 0:        # threads behind the bigger drops
            for j in range(1, 7):
                b, _ = fly(v0 * (1 - .085 * j), k, g, x); b[2] *= .5; r = z * (.62 - .075 * j)
                if r > .0008: V.append(bv * r * np.array([1, 1, 1]) + np.outer((bv @ e) * r * 1.6, e) + b); F += [tuple(n + h for h in tri) for tri in bf]; C.append(np.full((len(bv), 3), cl)); n += len(bv)
    if V: mesh(s, 'SM_bits', V, F, C, material('wet' if wet else 'dry'), smooth=wet)

def row(name):
    width, life = ROWS[name]; side = name.endswith('_s'); kind = name[:-2]
    for i, t in enumerate(clock(life)):
        global BLOB; BLOB = None; s = scene(PX, PX, width, side, 48 if kind == 'spark' else 40); rng = np.random.default_rng(344 + sum(map(ord, name)))
        if kind == 'spark': sparks(s, side, t, rng)
        elif kind == 'wall': chunks(s, side, t, rng, 120, (.0035, .024), (1.2, 7.5), (.05, 1.35), (3, 7), 2.5 if side else 7, (.55, .95))
        elif kind == 'wood': chunks(s, side, t, rng, 80, (.007, .017), (1.0, 6.5), (.05, 1.40), (3, 6.5), 7, (.45, .95), long=.042)
        elif kind == 'dirt': chunks(s, side, t, rng, 190, (.004, .027), (2.2, 6.4), (.02, .66), (1.2, 3), 8.5, (.35, .85))
        elif kind == 'flesh': chunks(s, side, t, rng, 260, (.0035, .021), (.7, 5.4), (.05, 1.45), (4, 9), 6, (.75, .95), wet=True, life=(.25, .62))
        elif kind == 'water': chunks(s, side, t, rng, 280, (.003, .015), (1.6, 4.4), (.10, .78), (1, 2.6), 9.8, (.85, .95), wet=True, life=(.35, .75))
        draw(s, f'{name}{i:02d}')

def marks(only):
    """Bullet marks as relief; pack.py divides by the untouched edge, which leaves what the hit changed."""
    N = 257; ax = np.linspace(-1, 1, N); X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y); A = np.arctan2(Y, X)
    def smooth(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
    def ring(rng, n, amp): return sum(amp / (j + 1) ** .7 * np.cos(A * (j + 1) + rng.uniform(0, 6.3)) for j in range(n))
    from numpy.fft import fft2, ifft2, fftfreq
    def noise(rng, f): k = np.hypot(*np.meshgrid(fftfreq(N), fftfreq(N))) * N; a = np.real(ifft2(fft2(rng.standard_normal((N, N))) * np.exp(-((k - f) / (f * .6)) ** 2))); return a / a.std()
    for i, kind in enumerate(('stone', 'stone', 'stone', 'metal', 'metal', 'wood', 'wood', 'dirt')):
        if i % 4 != only: continue
        rng = np.random.default_rng(900 + i); tone = np.ones((N, N)); r = R * (1 + ring(rng, 9, .10))
        if kind == 'stone':      # a hole in a shallow, stepped scab of broken plaster
            scab = .56 + .10 * noise(rng, 2.5) + ring(rng, 13, .06); z = -.11 * (1 - smooth(scab - .16, scab, R)) - .05 * (1 - smooth(scab * .55, scab * .62, r)) - .55 * (1 - smooth(.10, .20, r)); z += (.018 * noise(rng, 9) + .010 * noise(rng, 24)) * (1 - smooth(scab - .1, scab + .05, R))
            for j in range(5): a = rng.uniform(0, 6.3); d = np.abs(np.sin(A - a - .25 * noise(rng, 3) * R)) * R; z -= .07 * np.exp(-(d / .012) ** 2) * (np.cos(A - a) > 0) * (R < rng.uniform(.6, .95)) * smooth(.95, .5, R)
            tone = 1 + .30 * (1 - smooth(scab - .1, scab, R)) - .78 * (1 - smooth(.09, .22, r)) - .16 * np.exp(-((R - .3) / .3) ** 2) * (noise(rng, 6) > .6)
        elif kind == 'metal':    # a punched hole, its lip pushed out, paint burnt off round it down to bright steel
            z = .13 * np.exp(-((r - .25) / .055) ** 2) - .8 * (1 - smooth(.17, .23, r)) - .06 * (1 - smooth(.25, .62, R)); bare = .47 + ring(rng, 17, .07) + .05 * noise(rng, 5)
            tone = 1 + 1.15 * (smooth(bare + .03, bare - .03, R)) * (.8 + .25 * noise(rng, 20).clip(-1, 1)) - .30 * np.exp(-((R - bare - .10) / .12) ** 2); tone = tone * smooth(.17, .24, r) + .04
        elif kind == 'wood':     # torn along the grain
            g = R * (1 + ring(rng, 7, .08)); q = np.hypot(X * 1.55, Y * .80) * (1 + ring(rng, 15, .09)); fibre = noise(rng, 5) * 0 + np.real(sum(np.cos(X * f * 3.1 + rng.uniform(0, 6)) for f in (7, 11, 17, 23))) / 4
            z = -.6 * (1 - smooth(.10, .20, g)) - .13 * (1 - smooth(.40, .56 + .0 * X, q)) + .05 * fibre * (1 - smooth(.42, .62, q)); tone = 1 + .62 * (1 - smooth(.44, .56, q)) * (.85 + .3 * fibre) - 1.3 * (1 - smooth(.09, .24, g)); tone = np.maximum(tone, .05)
        else: z = -.32 * (1 - smooth(.05, .5, r)) + .06 * np.exp(-((r - .55) / .12) ** 2) + .02 * noise(rng, 8) * smooth(1, .6, R); tone = 1 - .45 * (1 - smooth(.1, .72, r + .06 * noise(rng, 5)))
        edge = smooth(.98, .72, R); z = z * edge; tone = 1 + (tone - 1) * edge
        s = scene(PX, PX, 2, False, 160); V = np.stack([X * 1.02, Y * 1.02, z], -1).reshape(-1, 3); j = np.arange(N * N).reshape(N, N); F = np.stack([j[:-1, :-1], j[:-1, 1:], j[1:, 1:], j[1:, :-1]], -1).reshape(-1, 4)
        mesh(s, 'SM_mark', [V], F.tolist(), [np.repeat((tone / 2.4).reshape(-1, 1), 3, 1)], material('dry'), smooth=True); draw(s, f'mark{i}')

def tracer():
    """One streak, tail on the left: a burning core, the flame that peels off it, and the smoke it leaves (repeats along x)."""
    s = scene(512, 64, 8, False, 200); s.cycles.volume_step_rate = .5; s.cycles.volume_bounces = 0; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; bpy.data.objects.remove(bpy.data.objects['LGT_sun'])
    for part in range(3):
        for o in list(bpy.data.objects):
            if o.type == 'MESH': bpy.data.objects.remove(o)
        bpy.ops.mesh.primitive_cube_add(size=2); o = bpy.context.object; o.scale = (4, .5, .5); m = bpy.data.materials.new('MAT_streak'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
        def math_(op, a, b=None, clamp=False):
            n = N('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
            for i, v in enumerate((a, b)):
                if v is None: continue
                if isinstance(v, (int, float)): n.inputs[i].default_value = v
                else: L(v, n.inputs[i])
            return n.outputs[0]
        geo = N('ShaderNodeNewGeometry'); sep = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], sep.inputs[0]); x, y, z = sep.outputs; r = math_('SQRT', math_('ADD', math_('MULTIPLY', y, y), math_('MULTIPLY', z, z))); u = math_('MULTIPLY', math_('ADD', x, 4.), .125)
        # Noise on a circle, so the smoke meets itself end to end; the streak itself stretches it along the flight.
        turns = math_('MULTIPLY', x, math.pi / 4); comb = N('ShaderNodeCombineXYZ'); rad = (1.5, 1.2, 2.2)[part]; L(math_('MULTIPLY', math_('COSINE', turns), rad), comb.inputs[0]); L(math_('MULTIPLY', math_('SINE', turns), rad), comb.inputs[1]); L(math_('MULTIPLY', y, (5., 5.5, 4.2)[part]), comb.inputs[2])
        no = N('ShaderNodeTexNoise'); no.noise_dimensions = '4D'; L(comb.outputs[0], no.inputs['Vector']); L(math_('MULTIPLY', z, (5., 5.5, 4.2)[part]), no.inputs['W']); no.inputs['Scale'].default_value = 1.6; no.inputs['Detail'].default_value = 6; no.inputs['Roughness'].default_value = .62; f = no.outputs[0]
        if part == 0: wide = math_('ADD', math_('MULTIPLY', math_('POWER', u, .8), .085), .018); d = math_('SUBTRACT', math_('MULTIPLY', math_('ADD', f, .45), 1.05), math_('DIVIDE', r, wide), True); d = math_('MULTIPLY', d, 34)
        elif part == 1: wide = math_('ADD', math_('MULTIPLY', math_('POWER', u, .7), .30), .06); d = math_('SUBTRACT', math_('MULTIPLY', math_('SUBTRACT', f, .22), 2.5), math_('DIVIDE', r, wide), True); d = math_('MULTIPLY', d, 7.5)
        else: d = math_('SUBTRACT', math_('MULTIPLY', math_('SUBTRACT', f, .30), 3.1), math_('DIVIDE', r, .36), True); d = math_('MULTIPLY', d, 6)
        e = N('ShaderNodeVolumePrincipled'); e.inputs['Color'].default_value = (0, 0, 0, 1); e.inputs['Density'].default_value = 0; e.inputs['Emission Color'].default_value = (1, 1, 1, 1); L(d, e.inputs['Emission Strength']); out = N('ShaderNodeOutputMaterial'); L(e.outputs[0], out.inputs['Volume']); o.data.materials.append(m)
        draw(s, f'tracer{part}')

for r in sys.argv[2:]: marks(int(r[5:])) if r[:5] == 'marks' else tracer() if r == 'tracer' else row(r); print(r, 'done', flush=True)
