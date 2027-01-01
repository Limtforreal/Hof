# The land beyond the walls of B-Day (v419), the way terrain tools for big engines do it: one height field, one picture that says what covers it
# (colour, and in alpha how much is grass: the shader mixes two scanned grounds by it), and everything that stands on it set down at its height.
# Nobody walks here; it is seen over the walls and from the planes. build.py imports it. python land.py <folder with sparse_grass_d.jpg, polyhaven.com CC0>
# writes the pictures into assets/textures/bday423.
import math,os,sys,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit;from kit import *
R=np.random.default_rng(419);pi=math.pi
X0,Z0,SIDE=-46.,-130.,260. # what the picture covers, metres
ROADS=[(3.4,[(37,0),(52,-3),(66,-10),(84,-12),(110,-30),(150,-34),(262,-60)]),(3.0,[(64,-262),(62,-120),(60,-60),(66,-10),(63,30),(56,70),(60,130),(66,262)]),
 (3.4,[(17,-31),(17,-66),(14,-110),(20,-262)]),(3.4,[(18.5,31),(18,66),(15,110),(20,262)]),(3.0,[(-13,-31),(-12.8,-66),(-14,-150)]),(3.0,[(-14.6,31),(-14.6,64),(-14,150)]),
 (2.8,[(17,-66),(36,-63),(60,-60)]),(2.8,[(18,66),(38,68),(56,70)]),(2.4,[(66,-10),(92,14),(128,22),(200,40)])]
TRENCH=[[(44,-46),(47,-40),(44,-34),(48,-28),(45,-21),(49,-15)],[(48,8),(45,15),(49,21),(46,28),(50,34),(47,41)],[(74,-52),(78,-45),(75,-38),(80,-30)],[(76,18),(79,26),(75,34),(80,42)]]
def dist(x,z,line):
    d=np.full(np.shape(x),1e9)
    for (a,b),(c,e) in zip(line,line[1:]):
        t=np.clip(((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2),0,1);d=np.minimum(d,np.hypot(x-a-t*(c-a),z-b-t*(e-b)))
    return d
roadD=lambda x,z:np.min([dist(x,z,l)-w/2 for w,l in ROADS],0)
trenchD=lambda x,z:np.min([dist(x,z,l) for l in TRENCH],0)
smooth=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def noise(x,z,f,k):
    x=np.asarray(x,float);p=np.stack([x.ravel()*f+k*7.7,np.full(x.size,k*3.3),np.asarray(z,float).ravel()*f+k*5.1],1);return vn(p).reshape(x.shape)
CR=[] # craters: x, z, radius
while len(CR)<210:
    x,z=(R.uniform(40,130),R.uniform(-100,100)) if R.random()<.72 else (R.uniform(-24,37),R.choice([-1,1])*R.uniform(34,120));q=min(6.,1.1+R.exponential(1.25))
    if x<40+q or roadD(x,z)<q*.5 or (abs(x)<6+q) or (abs(z)<34+q and x<39+q) or any(np.hypot(x-a,z-b)<(q+c)*.8 for a,b,c in CR):
        if R.random()<.98:continue
        q=.9
    CR.append((x,z,q))
def near(x,z,a,b,c):
    """the part of a big picture round a point; everything of a small array"""
    if x.ndim<2 or x.size<1e6:return ...
    p=x.shape[1]/SIDE;k=lambda v,o:max(0,int((v-o)*p));return slice(k(b-c,Z0),k(b+c,Z0)+1),slice(k(a-c,X0),k(a+c,X0)+1)
def craters(x,z,least=0):
    h=np.zeros(np.shape(x))
    for a,b,c in CR:
        if c<least:continue
        w=near(x,z,a,b,c*2.2);u=np.hypot(x[w]-a,z[w]-b)/c;h[w]+=c*(-.34*np.clip(1-(u/.85)**2,0,1)+.13*np.exp(-((u-1.02)/.24)**2))
    return h
beach=lambda x:np.where(x>-34,0,-np.clip(-34-x,0,99)**1.15*.16)
def height(x,z,least=2.2):
    x=np.asarray(x,float);z=np.asarray(z,float);e=np.clip(x-38,0,None)
    hill=11*(1-np.exp(-e/30))+e*.05+(np.sin(x*.11+z*.07)+np.sin(z*.13-x*.05))*np.minimum(1,e/12)*.9+np.clip(abs(z)-110,0,None)*.02
    edge=np.minimum(1,np.clip(np.maximum(x-38,abs(z)-32),0,None)/5)*np.clip((abs(x)-5)/3,0,1) # flat where it meets the played ground and the quays
    rd=roadD(x,z);off=smooth(-.2,3,rd);roll=(noise(x,z,.11,1)-.5)*1.5+(noise(x,z,.31,2)-.5)*.5
    return np.where(x<-25.1,beach(x),hill+edge*(off*(roll+craters(x,z,least))-.16*(1-off)-1.1*np.exp(-(trenchD(x,z)/.8)**4)+.35*np.exp(-((trenchD(x,z)-1.9)/.8)**2)*off))
# ---- fields with hedges between them
FX=[42,70,97,128,165,215];FZ=[-126,-98,-70,-43,-16,11,38,66,95,126]
wx=lambda x,z:4*np.sin(z*.045+x*.03);wz=lambda x,z:3.5*np.sin(x*.05+z*.02)
KINDS=[['stub','grass','plough','grass','grass','plough','stub','grass','plough'],['grass','plough','grass','burnt','grass','stub','grass','plough','grass'],['plough','grass','stub','grass','plough','grass','burnt','stub','grass'],['grass','stub','plough','grass','stub','grass','plough','grass','stub'],['grass']*9]
def axis(lo,near,hi,step,must):
    v=list(must);u=lo
    while u<hi:
        if all(abs(u-m)>step*.45 for m in must):v.append(u)
        u+=step if near[0]<=u<=near[1] else step*2.2 if near[0]-60<u<near[1]+45 else step*7
    return np.array(sorted(v+[hi]))
XS=axis(-46,(-26,104),260,1.75,[-46,-34,-25.1,-4.25,4.25,22.4,38.1]);ZS=axis(-260,(-96,96),260,1.75,[-260,-110,-32,32,110])
_G=None
def at(x,z):
    """the height of the built mesh, so that nothing floats"""
    global _G
    if _G is None:_G=height(*np.meshgrid(XS,ZS,indexing='ij'))
    i=min(len(XS)-2,max(0,np.searchsorted(XS,x)-1));k=min(len(ZS)-2,max(0,np.searchsorted(ZS,z)-1));u=(x-XS[i])/(XS[i+1]-XS[i]);v=(z-ZS[k])/(ZS[k+1]-ZS[k])
    return float(_G[i,k]*(1-u)*(1-v)+_G[i+1,k]*u*(1-v)+_G[i,k+1]*(1-u)*v+_G[i+1,k+1]*u*v)
MATS['outer']=(.16,A(1,1,1),(A(1,1,1),1,0),0)
FARC=MATS['far'][1];ink=lambda r,g,b,s=1.:A(r,g,b)*s/FARC # a colour of its own for something made of the far material
WOOD=ink(.20,.165,.135);BARK=ink(.10,.088,.08);STEEL=ink(.20,.21,.20);RUST=ink(.20,.125,.085);OLIVE=ink(.155,.165,.115);SAND=ink(.36,.32,.24);LEAF=ink(.105,.125,.062)
def placed(x,z,ry,f,y=None,tilt=0):
    n=len(kit.SOUP);f();q=rot(tilt,ry,0);o=A(x,at(x,z) if y is None else y,z)
    for i in range(n,len(kit.SOUP)):m,t,c,N,*r=kit.SOUP[i];kit.SOUP[i]=(m,t@q.T+o,c,None if N is None else N@q.T,*r)
def terrain():
    x,z=np.meshgrid(XS,ZS,indexing='ij');at(0,0);h=_G;e=.6;N=np.stack([height(x-e,z)-height(x+e,z),np.full(x.shape,2*e),height(x,z-e)-height(x,z+e)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
    P=np.stack([x,h,z],-1);cx,cz=(x[:-1,:-1]+x[1:,1:])/2,(z[:-1,:-1]+z[1:,1:])/2
    ok=~((abs(cz)<32)&(cx<38)|(abs(cx)<4.25)&(abs(cz)<110)|(cx<-40)&(abs(cz)>140));q=lambda V:[V[:-1,:-1][ok],V[:-1,1:][ok],V[1:,1:][ok],V[1:,:-1][ok]]
    a,n=q(P),q(N);tri=lambda v:np.concatenate([np.stack([v[0],v[1],v[2]],1),np.stack([v[0],v[2],v[3]],1)]);add('outer',tri(a),1.,tri(n),shift=(0,0))
_t=(1+5**.5)/2;ICO=A(*[(-1,_t,0),(1,_t,0),(-1,-_t,0),(1,-_t,0),(0,-1,_t),(0,1,_t),(0,-1,-_t),(0,1,-_t),(_t,0,-1),(_t,0,1),(-_t,0,-1),(-_t,0,1)])/1.902
ICOF=[t for t in [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)] if min(ICO[list(t)][:,1])>-.8]
def bush(x,z,s,c=1.):
    q=ICO@rot(0,R.uniform(0,6),0).T;v=q*R.uniform(.72,1.22,(12,1))*A(s*R.uniform(.85,1.2),s*R.uniform(.8,1.25),s*R.uniform(.85,1.2))+A(x,at(x,z)+s*.45,z);n=q+A(0,.35,0);add('far',v[ICOF],LEAF*R.uniform(.6,1.4)*c,n[ICOF])
def hedge(pts):
    for x,z in pts:
        x+=R.uniform(-.5,.5);z+=R.uniform(-.5,.5)
        if roadD(x,z)<1.4 or x<43 or not free(x,z,1.3) or R.random()<.13 or any(np.hypot(x-a,z-b)<c for a,b,c in CR if c>2):continue
        bush(x,z,R.uniform(.95,1.75))
def tree(x,z,h):
    y=at(x,z);b=A(x,y-.3,z);t=A(x+R.uniform(-.09,.09)*h,y+h,z+R.uniform(-.09,.09)*h);c=BARK*R.uniform(.7,1.5);beam('far',tuple(b),tuple(t),h*.055,4,c,h*.018,cap=False)
    for k in range(R.integers(3,6)):
        q=R.uniform(.42,.92);p=b+(t-b)*q;g=R.uniform(0,2*pi);L=h*R.uniform(.18,.36)*(1.25-q);e=p+A(math.cos(g)*L,L*R.uniform(.5,1.1),math.sin(g)*L);beam('far',tuple(p),tuple(e),h*.022,3,c,h*.006,cap=False)
        g+=R.uniform(-1,1);m=p+(e-p)*.55;f=m+A(math.cos(g)*L*.5,L*.45,math.sin(g)*L*.5);beam('far',tuple(m),tuple(f),h*.012,3,c,h*.004,cap=False)
def hedgehog(x,z):
    def f():
        for d in((1,1,.1),(-1,1,.35),(.1,1,-1.1)):v=A(*d)/np.linalg.norm(d)*.95;beam('far',tuple(A(0,.6,0)-v),tuple(A(0,.6,0)+v),.17,4,RUST*R.uniform(.7,1.2))
    placed(x,z,R.uniform(0,3),f)
def tank(x,z,ry,c=OLIVE,burnt=False):
    if burnt:c=RUST*.6
    def f():
        for s in(-1,1):box('far',-2.9,2.9,.0,.95,s*1.35-.3,s*1.35+.3,tint=c*.55)
        box('far',-2.6,2.5,.55,1.55,-1.1,1.1,tint=c);box('far',-2.2,1.2,1.55,1.85,-1.4,1.4,tint=c*.9)
        n=len(kit.SOUP);box('far',-1.,1.,1.85,2.65,-.85,.85,tint=c*1.1);beam('far',(.9,2.2,0),(4.2,2.35,0),.18,6,c*.8);q=rot(0,R.uniform(-.7,.7),0)
        for i in range(n,len(kit.SOUP)):m,t,*r=kit.SOUP[i];kit.SOUP[i]=(m,t@q.T,*r)
    placed(x,z,ry,f)
def truck(x,z,ry,burnt=False):
    c=RUST*.7 if burnt else OLIVE
    def f():
        box('far',1.1,2.9,.6,2.1,-.95,.95,tint=c);box('far',2.9,3.8,.6,1.4,-.7,.7,tint=c);box('far',-3.,1.,.7,1.05,-1.05,1.05,tint=c*.8)
        if burnt:
            for k in(-2.8,-1.4,0,.9):beam('far',(k,1,-1),(k,2.4,-.9),.08,4,c);beam('far',(k,1,1),(k,2.4,.9),.08,4,c);beam('far',(k,2.4,-.9),(k,2.4,.9),.08,4,c)
        else:box('far',-3.,1.,1.05,2.5,-1.05,1.05,tint=ink(.23,.22,.16))
        for u in(-2.1,-1.0,3.0):
            for s in(-1,1):beam('far',(u,.42,s*.75),(u,.42,s*1.05),.84,6,ink(.05,.05,.05))
    placed(x,z,ry,f)
def tent(x,z,ry):
    def f():
        a,h,l=1.7,2.0,2.4;v=[A(-l,0,-a),A(l,0,-a),A(l,0,a),A(-l,0,a),A(-l,h,0),A(l,h,0)];add('far',[(v[0],v[4],v[5]),(v[0],v[5],v[1]),(v[2],v[5],v[4]),(v[2],v[4],v[3]),(v[1],v[5],v[2]),(v[3],v[4],v[0])],ink(.24,.235,.17,R.uniform(.8,1.15)))
    placed(x,z,ry,f)
def gunpit(x,z,ry):
    def f():
        for i in range(11):
            g=.5+(2*pi-1)*i/10;chunk(3.1*math.cos(g),-.1,3.1*math.sin(g),R.uniform(1.1,1.5),'far',SAND*R.uniform(.7,1.))
        box('far',-.5,.5,0,1.1,-.5,.5,tint=STEEL);beam('far',(-1.2,.9,0),(3.9,2.0,0),.3,6,STEEL*.9);box('far',.5,.65,.6,2.1,-1.2,1.2,tint=OLIVE)
    placed(x,z,ry,f)
def ruin(x0,x1,z0,z1,h,m='plaster',lit=.05,roof=0):
    """four broken walls, what is left of the floors, and the rest of the house at their feet"""
    y=min(at(x0,z0),at(x1,z1),at(x0,z1),at(x1,z0))-.3;n0=len(kit.SOUP);W=x1-x0;D=z1-z0;far=m=='far';tint=ink(*[(.33,.30,.27),(.29,.22,.19),(.27,.27,.28)][R.integers(3)],R.uniform(.8,1.15)) if far else R.uniform(.8,1.05)
    H=[h*R.uniform(.45,1.05) for _ in range(4)];H[R.integers(4)]=h
    for ax,c,a,b,h0,h1,s in(('x',0,0,W,H[0],H[1],-1),('z',W,0,D,H[1],H[2],1),('x',D,0,W,H[3],H[2],1),('z',0,0,D,H[0],H[3],-1)):
        k=max(2,int((b-a)/3));q=[(a,h0)]+[(a+(b-a)*(i+R.uniform(-.3,.3))/k,(h0+(h1-h0)*i/k)*R.uniform(.62,1.06)) for i in range(1,k)]+[(b,h1)];n=max(1,int((b-a)/2.7));H_=lambda u:float(np.interp(u,[p[0] for p in q],[p[1] for p in q]));holes=[]
        for f in range(int(h/3.2)+1):
            for i in range(n):
                u=a+(b-a)*(i+.5)/n;v=1.1+f*3.2
                if v+2.1<min(H_(u-.6),H_(u+.6)) and R.random()<.86:holes.append((u-.55,u+.55,v,v+1.7,0))
        if far:
            wall('far',ax,c,a,b,q,.4,col=None,core='far',rag=.6,tint=tint)
            for u0,u1,v0,v1,_ in holes:
                d=c+.225*s;g=[(u0,v0,d),(u1,v0,d),(u1,v1,d),(u0,v1,d)] if ax=='x' else [(d,v0,u1),(d,v0,u0),(d,v1,u0),(d,v1,u1)];g=g if s>0 else g[::-1];on=R.random()<lit;add('glow' if on else 'far',[(g[0],g[1],g[2]),(g[0],g[2],g[3])],(1,.40,.07) if on else .10)
        else:wall(m,ax,c,a,b,q,.4,holes,col=None,core='brick',rag=.6,tint=tint)
    for f in range(1,int(h/3.2)+1): # floors, one side torn away
        if f*3.2<max(H)-1:a=R.uniform(.25,.8);box('far',.2,W*a,f*3.2-.25,f*3.2,.2,D-.2,tint=ink(.25,.235,.22)) if R.random()<.6 else box('far',.2,W-.2,f*3.2-.25,f*3.2,.2,D*min(a,.7),tint=ink(.25,.235,.22))
    if roof:
        T=[];e=D*.5;r=h*1.02+D*.32
        for i in range(int(W/1.2)):
            if R.random()<.28:continue
            u,v=i*1.2,i*1.2+1.2;T+=[((u,h*.98,-.3),(v,r,e),(v,h*.98,-.3)),((u,h*.98,-.3),(u,r,e),(v,r,e))]
            if R.random()<.5:T+=[((u,h*.98,D+.3),(v,h*.98,D+.3),(v,r,e)),((u,h*.98,D+.3),(v,r,e),(u,r,e))]
        if T:add('tiles' if not far else 'far',T,.9 if not far else ink(.22,.13,.10))
    for _ in range(int(W*D*.16)+6):chunk(R.uniform(.5,W-.5),0,R.uniform(.5,D-.5),R.uniform(.8,2.2),'far',tint*R.uniform(.45,.8) if far else ink(.25,.20,.17,R.uniform(.7,1.2)))
    for i in range(int((W+D)*.7)):
        s=R.integers(4);g=R.uniform(.3,2.6);u=R.random();p=[(W*u,-g),(W+g,D*u),(W*u,D+g),(-g,D*u)][s];chunk(p[0],0,p[1],R.uniform(.4,1.3)*(1.3-g*.3),'far',tint*R.uniform(.4,.8) if far else ink(.25,.20,.17,R.uniform(.7,1.2)))
    for i in range(n0,len(kit.SOUP)):q,t,*r=kit.SOUP[i];kit.SOUP[i]=(q,t+A(x0,y,z0),*r)
def poles(line,step=17):
    last=None;L=0
    for (a,b),(c,e) in zip(line,line[1:]):
        d=math.hypot(c-a,e-b);u=(-L)%step
        while u<d:
            x,z=a+(c-a)*u/d+2.6*(e-b)/d,b+(e-b)*u/d-2.6*(c-a)/d;u+=step
            if abs(z)>125 or x>140 or x<41 or not free(x,z):last=None;continue
            y=at(x,z);h=R.uniform(6.2,7.2);t=(x+R.uniform(-.5,.5),y+h,z+R.uniform(-.5,.5));beam('far',(x,y-.3,z),t,.24,5,WOOD,.16);w=A(e-b,0,-(c-a))/d
            beam('far',tuple(A(*t)-w*.9-A(0,.5,0)),tuple(A(*t)+w*.9-A(0,.5,0)),.12,4,WOOD)
            if last is not None and R.random()<.7:
                for s in(-.8,.8):
                    p,q=last+w*s,A(*t)-A(0,.45,0)+w*s;m=(p+q)/2-A(0,.7,0);beam('far',tuple(p),tuple(m),.035,3,ink(.03,.03,.03),cap=False);beam('far',tuple(m),tuple(q),.035,3,ink(.03,.03,.03),cap=False)
            last=A(*t)-A(0,.45,0)
        L+=d
TAKEN=[] # x0, x1, z0, z1 of what is built: nothing grows through it
free=lambda x,z,m=.8:not any(a-m<x<b+m and c-m<z<d+m for a,b,c,d in TAKEN)
def dress():
    TAKEN[:]=[(70,79,-29,-21),(82,90,-26,-18),(70,77,-3,6),(68,75,44,53),(48,55,62,69),(66,73,-68,-60),(52,58,-78,-70),(98,107,6,14),(94,102,60,68),(45,52,-61,-54),(76,84,22,45),(89,95,-47,-41),(46,54,-19,-11),(43,51,8,16),(54,62,29,37),(58,66,-42,-34),(67,77,-3,7),(33,41,-82,-74),(33,41,74,82),(33,41,39,49),(33,41,-49,-39)]
    for x in FX[1:-1]:
        zs=np.arange(-112,112,1.7);hedge([(x+float(wx(x,z)),z) for z in zs])
    for z in FZ:
        xs=np.arange(43,150,1.7);hedge([(x,z+float(wz(x,z))) for x in xs])
    n=0
    while n<150:
        if n<55:x,z=R.uniform(88,126),R.uniform(-88,-46)
        elif n<115:
            i=R.integers(1,len(FX)-1);z=R.uniform(-110,110);x=FX[i]+float(wx(FX[i],z))+R.uniform(-1.5,1.5)
        else:x,z=R.uniform(41,86),R.uniform(-105,105)
        if roadD(x,z)<1 or trenchD(x,z)<1.6 or not free(x,z):continue
        tree(x,z,R.uniform(5,11));n+=1
    # the town goes on north and south of the walls, lower as it ends; the farms and the chapel up on the ridge
    for x0,x1,z0,z1,h,m,rf in((-26,-15.4,-47,-36,11,'plaster',0),(-11,-6,-58,-39,13,'brick',0),(6,15,-54,-38,15,'plaster',0),(19.5,30,-50,-37,11,'brick',1)):
        ruin(x0,x1,z0,z1,h,m,roof=rf)
    for x0,x1,z0,z1,h,m,rf in((-27,-16.6,36,48,10,'brick',1),(-12.5,-6,39,57,15,'plaster',0),(6,16.5,37,52,12,'brick',0),(20.5,31,38,50,11,'plaster',1),(33.5,40,39,48,7,'plaster',1),(33.5,40,-49,-40,7,'plaster',0)):ruin(x0,x1,z0,z1,h,m,roof=rf)
    for s in(-1,1):
        for x0,x1,a,b,h in((7,15,70,82,13),(20.5,29,71,80,8),(-11.5,-6,70,84,10),(-25,-16,72,82,8),(-25,-16,54,66,7),(20,30,54,63,8),(7,13,88,98,8),(18,27,86,95,6),(-12,-6.5,90,102,7),(-26,-17,88,97,6),(33,41,74,82,5),(6.5,13,104,114,6),(18,26,102,110,6)):
            x0+=R.uniform(-.5,.5);b+=R.uniform(-1,1);z0,z1=(a,b) if s>0 else (-b,-a);ruin(x0,x1,z0,z1,h*R.uniform(.8,1.2),'far',roof=R.random()<.5)
    for x0,x1,z0,z1,h in((70,79,-29,-21,6),(82,90,-26,-18,5),(70,77,-3,6,6),(68,75,44,53,5.5),(48,55,62,69,6),(66,73,-68,-60,6),(52,58,-78,-70,5.5),(98,107,6,14,6),(94,102,60,68,5.5),(45,52,-61,-54,5)):ruin(x0,x1,z0,z1,h,'far',lit=.02,roof=1)
    ruin(76,84,22,38,8,'far',lit=0);placed(80,41,0,lambda:[beam('far',(0,-1,0),(0,13,0),5,4,ink(.31,.30,.29),4.6),beam('far',(.4,13,0),(.9,18,.2),4.4,4,ink(.2,.17,.16),.3)]) # the chapel, its spire leaning
    def mill():
        beam('far',(0,-1,0),(0,10,0),6.4,8,ink(.34,.32,.29),4.4);beam('far',(0,10,0),(0,12.2,0),4.8,8,ink(.17,.13,.11),1.2)
        for g in(.5,.5+pi/2,.5+pi):e=(-2.6,10+8*math.sin(g),8*math.cos(g));beam('far',(-2.6,10,0),e,.25,4,WOOD);w=A(0,-math.cos(g),math.sin(g));p,q=A(-2.6,10+1.5*math.sin(g),1.5*math.cos(g)),A(*e);add('far',[(p,q,q+w*1.5),(p,q+w*1.5,p+w*1.5),(p,q+w*1.5,q),(p,p+w*1.5,q+w*1.5)],WOOD*1.3)
    placed(92,-44,.3,mill)
    for x,z,w,s in((50,-15,6,1),(47,12,5,1),(58,33,6,1.1),(62,-38,6,1.1),(72,2,8,1.3)): # the bunker line, dug in
        def f():
            c=ink(.36,.355,.345);box('far',-w*.4,w*.4,-1.5,2.2*s,-w/2,w/2,tint=c);box('far',-w*.5,w*.5,2.2*s,2.9*s,-w*.6,w*.6,tint=c*1.05);box('far',-w*.4-.1,-w*.4,1.0,1.65,-w*.35,w*.35,tint=.08)
            for i in range(16):g=R.uniform(-1.9,1.9);chunk(w*.5*math.cos(g)+.8,-.3,w*.75*math.sin(g),R.uniform(1.2,2.4),'far',ink(.17,.155,.12,R.uniform(.7,1.1)))
        placed(x,z,R.uniform(-.25,.25),f)
    for l in TRENCH: # planks along the trench and wire before it
        for (a,b),(c,e) in zip(l,l[1:]):
            d=math.hypot(c-a,e-b);k=int(d/1.6)
            for i in range(k):x,z=a+(c-a)*(i+.5)/k,b+(e-b)*(i+.5)/k;beam('far',(x-.95,at(x-.95,z)-.4,z),(x-.95,at(x-.95,z)+.45,z),.14,4,WOOD)
            for i in range(k+1):x,z=a+(c-a)*i/k-5,b+(e-b)*i/k;beam('far',(x,at(x,z)-.1,z),(x+R.uniform(-.2,.2),at(x,z)+1.15,z),.08,3,STEEL*.6)
    for s in(-1,1): # the beach beyond the walls
        for z in np.arange(36,112,5.2):
            for x in(-40,-36,-30):
                if R.random()<.72:hedgehog(x+R.uniform(-1.4,1.4),s*(z+R.uniform(-1.6,1.6)))
        for z in(47,68,92):kit_barge(-43+R.uniform(-1,1),s*z,R.uniform(-.25,.25))
    for x,z in((42,-25),(43.5,-8),(43,5),(42.5,26),(54,0),(57,-6),(41.5,18),(42,-38)):hedgehog(x,z);hedgehog(x+1.8,z+2)
    for x,z,g,b in((56,-5.2,2.9,0),(77,-13,.2,1),(61,18,1.4,1),(64,-34,-1.3,0),(88,-15,2.6,0),(52,26,2.4,1),(70,58,.6,0),(17.3,-60,1.5,1),(18.3,62,-1.4,0),(104,-24,2.7,1),(46,-52,.4,1)):tank(x,z,g,burnt=bool(b))
    for x,z,g,b in((60.7,-48,1.5,0),(60.3,-56,1.6,0),(59,48,1.7,1),(62.5,40,1.5,0),(33,-64,.1,1),(44,69,.1,0),(48,-2.5,.1,1),(95,-19.5,.5,0),(14.6,-98,1.4,1),(-13,-58,1.5,1),(-14.6,56,-1.5,0)):truck(x,z,g,bool(b))
    for x,z in((86,-4),(91.5,-5),(97,-3),(86,-10),(92,-11),(85,48),(90,47),(95,49)):tent(x+R.uniform(-.6,.6),z,1.57+R.uniform(-.2,.2))
    for x,z in((53,-24),(54,18),(66,-46),(70,36),(50,44)):gunpit(x,z,pi+R.uniform(-.4,.4))
    for _ in range(60):x,z=R.uniform(84,99),R.choice([R.uniform(-13,0),R.uniform(44,52)]);box('far',x-.5,x+.5,at(x,z)-.2,at(x,z)+.7,z-.4,z+.4,tint=WOOD*R.uniform(.7,1.3))
    for _ in range(170): # stones
        x,z=R.uniform(41,120),R.uniform(-100,100)
        if roadD(x,z)>.5:chunk(x,at(x,z)-.1,z,R.uniform(.3,1.2),'far',ink(.22,.21,.20,R.uniform(.6,1.1)))
    for _ in range(90): # loose bushes
        x,z=R.uniform(41,135),R.uniform(-105,105)
        if roadD(x,z)>1.5 and trenchD(x,z)>2 and free(x,z,1):bush(x,z,R.uniform(.5,1.2))
    poles(ROADS[1][1]);poles(ROADS[0][1])
def kit_barge(x,z,g):
    def f():
        c=ink(.23,.25,.26);L,w=5.6,1.8;box('far',-L,L,-.5,.2,-w,w,tint=c*.7)
        for s in(-1,1):box('far',-L,L,.2,2.0,s*w-.12,s*w+.12,tint=c)
        box('far',-L-.1,-L+1.8,.2,2.6,-w,w,tint=c*.9);v=[(L,.2,-w),(L+2.6,-.3,-w),(L+2.6,-.3,w),(L,.2,w)];add('far',[(v[0],v[2],v[1]),(v[0],v[3],v[2]),(v[0],v[1],v[2]),(v[0],v[2],v[3])],c*.8)
    placed(x,z,g,f,y=max(-.5,at(x,z)))
def pictures(src):
    from PIL import Image
    from scipy import ndimage as nd
    D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday423/';n=2048;px=n/SIDE;x,z=np.meshgrid(X0+(np.arange(n)+.5)/px,Z0+(np.arange(n)+.5)/px)
    nz=lambda f,k:noise(x,z,f,k);big=nz(.045,11);mid=nz(.21,12);fine=nz(.9,13)*.6+nz(2.3,14)*.4
    i=np.clip(np.searchsorted(FX,x-wx(x,z))-1,0,4);k=np.clip(np.searchsorted(FZ,z-wz(x,z))-1,0,8);K=np.array(KINDS)[i,k];on=(x-wx(x,z)>FX[0]-2)
    C=np.zeros((n,n,3));C[:]=(.46,.45,.42);g=np.full((n,n),.0)
    def lay(m,c,w,a=1.):C[:]=C*(1-(m*a)[...,None])+np.array(c)*(m*a)[...,None];g[:]=g*(1-m*a)+w*m*a
    rag=smooth(.3,.7,mid*.6+fine*.4);town=smooth(41,37,x)
    lay(np.ones((n,n)),(.50,.52,.46),.8)
    for t,c,w in(('plough',(.40,.36,.32),.05),('stub',(.64,.57,.42),.55),('burnt',(.21,.20,.20),.1)):lay(((K==t)&on).astype(float),c,w)
    row=np.where((i+k)%2,x*.9+z*.35,z*.95-x*.3);pl=((K=='plough')&on);C*=(1+pl*.20*np.sin(row*2*pi/1.15)*(.6+.4*fine)+((K=='stub')&on)*.09*np.sin(row*2*pi/.9))[...,None]
    lay(rag*smooth(.45,.75,big),(.42,.38,.33),.05,.75);lay(town*(.35+.65*rag),(.40,.39,.38),.06,.9);lay(smooth(.62,.75,big)*(1-rag),(.42,.50,.34),1.,.7)
    lay(smooth(-24.4,-25.6,x),(1.05,.98,.84),0.);wet=smooth(-35.5,-39,x+mid*2);C*=(1-.45*wet)[...,None]
    rd=roadD(x,z)+(mid-.5)*1.1;lay(smooth(.6,-.3,rd),(.55,.50,.44),0.)
    q=np.min([abs(dist(x,z,l)-.75) for w,l in ROADS],0);C*=(1-.38*np.exp(-(q/.22)**2)*(rd<0)*(.5+fine*.8))[...,None]
    for s in range(14): # tracks of tanks over the fields
        a=R.uniform((44,-100),(60,100));b=a+R.uniform((25,-35),(70,35));m=(a+b)/2+R.uniform(-9,9,2);l=[tuple(a*(1-t)**2+2*m*t*(1-t)+b*t*t) for t in np.linspace(0,1,9)];d=dist(x,z,l);t=np.exp(-((d-1.35)/.33)**2)*(.35+fine*.8);t=np.clip(t,0,1);C*=(1-.34*t)[...,None];g*=1-.8*t
    td=trenchD(x,z);lay(smooth(3.4,2.2,td),(.52,.46,.39),0.);C*=(1-.62*np.exp(-(td/.85)**4))[...,None]
    for a,b,c in CR: # thrown earth, then the dark hole
        w=near(x,z,a,b,c*5);u=np.hypot(x[w]-a,z[w]-b)/c;t=np.arctan2(z[w]-b,x[w]-a);ray=np.clip(.6+.5*np.sin(t*7+a)+.4*np.sin(t*13+b),0,1.3);m=np.clip(np.exp(-((u-1.05)/.35)**2)+.7*ray*np.exp(-np.clip(u-1,0,9)*1.5)*(u>1),0,1)*.9;C[w]=(C[w]*(1-m[...,None])+np.array((.47,.41,.35))*m[...,None])*(1-.60*np.exp(-(u/.62)**2))[...,None];g[w]*=(1-m)*(1-np.clip(1.3-u,0,1))
    H=height(x,z,.0);s=nd.gaussian_filter(H,1.0*px);C*=np.clip(1+(H-s)*.75,.45,1.25)[...,None] # hollows dark, crests light
    gz,gx=np.gradient(nd.gaussian_filter(H,.18*px),1/px);C*=np.clip(1+gx*.55-gz*.25,.6,1.35)[...,None] # the last light stands over the sea
    for x0,x1,z0,z1 in SOLID():
        w=near(x,z,(x0+x1)/2,(z0+z1)/2,20);X,Z=x[w],z[w];d=np.hypot(np.clip(np.maximum(x0-X,X-x1),0,None),np.clip(np.maximum(z0-Z,Z-z1),0,None));m=np.exp(-d/1.7)*(.6+fine[w]*.6).clip(0,1)*.85
        C[w]=(C[w]*(1-m[...,None])+np.array((.40,.36,.33))*m[...,None])*(1-.45*np.exp(-d/1.1))[...,None];g[w]*=1-m
    C*=(.86+.28*fine)[...,None]*(.9+.2*big)[...,None];e=smooth(0,9,np.minimum.reduce([SIDE+X0-x,z-Z0,-Z0-z]));C=C*e[...,None]+np.array((.44,.44,.40))*(1-e)[...,None];g=g*e+.6*(1-e)
    im=Image.fromarray((np.dstack([np.clip(C*.62,0,1),np.clip(g,.004,1)])*255+.5).astype(np.uint8),'RGBA');im.save(D+'2k/land.webp',quality=80,alpha_quality=70,exact=True);Image.merge('RGBA',[b.resize((1024,1024),Image.LANCZOS) for b in im.split()]).save(D+'land.webp',quality=76,alpha_quality=60,exact=True)
    a=np.asarray(Image.open(src+'/sparse_grass_d.jpg').convert('RGB')).astype(float)/255;l=a.mean(2,keepdims=True);a=np.clip((l+(a-l)*.42)*np.array([1.02,1.05,.88])*1.35,0,1);G=Image.fromarray((a*255).astype(np.uint8));G.save(D+'2k/grass.webp',quality=80);G.resize((512,512),Image.LANCZOS).save(D+'grass_512.jpg',quality=82)
def SOLID():
    """where houses stand: rubble and shade at their feet"""
    global ruin;B=[]
    keep=ruin;ruin=lambda a,b,c,d,*q,**k:B.append((a,b,c,d));n=len(kit.SOUP);dress();ruin=keep;del kit.SOUP[n:];return B
if __name__=='__main__':pictures(sys.argv[1])
