# python build.py <out folder> : the whole B-Day map -> map.bin (what is seen) and map.json (what is solid, doors, stairs, props, fires, scars).
# West to east, as on the owner's tactical map: beach with landing craft, sea wall, village and cathedral, river with three bridges, city block
# with the square, trenches and bunkers. Lanes: north (z -20), main avenue (z 0), south "Church Alley" (z 20).
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit;from kit import *
OUT=sys.argv[1];pi=math.pi
win=lambda a,b,lo=1.,hi=2.5,ar=0:(a,b,lo,hi,ar)
def floors(a0,a1,n,w=1.1,h0=3.3,lo=1.,hi=2.6,skip=()):
    """rows of windows on the upper floors"""
    out=[];k=max(1,int((a1-a0)/2.3));s=(a1-a0)/k
    for f in range(1,n):
        for i in range(k):
            if (f,i) not in skip:c=a0+s*(i+.5);out.append((c-w/2,c+w/2,f*h0+lo,f*h0+hi,0))
    return out
# ================================================================= the river: x -4..4, crossed five times
RX=4.;CROSS=[(-22.3,-17.2),(-12.3,-9.2),(-3.6,3.6),(9.2,12.3),(17.2,22.3)] # z from, to
GAPS=[];z=-27.
for a,b in CROSS:GAPS.append((z,a));z=b
GAPS.append((z,27.));WATER=[[-RX,RX,a,b] for a,b in GAPS]+[[-38,-34.3,-27,-11.6],[-38,-34.3,-8.8,5.2],[-38,-34.3,8.,27]] # nobody walks here; the two landing craft may be entered
def quay(x,s):
    """the stone bank: coping, wall down to the water, rail where it still stands"""
    for a,b in [(-46,-22.3)]+GAPS[1:-1]+[(22.3,46)]:
        wall('stone','z',x+s*.25,a,b,.0,.5,y0=-2.3,col=None,core='stone',tint=.8)
        u=a
        while u<b-.2:
            v=min(b,u+rng.uniform(1.2,1.9));box('stone',x-.3+s*.25,x+.3+s*.25,-.05,.17,u+.02,v-.02,tint=rng.uniform(.75,1.05),jag=.02);u=v
quay(-RX,-1);quay(RX,1)
for i,(a,b) in enumerate(CROSS): # abutments under the bridges, and the bank behind the slabs and the barge
    for x in(-RX-.25,RX+.25):wall('stone','z',x,a,b,-.02 if i%2 else -.3,.5,y0=-2.3,col=None,core='stone',tint=.7)
def rail(x,z0,z1):
    n=max(1,round((z1-z0)/1.4))
    for i in range(n+1):
        if rng.random()<.85:beam('steel',(x,0,z0+(z1-z0)*i/n),(x+rng.uniform(-.05,.05),1.02,z0+(z1-z0)*i/n),.07)
    for y in(.55,1.02):
        a=z0
        while a<z1:
            b=min(z1,a+rng.uniform(2,4))
            if rng.random()<.75:beam('steel',(x,y,a),(x+rng.uniform(-.1,.1),y+rng.uniform(-.12,.02),b),.05)
            a=b
for a,b in GAPS[1:-1]:rail(-RX-.1,a+.4,b-.4);rail(RX+.1,a+.4,b-.4)
def truss(z,side,h=3.5,L=5.2,torn=None):
    """one side of a steel arch bridge"""
    n=8;X=np.linspace(-L,L,n+1);Y=[.35+h*math.sin(pi*i/n)**.7 if 0<i<n else .35 for i in range(n+1)];keep=lambda i:torn is None or not(torn[0]<=i<torn[1])
    for i in range(n):
        if not keep(i):continue
        beam('steel',(X[i],Y[i],z),(X[i+1],Y[i+1],z),.30);beam('steel',(X[i],Y[i]-.02,z),(X[i+1],Y[i+1]-.02,z),.16)
        if 0<i:beam('steel',(X[i],.2,z),(X[i],Y[i],z),.16);beam('steel',(X[i],Y[i],z),(X[i+1] if i<n/2 else X[i-1],.35,z),.10)
    beam('steel',(-L,.12,z),(L,.12,z),.42);beam('steel',(-L,1.05,z),(L,1.05,z),.09)
    for x in(-L,L):box('stone',x-.35,x+.35,0,1.5,z-.35,z+.35,'concrete',tint=.8)
    solid('metal',-L,L,0,1.08,z-.16,z+.16)
def deck(a,b,m,girders=True):
    box(m,-RX-.6,RX+.6,-.32,-.012,a,b,tint=.8)
    if girders:
        for z in np.arange(a+.5,b,1.4):beam('steel',(-RX-.4,-.5,z),(RX+.4,-.5,z),.32)
# north bridge: planks on steel, half of its south truss shot away; main bridge: two arches; south bridge
deck(-22.3,-17.2,'planks');truss(-22.35,-1,3.1);truss(-17.15,1,3.1,torn=(4,7))
deck(-3.6,3.6,'conc');truss(-3.7,-1,4.3,5.6);truss(3.7,1,4.3,5.6,torn=(1,3))
deck(17.2,22.3,'planks');truss(17.15,-1,3.1,torn=(2,5));truss(22.35,1,3.1)
for z in(-19.8,0,19.8): # piers
    box('stone',-.8,.8,-2.4,-.5,z-2.8,z+2.8,tint=.65)
for i in range(16):x=rng.uniform(-4,4);z=rng.choice([-22,-17.4,17.4,22]);beam('steel',(x,.1,z),(x+rng.uniform(-1,1),rng.uniform(.4,1.4),z+rng.uniform(-.6,.6)),.09,tint=.7)
# a barge jammed across the canal, its deck level with both quays
def barge(x,z,L=9.6,W=2.9,y=0.,col=True,ry=0,m='steel'):
    R=rot(0,ry,0);n0=len(kit.SOUP);H=[];nose=1.3
    ring=lambda f,yy:[A(-L/2+nose*.5,yy,-W/2*f),A(L/2-nose,yy,-W/2*f),A(L/2,yy,0),A(L/2-nose,yy,W/2*f),A(-L/2+nose*.5,yy,W/2*f)]
    a,b=ring(1,.42),ring(.86,-1.5);T=[]
    for i in range(5):j=(i+1)%5;T+=[(b[i],a[i],a[j]),(b[i],a[j],b[j])]
    T+=[(a[0],a[1],a[2])] if 0 else [];add(m,np.array(T)@R.T+A(x,y,z),A(.55,.5,.52));c=ring(.9,.42);d=ring(.9,0.);T=[]
    for i in range(5):j=(i+1)%5;T+=[(a[i],c[j],a[j]),(a[i],c[i],c[j]),(c[i],d[j],c[j]),(c[i],d[i],d[j])]
    add(m,np.array(T)@R.T+A(x,y,z),A(.7,.6,.58));T=[(d[0],d[2],d[1]),(d[0],d[3],d[2]),(d[0],d[4],d[3])];add('planks' if m=='steel' else m,np.array(T)@R.T+A(x,y-.01,z),.75);return ring
barge(0,10.75);solid('metal',-4.,4.,0,.42,9.2,9.45);solid('metal',-4.,4.,0,.42,12.05,12.3)
for x in(-4.6,4.6):heap(x,8.6,.9,5,.22,False)
# the footbridge that came down: slabs lying in the water, flat enough to run over
for x0,x1,t in((-4.6,-1.7,1.),(-1.6,1.5,.9),(1.6,4.6,1.05)):
    v=CUBE*A(x1-x0,.34,3.0)@rot(rng.uniform(-.02,.02),rng.uniform(-.04,.04),rng.uniform(-.015,.015)).T+A((x0+x1)/2,-.18,-10.75);add('conc',v[CF],t*.8)
for s in(-1,1):
    for x in np.arange(-3.6,3.7,.9):chunk(x,-.7,-10.75+s*rng.uniform(1.6,2.1),rng.uniform(.5,1.1),'conc')
    rebar(-1.65,-.1,-10.75+s*.8,4,1);rebar(1.55,-.1,-10.75+s*.8,4,-1)
bags(-3.3,-10.2,-1.9,-10.2,3);bags(1.6,-11.6,3.0,-11.6,3)
# wrecks and craft in the water
barge(.4,-33,12,3.6,-.75,ry=pi/2+.12);barge(-1.2,31,12,3.6,-.7,ry=pi/2-.1);barge(1.1,6.4,0+4.2,1.7,-1.0,ry=.5)
# ================================================================= beach
for a,b,h in((-26,-22.6,1.75),(-17,-10.7,1.75),(-8.6,-3.2,1.75),(3.2,8.4,1.75),(10.8,17,1.75),(22.6,26,1.75)):
    cut=[(a,h),(b,h)]
    if a==-17:cut=[(-17,h),(-12,h),(-11.5,1.2),(-10.7,.5)]
    if a==-8.6:cut=[(-8.6,.7),(-7.9,h),(-3.2,h)]
    if b==8.4:cut=[(3.2,h),(7.4,h),(8.4,.8)]
    if a==10.8:cut=[(10.8,.6),(11.6,h),(17,h)]
    wall('conc','z',-25.1,a,b,cut,.62,core='conc',rag=.2)
    if len(cut)==2:box('conc',-25.5,-24.7,1.7,1.86,a,b)
heap(-25.4,-9.6,1.3,14,.28,False,('conc','conc','debris'));heap(-25.6,9.6,1.3,14,.28,False,('conc','conc','debris'))
prop('lcvp_v416',-35.2,-10.2,0);prop('lcvp_v416',-35.6,6.6,0.06)
for z in(-10.2,6.6):
    for s in(-1.5,1.5):solid('metal',-41,-29.7,0,1.75,z+s-.12,z+s+.12)
prop('lcvp_v416',-36.6,20.6,.5,-.75);solid('metal',-38,-31.4,0,1.2,18.6,22.4);fire(-35.2,.9,20.4,1.5,17,1)
for x,z,r,c in((-29.4,-15.6,.3,1),(-28.4,-4.4,1.1,1),(-30.6,-2.2,2.0,0),(-29.8,1.6,.7,1),(-27.8,12.4,.2,1),(-31.2,14.6,1.4,1),(-28.6,-20.6,.9,1),(-31.4,-20.2,.1,0),(-28.8,23.6,.5,0),(-31.8,1.9,.4,0),(-27.6,5.9,1.9,0),(-32.6,-24,.3,0)):prop('hedgehog_v416',x,z,r,col=(1.5,1.35,1.15) if c else None)
bags(-28.9,-8.4,-27.2,-7.4,4);bags(-27.4,-11.9,-27.4,-13.6,4);bags(-28.6,8.2,-26.9,8.2,4);bags(-28.4,18.9,-28.4,20.9,5)
prop('sherman_v416',-28.9,-25.0,1.2);solid('metal',-31.6,-26.3,0,2.2,-26,-23.4);fire(-28.6,2.1,-25,1.2,13,1)
for i in range(9): # posts driven into the sand
    x,z=-33.2+rng.uniform(-.4,1.8),-23+i*5.6+rng.uniform(-1,1)
    if abs(z+10.2)>2.4 and abs(z-6.6)>2.4 and z<18:beam('beam',(x,-.3,z),(x+rng.uniform(-.3,.1),rng.uniform(1.2,1.9),z+rng.uniform(-.2,.2)),.2,6,.7);solid('wood',x-.14,x+.14,0,1.4,z-.14,z+.14)
wire(-26.6,-16.6,-26.6,-11.4);wire(-26.5,11.2,-26.5,16.6);wire(-26.6,-8,-26.6,-3.8)
prop('crate_v402',-26.1,-6.4,.2,col=(1,.7,.55),kind='wood');prop('jerrycan',-26.2,-5.6,.6);prop('barrel_red_v402',-26.2,13.6,.4,col=(.6,.6,.9));prop('barrel_red_v402',-26.7,14.2,1.4,col=(.6,.6,.9))
scatter(-34,-25.6,-25,25,60,('conc','stone','beam'),(.05,.2))
# ================================================================= cathedral, south of the avenue
S='stone'
wall(S,'z',-22,5,16,[(5,6.4),(8.6,9.2),(10.5,11),(12.1,8.4),(13,5.2),(16,3.9)],.75,[(9.4,11.6,0,2.75,'r'),(9.35,11.65,4.5,6.8,'o'),(6.2,7.1,1.5,4.2,'g'),(13.9,14.8,1.5,3.6,'g')],core=S)
wall(S,'x',5,-22,-8,[(-22,6.6),(-16.4,6.9),(-13.2,5.6),(-12.6,3.2),(-12.3,.35),(-10.4,.35),(-9.9,2.4),(-8,4.6)],.7,[(-20.9,-19.5,1.5,5.3,'g'),(-18.1,-16.7,1.5,5.3,'g'),(-15.2,-13.7,0,2.9,'g')],core=S)
wall(S,'x',16,-22,-12.2,[(-22,4.2),(-19,6.6),(-15,6.6),(-12.2,7)],.7,[(-21.1,-19.7,1.5,5.0,'g'),(-18.4,-17,1.5,5.2,'g'),(-15.3,-13.8,0,2.9,'g')],core=S)
wall(S,'z',-8,5,12.2,[(5,4.4),(6.8,4.9),(7.3,1.0),(7.5,.3),(9.5,.3),(9.8,2.2),(12.2,5.2)],.7,[(10.3,11.4,1.4,3.6,'g')],core=S)
T0,T1,Z0,Z1=-12.2,-8,12.2,16.35 # the bell tower
bell=lambda a,b:(a,b,9.2,12.4,'g')
wall(S,'z',T0,Z0,Z1,[(Z0,15.2),(14.6,14.8),(Z1,11.4)],.6,[(13.4,14.9,0,2.6,'r'),bell(13.4,15.1)],core=S,rag=.5)
wall(S,'z',T1,Z0,Z1,[(Z0,14.4),(13.6,15),(Z1,13.6)],.6,[(13.4,14.9,0,2.6,'r'),bell(13.4,15.1)],core=S,rag=.5)
wall(S,'x',Z0,T0,T1,[(T0,15.2),(-10.4,15.4),(T1,14.4)],.6,[bell(-11,-9.2),(-10.6,-9.7,5,6.6,'g')],core=S,rag=.4)
wall(S,'x',Z1,T0,T1,[(T0,11.4),(-10.6,9.0),(-10,8.6),(T1,13.6)],.6,[bell(-11,-9.2),(-10.6,-9.7,4.6,6.4,'g')],core=S,rag=.6)
for x in(T0,T1):
    for z in(Z0,Z1):box(S,x-.5,x+.5,0,8.4,z-.5,z+.5,'concrete',tint=.9);box(S,x-.42,x+.42,8.4,8.7,z-.42,z+.42)
for y in(4.1,8.5):
    for a in(Z0-.42,Z1+.3):box(S,T0-.4,T1+.4,y,y+.24,a,a+.12)
    for a in(T0-.42,T1+.3):box(S,a,a+.12,y,y+.24,Z0-.4,Z1+.4)
for i in range(7):a=rng.uniform(0,6.28);beam('char',(-10.1+1.7*math.cos(a),13.2,14.3+1.7*math.sin(a)),(-10.1+.5*math.cos(a),rng.uniform(15.5,18.5),14.3+.5*math.sin(a)),.2)
beam('char',(-12,8.7,12.6),(-8.3,8.7,16),.26);beam('char',(-12,8.7,16),(-8.3,8.7,12.6),.26);box('steel',-10.5,-9.7,7.4,8.4,13.9,14.7,tint=A(.8,.6,.35))# the bell
for x in(-21.4,-16.0,-12.75): # buttresses
    for z,s in((5,-1),(16,1)):
        if s>0 and x==-12.75:continue
        h=4.6 if x!=-12.75 else 2.6;box(S,x-.35,x+.35,0,h,z+s*.3,z+s*1.0,'concrete',tint=.92);add(S,[[(x-.35,h,z+s*1.0),(x+.35,h,z+s*1.0),(x+.35,h+.8,z+s*.3)][::s],[(x-.35,h,z+s*1.0),(x+.35,h+.8,z+s*.3),(x-.35,h+.8,z+s*.3)][::s]],.9)
for x,z,h in((-19,8.1,5.6),(-15.6,8.1,2.3),(-12.6,8.1,1.1),(-19,12.9,4.6),(-15.6,12.9,5.4)): # columns of the nave
    box(S,x-.48,x+.48,0,.42,z-.48,z+.48);beam(S,(x,.42,z),(x,h,z),.62,8,.95);solid('concrete',x-.34,x+.34,0,h,z-.34,z+.34)
    if h>4:box(S,x-.45,x+.45,h-.1,h+.25,z-.45,z+.45)
    else:heap(x+.6,z+.4,.7,6,.2,False,(S,S,'debris'))
for a,b,z in((-19,-15.6,12.9),): # the arch that still stands
    n=8;c=(a+b)/2;r=(b-a)/2
    for i in range(n):p,q=pi*i/n,pi*(i+1)/n;beam(S,(c+r*math.cos(p),4.7+1.5*math.sin(p),z),(c+r*math.cos(q),4.7+1.5*math.sin(q),z),.5,tint=.9)
slab(-21.6,-19.6,5.4,8.3,2.9,.26,('+z',));box('planks',-19.7,-19.35,2.68,2.9,5.6,7.1);RAMP0=ramp('x',-1,-17.05,6.35,4.7,1.5,0,2.9,'planks',12)
box('planks',-19.45,-19.38,2.9,3.75,7.25,8.1,'wood')
heap(-15.2,10.6,1.9,34,.95,True,(S,S,'debris','tiles'));heap(-10.4,6.4,1.5,16,.3,False,(S,'debris'));heap(-12.6,3.9,1.6,20,.34,False,(S,S,'debris'));heap(-21.2,14.8,1.2,12,.45,True,(S,'debris'))
box(S,-10.2,-9.2,0,1.05,9.9,11.6,'concrete');box(S,-10.3,-9.1,1.05,1.17,9.8,11.7)
for x,z,r in((-20.6,10.0,.1),(-18.0,9.4,.35),(-17.7,11.6,-.2),(-13.0,10.4,1.2)): # pews
    R=rot(0,r,0)
    for c,s in(((0,.42,0),(.42,.05,2.1)),((-.2,.75,0),(.05,.5,2.1)),((0,.22,.95),(.42,.44,.06)),((0,.22,-.95),(.42,.44,.06))):obox('beam',A(*c)@R.T+A(x,0,z),s,R,.55)
    solid('wood',x-.25,x+.25,0,.85,z-.95,z+.95)
for a,b in(((-21.5,6.4,7),(-15.5,.4,12.2)),((-21.5,5.6,14),(-16.2,.5,9.4)),((-14,6.2,5.4),(-11.6,.3,11)),((-20,6.5,5.2),(-18.6,3.6,15.8)),((-17,6.7,5.2),(-16.6,6.5,15.8)),((-13.4,.3,8.8),(-10.8,2.5,13)),((-20.6,.2,12.6),(-18.4,3.4,15.6))):beam('char',a,b,.24)
fire(-13.2,.2,11.6,1.0,0,1);fire(-10.2,8.8,14.2,1.7,20,1);scar('soot',-10.4,7.6,16.68,3.6,n=(0,1));scar('soot',-10.2,13.6,11.86,3.2,n=(0,-1));scar('holes',-19.2,2.6,4.6,2.4,n=(0,-1));scar('holes',-13,3,16.4,2.2,n=(0,1))
# ================================================================= houses, north of the avenue
P='plaster'
def house(x0,x1,z0,z1,S_,N_,W_,E_,tint,h0=7):
    for ax,c,a,b,q in(('x',z1,x0,x1,S_),('x',z0,x0,x1,N_),('z',x0,z0,z1,W_),('z',x1,z0,z1,E_)):
        if q:wall(P,ax,c,a,b,q[0],.42,q[1],inner=P,tint=tint,trim='conc' if len(q)<3 else None)
ta=A(1,.93,.80);house(-22.6,-16,-16,-5,
 ([(-22.6,6.8),(-20.2,7.1),(-18.8,6.2),(-17.6,4.2),(-16,3.2)],[(-19.7,-18.3,0,2.35),win(-22,-20.9),win(-21.9,-20.9,4,5.5),(-19.6,-18.6,4,5.5)]),
 ([(-22.6,4.4),(-21,6.6),(-18.6,5.6),(-17.4,2.8),(-16,1.4)],[(-20.6,-19.2,0,2.35),win(-22.2,-21.2),win(-18.6,-17.5),win(-20.5,-19.4,4,5.4)]),
 ([(-16,4.6),(-13,3.2),(-11.4,2.6),(-9.4,5.4),(-5,6.9)],[(-12,-10.6,0,2.3),win(-15.1,-14),win(-8.7,-7.6),win(-8.6,-7.6,4,5.5)]),
 ([(-16,1.2),(-13.4,2.8),(-12.6,.3),(-10.6,.3),(-10,2.6),(-5,3.4)],[]),ta)
slab(-17.65,-16.3,-5.55,-5.25,2.9,.26);wall(P,'x',-10.6,-22.4,-18.1,[(-22.4,3.4),(-20,2.9),(-18.1,.9)],.24,[(-20.2,-18.9,0,2.2)],tint=A(.75,.85,.8))
ramp('z',1,-17.0,-7.95,4.4,1.3,0,2.9,'beam',12);slab(-22.35,-17.7,-10.4,-5.3,2.9,.26,('-z',));box('beam',-17.7,-17.62,2.9,3.8,-9.9,-7.3,'wood')
heap(-17.2,-13.9,1.5,20,.7);heap(-15.6,-11.6,1.3,14,.28,False);heap(-20.9,-14.2,.9,8,.3,False)
tb=A(.86,.92,.98);house(-13.6,-8,-15.2,-5,
 ([(-13.6,3.4),(-12.2,5.2),(-10.2,6.4),(-8,6.8)],[(-11.6,-10.2,0,2.35),win(-13.1,-12.1),win(-9.6,-8.5),win(-9.6,-8.5,4,5.5),win(-11.4,-10.3,4,5.4)]),
 ([(-13.6,2.2),(-12.6,.3),(-10.8,.3),(-10.2,3.1),(-8,5.8)],[win(-9.6,-8.6)]),
 ([(-15.2,2.2),(-12,3.4),(-5,3.4)],[(-9.4,-7.9,0,2.3),win(-13.6,-12.6),win(-6.8,-5.8)]),
 ([(-15.2,5.8),(-12.6,6.9),(-10.4,5.0),(-7.4,6.4),(-5,6.8)],[(-11.6,-10.1,0,2.35),win(-14.3,-13.3),win(-8.6,-7.5),win(-6.9,-5.8),win(-14.3,-13.3,4,5.5),win(-8.6,-7.5,4,5.5)]),tb)
slab(-11.6,-8.2,-14.8,-12.6,3.05,.24,('-x','+z'));slab(-10.2,-8.2,-7.6,-5.2,3.05,.24,('-x','-z'))
def roof(x0,x1,z0,z1,y0,y1,axis,n=6):
    """what is left of a tiled roof: a torn slope on charred rafters"""
    k=max(3,round((x1-x0)/.8)) if axis=='x' else max(3,round((z1-z0)/.8));T=[]
    P_=(lambda u,v:(x0+(x1-x0)*u,y0+(y1-y0)*v,z0+(z1-z0)*v)) if axis=='x' else (lambda u,v:(x0+(x1-x0)*v,y0+(y1-y0)*v,z0+(z1-z0)*u))
    e=[rng.uniform(.35,1) for _ in range(k+1)]
    for i in range(k):
        a,b=P_(i/k,0),P_((i+1)/k,0);c,d=P_((i+1)/k,e[i+1]),P_(i/k,e[i]);q=[(a,b,c),(a,c,d)];f=np.cross(A(*b)-A(*a),A(*c)-A(*a))[1]>0;T+=q if f else [t[::-1] for t in q]
    add('tiles',T);add('beam',[[A(*p)-A(0,.09,0) for p in t[::-1]] for t in T],.5)
    for i in range(k+1):a,b=A(*P_(i/k,0)),A(*P_(i/k,min(1.15,e[i]+rng.uniform(.05,.4))));beam('char',a-A(0,.18,0),b-A(0,.18,0),.14)
roof(-13.2,-7.6,-4.6,-8.6,6.2,8.9,'x');roof(-22.9,-19,-4.6,-8.2,6.6,9.2,'x');roof(-7.6,-10.6,-15.4,-10.6,5.6,8.0,'z')
heap(-11.8,-14.6,1.7,22,.35,False,('brick','tiles','debris','brick'));heap(-12.6,-10.8,1.1,12,.55,True,('brick','tiles','debris'))
fire(-9.0,3.2,-13.8,1.3,16,1);fire(-20.6,3.0,-9.2,.9,0,1);scar('soot',-9.1,5.9,-4.77,2.4,n=(0,1));scar('soot',-7.77,6.0,-13.8,2.4,n=(1,0));scar('holes',-21,3.2,-4.77,2.2,n=(0,1));scar('holes',-7.77,2.2,-9.2,2.0,n=(1,0))
prop('painted_wooden_cabinet',-22.1,-13.2,pi/2,col=(.5,1.1,1.6),kind='wood');prop('metal_office_desk',-9.2,-6.3,0,col=(1.5,.75,.78),kind='wood')
# ================================================================= apartments, north side of the city
tc=A(.90,.88,.86);C0,C1,D0,D1=-16.2,-7,6.6,12.4
wall(P,'x',C1,D0,D1,[(D0,1.3),(7.4,2.6),(8.6,3.6),(9.6,6.6),(11,9.4),(D1,10.2)],.45,[(8.7,10.1,0,2.4),win(10.7,11.8),win(10.7,11.8,4.2,5.8),(10.7,11.8,7.5,9.0),win(7.2,8.2)],inner=P,tint=tc,trim='conc')
wall(P,'x',C0,D0,D1,[(D0,9.6),(D1,10.4)],.45,[(9.6,11,0,2.4),win(7.2,8.3),win(7.2,8.3,4.2,5.8),win(9.7,10.8,4.2,5.8),win(7.2,8.3,7.5,9.1),win(9.7,10.8,7.5,9.1)],inner=P,tint=tc,trim='conc')
wall(P,'z',D0,C0,C1,[(C0,9.6),(-13.8,9.0),(-12.4,6.6),(-10.2,4.4),(-8.4,2.7),(C1,1.3)],.45,[(-12.7,-11.2,0,2.4),win(-15.4,-14.3),win(-15.4,-14.3,4.2,5.8),win(-12.6,-11.5,4.2,5.8),win(-15.4,-14.3,7.5,9.0),win(-10,-8.9)],inner=P,tint=tc,trim='conc')
wall(P,'z',D1,C0,C1,[(C0,10.4),(-11,9.6),(C1,10.2)],.4,[(-14.2,-12.7,0,2.4),win(-9.6,-8.5,4.2,5.8),win(-12.6,-11.5,4.2,5.8),win(-9.6,-8.5,7.5,9.0)],inner=P,tint=tc,trim='conc')
ramp('x',1,9.6,-15.1,4.2,1.4,0,3.1,'beam',12);slab(11.9,12.2,-15.9,-14.4,3.1,.28);slab(10.3,12.2,-14.35,-7.25,3.1,.28,());slab(6.85,9.2,-15.9,-15.7,3.1,.28);box('conc',10.2,10.32,3.1,3.95,-14.3,-11,'concrete')
slab(9.4,12.2,-15.95,-12.6,6.4,.28,('-x','+z'));slab(6.85,8.8,-15.95,-13.4,6.4,.28,('+x','+z'),col=False)
heap(7.3,-7.4,1.9,34,.75,True,('conc','brick','debris','plaster'));heap(8.6,-9.8,1.5,16,.33,False,('conc','brick','debris'));heap(6.0,-9.8,1.3,16,.3,False,('conc','brick','debris'))
v=CUBE*A(3.2,.26,2.6)@rot(.1,.2,-.62).T+A(8.3,1.25,-11.8);add('conc',v[CF],.85);solid('concrete',7.6,8.9,0,1.5,-12.6,-11.0);rebar(9.5,2.2,-11.8,5,1)
fire(11.2,6.5,-14.4,1.5,21,1);fire(7.0,.55,-8.0,.9,0,1);scar('soot',11.3,9.0,-6.75,2.8,n=(0,1));scar('soot',6.35,8.4,-14.8,2.6,n=(-1,0));scar('holes',6.35,2.6,-14.2,2.2,n=(-1,0));scar('holes',11.4,2.6,-6.75,2.0,n=(0,1))
E0,E1=14.2,19.4;td=A(1,.90,.82)
wall(P,'x',C1,E0,E1,[(E0,7.6),(16,7.0),(17.4,5.4),(E1,4.2)],.45,[(14.8,16.4,0,2.8),(17.1,18.7,0,2.8),win(15,16.1,4.2,5.8),win(17.2,18.2,4,5.2)],inner=P,tint=td,trim='conc')
wall(P,'x',-15.6,E0,E1,[(E0,7.6),(16.4,6.4),(17.2,3.0),(E1,1.8)],.45,[(14.9,16.3,0,2.4),win(17.4,18.4,1,2.2)],inner=P,tint=td)
wall(P,'z',E0,-15.6,C1,[(-15.6,7.6),(-11.6,6.8),(C1,7.6)],.4,[(-10.6,-9.1,0,2.4),win(-13.6,-12.5),win(-13.6,-12.5,4.2,5.8),win(-10.4,-9.3,4.2,5.8)],inner=P,tint=td,trim='conc')
wall(P,'z',E1,-15.6,C1,[(-15.6,1.6),(-13.6,.3),(-11.4,.3),(-10.8,2.8),(C1,4.2)],.45,[win(-9.6,-8.5)],inner=P,tint=td)
slab(14.4,16.6,-15.4,-7.2,3.2,.28,('+x',));heap(18.6,-12.6,1.6,20,.4,False,('conc','brick','debris'));heap(17.7,-14.2,1.2,12,.6,True)
box('beam',15.0,17.4,0,1.0,-10.6,-10.0,'wood',tint=.7);prop('painted_wooden_shelves',14.65,-12.0,pi/2,col=(.45,1.2,1.7),kind='wood');fire(16.0,3.4,-14.0,1.2,15,1);scar('soot',15.5,6.6,-6.75,2.4,n=(0,1))
# ================================================================= factory, south side of the city
B='brick';F0,F1,G0,G1=6.6,19.4,7,16;tf=A(.9,.8,.78)
bigw=lambda a,b:(a,b,1.3,3.9,'r')
wall(B,'x',G0,F0,F1,[(F0,6.4),(15.4,6.4),(16.2,4.6),(17.2,3.2),(F1,5.6)],.5,[(9.4,12.0,0,3.3),bigw(7.2,8.6),bigw(13.1,14.5),bigw(17.6,18.9)],tint=tf,trim='stone')
wall(B,'x',G1,F0,F1,[(F0,5.8),(9,6.4),(13.4,6.4),(14.2,2.8),(14.6,.3),(16.9,.3),(17.4,3.6),(F1,6.4)],.5,[(8.2,9.8,0,2.6),bigw(11.2,12.6)],tint=tf,trim='stone')
gable=[(G0,6.4),(9.4,8.6),(11.5,9.7),(13.6,8.6),(G1,6.4)]
wall(B,'z',F0,G0,G1,[(G0,6.4),(9.4,8.6),(11.5,9.7),(12.6,7.2),(14.4,5.8),(G1,5.8)],.5,[(10.7,12.3,0,2.8,'r'),bigw(8.1,9.5),bigw(13.5,14.9),(10.7,12.3,5.2,7.2,'r')],tint=tf,trim='stone')
wall(B,'z',F1,G0,G1,gable,.5,[(9.2,10.9,0,2.8,'r'),bigw(12.4,13.8),(10.7,12.3,5.2,7.2,'r')],tint=tf,trim='stone')
def frame(x,fallen=False):
    if fallen:beam('steel',(x,6.2,G0+.3),(x+1.2,.3,12.2),.2);beam('steel',(x+1.2,.3,12.2),(x+.8,.2,14.8),.2);return
    beam('steel',(x,6.2,G0+.2),(x,6.2,G1-.2),.16)
    for a,b in((G0+.2,11.5),(G1-.2,11.5)):beam('steel',(x,6.2,a),(x,8.9,b),.18)
    for z,y in((9.2,7.4),(11.5,8.9),(13.8,7.4)):beam('steel',(x,6.2,z),(x,y,z),.1)
for x in(8.4,10.6,12.8):frame(x)
frame(15,True)
for z,y in((8.4,6.95),(9.9,7.9),(13.1,7.9),(14.6,6.95)):beam('steel',(F0,y,z),(rng.uniform(12.5,14.5),y-rng.uniform(0,.3),z),.1)
for x in np.arange(6.9,13,1.0):
    for z0_,z1_,y0_,y1_ in((7.0,9.2,6.4,7.8),(9.2,11.4,7.8,9.1),(13.8,16,7.8,6.4)):
        if rng.random()<.62:v=[(x,y0_+.12,z0_),(x,y1_+.12,z1_),(x+.98,y1_+.12,z1_),(x+.98,y0_+.12,z0_)];add('steel',[(v[0],v[1],v[2]),(v[0],v[2],v[3])],A(.8,.62,.55));add('steel',[(v[0],v[2],v[1]),(v[0],v[3],v[2])],.5)
for x,z in((10.6,11.5),(15,11.5)):beam('steel',(x,0,z),(x,6.2 if x<12 else 3.1,z),.3);solid('metal',x-.17,x+.17,0,5 if x<12 else 3,z-.17,z+.17)
beam('steel',(12.2,.95,13.4),(15.0,.95,13.4),1.6,10,A(.8,.7,.65));solid('metal',12.2,15,0,1.75,12.65,14.15);box('stone',12.5,13,0,.4,12.8,14,tint=.7);box('stone',14.2,14.7,0,.4,12.8,14,tint=.7);beam('steel',(13.6,1.7,13.4),(13.6,4.6,13.4),.34,8)
box('steel',7.3,8.9,0,1.15,9.2,10.2,'metal',tint=A(.6,.75,.7));box('steel',7.6,8.2,1.15,1.7,9.4,10.0,tint=.8);prop('crate_v402',11.9,9.2,.3,col=(1,.7,.55),kind='wood');prop('crate_v402',11.85,9.2,.15,.52);prop('crate_v402',17.6,12.4,1.2,col=(1,.7,.55),kind='wood')
heap(15.8,15.7,1.8,30,.33,False,('brick','brick','debris'));heap(16.6,8.0,1.4,18,.55,True,('brick','brick','debris'));heap(9.6,14.4,1.1,12,.6,True,('brick','debris'))
CH=(18.0,14.6) # the chimney
beam(B,(CH[0],0,CH[1]),(CH[0],12.6,CH[1]),2.1,12,A(.85,.72,.7),1.6);solid('concrete',CH[0]-.95,CH[0]+.95,0,12,CH[1]-.95,CH[1]+.95);box('stone',CH[0]-1.1,CH[0]+1.1,0,.7,CH[1]-1.1,CH[1]+1.1)
for i in range(12):a=i*pi/6;wh=rng.uniform(.2,1.6);b=(CH[0]+.72*math.cos(a),12.5,CH[1]+.72*math.sin(a));beam(B,b,(b[0],12.5+wh,b[2]),.36,tint=.8)
fire(8.2,.2,14.8,1.0,0,1);fire(14.2,5.4,8.2,1.6,20,1);scar('soot',13.8,5.7,6.73,2.8,n=(0,-1));scar('soot',6.33,6.4,13.9,2.6,n=(-1,0));scar('holes',12.7,2.2,6.73,2.2,n=(0,-1));scar('holes',10.4,3.2,16.27,2.4,n=(0,1))
# ================================================================= the square: kept open in the middle for what will fall there
scar('crater',12.6,0,0,4.6);scar('scorch',12.6,0,0,8.5)
for i in range(18):a=i*pi/9+rng.uniform(-.1,.1);r=rng.uniform(2.1,2.7);chunk(12.6+r*math.cos(a),0,r*math.sin(a),rng.uniform(.18,.42),rng.choice(['conc','debris','stone']))
prop('opel_v416',9.2,-3.9,.35,col=(5.6,2.0,2.0));fire(8.0,1.5,-3.7,1.2,14,1)
bags(16.6,2.6,16.6,5.0,5);bags(14.9,5.1,16.5,5.1,5);bags(16.9,-3.2,16.9,-5.2,5);bags(7.2,3.4,7.2,5.2,4)
prop('burnt_sedan_v402',10.6,5.0,1.9,col=(4.3,1.8,1.35));heap(14.7,-4.6,1.4,18,.62,True,('conc','brick','debris'))
box('stone',12.0,13.2,0,.7,5.4,6.0,'concrete');prop('crate_v402',17.4,-1.9,.5,col=(1,.7,.55),kind='wood')
# ================================================================= the lanes
prop('sherman_v416',.7,1.15,2.86,col=(5.7,2.6,2.3));fire(1.5,2.2,1.1,1.1,14,1);bags(-5.6,-3.0,-5.6,-.9,5);bags(6.4,-2.6,6.4,-.6,4)
prop('halftrack_v416',-12.4,1.75,3.05,col=(5.4,2.0,2.0));heap(-17.3,-1.7,1.7,26,.85,True,('stone','brick','debris'));bags(-8.4,-2.8,-6.6,-2.8,5);bags(-20.8,.4,-20.8,2.4,5)
prop('burnt_sedan_v402',-23.2,-2.0,.4,col=(4.3,1.8,1.35));prop('jersey_barrier',-6.0,2.6,pi/2,col=(1.6,.55,.95),kind='concrete')
# north lane
prop('burnt_suv_v402',-17.6,-19.2,.25,col=(4.6,1.9,1.6));fire(-16.4,1.0,-19.3,1.0,11,1);heap(-11.2,-21.0,1.5,22,.75);bags(-2.6,-21.4,-2.6,-19.4,5);bags(2.8,-19.6,2.8,-17.7,5);bags(-7.2,-17.6,-5.4,-17.6,4)
prop('truck_v402',11.6,-19.9,.12,col=(6,2.3,2.4));prop('hedgehog_v416',17.0,-20.9,.5,col=(1.5,1.35,1.15));prop('hedgehog_v416',18.6,-18.6,1.5,col=(1.5,1.35,1.15));bags(-22.6,-18.0,-20.8,-18.0,4)
# south lane, Church Alley
prop('burnt_sedan_v402',-18.6,20.4,2.9,col=(4.3,1.8,1.35));heap(-9.6,18.9,1.5,22,.8,True,('stone','stone','debris'));bags(-13.8,20.4,-13.8,22.2,5);bags(-2.8,17.8,-2.8,19.6,5);bags(3.0,19.9,3.0,21.8,5)
prop('burnt_suv_v402',10.4,20.3,2.95,col=(4.6,1.9,1.6));fire(9.4,1.0,20.4,1.1,13,1);heap(15.7,18.4,1.4,18,.7,True,('brick','brick','debris'));bags(17.8,21.0,19.6,21.0,4);prop('barrel_red_v402',7.2,17.2,.4,col=(.6,.6,.9))
for x,z,r in((-22.6,17.9,.1),(-21.4,18.3,-.1),(-20.2,17.7,.05),(-16.0,18.0,.1),(-14.9,17.6,-.15)): # gravestones by the church
    R=rot(rng.uniform(-.12,.12),r,rng.uniform(-.1,.1));obox('stone',(x,.45,z),(.62,.95,.14),R,.8);obox('stone',(x,.06,z),(.8,.16,.34),R,.7);solid('concrete',x-.3,x+.3,0,.9,z-.1,z+.1)
# street between the city and the ridge
prop('halftrack_v416',21.0,-11.6,pi/2+.1,col=(5.4,2.0,2.0));prop('tank_v402',21.2,11.4,pi/2-.2,col=(6.2,2.9,2.1));fire(21.3,2.0,10.6,1.0,12,1)
# ================================================================= ridge: trenches, bunkers, guns
for a,b in((-26,-22.7),(-17.4,-11.2),(-9.4,-4.2),(4.2,9.4),(11.2,17.4),(22.7,26)):bank('z',23.6,a,b,1.15,1.2,posts=1)
for a,b in((-24.4,-19.6),(-15.8,-8.6),(8.6,15.8),(19.6,24.4)):bank('z',26.4,a,b,1.1,1.0,posts=-1,crown=False)
bags(25.6,-1.7,25.6,1.7,6);bags(24.1,-5.2,24.1,-4.2,3,False)
for z0_,z1_ in((-22.2,-4.2),(4.2,22.2)): # duckboards in the trench
    z=z0_
    while z<z1_:
        if rng.random()<.85:box('planks',24.45,25.65,.0,.05,z,z+.2,tint=rng.uniform(.55,.95))
        z+=.33
def bunker(x0,x1,z0,z1,h,t,slits,doors,tint=1.):
    for ax,c,a,b,k in(('z',x0+t/2,z0,z1,'W'),('z',x1-t/2,z0,z1,'E'),('x',z0+t/2,x0+t,x1-t,'N'),('x',z1-t/2,x0+t,x1-t,'S')):
        wall('conc',ax,c,a,b,h,t,[(p,q,1.05,1.6) for s,p,q in slits if s==k]+[(p,q,0,2.1) for s,p,q in doors if s==k],core='conc',tint=tint)
    box('conc',x0-.35,x1+.35,h,h+.55,z0-.35,z1+.35,'concrete',tint=tint,open_=())
    for s,p,q in slits: # the stepped mouth of each firing slit
        if s=='W':box('conc',x0-.22,x0,.82,1.03,p-.25,q+.25,tint=tint*.9);box('conc',x0-.22,x0,1.62,1.85,p-.25,q+.25,tint=tint*.9)
bunker(28,33,-3.5,3.5,2.45,.7,[('W',-2.4,-.5),('W',.5,2.4),('E',-2.6,-1.4)],[('E',-.8,.8),('S',29.8,31.2)])
ramp('x',-1,30.8,-4.75,5.0,1.7,0,3.0,'mud',0);bags(28.1,-2.8,28.1,2.8,4,True,3.0);bags(29.2,3.2,32,3.2,3,True,3.0)
heap(31,-6.0,1.6,0,.6,False,base='mud');heap(28.9,-6.0,1.5,0,1.1,False,base='mud')
bunker(27.8,31.4,-17.2,-13.4,2.4,.6,[('W',-16.4,-14.2),('S',28.8,30.4)],[('E',-16.1,-14.7)]);bunker(27.8,31.4,13.4,17.2,2.4,.6,[('W',14.2,16.4),('N',28.8,30.4)],[('E',14.7,16.1)])
prop('flak_v416',30.6,8.4,pi+.25,col=(2.6,2.0,1.9));prop('searchlight_v416',30.4,-9.9,2.6,col=(2.0,2.2,2.6))
for a in np.arange(.5,5.8,.62): # the ring of the gun
    if abs(a-pi)>.5:x,z=30.6+3.1*math.cos(a),8.4+3.0*math.sin(a);bags(x-.35*math.sin(a),z+.35*math.cos(a),x+.35*math.sin(a),z-.35*math.cos(a),3)
bags(28.2,-12.0,28.2,-9.6,4);bags(28.4,-8.0,30.0,-7.4,3)
prop('crate_v402',32.8,10.6,.2,col=(1,.7,.55),kind='wood');prop('crate_v402',32.3,11.6,1.3,col=(1,.7,.55),kind='wood');prop('crate_v402',32.75,10.65,.4,.52);prop('jerrycan',32,-12.5,.3);prop('barrel_red_v402',32.2,-18.2,.4,col=(.6,.6,.9));prop('barrel_red_v402',32.9,-18.5,2.4,col=(.6,.6,.9))
prop('hedgehog_v416',20.9,-1.8,.4,col=(1.5,1.35,1.15));prop('hedgehog_v416',20.7,1.9,1.4,col=(1.5,1.35,1.15));wire(22.2,-16.8,22.2,-11.8);wire(22.2,5,22.2,9.2);wire(22.2,-9.0,22.2,-4.8);wire(22.2,11.6,22.2,17)
for a,b,q in((-26,-19.2,[(-26,3.4),(-22,3.1),(-20.4,2.0),(-19.2,.8)]),(-17.4,-3.4,[(-17.4,1.6),(-15.6,3.2),(-9,3.4),(-6,2.2),(-3.4,3.3)]),(3.4,13.4,[(3.4,3.3),(7,3.4),(9.6,1.8),(11.4,2.9),(13.4,1.4)]),(15.2,26,[(15.2,.9),(17,2.8),(26,3.4)])):wall('stone','z',36.6,a,b,q,1.2,core='stone',rag=.4) # the old fort
scatter(24.6,36,-25,25,46,('stone','conc','mud'),(.06,.28));scar('crater',27.0,0,-7.0,2.6);scar('crater',26.6,0,18.6,3.0);scar('crater',33.4,0,-13.8,2.4);scar('crater',-29.6,0,-12.6,2.8);scar('crater',-30.4,0,4.4,2.6);scar('crater',-27.6,0,21.6,2.4);scar('crater',-7.0,0,-20.2,2.6);scar('crater',20.6,0,17.4,2.8);scar('crater',8.4,0,18.6,2.0);scar('crater',-20.0,0,-20.8,2.2);scar('scorch',-11.8,0,2.0,5);scar('scorch',.6,.02,.8,5.6);scar('scorch',21,0,11,5.4)
# ================================================================= the edges: ruined street fronts north and south, rock behind the ridge
def front(z,s,x0,x1,n,tint,m=P,shop=(),gaps=(),top=None,burn=()):
    """a street front seen from inside the map only"""
    h=3.3*n+.8;q=top or [(x0,h),(x1,h)];k=max(1,int((x1-x0)/2.4));w=(x1-x0)/k;H=lambda u:float(np.interp(u,[a for a,_ in q],[b for _,b in q]))
    ho=[]
    for i in range(k):
        c=x0+w*(i+.5);ho.append((c-.7,c+.7,0,2.7) if i in shop else (c-.55,c+.55,1.05,2.6))
        for f in range(1,n):
            if H(c)>f*3.3+1.2:ho.append((c-.55,c+.55,f*3.3+1.0,f*3.3+2.6))
    wall(m,'x',z,x0,x1,q,.5,ho,tint=tint,trim='conc',core='brick',inner=m,back=True,rag=.6)
    for f in range(1,n+1): # the band between two floors, where the wall still stands
        i=0
        for a in np.arange(x0,x1-.1,.8):
            if H(a+.4)>f*3.3+.4:y=f*3.3-.1;box('conc',a,min(x1,a+.8),y,y+.2,min(z-s*.25,z-s*.36),max(z-s*.25,z-s*.36),open_=(3,5))
    solid('concrete',x0,x1,0,3.2,z+s*2.4,z+s*2.7)
    for i in shop:c=x0+w*(i+.5);box('beam',c-.7,c+.7,0,2.7,z+s*2.3,z+s*2.5,tint=.3)
    for i,f in burn:
        c=x0+w*(i+.5)
        if abs(c)<5:continue # its open end shows from the bridges
        fire(c,f*3.3+.9 if f else .1,z+s*.9,1.2,18 if f>1 else 0,1 if f<2 else 0);scar('soot',c,f*3.3+3.3,z-s*.27,2.6,n=(0,-s))
N_=-24.0;S_=24.0
front(N_,-1,-24.4,-14.6,3,A(.95,.86,.76),shop=(1,),top=[(-24.4,9),(-20,10.6),(-18.4,7.4),(-14.6,6)],burn=((2,1),))
front(N_,-1,-14.2,-5.0,2,A(.8,.86,.9),shop=(2,),top=[(-14.2,5.2),(-10.4,7.3),(-5,7.3)],burn=((3,1),))
front(N_,-1,5.0,13.6,4,A(.88,.86,.86),shop=(1,),top=[(5,13.8),(10,13.8),(11.4,10),(13.6,8)],burn=((1,2),(2,1)))
front(N_,-1,14.0,22.4,3,A(1,.88,.8),shop=(2,),top=[(14,8),(16.6,10.4),(22.4,10.6)],burn=((0,2),))
front(S_,1,-24.4,-15.4,3,A(.82,.84,.86),shop=(2,),top=[(-24.4,10.4),(-20,10.2),(-18,7),(-15.4,4.6)],burn=((1,1),))
front(S_,1,-15.0,-5.0,3,A(1,.9,.8),shop=(1,),top=[(-15,5),(-12.6,8.4),(-9,10.4),(-5,10.4)],burn=((3,2),))
front(S_,1,5.0,14.4,3,A(.95,.8,.76),B,shop=(1,),top=[(5,10.6),(9.8,10.6),(11.2,7.6),(14.4,9.4)],burn=((3,1),(0,2)))
front(S_,1,14.8,22.4,4,A(.9,.86,.82),shop=(1,),top=[(14.8,9),(17.4,13.6),(22.4,13.8)],burn=((1,2),))
for x,z in((-20,-24),(-9,-24),(9,-24),(18,-24),(-19,24),(-10,24),(8,24),(19,24)):heap(x+rng.uniform(-1,1),z*.965,rng.uniform(.9,1.4),14,.32,False,rz=.8)
for s in(-1,1): # rock and wire where the ridge ends
    for x in np.arange(22.9,37,1.5):chunk(x,-.2,s*rng.uniform(25.8,26.8),rng.uniform(2.0,3.4),'stone',rng.uniform(.5,.75))
    for x in np.arange(-37,-25,1.7):chunk(x,-.3,s*rng.uniform(26.2,27),rng.uniform(1.8,2.8),'stone',rng.uniform(.4,.6))
    solid('concrete',22.4,37,0,2.4,s*25.6,s*27);solid('concrete',-38,-24.6,0,2.4,s*26,s*27);wire(24,s*24.9,35,s*24.9)
    solid('concrete',-5,5,0,2.4,s*26.3,s*27)
# ---- behind them: a few whole blocks so the skyline moves when you do, the far quays, poles and cables
def block(x0,x1,z0,z1,h,seed,face):
    r=np.random.default_rng(seed);n=max(2,int((x1-x0 if face in 'NS' else z1-z0)/3.2));q=[(0,h)]+[(i/n,h*r.uniform(.72,1.12)) for i in range(1,n)]+[(1,h*r.uniform(.8,1))]
    for f in face:
        ax,c,a,b=dict(N=('x',z0,x0,x1),S=('x',z1,x0,x1),W=('z',x0,z0,z1),E=('z',x1,z0,z1))[f];s=dict(N=-1,S=1,W=-1,E=1)[f];wall('far',ax,c,a,b,[(a+(b-a)*u,v) for u,v in q],.4,col=None,core='far',back=False if s>0 else True,rag=.8)
        k=int((b-a)/2.6)
        for i in range(k):
            for fl in range(int(h*.8/3.2)):
                u=a+(b-a)*(i+.5)/k;y=1.2+fl*3.2;d=.23*s;g=[(u-.6,y,c+d),(u+.6,y,c+d),(u+.6,y+1.7,c+d),(u-.6,y+1.7,c+d)] if ax=='x' else [(c+d,y,u+.6),(c+d,y,u-.6),(c+d,y+1.7,u-.6),(c+d,y+1.7,u+.6)];g=g if s>0 else g[::-1];lit=r.random()<.16
                add('glow' if lit else 'far',[(g[0],g[1],g[2]),(g[0],g[2],g[3])],1. if lit else .12)
MATS['glow']=(.1,A(1,1,1),(A(1,1,1),1,0),0)
sd=0
for x0,x1,z0,z1,h,f in((-26,-14,-47,-36,15,'S'),(-12,-6,-60,-40,19,'SE'),(6,16,-54,-38,20,'SW'),(18,30,-50,-37,14,'S'),(32,44,-58,-44,11,'S'),(-28,-16,36,48,13,'N'),(-13,-6,40,58,21,'NE'),(6,17,37,52,17,'NW'),(20,31,38,50,15,'N'),(7,22,-88,-70,30,'SW'),(-24,-6,-92,-76,26,'SE'),(6,20,72,90,27,'NW'),(-30,-8,70,86,24,'NE'),(34,48,40,56,12,'N')):sd+=1;block(x0,x1,z0,z1,h,sd,f)
fire(-15,13,-39,2.6,30);fire(12,17,-42,2.8,34);fire(25,12,-40,2.2,0);fire(-22,11,39,2.4,28);fire(11,15,40,2.6,32);fire(27,13,41,2.2,0);fire(-9,9,44,2,0)
for x,z,h in((9,-62,24),(13,-64,21),(26,54,22)):beam('far',(x,0,z),(x,h,z),2.4,8,1.3,1.7) # chimneys of the works
for x in(-RX,RX): # the river goes on between its quays
    for a,b in((-95,-46),(46,95)):wall('far','z',x,a,b,.1,.6,y0=-2.3,col=None,core='far',back=True)
for z in(-58,60): # the next bridges
    n=10
    for s in(-1.2,1.2):
        for i in range(n):p,q=pi*i/n,pi*(i+1)/n;beam('far',(-6*math.cos(p),.4+4*math.sin(p),z+s*2),(-6*math.cos(q),.4+4*math.sin(q),z+s*2),.4)
    box('far',-7,7,-.4,.2,z-3,z+3)
PL=[(-6.6,-5.0,6.8),(-6.7,14.2,6.2),(5.4,-15.0,6.6),(5.3,5.0,6.9),(5.4,16.6,6.4),(19.9,-5.4,6.8),(19.9,5.8,6.3)]
for x,z,h in PL:
    l=(rng.uniform(-.35,.35),rng.uniform(-.35,.35));beam('beam',(x,-.1,z),(x+l[0],h,z+l[1]),.22,6,.7,.16);solid('wood',x-.12,x+.12,0,3,z-.12,z+.12)
    for y in(h-.5,h-1.0):beam('beam',(x-.7,y,z+l[1]),(x+.8,y+.04,z+l[1]),.1,tint=.7)
def cable(a,b,sag,n=7):
    p=[tuple(A(*a)+(A(*b)-A(*a))*t-A(0,sag*4*t*(1-t),0)) for t in np.linspace(0,1,n)]
    for u,v in zip(p,p[1:]):beam('steel',u,v,.035,3,tint=.25,cap=False)
for i,j in((0,1),(2,3),(3,4),(5,6),(0,2),(3,5)):
    a,b=PL[i],PL[j]
    for o in(-.6,.6):cable((a[0]+o,a[2]-.45,a[1]),(b[0]+o,b[2]-.45,b[1]),rng.uniform(.5,1.1))
cable((5.9,6.0,16.6),(7.6,.1,17.9),-.4)
# rails on the east quay, bollards, loose rubble
for x in(4.95,5.75):box('steel',x-.035,x+.035,0,.05,-26,26,tint=.8)
for x,z in((-4.75,-7),(-4.75,6.5),(4.75,-14.4),(4.75,14.6),(-4.75,14.8),(4.75,7.0)):beam('steel',(x,0,z),(x,.5,z),.3,8,.6,.24);beam('steel',(x,.5,z),(x,.6,z),.42,8,.6)
prop('crate_v402',-5.3,-14.1,.1,col=(1,.7,.55),kind='wood');prop('crate_v402',-5.35,-14.0,.5,.52);prop('barrel_red_v402',5.6,-7.6,.4,col=(.6,.6,.9));prop('crate_v402',5.5,13.3,1.4,col=(1,.7,.55),kind='wood');prop('barrel_red_v402',-5.2,7.2,.4,col=(.6,.6,.9))
for q in((-24,-5,-22,-17,60),(-24,-5,17,22.4,60),(-24,-5,-4,4,60),(5,20,-6.6,6.6,80),(5,20,-22,-17,50),(5,20,17,22.4,50),(-7.6,-4.6,-16,16,34),(4.6,6.4,-16,16,30),(19.8,22,-22,22,40),(-22,-16.5,-15.5,-5.5,34),(-13.2,-8.4,-14.8,-5.4,34),(-21.6,-8.4,5.4,15.6,50),(7,12,-15.8,-7.4,40),(14.6,19,-15.2,-7.4,34),(7,19,7.4,15.6,60)):scatter(*q)
for _ in range(26):x,z=rng.uniform(-23,20),rng.choice([rng.uniform(-22,-17.5),rng.uniform(-3.5,3.5),rng.uniform(17.5,22)]);a=rng.uniform(0,3.14);L=rng.uniform(.8,2.4);beam('char',(x,.05,z),(x+L*math.cos(a),rng.uniform(.05,.3),z+L*math.sin(a)),rng.uniform(.06,.14))
# ================================================================= the ground, the sea floor, the land beyond and the fleet
def field(m,X,Z,h,skip=lambda x,z:False,tint=1.):
    """a height field; its light comes from its own slopes"""
    T=[];N=[];p=lambda x,z:(x,h(x,z),z)
    def nor(x,z):e=.5;v=A(h(x-e,z)-h(x+e,z),2*e,h(x,z-e)-h(x,z+e));return v/np.linalg.norm(v)
    for x0,x1 in zip(X,X[1:]):
        for z0,z1 in zip(Z,Z[1:]):
            if skip((x0+x1)/2,(z0+z1)/2):continue
            q=[(x0,z0),(x0,z1),(x1,z1),(x1,z0)]
            for t in((0,1,2),(0,2,3)):T.append([p(*q[i]) for i in t]);N.append([nor(*q[i]) for i in t])
    add(m,T,tint,np.array(N),shift=(0,0))
Z_=np.arange(-32,32.1,8);beach=lambda x,z:0 if x>-34 else -(-34-x)**1.15*.16
field('ground_sand',[-46,-42,-39,-37,-35.5,-34,-29.5,-25.1],Z_,beach);field('ground_cobble',[-25.1,-18,-11,-4.25],Z_,lambda x,z:0);field('ground_cobble',[4.25,10.3,16.3,22.4],Z_,lambda x,z:0);field('ground_mud',[22.4,30,38.1],Z_,lambda x,z:0)
def land(x,z):
    if x<-25:return beach(x,z)
    e=max(0,x-38.);h=11*(1-math.exp(-e/30))+e*.05+(math.sin(x*.11+z*.07)+math.sin(z*.13-x*.05))*min(1,e/12)*.9
    return h+max(0,abs(z)-110)*.02
xs=[-46,-40,-34,-25.1,-15,-4.25,4.25,13,22.4,30,38.1,43,49,57,68,82,100,130,180,260];zs=[-260,-190,-140,-110,-85,-65,-50,-40,-32,-24,-16,-8,0,8,16,24,32,40,50,65,85,110,140,190,260]
field('outer',xs,zs,land,lambda x,z:(abs(z)<32 and x<38) or (abs(x)<4.25 and abs(z)<110) or (x<-25 and abs(z)>140 and x<-40))
for x,z,w,s in((50,-15,6,1),(47,12,5,1),(58,33,6,1.1),(62,-38,6,1.1),(72,2,8,1.3)): # the rest of the bunker line
    y=land(x,z);box('far',x-w*.4,x+w*.4,y-1,y+2.6*s,z-w/2,z+w/2,tint=1.4);box('far',x-w*.5,x+w*.5,y+2.6*s,y+3.3*s,z-w*.6,z+w*.6,tint=1.5);box('far',x-w*.4-.1,x-w*.4,y+1.2,y+1.9,z-w*.35,z+w*.35,tint=.1)
for _ in range(34): # dead trees
    a,b=rng.uniform(40,95),rng.uniform(-90,90);y=land(a,b);h=rng.uniform(4,9);t=(a+rng.uniform(-1,1),y+h,b+rng.uniform(-1,1));beam('far',(a,y-.3,b),t,.42,4,.5,.12)
    for k in range(3):q=rng.uniform(.45,.9);p=A(a,y,b)+(A(*t)-A(a,y,b))*q;beam('far',tuple(p),(p[0]+rng.uniform(-1.8,1.8),p[1]+rng.uniform(.6,1.8),p[2]+rng.uniform(-1.8,1.8)),.14,3,.5,.05,cap=False)
def ship(x,z,L,ry,burn=0):
    """a grey warship on the horizon: hull, bridge, funnels, turrets"""
    n0=len(kit.SOUP);w=L*.1;b=L*.055
    v=[A(L/2,b*1.25,0),A(L*.36,b,w/2),A(-L/2,b*.8,w*.4),A(-L/2,b*.8,-w*.4),A(L*.36,b,-w/2)];d=[A(p[0]*.93,-1.5,p[2]*.7) for p in v];T=[]
    for i in range(5):j=(i+1)%5;T+=[(d[i],v[j],v[i]),(d[i],d[j],v[j])]
    T+=[(v[0],v[2],v[1]),(v[0],v[3],v[2]),(v[0],v[4],v[3])];add('far',T,.8)
    for a,q,h,s in((.02,.16,.05,.6),(.06,.09,.10,.5),(.08,.05,.15,.35)):box('far',L*(a-q/2),L*(a+q/2),b*.8,b*.9+L*h,-w*s/2,w*s/2,tint=.85)
    for a,h in((-.08,.12),(-.2,.10)):beam('far',(L*a,b*.8,0),(L*a-.3,b*.9+L*h,0),w*.35,6,.75)
    beam('far',(L*.06,b+L*.14,0),(L*.05,b+L*.26,0),.5,4,.7,.2)
    for a,s in((.33,1),(.24,1),(-.33,-1)):
        box('far',L*(a-.028),L*(a+.028),b*.8,b+L*.028,-w*.24,w*.24,tint=.8)
        for o in(-.12,.12):beam('far',(L*a,b+L*.018,o*w),(L*(a+.085*s),b+L*.032,o*w),.45,4,.7)
    R=rot(0,ry,0)
    for i in range(n0,len(kit.SOUP)):m,t,*r=kit.SOUP[i];kit.SOUP[i]=(m,t@R.T+A(x,0,z),*r)
    if burn:fire(x,b*1.2,z,burn,34)
for q in((-150,-42,74,.25,0),(-185,18,92,-.12,5),(-140,66,64,.5,4.5),(-215,-95,80,.35,0),(-230,95,84,-.3,0)):ship(*q)
for x,z,r in((-62,-22,.1),(-74,4,-.1),(-58,28,.2),(-92,-46,.05),(-88,40,-.15)):barge(x,z,11,3.4,.2,ry=r+pi*0,m='far')
fire(-58,.8,28,2.4,24)
# ================================================================= out
g=lambda v:round(float(v)+0.,2);objects=[]
for k,x0,x1,y0,y1,z0,z1 in COL:
    x0,x1,z0,z1=max(x0,-39),min(x1,39),max(z0,-28),min(z1,28)
    if x1-x0<.02 or z1-z0<.02:continue
    if y0<.1 and y1<.4:continue # knee-high rubble is walked over
    y0=max(0,y0);objects.append([g((x0+x1)/2),g((z0+z1)/2),g(x1-x0),g(z1-z0),g(y1-y0),KIND.index(k),g(y0)])
json.dump(dict(objects=objects,water=WATER,doors=DOORS,ramps=RAMPS,props=PROPS,fires=FIRES,decals=DECALS),open(OUT+'/map.json','w'),separators=(',',':'))
json.dump(TOUCH,open(OUT+'/touch.json','w'));print('solids',len(objects),'props',len(PROPS),'fires',len(FIRES));kit.write(OUT+'/map.bin')
