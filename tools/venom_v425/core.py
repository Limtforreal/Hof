# The heart of the VOID CORE (upgrade part of VENOMOUS HOLE); run by tools/upgrade_v359/part.py, whose helpers and hex frame it uses.
import numpy as np
from mathutils import Vector
rg = np.random.default_rng(425); Z = Vector
def swirl(name, inner, outer, arms, twist, power):
    """A disc of light: bright at the hole, torn into arms further out. Radius and angle come from the object's own coordinates."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes.new, t.links.new; t.nodes.clear(); out = N('ShaderNodeOutputMaterial'); mix = N('ShaderNodeMixShader'); em = N('ShaderNodeEmission'); cl = N('ShaderNodeBsdfTransparent'); tc = N('ShaderNodeTexCoord'); sp = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sp.inputs[0])
    def f(op, a, b=None, c=None):
        n = N('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L(v, n.inputs[i])
        return n.outputs[0]
    x, y = sp.outputs[0], sp.outputs[1]; rad = f('SQRT', f('ADD', f('MULTIPLY', x, x), f('MULTIPLY', y, y))); ang = f('ARCTAN2', y, x); lg = f('LOGARITHM', rad, math.e); ph = f('ADD', ang, f('MULTIPLY', lg, twist)); cb = N('ShaderNodeCombineXYZ'); L(f('MULTIPLY', f('COSINE', ph), 2.2), cb.inputs[0]); L(f('MULTIPLY', f('SINE', ph), 2.2), cb.inputs[1]); L(f('MULTIPLY', rad, 9), cb.inputs[2]); no = N('ShaderNodeTexNoise'); no.inputs['Detail'].default_value = 7; no.inputs['Scale'].default_value = 1.6; L(cb.outputs[0], no.inputs[0])
    u = f('DIVIDE', f('SUBTRACT', rad, inner), outer - inner); arm = f('MULTIPLY_ADD', f('SINE', f('MULTIPLY', ph, arms)), .30, .62); fall = f('POWER', f('MAXIMUM', f('SUBTRACT', 1., u), 0.), 1.5); rim = f('MINIMUM', f('MAXIMUM', f('MULTIPLY', u, 14.), 0.), 1.); tear = f('MULTIPLY', f('POWER', no.outputs[0], 1.7), 2.6); a = f('MINIMUM', f('MULTIPLY', f('MULTIPLY', fall, rim), f('MULTIPLY', f('ADD', arm, f('MULTIPLY', fall, .6)), tear)), 1.)
    ramp = N('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].position = .0; e[0].color = (.16, .05, .42, 1); e[1].position = .95; e[1].color = (.80, 1, .78, 1); e.new(.20).color = (.03, .34, .16, 1); e.new(.55).color = (.05, .95, .24, 1); L(a, ramp.inputs[0]); L(ramp.outputs[0], em.inputs[0]); em.inputs[1].default_value = power; L(f('MINIMUM', f('MULTIPLY', a, 1.7), 1.), mix.inputs[0]); L(cl.outputs[0], mix.inputs[1]); L(em.outputs[0], mix.inputs[2]); L(mix.outputs[0], out.inputs[0]); return m
black, b = mat('black', Base_Color=(0, 0, 0, 1), Metallic=1, Roughness=1)
stone_, b = mat('stone', Roughness=.5, Metallic=.25); t = stone_.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 9; q = t.nodes.new('ShaderNodeValToRGB'); e = q.color_ramp.elements; e[0].position = .35; e[0].color = (.012, .015, .017, 1); e[1].position = .72; e[1].color = (.15, .17, .18, 1); u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .7; u.inputs['Distance'].default_value = .03
t.links.new(n.outputs[0], q.inputs[0]); t.links.new(q.outputs[0], b.inputs['Base Color']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
hot = glow('hot', (.30, 1, .42), 1.0)
# a dark floor, the two discs, the hole itself
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.80, depth=.05, location=(0, 0, -.16)); add(None, black)
bpy.ops.mesh.primitive_plane_add(size=1.9, location=(0, 0, .02)); add(None, swirl('wide', .26, .80, 3, 3.4, 1.6))
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=.255, location=(0, 0, .10)); add(None, black, smooth=True)
up = (Z((0, -2.0, 5.2))).normalized()
bpy.ops.mesh.primitive_torus_add(major_radius=.272, minor_radius=.020, major_segments=96, minor_segments=12, location=Z((0, 0, .10)) + up * .05, rotation=up.to_track_quat('Z', 'Y').to_euler()); add(None, hot, smooth=True)
bpy.ops.mesh.primitive_plane_add(size=1.5, location=(0, 0, .12), rotation=(math.radians(-52), math.radians(-14), 0)); add(None, swirl('near', .25, .66, 1, 1.2, 1.5))
# broken stone round it, heavier towards the frame, its inner edges lit
def chip3(c, size, seed, flat=.55):
    g = np.random.default_rng(seed); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=size, location=c, rotation=tuple(g.uniform(0, 6.28, 3))); o = bpy.context.object
    for v in o.data.vertices: v.co *= float(g.uniform(.72, 1.18))
    o.scale = (1.25, .85, flat); o.data.materials.append(stone_); k = o.modifiers.new('b', 'BEVEL'); k.width = size * .07; k.segments = 1; return o
for i in range(13): a = i * math.tau / 13 + float(rg.uniform(-.12, .12)); d = .63 + .05 * (i % 3); chip3((math.cos(a) * d, math.sin(a) * d, .06 + .07 * (i % 2)), .105 + .035 * ((i * 5) % 3) / 2, i)
for i in range(12): a = float(rg.uniform(0, math.tau)); d = float(rg.uniform(.40, .55)); chip3((math.cos(a) * d, math.sin(a) * d, float(rg.uniform(.12, .34))), float(rg.uniform(.022, .045)), 50 + i)
for i in range(6): a = math.radians(60 * i); chip3((math.cos(a) * .99, math.sin(a) * .99, .27), .135, 80 + i, .5)       # a stone grown over every corner
# lightning from the corners into the hole
def bolt(p, q, r, seed, n=15, side=0):
    g = np.random.default_rng(seed); p, q = np.array(p, float), np.array(q, float); w = np.cumsum(g.normal(0, 1, (n, 3)), 0); w -= np.linspace(0, 1, n)[:, None] * w[-1]; w -= w[0] * np.linspace(1, 0, n)[:, None]; C = p + (q - p) * np.linspace(0, 1, n)[:, None] + w * .022; c = bpy.data.curves.new('bolt', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(n - 1)
    for k, v in enumerate(C): s.points[k].co = (*v, 1); s.points[k].radius = 1 - .55 * k / (n - 1) if not side else 1 - .95 * k / (n - 1)
    o = bpy.data.objects.new('bolt', c); S.collection.objects.link(o); c.materials.append(hot); return C
for i in range(6):
    a = math.radians(60 * i + 8); C = bolt((math.cos(a) * .90, math.sin(a) * .90, .36), (math.cos(a + .55) * .29, math.sin(a + .55) * .29, .14), .0100, 200 + i); d = C[6]; bolt(d, d + [math.cos(a + 1.9) * .20, math.sin(a + 1.9) * .20, .05], .008, 300 + i, 7, 1); d = C[10]; bolt(d, d + [math.cos(a - 1.2) * .13, math.sin(a - 1.2) * .13, .03], .007, 400 + i, 6, 1)
# cracks of light over the frame
for i in range(12): a = math.radians(30 * i + 15); bolt((math.cos(a) * .83, math.sin(a) * .83, .178), (math.cos(a + .11 * (-1) ** i) * .985 * .93, math.sin(a + .11 * (-1) ** i) * .985 * .93, .178), .0065, 500 + i, 8, 1)
