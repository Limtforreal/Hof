import bpy,bmesh,collections
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='./assets/models/operators/hof_operator_v320.glb')
o=bpy.data.objects['hof_operator_lowpoly'];me=o.data;mw=o.matrix_world
bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table()
lay=bm.loops.layers.color.get('Color')
kit=[f for f in bm.faces if f.material_index==1];seen=set();islands=[]
for f in kit:
    if f.index in seen:continue
    st=[f];seen.add(f.index);isl=[]
    while st:
        g=st.pop();isl.append(g)
        for e in g.edges:
            for h in e.link_faces:
                if h.material_index==1 and h.index not in seen:seen.add(h.index);st.append(h)
    islands.append(isl)
def srgb(h):h=h.lstrip('#');return [ (int(h[i:i+2],16)/255) for i in (0,2,4)]
def lin(c):return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
PAL={'helmet':'#2b2d31','helmetAcc':'#3c4535','vest':'#3a3f36','pouch':'#424a3c','belt':'#2e322b','knee':'#40473a','glove':'#2f3330','boot':'#26272a','holster':'#383e33','mask':'#141516'}
stats=collections.Counter()
for isl in islands:
    vs=[mw@v.co for f in isl for v in f.verts];n=len(vs)
    cx=sum(v.x for v in vs)/n;cz=sum(v.z for v in vs)/n;cy=sum(v.y for v in vs)/n
    xs=[v.x for v in vs];zs=[v.z for v in vs];w=max(xs)-min(xs);h=max(zs)-min(zs)
    old=isl[0].loops[0][lay]
    lum=sum(old[:3])/3
    if abs(cx)>.62:part='glove'
    elif cz<.16:part='boot'
    elif cz>1.6:part='helmet' if (cz>1.70 or w>.20) else 'mask'
    elif .40<cz<.66 and abs(cx)<.3:part='knee'
    elif .66<=cz<1.0 and abs(cx)>.13 and h<.35:part='holster' if cz<.9 else 'pouch'
    elif .88<=cz<1.02:part='belt'
    elif 1.0<=cz<1.5 and abs(cx)<.32:part='pouch' if (h<.25 and n<400) else 'vest'
    else:part=None
    if part is None:continue
    if lum>.2:continue  # keep skin / eyes / lights
    c=lin(srgb(PAL[part]))
    stats[part]+=len(isl)
    for f in isl:
        for l in f.loops:l[lay]=(c[0],c[1],c[2],1.0)
bm.to_mesh(me);me.update();print(dict(stats),len(islands))
# uniform tile colour: white so the camo texture reads as-is
u=bpy.data.materials['OP_Uniform'];bsdf=u.node_tree.nodes['Principled BSDF'];bsdf.inputs['Base Color'].default_value=(.05,.052,.058,1)
bpy.ops.export_scene.gltf(filepath='./assets/models/operators/hof_operator_v380.glb',export_format='GLB',export_animations=True,export_skins=True,export_apply=False,export_yup=True,export_texcoords=True,export_normals=True,export_attributes=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
