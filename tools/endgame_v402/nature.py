# ground with real ruts, trees, bushes, ivy, flowers, stones
D=dict(np.load('mask.npz'));rut=D['rut'];X0m,Y0m,SZ=-70.,-55.,160.
def hill(x,y):
    d=np.hypot(x-10,(y-26));return np.maximum(0,d-62)*.24+np.where(y>60,np.maximum(0,y-60)*.05,0)
def smp(A,x,y):
    n=A.shape[0];i=np.clip(((x-X0m)/SZ*n).astype(int),0,n-1);j=np.clip(((y-Y0m)/SZ*n).astype(int),0,n-1);return A[j,i]
def gridmesh(name,x0,x1,y0,y1,n,m,zf):
    xs=np.linspace(x0,x1,n);ys=np.linspace(y0,y1,m);X,Y=np.meshgrid(xs,ys);Zz=zf(X,Y);v=np.stack([X,Y,Zz],-1).reshape(-1,3)
    i=np.arange((n-1)*(m-1));r=i//(n-1);c=i%(n-1);a=r*n+c;f=np.stack([a,a+1,a+n+1,a+n],-1)
    me=bpy.data.meshes.new(name);me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype(np.float32).ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32));me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32));me.update(calc_edges=True);me.polygons.foreach_set('use_smooth',np.ones(len(f),bool));return obj(name,me,None,'ground',0)
rng=np.random.default_rng(3)
def vn(x,y,s,seed):
    r=np.random.default_rng(seed).random((256,256));u=x/s+91.3;v=y/s+47.7;i=np.floor(u).astype(int);j=np.floor(v).astype(int);a=u-i;b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);w=lambda p,q:r[p%256,q%256]
    return (w(i,j)*(1-a)+w(i+1,j)*a)*(1-b)+(w(i,j+1)*(1-a)+w(i+1,j+1)*a)*b
inn=lambda x,y:(np.clip((x+6.2)/1,0,1)*np.clip((29.4-x)/1,0,1)*np.clip((y-7.4)/1,0,1)*np.clip((49.6-y)/1,0,1))
near=lambda x,y:-.10*smp(rut,x,y)+(vn(x,y,3.4,1)-.5)*.10+(vn(x,y,.45,2)-.5)*.02+(1-inn(x,y))*(vn(x,y,7,3)-.5)*.5*np.clip(1-smp(D['road'],x,y)*1.4,0,1)
gridmesh('ground',-26,44,-14,64,1000 if not CLAY else 400,1100 if not CLAY else 440,near)
def far(x,y):
    ins=(x>-25.6)&(x<43.6)&(y>-13.6)&(y<63.6);return hill(x,y)+(vn(x,y,9,5)-.5)*.8-np.where(ins,1.5,.06)
o=gridmesh('ground far',-260,280,-150,380,360,360,far);o.data.materials.append(MAT['ffloor'])
for p in o.data.polygons:
    if not(-55<p.center.x<75 and -40<p.center.y<90):p.material_index=1
if not CLAY:
    # dark undergrowth floor reads through the forest mask (outside the mask picture = forest floor)
    load('pine','ph/pine_sapling_medium/pine_sapling_medium.gltf',each);load('fir','ph/fir_sapling_medium/fir_sapling_medium.gltf',each);load('tree','ph/tree_small_02/tree_small_02.gltf',each);load('cyp','sk/cypress/m.glb')
    for n in('shrub_01','shrub_02','shrub_03','shrub_04','grass_medium_01','weed_plant_02','dandelion_01','fern_02','namaqualand_rocks_01','rock_moss_set_01','dry_branches_medium_01'):load(n,PH(n),each)
    load('stones','sk/stones/m.glb',lambda ms:{'chunkpile':ms});load('chunks','sk/chunks/m.glb',each)
    for k in list(LIB):
        if k.startswith('Model') or k=='chunkpile':
            for o in LIB[k][0].objects:o.data.materials.clear();o.data.materials.append(MAT['slab'])
    def tune(pre,val,sat=1.,hue=.5,tr=True):
        done=set()
        for k in LIB:
            if not k.startswith(pre):continue
            for o in LIB[k][0].objects:
                for m in o.data.materials:
                    if not m or m.name in done or not m.use_nodes:continue
                    done.add(m.name);t=m.node_tree;p=next((q for q in t.nodes if q.type=='BSDF_PRINCIPLED'),None)
                    if not p:continue
                    if tr and not p.inputs['Alpha'].links:continue
                    i=p.inputs['Base Color'];h=t.nodes.new('ShaderNodeHueSaturation');h.inputs['Value'].default_value=val;h.inputs['Saturation'].default_value=sat;h.inputs['Hue'].default_value=hue
                    if i.links:t.links.new(i.links[0].from_socket,h.inputs['Color'])
                    else:h.inputs['Color'].default_value=i.default_value
                    t.links.new(h.outputs[0],i);p.inputs['Metallic'].default_value=0
                    if tr and p.inputs['Alpha'].links:p.inputs['Transmission Weight'].default_value=0;p.inputs['Subsurface Weight'].default_value=.12;p.inputs['Subsurface Scale'].default_value=.05
    tune('Barrel',.45,.85,.5,False);tune('truck',1.7,.45,.44,False);tune(('pine','fir'),3.4,1.0,.462);tune('tree',2.3,1.2,.425);tune('cyp',1.6,1.1,.41);tune(('shrub','grass','weed','dand','fern'),1.7,1.05,.475);tune('nama',.75,.3,.5,False)
    print('LIB',{k:[round(x,2) for x in v[1]] for k,v in LIB.items()})
    K=lambda s,mn=0:[k for k in LIB if k.startswith(s) and LIB[k][1].z>mn]
    pines=[k for k in K('pine_sapling_medium')+K('fir_sapling_medium') if LIB[k][1].z>1.];trees=[k for k in K('tree_small_02') if LIB[k][1].z>1.]
    RL=D['roadline'];roadpts=np.concatenate([smooth_ for smooth_ in [RL]])[:,:2]
    def ok_tree(x,y,m=1.6):
        if -10.5<x<31.5 and 3<y<53:return False
        if smp(D['road'],np.array(x),np.array(y))>.04:return False
        return True
    pts=[];cell={}
    def add(x,y,r):
        k=(int(x//4),int(y//4))
        for i in range(-2,3):
            for j in range(-2,3):
                for q in cell.get((k[0]+i,k[1]+j),()):
                    if (q[0]-x)**2+(q[1]-y)**2<r*r:return False
        cell.setdefault(k,[]).append((x,y));return True
    n=0
    for _ in range(34000):
        d=9+230*rng.random()**1.55;a=rng.random()*6.283;x=10+d*math.cos(a);y=27+d*math.sin(a)*1.1
        if not ok_tree(x,y):continue
        uv=pix((x,y,3));t=np.dot(CAM[1][0][2],np.array([x,y,3])-CAM[1][1])
        vis=(t>0 and -260<uv[0]<1600 and -260<uv[1]<1000)
        dc=math.hypot(max(0,-10-x,x-31),max(0,3-y,y-53));r=2.05 if d<75 else 3.2 if vis else 4.6
        if dc<5 and rng.random()<.45:continue
        if not add(x,y,r):continue
        k=(K('fir')if rng.random()<.72 else K('pine_s'))[int(rng.integers(3))] if rng.random()<.93 else trees[int(rng.integers(len(trees)))]
        h=rng.uniform(5.5,9.5) if rng.random()<.8 else rng.uniform(3,5.5);put(k,x,y,float(hill(x,y))-.1,rng.random()*6.283,size=h,tilt=(rng.normal(0,.04),rng.normal(0,.04)));n+=1
    import time;T0=time.time();[put(pines[int(h)%len(pines)],x,y,0,x,size=h) for x,y,h in((-13,52,11),(-16,49,10),(-10.5,55,12),(-19,53,10),(-14.5,56.5,12),(-6,56,11))];print('trees',n,flush=True)
    # cypress row outside the lane, traced
    for u,v,h in((158,300,4.6),(172,352,4.6),(186,405,4.7),(203,470,4.6),(160,262,4.2),(214,515,3.6)):
        q=G(u,v,h*.5);[put('cyp',min(q[0],-7.0)+rng.normal(0,.12),q[1]+rng.normal(0,.12),0,a_*1.7,size=h*rng.uniform(.88,1.02)) for a_ in range(3)]
    q=G(752,412);tk=trees[0]
    for a_,s_ in((.6,6.3),(2.7,6.0),(4.6,5.6),(1.6,5.0)):put(tk,q[0],q[1],0,a_,size=s_)
    q=G(258,300);put(pines[0],-3.7,38.9,0,1.,size=4.6)
    for u,v,h in((1070,312,3.0),(1140,385,3.6),(1020,290,1.6)):
        q=G(u,v,h*.5)
        for a_ in range(4):put(trees[0],q[0]+.25*h*.3*math.cos(a_*1.6),q[1]+.1*h*math.sin(a_*1.6),-h*.62,a_*1.9,size=h*1.62)
    # grass, weeds, flowers, stones by the mask
    gk=K('grass_medium_01');wk=K('weed_plant_02')+K('shrub_03')+K('dandelion_01')+K('shrub_04');sk=K('shrub_02')+K('fern_02');rk=K('namaqualand');bk=K('chunks')+K('Model')
    HB=np.array([[b[2],b[3],b[5]/2+.1,b[6]/2+.1] for b in BOX if b[1]=='box'],float);hit=lambda x,y:bool(((abs(x-HB[:,0])<HB[:,2])&(abs(y-HB[:,1])<HB[:,3])).any())
    c=0
    for _ in range(60000):
        x=rng.uniform(-24,42);y=rng.uniform(-6,62);g=float(smp(D['grass'],np.array(x),np.array(y)))
        if rng.random()>g*.75 or hit(x,y):continue
        r=rng.random();z=float(near(np.array(x),np.array(y)))-.02
        if r<.72:put(gk[int(rng.integers(len(gk)))],x,y,z,rng.random()*6.3,scale=rng.uniform(1.1,2.4))
        elif r<.95:put(wk[int(rng.integers(len(wk)))],x,y,z,rng.random()*6.3,scale=rng.uniform(1.2,2.6))
        elif not(-6<x<25 and 8<y<47):put(sk[int(rng.integers(len(sk)))],x,y,z,rng.random()*6.3,scale=rng.uniform(.35,.8))
        c+=1
        if c>21000:break
    print('plants',c,time.time()-T0,flush=True)
    for u,v,r_ in((490,520,.9),(495,545,.7),(515,610,.9),(530,660,1.),(545,700,1.),(440,640,1.),(450,690,1.2),(460,740,1.2),(860,500,.7),(610,640,.6),(835,175,.0),(860,630,.25),(690,660,.2),(420,390,.5),(470,345,.4),(650,390,.4),(725,400,.8),(780,430,.6)):
        q=G(u,v,0)
        for _ in range(int(46*r_)):
            a=rng.random()*6.3;s=r_*rng.random()**.5;put((gk+wk)[int(rng.integers(len(gk+wk)))],q[0]+s*math.cos(a),q[1]+s*math.sin(a),0,rng.random()*6.3,scale=rng.uniform(1.3,2.6))
    for _ in range(11000):
        x=rng.uniform(-14,34);y=rng.uniform(4,52)
        if rng.random()<float(smp(D['grass'],np.array(x),np.array(y)))*.8:continue
        big=rng.random()<.06;put((bk or rk)[int(rng.integers(len(bk)))] if big else rk[int(rng.integers(len(rk)))],x,y,float(near(np.array(x),np.array(y)))-.02,rng.random()*6.3,scale=rng.uniform(.1,.3) if big else rng.uniform(.2,.8),tilt=(rng.random()*6,0))
    def rub(x0,x1,y0,y1,n,s0,s1,z=.05,keys=None):
        ks=keys or bk
        for _ in range(n):put(ks[int(rng.integers(len(ks)))],rng.uniform(x0,x1),rng.uniform(y0,y1),z,rng.random()*6.3,scale=rng.uniform(s0,s1)**1.,tilt=(rng.random()*6.3,rng.random()*6.3))
    rub(5,11,8,15.8,150,.12,.5);rub(16,24.2,9.3,17.4,170,.1,.42);rub(20.2,28.6,30.2,37,130,.15,.6);rub(12,15.6,6.3,9,50,.15,.6);rub(4.6,8,31.4,35,40,.12,.4);rub(8,11.5,30.6,33,60,.1,.35);rub(12,15.5,27,31.8,60,.1,.35);rub(3.4,6,10,14.6,45,.1,.4)
    put('chunkpile',5.9,13.9,-.25,.4,scale=.13);put('chunkpile',9.6,9.4,-.2,1.4,scale=.12);put('chunkpile',18.2,9.7,-.35,.4,scale=.11);put('chunkpile',3.9,8.3,-.3,2.4,scale=.13);put('chunkpile',27.6,32.,-.2,.4,scale=.12)
    # ivy on walls: real ivy pack, turned so the thick part hangs from the top
    load('ivy','sk/ivy/m.glb',lambda ms:{f'ivw{i}':[o for o in ms if o.name.startswith(f'Ivy_wall_{i}_LOD0')] for i in(1,2,3)})
    def ivy(p0,p1,h,n,side,low=1.2,sc=.75):
        p0,p1=np.array(p0,float),np.array(p1,float);e=(p1-p0)/np.linalg.norm(p1-p0);nn=np.array([-e[1],e[0]])*side;yaw=math.atan2(e[1],e[0])
        for _ in range(n):
            q=p0+(p1-p0)*rng.random();k=f'ivw{int(rng.integers(1,4))}';s=sc*rng.uniform(.6,1.1);o=nn*rng.uniform(-.02,.16);drop=rng.uniform(.0,low)
            e_=put(k,q[0]+o[0],q[1]+o[1],h+.12-drop*.5,yaw+(math.pi if rng.random()<.5 else 0),scale=s,tilt=(math.pi+rng.normal(0,.08),0))
        for _ in range(n):
            q=p0+(p1-p0)*rng.random();put(f'ivw{int(rng.integers(1,4))}',q[0]-nn[0]*.22,q[1]-nn[1]*.22,h+.05,yaw+rng.normal(0,.3),scale=sc*rng.uniform(.4,.7),tilt=(side*(-math.pi/2)*rng.uniform(.8,1.05),0))
    ivy((0.3,49.25),(4.7,49.28),4.7,20,-1,1.2,.5);ivy((-7.5,41.05),(-5.6,41.05),6.02,9,-1,1.0,.5);ivy((-1.25,20.6),(-1.2,17.4),2.6,14,-1,.45,.34);ivy((-1.25,20.6),(-1.2,17.4),2.6,10,1,.45,.34);ivy((25.1,26.4),(24.95,22.6),2.55,18,-1,1.6,.5);ivy((19.4,9.1),(22.8,9.1),2.72,13,-1,.5,.42);tune('ivw',1.1,1.,.48)
    # bougainvillea: flower cards
    m,t,b=nodes('boug');tc=t.nodes.new('ShaderNodeTexCoord');im=t.nodes.new('ShaderNodeTexImage');im.image=img('/home/user/Hof/assets/textures/endgame/bougainvillea_v342_1024.webp');t.links.new(tc.outputs['UV'],im.inputs[0]);hv=t.nodes.new('ShaderNodeHueSaturation');hv.inputs['Value'].default_value=2.2;hv.inputs['Saturation'].default_value=.92;t.links.new(im.outputs[0],hv.inputs['Color']);t.links.new(hv.outputs[0],b.inputs['Base Color']);t.links.new(im.outputs[1],b.inputs['Alpha']);b.inputs['Roughness'].default_value=.7;MAT['boug']=m
    def boug(p0,p1,h,n,depth=.55,drop=1.4):
        V=[];F=[];U=[];p0=np.array(p0,float);p1=np.array(p1,float)
        for _ in range(n):
            u=rng.random();edge=math.sin(math.pi*min(.97,max(.03,u)))**.5;lump=.65+.35*math.sin(u*19+p0[0]);q=p0+(p1-p0)*u;z=h+.35*edge*lump-rng.random()**1.6*drop*edge*lump;q=q+rng.normal(0,depth*.42,2)*edge
            s=rng.uniform(.2,.42);n_=rng.normal(size=3)+np.array([0,-.5,.7]);n_/=np.linalg.norm(n_);a=np.cross(n_,rng.normal(size=3));a/=np.linalg.norm(a);bb=np.cross(n_,a);c=np.array([q[0],q[1],z]);k=len(V);V+=[c-a*s-bb*s,c+a*s-bb*s,c+a*s+bb*s,c-a*s+bb*s];F.append((k,k+1,k+2,k+3));w=.22;x=rng.uniform(0,1-w);y=rng.uniform(.42,1-w-.02);U+=[(x,y),(x+w,y),(x+w,y+w),(x,y+w)]
        me=bpy.data.meshes.new('boug');me.from_pydata([tuple(v) for v in V],[],F);l=me.uv_layers.new();[setattr(l.data[i],'uv',U[i]) for i in range(len(U))];obj('boug',me,None,'boug',0)
    boug((5.6,46.95),(9.9,46.95),2.6,900,.5,1.0);boug((19.8,42.4),(19.8,40.0),2.6,520,.5,1.3);boug((24.6,29.45),(25.15,26.4),2.7,1300,.6,1.9)
