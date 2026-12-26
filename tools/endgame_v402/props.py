# python props.py <sketchfab dir> : the truck and the wrecks, on the ground, nose along +y, in metres, with small webp maps
import bpy,sys,os,math
from mathutils import Matrix,Vector
S=sys.argv[1];ONLY=sys.argv[2:];O=os.path.dirname(os.path.abspath(__file__))+'/../../assets/models/endgame/'
def job(src,pick,name,length,tris,turn=0,scale=None,size=1024,cut=None):
    if ONLY and name not in ONLY:return
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{S}/{src}');ms=[o for o in bpy.data.objects if o.type=='MESH']
    keep=[o for o in ms if pick(o)]
    for o in ms:
        if o not in keep:bpy.data.objects.remove(o)
    for o in keep:M=o.matrix_world.copy();o.parent=None;o.matrix_world=M
    for o in list(bpy.data.objects):
        if o.type!='MESH':bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=keep[0]
    if len(keep)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.data.transform(Matrix.Rotation(turn,4,'Z')@o.matrix_world);o.matrix_world=Matrix();n=len(o.data.polygons)
    if cut:cut(o)
    n=len(o.data.polygons)
    if n>tris:
        d=o.modifiers.new('d','DECIMATE');d.ratio=tris/n;bpy.ops.object.modifier_apply(modifier='d')
    P=[v.co for v in o.data.vertices];z=sorted(p.z for p in P);lo=Vector((min(p.x for p in P),min(p.y for p in P),z[len(z)//200]));hi=Vector((max(p.x for p in P),max(p.y for p in P),0));k=scale or length/(hi.y-lo.y)
    o.data.transform(Matrix.Scale(k,4)@Matrix.Translation(-Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))));o.name=o.data.name=name
    for i in bpy.data.images:
        if i.size[0]>size:i.scale(size,size)
    for m in o.data.materials:
        b=next((q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'),None)
        for q in m.node_tree.nodes:
            if q.type=='TEX_IMAGE' and b and not any(l.to_node==b and l.to_socket.name=='Base Color' for l in q.outputs[0].links) and q.image.size[0]>512:q.image.scale(512,512)
        if b and not b.inputs['Metallic'].links:b.inputs['Metallic'].default_value=0;b.inputs['Roughness'].default_value=max(.8,b.inputs['Roughness'].default_value)
    bpy.ops.export_scene.gltf(filepath=O+name+'.glb',export_format='GLB',export_image_format='WEBP',export_image_quality=80,export_yup=True,export_apply=True,export_animations=False)
    print(name,len(o.data.polygons),[round(v,2) for v in o.dimensions],os.path.getsize(O+name+'.glb'),flush=True)
def bury(o): # the scan stands on a plate of ground: only the wreck stays
    import bmesh;b=bmesh.new();b.from_mesh(o.data);bmesh.ops.remove_doubles(b,verts=b.verts,dist=.004)
    bmesh.ops.delete(b,geom=[f for f in b.faces if (lambda c:c.z<.16 or abs(c.x)>2.05 and c.z<.6)(f.calc_center_median())],context='FACES')
    left=set(b.faces);bad=[]
    while left:
        g=[left.pop()]
        for f in g:
            for e in f.edges:
                for q in e.link_faces:
                    if q in left:left.discard(q);g.append(q)
        if len(g)<40:bad+=g
    bmesh.ops.delete(b,geom=bad,context='FACES');b.to_mesh(o.data);b.free()
job('truck/m.glb',lambda o:1,'truck_v402',0,4200,0,.78)
job('701066df6b914fd08318524c7ccd96a7/m.glb',lambda o:o.name.startswith('default001'),'burnt_suv_v402',4.8,3000,size=1024)
job('701066df6b914fd08318524c7ccd96a7/m.glb',lambda o:o.name.startswith('default002'),'burnt_sedan_v402',4.6,3000,size=1024)
job('6245b762214a4ee5a25b499169f384b5/m.glb',lambda o:o.name.startswith('tank'),'tank_v402',0,7000,math.pi/2,.92,1024,bury)
