import bpy,bmesh,sys,os,math,random,json
sys.path.insert(0,os.getcwd());from geo import *
from mathutils import Vector,Matrix
random.seed(7);np.random.seed(7)
CLAY='clay' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;COL=S.collection
BOX=[]  # collision record for the game
# ---------- materials ----------
MAT={}
def nodes(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;return m,t,t.nodes['Principled BSDF']
def img(path,srgb=True):
    i=bpy.data.images.load(os.path.abspath(path),check_existing=True)
    if not srgb:i.colorspace_settings.name='Non-Color'
    return i
def tex(t,path,vec,srgb=True):
    n=t.nodes.new('ShaderNodeTexImage');n.image=img(path,srgb);n.projection='BOX';n.projection_blend=.25;t.links.new(vec,n.inputs[0]);return n.outputs[0]
def mapv(t,scale,obj=True,rnd=True):
    c=t.nodes.new('ShaderNodeTexCoord');m=t.nodes.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(scale,)*3
    t.links.new(c.outputs['Object'] if obj else c.outputs['Object'],m.inputs[0])
    if rnd:
        o=t.nodes.new('ShaderNodeObjectInfo');a=t.nodes.new('ShaderNodeVectorMath');a.operation='SCALE';a.inputs[0].default_value=(7.3,3.1,5.7);t.links.new(o.outputs['Random'],a.inputs['Scale']);t.links.new(a.outputs[0],m.inputs['Location'])
    return m.outputs[0]
def mix(t,a,b,f,mode='MIX'):
    n=t.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type=mode
    for k,v in((6,a),(7,b),(0,f)):
        if hasattr(v,'node'):t.links.new(v,n.inputs[k])
        else:n.inputs[k].default_value=(*v,1) if isinstance(v,tuple) else v
    return n.outputs[2]
def noise(t,scale,detail=6,vec=None,lo=.4,hi=.6,dist=0):
    n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Distortion'].default_value=dist
    g=t.nodes.new('ShaderNodeNewGeometry')
    t.links.new(vec if vec is not None else g.outputs['Position'],n.inputs['Vector'])
    r=t.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=lo;r.inputs[2].default_value=hi;t.links.new(n.outputs[0],r.inputs[0]);return r.outputs[0]
ROT={'beam','timber','block'}
def pbr(name,base,scale,tint=(1,1,1),bright=1,second=None,dirt=None,bump=.6,rough=None,sat=1,stain=None,rnd=True,blk=False):
    """base texture (Poly Haven, metres per tile = 1/scale), optional second one blended by noise, then dirt and stains"""
    m,t,b=nodes(name);v=mapv(t,scale,rnd=rnd)
    if name in ROT:v.node.inputs['Rotation'].default_value=(0,0,math.pi/2)
    c=tex(t,f'tex/{base}_Diffuse.jpg',v)
    h=t.nodes.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;h.inputs['Value'].default_value=bright;t.links.new(c,h.inputs['Color']);c=h.outputs[0]
    c=mix(t,c,tint,1.,'MULTIPLY')
    if second:
        n2,s2,tn,lo,hi=second;v2=mapv(t,s2,rnd=rnd);c2=mix(t,tex(t,f'tex/{n2}_Diffuse.jpg',v2),tn,1.,'MULTIPLY');c=mix(t,c,c2,noise(t,.55,7,lo=lo,hi=hi))
    if stain:c=mix(t,c,stain[0],noise(t,stain[1],8,lo=stain[2],hi=stain[3],dist=1.2),'MULTIPLY')
    if dirt:
        g=t.nodes.new('ShaderNodeNewGeometry');sx=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(g.outputs['Position'],sx.inputs[0]);r=t.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.75;r.inputs[2].default_value=0;r.inputs[4].default_value=.75;t.links.new(sx.outputs[2],r.inputs[0])
        mm=t.nodes.new('ShaderNodeMath');mm.operation='MULTIPLY';t.links.new(r.outputs[0],mm.inputs[0]);t.links.new(noise(t,1.7,6,lo=.3,hi=.62),mm.inputs[1]);c=mix(t,c,dirt,mm.outputs[0])
    t.links.new(c,b.inputs['Base Color'])
    a=t.nodes.new('ShaderNodeSeparateColor');t.links.new(tex(t,f'tex/{base}_arm.jpg',v,False),a.inputs[0])
    if rough is None:t.links.new(a.outputs[1],b.inputs['Roughness'])
    else:b.inputs['Roughness'].default_value=rough
    bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.05/ (scale*2) if not blk else .06
    t.links.new(tex(t,f'tex/{base}_Displacement.jpg',v,False),bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal']);MAT[name]=m;return m
def flat(name,col,rough=.8,metal=0,var=.25,bump=0,bs=8):
    m,t,b=nodes(name);c=mix(t,col,tuple(x*(1-var) for x in col),noise(t,2.5,8,lo=.35,hi=.65));t.links.new(c,b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if bump:
        bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.05;t.links.new(noise(t,bs,5,lo=0,hi=1),bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal'])
    MAT[name]=m;return m
DIRT=(.30,.17,.09)
pbr('roof','plaster_grey_04',.22,(1.24,.98,.76),1.1,second=('concrete_layers_02',.3,(1.05,.92,.74),.5,.6),stain=((.55,.40,.27),.42,.5,.72),bump=.8)
pbr('conc','concrete_layers_02',.3,(1.08,.98,.82),1.0,second=('worn_plaster_wall',.3,(1.15,1.02,.85),.46,.6),stain=((.62,.52,.42),.8,.5,.74),dirt=DIRT,bump=.8)
pbr('slab','plaster_grey_04',.33,(.98,.95,.88),1.0,second=('concrete_layers_02',.4,(1.1,1.02,.92),.5,.6),stain=((.6,.54,.46),1.1,.52,.74),bump=.9)
pbr('plaster','plaster_grey_04',.3,(1.02,.90,.78),1.0,second=('concrete_layers_02',.33,(1.0,.92,.8),.52,.66),stain=((.5,.42,.34),.9,.52,.74),dirt=DIRT,bump=.9)
pbr('pink','plaster_grey_04',.3,(1.05,.84,.76),1.0,second=('worn_plaster_wall',.3,(1.25,1.0,.9),.52,.68),stain=((.4,.32,.28),.8,.55,.72),dirt=DIRT,bump=.9)
pbr('block','concrete_block_wall',.42,(1,.93,.84),2.0,stain=((.6,.52,.44),.7,.5,.75),dirt=DIRT,bump=1,sat=.7,blk=True)
pbr('floor','concrete_floor_worn_001',.35,(1.25,1.0,.86),1.6,second=('concrete_debris',.5,(.5,.5,.52),.45,.62),stain=((.5,.45,.42),1.,.45,.75),bump=1)
pbr('pine','wooden_planks',.8,(1.4,1.2,.72),1.1,stain=((.62,.5,.38),1.5,.5,.8),bump=.7)
pbr('beam','brown_planks_05',.55,(.92,.70,.44),.95,stain=((.55,.42,.32),1.6,.5,.75),bump=.8)
pbr('timber','weathered_brown_planks',.6,(1.35,1.05,.8),1.2,bump=.8)
pbr('gate','wood_planks_grey',.55,(1.2,.98,.8),.95,bump=1)
pbr('redwood','wooden_planks',.45,(1.25,.42,.2),.95,stain=((.6,.45,.4),2,.5,.8),rough=.45,bump=.3)
pbr('darkred','weathered_planks',.6,(1.9,.75,.55),1.1,rough=.55,bump=.5)
pbr('rust','rusty_metal_02',.5,(.42,.33,.28),.5,rough=.7,bump=.4)
flat('ffloor',(.045,.05,.022),.95,0,.5);flat('skip',(.10,.098,.09),.55,.6,.5,.25,30);flat('steel',(.10,.075,.06),.65,.7,.4);flat('wire',(.02,.02,.02),.6)
flat('cloth',(.105,.08,.05),.95,0,.15,.6,5);flat('bag',(.34,.25,.15),.95,0,.3,.4,20);flat('blood',(.10,.006,.004),.35)
flat('barrelred',(.17,.035,.022),.6,.2,.5,.2,20)
def ground():
    m,t,b=nodes('ground');g=t.nodes.new('ShaderNodeNewGeometry')
    mp=t.nodes.new('ShaderNodeMapping');mp.vector_type='POINT';mp.inputs['Scale'].default_value=(1/160,)*3;mp.inputs['Location'].default_value=(70/160,55/160,0);t.links.new(g.outputs['Position'],mp.inputs[0])
    k=t.nodes.new('ShaderNodeTexImage');k.image=img('mask.png',False);k.extension='EXTEND';t.links.new(mp.outputs[0],k.inputs[0]);s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(k.outputs[0],s.inputs[0])
    def T(n,sc,srgb='Diffuse'):
        q=t.nodes.new('ShaderNodeMapping');q.inputs['Scale'].default_value=(sc,)*3;q.inputs['Rotation'].default_value=(0,0,sc*9);t.links.new(g.outputs['Position'],q.inputs[0]);i=t.nodes.new('ShaderNodeTexImage');i.image=img(f'tex/{n}_{srgb}.jpg',srgb=='Diffuse');t.links.new(q.outputs[0],i.inputs[0]);return i.outputs[0]
    d1=mix(t,T('dry_ground_rocks',.21),(.98,.90,.62),1.,'MULTIPLY');d2=mix(t,T('red_dirt_mud_01',.27),(.95,1.02,.80),1.,'MULTIPLY');d3=mix(t,T('dirt_floor',.17),(.84,.70,.48),1.,'MULTIPLY')
    c=mix(t,d1,d2,noise(t,.33,7,lo=.48,hi=.62));c=mix(t,c,d3,noise(t,.21,6,lo=.52,hi=.64))
    c=mix(t,c,d3,s.outputs[2]);c=mix(t,c,(.60,.55,.5),s.outputs[1],'MULTIPLY')
    hs=t.nodes.new('ShaderNodeHueSaturation');hs.inputs['Hue'].default_value=.508;hs.inputs['Saturation'].default_value=.84;hs.inputs['Value'].default_value=.92;t.links.new(c,hs.inputs['Color']);c=mix(t,hs.outputs[0],(.45,.42,.38),noise(t,9,4,lo=.6,hi=.72),'MULTIPLY');c=mix(t,c,(1.5,1.45,1.35),noise(t,14,3,lo=.66,hi=.72),'MULTIPLY')
    f=mix(t,T('forest_ground_04',.3),(.42,.42,.24),1.,'MULTIPLY');f=mix(t,f,mix(t,T('brown_mud_leaves_01',.3),(.75,.8,.5),1.,'MULTIPLY'),noise(t,.4,6,lo=.42,hi=.58));c=mix(t,c,f,s.outputs[0])
    t.links.new(c,b.inputs['Base Color']);b.inputs['Roughness'].default_value=.95
    bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=1;bp.inputs['Distance'].default_value=.13;t.links.new(mix(t,T('dry_ground_rocks',.21,'Displacement'),T('forest_ground_04',.3,'Displacement'),s.outputs[0]),bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal']);MAT['ground']=m
ground()
# ---------- geometry ----------
def obj(name,me,M=None,mat=None,bevel=.02):
    o=bpy.data.objects.new(name,me);COL.objects.link(o)
    if M is not None:o.matrix_world=M
    if mat:me.materials.append(MAT[mat])
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=2;b.limit_method='ANGLE';b.angle_limit=.7
    return o
def frame(o,ex,ez):
    ex=Vector(ex).normalized();ez=Vector(ez).normalized();ey=ez.cross(ex);M=Matrix((ex,ey,ez)).transposed().to_4x4();M.translation=Vector(o);return M
def jag(L,amp,step=.22,seed=0):
    r=random.Random(seed);out=[]
    for i,a in enumerate(L):
        b=L[(i+1)%len(L)];out.append((a[0],a[1]))
        if len(a)>2 and a[2]:
            d=math.dist(a[:2],b[:2]);n=max(1,int(d/step));nx,ny=-(b[1]-a[1])/max(d,1e-6),(b[0]-a[0])/max(d,1e-6)
            for k in range(1,n):
                j=(r.random()-.5)*2*amp;u=(k+(r.random()-.5)*.5)/n;out.append((a[0]+(b[0]-a[0])*u+nx*j,a[1]+(b[1]-a[1])*u+ny*j))
    return out
def prism(name,loop,M,th,mat,holes=(),bevel=.02,center=False):
    """2D outline (3rd value 1 = broken edge after this point) in frame M, made th thick along local z"""
    bm=bmesh.new();loops=[loop,*holes];rings=[]
    z0,z1=(-th/2,th/2) if center else (-th,0)
    E=[]
    for L in loops:
        vs=[bm.verts.new((x,y,z1)) for x,y in L];E+=[bm.edges.new((vs[i],vs[(i+1)%len(vs)])) for i in range(len(vs))];rings.append(vs)
    r=bmesh.ops.triangle_fill(bm,use_beauty=True,use_dissolve=False,edges=E,normal=(0,0,1));top=[f for f in r['geom'] if isinstance(f,bmesh.types.BMFace)]
    low={}
    for vs in rings:
        for v in vs:low[v]=bm.verts.new((v.co.x,v.co.y,z0))
    for f in top:
        if f.normal.z<0:f.normal_flip()
        bm.faces.new([low[v] for v in reversed(f.verts)])
    for vs in rings:
        for i in range(len(vs)):
            a,b=vs[i],vs[(i+1)%len(vs)];bm.faces.new((a,b,low[b],low[a]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.dissolve_limit(bm,angle_limit=.01,verts=bm.verts,edges=bm.edges);me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();return obj(name,me,M,mat,bevel)
def slab(name,poly,z,th,mat='roof',holes=(),amp=.07,c=1,px=True,rec=True):
    P=[((*G(p[0],p[1],z,c)[:2],*p[2:]) if px else p) for p in poly];H=[jag([((*G(q[0],q[1],z,c)[:2],*q[2:]) if px else q) for q in h],amp,seed=3) for h in holes]
    L=jag(P,amp,seed=len(name))
    x=[p[0] for p in L];y=[p[1] for p in L];BOX.append((name,'slab',min(x),max(x),min(y),max(y),z-th,z))
    cx,cy=sum(x)/len(x),sum(y)/len(y)
    return prism(name,[(a-cx,b-cy) for a,b in L],Matrix.Translation((cx,cy,z)),th,mat,[[(a-cx,b-cy) for a,b in h] for h in H])
def wall(name,p0,p1,h,mat='conc',th=.3,holes=(),top=None,z0=0,amp=.05,lip=0):
    """wall on the line p0-p1. top = profile [(distance,height,broken)], holes = [(x0,x1,z0,z1)]"""
    p0,p1=np.array(p0[:2],float),np.array(p1[:2],float);n=np.linalg.norm(p1-p0);e=(p1-p0)/n
    L=[(n,z0),*reversed([(a,b) for a,b in jag([(t,z,k) for t,z,k in top]+[(1e9,0)],amp,seed=len(name))][:-1])] if top else [(n,z0),(n,h),(0,h)]
    zb=z0-.3 if any(q[2]<=z0 for q in holes) and z0==0 else z0
    L=[(0,zb),(n,zb)]+L[1:] if zb!=z0 else [(0,z0)]+L
    L=[(max(0,min(n,a)),b) for a,b in L];q=[L[0]]
    for a in L[1:]:
        if math.dist(a,q[-1])>.015:q.append(a)
    M=frame((p0[0],p0[1],0),(e[0],e[1],0),(e[1],-e[0],0))
    H=[[(a,c),(b,c),(b,d),(a,d)] for a,b,c,d in holes]
    BOX.append((name,'wall',*p0,*p1,th,max(b for a,b in q),[tuple(x) for x in holes],z0))
    return prism(name,q,M,th,mat,H,center=True)
def trace(name,p0,p1,pts,mat='block',th=.3,z0=3.,c=1,amp=.05,holes=()):
    """standing broken wall whose outline is traced on the picture"""
    p0,p1=np.array(p0[:2],float),np.array(p1[:2],float);e=(p1-p0)/np.linalg.norm(p1-p0)
    L=[]
    for p in pts:
        if p[0]=='t':L.append((p[1],p[2],*(p[3:] or (0,))));continue
        a,b=onwall(p[0],p[1],p0,p1,c);L.append((a,max(z0,b),*(p[2:] or (0,))))
    L[-1]=(*L[-1][:2],0);L=[(L[0][0],z0-.06,0)]+L+[(L[-1][0],z0-.06,0)]
    L=[p for i,p in enumerate(L) if i==0 or math.dist(p[:2],L[i-1][:2])>.02]
    M=frame((p0[0],p0[1],0),(e[0],e[1],0),(e[1],-e[0],0));L=jag(L,amp,seed=len(name)*7)
    BOX.append((name,'trace',*(p0+e*min(a for a,b in L)),*(p0+e*max(a for a,b in L)),th,max(b for a,b in L),[],z0))
    return prism(name,L,M,th,mat,[[(a,c_),(b,c_),(b,d),(a,d)] for a,b,c_,d in holes],center=True)
def box(name,x,y,z,sx,sy,sz,mat,yaw=0,M=None,bevel=.015,rec=True):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(sx,sy,sz),verts=bm.verts);me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
    T=Matrix.Translation((x,y,z+sz/2))@Matrix.Rotation(yaw,4,'Z')
    if rec and M is None:BOX.append((name,'box',x,y,z,sx,sy,sz,yaw))
    return obj(name,me,(M@T) if M else T,mat,bevel)
def plank(a,b,w,t,mat='beam',up=(0,0,1)):
    a,b=Vector(a),Vector(b);d=b-a;n=Vector(up)-d.normalized()*Vector(up).dot(d.normalized());M=frame((a+b)/2,d,n);me=bpy.data.meshes.new('plank');bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(d.length,w,t),verts=bm.verts);bm.to_mesh(me);bm.free();return obj('plank',me,M,mat,.008)
def plate(name,pts,th,mat='slab',amp=.05,broken=1):
    """flat broken concrete plate through 3D points (best-fit plane)"""
    P=np.array(pts,float);c=P.mean(0);n=np.linalg.svd(P-c)[2][2];n=n if n[2]>0 else -n;ex=P[1]-P[0];ex-=n*(ex@n);ex/=np.linalg.norm(ex);ey=np.cross(n,ex)
    L=jag([((p-c)@ex,(p-c)@ey,broken) for p in P],amp,.3,seed=int(abs(c[0]*31+c[1]*7)))
    return prism(name,L,frame(c,ex,n),th,mat)
def gslab(px,z=.1,th=.12,mat='slab',tilt=(0,0),c=1):
    P=[G(u,v,z,c) for u,v in px];m=np.mean(P,0);return plate('ground slab',[(p[0],p[1],z+(p[0]-m[0])*tilt[0]+(p[1]-m[1])*tilt[1]) for p in P],th,mat)
def crate(x,y,z,sx,sy,sz,yaw=0,mat='pine',tilt=None):
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(yaw,4,'Z')
    if tilt:M=M@Matrix.Rotation(tilt,4,'X')
    BOX.append(('crate','box',x,y,z,sx,sy,sz,yaw));f=.09;d=.035
    box('crate',0,0,.0,sx-2*d,sy-2*d,sz-d,mat,M=M)
    for s in(-1,1):
        for e in(-1,1):
            box('b',s*(sx/2-f/2),e*(sy/2-d/2),0,f,d,sz,mat,M=M,bevel=.006)                    # posts
            box('b',s*(sx/2-d/2),e*(sy/2-f/2-d),0,d,f,sz,mat,M=M,bevel=.006)
        for z0 in(0,sz-f-d):
            box('b',0,s*(sy/2-d/2),z0,sx-2*f,d,f,mat,M=M,bevel=.006);box('b',s*(sx/2-d/2),0,z0,d,sy-2*f-2*d,f,mat,M=M,bevel=.006)
        box('b',s*(sx/2-f/2),0,sz-d,f,sy,d,mat,M=M,bevel=.006);box('b',0,s*(sy/2-f/2),sz-d,sx-2*f,f,d,mat,M=M,bevel=.006)
# ---------- library of real models ----------
LIB={};lib=bpy.data.collections.new('LIB')
def load(name,path,groups=None,fix=None):
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=os.path.abspath(path));new=[o for o in bpy.data.objects if o not in before];bpy.context.view_layer.update()
    ms=[o for o in new if o.type=='MESH'];gs=groups(ms) if groups else {name:ms}
    for k,L in gs.items():
        c=bpy.data.collections.new(k);W=[(o,o.matrix_world.copy()) for o in L]
        pts=[w@Vector(b) for o,w in W for b in o.bound_box];lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
        ctr=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
        for o,w in W:
            n=bpy.data.objects.new(o.name,o.data);n.matrix_world=Matrix.Translation(-ctr)@w;c.objects.link(n)
        LIB[k]=(c,hi-lo)
    for o in new:bpy.data.objects.remove(o)
NN=0
def put(name,x,y,z=0,yaw=0,size=None,scale=1,tilt=(0,0),sc3=None,rec=None):
    c,d=LIB[name];s=scale
    if size:s=size/d.z
    global NN;NN+=1;e=bpy.data.objects.new(f'{NN:06d}{name}',None);e.instance_type='COLLECTION';e.instance_collection=c;COL.objects.link(e)
    e.location=(x,y,z);e.rotation_euler=(tilt[0],tilt[1],yaw);e.scale=sc3 or (s,)*3
    if rec:BOX.append((name,'box',x,y,z,d.x*e.scale[0],d.y*e.scale[1],d.z*e.scale[2],yaw))
    return e
each=lambda ms:{o.name.split('.')[0]:[o] for o in ms}
PH=lambda n:f'ph/{n}/{n}.gltf'
exec(open('scene.py').read())
exec(open('render.py').read())
