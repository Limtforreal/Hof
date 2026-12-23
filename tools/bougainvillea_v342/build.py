"""Bougainvillea hanging down a wall, modelled and rendered to one cut-out picture that repeats sideways.

Woody stems that wander and fork, pointed leaves folded along the midrib, and flowers of three papery bracts round a small
cream tube. Seen straight on under an even sky, so the picture carries colour and contact shade but no sun of its own.
Run: python build.py <work>   (bpy; two or three minutes)  ->  assets/textures/endgame/bougainvillea_v342_{1024,512}.webp
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

WORK = os.path.abspath(sys.argv[1]); os.makedirs(WORK, exist_ok=True)
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'textures', 'endgame'))
W, SIZE = 2.0, 1024                          # metres across and high, pixels
random.seed(342); R = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, colour, shade, rough=.6, through=0.0, vein=None):
    """colour: near and far end of the natural spread; each piece carries its own place in it (vertex colour)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    att = n.new('ShaderNodeVertexColor'); att.layer_name = 'pick'; sep = n.new('ShaderNodeSeparateColor'); l.new(att.outputs['Color'], sep.inputs['Color'])
    ramp = n.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].color = (*colour, 1); e[1].color = (*shade, 1); l.new(sep.outputs['Red'], ramp.inputs['Fac'])
    out = ramp.outputs['Color']
    if vein:                                 # green channel: closeness to the midrib and side veins
        mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['B'].default_value = (*vein, 1); l.new(sep.outputs['Green'], mix.inputs['Factor']); l.new(out, mix.inputs['A']); out = mix.outputs['Result']
    l.new(out, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25
    if through:
        t = n.new('ShaderNodeBsdfTranslucent'); add = n.new('ShaderNodeMixShader'); add.inputs['Fac'].default_value = through
        l.new(out, t.inputs['Color']); l.new(b.outputs[0], add.inputs[1]); l.new(t.outputs[0], add.inputs[2]); l.new(add.outputs[0], n['Material Output'].inputs['Surface'])
    return m


LEAF = material('leaf', (.055, .125, .022), (.14, .235, .045), .5, .3, (.20, .30, .09))
BRACT = material('bract', (.40, .020, .15), (.68, .10, .33), .75, .45, (.42, .015, .16))
STEM = material('stem', (.085, .058, .038), (.19, .145, .10), .9)
TUBE = material('tube', (.80, .74, .52), (.62, .30, .34), .7)
batches = {}


def add(mat, verts, faces, pick, vein=None):
    v, f, c = batches.setdefault(mat.name, ([], [], []))
    k = len(v); v.extend(verts); f.extend([tuple(i + k for i in x) for x in faces]); c.extend((pick, vein[i] if vein else 0, 0, 1) for i in range(len(verts)))


def blade(mat, at, turn, length, width, fold, droop, pick, tip=1.35, ripple=0.0):
    """A leaf or bract: broad below the middle, pointed at the tip, folded along the midrib, falling away at the end."""
    n, m = 9, 7; verts, faces, vein = [], [], []; phase = R(0, 6)
    for i in range(n):
        u = i / (n - 1); half = width * .5 * math.sin(math.pi * min(1, u ** .72)) ** .85 * (1 - u ** 5 * .2) if 0 < u < 1 else .0004
        half *= 1 - max(0, u - .62) * (tip - 1)
        for j in range(m):
            s = j / (m - 1) * 2 - 1
            z = abs(s) * half * fold - droop * length * u * u + ripple * length * math.sin(u * 9 + phase + s * 2) * abs(s)
            verts.append(at + turn @ Vector((s * half, u * length, z)))
            side = abs(((u - abs(s) * .16) * 6.5) % 1 - .5)
            vein.append(max(0, 1 - abs(s) * 6) * .8 if abs(s) < .17 else max(0, 1 - side * 9) * .45)
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j; faces.append((a, a + 1, a + m + 1, a + m))
    add(mat, verts, faces, pick, vein)


def tube(mat, pts, radii, pick):
    verts, faces, k = [], [], 7
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); s = d.cross(Vector((0, 0, 1))).normalized(); t = d.cross(s)
        verts += [p + (s * math.cos(a) + t * math.sin(a)) * radii[i] for a in (j / k * 2 * math.pi for j in range(k))]
    for i in range(len(pts) - 1):
        faces += [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for j in range(k)]
    add(mat, verts, faces, pick)


def frame(down, out, spin):
    """Axes of a leaf that points along `down`, faces `out` and is rolled by `spin`."""
    y = down.normalized(); z = (out - y * out.dot(y)).normalized(); x = y.cross(z)
    return Matrix((x, y, z)).transposed() @ Matrix.Rotation(spin, 3, 'Y')


def flower(at):
    pick, a0, size = R(0, 1), R(0, 6.28), R(.034, .047); face = Vector((R(-.55, .55), R(-.7, .25), 1)).normalized()
    s = face.cross(Vector((0, 1, 0))).normalized(); t = s.cross(face)
    for i in range(3):
        a = a0 + i * 2.094 + R(-.15, .15); d = s * math.cos(a) + t * math.sin(a)
        blade(BRACT, at + d * .002, frame(d + face * .55, face, R(-.2, .2)), size, size * .86, .10, .12, min(1, max(0, pick + R(-.15, .15))), 1.25, .035)
    tube(TUBE, [at, at + face * .010, at + face * .017], [.0011, .0013, .0024], R(0, 1))


def shoot(p, heading, length, radius, depth, leafy):
    """One stem: gravity pulls it down, the wall and the light turn it a little all the time."""
    step, pts, way = .022, [p.copy()], heading.normalized(); turn = R(-.5, .5); n = max(3, int(length / step))
    for i in range(n):
        turn = turn * .86 + R(-.42, .42) * .6
        way = (way + Vector((turn * .16, -.055, R(-.05, .05) - (pts[-1].z - .03) * .8))).normalized(); pts.append(pts[-1] + way * step)
    tube(STEM, pts, [radius * (1 - .72 * i / n) for i in range(len(pts))], R(0, 1))
    side = 1
    for i in range(2, len(pts)):
        u = i / n; high = min(1, max(0, (pts[i].y + W * .5) / W)); full = leafy * (.35 + .75 * high)       # thinner towards the hanging ends
        if R(0, 1) < .80 * full:
            side = -side; d = way * .2 + Vector((side * R(.5, 1), R(-.75, .15), R(.1, .7))); L = R(.048, .082) * (.75 if u > .8 else 1)
            foot = pts[i] + d.normalized() * .008; tube(STEM, [pts[i], foot], [.0011, .0008], .9)
            blade(LEAF, foot, frame(d, Vector((R(-.35, .35), R(-.1, .5), 1)), R(-.4, .4)), L, L * R(.50, .62), R(.10, .32), R(.05, .35), R(0, 1) * (.75 if u < .8 else 1))
        if R(0, 1) < .17 * full * (.45 + high):
            hub = pts[i] + Vector((R(-.035, .035), R(-.03, .03), R(.015, .05)))
            for _ in range(random.choice((1, 1, 2, 3))):
                q = hub + Vector((R(-.032, .032), R(-.030, .030), R(-.008, .018))); tube(STEM, [pts[i], (pts[i] + q) / 2 + Vector((0, .004, .004)), q], [.0010, .0008, .0007], .8); flower(q)
        if depth and i > 4 and R(0, 1) < .085 * depth:
            shoot(pts[i], way + Vector((R(-1.1, 1.1), R(-.2, .3), R(0, .3))), length * R(.25, .5) * (1 - u * .4), radius * .6, depth - 1, leafy * 1.1)


for i in range(12):                          # they come over the top edge; the picture is cut there
    x = (i + .5 + R(-.35, .35)) / 12 * W - W / 2
    shoot(Vector((x, W / 2 + .07, R(.01, .04))), Vector((R(-.5, .5), -1, 0)), R(.85, 1.75), R(.0042, .0070), 2, R(.8, 1.05))

for name, (v, f, c) in batches.items():      # three copies side by side: whatever leaves on one side comes back on the other
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(bpy.data.materials[name])
    col = me.color_attributes.new('pick', 'FLOAT_COLOR', 'POINT'); col.data.foreach_set('color', np.array(c, 'f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.update()
    for k in (-1, 0, 1):
        o = bpy.data.objects.new(name, me); o.location.x = k * W; scene.collection.objects.link(o)
print({k: len(v[1]) for k, v in batches.items()})

world = bpy.data.worlds.new('sky'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 1.0
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = W; co = bpy.data.objects.new('cam', cam); co.location = (0, 0, 3); scene.collection.objects.link(co); scene.camera = co
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 12; scene.cycles.use_denoising = False; scene.cycles.max_bounces = 4
scene.render.film_transparent = True; scene.render.resolution_x = scene.render.resolution_y = SIZE * 2; scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'; scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.filepath = WORK + '/raw.png'
bpy.ops.render.render(write_still=True)


def halve(p, a):
    """Half size, colours weighted by cover so no dark rim creeps in."""
    f = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
    c = f(a); return f(p * a) / np.maximum(c, 1e-4), c


raw = np.asarray(Image.open(WORK + '/raw.png').convert('RGBA')).astype(float) / 255; rgb, a = halve(raw[..., :3], raw[..., 3:])
for size in (1024, 512):
    if size == 512:
        rgb, a = halve(rgb, a)
    fill, w = rgb * (a > .02), (a > .02).astype(float)      # carry the colours outwards under the empty parts: mipmaps read them
    solid = w > 0
    for _ in range(24):
        s = sum(np.roll(fill, d, x) for x in (0, 1) for d in (-1, 1)); k = sum(np.roll(w, d, x) for x in (0, 1) for d in (-1, 1))
        new = (w == 0) & (k > 0); fill = np.where(new, s / np.maximum(k, 1), fill); w = np.maximum(w, new)
    fill = np.where(w > 0, fill, rgb[solid[..., 0]].mean(0))
    cover = np.clip(a * 1.25, 0, 1)                         # thin stems stay whole when the picture is far away
    Image.fromarray((np.dstack([np.clip(fill, 0, 1), cover]) * 255 + .5).astype('uint8'), 'RGBA').save(f'{OUT}/bougainvillea_v342_{size}.webp', quality=84, method=6, exact=True)
    print(size, os.path.getsize(f'{OUT}/bougainvillea_v342_{size}.webp') // 1024, 'KB, covered', round(float((a > .5).mean()), 3))
