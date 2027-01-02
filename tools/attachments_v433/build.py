"""Attachments made from real models (v433). The sources are CC BY models from Sketchfab, listed with their authors in the game's credits;
they are not kept here: download each as <sources>/<first 8 letters of its id>/m.glb.
Each part is turned to the game's axes, sized in metres, put where the game mounts it, freed of brand names and packed small:
one 512 px set of pictures (colours at 1024 for the two long scopes). Parts that came without pictures get the game's own finishes (hof_ roles).
  muzzle: starts at the origin, runs forward   grips, bipod: hang below the rail   laser: on the right side of its rail, emitter at LASER
  magazines: top at the origin, in the envelope the game scales   optics: z 0 is the top of the rail, SIGHT is what the game aims through
Run: <venv with bpy, cv2> tools/attachments_v433/build.py <sources> [part ...]"""
import io, json, math, os, struct, sys
import bpy, cv2
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SRC = os.path.abspath(sys.argv[1]); ONLY = sys.argv[2:]
sys.argv = ['kit', 'astral']; sys.path[:0] = [os.path.join(ROOT, 'tools/kits_v371'), os.path.join(ROOT, 'tools/weapons_v370')]
import kit, hofkit as K  # noqa: E402
OUT = os.path.join(ROOT, 'assets/models/attachments/v433'); AO = 'assets/textures/attachments_v433'; TMP = kit.TMP
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))

# part: source, which way is forward and up there, metres per unit, triangles kept, picture size, objects left out, brand marks (picture, x0, y0, x1, y1)
PARTS = {
    'att_monolithic': dict(src='057037d1', fwd=X, up=Z, s=.001157, tris=2200, px=512, flat=[(0, .005, .243, .232, .336), (0, 0, .893, .09, .962)]),
    'att_muzzle_brake': dict(src='a87806f9', fwd=-Y, up=Z, s=.0094, tris=3200, px=512, only=('Object_4',), marks=[(0, .5, .01, .62, .075)]),
    'att_compensator': dict(src='e352e911', fwd=Z, up=Y, s=.00135, tris=2600, px=512),
    'att_vert_grip': dict(src='3656662c', fwd=Y, up=Z, s=1.06, tris=3000, px=512, marks=[(0, .2, .03, .26, .09), (0, .43, .195, .495, .265)]),
    'att_stubby_grip': dict(src='a3d66ae7', fwd=Y, up=Z, s=.0012, tris=2400, px=512, dark=.45),
    'att_angled_grip': dict(src='e421ac44', fwd=Y, up=Z, s=.0077, tris=2400, px=512, dark=.3),
    'att_peq_laser': dict(src='10297c09', fwd=-Y, up=Z, s=.62, tris=3600, px=512, gloss=True, dark=.5),
    'att_bipod': dict(src='daa7dd1e', fwd=-Y, up=Z, s=.93, tris=3400, roles=True),
    'att_ext_mag': dict(src='72b06590', fwd=Y, up=Z, s=1, tris=1200, only=('Object_29',), roles=True),
    'att_fast_mag': dict(src='72b06590', fwd=Y, up=Z, s=1, tris=1200, only=('Object_4', 'Object_5', 'Object_7'), roles=True),
    'att_drum_mag': dict(src='72b06590', fwd=Y, up=Z, s=.86, tris=1200, only=('Object_39', 'Object_40'), roles=True),
    # v434: magazines for the long rifles (their well scales them) and, in real size, for the shotguns. wide, deep, h: stretched to that
    'att_sn_ext': dict(src='c9c481ab', fwd=Y, up=Z, s=.53, tris=1500, only=('Object_6', 'Object_12', 'Object_14', 'Object_16'), roles=True, wide=1.25, h=.2),
    'att_sn_fast': dict(src='72b06590', fwd=Y, up=Z, s=1, tris=1200, only=('Object_23', 'Object_25'), roles=True, wide=.9, h=.15),
    'att_sn_drum': dict(src='4acf799d', fwd=Y, up=Z, s=.86, tris=1400, roles=True),
    'att_sg_box': dict(src='c9c481ab', fwd=Y, up=Z, s=.58, tris=1500, only=('Object_6', 'Object_12', 'Object_14', 'Object_16'), roles=True, wide=1.55, h=.15),
    'att_sg_drum': dict(src='c9290a0d', fwd=Y, up=Z, s=5.2, tris=2600, px=512, wide=1, deep=.72),
    # v440: for the pistols
    'att_ps_supp': dict(src='2d1724f9', fwd=Y, up=Z, s=.098, tris=2000, px=512, flat=[(0, .46, .735, 1, .845), (0, .46, .85, 1, .965), (0, .48, .184, 1, .212)]),
    'att_ps_comp': dict(src='895e01e4', fwd=-Y, up=Z, s=.030, tris=600, px=512, only=('Muzzle_LP__0',)),
    'att_ps_laser': dict(src='4df10c64', fwd=-Y, up=Z, s=.000083, tris=2000, px=512, dark=.2, disc=(.905, .665, .082)),
    'optic_ps': dict(src='5ad826e3', fwd=-X, up=Z, s=.00021, tris=2400, px=512, plain=26, only=('Cube_low_Mat_0', 'Cylinder_low_Mat_0', 'Glass_low_GlassMat_0'), glass=('GlassMat',)),
    'optic_8x': dict(src='881b1a99', fwd=-Y, up=Z, s=1, tris=9600, px=1024, drop=('reticle',), glass=('atacrGlass',), marks=[(5, .39, 0, .5, .125), (5, .76, .05, .84, .14), (5, .365, .52, .535, .7)]),
    'optic_6x': dict(src='26e4c0fa', lens=True, fwd=-X, up=Z, s=.0115, tris=8200, px=1024, marks=[(0, .5, .07, .625, .125), (0, .5, .245, .625, .3), (0, .6, .13, .645, .235), (0, .055, .265, .095, .375), (0, .135, .275, .175, .38), (0, .1, .58, .19, .62)]),
    'optic_holo': dict(src='45e4fcdf', fwd=Y, up=Z, s=.1, tris=6200, px=512, drop=('1.004_Sight',), glass=('Holo',), marks=[(0, .355, .15, .435, .225), (0, .115, .275, .185, .35), (0, .015, .575, .095, .655), (0, .825, .545, .905, .615)]),
}
SIGHT = {}


def load(c):
    """The source's picture-carrying meshes as one object per material, in the game's axes (Blender x right, y forward, z up)."""
    K.reset(); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, c['src'], 'm.glb')); R = Matrix((c['fwd'].cross(c['up']), c['fwd'], c['up'])).to_4x4(); objs = []
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        w = o.matrix_world.copy(); o.parent = None; name = o.name.split('.')[0]
        if c.get('only') and name not in c['only'] or o.name.startswith(c.get('drop', '\0')): bpy.data.objects.remove(o); continue
        o.matrix_world = Matrix.Scale(c['s'], 4) @ R @ w; objs.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.make_single_user(object=True, obdata=True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return objs


def box(objs):
    P = np.array([v.co for o in objs for v in o.data.vertices]); return P.min(0), P.max(0)


def points(objs): return np.array([v.co for o in objs for v in o.data.vertices])


def move(objs, d):
    for o in objs: o.data.transform(Matrix.Translation(d)); o.data.update()


def lean(objs, most):
    n = sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in objs)
    if n <= most: return
    for o in objs:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = most / n; m.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')


def pictures(c, name):
    """{material: {base, orm, normal}} files: colours with the baked shade in them, roughness and metal, normals; brand marks filled in from around them."""
    b = open(os.path.join(SRC, c['src'], 'm.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); out = {}
    def im(t):
        if t is None: return None
        v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; at = 28 + n + v.get('byteOffset', 0); i = cv2.imdecode(np.frombuffer(b[at:at + v['byteLength']], np.uint8), cv2.IMREAD_UNCHANGED); return np.dstack([i] * 3) if i.ndim == 2 else i
    for k, m in enumerate(j['materials']):
        p = m.get('pbrMetallicRoughness', {}); g = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness'); src = j['textures'][(g['diffuseTexture'] if g else p.get('baseColorTexture') or {'index': 0})['index']]['source']
        base, orm, normal = im(g['diffuseTexture'] if g else p.get('baseColorTexture')), im(None if g else p.get('metallicRoughnessTexture')), im(m.get('normalTexture'))
        if base is None or normal is None: continue
        if g and 'specularGlossinessTexture' not in g: orm = np.full((*base.shape[:2], 3), (0, 120, 255), np.uint8)
        elif g: s = im(g['specularGlossinessTexture']); orm = np.dstack([np.where(s[..., :3].max(2) > 90, 200, 0).astype(np.uint8), 255 - (s[..., 3] if s.shape[2] > 3 else s[..., 0] * 0 + 90), np.full(s.shape[:2], 255, np.uint8)])
        L = [cv2.resize(i[..., :3], (1024, 1024 * i.shape[0] // i.shape[1])) for i in (base, orm, normal)]; h, w = L[0].shape[:2]; mask = np.zeros((h, w), np.uint8)
        for q, x0, y0, x1, y1 in c.get('marks', ()):
            if q == src: mask[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 255
        for q, x0, y0, x1, y1 in c.get('flat', ()):   # dense lettering on a plain face: the face's own colour
            if q == src:
                for i in L: a = i[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]; a[:] = np.median(a.reshape(-1, 3), 0)
        if c.get('dark'): L[0] = np.repeat(np.clip(L[0].mean(2, keepdims=True) * c['dark'], 0, 255).astype(np.uint8), 3, 2)
        if c.get('plain'): L[0][:] = c['plain']                                                                 # one dark paint, its lettering gone
        if c.get('disc'): x, y, r = (int(v * w) for v in c['disc']); cv2.circle(L[0], (x, y), r, (58, 34, 22), -1); cv2.circle(L[1], (x, y), r, (0, 18, 255), -1)   # a lens
        if mask.any():
            # only the letters go: what is far from the area's own colour in the picture, or cut into the surface
            far = cv2.absdiff(L[0], cv2.medianBlur(L[0], 99)).max(2); cut = cv2.absdiff(L[2], cv2.medianBlur(L[2], 99)).max(2); mark = cv2.dilate(((far > 9) | (cut > 9)).astype(np.uint8) * 255, np.ones((7, 7), np.uint8)) & mask
            L = [cv2.inpaint(i, mark, 5, cv2.INPAINT_TELEA) for i in L]
        if c.get('lens'):                      # big white discs in the picture are its lenses: dark coated glass
            w0 = cv2.dilate(cv2.morphologyEx((L[0].min(2) > 150).astype(np.uint8), cv2.MORPH_OPEN, np.ones((13, 13), np.uint8)), np.ones((5, 5), np.uint8)) > 0; L[0][w0] = (38, 18, 10); L[1][w0] = (0, 14, 255)
        if m.get('occlusionTexture') and not g: L[0] = np.clip(L[0] * (.35 + .65 * L[1][..., 2:3] / 255.), 0, 255).astype(np.uint8)
        f = {}
        for kind, i in zip(('base', 'orm', 'normal'), L): f[kind] = os.path.join(TMP, '%s_%d_%s_0.png' % (name, k, kind)); q = 512 if kind != 'base' or 'mount' in m['name'] else c['px']; cv2.imwrite(f[kind], cv2.resize(i, (q * w // 1024, q * h // 1024), interpolation=cv2.INTER_AREA))
        out[m['name']] = f
    return out


def paint(name, f):
    m = bpy.data.materials.new('real ' + name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def im(k, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f[k]); n.image.colorspace_settings.name = cs; return n.outputs[0]
    L(im('base', 'sRGB'), b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); L(im('orm', 'Non-Color'), s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic'])
    n = nt.nodes.new('ShaderNodeNormalMap'); L(im('normal', 'Non-Color'), n.inputs['Color']); L(n.outputs[0], b.inputs['Normal']); return m


def glass():
    m = K.material('hof_glass lens', (.012, .016, .024), 0., .03, alpha=.2); b = m.node_tree.nodes['Principled BSDF']; b.inputs['IOR'].default_value = 1.7; b.inputs['Specular Tint'].default_value = (1., .55, .4, 1.); return m


def place(name, objs):
    """Puts the part where the game mounts it and notes what an optic is aimed through: height, rear end (game z), clear opening."""
    lo, hi = box(objs); mid = (lo + hi) / 2; k = name.split('_', 1)[1]
    if k in ('monolithic', 'muzzle_brake', 'compensator', 'ps_supp', 'ps_comp'): return move(objs, (-mid[0], -lo[1], -mid[2]))
    if k in ('vert_grip', 'stubby_grip', 'angled_grip'): return move(objs, (-mid[0], -mid[1], -hi[2] + (.0035 if k == 'angled_grip' else -.0005)))
    if k == 'bipod': return move(objs, (-mid[0], 0, -.0125))
    if k == 'ps_laser': return move(objs, (-mid[0], -mid[1], -hi[2] + .002))
    if k == 'peq_laser':                       # clamped to the side rail: its top looks away from the gun
        for o in objs: o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
        lo, hi = box(objs); return move(objs, (-lo[0], -(lo[1] + hi[1]) / 2, -hi[2] + .0135))
    if 'wide' in PARTS[name]:                  # straight ones: only their size
        c = PARTS[name]; size = hi - lo
        for o in objs:
            for v in o.data.vertices: v.co = ((v.co.x - mid[0]) * c['wide'], (v.co.y - mid[1]) * c.get('deep', 1), (v.co.z - hi[2]) * (c['h'] / size[2] if 'h' in c else 1))
        return
    if k.endswith('_mag') or k == 'sn_drum':
        P = points(objs); top = hi[2]; line = lambda a, b: (lambda q: (q[:, 1].min() + q[:, 1].max()) / 2)(P[(P[:, 2] < a) & (P[:, 2] > b)]); y0 = line(top + 1, top - .03)
        if 'drum' not in k:                    # the curve taken out of it: the gun's own magazine well gives the lean
            zs = np.linspace(top, lo[2], 9); ys = [line(z + .016, z - .016) for z in zs]; h = {'ext_mag': .2035, 'fast_mag': .1686}[k] / (top - lo[2])
            for o in objs:
                for v in o.data.vertices: v.co.y = y0 + (v.co.y - np.interp(-v.co.z, -zs, ys)) * .95 + .25 * (np.interp(-v.co.z, -zs, ys) - y0); v.co.z = top + (v.co.z - top) * h; v.co.x = mid[0] + (v.co.x - mid[0]) * .88
        return move(objs, (-mid[0], -y0, -top))
    # optics: the clamp reaches 6.4 mm below the top of the rail
    axis = {'optic_8x': .044}.get(name)
    if name == 'optic_8x': c, rear, clear = axis, box([o for o in objs if 'lens' not in o.data.materials[0].name])[0][1], .034
    elif name == 'optic_6x': P = points(objs); q = P[P[:, 1] > hi[1] - .004]; c, rear, clear = (q[:, 2].min() + q[:, 2].max()) / 2, lo[1], .030
    elif name == 'optic_ps': P = points([o for o in objs if 'lens' in o.data.materials[0].name]); c, rear, clear = (P[:, 2].min() + P[:, 2].max()) / 2, lo[1], P[:, 2].max() - P[:, 2].min()
    else: P = points([o for o in objs if 'lens' in o.data.materials[0].name]); c, rear, clear = (P[:, 2].min() + P[:, 2].max()) / 2, P[:, 1].min(), (P[:, 2].max() - P[:, 2].min())
    x = np.mean([points([o for o in objs if 'lens' in o.data.materials[0].name] or objs)[:, 0].min(), points([o for o in objs if 'lens' in o.data.materials[0].name] or objs)[:, 0].max()]) if name != 'optic_6x' else (lambda q: (q[:, 0].min() + q[:, 0].max()) / 2)(points(objs)[points(objs)[:, 1] > hi[1] - .004])
    back = {'optic_8x': .2, 'optic_6x': .125, 'optic_holo': .016, 'optic_ps': .024}[name]; d = (-x, -rear - back, -lo[2] - (.0015 if name == 'optic_ps' else .0064)); move(objs, d)
    SIGHT[name] = dict(centerY=round(float(c + d[2]), 5), rearZ=.05 if name == 'optic_holo' else back, clearHeight=round(float(clear), 5))


ROLE = {'mag_body': 'steel alloy', 'polymer_black': 'mag', 'polymer': 'mag', 'floorplate': 'steel', 'spring': 'accent', 'Harris_Bipod_1_Material_1': 'frame', 'Harris_Bipod_1_Material_2': 'steel', 'Harris_Bipod_1_Material_3': 'accent', 'Harris_Bipod_1_Material_4': 'rubber', 'M24A2_1_Material_1': 'steel leg', 'Mag_Main': 'mag', 'Mag_Grip': 'rubber', 'Mag_Window': 'steel', 'material': 'rubber'}


def build(name):
    c = PARTS[name]; objs = load(c); lens = glass() if c.get('glass') or name[:3] == 'opt' else None; f = {} if c.get('roles') else pictures(c, name); mats = {}
    for o in objs:
        n = o.data.materials[0].name; see = o.name.startswith(c.get('glass', '\0')) or n in c.get('glass', ())
        if c.get('roles'): r = 'hof_' + ROLE[n]; mats[r] = mats.get(r) or K.material(r, {'hof_mag': (.04, .042, .045), 'hof_steel alloy': (.2, .205, .215), 'hof_steel leg': (.16, .165, .17), 'hof_accent': (.74, .39, .17), 'hof_rubber': (.022, .023, .025)}.get(r, (.035, .036, .039)), .5, .4)
        else: r = 'glass' if see else n; mats[r] = mats.get(r) or (lens if see else paint(n, f[n]))
        o.data.materials.clear(); o.data.materials.append(mats[r])
        for a in [a for a in o.data.attributes if a.domain == 'CORNER' and a.data_type in ('BYTE_COLOR', 'FLOAT_COLOR')]: o.data.attributes.remove(a)
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
        if not c.get('roles'): o.data.uv_layers[0].name = 'UVMap'
    place(name, objs); lean([o for o in objs if o.data.materials[0] is not lens], c['tris'])
    path = os.path.join(OUT, name + '.glb')
    if c.get('roles'):
        os.makedirs(os.path.join(ROOT, AO), exist_ok=True); url = AO + '/' + name + '_ao.webp'
        for o in objs: bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32)); K.box_uv(o)
        shown = K.bake_ao(name, objs, os.path.join(ROOT, url), size=256, samples=16, distance=.012, url=url); K.export(path, shown); kit.pack(path)
    else:
        if name == 'optic_holo':               # the game's own reticle, hung in the new window
            g = SIGHT[name]; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets/models/attachments/hell/optic_holo.glb'))
            for o in set(bpy.data.objects) - before:
                if o.type == 'MESH' and 'emit' in o.data.materials[0].name: o.parent = None; o.matrix_world = Matrix(); P = points([o]); m = (P.min(0) + P.max(0)) / 2; o.data.transform(Matrix.Translation((-m[0], -.006 - m[1], g['centerY'] - m[2]))); objs.append(o)
                else: bpy.data.objects.remove(o)
        by = {}
        for o in objs: by.setdefault(o.data.materials[0].name, []).append(o)
        shown = []
        for k, L in by.items():
            bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]
            if len(L) > 1: bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active; o.name = o.data.name = name + ' ' + k; shown.append(o)
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in shown]
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=82, export_animations=False, export_yup=True, export_extras=False); kit.pack(path)
    lo, hi = box(shown); print('##', name, os.path.getsize(path), sum(len(o.data.polygons) for o in shown), 'box x %.4f %.4f  y %.4f %.4f  z %.4f %.4f' % (lo[0], hi[0], lo[2], hi[2], -hi[1], -lo[1]), SIGHT.get(name, ''), flush=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for p in ONLY or PARTS: build(p)
