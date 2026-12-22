"""HOF weapon kit: small hard-surface modelling helpers for Blender's Python module (bpy 5.x).

Coordinates are authored in game space so the exported glTF lands where the runtime expects it:
  x = right of the weapon, u = up, f = forward (towards the muzzle).
Blender stores them as (x, f, u) -> (X, Y, Z) and the glTF exporter turns Blender +Y into -Z. The game's
scenes are right-handed (scene.useRightHandedSystem), so Babylon's glTF loader adds no mirror and every part
lands in Babylon space as (x, u, -f): +x is the shooter's right, the side the weapon sockets call right.
Builders still go through `gx(x)` for lateral placement, so the convention lives in one place. All sizes are metres.
"""
import math

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh
from mathutils import Matrix, Vector

MIRROR_X = 1.0  # Right-handed scenes load glTF unmirrored: Blender +X is the shooter's right in game.


def gx(x):
    return MIRROR_X * x


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()


# ---------------------------------------------------------------------------------------------
# Materials: factors only. The runtime adds the shared micro-detail textures by material role.
MATERIALS = {}


def material(name, color, metallic=0.0, roughness=0.5, emission=None, alpha=None):
    if name in MATERIALS:
        return MATERIALS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    # Single-sided: the glTF exporter writes doubleSided=false, which halves overdraw in the viewmodel.
    m.use_backface_culling = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    if alpha is not None:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            m.blend_method = 'BLEND'
    MATERIALS[name] = m
    return m


# ---------------------------------------------------------------------------------------------
# Mesh construction


def _link(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat is not None:
        ob.data.materials.append(mat)
    return ob


def _poly_area(pts):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))


def profile(name, pts, width, mat, x=0.0):
    """Side silhouette (f, u) extruded across x, centred on x."""
    pts = list(pts)
    if _poly_area(pts) < 0:
        pts.reverse()
    bm = bmesh.new()
    a = [bm.verts.new((gx(x) - width / 2, f, u)) for f, u in pts]
    b = [bm.verts.new((gx(x) + width / 2, f, u)) for f, u in pts]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _link(name, bm, mat)


def plan(name, pts, height, mat, u=0.0):
    """Top-view outline (x, f) extruded vertically, centred on u."""
    pts = list(pts)
    bm = bmesh.new()
    a = [bm.verts.new((gx(x), f, u - height / 2)) for x, f in pts]
    b = [bm.verts.new((gx(x), f, u + height / 2)) for x, f in pts]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _link(name, bm, mat)


def section(name, pts, f0, f1, mat):
    """Cross-section (x, u) extruded along the forward axis from f0 to f1."""
    pts = list(pts)
    bm = bmesh.new()
    a = [bm.verts.new((gx(x), f0, u)) for x, u in pts]
    b = [bm.verts.new((gx(x), f1, u)) for x, u in pts]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _link(name, bm, mat)


def box(name, size, center, mat, rot=None):
    """size = (x, u, f) extents; center = (x, u, f)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=bm.verts)
    if rot:
        rx, ry, rz = rot  # degrees about game x (pitch), f (roll) and u (yaw)
        mtx = Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rz), 4, 'Z')
        bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(gx(center[0]), center[2], center[1]), verts=bm.verts)
    return _link(name, bm, mat)


def _revolve(bm, rings, closed, caps):
    def bridge(a, b):
        if len(a) == 1 and len(b) == 1:
            return
        if len(a) == 1:
            for i in range(len(b)):
                bm.faces.new((a[0], b[i], b[(i + 1) % len(b)]))
        elif len(b) == 1:
            for i in range(len(a)):
                bm.faces.new((a[i], a[(i + 1) % len(a)], b[0]))
        else:
            n = len(a)
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((a[i], a[j], b[j], b[i]))
    for a, b in zip(rings, rings[1:]):
        bridge(a, b)
    if closed:
        bridge(rings[-1], rings[0])
    elif caps:
        if len(rings[0]) > 2:
            bm.faces.new(list(reversed(rings[0])))
        if len(rings[-1]) > 2:
            bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def lathe(name, prof, mat, segs=32, center=(0.0, 0.0), axis='f', closed=False, caps=True, phase=0.0, radial=None):
    """Solid of revolution. prof = [(f, r)] along the axis. center = (x, u) of the axis.
    axis 'f' revolves around the forward axis, 'u' around the vertical axis (prof = [(u, r)], center = (x, f)),
    'x' around the lateral axis (prof = [(x, r)], center = (u, f)). A radius of 0 makes a pole.
    radial(i, r) can perturb radii per segment (knurling, splines)."""
    bm = bmesh.new()
    rings = []
    for f, r in prof:
        if r <= 1e-7:
            if axis == 'f':
                p = (gx(center[0]), f, center[1])
            elif axis == 'u':
                p = (gx(center[0]), center[1], f)
            else:
                p = (gx(f), center[1], center[0])
            rings.append([bm.verts.new(p)])
            continue
        ring = []
        for i in range(segs):
            a = phase + 2 * math.pi * i / segs
            rr = radial(i, r) if radial else r
            ca, sa = rr * math.cos(a), rr * math.sin(a)
            if axis == 'f':
                p = (gx(center[0] + ca), f, center[1] + sa)
            elif axis == 'u':
                p = (gx(center[0] + ca), center[1] + sa, f)
            else:
                p = (gx(f), center[1] + sa, center[0] + ca)
            ring.append(bm.verts.new(p))
        rings.append(ring)
    _revolve(bm, rings, closed, caps)
    return _link(name, bm, mat)


def rod(name, p0, p1, prof, mat, segs=20, radial=None, caps=True):
    """Solid of revolution along p0 -> p1 (game x, u, f). prof = [(t, r)] with t in metres from p0."""
    P0 = Vector((gx(p0[0]), p0[2], p0[1]))
    P1 = Vector((gx(p1[0]), p1[2], p1[1]))
    d = (P1 - P0).normalized()
    ref = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    e1 = d.cross(ref).normalized()
    e2 = d.cross(e1).normalized()
    bm = bmesh.new()
    rings = []
    for t, r in prof:
        c = P0 + d * t
        if r <= 1e-7:
            rings.append([bm.verts.new(c)])
            continue
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            rr = radial(i, r) if radial else r
            ring.append(bm.verts.new(c + e1 * (rr * math.cos(a)) + e2 * (rr * math.sin(a))))
        rings.append(ring)
    _revolve(bm, rings, False, caps)
    return _link(name, bm, mat)


def cyl(name, r, f0, f1, mat, center=(0.0, 0.0), segs=24, axis='f'):
    return lathe(name, [(f0, r), (f1, r)], mat, segs=segs, center=center, axis=axis)


def ring_tube(name, r_out, r_in, f0, f1, mat, center=(0.0, 0.0), segs=32, axis='f'):
    return lathe(name, [(f0, r_in), (f0, r_out), (f1, r_out), (f1, r_in)], mat, segs=segs, center=center, axis=axis, closed=True)


def rounded_rect(w, h, r, n=4):
    """Closed (a, b) outline centred at 0 with corner radius r."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def arc(cx, cy, r, a0, a1, n=6):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


# ---------------------------------------------------------------------------------------------
# Modifiers


def _apply_all(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)


def cut(ob, *cutters, keep=False, solver='EXACT'):
    """Boolean difference of every cutter, applied immediately."""
    for c in cutters:
        m = ob.modifiers.new('cut', 'BOOLEAN')
        m.operation = 'DIFFERENCE'
        m.object = c
        m.solver = solver
        _apply_all(ob)
        _single_material(ob)
        if not keep:
            bpy.data.objects.remove(c, do_unlink=True)
    return ob


def _single_material(ob):
    """Booleans copy the cutter's (empty) slot in; every part here owns exactly one material."""
    me = ob.data
    keep = next((m for m in me.materials if m is not None), None)
    while len(me.materials):
        me.materials.pop(index=0)
    if keep is not None:
        me.materials.append(keep)
    for p in me.polygons:
        p.material_index = 0


def union(ob, *others, solver='EXACT'):
    for c in others:
        m = ob.modifiers.new('union', 'BOOLEAN')
        m.operation = 'UNION'
        m.object = c
        m.solver = solver
        _apply_all(ob)
        bpy.data.objects.remove(c, do_unlink=True)
    return ob


def join(name, *obs):
    """Join meshes into one object (keeps materials per face)."""
    obs = [o for o in obs if o is not None]
    if len(obs) == 1:
        obs[0].name = name
        return obs[0]
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, object=obs[0]):
        bpy.ops.object.join()
    obs[0].name = name
    return obs[0]


def array_cutter(name, make, count, step):
    """Build `count` copies of make(i) shifted by `step` (game x, u, f) and join them."""
    parts = []
    for i in range(count):
        o = make(i)
        o.location = (gx(step[0] * i), step[2] * i, step[1] * i)
        parts.append(o)
    for o in parts:
        _bake_transform(o)
    return join(name, *parts)


def _bake_transform(ob):
    ob.data.transform(ob.matrix_basis)
    ob.matrix_basis = Matrix.Identity(4)


def finish(ob, bevel=0.0007, segments=2, angle=32, weighted=True, smooth=True, sharp=None, edge=None):
    """Chamfered hard-surface edges with weighted normals: the look that sells machined parts.
    sharp: mark edges sharper than this many degrees (crisp shading without extra geometry).
    edge: material for the chamfers (worn bare metal)."""
    _bake_transform(ob)
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    if sharp is not None:
        ob.data.set_sharp_from_angle(angle=math.radians(sharp))
    if bevel > 0:
        m = ob.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = segments
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(angle)
        m.harden_normals = True
        m.miter_outer = 'MITER_ARC'
        m.use_clamp_overlap = True
        if edge is not None:
            ob.data.materials.append(edge)
            m.material = 1
    if weighted:
        w = ob.modifiers.new('weighted', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
        w.weight = 50
        w.mode = 'FACE_AREA'
    _apply_all(ob)
    return ob


def box_uv(ob, scale=0.25):
    """World-scale box projection: 1 UV unit = `scale` metres on every face."""
    me = ob.data
    uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if ax == 0:
                uv.data[li].uv = (v.y / scale, v.z / scale)
            elif ax == 1:
                uv.data[li].uv = (v.x / scale, v.z / scale)
            else:
                uv.data[li].uv = (v.x / scale, v.y / scale)
    return ob


def cyl_uv(ob, axis='f', scale=0.25):
    """Cylindrical projection for turned parts (1 UV unit = `scale` metres): the micro-normal and camo
    detail flows around the part instead of twisting across box-projection seams. Faces that look down
    the axis (end caps, shoulders) fall back to a planar projection."""
    me = ob.data
    uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    k = {'x': 0, 'f': 1, 'u': 2}[axis]  # Blender component of the turning axis
    a, b = [i for i in range(3) if i != k]
    rr = [math.hypot(v.co[a], v.co[b]) for v in me.vertices]
    ref = max(1e-4, sum(rr) / max(1, len(rr)))
    for poly in me.polygons:
        if abs(poly.normal[k]) > 0.7:
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (v[a] / scale, v[b] / scale)
            continue
        us = []
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            us.append(math.atan2(v[b], v[a]) * ref / scale)
        span = 2 * math.pi * ref / scale
        if max(us) - min(us) > span / 2:
            us = [x + span if x < 0 else x for x in us]
        for li, x in zip(poly.loop_indices, us):
            v = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (x, v[k] / scale)
    return ob


def merge_by_material(prefix, obs):
    """One mesh per material keeps draw calls low on phones."""
    groups = {}
    for o in obs:
        if o is None:
            continue
        key = o.data.materials[0].name if o.data.materials else 'none'
        groups.setdefault(key, []).append(o)
    out = []
    for key, items in groups.items():
        out.append(join(prefix + ' ' + key, *items))
    return out


def socket(name, x, u, f):
    e = bpy.data.objects.new(name, None)
    e.location = (gx(x), f, u)
    bpy.context.scene.collection.objects.link(e)
    return e


def export(path, objects, extras=None):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
        if extras and o.type == 'MESH':
            for k, v in extras.get(o.name, {}).items():
                o[k] = v
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_materials='EXPORT', export_extras=True,
        export_cameras=False, export_lights=False, export_animations=False, export_skins=False,
        export_morph=False)


def bounds(objects):
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in objects:
        if o.type != 'MESH':
            continue
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    # Blender (X, Y, Z) -> Babylon (gx back, Z, -Y)
    bx = sorted((MIRROR_X * lo.x, MIRROR_X * hi.x))
    return [[bx[0], lo.z, -hi.y], [bx[1], hi.z, -lo.y]]


def tri_count(objects):
    n = 0
    for o in objects:
        if o.type == 'MESH':
            for p in o.data.polygons:
                n += len(p.vertices) - 2
    return n


# ---------------------------------------------------------------------------------------------
# Ambient occlusion bake: one atlas per asset on a second UV set, saved next to the model.


def bake_ao(name, objects, path, size=1024, samples=24, distance=0.035, url=None):
    """Join `objects`, unwrap a second UV set, bake ambient occlusion into one atlas and split the
    mesh back into one object per material. Returns the split objects."""
    import numpy as np
    from PIL import Image
    whole = join(name, *objects)
    me = whole.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    ao_uv = me.uv_layers.new(name='AO')
    me.uv_layers.active = ao_uv
    for o in bpy.context.scene.objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = whole
    whole.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new(name + ' ao', size, size)
    for m in me.materials:
        if m is None:
            continue
        nt = m.node_tree
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = img
        nt.nodes.active = n
    sc = bpy.context.scene
    if sc.world is None:
        sc.world = bpy.data.worlds.new('bake world')
    sc.world.light_settings.distance = distance
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.render.bake.margin = 6
    bpy.ops.object.bake(type='AO', margin=6)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)[::-1, :, 0]
    # Lift the floor a little: deep slots read as shadow, flat faces stay clean.
    ao = np.clip(0.18 + 0.82 * px, 0, 1) ** 0.9
    Image.fromarray((ao * 255).astype(np.uint8), 'L').save(path, quality=88, method=6)
    for m in me.materials:
        if m is None:
            continue
        for n in list(m.node_tree.nodes):
            if n.type == 'TEX_IMAGE':
                m.node_tree.nodes.remove(n)
    bpy.data.images.remove(img)
    me.uv_layers.active = me.uv_layers[0]
    with bpy.context.temp_override(active_object=whole, selected_editable_objects=[whole], object=whole):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.separate(type='MATERIAL')
        bpy.ops.object.mode_set(mode='OBJECT')
    parts = [o for o in bpy.context.scene.objects if o.type == 'MESH' and (o == whole or o.name.startswith(name + '.'))]
    for o in parts:
        used = o.data.materials[o.data.polygons[0].material_index] if o.data.polygons else None
        for i in reversed(range(len(o.data.materials))):
            if o.data.materials[i] != used:
                o.data.materials.pop(index=i)
        for p in o.data.polygons:
            p.material_index = 0
        o.name = name + ' ' + (used.name if used else 'part')
        if url:
            # Exported as node extras; the runtime reads metadata.gltf.extras.hofAo for the UV2 AO map.
            o['hofAo'] = url
    return parts
