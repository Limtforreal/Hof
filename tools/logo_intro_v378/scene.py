"""The logo intro's 3D frames (Blender's Cycles, 1920x1080, 60 fps): the three gold pieces cut from tools/logo_v346/logo.jpg.
The middle piece falls spinning, drives in between the two closed side pieces, wedges them open and locks.

    python scene.py <folder> [first last step]      env: PCT size in percent, SPP samples

comp.py adds the sparks, the glow and the name; sound.py makes the sound; build.sh runs all."""
import bpy, math, os, sys, time
from mathutils import Vector, Matrix, Quaternion
import timing as T

OUT = sys.argv[1]; A, B, STEP = (list(map(int, sys.argv[2:5])) + [0, T.STILL + 1, 1][len(sys.argv[2:5]):])
S = 100.0
P = lambda x, y: Vector(((x - 512) / S, 0, (528 - y) / S))
SIDE = [P(211, 142), P(400, 272), P(400, 700), P(211, 532)]
SPEAR = [P(426, 300), P(512, 361), P(598, 300), P(598, 802), P(512, 914), P(426, 802)]

bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
c.samples = int(os.environ.get('SPP', 20)); c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 4; c.glossy_bounces = 3; c.diffuse_bounces = 1; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6
s.render.use_persistent_data = True; s.render.fps = 60; s.render.use_motion_blur = True; s.render.motion_blur_shutter = .5
s.view_settings.view_transform = 'Standard'; s.render.resolution_x, s.render.resolution_y = 1920, 1080; s.render.resolution_percentage = int(os.environ.get('PCT', 100))
w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
link = s.collection.objects.link

def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return m, t, t.nodes.new('ShaderNodeOutputMaterial')

def gold(name, slope, at):
    """Satin gold. The logo's lower half is darker below a slanted line: slope and height of that line in the piece's own space."""
    m, t, out = nodes(name); n = t.nodes; b = n.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .2
    g = n.new('ShaderNodeTexCoord'); x = n.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Object'], x.inputs[0])
    def op(kind, a, b_=None):
        o = n.new('ShaderNodeMath'); o.operation = kind
        for i, v in enumerate((a, b_)):
            if v is None: continue
            if isinstance(v, (int, float)): o.inputs[i].default_value = v
            else: t.links.new(v, o.inputs[i])
        return o.outputs[0]
    line = op('SUBTRACT', x.outputs[2], op('ADD', op('MULTIPLY', op('ABSOLUTE', x.outputs[0]), slope), at))
    up = op('GREATER_THAN', line, 0); mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; t.links.new(up, mix.inputs[0])
    mix.inputs[6].default_value = (.50, .335, .155, 1); mix.inputs[7].default_value = (.86, .66, .37, 1); t.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m

def inset(poly, d):
    n = len(poly); r = []
    for i in range(n):
        p, a, b = poly[i], poly[i - 1], poly[(i + 1) % n]; e1, e2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((e1.z, 0, -e1.x)), Vector((e2.z, 0, -e2.x)); k = (n1 + n2); r.append(p + k * (d / (1 + n1.dot(n2))))
    return r

def piece(name, poly, material, ridge=False, back=.22):
    n = len(poly); h = .15; inn = inset(poly, .145); v = []; f = []
    v += [Vector((p.x, back, p.z)) for p in poly] + [Vector((p.x, 0, p.z)) for p in poly] + [Vector((p.x, -h - (.055 if ridge and i in (1, 4) else 0), p.z)) for i, p in enumerate(inn)]
    for i in range(n):
        j = (i + 1) % n; f += [(i, j, n + j, n + i), (n + i, n + j, 2 * n + j, 2 * n + i)]
    k = 2 * n; f += [(k, k + 1, k + 4, k + 5), (k + 1, k + 2, k + 3, k + 4)] if ridge else [tuple(range(k, k + n))]
    f.append(tuple(range(n - 1, -1, -1)))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(name, me); link(o); me.materials.append(material)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    e = o.modifiers.new('edge', 'BEVEL'); e.width = .014; e.segments = 2; e.limit_method = 'ANGLE'; e.angle_limit = math.radians(5); return o

side = gold('side', .802, (528 - 352) / S - .802 * (512 - 225) / S)       # the slanted lines pass through (225, 352) and (512, 592) in logo.jpg
spear_m = gold('spear', .76, (528 - 592) / S)
L = piece('L', SIDE, side); R = piece('R', [Vector((-p.x, 0, p.z)) for p in reversed(SIDE)], side); C = piece('C', SPEAR, spear_m, True)

def card(name, size, power, grad=None, shape=None):
    """A light only the gold sees."""
    m, t, out = nodes(name); e = t.nodes.new('ShaderNodeEmission'); t.links.new(e.outputs[0], out.inputs[0]); e.inputs[0].default_value = (1, .93, .82, 1); e.inputs[1].default_value = power
    if grad:
        g = t.nodes.new('ShaderNodeTexCoord'); q = t.nodes.new('ShaderNodeVectorMath'); q.operation = 'DOT_PRODUCT'; q.inputs[1].default_value = (*grad, 0); t.links.new(g.outputs['UV'], q.inputs[0])
        r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value, r.inputs[2].default_value = shape; r.interpolation_type = 'SMOOTHSTEP'; t.links.new(q.outputs['Value'], r.inputs[0])
        k = t.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.name = 'K'; k.inputs[1].default_value = power; t.links.new(r.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], e.inputs[1])
    else: e.name = 'K'
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.name = name; o.scale = (*size, 1); o.data.materials.append(m); o.visible_camera = o.visible_shadow = False; return o, (t.nodes['K'].inputs[1])

def aim(o, to, roll=0): o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(to) - o.location).to_track_quat('-Z', 'Z' if abs((Vector(to) - o.location).normalized().z) > .99 else 'Y') @ Quaternion((0, 0, 1), roll)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); link(cam); s.camera = cam; cam.data.sensor_width = 36; cam.data.clip_end = 400
fill, fillK = card('fill', (70, 44), 1, (-.35, .8), (-.05, .62)); fill.location = (0, -66, 2); aim(fill, (0, 0, 0))
sweep, sweepK = card('sweep', (1.6, 60), 1); rimL, rimLK = card('rimL', (10, 26), 1); rimR, rimRK = card('rimR', (10, 26), 1); topc, topK = card('top', (30, 14), 1)
for o, at in ((rimL, (-26, -9, 6)), (rimR, (26, -9, -2)), (topc, (0, -14, 26))): o.location = at; aim(o, (0, 0, 0))
spark = bpy.data.objects.new('spark', bpy.data.lights.new('spark', 'POINT')); link(spark); spark.data.color = (1, .55, .2); spark.data.shadow_soft_size = .35
bars = []
for i in range(9):          # lamps rushing past the falling piece
    b, k = card(f'bar{i}', (7 if i % 3 else 14, .55), 16); bars.append(b)
back = []
for i in range(4):          # the same lamps far behind, out of focus
    m, t, out = nodes(f'far{i}'); e = t.nodes.new('ShaderNodeEmission'); t.links.new(e.outputs[0], out.inputs[0]); e.inputs[0].default_value = (1, .62, .28, 1); e.inputs[1].default_value = .07
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (90, .5, 1); o.data.materials.append(m); o.visible_glossy = False; back.append(o)

def pose(f):
    """Everything at a moment; f may lie between frames."""
    t = f / 60; first = f < T.CUT
    d = T.drop(f); o = T.gap(f)
    if first:
        a = T.spin(f); C.location = (0, 0, 0); C.rotation_euler = (0, 0, a); L.location.x = -400; R.location.x = 400
        u = f / T.CUT; e = Vector((3.2 - 1.2 * u, -7.8 + 1.2 * u, -4.2 - 1.6 * u)); cam.location = e; aim(cam, (.15, 0, -1.5 - .9 * u), math.radians(-16 + 7 * u)); cam.data.lens = 40
        cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (Vector((0, 0, -2.9)) - e).length; cam.data.dof.aperture_fstop = .22
        fillK.default_value = 0; sweepK.default_value = 0; rimLK.default_value = 1.1; rimRK.default_value = .45; topK.default_value = .25; spark.data.energy = 0
        for i, b in enumerate(bars):
            z = ((i * 5.1 + f * 1.05) % 46) - 23; b.location = ((-13, 12, 3)[i % 3], (-9, -6, -16)[i % 3], z); aim(b, (0, 0, z * .2))
        for i, b in enumerate(back):
            z = ((i * i * 4.7 + f * 1.25) % 44) - 22; b.location = (0, 30, z); b.rotation_euler = (math.pi / 2, 0, 0)
        return
    for b in bars + back: b.location = (0, 500, 0)
    C.rotation_euler = (0, 0, T.spin(f)); C.location = (0, 0, d); L.location.x = o; R.location.x = -o; L.rotation_euler = (0, 0, -T.kick(f)); R.rotation_euler = (0, 0, T.kick(f))
    z = T.pull(f); shx, shz = T.shake(f); cam.data.dof.use_dof = False; cam.data.lens = 85; dist = T.DIST * z
    cam.location = (T.orbit(f) * dist + shx, -dist, T.LIFT * z + shz); cam.rotation_mode = 'QUATERNION'; aim(cam, (shx, 0, T.LIFT * z + shz))
    fillK.default_value = T.fill(f); rimLK.default_value = 2.2 * T.rim(f); rimRK.default_value = 1.5 * T.rim(f); topK.default_value = 1.4 * T.rim(f)
    x = T.sweep(f); sweep.location = (x, -60, 0); aim(sweep, (x, 0, 0), math.radians(32)); sweepK.default_value = 3 if abs(x) < 24 else 0
    spark.location = (0, -1.5, T.contact(f)); spark.data.energy = T.sparklight(f)

KEYS = [(C, 'location'), (C, 'rotation_euler'), (L, 'location'), (R, 'location'), (L, 'rotation_euler'), (R, 'rotation_euler'), (cam, 'location'), (cam, 'rotation_quaternion'), (sweep, 'location')] + [(b, 'location') for b in bars + back]
os.makedirs(OUT, exist_ok=True); s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_depth = '16'
for f in range(A, B, STEP):
    p = f'{OUT}/{f:04d}.png'
    if os.path.exists(p) and 'PCT' not in os.environ: continue
    t0 = time.time()
    for o, _ in KEYS: o.animation_data_clear()
    lo, hi = (0, T.CUT - .01) if f < T.CUT else (T.CUT, 1e9)       # never blur across the cut
    for g in (-1, 0, 1):
        pose(min(hi, max(lo, f + g / 2)))
        for o, path in KEYS: o.keyframe_insert(path, frame=10 + g)
    pose(f)
    for o, _ in KEYS:
        ad = o.animation_data
        if ad and ad.action:
            for layer in ad.action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    s.frame_set(10); s.render.motion_blur_shutter = 1.0; s.render.use_border = f >= T.CUT; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = .31, .69, 0, 1; s.render.filepath = p; bpy.ops.render.render(write_still=True); print('FRAME', f, round(time.time() - t0, 1), flush=True)
