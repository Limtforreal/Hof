# python bake.py <map> <spp> [groundRes] : path-traced irradiance volume + ground map, one npz per light group
import bpy,sys,json,os,time,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
name,spp=sys.argv[1],int(sys.argv[2]);GW=int(sys.argv[3]) if len(sys.argv)>3 else 1024
D=os.getcwd()+'/';meta=json.load(open(D+name+'.json'));alb=json.load(open(D+name+'.mats.json'));cfg=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/'+name+'.lights.json'))
NX,NZ,NY,CELL,Y0=152,128,15,.5,.25;t0=time.time();log=lambda *a:print(f'[{time.time()-t0:.0f}s]',*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=spp;C.use_denoising=False;C.max_bounces=5;C.diffuse_bounces=4;C.glossy_bounces=0;C.transparent_max_bounces=6;C.sample_clamp_indirect=4;C.use_adaptive_sampling=False;S.render.threads_mode='FIXED';S.render.threads=4
raw=np.memmap(D+name+'.bin',dtype=np.uint8,mode='r');o=0;mats={}
def mat(mn,g):
    k=(mn,round(g,1))
    if k in mats:return mats[k]
    a=alb[mn];m=bpy.data.materials.new(mn);m.use_nodes=True;n=m.node_tree.nodes;n.clear();L=m.node_tree.links;out=n.new('ShaderNodeOutputMaterial');d=n.new('ShaderNodeBsdfDiffuse');d.inputs[0].default_value=(*[min(.85,c*max(.35,g)*cfg.get('albedoGain',1)) for c in a['c']],1)
    if a['a']<.9:
        t=n.new('ShaderNodeBsdfTransparent');x=n.new('ShaderNodeMixShader');x.inputs[0].default_value=min(1,a['a']*1.15);L.new(t.outputs[0],x.inputs[1]);L.new(d.outputs[0],x.inputs[2]);L.new(x.outputs[0],out.inputs[0])
    else:L.new(d.outputs[0],out.inputs[0])
    mats[k]=m;return m
bv,bt,vo=[],[],0
for e in meta['meshes']:
    n=e['v']*12;P=np.frombuffer(raw[o:o+n].tobytes(),np.float32).reshape(-1,3);o+=n;n=e['i']*4;I=np.frombuffer(raw[o:o+n].tobytes(),np.uint32).reshape(-1,3);o+=n
    P=P[:,[0,2,1]];me=bpy.data.meshes.new(e['n']);me.vertices.add(len(P));me.vertices.foreach_set('co',P.ravel());me.loops.add(len(I)*3);me.loops.foreach_set('vertex_index',I.ravel().astype(np.int32));me.polygons.add(len(I));me.polygons.foreach_set('loop_start',np.arange(len(I),dtype=np.int32)*3);me.update();me.materials.append(mat(e['mat'],e['g']));ob=bpy.data.objects.new(e['n'],me);S.collection.objects.link(ob)
    if alb[e['mat']]['a']>=.9 and 'forest' not in e['n']:bv.append(P);bt.append(I.astype(np.int64)+vo);vo+=len(P)
bv=np.concatenate(bv);bt=np.concatenate(bt);tree=BVHTree.FromPolygons(bv.tolist(),bt.tolist());log('scene',len(bt),'tris')
# lights by group
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background']
if cfg.get('skyImage'):
    e=W.node_tree.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(D+cfg['skyImage']);e.image.colorspace_settings.name='Non-Color';W.node_tree.links.new(e.outputs[0],bg.inputs[0])
else:bg.inputs[0].default_value=(*cfg['sky'],1)
sd=bpy.data.lights.new('sun','SUN');sd.energy=np.pi;sd.color=cfg['sunColor'];sd.angle=.03;sun=bpy.data.objects.new('sun',sd);S.collection.objects.link(sun);d=cfg['sunDir'];sv=Vector((d[0],d[2],d[1])).normalized();sun.rotation_euler=sv.to_track_quat('-Z','Y').to_euler()
lamps=[]
for l in cfg.get('lamps',[]):
    x=bpy.data.lights.new('lamp',{'flood':'SPOT','point':'POINT'}.get(l['t'],'AREA'));x.color=l['c'];x.energy=l['w']
    if l['t']=='flood':x.spot_size=l.get('a',2.1);x.spot_blend=.8;x.shadow_soft_size=.25
    elif l['t']=='point':x.shadow_soft_size=l.get('r',.03)
    else:x.shape='RECTANGLE';x.size=l.get('sx',.35);x.size_y=l.get('sy',.2)
    b=bpy.data.objects.new('lamp',x);S.collection.objects.link(b);p=l['p'];q=l.get('d',[0,-1,0]);b.location=(p[0],p[2],p[1]);b.rotation_euler=Vector((q[0],q[2],q[1])).to_track_quat('-Z','Y').to_euler();b['g']=l.get('g','lamp');lamps.append(b)
# receivers: one tiny triangle pair per texel, invisible to every ray
def receiver(nm,co,uv,w,h):
    n=len(co)//4;me=bpy.data.meshes.new(nm);me.vertices.add(n*4);me.vertices.foreach_set('co',co.astype(np.float32).ravel());me.loops.add(n*4);me.loops.foreach_set('vertex_index',np.arange(n*4,dtype=np.int32));me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(n,dtype=np.int32)*4);me.update();u=me.uv_layers.new(name='u');u.data.foreach_set('uv',uv.astype(np.float32).ravel())
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree.nodes.new('ShaderNodeTexImage');im=bpy.data.images.new(nm,w,h,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';t.image=im;m.node_tree.nodes.active=t;b=m.node_tree.nodes['Principled BSDF'];m.node_tree.nodes.remove(b);df=m.node_tree.nodes.new('ShaderNodeBsdfDiffuse');df.inputs[0].default_value=(1,1,1,1);m.node_tree.links.new(df.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]);me.materials.append(m)
    ob=bpy.data.objects.new(nm,me);S.collection.objects.link(ob)
    for k in ('camera','diffuse','glossy','transmission','volume_scatter','shadow'):setattr(ob,'visible_'+k,False)
    return ob,im
gx,gy,gz=np.meshgrid(-38+(np.arange(NX)+.5)*CELL,Y0+np.arange(NY)*CELL,-32+(np.arange(NZ)+.5)*CELL,indexing='ij')
pos=np.stack([gx,gz,gy],-1).transpose(1,2,0,3).reshape(-1,3) # y,z,x order, blender axes
W2,H2=NX*NY,NZ;iy,iz,ix=np.meshgrid(np.arange(NY),np.arange(NZ),np.arange(NX),indexing='ij');px=(iy*NX+ix).ravel();py=iz.ravel()
def quads(pos,n,px,py,w,h,s=.004):
    n=np.array(n,float);a=np.array([1.,0,0]) if abs(n[0])<.9 else np.array([0,1.,0]);t=np.cross(a,n);t/=np.linalg.norm(t);b=np.cross(n,t);c=[(-1,-1),(1,-1),(1,1),(-1,1)]
    co=np.stack([pos+s*(u*t+v*b) for u,v in c],1).reshape(-1,3);uv=np.stack([np.stack([(px+.5+u*.52)/w,(py+.5+v*.52)/h],-1) for u,v in c],1).reshape(-1,2);return co,uv
DIR=[(1,0,0),(-1,0,0),(0,0,1),(0,0,-1),(0,1,0),(0,-1,0)] # game +x -x +y -y +z -z in blender axes
if not os.path.exists(D+name+'.inside.npy'):
    dirs=[Vector(v).normalized() for v in [(1,.13,.1),(-1,.11,.07),(.1,1,.12),(.09,-1,.1),(.05,.1,1),(.13,.07,-1),(.7,.7,.3),(-.7,-.6,.3)]];ins=np.zeros(len(pos),bool)
    for i,p in enumerate(pos):
        v=Vector(p);b=0
        for r in dirs:
            h=tree.ray_cast(v,r)
            if h[0] is not None and h[1].dot(r)>0:b+=1
        ins[i]=b>=4
    np.save(D+name+'.inside.npy',ins);log('inside',ins.mean())
ob=im=None
def bake(kinds):
    S.render.bake.use_pass_direct='D' in kinds;S.render.bake.use_pass_indirect='I' in kinds;S.render.bake.use_pass_color=False;S.render.bake.margin=0;S.render.bake.use_clear=True
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.bake(type='DIFFUSE');a=np.empty(im.size[0]*im.size[1]*im.channels,np.float32);im.pixels.foreach_get(a);return a.reshape(im.size[1],im.size[0],-1)[...,:3].astype(np.float16)
skyS=bg.inputs[1]
def group(g):
    skyS.default_value=1. if g=='sky' else 0.;sun.hide_render=not g.startswith('sun')
    for l in lamps:l.hide_render=g!=l['g']
groups=[('sky','DI'),('sun','I')]+[(g,'DI') for g in ('lamp','glow') if any(l['g']==g for l in lamps)];out={}
for di,dv in enumerate(DIR):
    ob,im=receiver('probe',*quads(pos,dv,px,py,W2,H2),W2,H2)
    for g,k in groups:group(g);out[f'v_{g}_{di}']=bake(k)
    bpy.data.objects.remove(ob);log('dir',di)
C.samples=16;group('sun');ob,im=receiver('probe',*quads(pos,tuple(-sv),px,py,W2,H2),W2,H2);out['v_vis']=bake('D');bpy.data.objects.remove(ob)
GH=GW*64//76;C.samples=spp;u,v=np.meshgrid(np.arange(GW),np.arange(GH));gp=np.stack([-38+(u.ravel()+.5)*76/GW,-32+(v.ravel()+.5)*64/GH,np.full(u.size,.035)],-1);ob,im=receiver('ground',*quads(gp,(0,0,1),u.ravel(),v.ravel(),GW,GH,.012),GW,GH)
for g,k in groups:group(g);out[f'g_{g}']=bake(k)
group('sun');out['g_vis']=bake('D');log('ground')
np.savez(D+name+'.npz',**out);log('done')
