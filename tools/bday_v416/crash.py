# python crash.py <plane_v419.glb> <out.glb>   (needs bpy, numpy, Pillow, opencv): the event's own plane, shot down: burnt, one wing torn off,
# nose down and rolled over as it lies on the roof of the house by the bridge. Its pivot is where the nose went in.
import bpy,sys,math,numpy as np,cv2,mathutils
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=sys.argv[1])
ob=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in ob:print('##',o.name,len(o.data.polygons),[m.name for m in o.data.materials],[round(x,2) for x in o.dimensions],[round(x,2) for x in o.matrix_world.translation])
for i in bpy.data.images:print('##',i.name,tuple(i.size))
OUT=sys.argv[2];bpy.ops.object.select_all(action='DESELECT')
ob=[o for o in ob if o.name.split('.')[0]!='glass']
for o in ob:o.select_set(True)
bpy.context.view_layer.objects.active=ob[0];bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);bpy.ops.object.join()
o=bpy.context.view_layer.objects.active;me=o.data;r=np.random.default_rng(6)
import bmesh
b=bmesh.new();b.from_mesh(me)
left=set(b.verts);gone=[] # nobody is in it
while left:
    w=[left.pop()];k=set(w)
    while w:
        for e in w.pop().link_edges:
            for v in e.verts:
                if v in left:left.discard(v);k.add(v);w.append(v)
    c=np.array([v.co for v in k])
    if abs(c[:,0]).max()<.36 and c[:,1].min()>-.55 and c[:,1].max()<1.0 and c[:,2].min()>-.35 and c[:,2].max()>.18:gone+=k
print('## pilot',len(gone));bmesh.ops.delete(b,geom=gone,context='VERTS')
# the wing on the +x side is torn off past the engine mounting: cut along a ragged line, the rest thrown away
cut=[v for v in b.verts if v.co.x>2.35+.28*math.sin(v.co.y*5.1)+.14*math.sin(v.co.y*13+1) and v.co.y<2.6];bmesh.ops.delete(b,geom=cut,context='VERTS')
for v in b.verts:
    c=v.co;k=max(0,-c.x-2.4);c.z+=.16*k*k;c.y+=.05*k*k # the other wing bent upwards
    if c.y<-2.2:q=(-2.2-c.y);c.y+=q*.45;c.z+=.22*math.sin(c.x*7+q*3)*min(1,q)*.5;c.x+=.10*math.sin(c.z*9)*min(1,q) # the nose pushed in
b.to_mesh(me);b.free()
R=mathutils.Matrix.Rotation(math.radians(24),4,'Y')@mathutils.Matrix.Identity(4);R=mathutils.Matrix.Rotation(math.radians(38),4,'X')@R;me.transform(mathutils.Matrix.Translation((0,2.4,0)));me.transform(R)
n=sum(len(p.vertices)-2 for p in me.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,5200/n);d.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
if me.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
bpy.ops.object.shade_smooth_by_angle(angle=.7)
i=next(i for i in bpy.data.images if i.size[0]);W=1024;i.scale(W,W);a=np.array(i.pixels[:],np.float32).reshape(W,W,4)[...,:3]
nz=sum(cv2.resize(r.random((2**k,2**k)).astype(np.float32),(W,W),interpolation=cv2.INTER_CUBIC)*.5**(k-2) for k in range(2,10))/1.99;nz=np.clip((nz-.5)*2+.5,0,1)[...,None]
soot=np.clip((nz-.30)*3,0,1);bare=np.clip((.24-nz)*6,0,1);a=a*(1-.84*soot);a=a*(1-bare)+np.array([.34,.25,.19],np.float32)*bare
i.pixels=np.dstack([np.clip(a,0,1),np.ones((W,W))]).astype(np.float32).ravel();i.update()
m=bpy.data.materials.new('crash');m.use_nodes=True;N=m.node_tree.nodes;B=N['Principled BSDF'];x=N.new('ShaderNodeTexImage');f='/tmp/_crash.png';i.filepath_raw=f;i.file_format='PNG';i.save();x.image=bpy.data.images.load(f);m.node_tree.links.new(x.outputs[0],B.inputs['Base Color']);B.inputs['Roughness'].default_value=.72;B.inputs['Metallic'].default_value=.1
me.materials.clear();me.materials.append(m)
for p in me.polygons:p.material_index=0
o.name=me.name='crash';bpy.ops.object.select_all(action='DESELECT');o.select_set(True);v=np.array([q.co for q in me.vertices]);print('## box',v.min(0).round(2),v.max(0).round(2),'tris',len(me.polygons))
bpy.ops.export_scene.gltf(filepath=OUT,use_selection=True,export_image_format='WEBP',export_image_quality=80,export_apply=True,export_animations=False,export_yup=True)
