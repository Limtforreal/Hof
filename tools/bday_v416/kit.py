# Building blocks of the B-Day map: walls with openings and broken tops, rubble, sandbags, earth banks, steel, and the solid boxes that go
# with them. Game metres: x east, y up, z south (north is -z). Triangles are counter-clockwise seen from outside.
import numpy as np,math,json,struct,sys
from scipy.spatial import ConvexHull
rng=np.random.default_rng(415);A=lambda *v:np.array(v,float)
SOUP=[];COL=[];DOORS=[];RAMPS=[];PROPS=[];FIRES=[];DECALS=[];TOUCH=[]
KIND=['concrete','wood','metal','prop']
# material: tiles per metre, tint (linear), stain (tint, scale, amount), soil at the foot (tint, height)
MATS=dict(
 plaster=(1/3,A(.80,.76,.70),(A(.55,.50,.46),.35,.8),1.4),brick=(.4,A(.86,.80,.76),(A(.45,.42,.42),.5,.8),1.2),stone=(.5,A(.94,.92,.90),(A(.66,.65,.66),.4,.8),1.2),
 conc=(.25,A(.86,.86,.86),(A(.6,.58,.55),.4,.9),1.2),debris=(.5,A(.78,.72,.66),(A(.55,.5,.46),.7,.8),0),tiles=(.4,A(.70,.62,.58),(A(.4,.38,.38),.6,.9),0),
 steel=(.5,A(.80,.80,.80),(A(.6,.45,.35),.8,.8),0),planks=(.5,A(.86,.82,.78),(A(.5,.46,.42),.9,.8),0),beam=(1.1,A(.84,.80,.76),(A(.4,.38,.36),.9,.7),0),char=(1.1,A(.30,.27,.255),(A(.6,.6,.6),.9,.7),0),
 cloth=(2.,A(.62,.60,.56),(A(.55,.5,.44),1.1,.9),.5),mud=(.5,A(.80,.76,.72),(A(.6,.58,.56),.5,.9),0),sand=(.34,A(.9,.88,.84),(A(.7,.66,.6),.5,.8),0),far=(.07,A(.40,.41,.45),(A(.6,.6,.62),.08,.8),0))
MATS|=dict(ground_sand=(.4,A(1,1,1),(A(1,1,1),1,0),0),ground_cobble=(.42,A(1,1,1),(A(1,1,1),1,0),0),ground_mud=(.5,A(1,1,1),(A(1,1,1),1,0),0),outer=(.16,A(.62,.60,.58),(A(.6,.58,.56),.06,.8),0))
FAR=('far','glow','outer') # beyond the walls: whole centimetres are enough
GROUP=dict(char='beam')
P3=np.random.default_rng(9).random((64,64,64))
def vn(p):
    i=np.floor(p).astype(int);f=p-i;f=f*f*(3-2*f);o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):o=o+P3[(i[:,0]+a)%64,(i[:,1]+b)%64,(i[:,2]+c)%64]*np.where(a,f[:,0],1-f[:,0])*np.where(b,f[:,1],1-f[:,1])*np.where(c,f[:,2],1-f[:,2])
    return o
def fbm(p,s):return sum(vn(p*s*2**k+k*17.3)*.5**k for k in range(4))/1.875
def colour(m,p,tint):
    _,c,(st,sc,am),foot=MATS[m];k=np.clip((fbm(p,sc)-.38)/.3,0,1)[:,None]*am;c=c*tint*(1+(st-1)*k)
    if foot:c=c*(1-.45*np.clip(1-p[:,1:2]/foot,0,1)*np.clip((fbm(p,1.3)[:,None]-.25)/.3,0,1))
    return c
MUTE=False # what is called while this is on throws its dice, as it always did, and leaves nothing behind (dress.py builds it better)
def add(m,T,tint=1.,N=None,uv=None,shift=None):
    T=np.asarray(T,float).reshape(-1,3,3)
    if len(T) and shift is None:shift=rng.random(2)*7
    if len(T) and not MUTE:SOUP.append((m,T,np.ones(3)*tint,N,uv,shift))
CUBE=A(*[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]])/2
CF=np.array([(0,1,2),(0,2,3),(4,6,5),(4,7,6),(0,5,1),(0,4,5),(1,6,2),(1,5,6),(2,7,3),(2,6,7),(3,4,0),(3,7,4)])
def rot(rx=0,ry=0,rz=0):
    c,s=math.cos,math.sin;X=A([1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]);Y=A([c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]);Z=A([c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]);return Y@X@Z
def solid(k,x0,x1,y0,y1,z0,z1):COL.append([k,min(x0,x1),max(x0,x1),min(y0,y1),max(y0,y1),min(z0,z1),max(z0,z1)])
def box(m,x0,x1,y0,y1,z0,z1,col=None,tint=1.,jag=0,open_=()):
    """a straight block; col: kind of solid; open_: faces nobody sees (0 bottom,1 top,2 -z,3 +x,4 +z,5 -x)"""
    v=CUBE*A(x1-x0,y1-y0,z1-z0)+A((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
    if jag:v=v+(rng.random((8,3))-.5)*jag
    keep=[i for i in range(12) if i//2 not in open_ and not(i//2==0 and y0<=.03)];add(m,v[CF[keep]],tint)
    if col:solid(col,x0,x1,y0,y1,z0,z1)
def obox(m,c,s,R=None,tint=1.,jag=0):
    v=CUBE*A(*s)
    if jag:v=v*(1+(rng.random((8,3))-.5)*jag)
    if R is not None:v=v@R.T
    add(m,(v+A(*c))[CF],tint)
def beam(m,a,b,t,sides=4,tint=1.,t2=None,cap=True):
    a,b=A(*a),A(*b);d=b-a;L=np.linalg.norm(d);d/=L;u=np.cross(d,A(0,1,0) if abs(d[1])<.9 else A(1,0,0));u/=np.linalg.norm(u);v=np.cross(d,u);r=t/2*(1.414 if sides==4 else 1);q=r if t2 is None else r*t2/t
    g=2*math.pi*(np.arange(sides)+.5)/sides;C=np.cos(g)[:,None]*u+np.sin(g)[:,None]*v;P,Q=a+C*r,b+C*q;T=[]
    for i in range(sides):j=(i+1)%sides;T+=[(P[i],P[j],Q[j]),(P[i],Q[j],Q[i])]
    if cap:T+=[(Q[0],Q[i],Q[i+1]) for i in range(1,sides-1)]+[(P[0],P[i+1],P[i]) for i in range(1,sides-1)]
    N=None
    if sides>5:
        N=[]
        for i in range(sides):j=(i+1)%sides;N+=[(C[i],C[j],C[j]),(C[i],C[j],C[i])]
        N=np.array(N+([[d]*3]*(sides-2)+[[-d]*3]*(sides-2) if cap else []))
    add(m,T,tint,N)
HULLS=[]
for k in range(8):
    p=(rng.random((9,3))-.5)*A(1.5,.8,1.1);h=ConvexHull(p);f=h.simplices.copy();c=p[h.vertices].mean(0)
    for i,t in enumerate(f):
        if np.dot(np.cross(p[t[1]]-p[t[0]],p[t[2]]-p[t[0]]),p[t[0]]-c)<0:f[i]=t[[0,2,1]]
    HULLS.append(p[f])
def chunk(x,y,z,s,m='conc',tint=None):add(m,HULLS[rng.integers(8)]*s@rot(*(rng.random(3)*6.28)).T+A(x,y+s*.14,z),rng.uniform(.55,1.) if tint is None else tint)
def heap(x,z,r,n,h=.35,col=True,m=('brick','conc','debris','brick'),rz=None,base='debris'):
    """rubble: a low mound of dust under broken blocks, the biggest in the middle; rz makes it long"""
    rz=rz or r;S=12;a=np.linspace(0,2*math.pi,S+1)[:S]+rng.random()*3;q=.8+.35*rng.random(S);ring=np.stack([x+r*q*np.cos(a),np.full(S,-.02),z+rz*q*np.sin(a)],1);mid=np.stack([x+r*q*.52*np.cos(a),h*(.5+.4*rng.random(S)),z+rz*q*.52*np.sin(a)],1);c=A(x,h*.95,z);T=[]
    for i in range(S):j=(i+1)%S;T+=[(ring[i],mid[j],ring[j]),(ring[i],mid[i],mid[j]),(mid[i],c,mid[j])]
    global MUTE;TOUCH.append(('dust',x,z,max(r,rz)*1.5));was=MUTE;dug=base=='mud';MUTE=was or not dug;add(base,T)
    for _ in range(n):
        q=rng.random()**.6*1.15;t=rng.random()*6.283;chunk(x+q*r*math.cos(t),max(0,h*(1-q))*.9,z+q*rz*math.sin(t),rng.uniform(.14,.55)*(1.25-.6*q),m[rng.integers(len(m))])
    MUTE=was
    if not(was or dug):dress.rubble(x,z,r,rz,h,n,m,base)
    if col and h>.3: # two steps, so that it can be walked over
        for q,u in((.58,.48),(.35,.95)):solid('concrete',x-r*q,x+r*q,0,h*u,z-rz*q,z+rz*q)
def scatter(x0,x1,z0,z1,n,m=('brick','conc','brick','debris'),s=(.05,.22)):
    global MUTE
    for _ in range(n):
        MUTE=True;q=(rng.uniform(x0,x1),0,rng.uniform(z0,z1),rng.uniform(*s),m[rng.integers(len(m))]);chunk(*q);MUTE=False;dress.bit(*q)
def rebar(x,y,z,n,dx=0,dz=0):
    for _ in range(n):
        a=A(x+rng.normal(0,.3)*abs(dx),y,z+rng.normal(0,.3)*abs(dz));b=a+A(dx*.35+rng.normal(0,.1),rng.uniform(-.1,.25),dz*.35+rng.normal(0,.1));beam('steel',a,b,.022,3,cap=False);beam('steel',b,b+A(dx*.15+rng.normal(0,.15),rng.uniform(-.3,.15),dz*.15+rng.normal(0,.15)),.022,3,cap=False)
# ---------------------------------------------------------------- walls
def clip_y(T,y):
    """triangles below and above a height"""
    lo,hi=[],[]
    for t in np.asarray(T,float).reshape(-1,3,3):
        for out,s in((lo,-1),(hi,1)):
            p=[]
            for a,b in zip(t,np.roll(t,-1,0)):
                u,v=(a[1]-y)*s,(b[1]-y)*s
                if u>=0:p.append(a)
                if u*v<0:p.append(a+(b-a)*u/(u-v))
            out+=[(p[0],p[i],p[i+1]) for i in range(1,len(p)-1)]
    return lo,hi
def wall(m,axis,c,a0,a1,top,t=.4,holes=(),y0=0,rag=.35,core='brick',back=True,inner=None,col='concrete',tint=1.,trim=None,bay=.55,style=None,far=False):
    """axis: the way it runs; c: the other coordinate of its middle. top: height, or [(along, height), ...]; rag: how torn a sloping top is.
    holes: (from, to, low, high, arch) with arch 0 flat, 'r' round or 'g' pointed (its rise is added inside high)."""
    P=(lambda u,y,w:(u,y,c+w)) if axis=='x' else (lambda u,y,w:(c+w,y,u));top=[(a0,top),(a1,top)] if np.isscalar(top) else sorted(top)
    hs=np.array([q[0] for q in top]);hv=np.array([q[1] for q in top]);torn=not np.allclose(hv,hv[0]);H=lambda u:float(np.interp(u,hs,hv))
    holes=[(*h,0) if len(h)==4 else h for h in holes];cuts={a0,a1};key=lambda u:round(u,4)
    for u0,u1,lo,hi,ar in holes:
        cuts|={max(a0,u0),min(a1,u1)}
        if ar:cuts|={u0+(u1-u0)*q for q in((.12,.3,.5,.7,.88) if ar!='o' else (.07,.25,.5,.75,.93))}
    cuts|={min(a1,max(a0,q)) for q in hs};U=sorted({key(u) for u in cuts});V=[U[0]]
    for u in U[1:]:
        w=V[-1];slope=abs(H(u)-H(w))>.05 or (torn and H((u+w)/2)<max(hv)-.05);n=max(1,round((u-w)/bay)) if slope else 1;V+=[w+(u-w)*(i+1)/n for i in range(n)]
    U=V;full=max(hv);T={}
    for u in U:
        h=H(u);T[u]=h if h>=full-.02 or not rag else max(.12,h+(rng.random()-.5)*2*rag*min(1,h/1.5))
    def arch(h,u,up):
        u0,u1,lo,hi,ar=h;q=min(1,max(0,(u-u0)/(u1-u0)));w=u1-u0
        if ar=='o':r=math.sqrt(max(0,.25-(q-.5)**2));return (lo+hi)/2+(hi-lo)*(r if up else -r)
        if not up:return lo
        if ar=='r':return hi-w/2+w*math.sqrt(max(0,.25-(q-.5)**2))
        if ar=='g':d=1-abs(2*q-1);return hi-w*.8+w*.8*math.sqrt(max(0,1-(1-d)**2))**1.15
        return hi
    def spans(ua,ub,u):
        s=[];lo=y0;tp=T[u] if C.get(ua) is None else C[ua]
        for h in sorted(holes,key=lambda h:h[2]):
            if h[0]<=ua+1e-6 and h[1]>=ub-1e-6:s.append((lo,max(lo,min(tp,arch(h,u,0)))));lo=max(lo,min(max(tp,lo),arch(h,u,1)))
        s.append((lo,max(lo,tp)));return s
    solidU,solidT=U,dict(T)
    if rag and torn and m!='far': # a broken wall ends in steps, course by course; what stops people keeps its own, simpler outline
        V=[U[0]];C={};rr=dress.R
        for a,b in zip(U,U[1:]):
            lo,hi=T[a],T[b]
            if lo>=full-.02 and hi>=full-.02 or abs(a-b)<.05:C[V[-1]]=None;V.append(b);continue
            n=max(1,round((b-a)/.27))
            for i in range(n):
                q=lo+(hi-lo)*(i+.5)/n;q=min(full,max(.1,round((q+rr.uniform(-.16,.16))/.15)*.15+rr.uniform(-.015,.015)));C[V[-1]]=q;e=b if i==n-1 else a+(b-a)*(i+1)/n;V.append(e);T.setdefault(e,lo+(hi-lo)*(i+1)/n)
        U=V
    else:C={}
    F=[];B=[];K=[];J=[];w=t/2
    q=lambda L,a,b,c_,d:L.extend([(a,b,c_),(a,c_,d)]);s=1 if axis=='x' else -1 # outward turn of +w faces
    def face(L,ua,ub,b0,b1,t0,t1,side): # side +1: the face at +w
        p=[P(ua,b0,side*w),P(ub,b1,side*w),P(ub,t1,side*w),P(ua,t0,side*w)];p=p if side*s>0 else p[::-1]
        if t1-b1>.004 or t0-b0>.004:q(L,*p)
    def level(L,ua,ub,ya,yb,up):
        p=[P(ua,ya,w),P(ub,yb,w),P(ub,yb,-w),P(ua,ya,-w)];p=p if (up==(s>0)) else p[::-1];q(L,*p)
    prev=None
    for ua,ub in zip(U,U[1:]):
        a,b=spans(ua,ub,ua),spans(ua,ub,ub)
        for i,((l0,h0),(l1,h1)) in enumerate(zip(a,b)):
            if h0-l0<.004 and h1-l1<.004:continue
            face(F,ua,ub,l0,l1,h0,h1,1)
            if back:face(B,ua,ub,l0,l1,h0,h1,-1)
            last=i==len(a)-1;level(K if last else J,ua,ub,h0,h1,True)
            if i or y0>.05:level(J,ua,ub,l0,l1,False)
        # the torn or cut end between two neighbours
        L,R=(prev or []),a
        for X,Y,d in((L,R,1),(R,L,-1)):
            for lo,hi in X:
                cut=[(lo,hi)]
                for l2,h2 in Y:cut=[(p,r) for a_,b_ in cut for p,r in((a_,min(b_,l2)),(max(a_,h2),b_)) if r-p>.01]
                for p,r in cut:z=[P(ua,p,-w*d*s),P(ua,p,w*d*s),P(ua,r,w*d*s),P(ua,r,-w*d*s)];q(J if any(abs(ua-h[0])<1e-3 or abs(ua-h[1])<1e-3 for h in holes) else K,*z[::-1])
        prev=b
    for lo,hi in prev:
        if hi-lo>.01:d=1;q(K,*[P(U[-1],lo,-w*d*s),P(U[-1],lo,w*d*s),P(U[-1],hi,w*d*s),P(U[-1],hi,-w*d*s)][::-1])
    sh=rng.random(2)*7
    if style: # its outer face is dressed afterwards; ground floors of plaster houses are of stone
        side,k=style;F,B=(F,B) if side>0 else (B,F);dress.ALL.append((axis,c,a0,a1,H,T,full,t,holes,side,k,tint,far,top))
        if k=='A':lo,hi=clip_y(F,3.28);add('ashlar',lo,(tint+1.)/2*1.02,shift=sh);F=hi
        if k=='C':m='ashlar'
        add(m,F,tint,shift=sh);add(inner or m,B,tint*.85,shift=sh)
    else:add(m,F,tint,shift=sh);add(inner or m,B,tint*(.85 if inner else 1),shift=sh)
    if m==core=='stone':dress.ALL.append(('G',axis,c,T,full,t,holes))
    add(core,K,.8);add(trim or m,J,.85)
    global MUTE;was,MUTE=MUTE,MUTE or bool(style)
    if trim:
        for u0,u1,lo,hi,ar in holes:
            if lo>.3 and lo<T[min(U,key=lambda u:abs(u-(u0+u1)/2))]-.2 and ar!='o':
                b=[P(u0-.12,lo-.14,-w-.07),P(u1+.12,lo,w+.07)];box(trim,b[0][0],b[1][0],b[0][1],b[1][1],b[0][2],b[1][2])
            if not ar and hi<H((u0+u1)/2)-.3:b=[P(u0-.15,hi,-w-.05),P(u1+.15,hi+.2,w+.05)];box(trim,b[0][0],b[1][0],b[0][1],b[1][1],b[0][2],b[1][2])
    MUTE=was
    if col: # what stops people and bullets: runs of about one height, cut by the openings
        U,T=solidU,solidT
        runs=[]
        for ua,ub in zip(U,U[1:]):
            h=min(T[ua],T[ub])*.4+max(T[ua],T[ub])*.6;h=full if h>full-.25 else max(.0,round(h/.4)*.4)
            if runs and runs[-1][2]==h:runs[-1][1]=ub
            else:runs.append([ua,ub,h])
        sb=lambda p,r,lo,hi:solid(col,*(lambda e,f:(e[0],f[0],e[1],f[1],e[2],f[2]))(P(p,lo,-w),P(r,hi,w))) if r-p>.03 and hi-lo>.08 else None
        for a,b,h in runs:
            if h<y0+.3:continue
            ho=sorted((max(a,q_[0]),min(b,q_[1]),q_[2],q_[3]-(.35*(q_[1]-q_[0]) if q_[4] in('r','g') else 0)) for q_ in holes if q_[1]>a+.01 and q_[0]<b-.01)
            E=sorted({a,b,*[x for q_ in ho for x in q_[:2]]});m0=[]
            for p,r in zip(E,E[1:]):
                lv=y0;S=[]
                for q_ in sorted([q_ for q_ in ho if q_[0]<=p+1e-6 and q_[1]>=r-1e-6],key=lambda q_:q_[2]):S.append((lv,min(h,q_[2])));lv=max(lv,q_[3])
                S.append((lv,h));S=[z for z in S if z[1]-z[0]>.08]
                if m0 and m0[-1][2]==S and abs(m0[-1][1]-p)<1e-6:m0[-1][1]=r
                else:m0.append([p,r,S])
            for p,r,S in m0:
                for lo,hi in S:sb(p,r,lo,hi)
    for u0,u1,lo,hi,ar in holes:
        if lo<.3 and y0<.05 and u1-u0>.9 and col:DOORS.append([round((u0+u1)/2,2) if axis=='x' else round(c,2),round(c,2) if axis=='x' else round((u0+u1)/2,2),int(axis=='x')])
def slab(x0,x1,z0,z1,y,t=.28,torn=(),m='conc',cell=.75,col=True,bars=True):
    """an upper floor; torn: sides that broke off ('-x','+x','-z','+z')"""
    nx,nz=max(1,round((x1-x0)/cell)),max(1,round((z1-z0)/cell));sx,sz=(x1-x0)/nx,(z1-z0)/nz;G=np.ones((nz,nx),bool)
    for s in torn:
        for i in range(nz if 'x' in s else nx):
            k=rng.integers(0,3)
            if s=='-x':G[i,:k]=0
            elif s=='+x':G[i,nx-k:]=0
            elif s=='-z':G[:k,i]=0
            else:G[nz-k:,i]=0
    used=~G
    for j in range(nz):
        i=0
        while i<nx:
            if used[j,i]:i+=1;continue
            a=i
            while a+1<nx and not used[j,a+1]:a+=1
            b=j
            while b+1<nz and G[b+1,i:a+1].all() and not used[b+1,i:a+1].any():b+=1
            used[j:b+1,i:a+1]=True;r=(x0+i*sx,x0+(a+1)*sx,y-t,y,z0+j*sz,z0+(b+1)*sz);box(m,*r,jag=0)
            if col:solid('concrete',*r)
            i=a+1
    if bars:
        for j in range(nz):
            for i in range(nx):
                if not G[j,i]:continue
                for dx,dz in((1,0),(-1,0),(0,1),(0,-1)):
                    a,b=i+dx,j+dz
                    if 0<=a<nx and 0<=b<nz and not G[b,a] and rng.random()<.6:rebar(x0+(i+.5+dx*.5)*sx,y-t/2,z0+(j+.5+dz*.5)*sz,2,dx,dz)
def ramp(axis,sign,x,z,l,w,y0,y1,m='planks',steps=0,under=True):
    """a walkable slope that climbs towards sign along axis"""
    RAMPS.append(dict(x=round(x,2),z=round(z,2),axis=axis,sign=sign,l=round(l,2),w=round(w,2),y0=y0,y1=y1));ax=axis=='x';n=steps or 1
    P=lambda a,s,y:(x+sign*a,y,z+s) if ax else (x+s,y,z+sign*a)
    for i in range(n):
        a,b=-l/2+l*i/n,-l/2+l*(i+1)/n
        if steps:h=y0+(y1-y0)*(i+1)/n;p,q=P(a,-w/2,h-.24),P(b+.05,w/2,h-.03);box(m,min(p[0],q[0]),max(p[0],q[0]),p[1],q[1],min(p[2],q[2]),max(p[2],q[2]),tint=rng.uniform(.85,1.1))
        else:
            v=[P(a,-w/2,y0-.02),P(a,w/2,y0-.02),P(b,w/2,y1-.02),P(b,-w/2,y1-.02)];v=v if np.cross(A(*v[1])-A(*v[0]),A(*v[2])-A(*v[0]))[1]>0 else v[::-1];add(m,[(v[0],v[1],v[2]),(v[0],v[2],v[3])]);d=A(0,-.25,0);u=[A(*p)+d for p in v];T=[]
            for i_ in range(4):j=(i_+1)%4;T+=[(v[i_],u[i_],u[j]),(v[i_],u[j],v[j])]
            add(m,T,.8);add(m,[(u[0],u[2],u[1]),(u[0],u[3],u[2])],.7)
    if under:
        for i in range(4):
            a,b=l*(i+.35)/5,l*(i+1.35)/5;h=y0+(y1-y0)*max(0,a-.5)/l # lower than the feet of whoever walks up, whose body is .42 wide
            if y0+(y1-y0)*b/l>1.9:break
            if h<.25:continue
            p,q=P(a-l/2,-w/2,0),P(b-l/2,w/2,0);solid('concrete',p[0],q[0],0,h,p[2],q[2])
# ---------------------------------------------------------------- sandbags, earth, steel
def bag(c,ry,s=1.,tint=1.):
    """a filled sack: flat tied ends, sagging middle, its own picture wrapped round it (textures.py, sandbag)"""
    L,W,H=.64*s,.40*s,.195*s;xs=(-.5,-.34,0,.34,.5);wide=(.72,1.02,.94,1.02,.72);high=(.22,1.03,.93,1.03,.22);K=6;R=[];turn=int(abs(c[0]*7+c[2]*13))%K/K
    for x,w,h in zip(xs,wide,high):R.append([(x*L,H/2*h*math.sin(a),W/2*w*math.cos(a)) for a in np.arange(K)*2*math.pi/K+.52])
    R=np.array(R);T=[];U=[]
    for i in range(4):
        for j in range(K):
            k=(j+1)%K;a,b=(i,j),(i+1,j);c_,d=(i+1,k),(i,k);uv=lambda q,t:(xs[q]+.5,t/K+turn)
            T+=[(R[a],R[c_],R[b]),(R[a],R[d],R[c_])];U+=[(uv(i,j),uv(i+1,j+1),uv(i+1,j)),(uv(i,j),uv(i,j+1),uv(i+1,j+1))]
    for i in(0,4):
        for j in range(1,K-1):T.append((R[i,0],R[i,j+1],R[i,j]));U.append(((.02,.1),(.05,.2),(.02,.3)))
    T=np.array(T);U=np.array(U);g=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);flip=(g*T.mean(1)).sum(1)<0;T[flip]=T[flip][:,[0,2,1]];U[flip]=U[flip][:,[0,2,1]]
    N=T/np.array([L*.62,H*.5,W*.5]);N=N/np.linalg.norm(N,axis=2)[...,None];M=rot(rng.uniform(-.06,.06),ry+rng.uniform(-.1,.1),rng.uniform(-.06,.06));add('cloth',T@M.T+A(*c),tint*rng.uniform(.74,1.0),N@M.T,U,A(0,0))
def bags(x0,z0,x1,z1,rows=5,col=True,y=0,deep=1):
    d=A(x1-x0,z1-z0);L=np.linalg.norm(d);d/=L;ry=math.atan2(-d[1],d[0]);n=max(1,round(L/.56));o=A(-d[1],d[0])
    for k in range(deep):
        for r in range(rows):
            for i in range(n-(r%2)):
                if r==rows-1 and rng.random()<.22:continue
                p=A(x0,z0)+d*L*((i+.5+.5*(r%2))/n)+o*((k-(deep-1)/2)*.36+rng.uniform(-.03,.03));bag((p[0],y+.09+r*.165,p[1]),ry)
    if col:
        h=rows*.165+.03;w=.2+.18*(deep-1);m_=max(1,math.ceil(L*min(abs(d))/.35))
        for i in range(m_):
            a,b=A(x0,z0)+d*L*i/m_,A(x0,z0)+d*L*(i+1)/m_;solid('prop',min(a[0],b[0])-w*abs(o[0])-.02,max(a[0],b[0])+w*abs(o[0])+.02,y,y+h,min(a[1],b[1])-w*abs(o[1])-.02,max(a[1],b[1])+w*abs(o[1])+.02)
def bank(axis,c,a0,a1,h=1.15,w=1.1,m='mud',posts=1,crown=True):
    """an earth parapet: a sloped, lumpy bank with boards on the trench side (posts: +1 or -1) and sandbags on its crown"""
    n=max(2,round((a1-a0)/.8));prof=[(-.95,-.03),(-.55,.55),(-.3,.95),(.05,1.),(.42,.94),(.5,0.)];g=[]
    for i in range(n+1):
        u=a0+(a1-a0)*i/n;e=min(1,.55+min(i,n-i)*.45) if n>2 else 1;row=[]
        for j,(p,q) in enumerate(prof):
            o=p*w*posts*(1+(.18*(rng.random()-.5) if j<3 else 0));y=q*h*(e if j else 1)*(1+(.12*(rng.random()-.5) if 0<j<5 else 0));row.append((u,y,c+o) if axis=='x' else (c+o,y,u))
        g.append(row)
    g=np.array(g);T=[]
    for i in range(n):
        for j in range(len(prof)-1):T+=[(g[i,j],g[i+1,j],g[i+1,j+1]),(g[i,j],g[i+1,j+1],g[i,j+1])]
    for i,o in((0,0),(n,1)):
        for j in range(1,len(prof)-1):T.append((g[i,0],g[i,j],g[i,j+1]))
    T=np.array(T);q=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);mid=A((a0+a1)/2,h*.3,c) if axis=='x' else A(c,h*.3,(a0+a1)/2);ctr=T.mean(1)-mid;ctr[:,0 if axis=='x' else 2]*=.02;ends=len(T)-2*(len(prof)-2);ctr[ends:]=(T[ends:].mean(1)-mid);f=(q*ctr).sum(1)<0;T[f]=T[f][:,[0,2,1]];add(m,T)
    b=c+posts*(w*.5+.05);k=max(2,round((a1-a0)/1.5));P=lambda u,y,o:(u,y,b+o) if axis=='x' else (b+o,y,u)
    for i in range(k+1):u=a0+.08+(a1-a0-.16)*i/k;beam('beam',P(u,-.05,.04*posts),P(u,h*rng.uniform(1.0,1.2),.04*posts),.11,tint=rng.uniform(.7,1))
    for r in range(int(h/.24)):
        if rng.random()<.12:continue
        p,q=P(a0+rng.uniform(0,.2),.02+r*.24,-.03),P(a1-rng.uniform(0,.2),.24+r*.24,.03);box('planks',min(p[0],q[0]),max(p[0],q[0]),p[1],q[1],min(p[2],q[2]),max(p[2],q[2]),tint=rng.uniform(.6,1))
    if crown:
        o=c+posts*w*.18
        (bags(a0+.2,o,a1-.2,o,1,False,h*.92) if axis=='x' else bags(o,a0+.2,o,a1-.2,1,False,h*.92))
    lo,hi=sorted((c-posts*w*.62,c+posts*w*.55));solid('concrete',*((a0,a1,0,h+.08,lo,hi) if axis=='x' else (lo,hi,0,h+.08,a0,a1)))
def wire(x0,z0,x1,z1,h=.95,col=False):
    """crossed stakes and loops of barbed wire"""
    d=A(x1-x0,z1-z0);L=np.linalg.norm(d);d/=L;o=A(-d[1],d[0]);n=max(1,round(L/2.2))
    for i in range(n+1):
        p=A(x0,z0)+d*L*i/n
        for s in(1,-1):beam('beam',(p[0]+o[0]*.4*s,-.05,p[1]+o[1]*.4*s),(p[0]-o[0]*.32*s,h,p[1]-o[1]*.32*s),.07,tint=.8)
    N=int(L*7);q=np.linspace(0,1,N);a=q*L*2*math.pi/.62;C=np.stack([x0+d[0]*L*q+o[0]*np.cos(a)*.3,h*.55+np.sin(a)*.33,z0+d[1]*L*q+o[1]*np.cos(a)*.3],1)
    for a_,b_ in zip(C,C[1:]):beam('steel',a_,b_,.014,3,tint=.6,cap=False)
    if col:solid('metal',min(x0,x1)-.35*abs(o[0]),max(x0,x1)+.35*abs(o[0]),0,h,min(z0,z1)-.35*abs(o[1]),max(z0,z1)+.35*abs(o[1]))
def prop(m,x,z,ry=0,y=0,sc=1,col=None,kind='metal'):
    """a model file; col: (length along x, width along z, height) before the turn"""
    PROPS.append(dict(m=m,x=round(x,2),z=round(z,2),ry=round(ry,3),**({'y':round(y,2)} if y else {}),**({'sc':sc} if sc!=1 else {})))
    if col:
        c,s=abs(math.cos(ry)),abs(math.sin(ry));f=.9 if .15<abs(math.sin(2*ry)) else 1;w,d=(col[0]*c+col[1]*s)*f,(col[0]*s+col[1]*c)*f;solid(kind,x-w/2,x+w/2,max(0,y),y+col[2],z-d/2,z+d/2)
def fire(x,y,z,s,h=0,lamp=0):FIRES.append([round(x,2),round(y,2),round(z,2),s,h,lamp]);TOUCH.append(('soot',x,z,s*1.8)) if y<1 else None
def scar(k,x,y,z,w,h=None,r=None,n=None):
    if k=='holes':w*=.62 # what a rifle does to a wall
    DECALS.append([k,round(x,2),round(y,2),round(z,2),w,h or w,round(rng.random()*6.28 if r is None and n is None else (r or 0),2),*(n or ())])
import dress
# ---------------------------------------------------------------- output
def split(T,N,U,mx):
    while 1:
        e=np.linalg.norm(T-np.roll(T,-1,1),axis=2);k=e.argmax(1);big=e.max(1)>mx
        if not big.any():return T,N,U
        X=[T,N,U];keep=[a[~big] for a in X];k=k[big];r=np.arange(len(k));t=[a[big] for a in X];a,b,c=k,(k+1)%3,(k+2)%3;out=[keep]
        for q in((a,None,c),(None,b,c)):out.append([np.stack([(v[r,a]+v[r,b])/2 if i is None else v[r,i] for i in q],1) for v in t])
        T,N,U=(np.concatenate([o[j] for o in out]) for j in range(3))
def write(path):
    G={}
    for m,T,tint,N,uv,sh in SOUP:
        e1,e2=T[:,1]-T[:,0],T[:,2]-T[:,0];n=np.cross(e1,e2);a=np.linalg.norm(n,axis=1);ok=a>1e-7;T=T[ok];n=n[ok]/a[ok][:,None];N=np.repeat(n[:,None],3,1) if N is None else np.asarray(N)[ok]
        k=MATS[m][0]
        if uv is None: # laid on along the axis the face looks along
            b=abs(n).argmax(1);b=np.where((abs(n[:,1])>.72),1,np.where(abs(n[:,0])>abs(n[:,2]),0,2));uv=np.where((b==1)[:,None,None],T[...,[0,2]],np.where((b==0)[:,None,None],T[...,[2,1]],T[...,[0,1]]))
            if m in('beam','char'):e=uv.max(1)-uv.min(1);uv=np.where((e[:,0]>e[:,1])[:,None,None],uv[...,::-1],uv) # the grain runs along the timber
            uv=uv*k+sh
        else:uv=np.asarray(uv)[ok]
        T,N,uv=split(T,N,uv,9 if m not in FAR and m[:6]!='ground' else 90);p=T.reshape(-1,3);c=colour(m,p,tint);G.setdefault(GROUP.get(m,m),[]).append((p,N.reshape(-1,3),uv.reshape(-1,2),c))
    head=[];data=b'';tri=0
    for g,L in sorted(G.items()):
        p,n,u,c=(np.concatenate([q[i] for q in L]) for i in range(4));f=len(p)//3;s=100 if g in FAR else 400
        u=u.reshape(-1,3,2);u=u-np.floor(u.min(1,keepdims=True)/8)*8;u=u.reshape(-1,2);assert abs(u).max()<32,(g,abs(u).max())
        top=c.max();c=c/max(1,top);K=np.concatenate([np.round(p*s),np.round(u*1024),np.round(n*127),np.round(np.clip(c,0,1)*255)],1).astype(np.int32);assert abs(K[:,:3]).max()<32768,g
        q,inv=np.unique(K,axis=0,return_inverse=True);inv=inv.reshape(-1)
        order=np.full(len(q),-1);nxt=0;ix=np.empty(len(inv),np.uint32) # vertices in the order they are drawn
        first=np.unique(inv,return_index=True)[1];rank=np.argsort(np.argsort(first));q=q[np.argsort(first)];ix=rank[inv].astype(np.uint32)
        pad=lambda b:b+b'\0'*(-len(b)%4);data+=pad(q[:,:3].astype('<i2').tobytes())+pad(q[:,3:5].astype('<i2').tobytes())+pad(q[:,5:8].astype('i1').tobytes())+pad(q[:,8:].astype('u1').tobytes())+pad(ix.astype('<u4' if len(q)>65535 else '<u2').tobytes())
        head.append(dict(m=g,v=len(q),i=len(ix),**({'s':s} if s!=400 else {})));tri+=f;print(f'{g:8s} tris {f:6d} verts {len(q)}')
    h=json.dumps(dict(groups=head)).encode();h+=b' '*(-len(h)%4);open(path,'wb').write(struct.pack('<I',len(h))+h+data);print('triangles',tri,'bytes',len(data));return tri
