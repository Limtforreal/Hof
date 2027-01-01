# python models.py <folder with <name>/m.glb as downloaded from Sketchfab> <out folder> [name ...]   (needs bpy, numpy, Pillow, opencv)
# The war machines of the B-Day map, all CC BY 4.0 (names and links in the game's credits): real size, one picture sheet each, fewer triangles,
# front towards +x in the game, floor at y 0. National marks, plates and maker's badges are painted out: the map is nobody's real battle.
import bpy,sys,math,json,struct,io,os,numpy as np,cv2
from PIL import Image
SRC,OUT=sys.argv[1:3];os.makedirs(OUT,exist_ok=True)
# turn: degrees round the up axis so that the front looks to -x in Blender; size: metres (axis after the turn); tris; marks: per picture, (box, 'fill' or the shift of the patch copied over it)
M=dict(
 lcvp=dict(turn=90,size=(0,12.6),tris=6500,floor=.42,marks={0:[((680,60,745,180),'fill'),((585,395,612,500),'fill'),((575,790,665,835),'fill')]},grid=[[0]],flat={1:(.05,.05,.05),2:(.25,.16,.16),3:(.3,.3,.22)}),
 hedgehog=dict(turn=0,size=(2,1.35),tris=700,marks={},grid=[[0]]),
 flak=dict(turn=180,size=(0,6.6),tris=5200,marks={},grid=[[0]]),
 halftrack=dict(turn=90,size=(0,5.5),tris=6500,marks={2:[((538,320,596,378),(70,-40)),((154,900,202,956),(-60,-70)),((930,948,968,1008),(-0,-70)),((132,480,212,520),(0,60)),((372,905,450,1015),(-60,-60))]},grid=[[2,2],[2,2]],small={0:'i',1:'i',3:'i'}),
 sherman=dict(turn=90,size=(0,5.7),tris=6800,marks={},grid=[[0]]),
 wreck=dict(turn=90,size=(0,4.9),squash=(1,1.06,1.07),tris=6000,marks={0:[((955,0,1024,182),(-80,0))]},grid=[[0]],burn=True), # a long car of the time, shortened a little
 opel=dict(turn=-90,size=(0,5.6),tris=4200,marks={0:[((516,930,556,972),'fill'),((916,916,956,958),'fill'),((572,373,592,416),'fill'),((760,974,786,1010),'fill')]},grid=[[0]],small={1:'i',2:'i'}),
 searchlight=dict(turn=0,size=(2,2.7),tris=4200,marks={},grid=[[1]],flat={0:(.10,.12,.09),2:(.12,.12,.11),3:(.03,.03,.03),4:(.10,.13,.15),5:(.55,.55,.5)}))
def pictures(path):
    b=open(path,'rb').read();L=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+L]);B=b[28+L:];im=[]
    for t in g.get('images',[]):v=g['bufferViews'][t['bufferView']];o=v.get('byteOffset',0);im.append(np.array(Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB').resize((1024,1024),Image.LANCZOS)))
    out=[];global GLASS;t=g['textures'][g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] if g['materials'][0].get('pbrMetallicRoughness',{}).get('baseColorTexture') else None;v=g['bufferViews'][g['images'][t]['bufferView']] if t is not None else None;GLASS=np.array(Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGBA').resize((1024,1024)))[...,3]<200 if v else None
    for m in g['materials']:
        p=m.get('pbrMetallicRoughness',{});tx=lambda t:im[g['textures'][t['index']]['source']].copy() if t else None;f=p.get('baseColorFactor') or [1,1,1,1];rf,mf=p.get('roughnessFactor',1),p.get('metallicFactor',1)
        a=tx(p.get('baseColorTexture'));mr=tx(p.get('metallicRoughnessTexture'));n=tx(m.get('normalTexture'));ao=tx(m.get('occlusionTexture'))
        if a is None:a=np.full((1024,1024,3),(np.array(f[:3])**(1/2.2)*255).astype(np.uint8),np.uint8)
        q=np.zeros((1024,1024,3),np.uint8);q[...,0]=ao[...,0] if ao is not None else 255;q[...,1]=np.clip((mr[...,1] if mr is not None else 255)*(rf if rf is not None else 1),40,255);q[...,2]=(mr[...,2] if mr is not None else 255)*(mf if mf is not None else 1)*.6
        out.append([m['name'],a,q,n if n is not None else np.full((1024,1024,3),(128,128,255),np.uint8)])
    return out
def clean(a,marks):
    for (x0,y0,x1,y1),how in marks:
        k=np.zeros(a.shape[:2],np.uint8);k[y0:y1,x0:x1]=255
        if how=='fill':
            r=a[y0-8:y1+8,x0-8:x1+8];g=cv2.cvtColor(r,cv2.COLOR_RGB2GRAY).astype(int);md=np.median(g);s=((abs(g-md)>9)*255).astype(np.uint8);s=cv2.dilate(s,np.ones((5,5),np.uint8));k[:]=0;k[y0-8:y1+8,x0-8:x1+8]=s;q=np.zeros_like(k);q[y0:y1,x0:x1]=255;k&=q;a=cv2.inpaint(a,k,4,cv2.INPAINT_TELEA)
        else:
            dx,dy=how;b=np.roll(a,(-dy,-dx),(0,1));w=cv2.GaussianBlur(k,(0,0),3)[...,None]/255.;w=np.maximum(w,k[...,None]/255.);a=(a*(1-w)+b*w).astype(np.uint8)
    return a
for name in sys.argv[3:] or M:
    S=M[name];bpy.ops.wm.read_factory_settings(use_empty=True);path=f'{SRC}/{name}/m.glb';bpy.ops.import_scene.gltf(filepath=path);pic=pictures(path)
    ob=[o for o in bpy.context.scene.objects if o.type=='MESH']
    for o in ob:o.data=o.data.copy()
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob:o.select_set(True)
    bpy.context.view_layer.objects.active=ob[0];bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if len(ob)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;me=o.data
    v=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);t=math.radians(S['turn']);v=v@np.array([[math.cos(t),math.sin(t),0],[-math.sin(t),math.cos(t),0],[0,0,1]])
    ax,L=S['size'];v*=L/(v[:,ax].max()-v[:,ax].min());v*=S.get('squash',1);v-=[(v[:,0].max()+v[:,0].min())/2,(v[:,1].max()+v[:,1].min())/2,v[:,2].min()+S.get('floor',0)];me.vertices.foreach_set('co',v.ravel());me.update()
    print('##',name,'size',(v.max(0)-v.min(0)).round(2),'tris',sum(len(p.vertices)-2 for p in me.polygons))
    # one sheet: the main picture, the small ones and flat colours in a strip on the right
    names=[p[0] for p in pic];main=S['grid'][0][0];small=[i for i in range(len(pic)) if i!=main and any(s.material and s.material.name.split('.0')[0].startswith(names[i].split('.0')[0]) for s in o.material_slots)]
    W=1024;strip=W//4 if small else 0;mw=W-strip;sheet=[np.zeros((W,W,3),np.uint8) for _ in range(3)];pic[main][1]=clean(pic[main][1],S['marks'].get(main,[]))
    rs=lambda a,w,h:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA)
    for k in range(3):sheet[k][:,:mw]=rs(pic[main][k+1],mw,W)
    if S.get('burn'): # burnt out: bare rusting steel, soot over the cabin and the bonnet
        g=np.random.default_rng(4);nz=sum(cv2.resize(g.random((2**k,2**k)).astype(np.float32),(W,W),interpolation=cv2.INTER_CUBIC)*.5**(k-2) for k in range(2,10))/1.99
        a=sheet[0].astype(np.float32)/255;l=a.mean(2,keepdims=True);nz=np.clip((nz-.5)*1.9+.5,0,1);fine=np.clip(.5+(np.roll(nz,300,1)[::-1].T-.5)*1.6,0,1)[...,None];rust=np.clip((nz-.34)*4,0,1)[...,None];soot=np.clip((.52-nz[::-1])*5,0,1)[...,None];a=l*.75+.04+(a-l)*.3
        a=a*(1-rust*.75)+(np.array([.40,.235,.15])*(.35+l*.5+fine*.75))*rust*.75;a*=1-.62*soot;a[GLASS]=.035;sheet[0]=(np.clip(a,0,1)*255).astype(np.uint8);sheet[1][...,1]=np.maximum(sheet[1][...,1],165);sheet[1][...,2]=0
    cell={main:(0,0,mw/W,1)};h=W//max(4,len(small)) if small else 0
    for j,i in enumerate(small):
        f=S.get('flat',{}).get(i);a=pic[i][1] if f is None else np.full((8,8,3),(np.array(f)**(1/2.2)*255).astype(np.uint8),np.uint8)
        same=[m for m in cell if m!=i and pic[m][1] is not None and np.array_equal(pic[m][1],pic[i][1])]
        if same and f is None and main in same:cell[i]=cell[main];continue
        sheet[0][j*h:(j+1)*h,mw:]=rs(a,strip,h)
        for k in(1,2):sheet[k][j*h:(j+1)*h,mw:]=rs(pic[i][k+1],strip,h)
        e=.012;cell[i]=(mw/W+e,j*h/W+e,strip/W-2*e,h/W-2*e)
    if name=='halftrack' :cell[names.index('WheelsAndSuspension1Mtl')]=cell[main]
    uv=me.uv_layers.active.data;u=np.empty(len(uv)*2);uv.foreach_get('uv',u);u=u.reshape(-1,2);slot=[next((i for i,n in enumerate(names) if s.material and s.material.name==n),main) for s in o.material_slots]
    for p in me.polygons:
        i=slot[p.material_index];x,y,w,q=cell[i];r=range(p.loop_start,p.loop_start+p.loop_total);z=u[r];z=z-np.floor(z.mean(0)) if i!=main else z-np.floor(z.mean(0)+1e-6);z=np.clip(z,0,1) if i!=main else z
        u[r]=np.stack([x+z[:,0]*w,1-(y+(1-z[:,1])*q)],1)
    uv.foreach_set('uv',u.ravel())
    for l in [l for l in me.uv_layers if not l.active]:me.uv_layers.remove(l)
    n=sum(len(p.vertices)-2 for p in me.polygons)
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;bs=N['Principled BSDF'];ln=m.node_tree.links
    tex=[]
    for k,(tag,q) in enumerate((('',84),('_orm',80),('_n',84))):
        f=f'/tmp/_{name}{tag}.png';r=16 if sheet[k].reshape(-1,3).std(0).max()<1.5 else 512 if k or name=='hedgehog' else 1024;Image.fromarray(rs(sheet[k],r,r)).save(f);x=N.new('ShaderNodeTexImage');x.image=bpy.data.images.load(f);x.image.colorspace_settings.name='sRGB' if k==0 else 'Non-Color';tex.append(x)
    ln.new(tex[0].outputs[0],bs.inputs['Base Color']);sp=N.new('ShaderNodeSeparateColor');ln.new(tex[1].outputs[0],sp.inputs[0]);ln.new(sp.outputs[1],bs.inputs['Roughness']);ln.new(sp.outputs[2],bs.inputs['Metallic']);nm=N.new('ShaderNodeNormalMap');ln.new(tex[2].outputs[0],nm.inputs[1]);ln.new(nm.outputs[0],bs.inputs['Normal'])
    me.materials.clear();me.materials.append(m)
    for p in me.polygons:p.material_index=0
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0015);bpy.ops.object.mode_set(mode='OBJECT')
    if n>S['tris']:
        d=o.modifiers.new('d','DECIMATE');d.ratio=S['tris']/n;d.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
    if me.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=.7);o.name=me.name=name
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}_v{423 if name=="wreck" else 416}.glb',use_selection=True,export_image_format='WEBP',export_image_quality=80,export_apply=True,export_animations=False,export_yup=True)
    print(name,n,'->',sum(len(p.vertices)-2 for p in me.polygons),os.path.getsize(f'{OUT}/{name}_v{423 if name=="wreck" else 416}.glb'))
