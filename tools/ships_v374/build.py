"""Harbor's ships: three CC BY models cut at the water, thinned out, one picture each.

    python build.py <dir with cargo.glb bulk.glb tug.glb>

cargo: "Cargo ship" by hungry_drifter, bulk: "Bulk Carrier - TFCC HERITAGE - IBEE Corp" by Gwenael Herve,
tug: "Rastar 3200 tugboat" by Brout (Sketchfab, CC BY 4.0).
Metres, bow towards +Z, water at y=0. Writes assets/models/ships/<id>.glb, <id>_low.glb (no picture inside) and assets/textures/ships/<id>_{2048,1024,512}.webp (512 for Low)."""
import json, math, os, struct, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageEnhance

SRC = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); M = ROOT + '/assets/models/ships/'; T = ROOT + '/assets/textures/ships/'; os.makedirs(M, exist_ok=True); os.makedirs(T, exist_ok=True)
# length in the game, keel under water (share of the hull's length), bow direction in the file, triangles near and far
SHIPS = {'cargo': (84, .040, '+x', 24000, 5200), 'bulk': (78, .050, '+y', 15000, 4800), 'tug': (22, .125, '-y', 12000, 0)}      # no far tug: Low goes without
def islands(me, want):      # loose bits with many triangles for their size (railings, bolts, hooks) go first
    bm = bmesh.new(); bm.from_mesh(me); seen = set(); parts = []
    for v in bm.verts:
        if v in seen: continue
        todo = [v]; seen.add(v); part = []
        while todo:
            a = todo.pop(); part.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); todo.append(b)
        c = np.array([a.co for a in part]); d = np.sort(np.ptp(c, 0)); fs = {f for a in part for f in a.link_faces}; parts.append((d[2] * (d[1] + .05) if want > 20000 else sum(f.calc_area() for f in fs), part, len(fs)))      # far: by real surface, so that the cables go before the crane arms
    parts.sort(key=lambda p: p[0] / p[2]); n = sum(p[2] for p in parts); out = []; most = (.012 if want > 20000 else .15) * SHIPS[name][0]      # never the hull, a crane or a piece of the house
    for area, part, k in parts:
        if n <= want: break
        if area < most: n -= k; out += part
    bmesh.ops.delete(bm, geom=out, context='VERTS'); bm.to_mesh(me); return n
def pack(path):      # normals as bytes, texture places as shorts (KHR_mesh_quantization), as tools/kits_v371/kit.py does
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]; views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
    for k, a in j['meshes'][0]['primitives'][0]['attributes'].items():
        a = j['accessors'][a]; i = a['bufferView']
        if not k.startswith(('NORMAL', 'TEXCOORD')): continue
        v = np.frombuffer(views[i], np.float32).reshape(a['count'], -1); a['normalized'] = True; a.pop('min', None); a.pop('max', None)
        if k == 'NORMAL': views[i] = np.pad(np.round(v * 127).astype(np.int8), ((0, 0), (0, 1))).tobytes(); a['componentType'] = 5120; j['bufferViews'][i]['byteStride'] = 4
        else: views[i] = np.round(v.clip(0, 1) * 65535).astype(np.uint16).tobytes(); a['componentType'] = 5123
    out = b''
    for v, d in zip(j['bufferViews'], views): out += b'\0' * (-len(out) % 4); v['byteOffset'], v['byteLength'] = len(out), len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); j['extensionsUsed'] = j['extensionsRequired'] = ['KHR_mesh_quantization']
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(t) + len(out), len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out)
for name in sys.argv[2:] or SHIPS:
    length, draft, bow, hi, lo = SHIPS[name]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{name}.glb'); bpy.context.view_layer.update()
    obs = [o for o in bpy.data.objects if o.type == 'MESH']; mats = sorted({m.name for o in obs for m in o.data.materials if m}); tile = {m: (i % 2, i // 2) for i, m in enumerate(mats)}; rows = 1 if len(mats) <= 2 else 2
    sheet = Image.new('RGB', (2048, 1024 * rows), (90, 90, 90))
    for m in mats:
        b = next(n for n in bpy.data.materials[m].node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); q = b.inputs['Base Color'].links[0].from_node; gain = np.ones(3)
        while q.type != 'TEX_IMAGE':
            for i in q.inputs:
                if i.links: nxt = i.links[0].from_node
                elif i.type == 'RGBA' and i.enabled: gain = np.array(i.default_value[:3])
            q = nxt
        im = q.image; a = np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], 4)[::-1, :, :3]; a = np.clip(a, 0, 1) * np.where(gain > 0, gain, 1) ** (1 / 2.2); x, y = tile[m]; sheet.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), (x * 1024, y * 1024)); print('  ', name, m, im.name, gain)
    for o in obs:      # every part into world space, its corner of the sheet, one material
        o.data = o.data.copy(); o.data.transform(o.matrix_world); names = [m.name if m else mats[0] for m in o.data.materials]; uv = o.data.uv_layers.active.data
        for p in o.data.polygons:
            x, y = tile[names[p.material_index]]
            for l in p.loop_indices: u = uv[l].uv; uv[l].uv = ((min(max(u.x, .002), .998) + x) / 2, 1 - (1 - min(max(u.y, .002), .998) + y) / rows)
    bm = bmesh.new()
    for o in obs: 
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(next(u for u in o.data.uv_layers if u != o.data.uv_layers.active))
        o.data.uv_layers[0].name = 'uv'; bm.from_mesh(o.data)
    for f in bm.faces: f.material_index = 0
    v = np.array([p.co for p in bm.verts]); a = 'xy'.index(bow[1]); s = 1 if bow[0] == '+' else -1; L = np.ptp(v[:, a]); k = length / L; lo3, hi3 = v.min(0), v.max(0)
    # to Blender's -Y (glTF +Z) looking bow
    turn = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ (Matrix.Rotation(-math.pi / 2 * s, 4, 'Z') if a else (Matrix.Identity(4) if s > 0 else Matrix.Rotation(math.pi, 4, 'Z')))
    bm.transform(turn @ Matrix.Scale(k, 4) @ Matrix.Translation(-Vector(((lo3[0] + hi3[0]) / 2, (lo3[1] + hi3[1]) / 2, lo3[2] + draft * L))))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -.9), plane_no=(0, 0, 1), clear_inner=True); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002)
    me = bpy.data.meshes.new(name); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); mat = bpy.data.materials.new('ship ' + name); me.materials.clear(); me.materials.append(mat)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for suffix, want in (('', hi), ('_low', lo))[:2 if lo else 1]:
        own = me.copy(); islands(own, want * (2.2 if want == hi else 1.5)); o = bpy.data.objects.new(name, own); bpy.context.scene.collection.objects.link(o); n = len(own.polygons); bpy.context.view_layer.objects.active = o; o.select_set(True)
        if n > want: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = want / n; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        o.data.shade_smooth_by_angle(angle=math.radians(40 if want == hi else 60)) if hasattr(o.data, 'shade_smooth_by_angle') else bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40 if want == hi else 60))
        bpy.ops.export_scene.gltf(filepath=M + name + suffix + '.glb', export_format='GLB', use_selection=True, export_apply=True, export_animations=False, export_materials='PLACEHOLDER', export_yup=True)
        pack(M + name + suffix + '.glb'); b = np.array([p.co for p in o.data.vertices]); print('SHIP', name + suffix, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'of', n, 'size', np.ptp(b, 0).round(1), 'bytes', os.path.getsize(M + name + suffix + '.glb')); bpy.data.objects.remove(o)
    for w in (2048, 1024, 512)[:3 if lo else 2]:
        if w == 512: sheet = ImageEnhance.Brightness(ImageEnhance.Color(sheet).enhance(.55)).enhance(.72)      # Low has no fog or wet light to take the paint down
        sheet.resize((w, w * rows // 2), Image.LANCZOS).save(f'{T}{name}_{w}.webp', quality=82, method=6)
