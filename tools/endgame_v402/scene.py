# ================= the outpost, west to east =================
H=2.6
# --- NW house (two storeys, flat roof with hatch) ---
hx0,hx1,hy0,hy1=-7.85,-1.72,41.1,47.6
slab('house roof',[(hx0,hy0),(hx1,hy0),(hx1,hy1),(hx0,hy1)],6.0,.32,px=False,holes=[[(-3.05,46.0),(-2.05,46.0),(-2.05,46.9),(-3.05,46.9)]])
a,b,c,d=hx0+.18,hx1-.18,hy0+.18,hy1-.18
wall('house S',(a,c),(b,c),5.7,'plaster',.3);wall('house E',(b,c),(b,d),5.7,'plaster',.3,[(4.6,5.6,3.05,5.15),(1.2,2.2,0,2.15)]);wall('house N',(b,d),(a,d),5.7,'plaster',.3,[(2.4,3.5,3.9,4.9)]);wall('house W',(a,d),(a,c),5.7,'plaster',.3,[(2.6,3.7,3.9,4.9)])
slab('house floor',[(a,c),(b,c),(b,d),(a,d)],3.05,.2,'conc',px=False);box('ledge',(a+b)/2,c-.16,2.95,b-a+.3,.1,.16,'conc');box('ledge',b+.16,(c+d)/2,2.95,.1,d-c+.3,.16,'conc')
box('annex',-6.9,40.4,0,1.7,1.1,1.5,'conc');box('annex step',-6.2,39.6,0,1.1,.6,.9,'conc')
# --- block wall with the timber stair ---
wall('block wall',(-1.72,49.35),(5.0,49.45),4.6,'block',.32);wall('block pier',(4.85,49.3),(4.75,41.0),4.6,'conc',.34,top=[(0,4.75,0),(.8,4.7,0),(8.3,4.55,0)])
wall('back W',(-1.72,47.5),(-1.72,49.4),4.6,'block',.3)
def stair(p0,p1,z0,z1,w,n,mat='timber',steps='timber'):
    p0,p1=np.array(p0,float),np.array(p1,float);d=p1-p0;L=np.linalg.norm(d);e=d/L;s=np.array([-e[1],e[0]]);yaw=math.atan2(e[1],e[0])
    for i in range(n):
        q=p0+d*((i+.5)/n);box('step',q[0],q[1],z0+(z1-z0)*(i+1)/n-.06,L/n+.05,w,.06,steps,yaw,rec=False)
    for k in(-1,1):
        o=s*k*(w/2);a=p0+o;b=p1+o;plank((*a,z0+.02),(*b,z1-.1),.07,.26,mat,(-e[0]*(z1-z0),-e[1]*(z1-z0),L))
    BOX.append(('stair','ramp',*p0,*p1,z0,z1,w))
stair((3.0,48.3),(-1.55,48.3),.75,3.1,1.5,13);box('landing',3.75,48.3,.62,1.5,1.6,.12,'timber');stair((3.75,46.2),(3.75,47.5),0,.75,1.4,4)
for x,h in((1.6,1.4),(-.4,2.5)):
    for y in(47.6,49.0):box('post',x,y,0,.14,.14,h,'timber')
# --- west perimeter lane ---
wall('outer 1',(-5.85,41.1),(-5.8,37.0),2.2,'conc',.26);wall('outer 2',(-5.75,37.0),(-5.82,30.6),2.2,'conc',.26);wall('outer 3',(-5.8,30.6),(-5.86,23.7),2.2,'conc',.26)
for y in(37.05,30.65,23.9):box('buttress',-5.8,y-.35,0,.42,1.0,2.4,'conc')
wall('lane S low',(-5.6,23.6),(-1.5,23.35),1.0,'conc',.3)
wall('inner 1',(-1.35,41.1),(-1.38,38.7),2.75,'plaster',.28);wall('inner 2',(-1.5,38.7),(-1.42,28.6),H,'plaster',.28,top=[(0,2.65,0),(9.2,2.6,1),(9.7,1.9,1),(10.1,1.3,0)])
wall('inner 3',(-1.42,26.6),(-1.2,8.2),H,'plaster',.28,top=[(0,1.2,1),(.35,1.9,1),(.8,2.6,0),(18.4,2.6,0)])
wall('inner stub',(-1.42,28.6),(-1.42,26.6),.6,'conc',.26,top=[(0,1.2,1),(.7,.35,1),(1.3,.3,1),(2.,1.1,0)])
def tent(x0,x1,y0,y1,h,open_s=True,front=0,yaw=0):
    fr=[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
    for x,y in fr:box('pole',x,y,0,.07,.07,h-.05,'steel')
    n=26;bm=bmesh.new();v=[[None]*(n+1) for _ in range(n+1)];r=random.Random(x0*9)
    for i in range(n+1):
        for j in range(n+1):
            u,w=i/n,j/n;sag=.10*math.sin(math.pi*u)*math.sin(2*math.pi*w)**2;z=h+.05-sag+.035*math.sin(u*9+w*17+x0)+.02*math.sin(u*31-w*13)+(.05 if i in(0,n) else 0)
            v[i][j]=bm.verts.new((x0-.08+(x1-x0+.16)*u-(x0+x1)/2,y0-.1+(y1-y0+.2)*w-(y0+y1)/2,z))
    for i in range(n):
        for j in range(n):bm.faces.new((v[i][j],v[i+1][j],v[i+1][j+1],v[i][j+1]))
    def side(a,b,z0=.02):
        m=22;g=[]
        for i in range(m+1):
            u=i/m;x=a[0]+(b[0]-a[0])*u;y=a[1]+(b[1]-a[1])*u;nx,ny=(b[1]-a[1]),-(b[0]-a[0]);l=math.hypot(nx,ny);nx/=l;ny/=l;w=.014*math.sin(i*.9)+.004*math.sin(i*1.7)
            g.append([bm.verts.new((x+nx*w*k-(x0+x1)/2,y+ny*w*k-(y0+y1)/2,h+.03-(h-z0)*k/5)) for k in range(6)])
        for i in range(m):
            for k in range(5):bm.faces.new((g[i][k],g[i+1][k],g[i+1][k+1],g[i][k+1]))
    side((x0,y1),(x1,y1));side((x0,y0),(x0,y1));side((x1,y0),(x1,y1))
    if not open_s:side((x0,y0),(x1,y0))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('tent');bm.to_mesh(me);bm.free();o=obj('tent',me,Matrix.Translation(((x0+x1)/2,(y0+y1)/2,0)),'cloth',0);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.012
    for f in me.polygons:f.use_smooth=True
    BOX.append(('tent','box',(x0+x1)/2,(y0+y1)/2,0,x1-x0,y1-y0,h,0))
T=lambda q,h:[G(u,v,h) for u,v in q]
def tq(q,h,**k):
    P=T(q,h);tent(min(P[0][0],P[3][0]),max(P[1][0],P[2][0]),(P[2][1]+P[3][1])/2,(P[0][1]+P[1][1])/2,h,**k)
tq([(273,322),(312,313),(327,364),(285,373)],2.1);tq([(342,350),(389,338),(405,391),(356,405)],2.1);tq([(381,488),(433,470),(456,543),(401,561)],2.1,open_s=False)
P=G(389,338,2.1);Q=G(405,391,2.1);plate('lean-to',[(P[0]+.15,P[1],2.0),(Q[0]+.15,Q[1],2.0),(*G(425,418)[:2],.1),(P[0]+1.0,P[1]-1.3,.1)],.05,'timber',.0,0)
gslab([(303,438),(305,412),(335,408),(337,434)],.07,.06,'slab')
x,y=G(296,505)[:2];crate(x+.1,y+.35,0,1.75,1.05,.95,.06)
# --- two leaning gates and the pier behind them ---
def gate(q,mat='gate'):
    t0,t1,b1,b0=[np.array(p,float) for p in q];B0,B1=G(*b0),G(*b1);z=2.15;T0=G(*t0,z);T1=G(*t1,z)
    ex=(B1-B0);w=np.linalg.norm(ex);ex/=w;up=((T0-B0)+(T1-B1))/2;up-=ex*(up@ex);h=np.linalg.norm(up);up/=h;M=frame(B0,ex,np.cross(ex,up))
    n=9
    for i in range(n):box('gp',w*(i+.5)/n,0,0,w/n-.02,h,.04,mat,M=M@Matrix.Translation((0,h/2,0)),rec=False,bevel=.006)
    for v in(.18,.82):box('gr',w/2,h*(v-.5),.04,w,.12,.05,'steel',M=M@Matrix.Translation((0,h/2,0)),rec=False)
    for s in(0,1):box('gr',w*s,0,.0,.07,h,.07,'steel',M=M@Matrix.Translation((0,h/2,0)),rec=False)
    box('gr',w/2,h/2,0,w,.07,.07,'roof',M=M@Matrix.Translation((0,h/2,0)),rec=False);BOX.append(('gate','wall',*B0[:2],*B1[:2],.15,2.1,[],0))
gate([(330,276),(371,247),(387,293),(345,320)]);gate([(392,268),(427,247),(449,291),(406,317)])
p=G(338,318);box('gate pier',p[0]-.35,p[1]+.75,0,.75,1.5,2.3,'conc')
# --- north wall and watchtower ---
wall('north wall',(4.95,46.9),(12.8,46.9),2.5,'conc',.28);wall('east link',(19.85,42.6),(19.8,37.4),2.5,'conc',.3)
slab('tower roof',[(12.65,42.45),(19.75,42.6),(19.75,47.8),(13.6,47.8),(13.6,47.2),(12.65,47.2)],3.0,.24,px=False)
wall('tower S',(12.95,42.85),(19.45,42.85),2.78,'conc',.3,[(.45,1.5,0,2.15),(2.5,3.95,1.0,2.1),(4.7,5.7,1.0,2.1)]);wall('tower E',(19.45,42.85),(19.45,47.5),2.78,'conc',.3,[(1.6,2.7,1.0,2.1)]);wall('tower N',(19.45,47.5),(12.95,47.5),2.78,'conc',.3,[(2.,3.2,1.0,2.1)]);wall('tower W',(12.95,47.5),(12.95,42.85),2.78,'conc',.3,[(2.2,3.25,0,2.15)])
for u,v,s,h in((628,82,.62,1.0),(640,72,.72,1.5),(652,84,.66,1.05)):
    q=G(u,v,3.0);box('stub',q[0],q[1]-.05,3.0,s,s*.9,h,'block',.1)
for u,v,h in((598,176,1.6),(490,178,1.2)):pass
plate('leaning post',[(*G(583,182)[:2],0),(*G(603,182)[:2],0),(*G(602,165)[:2],1.7),(*G(590,165)[:2],1.7)],.3,'conc',.02,0)
# --- behind the outpost: slabs and pallets against the north wall ---
q=G(470,175,1.0);box('slab stack',q[0],q[1]+.1,0,2.9,1.7,1.0,'roof',.03)
q=G(503,182,.4);box('skip N',q[0]+.2,q[1]+.4,0,2.2,1.6,.9,'skip',.05)
# --- central ruined multi-level outpost ---
main=[(410,208),(473,203,1),(503,223,1),(510,226,1),(520,205),(540,190),(585,188),(622,175),(682,186),(694,201,1),(668,219,1),(705,229),(722,240),(592,277),(553,260,1),(543,253,1),(528,253,1),(503,265,1),(486,259),(436,269)]
slab('outpost roof',main,3.0,.26);slab('outpost roof SW',[(437,271),(485,262,1),(480,277,1),(451,292)],2.95,.24)
g=lambda u,v,z=3.0:G(u,v,z)[:2]
a,b=g(418,213),g(471,204);trace('fin1',a,(b[0],a[1]),[(418,213),(410,158),(420,156,1),(442,154,1),(456,180,1),(471,205)])
a=g(421,212);bb=g(440,249);trace('fin1 leg',a,bb,[(421,212),(417,186,1),(425,190,1),(428,202,1),(433,215,1),(440,248)],th=.32)
a,b=g(521,207),g(556,200);trace('fin2',a,(b[0],a[1]),[(521,207),(521,165,1),(531,152,1),(548,150),(556,200)])
a,b=g(553,200),g(573,236);trace('fin2 leg',a,b,[(553,200),(544,150,1),(553,162,1),(560,185,1),(562,204,1),(570,206,1),(573,235)],th=.34)
a,b=g(556,196),g(585,190);trace('fin2 back',a,(b[0],a[1]),[(556,196),(551,152,1),(562,160,1),(573,170,1),(583,190)])
a,b=g(622,178),g(656,173);trace('fin3',a,(b[0],a[1]),[(622,178),(625,142,1),(634,127,1),(645,117,1),(656,113),(656,173)],holes=[(1.2,1.75,4.5,5.1)])
a,b=g(656,174),g(679,197);trace('fin3 leg',a,b,[(656,174),(656,112,1),(664,125,1),(670,150,1),(671,165,1),(676,178,1),(679,197)],th=.36)
q=g(650,257);me=None
for i in range(4):box('chimney',q[0],q[1],3.0+i*.34,1.45-i*.26,.95-i*.15,.34,'block',rec=(i==0))
for u,v,s,z,yw in((604,247,.95,3,.1),(598,262,.75,3,-.15),(627,257,.8,3,.3)):
    q=G(u,v,3.0);
q=G(612,258,3);crate(q[0]-.55,q[1]+.05,3,.85,.85,.8,-.1);crate(q[0]+.55,q[1]+.35,3,.85,.85,.8,.15);crate(q[0]+.05,q[1]+.3,3.8,1.05,.95,.9,.1)
# ground floor under it
sx0,sy=g(592,277);sx1=g(722,240)[0];X0=g(410,208)[0];YN=g(585,188)[1];Y1=g(436,269)[1];XC=g(553,260)[0]
def pier(x,y,w=.55,d=.55,h=2.76):box('pier',x,y,0,w,d,h,'block')
s0=sx0+.3;e0=sx1-.35;w=e0-s0
wall('outpost S',(s0,sy+.35),(e0,sy+.35),2.75,'block',.32,[(1.35,2.75,1.0,2.15),(3.0,4.1,0,2.2)])
wall('outpost E',(e0,sy+.35),(e0,sy+5.2),2.75,'block',.32,[(1.6,2.9,1.0,2.15),(3.4,4.5,0,2.2)])
wall('outpost W',(s0+.1,sy+5.0),(s0+.1,sy+.35),2.75,'block',.3,[(.6,1.8,0,2.2)])
wall('outpost N',(e0,YN-.2),(XC-.2,YN-.2),2.75,'block',.32,[(1.0,2.2,1.0,2.1),(3.4,4.6,0,2.2)])
wall('hall W',(X0+.25,g(410,208)[1]-.3),(X0+.25,Y1+.2),2.75,'block',.3,[(1.6,3.0,0,2.2)])
wall('hall N',(X0+.25,g(410,208)[1]-.35),(g(473,203)[0]-.2,g(410,208)[1]-.35),2.75,'block',.3)
x,y=g(451,292,2.95);pier(x+.3,y+.35,.4,.4,2.7);x,y=g(480,277);pier(x-.3,y+.3,.35,.35,2.7);pier(XC+.1,sy+3.4,.4,.4);pier(g(503,223)[0],g(503,223)[1]-.4,.4,.4)
# fin wall and leaning slab at the SW corner of the room
q0,q1=G(592,279,3)[:2],G(608,336)[:2];wall('SW fin',(q0[0]+.1,q0[1]),(q0[0]+.15,q1[1]),2.9,'block',.34,top=[(0,2.95,1),(.5,2.4,1),(1.1,1.3,1),(q0[1]-q1[1],.45,0)])
plate('leaning door',[(*G(574,322)[:2],0),(*G(588,340)[:2],0),(*G(590,279,2.75)[:2],2.75),(*G(577,270,2.7)[:2],2.7)],.16,'slab',.02,0)
# stair up from the south-west
B=G(512,325);U=G(548,262,3.0);st=(U[0]-.3,B[1]+.05);stair((B[0]-1.35,st[1]),st,0,2.95,1.35,10,'timber','slab')
L_=G(553,266,2.98);slab('stair landing',[(U[0]-.35,st[1]-.75),(U[0]+.75,st[1]-.75),(U[0]+.75,st[1]+.95),(U[0]-.35,st[1]+.95)],2.98,.18,'timber',px=False)
for dx in(.62,):
    for dy in(-.65,.8):box('post',U[0]+dx,st[1]+dy,0,.2,.2,2.8,'timber')
plank(G(542,240,3.9),G(592,270,3.15),.14,.14,'timber');box('rail post',U[0]+.65,st[1]-.65,2.98,.09,.09,1.0,'timber')
# column with a cap in front
c_=G(482,357);box('column',c_[0],c_[1]+.25,0,.62,.55,2.2,'conc');cp=[G(*p,2.5) for p in((470,287),(500,286),(508,300),(478,304))];cc=np.mean(cp,0);box('column cap',cc[0],cc[1],2.2,1.35,1.0,.3,'roof')
plate('fallen gable',[(*G(488,346)[:2],0),(*G(536,338)[:2],0),(*G(510,316,1.35)[:2],1.35),(*G(497,326,1.0)[:2],1.0)],.16)
# --- open yard ---
A1=G(642,317,2.75);plate('leaning slab A',[A1,G(594,360,1.7),G(600,400,0),G(629,383,.35)],.26,'slab',.05);plate('leaning slab B',[G(644,333,2.1),G(657,346,1.75),G(645,385,0),G(628,387,0)],.42,'slab',.05)
for q in([(530,335),(568,338),(553,358),(528,350)],[(500,358),(520,352),(530,354),(510,362)],[(542,418),(551,401),(588,402),(575,417)],[(560,326),(578,323),(583,330),(570,333)],[(562,697),(600,694),(618,703),(578,716)],[(557,730),(588,723),(583,745),(561,753)],[(592,728),(648,720),(653,738),(594,748)],[(588,406),(600,402),(598,414),(590,414)]):gslab(q,.14,.13,'slab',(random.uniform(-.05,.05),random.uniform(-.05,.05)))
gslab([(434,470),(476,473),(464,501),(443,500)],.07,.05,'conc');gslab([(628,398),(655,394),(658,400),(634,407)],.2,.2,'slab')
q=[G(*p,1.25) for p in((464,400),(503,376),(530,407),(483,435))];plate('slab table',[(*p[:2],1.2+.1*(i in(0,1))) for i,p in enumerate(q)],.26,'roof',.03);m=np.mean(q,0)
crate(m[0]+.35,m[1]+.05,0,.95,.9,.92,.5);box('support',m[0]-.5,m[1]+.5,0,.6,.5,.95,'conc',.4)
q=G(462,420,.95);crate(q[0],q[1]-.05,0,1.0,.85,.95,.35);q=G(481,452,.5);box('concrete block',q[0],q[1],0,1.05,.5,.5,'slab',.75)
# plank pile
c0=G(606,535);
for (a,b),z in (((578,470),(598,552)),1.05),(((599,468),(618,556)),1.05):plank(G(*a,z),G(*b,z),.5,.16)
for (a,b),z in (((556,500),(615,478)),.86),(((570,535),(638,512)),.86),(((592,588),(645,560)),.55),(((590,580),(640,558)),.8),(((598,598),(646,570)),.12),(((560,505),(580,540)),.68),(((570,505),(608,585)),.66),(((605,490),(635,545)),.66),(((618,520),(650,575)),.5),(((612,548),(640,540)),.86):plank(G(*a,z),G(*b,z),.24,.14)
for (a,b),z in (((575,560),(640,575)),.3),(((580,520),(600,600)),.12),(((630,520),(640,580)),.12),(((560,520),(660,535)),.3):plank(G(*a,z),G(*b,z),.2,.14)
for (a,b),z in (((620,524),(657,508)),.85),(((622,535),(660,520)),.45),(((628,545),(664,530)),.2),(((625,552),(665,540)),.55):plank(G(*a,z),G(*b,z),.5 if z==.85 else .3,.06,'timber',(0,-.8,.5) if z==.85 else (0,0,1))
BOX.append(('plank pile','box',c0[0],c0[1],0,3.4,3.6,1.1,.2))
# tree court
R=[G(*p,.5)[:2] for p in((713,393),(768,380),(789,417),(741,431))]
for i in range(4):wall('planter',R[i],R[(i+1)%4],.5,'roof',.34)
load('Barrel_01',PH('Barrel_01'))
def barrel(x,y,w):put('Barrel_01',x,y,0,w,size=1.0);BOX.append(('barrel','box',x,y,0,.62,.62,1.,0))
for u,v in((720,412),(727,427),(742,433)):q=G(u,v,1.0);barrel(q[0],q[1],u)
q=G(797,403,.8);crate(q[0],q[1],0,1.0,1.0,.85,.35);crate(q[0]-.05,q[1]+.15,.85,.8,.8,.8,.2)
# --- pump house ---
slab('pump roof',[(19.25,24.2),(23.35,24.2),(23.35,28.3),(19.25,28.3)],2.7,.2,px=False)
wall('pump W',(19.5,28.05),(19.5,24.45),2.5,'plaster',.3,[(1.0,2.75,.95,1.95)]);wall('pump S',(19.5,24.45),(23.1,24.45),2.5,'plaster',.3);wall('pump E',(23.1,24.45),(23.1,28.05),2.5,'plaster',.3,[(1.2,2.2,0,2.1)]);wall('pump N',(23.1,28.05),(19.5,28.05),2.5,'plaster',.3,[(1.2,2.2,1,1.9)])
box('sill',19.42,26.15,.88,.55,1.9,.1,'slab')
for x,y in((19.5,24.45),(23.1,24.45),(19.5,28.05)):
    for i in range(6):box('quoin',x,y,i*.42,.42 if i%2 else .36,.36 if i%2 else .42,.36,'block',rec=False)
a=G(890,402);crate(a[0]-.25,a[1]+.35,0,1.3,1.0,.95,-.05);crate(a[0]+.85,a[1]-.55,0,1.15,1.0,.92,.1);crate(a[0]+.45,a[1]+.0,.95,1.0,1.55,.85,.03)
# open skip
def skip(cx,cy,L,W_,h,yaw):
    M=Matrix.Translation((cx,cy,0))@Matrix.Rotation(yaw,4,'Z');f=.14
    for s in(-1,1):
        plate('skip side',[M@Vector((s*(W_/2-f),-L/2+f,.12)),M@Vector((s*(W_/2-f),L/2-f,.12)),M@Vector((s*W_/2,L/2,h)),M@Vector((s*W_/2,-L/2,h))],.05,'skip',0,0);plate('skip end',[M@Vector((-W_/2+f,s*(L/2-f),.12)),M@Vector((W_/2-f,s*(L/2-f),.12)),M@Vector((W_/2,s*L/2,h)),M@Vector((-W_/2,s*L/2,h))],.05,'skip',0,0)
        box('rim',s*W_/2,0,h-.05,.09,L+.1,.09,'skip',M=M);box('rim',0,s*L/2,h-.05,W_+.1,.09,.09,'skip',M=M)
        for k in(-.3,0,.3):box('rib',s*(W_/2-.03),k*L,.1,.07,.07,h-.12,'skip',M=M)
    box('skip floor',0,0,.08,W_-2*f,L-2*f,.05,'skip',M=M);BOX.append(('skip','box',cx,cy,0,W_,L,h,yaw))
q=np.mean([G(*p,1.25) for p in((935,352),(960,332),(1003,368),(975,392))],0);skip(23.55,q[1]-.1,3.3,1.5,1.25,0)
skip(*np.mean([G(*p,1.0) for p in((737,533),(758,525),(771,545),(750,553))],0)[:2],1.15,1.05,1.0,.08)
# --- NE masonry ruin, two levels ---
x0,x1,y0,y1=19.75,29.0,29.75,37.35;Z=3.2
wall('ruin W',(x0,y1),(x0,y0),Z-.27,'plaster',.36,[(6.2,7.1,1.0,2.1),(2.0,3.2,0,2.2)]);wall('ruin S',(x0,y0),(x1,y0),Z-.27,'plaster',.36,[(6.6,7.8,1.1,2.1),(3.6,4.7,0,2.2)]);wall('ruin E',(x1,y0),(x1,y1),Z-.27,'plaster',.36,[(1.4,2.5,1.1,2.1)]);wall('ruin N',(x1,y1),(x0,y1),Z-.27,'plaster',.36,[(4.0,6.4,0,2.4)])
hole=[(773,162,1),(786,152,1),(862,140,1),(875,141,1),(878,152,1),(900,158,1),(920,162,1),(936,168,1),(922,186,1),(903,198,1),(845,204,1),(808,199,1),(788,196,1),(775,180,1)]
slab('ruin floor 2',[(x0-.12,y0-.12),(x1+.12,y0-.12),(x1+.12,y1+.12),(x0-.12,y1+.12)],Z,.26,'roof',px=False)
ob=bpy.data.objects['ruin floor 2'];bpy.data.objects.remove(ob);BOX.pop()
o=slab('ruin floor 2',[tuple(pix((x,y,Z))) for x,y in((x0-.12,y0-.12),(x1+.12,y0-.12),(x1+.12,y1+.12),(x0-.12,y1+.12))],Z,.26,'roof',holes=[hole],amp=.1)
trace('ruin N gable A',(x0,y1),(x1,y1),[(781,139),(793,118,1),(806,102,1),(819,87,1),(823,88,1),(828,133)],'plaster',.32,Z,amp=.06)
trace('ruin N gable B',(x0,y1),(x1,y1),[(828,134),(833,112,1),(843,83,1),(865,77),(896,68),('t',9.25,Z)],'plaster',.32,Z,amp=.06)
trace('ruin E upper',(x1,y1),(x1,y0),[('t',0,Z),('t',0,6.0),(918,90),(952,117),(982,141),('t',7.6,Z)],'plaster',.34,Z)
trace('ruin S upper E',(x0,y0),(x1,y0),[(905,203),(916,191,1),(925,177,1),(938,163,1),(958,152,1),(972,143),(986,139),('t',9.25,Z)],'plaster',.34,Z,amp=.06)
trace('ruin S upper W',(x0,y0),(x1,y0),[(824,236),(834,214,1),(844,197,1),(868,190,1),(893,180,1),(897,182,1),(903,204)],'plaster',.34,Z,amp=.05)
cap=6.05;zc=lambda q:[G(u,v,cap) for u,v in q]
for nm,q in(('ruin cap NE',[(865,73),(896,67),(921,86,1),(903,87,1),(885,82,1)]),('ruin cap SE',[(945,120,1),(956,115),(987,138),(957,143,1),(950,133,1)])):slab(nm,q,cap,.18,'roof')
wall('ruin parapet W',(x0,y1),(x0,y0),0,'plaster',.3,z0=Z,top=[(0,Z+.12,1),(3.2,Z+.2,1),(5,Z+.1,1),(7.6,Z+.15,0)])
box('ruin buttress',x1+.35,y0+.2,0,.7,.7,2.9,'conc');box('ruin ledge',(x0+x1)/2,y0-.2,2.9,x1-x0+.4,.12,.18,'conc')
for i in range(8):box('ruin quoin',x0,y0,i*.4,.5 if i%2 else .42,.42 if i%2 else .5,.36,'block',rec=False)
plate('fallen floor A',[G(808,192,1.2),G(845,172,2.0),G(856,182,1.7),G(846,203,.7)],.24);plate('fallen floor B',[G(852,176,1.6),G(880,160,2.1),G(896,170,1.6),G(885,185,.9),G(862,192,.7)],.24);plate('fallen floor C',[(24.5,31.2,.2),(26.8,31.4,.6),(26.5,33.4,1.0),(24.3,33.0,.4)],.24)
for i in range(4):box('ruin step',22.9+.0,y0-1.35+i*.33,0,1.3,.36,.18*(i+1),'conc')
for u,v in((733,196),(740,205),(746,210)):q=G(u,v,1.0);barrel(min(q[0],19.2),q[1],u)
# --- east walls ---
wall('east wall',(25.25,29.6),(24.6,17.9),2.5,'conc',.28);wall('east low wall',(26.7,29.5),(26.55,13.7),1.2,'conc',.42)
for y in(28.6,26.2,23.6):box('post',26.0,y,0,.2,.2,3.0,'conc')
for y0_,y1_ in((28.6,26.2),(26.2,23.6)):
    for z in(1.6,2.8):plank((26.0,y0_,z),(26.0,y1_,z),.05,.05,'steel')
# --- command bunker (SE) ---
cx0,cx1,cy0,cy1=15.78,24.55,9.05,17.82
wall('command N',(cx0,cy1),(cx1,cy1),2.7,'pink',.3,[(2.9,4.3,.95,2.05)]);wall('command W',(cx0,cy1),(cx0,13.55),2.7,'pink',.3)
wall('command E',(cx1,cy1),(cx1,cy0),2.7,'pink',.3,[(4.3,5.4,1.0,1.9)]);wall('command S',(cx1,cy0),(cx0,cy0),2.7,'pink',.3,top=[(0,2.75,0),(5.5,2.65,1),(7.0,2.5,1),(8.77,2.3,0)]);box('corner post',cx1+.1,cy0-.1,0,.6,.6,2.85,'conc')
slab('command roof NE',[(984,416),(1063,388),(1126,449,1),(1075,455,1),(1052,445,1),(1030,440,1),(1000,432,1)],2.72,.22);slab('command roof NW',[(870,455),(914,441),(915,451,1),(919,476,1),(917,492,1),(906,501)],2.72,.2)
plate('fallen wall W',[(*G(940,545,2.7)[:2],2.7),(*G(931,583)[:2],.0),(*G(882,592)[:2],0),(*G(905,565,1.5)[:2],1.5)],.24,'pink',.04)
FL=[(cx0+.1,cy0+.1),(cx1-.1,cy0+.1),(cx1-.1,cy1-.1),(cx0+.1,cy1-.1)];slab('command floor',FL,.04,.1,'floor',px=False,rec=False);BOX.pop()
plate('triangle slab',[G(1118,467,1.75),G(1064,513,.35),G(1106,527,.05)],.16)
for q in([(1050,527),(1075,517),(1092,530),(1085,544),(1060,538)],[(966,532),(1008,531),(1011,543),(976,557)],[(926,519),(951,511),(962,560),(940,543)],[(957,587),(977,581),(974,594),(962,592)],[(921,586),(938,590),(951,601),(945,613),(938,614)],[(1084,540),(1098,536),(1108,549),(1096,553)],[(1108,520),(1125,526),(1128,537),(1108,532)]):gslab(q,.22,.13,'slab',(random.uniform(-.06,.06),random.uniform(-.06,.06)))
q=G(948,484,.8);box('table',q[0],q[1]+.1,.72,1.7,1.0,.06,'pine',.1);[box('leg',q[0]+dx,q[1]+.1+dy,0,.08,.08,.72,'pine',rec=False) for dx in(-.7,.7) for dy in(-.4,.4)]
plate('ply',[(*G(947,470,1.)[:2],.86),(*G(988,483,.9)[:2],.86),(*G(953,497,.9)[:2],.86)],.04,'pine',.0,0);plate('ply2',[(*G(958,492)[:2],.35),(*G(972,506)[:2],.05),(*G(975,517)[:2],.05),(*G(963,510)[:2],.05)],.03,'pine',0,0)
for (u,v),w in(((1053,553),1.95),((1090,592),1.95)):
    q=G(u,v,.6);box('red bench',q[0],q[1],.0,w,.72,.6,'redwood',.03)
for k in range(1):
    q=G(1137,546,.95);crate(23.55,q[1]+.1,0,.95,1.05,.95,.0,'timber');q=G(1170,560,1.0);crate(23.5,q[1]+.15,0,1.15,1.2,1.05,.03,'pine')
# --- south collapsed bunker (elevation bunker) ---
bx0,bx1,by0,by1=4.8,11.5,7.75,16.2
wall('south N',(bx0,by1),(bx1,by1-.1),H,'conc',.3,[(1.7,2.6,1.0,1.95)],top=[(0,2.6,0),(1.6,2.6,1),(2.0,2.15,1),(3.4,2.2,1),(3.7,1.15,0),(4.9,1.15,1),(5.1,2.5,1),(6.7,2.7,0)]);wall('south W',(bx0,by1),(bx0,by0),H,'conc',.32,top=[(0,2.6,0),(4.8,2.5,1),(6.2,2.1,1),(8.4,1.5,0)])
wall('south E',(bx1,by1),(bx1,by0),H,'conc',.32,[(5.4,6.6,0,2.2)]);wall('south S',(bx0,by0),(bx1,by0),H,'conc',.32,[(2.4,3.6,0,2.2)],top=[(0,1.4,1),(1.8,2.3,1),(2.4,2.6,0),(6.7,2.6,0)])
wall('annex S',(bx1,6.0),(15.85,6.0),2.2,'conc',.3,[(1.6,2.7,0,2.1)]);wall('annex E',(15.85,6.0),(15.85,cy0),2.2,'conc',.3,top=[(0,2.2,1),(1.6,1.7,1),(3.0,2.1,0)]);wall('annex W',(bx1,by0),(bx1,6.0),2.2,'conc',.3)
slab('south floor',[(bx0+.1,by0+.1),(bx1-.1,by0+.1),(bx1-.1,by1-.1),(bx0+.1,by1-.1)],.04,.1,'floor',px=False);BOX.pop()
slab('south roof NW',[(602,590),(675,567,1),(684,575,1),(668,592,1),(662,603,1),(650,610,1),(640,622,1),(637,632),(625,640)],2.62,.18)
R1=[(*G(828,573,2.72)[:2],2.72),(*G(868,551,2.72)[:2],2.75),(*G(893,640,2.9)[:2],2.9),(*G(904,704,2.95)[:2],2.95),(*G(850,630,2.8)[:2],2.8)];plate('big slab 1',R1,.24,'roof',.05)
f3=lambda u,v,z:(*G3(u,v,z)[:2],z)
plate('big slab 2',[(*G(850,632,2.85)[:2],2.85),(*G(902,704,2.95)[:2],2.95),f3(942,690,2.75),f3(858,735,2.7),f3(838,716,2.7),(*G(770,717,2.72)[:2],2.7),(*G(791,708,2.75)[:2],2.75),(*G(792,682,2.8)[:2],2.8)],.26,'roof',.07)
plate('big slab 3',[(*G(899,620,1.9)[:2],1.9),(*G(985,620,2.05)[:2],2.05),(*G(1042,668,2.35)[:2],2.35),(*G(1098,746,2.45)[:2],2.45),(*G(1080,765,2.45)[:2],2.45),f3(985,690,2.4),f3(962,677,2.4),(*G(903,700,2.35)[:2],2.35)],.26,'roof',.07)
plate('slab SW',[f3(800,690,2.2),f3(842,722,2.0),f3(860,752,1.3),f3(800,752,1.2),f3(780,720,1.5)],.22,'roof',.06)
plate('leaning gable',[(*G(722,582,1.5)[:2],1.5),(*G(728,575,1.75)[:2],1.75),(*G(768,614)[:2],.05),(*G(726,628)[:2],.05)],.2)
for q in([(700,638),(735,643),(741,676),(687,667)],[(755,635),(773,637),(791,658),(773,664)],[(640,655),(655,650),(660,672),(646,676)]):gslab(q,.35 if q[0][0]==700 else .2,.14,'slab',(0,.04))
q=G(782,603,1.0);box('cabinet',10.85,q[1]+.1,0,.75,2.6,1.05,'darkred');box('cabinet top',11.15,q[1]+.1,1.05,.2,2.6,.35,'darkred');q=G(815,632,1.25);box('red cabinet',10.7,q[1]+.0,0,1.0,1.75,1.35,'redwood',.05);q=G(662,676,.6);box('desk',q[0]-.1,q[1],0,1.45,.65,.7,'redwood',.25)
# --- truck south-west and the sandbag choke ---
load('truck','sk/truck/m.glb');tx,ty=-3.25,16.35;put('truck',tx,ty,0,math.pi+.03,scale=.78,rec=True)
Mx=Matrix.Translation((-3.27,15.7,0))@Matrix.Rotation(.03,4,'Z')@Matrix.Scale(.78,4)
box('bed',0,0,1.2,2.68,4.9,2.12,'beam',M=Mx)
for i in range(17):box('slat',0,-2.32+i*.29,3.32,2.7,.21,.06,'beam',M=Mx,bevel=.008)
for q in(-1,1):box('rail',q*1.37,0,3.28,.1,5.0,.14,'beam',M=Mx);box('rail',0,q*2.47,3.28,2.84,.1,.14,'beam',M=Mx)
def bags(p0,p1,rows=3):
    p0,p1=np.array(p0,float),np.array(p1,float);L=np.linalg.norm(p1-p0);n=int(L/.62);yaw=math.atan2(*(p1-p0)[::-1])
    for r in range(rows):
        for i in range(n-(r%2)):
            q=p0+(p1-p0)*((i+.5+.5*(r%2))/n);bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=8,radius=1)
            for v in bm.verts:
                x,y,z=v.co;p=3.;k=(abs(x)**p+abs(y)**p+abs(z)**p)**(1/p);v.co=(x/k*.34,y/k*.19,z/k*.105)
            me=bpy.data.meshes.new('bag');bm.to_mesh(me);bm.free();[setattr(f,'use_smooth',True) for f in me.polygons];obj('bag',me,Matrix.Translation((q[0]+random.uniform(-.03,.03),q[1]+random.uniform(-.03,.03),.1+r*.18))@Matrix.Rotation(yaw+random.uniform(-.1,.1),4,'Z'),'bag',0)
    BOX.append(('sandbags','wall',*p0,*p1,.4,rows*.19,[],0))
bags((-5.6,22.9),(-5.5,17.2),4);bags((-8.7,22.6),(-6.0,23.5),2)
# --- real props ---
for n in('wooden_military_crate','old_military_crate','metal_jerrycan','cement_bag','painted_wooden_table','painted_wooden_chair_01','painted_wooden_shelves','drawer_cabinet','metal_office_desk','concrete_road_barrier_02','old_tyre','wooden_ladder_02'):
    if n=='old_military_crate':load(n,PH(n),lambda ms:{'old_military_crate':[o for o in ms if o.name.startswith('old_military_crate') and not any(k in o.name for k in('_b','lid_b'))] and [o for o in ms if o.matrix_world.translation.x<.0] or ms})
    else:load(n,PH(n))
for nm_,mt_ in(('painted_wooden_table','darkred'),('painted_wooden_chair_01','beam'),('drawer_cabinet','beam')):
    for o in LIB[nm_][0].objects:o.data.materials.clear();o.data.materials.append(MAT[mt_])
q=G(1000,456,.9);put('painted_wooden_table',21.3,16.45,0,.15,scale=.75);put('painted_wooden_chair_01',20.6,15.6,0,2.2);put('painted_wooden_chair_01',22.5,16.0,0,-.9);put('drawer_cabinet',23.6,16.9,0,-.3)
put('metal_office_desk',17.3,46.2,0,math.pi);put('painted_wooden_shelves',14.0,46.9,0,0,scale=1.6);put('wooden_military_crate',15.2,46.9,0,.05);put('wooden_military_crate',15.2,46.9,.46,.1)
for x,y,z,w in((-3.6,34.2,0,.1),(-3.6,34.2,.46,.05),(-2.9,35.2,0,1.6),(.2,33.6,0,.0),(1.0,34.4,0,1.5),(.2,33.6,.46,.1),(13.2,35.6,0,.2),(13.2,35.6,.46,.1),(20.6,27.4,0,.1),(21.7,27.4,0,.0),(20.6,27.4,.46,-.1),(6.3,35.5,0,1.57),(6.3,35.5,.46,1.5),(-5.2,42.0,0,0),(6.0,9.0,0,.4)):put('wooden_military_crate',x,y,z,w,rec=True)
for x,y,z,w in((13.4,33.6,0,1),(14.0,33.4,0,.4),(-2.2,33.8,0,.4),(10.6,14.8,1.05,.2)):put('metal_jerrycan',x,y,z,w)
for x,y,z,w in((16.6,36.4,0,.1),(16.7,36.5,.17,.4),(16.0,36.5,0,1.4)):put('cement_bag',x,y,z,w)
q=[G(676,304,0)[0],sy-.25];crate(q[0],q[1]+.1,0,1.25,1.0,.95,.08,'timber');crate(q[0]+.02,q[1]+.15,.95,.75,.75,.8,-.12)
for u,v,s,h in((380,190,.95,1.25),(405,178,.95,1.35)):q=G(u,v,h);crate(q[0],q[1],0,s,s,h/1.35 if h>1.3 else .9,.1);crate(q[0],q[1]+.05,.9,s*.9,s*.9,.65,-.05)
q=G(370,202);crate(q[0],q[1]+.2,0,.7,.7,.6,.4,'timber')
# --- mast ---
load('mast','sk/tower/m.glb')
for o in LIB['mast'][0].objects:o.data.materials.clear();o.data.materials.append(MAT['steel'])
q=G(764,140);tw=[q[0],q[1]]
m3=G(766,136);put('mast',m3[0],m3[1]+1.2,.5,.5,sc3=(4.2,4.2,9.));box('mast base',m3[0],m3[1]+1.2,0,3.4,3.4,.5,'roof',.5)
for a,b in(((*g(570,134),3.05),(*g(676,84),3.1)),((*g(676,84),3.1),(m3[0],m3[1],12.)),((25.5,35.0,5.9),(m3[0],m3[1],12.5))):
    a,b=Vector(a),Vector(b);cu=bpy.data.curves.new('cable','CURVE');cu.dimensions='3D';cu.bevel_depth=.018;sp=cu.splines.new('POLY');sp.points.add(15)
    for i in range(16):u=i/15;p=a.lerp(b,u);sp.points[i].co=(p.x,p.y,p.z-.5*(b-a).length/14*4*u*(1-u)*(.08 if a.z<3.2 and b.z<3.2 else 1),1)
    o=bpy.data.objects.new('cable',cu);COL.objects.link(o);cu.materials.append(MAT['wire'])
for u,v in((388,313),(405,332),(414,352)):
    q=G(u,v);L=[(math.cos(i/14*6.283)*(.22+.1*random.random()),math.sin(i/14*6.283)*(.14+.08*random.random())) for i in range(14)];prism('blood',L,Matrix.Translation((q[0],q[1],.035)),.004,'blood',bevel=0)
# chain-link above the south wall of the lane
def chain(p0,p1,z0,z1):
    m=bpy.data.materials.get('chain')
    if not m:
        m,t,b=nodes('chain');c=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(c.outputs['Object'],sp.inputs[0]);outs=[]
        for sg in('ADD','SUBTRACT'):
            a=t.nodes.new('ShaderNodeMath');a.operation=sg;t.links.new(sp.outputs[0],a.inputs[0]);t.links.new(sp.outputs[1],a.inputs[1]);f=t.nodes.new('ShaderNodeMath');f.operation='PINGPONG';f.inputs[1].default_value=.045;t.links.new(a.outputs[0],f.inputs[0]);l=t.nodes.new('ShaderNodeMath');l.operation='LESS_THAN';l.inputs[1].default_value=.006;t.links.new(f.outputs[0],l.inputs[0]);outs.append(l.outputs[0])
        mx=t.nodes.new('ShaderNodeMath');mx.operation='MAXIMUM';t.links.new(outs[0],mx.inputs[0]);t.links.new(outs[1],mx.inputs[1]);t.links.new(mx.outputs[0],b.inputs['Alpha']);b.inputs['Base Color'].default_value=(.09,.07,.055,1);b.inputs['Metallic'].default_value=.7;b.inputs['Roughness'].default_value=.6;MAT['chain']=m
    p0,p1=np.array(p0,float),np.array(p1,float);n=np.linalg.norm(p1-p0);e=(p1-p0)/n;me=bpy.data.meshes.new('chain');me.from_pydata([(0,z0,0),(n,z0,0),(n,z1,0),(0,z1,0)],[],[(0,1,2,3)]);obj('chain',me,frame((*p0,0),(*e,0),(e[1],-e[0],0)),'chain',0)
    for z in(z0+.03,z1):plank((*p0,z),(*p1,z),.05,.05,'steel')
    for i in range(4):q=p0+(p1-p0)*i/3;box('fp',*q,z0-.1,.06,.06,z1-z0+.1,'steel',rec=False)
chain((-5.5,23.6),(-1.6,23.35),1.0,2.05)
exec(open('nature.py').read())
import json;json.dump(BOX,open('boxes.json','w'))
