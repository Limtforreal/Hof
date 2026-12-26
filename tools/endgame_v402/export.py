# python export.py <work dir with f.blend, boxes.json, tex/> <out.json> <out.bin> : the outpost scene -> the game's meshes and collision.
# Blender metres (x east, y north, z up) -> game: x = 9.2-X, y = Z, z = Y-24.8 (a rotation, nothing is mirrored).
import bpy,bmesh,sys,json,math,random,struct,numpy as np
from mathutils import Vector,Matrix,Euler
from mathutils.bvhtree import BVHTree
W,OUT,BIN=sys.argv[1:4];rnd=random.Random(5);rng=np.random.default_rng(5);CX,CY=9.2,24.8
bpy.ops.wm.open_mainfile(filepath=W+'/f.blend');BOX=json.load(open(W+'/boxes.json'));TOP=bpy.context.scene.collection.objects
def mean(n):
    im=bpy.data.images.load(f'{W}/tex/{n}_Diffuse.jpg',check_existing=False);im.scale(32,32);a=np.empty(4096,np.float32);im.pixels.foreach_get(a);a=a.reshape(-1,4)[:,:3];return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).mean(0)
A=lambda *v:np.array(v,float)
# material: game group, tiles per metre, turned grain, base (texture, tint), second (texture, tint, lo, hi), stain (colour, scale, lo, hi), splash dirt
MATS=dict(
 roof=('conc',.22,0,('plaster_grey_04',A(1.24,.98,.76)*1.1),('concrete_layers_02',A(1.05,.92,.74),.5,.6),(A(.55,.40,.27),.42,.5,.72),0),
 slab=('conc',.33,0,('plaster_grey_04',A(.98,.95,.88)),('concrete_layers_02',A(1.1,1.02,.92),.5,.6),(A(.6,.54,.46),1.1,.52,.74),0),
 plaster=('conc',.3,0,('plaster_grey_04',A(1.02,.90,.78)),('concrete_layers_02',A(1,.92,.8),.52,.66),(A(.5,.42,.34),.9,.52,.74),1),
 pink=('conc',.3,0,('plaster_grey_04',A(1.05,.84,.76)),('worn_plaster_wall',A(1.25,1,.9),.52,.68),(A(.4,.32,.28),.8,.55,.72),1),
 conc=('wall',.3,0,('concrete_layers_02',A(1.08,.98,.82)),('worn_plaster_wall',A(1.15,1.02,.85),.46,.6),(A(.62,.52,.42),.8,.5,.74),1),
 block=('block',.42,1,('concrete_block_wall',A(1,.93,.84)*2),None,(A(.6,.52,.44),.7,.5,.75),1),
 floor=('floor',.35,0,('concrete_floor_worn_001',A(1.25,1,.86)*1.6),('concrete_debris',A(.5,.5,.52),.45,.62),(A(.5,.45,.42),1.,.45,.75),0),
 dirt=('wall',.3,0,('concrete_layers_02',A(.62,.44,.27)*.95),None,(A(.6,.5,.42),1.2,.4,.7),0),
 pine=('planks',.8,0,('wooden_planks',A(1.4,1.2,.72)*1.1),None,(A(.62,.5,.38),1.5,.5,.8),0),
 redwood=('planks',.45,0,('wooden_planks',A(1.25,.42,.2)*.95),None,(A(.6,.45,.4),2,.5,.8),0),
 beam=('beam',.55,1,('brown_planks_05',A(.92,.70,.44)*.95),None,(A(.55,.42,.32),1.6,.5,.75),0),
 timber=('beam',.6,1,('brown_planks_05',A(1.0,.72,.50)*.9),None,None,0),
 gate=('beam',.55,0,('brown_planks_05',A(.62,.50,.42)*.7),None,None,0),
 darkred=('beam',.6,0,('brown_planks_05',A(.9,.32,.22)*.7),None,None,0),
 char=('beam',.6,1,('brown_planks_05',A(.12,.10,.09)),None,None,0),
 skip=('metal',.5,0,(None,A(.10,.098,.09)),None,None,0),steel=('metal',.5,0,(None,A(.10,.075,.06)),None,None,0),rusty=('metal',.5,0,(None,A(.13,.065,.035)),None,(A(.45,.4,.4),1.5,.45,.6),0),
 wire=('metal',.5,0,(None,A(.02,.02,.02)),None,None,0),blood=('cloth',.5,0,(None,A(.06,.006,.004)),None,None,0),
 cloth=('cloth',.5,0,(None,A(.105,.08,.05)),None,(A(.7,.7,.7),1.2,.4,.6),0),bag=('cloth',.5,0,(None,A(.30,.22,.13)),None,(A(.6,.6,.6),1.5,.4,.65),0))
MEAN={t:mean(t) for m in MATS.values() for q in (m[3],m[4]) if q and q[0] for t in [q[0]]};MEAN[None]=np.ones(3)
P3=np.random.default_rng(9).random((64,64,64))
def vn(p):
    i=np.floor(p).astype(int);f=p-i;f=f*f*(3-2*f);o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):o=o+P3[(i[:,0]+a)%64,(i[:,1]+b)%64,(i[:,2]+c)%64]*np.where(a,f[:,0],1-f[:,0])*np.where(b,f[:,1],1-f[:,1])*np.where(c,f[:,2],1-f[:,2])
    return o
def fbm(p,s,lo,hi):
    v=sum(vn(p*s*2**k+k*17.3)*.5**k for k in range(5))/1.94;return np.clip((v-lo)/(hi-lo),0,1)[:,None]
def colour(m,p):
    g,_,_,a,b,st,dirt=MATS[m];c=np.repeat((MEAN[a[0]]*a[1])[None],len(p),0)
    if b:c=c+(MEAN[b[0]]*b[1]-c)*fbm(p,.55,b[2],b[3])
    if st:c=c*(1+(st[0]-1)*fbm(p,st[1],st[2],st[3]))
    if dirt:c=c+(A(.30,.17,.09)-c)*(np.clip((.75-p[:,2])/.75,0,1)*.75)[:,None]*fbm(p,1.7,.3,.62)
    return c
SOUP=[]  # (material, world corners [n,3,3], local corners [n,3,3], shade)
def add(m,T,L=None,shade=1.):
    T=np.asarray(T,float)
    if len(T):SOUP.append((m,T,T if L is None else np.asarray(L,float),shade))
def split(T,L,mx):
    while 1:
        e=np.linalg.norm(T-np.roll(T,-1,1),axis=2);k=e.argmax(1);big=e.max(1)>mx
        if not big.any():return T,L
        out=[(T[~big],L[~big])]
        t,l,k=T[big],L[big],k[big];r=np.arange(len(t));a,b,c=(k,(k+1)%3,(k+2)%3)
        for q in ((a,None,c),(None,b,c)):
            f=lambda X:np.stack([(X[r,a]+X[r,b])/2 if i is None else X[r,i] for i in q],1);out.append((f(t),f(l)))
        T,L=(np.concatenate([o[j] for o in out]) for j in(0,1))
# ---------- 1. everything built for the scene ----------
SKIPM={'ground','ffloor','boug','chain'}
def mesh_of(o):
    n=o.data.name.split('.')[0]
    for md in o.modifiers:
        if md.type=='BEVEL':
            big=min(o.dimensions)>.1 and n not in('b','plank','bag');md.segments=1;md.width=.022 if big else 0;md.show_viewport=big
        elif md.type=='SOLIDIFY':md.show_viewport=False
    if n in('bag','tent'):d=o.modifiers.new('d','DECIMATE');d.ratio=.4 if n=='bag' else .13
    return n
objs=[o for o in TOP if o.type=='MESH' and o.data.materials and o.data.materials[0].name not in SKIPM];names=[mesh_of(o) for o in objs]
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();BY={}
for o,n in zip(objs,names):
    e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();m=o.data.materials[0].name
    v=np.array([p.co[:] for p in me.vertices]);f=np.array([t.vertices[:] for t in me.loop_triangles]);M=np.array(o.matrix_world);w=v@M[:3,:3].T+M[:3,3]
    BY.setdefault(o.name.split('.')[0],[]).append(w[f]);sh=1+(rnd.random()-.5)*(.22 if n in('b','plank','crate','step','bag') else .08)
    # the underside of what stands on the ground is never seen
    T,L=w[f],v[f]+np.array([rnd.random()*3 for _ in range(3)]) if m not in('cloth',) else v[f];N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);N/=np.linalg.norm(N,axis=1)[:,None]+1e-9;keep=~((N[:,2]<-.8)&(T[:,:,2].max(1)<.06))&(T[:,:,2].max(1)>-.02);add(m,T[keep],L[keep],sh);e.to_mesh_clear()
for o in TOP: # cables
    if o.type=='CURVE':
        p=[q.co for q in o.data.splines[0].points]
        for a,b in zip(p[::3],[*p[3::3]]):
            d=Vector(b[:3])-Vector(a[:3]);s=Vector((0,0,.03));a_,b_=Vector(a[:3]),Vector(b[:3]);h=d.cross(Vector((0,0,1))).normalized()*.03
            for u in(s,h):add('wire',[[a_-u,b_-u,b_+u],[a_-u,b_+u,a_+u],[b_-u,a_-u,b_+u],[b_+u,a_-u,a_+u]])
CUBE=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)];CF=[(0,3,2),(0,2,1),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)]
def box(m,c,s,rot=(0,0,0),shade=1.,jag=0):
    v=np.array(CUBE,float)*np.array(s)/2
    if jag:v=v*(1+(rng.random((8,3))-.5)*jag)
    w=v@np.array(Euler(rot).to_matrix()).T+np.array(c);add(m,w[CF],v[CF]+rng.random(3)*3,shade)
def beam(m,a,b,t,sides=4,shade=1.,t2=None):
    a,b=Vector(a),Vector(b);d=(b-a);q=d.to_track_quat('Z','Y');r=t/2*(1.414 if sides==4 else 1);r2=r if t2 is None else r*t2/t
    ring=lambda r,z:[Vector((r*math.cos(6.2832*(i+.5)/sides),r*math.sin(6.2832*(i+.5)/sides),z)) for i in range(sides)];v=ring(r,0)+ring(r2,d.length);w=np.array([q@p+a for p in v]);v=np.array(v)[:,[2,0,1]];F=[]
    for i in range(sides):j=(i+1)%sides;F+=[(i,j,j+sides),(i,j+sides,i+sides)]
    F+=[(sides,sides+i,sides+i+1) for i in range(1,sides-1)];F=np.array(F);add(m,w[F],v[F],shade)
bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1);bm.verts.ensure_lookup_table();ICO=np.array([v.co[:] for v in bm.verts]);IF=np.array([[v.index for v in f.verts] for f in bm.faces]);bm.free()
HULLS=[]
for k in range(6): # broken concrete: the hull of a few random points, about 12-16 triangles
    p=(rng.random((9,3))-.5)*A(1.5,1.1,.8);b=bmesh.new();[b.verts.new(q) for q in p];r=bmesh.ops.convex_hull(b,input=b.verts);bmesh.ops.triangulate(b,faces=b.faces);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.verts.index_update();HULLS.append((np.array([v.co[:] for v in b.verts]),np.array([[v.index for v in f.verts] for f in b.faces])));b.free()
def chunk(x,y,z,s,m='slab',shade=None):
    v,f=HULLS[rng.integers(6)];R=np.array(Euler(rng.random(3)*6.28).to_matrix());w=v*s@R.T+A(x,y,z+s*.12);add(m,w[f],v[f]*s+rng.random(3)*3,shade or rng.uniform(.62,1.05))
COL=[]  # collision [kind, X0,X1,Y0,Y1, z0,z1]
def solid(k,x0,x1,y0,y1,z0,z1):COL.append([k,min(x0,x1),max(x0,x1),min(y0,y1),max(y0,y1),z0,z1])
def heap(x,y,r,n,h=.35,col=True,m=('slab','slab','block','roof')):
    """rubble: a low mound of dust under broken blocks, biggest in the middle"""
    a=np.linspace(0,6.2832,11)[:10]+rng.random()*3;R=r*(.8+.35*rng.random(10));ring=np.stack([x+R*np.cos(a),y+R*np.sin(a),np.full(10,-.02)],1);mid=np.stack([x+R*.5*np.cos(a),y+R*.5*np.sin(a),h*(.45+.4*rng.random(10))],1);c=A(x,y,h*.95);T=[]
    for i in range(10):
        j=(i+1)%10;T+=[(ring[i],ring[j],mid[j]),(ring[i],mid[j],mid[i]),(mid[i],mid[j],c)]
    add('dirt',T)
    for _ in range(n):
        q=r*rng.random()**.6*1.15;t=rng.random()*6.283;chunk(x+q*math.cos(t),y+q*math.sin(t),max(0,h*(1-q/r))*.9,rng.uniform(.12,.5)*(1.25-.6*q/r/1.15),m[rng.integers(len(m))])
    if col and h>.3:solid('concrete',x-r*.55,x+r*.55,y-r*.55,y+r*.55,0,h*.95)
def rebar(x,y,z,n,dx=0,dy=0):
    for _ in range(n):
        a=(x+rng.normal(0,.25)*abs(dx),y+rng.normal(0,.25)*abs(dy),z-.1);b=(a[0]+rng.normal(0,.12),a[1]+rng.normal(0,.12),z+rng.uniform(.2,.55));beam('rusty',a,b,.018,3);beam('rusty',b,(b[0]+rng.normal(0,.16),b[1]+rng.normal(0,.16),b[2]+rng.uniform(-.05,.18)),.018,3)
exec(open(__file__.rsplit('/',1)[0]+'/war.py').read() if '/' in __file__ else open('war.py').read())
# ---------- 2. collision ----------
def profile(T,p0,e,L,z0):
    """top of a standing wall every quarter metre along it"""
    t=((T[:,:,:2]-p0)@e);n=max(1,round(L/.4));out=[]
    for i in range(n):
        a,b=L*i/n,L*(i+1)/n;c=(a+b)/2;h=z0
        for tr,tt in zip(T,t):
            if tt.min()<=c<=tt.max():
                for k in range(3):
                    u,v=tt[k],tt[(k+1)%3]
                    if min(u,v)<=c<=max(u,v) and abs(u-v)>1e-6:h=max(h,tr[k,2]+(tr[(k+1)%3,2]-tr[k,2])*(c-u)/(v-u))
        out.append((a,b,h))
    return out
def wallbox(kind,p0,e,a,b,th,z0,z1):
    if b-a<.03 or z1-z0<.05:return
    off=abs(e).min();n=max(1,math.ceil((b-a)*off/.10))
    for i in range(n):
        q=p0+e*(a+(b-a)*i/n);r=p0+e*(a+(b-a)*(i+1)/n);x0,x1=sorted((q[0],r[0]));y0,y1=sorted((q[1],r[1]))
        if abs(e[0])>=abs(e[1]):c=(y0+y1)/2;y0,y1=c-th/2,c+th/2
        else:c=(x0+x1)/2;x0,x1=c-th/2,c+th/2
        solid(kind,x0,x1,y0,y1,z0,z1)
DOORS=[];RAMPS=[]
TALLY={}
for b in BOX:
    n,k=b[0],b[1]
    if k in('wall','trace'):
        x0,y0,x1,y1,th,h,ho,z0=b[2:10];p0=A(x0,y0);L=math.hypot(x1-x0,y1-y0);e=(A(x1,y1)-p0)/L;kind='wood' if n=='gate' else 'prop' if n=='sandbags' else 'concrete'
        idx=TALLY[n]=TALLY.get(n,-1)+1;src=BY.get(n)
        run=profile(src[min(idx,len(src)-1)],p0,e,L,z0) if src and n not in('gate','sandbags') else [(0,L,h)]
        q=[]
        for a,c,t in run: # neighbours of about the same height become one piece
            t=round(t/.35)*.35 if t<h-.2 else h
            if q and abs(q[-1][2]-t)<.05:q[-1][1]=c
            else:q.append([a,c,t])
        for a,c,t in q:
            cut=sorted([[o[0]-.09,o[1]+.09,*o[2:]] if o[2]<.4 else o for o in ho if o[1]>a and o[0]<c]);u=a
            for o0,o1,lo,hi in cut:
                o0,o1=max(a,o0),min(c,o1);wallbox(kind,p0,e,u,o0,th,z0,t);wallbox(kind,p0,e,o0,o1,th,z0,min(lo,t));wallbox(kind,p0,e,o0,o1,th,min(hi,t),t);u=o1
            wallbox(kind,p0,e,u,c,th,z0,t)
        for o0,o1,lo,hi in ho:
            if lo<.4 and z0==0:DOORS.append([*(p0+e*(o0+o1)/2),abs(e[0])>abs(e[1])])
    elif k=='box':
        x,y,z,sx,sy,sz,yaw=b[2:9]
        if n in('pole','ledge','support','leg','post','rail post','ruin ledge','sill') and min(sx,sy)<.13:continue
        c,s=abs(math.cos(yaw)),abs(math.sin(yaw));f=.88 if s>.2 else 1;w,d=(sx*c+sy*s)*f,(sx*s+sy*c)*f
        if n=='tent':
            for q in((x-sx/2,x-sx/2+.08,y-sy/2,y+sy/2),(x+sx/2-.08,x+sx/2,y-sy/2,y+sy/2),(x-sx/2,x+sx/2,y+sy/2-.08,y+sy/2)):solid('wood',*q,0,sz)
            solid('wood',x-sx/2,x+sx/2,y-sy/2,y+sy/2,sz,sz+.08);continue
        solid('metal' if n in('skip','barrel','truck') else 'wood' if n in('crate','plank pile','landing','table','red bench','cabinet','cabinet top','red cabinet','desk','wooden_military_crate','post','box') else 'concrete',x-w/2,x+w/2,y-d/2,y+d/2,z,z+sz)
    elif k=='ramp':RAMPS.append(b[2:9])
# floors and roofs, and every leaning or fallen plate: read off the mesh in half-metre cells
def cells(T,c,merge=.12,thin=.26):
    lo,hi=T.min((0,1)),T.max((0,1));nx,ny=max(1,round((hi[0]-lo[0])/c)),max(1,round((hi[1]-lo[1])/c));t=BVHTree.FromPolygons([tuple(p) for p in T.reshape(-1,3)],[(i*3,i*3+1,i*3+2) for i in range(len(T))]);G=np.full((ny,nx,2),np.nan)
    for j in range(ny):
        for i in range(nx):
            z=[];n=0
            for u,v in((.5,.5),(.2,.2),(.8,.8),(.2,.8),(.8,.2)):
                x,y=lo[0]+(hi[0]-lo[0])*(i+u)/nx,lo[1]+(hi[1]-lo[1])*(j+v)/ny;a=t.ray_cast(Vector((x,y,hi[2]+1)),Vector((0,0,-1)));b=t.ray_cast(Vector((x,y,lo[2]-1)),Vector((0,0,1)))
                if a[0]:n+=1;z+=[a[0].z,b[0].z]
            if n>=3:G[j,i]=(min(z[1::2]),np.median(z[0::2]))
    used=np.zeros((ny,nx),bool);out=[]
    same=lambda p,q:abs(p-q).max()<merge
    for j in range(ny):
        for i in range(nx):
            if used[j,i] or np.isnan(G[j,i,0]):continue
            g=G[j,i];a=i
            while a+1<nx and not used[j,a+1] and not np.isnan(G[j,a+1,0]) and same(G[j,a+1],g):a+=1
            b=j
            while b+1<ny and all(not used[b+1,k] and not np.isnan(G[b+1,k,0]) and same(G[b+1,k],g) for k in range(i,a+1)):b+=1
            used[j:b+1,i:a+1]=True;q=G[j:b+1,i:a+1];sx,sy=(hi[0]-lo[0])/nx,(hi[1]-lo[1])/ny;out.append((lo[0]+sx*i,lo[0]+sx*(a+1),lo[1]+sy*j,lo[1]+sy*(b+1),float(q[...,0].min()),float(np.median(q[...,1]))))
    return out
PLATES=('leaning slab A','leaning slab B','slab table','triangle slab','leaning door','fallen gable','fallen wall W','leaning gable','big slab 1','big slab 2','big slab 3','slab SW','lean-to','ply')
SLABS={b[0] for b in BOX if b[1]=='slab'}
for n,L in BY.items():
    if n in SLABS or n in PLATES or n.startswith('fallen floor'):
        for T in L:
            flat=n in SLABS
            for x0,x1,y0,y1,z0,z1 in cells(T,.6 if flat else .5,.12 if flat else .45):
                if z1<.3:continue
                solid('wood' if n in('lean-to','ply') else 'concrete',x0,x1,y0,y1,0 if z0<.45 else z0,z1)
def deck(name,z):pass
# under a stair: solid where nobody could stand
for x0,y0,x1,y1,z0,z1,w in RAMPS:
    L=math.hypot(x1-x0,y1-y0);e=A(x1-x0,y1-y0)/L
    for i in range(4):
        a,b=L*(i+.35)/5,L*(i+1.35)/5;h=z0+(z1-z0)*a/L
        if z0+(z1-z0)*b/L>1.9:break
        if h<.25:continue
        p,q=A(x0,y0)+e*a,A(x0,y0)+e*b;s=abs(A(-e[1],e[0]))*w/2;solid('wood',min(p[0],q[0])-s[0],max(p[0],q[0])+s[0],min(p[1],q[1])-s[1],max(p[1],q[1])+s[1],0,h)
g=lambda v:round(float(v)+0.,2)
KIND=['concrete','wood','metal','prop'];objects=[]
for k,x0,x1,y0,y1,z0,z1 in COL:
    if x1<CX-20.4 or x0>CX+20.4 or y1<CY-26.8 or y0>CY+26.8:continue
    if max(0,z0)<.1 and z1<.4:continue # knee-high rubble is walked over
    objects.append([g(CX-(x0+x1)/2),g((y0+y1)/2-CY),g(x1-x0),g(y1-y0),g(z1-max(0,z0)),KIND.index(k),g(max(0,z0))])
ramps=[]
for x0,y0,x1,y1,z0,z1,w in RAMPS:
    ax='x' if abs(x1-x0)>abs(y1-y0) else 'z';ramps.append(dict(x=g(CX-(x0+x1)/2),z=g((y0+y1)/2-CY),axis=ax,sign=int(math.copysign(1,-(x1-x0) if ax=='x' else y1-y0)),l=g(math.hypot(x1-x0,y1-y0)),w=w,y0=z0,y1=z1))
doors=[[g(CX-x),g(y-CY),int(ax)] for x,y,ax in DOORS]
# ---------- 3. trees, plants, props ----------
def spots(pre):
    return [(o.location,o.rotation_euler.z,o.scale.x,o.instance_collection.name) for o in TOP if o.type=='EMPTY' and o.instance_collection and o.instance_collection.name.startswith(pre)]
def height(o):
    c=bpy.data.collections[o[3]];return max((q.matrix_world@Vector(b)).z for q in c.objects for b in q.bound_box)*o[2]
HT={n:max((q.matrix_world@Vector(b)).z for q in bpy.data.collections[n].objects for b in q.bound_box) for n in {s[3] for s in spots(('fir','pine','tree','cyp'))}}
near=lambda p:math.hypot(max(0,abs(p[0]-CX)-19.4),max(0,abs(p[1]-CY)-25.8))
T=sorted([(near(l),l,s*HT[n],r) for l,r,s,n in spots(('fir_','pine_')) if math.hypot(l.x-CX,l.y-CY)<130],key=lambda t:t[0]);keep=[];last=[]
for d,l,h,r in T: # thin the forest out with distance: close trees all, then one in every few metres
    if all((l.x-q.x)**2+(l.y-q.y)**2>(2.4+d*.05)**2 for q in last):last.append(l);keep.append([g(CX-l.x),g(l.y-CY),g(h),g(l.z)])
    if len(keep)>=300:break
trees=[[g(CX-l.x),g(l.y-CY),g(l.z),g(s*HT[n])] for l,r,s,n in spots('tree')];print('trees',trees)
cyp=[[g(CX-l.x),g(l.y-CY),g(s*HT[n])] for l,r,s,n in spots('cyp')][::2]
D=dict(np.load(W+'/mask.npz'));smp=lambda M,x,y:float(M[int((y+55)/160*M.shape[0]),int((x+70)/160*M.shape[0])])
HB=np.array([[ (c[1]+c[2])/2,(c[3]+c[4])/2,(c[2]-c[1])/2+.12,(c[4]-c[3])/2+.12] for c in COL if c[5]<.4]);free=lambda x,y:not ((abs(x-HB[:,0])<HB[:,2])&(abs(y-HB[:,1])<HB[:,3])).any()
grass=[]
for _ in range(40000):
    x,y=rng.uniform(-12,30.5),rng.uniform(-2.5,52);k=smp(D['grass'],x,y)
    if rng.random()<k*.8 and free(x,y) and all((x-q[2])**2+(y-q[3])**2>.5 for q in grass):grass.append([g(CX-x),g(y-CY),x,y,g(rng.uniform(.55,1.25)),int(rng.random()<.45)])
    if len(grass)>=330:break
grass=[[a,b,s,d] for a,b,_,_,s,d in grass]
# ivy and flowers as cards of the two cut-out sheets, thick at the top of the wall
CARDS=[]
def card(kind,c,n,s,uv,roll=0,shade=1.):
    n=Vector(n).normalized();u=n.cross(Vector((0,0,1)));u=u.normalized() if u.length>.1 else Vector((1,0,0));v=u.cross(n).normalized();v=-v if v.z<0 else v;q=Matrix.Rotation(roll,3,n);u,v=q@u,q@v;c=Vector(c);w,h=s;P=[c-u*w/2-v*h/2,c+u*w/2-v*h/2,c+u*w/2+v*h/2,c-u*w/2+v*h/2];CARDS.append((kind,[p[:] for p in P],n[:],uv,shade))
def flowers(p0,p1,h,n,depth,drop):
    p0,p1=A(*p0),A(*p1)
    for i in range(n):
        u=(i+rng.random())/n;e=math.sin(math.pi*min(.97,max(.05,u)))**.5;q=p0+(p1-p0)*u+rng.normal(0,depth*.4,2)*e;z=h+.3*e-rng.random()**1.6*drop*e;s=rng.uniform(.55,.95);w=.42;x,y=rng.uniform(0,1-w),rng.uniform(.4,1-w)
        card('flowers',(*q,z),(rng.normal(0,.6),rng.normal(0,.6)-.2,.75),(s,s),(x,y,x+w,y+w),rng.random()*6.28,rng.uniform(.7,1.1))
def ivy(p0,p1,h,drop,side):
    p0,p1=A(*p0),A(*p1);L=np.linalg.norm(p1-p0);e=(p1-p0)/L;nn=A(-e[1],e[0])*side;n=max(1,round(L/1.0))
    for i in range(n):
        for k in range(3):
            q=p0+e*L*(i+rng.random())/n+nn*(.06+k*.05);s=rng.uniform(1.3,2.1);d=drop*rng.uniform(.7,1.2);x=rng.random()*.5;card('ivy',(*q,h+.12-d/2),(nn[0],nn[1],.05),(s,d),(x,0,x+.5,1),rng.normal(0,.05),rng.uniform(.75,1.05))
        q=p0+e*L*(i+.5)/n;card('ivy',(*q,h+.1),(0,0,1),(1.5,.7),(0,.5,.6,1),0,.9)
flowers((5.6,46.95),(9.9,46.95),2.6,62,.5,1.0);flowers((19.8,42.4),(19.8,40.0),2.6,38,.5,1.2);flowers((24.6,29.45),(25.15,26.4),2.7,76,.6,1.5)
ivy((.3,49.2),(4.7,49.24),4.7,1.3,-1);ivy((-7.5,41.05),(-5.6,41.05),6.02,1.1,-1);ivy((-1.25,20.6),(-1.2,17.4),2.6,.8,-1);ivy((-1.25,20.6),(-1.2,17.4),2.6,.8,1);ivy((25.1,26.4),(24.95,22.6),2.55,1.5,-1);ivy((19.4,9.1),(22.8,9.1),2.72,.8,-1)
props=[dict(m=m,x=g(CX-x),z=g(y-CY),y=g(z),ry=round(yaw+math.pi,3),**({'sc':sc} if sc!=1 else {})) for m,x,y,z,yaw,sc in PROPS]
# ---------- 4. meshes ----------
GROUPS={}
for m,T,L,sh in SOUP:
    grp=MATS[m][0];mx=2.2 if grp in('conc','wall','floor','block') else 9
    T,L=split(T,L,mx);GROUPS.setdefault(grp,[]).append((m,T,L,sh))
ALLT=np.concatenate([T for q in GROUPS.values() for _,T,_,_ in q]);tree=BVHTree.FromPolygons([tuple(p) for p in ALLT.reshape(-1,3)],[(i*3,i*3+1,i*3+2) for i in range(len(ALLT))])
keepd=[]
for d in DECALS:
    if d[0] in('soot','holes'):
        k,x,y,z,w,h,r,nx,ny=d;n=Vector((nx,ny,0));t=Vector((-ny,nx,0));hit=tree.ray_cast(Vector((x,y,z))+n*1.1,-n,2.4)
        if hit[0] is None or abs(hit[1].dot(n))<.9:print('no wall for',d);continue
        c=hit[0];ok=lambda q:(lambda a:a[0] is not None and abs((a[0]-c).dot(n))<.05)(tree.ray_cast(q+n*.3,-n,.6))
        while w>.7 and not all(ok(c+t*(a*w*.36)+Vector((0,0,b*h*.36))) for a in(-1,1) for b in(-1,1)):w*=.85;h*=.85
        if w<=.7:print('no room for',d);continue
        keepd.append((k,c.x+nx*.012,c.y+ny*.012,c.z,w,h,r,-nx,ny))
    else:keepd.append(d)
DECALS=keepd
DIRS=[]
for i in range(20):
    z=math.sqrt((i+.5)/20);r=math.sqrt(1-z*z);a=i*2.39996;DIRS.append((r*math.cos(a),r*math.sin(a),z))
def ao(P,N):
    out=np.ones(len(P))
    for i in range(len(P)):
        n=Vector(N[i]);q=n.to_track_quat('Z','X');p=Vector(P[i])+n*.012;s=0
        for d in DIRS:
            r=q@Vector(d);h=tree.ray_cast(p,r,1.3)
            t=h[3] if h[0] is not None else 9
            if r.z<-.02:t=min(t,-p.z/r.z) if p.z>0 else 0
            s+=min(1,t/1.3)**.7
        out[i]=s/20
    return out
meta={'groups':[]};blob=b'';tris=0
def pack(name,P,N,U,C,I,scale=None):
    global blob,tris
    n=len(P);a=dict(m=name,v=n,i=len(I),o=len(blob),**({'c':[round(float(x),4) for x in scale]} if scale is not None else {}))
    pos=np.round(np.stack([CX-P[:,0],P[:,2],P[:,1]-CY],1)*400).astype(np.int16);nor=np.round(np.stack([-N[:,0],N[:,2],N[:,1]],1)*127).astype(np.int8);uv=np.round(U*1024).clip(-32768,32767).astype(np.int16);col=np.round(np.clip(C,0,1)*255).astype(np.uint8)
    for x in(pos,uv,nor,col):blob+=x.tobytes();blob+=b'\0'*(-len(blob)%4)
    blob+=np.asarray(I,np.uint32 if n>65535 else np.uint16).tobytes();blob+=b'\0'*(-len(blob)%4);meta['groups'].append(a);tris+=len(I)//3
for grp,L in GROUPS.items():
    P,N,U,C=[],[],[],[]
    for m,T,Lc,sh in L:
        n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);l=np.linalg.norm(n,axis=1);ok=l>1e-7;T,Lc,n=T[ok],Lc[ok],n[ok]/l[ok][:,None]
        ln=np.cross(Lc[:,1]-Lc[:,0],Lc[:,2]-Lc[:,0]);k=np.abs(ln).argmax(1);sc,rot=MATS[m][1:3];q=Lc*sc
        if rot:q=np.stack([-q[...,1],q[...,0],q[...,2]],-1);k=np.where(k==0,1,np.where(k==1,0,2))
        uv=np.stack([np.where(k==0,q[...,1].T,np.where(k==1,q[...,0].T,q[...,1].T)).T,np.where(k==2,q[...,0].T,q[...,2].T).T],-1);uv-=np.floor(uv.min((0,1)))
        P.append(T.reshape(-1,3));N.append(np.repeat(n,3,0));U.append(uv.reshape(-1,2));C.append(colour(m,T.reshape(-1,3))*sh)
    P,N,U,C=map(np.concatenate,(P,N,U,C));key=np.concatenate([np.round(P*400),np.round(N*60),np.round(U*1024),np.round(C*120)],1).astype(np.int32);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
    order=np.full(len(ix),-1);nxt=0
    seen=np.argsort(np.unique(inv,return_index=True)[1]);rank=np.empty(len(ix),int);rank[seen]=np.arange(len(ix));I=rank[inv];ix=ix[seen]
    P,N,U,C=P[ix],N[ix],U[ix],C[ix];base=next(MATS[m][3][0] for m,*_ in L);R=C/MEAN[base];scale=np.percentile(R,96,axis=0);k=ao(P,N);pack(grp,P,N,U,R/scale*(.32+.68*k)[:,None],I,scale);print(grp,len(P),len(I)//3,scale,'ao',k.mean().round(2),flush=True)
for kind in('ivy','flowers'):
    P,N,U,C,I=[],[],[],[],[]
    for k,q,n,uv,sh in CARDS:
        if k!=kind:continue
        b=len(P);P+=q;N+=[n]*4;U+=[(uv[0],uv[1]),(uv[2],uv[1]),(uv[2],uv[3]),(uv[0],uv[3])];C+=[(sh*.8,)*3]*2+[(sh,)*3]*2;I+=[b,b+1,b+2,b,b+2,b+3]
    pack(kind,A(*P),A(*N),A(*U),A(*C),I)
head=json.dumps(meta,separators=(',',':')).encode();head+=b' '*(-(len(head)+4)%4);open(BIN,'wb').write(struct.pack('<I',len(head))+head+blob)
json.dump(dict(objects=objects,ramps=ramps,doors=doors,firs=keep,narrow=cyp,trees=trees,grass=grass,props=props,decals=[[k,g(CX-x),g(z),g(y-CY),w,h,round(-r,2),*n] for k,x,y,z,w,h,r,*n in DECALS],fires=[[g(CX-x),g(z),g(y-CY),s,h] for x,y,z,s,h in FIRES]),open(OUT,'w'),separators=(',',':'))
import collections;print(collections.Counter((KIND[o[5]],'high' if o[6]>2 else 'low') for o in objects));print('objects',len(objects),'doors',len(doors),'ramps',ramps,'tris',tris,'bin',len(blob),'json',len(open(OUT).read()),'firs',len(keep),'grass',len(grass))
