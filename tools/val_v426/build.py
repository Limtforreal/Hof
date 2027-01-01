"""VALK-9: the plain rifle under VENOMOUS HOLE, in the source model's own paint. "AS Val" by adrian.koziol23041999, CC BY 4.0.
It is bent onto the same outline as the wheel gun (../venom_v425/shape.py), so both share sockets, hands and reload motion.
Its reload motion and sockets are the wheel gun's (reloadFile339, catalog).
Run: <python with bpy, scipy, pillow> build.py <as_val.glb> <work folder> <the repo's assets/models/weapons>"""
import sys, os, json, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'venom_v425'))
from shape import *
from PIL import Image
from weapon import box, slab, lathe                # the wheel gun's helpers, in the picture's pixels

MATS = ('M_externals', 'M_stock', 'M_magazine')
KEEP = ('bolt_low', 'barrel_')                       # seen through the port and the silencer's mouth; the wheel gun hides them


def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def bent(src):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); bpy.context.scene.frame_set(0); bpy.context.view_layer.update(); out = {}
    go = {'tube': tube_map(), 'body': body_map(), 'grip': bend(GRIPS), 'mag': bend(MAG), 'stock': bend(STOCK)}
    drop = tuple(d for d in DROP if d not in KEEP)
    jobs = []
    for o in list(bpy.data.objects):
        mat = o.type == 'MESH' and o.data.materials and o.data.materials[0].name
        if not mat or mat not in MATS or o.name.startswith(drop): continue
        M = np.array(o.matrix_world); jobs.append((o, M))
    for o, M in jobs:
        n = o.name; me = o.data = o.data.copy(); v = np.array([M[:3, :3] @ np.array(w.co) + M[:3, 3] for w in me.vertices]); q = np.stack([(4.6 - v[:, 0]) * 200, (1.3 - v[:, 2]) * 200], 1)
        part = 'tube' if n.startswith(('silencer', 'separator', 'rear_sight', 'elevating')) else 'grip' if n.startswith('grip') else 'mag' if n.startswith('magazine_low') else 'stock' if n.startswith('stock') else 'body'
        c = go[part](q); P = np.stack([-v[:, 1] * WIDE, Y(c[:, 0]), Z(c[:, 1])], 1)
        o.parent = None; o.matrix_world = Matrix(); o.animation_data_clear()
        if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
        me.vertices.foreach_set('co', P.ravel())
        # the side the face looks to, kept: the source's own normal through the same turn
        flip = np.linalg.det(M[:3, :3]) < 0
        if flip: me.flip_normals()
        me.update(); out[n] = (part, o)
    st = [o for p, o in out.values() if p == 'stock']; tubes = max(st, key=lambda o: len(o.data.polygons)); x = [w.co.x for w in tubes.data.vertices]; mid = (min(x) + max(x)) / 2
    for o in st:
        for w in o.data.vertices: w.co.x -= mid
    for o in list(bpy.data.objects):
        if o not in [b for _, b in out.values()]: bpy.data.objects.remove(o)
    return out


def finish(o, ratio=1.):
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.object.mode_set(mode='OBJECT')
    for kind, k in (('TRIANGULATE', {}),) + ((('DECIMATE', dict(ratio=ratio)),) if ratio < 1 else ()):
        m = o.modifiers.new('m', kind)
        for a, b in k.items(): setattr(m, a, b)
        bpy.ops.object.modifier_apply(modifier='m')
    active(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); return o


def join(objs, name):
    active(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o


def atlas(work):
    """Three sheets of 1024 become one of 2048: externals, stock, magazine, and a free corner."""
    at = {'M_externals': (0, 0), 'M_stock': (1, 0), 'M_magazine': (0, 1)}; files = {}; big = {k: Image.new('RGB', (2048, 2048), c) for k, c in (('base', (20, 21, 23)), ('orm', (255, 140, 200)), ('normal', (128, 128, 255)))}
    for name, (x, y) in at.items():
        t = bpy.data.materials[name].node_tree; L = [l for l in t.links if l.from_node.type == 'TEX_IMAGE']
        pick = lambda f: next(l.from_node.image for l in L if f(l)); im = {'base': pick(lambda l: l.to_socket.name == 'Base Color'), 'normal': pick(lambda l: l.to_node.type == 'NORMAL_MAP'), 'orm': pick(lambda l: l.to_node.type == 'SEPARATE_COLOR')}
        for k, i in im.items():
            w, h = i.size; a = np.zeros(w * h * 4, np.float32); i.pixels.foreach_get(a); a = (a.reshape(h, w, 4)[::-1, :, :3].clip(0, 1) * 255 + .5).astype('u1')
            big[k].paste(Image.fromarray(a).resize((1024, 1024), Image.LANCZOS), (x * 1024, y * 1024))
    for k, s, tag in (('base', 2048, ''), ('orm', 1024, ''), ('normal', 1024, ''), ('base', 512, '_lo')): files[k + tag] = f'{work}/val_{k}{tag}.png'; big[k].resize((s, s), Image.LANCZOS).save(files[k + tag])
    return at, files


def material(t, far=False):
    m = bpy.data.materials.new('valk' + (' far' if far else '')); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(t[k], check_existing=True); n.image.colorspace_settings.name = cs; return n
    L(im('base_lo' if far else 'base', 'sRGB').outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .5; b.inputs['Metallic'].default_value = .5
    if not far: s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color').outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color').outputs[0], n.inputs[1]); L(n.outputs[0], b.inputs['Normal'])
    return m


def export(objs, path, quality=80):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=quality, export_animations=False, export_yup=True, export_attributes=False, export_vertex_color='NONE')
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); j['asset']['extras'] = {'author': 'adrian.koziol23041999 (https://sketchfab.com/adrian.koziol23041999)', 'license': 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', 'source': 'https://sketchfab.com/3d-models/as-val-19866d2cb0bb45099185c93fee408f0a', 'title': 'AS Val', 'changes': 'bent, simplified, one texture sheet'}
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); rest = b[20 + n:]; open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(t) + len(rest)) + struct.pack('<I4s', len(t), b'JSON') + t + rest)
    print(path, os.path.getsize(path), {o.name: len(o.data.polygons) for o in objs}, flush=True)


def main(src, work, out):
    os.makedirs(work, exist_ok=True); L = bent(src); at, files = atlas(work); mat = material(files)
    for _, o in L.values():
        x, y = at[o.data.materials[0].name]; uv = o.data.uv_layers.active.data; a = np.zeros(len(uv) * 2); uv.foreach_get('uv', a); a = a.reshape(-1, 2); a -= np.floor(a.reshape(-1, 3, 2).min(1) + 1e-6).repeat(3, 0) if len(a) % 3 == 0 and all(len(p.vertices) == 3 for p in o.data.polygons) else 0
        a[:, 0] = (a[:, 0] + x) / 2; a[:, 1] = 1 - ((1 - a[:, 1]) + y) / 2; uv.foreach_set('uv', a.ravel()); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers) if not u.active]; o.data.uv_layers[0].name = 'UVMap'
        o.data.materials.clear(); o.data.materials.append(mat); print(o.name, len(o.data.polygons))
    of = lambda *k: [o for n, (p, o) in L.items() if n.startswith(k)]
    bolt = of('bolt_carrier', 'bolt_low'); mag = of('magazine_low'); body = [o for _, o in L.values() if o not in bolt + mag]
    for o in body: finish(o, .36 if o.name.startswith('silencer') else .62 if len(o.data.polygons) > 900 else 1)
    # the hinge of the stock and the neck behind the silencer, which the bend pulls apart: plain steel from the sheet's free corner
    for o in (box(941, 953, 299, 350, .0125), box(951, 986, 298, 351, .0165), box(953, 980, 295.3, 299, .0095), slab([(985, 297), (1018, 297), (1018, 314), (1003, 314), (1003, 334), (1018, 334), (1018, 351), (985, 351)], .0165), lathe([(498, 2), (498, 24), (545, 24), (545, 2)], 20)):
        u = o.data.uv_layers.get('UVMap') or o.data.uv_layers.new(name='UVMap'); o.data.uv_layers.active = u
        for d in u.data: d.uv = (.75, .25)
        o.data.materials.clear(); o.data.materials.append(mat); finish(o); body.append(o)
    for o in bolt: finish(o, .5)
    for o in mag: finish(o, .6)
    res = [join(body, 'valk_body'), join(bolt, 'valk_bolt'), join(mag, 'valk_magazine')]; export(res, os.path.join(out, 'valk9_v430.glb'))
    bpy.ops.wm.save_as_mainfile(filepath=f'{work}/valk.blend')
    lod = join(res, 'valk_lod'); lod.data.materials.clear(); lod.data.materials.append(material(files, True)); finish(lod, 3000 / len(lod.data.polygons)); export([lod], os.path.join(out, 'valk9_lod.glb'))


if __name__ == '__main__': main(*sys.argv[1:])
