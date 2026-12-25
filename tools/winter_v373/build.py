# Winter Event dressing for Harbor (v373): python3 build.py <objects.json> -> assets/models/winter/harbor_v373.bin
# Everything the snow and the holidays add to the quay, in world space: snow caps and banks, fir garlands, wreaths and the big tree,
# bows, presents, stalls, snowmen, sleds, logs, fires, lanterns, the wires and every bulb. Placed twice, turned half a circle, so both
# teams get the same quay; only the tree in the middle stands alone. objects.json: the colliders of world.js.
import json,sys,struct,os
import numpy as np
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
O=json.load(open(sys.argv[1]))['objects'];rng=np.random.default_rng(373);V=lambda *a:np.array(a,float);UP=V(0,1,0)
unit=lambda v:v/max(1e-9,np.linalg.norm(v))
def noise(p,s=1.):
    p=np.asarray(p,float)*s;i=np.floor(p).astype(int);f=p-i;f=f*f*(3-2*f);h=lambda q:np.mod(np.sin(q@np.array([127.1,311.7,74.7])[:q.shape[-1]])*43758.5453,1);r=0
    for k in range(2**p.shape[-1]):
        o=np.array([(k>>a)&1 for a in range(p.shape[-1])]);r=r+np.prod(np.where(o,f,1-f),-1)*h((i+o).astype(float))
    return r
class Geo:
    def __init__(s):s.p,s.n,s.u,s.c,s.i,s.k=[],[],[],[],[],0
    def add(s,p,n,u,c,i):
        p=np.asarray(p,float).reshape(-1,3);m=len(p);n=np.broadcast_to(np.asarray(n,float),(m,3));u=np.broadcast_to(np.asarray(u,float),(m,2));c=np.broadcast_to(np.asarray(c,float),(m,3));i=np.asarray(i,int).reshape(-1,3)
        # The engine is left-handed: front faces turn the other way round from the normal.
        g=np.cross(p[i[:,1]]-p[i[:,0]],p[i[:,2]]-p[i[:,0]]);b=(g*n[i].mean(1)).sum(1)>0;i=i.copy();i[b]=i[b][:,[0,2,1]]
        s.p.append(p);s.n.append(n);s.u.append(u);s.c.append(c);s.i.append(i+s.k);s.k+=m
    def cat(s):return [np.concatenate(a) for a in (s.p,s.n,s.u,s.c,s.i)]
    def mirror(s):
        if not s.p:return
        p,n,u,c,i=s.cat();t=np.array([-1,1,-1]);s.p,s.n,s.u,s.c,s.i=[p,p*t],[n,n*t],[u,u],[c,c],[i,i+s.k];s.k*=2
G={k:Geo() for k in ('snow','bank','fir','firx','decor','glow')};bulbs=[];wires=[]
WARM,RED,GREEN,GOLD=0,1,2,3
def bulb(p,size=.03,col=WARM):bulbs.append((*p,size,col))
# decor atlas cells (u0,v0,size), v up: planks, bark, rust, plain
CELL=dict(wood=(0,.5),bark=(.5,.5),rust=(0,0),plain=(.5,0))
def cuv(cell,u,v,k=1.):
    a=CELL[cell];return np.stack([a[0]+.02+.46*np.clip(np.asarray(u)*k,0,1),a[1]+.02+.46*np.clip(np.asarray(v)*k,0,1)],-1)
def frame(d):
    d=unit(d);a=np.cross(d,UP if abs(d[1])<.95 else V(1,0,0));a=unit(a);return d,a,np.cross(a,d)
def box(c,sz,col,cell='plain',g='decor',rot=None,tile=1.,off=None):
    c,h=np.asarray(c,float),np.asarray(sz,float)/2;o=rng.random(2)*.3 if off is None else off;M=np.eye(3) if rot is None else rot
    for a in range(3):
        for s in (-1,1):
            n=np.zeros(3);n[a]=s;b,d=(a+1)%3,(a+2)%3;q=[];uv=[]
            for x,y in ((-1,-1),(1,-1),(1,1),(-1,1)):
                p=np.zeros(3);p[a]=s*h[a];p[b]=x*h[b];p[d]=y*h[d];q.append(M@p+c);uv.append((x*h[b]+h[b],y*h[d]+h[d]))
            uv=np.array(uv)
            if h[b]<h[d]:uv=uv[:,::-1]
            G[g].add(q,M@n,cuv(cell,uv[:,0]*tile/2.4+o[0]*.3,uv[:,1]*tile/2.4+o[1]),col,[[0,1,2],[0,2,3]])
def ry(a):c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def beam(a,b,w,col,cell='wood',g='decor',h=None):
    a,b=np.asarray(a,float),np.asarray(b,float);d,x,y=frame(b-a);box((a+b)/2,(w,h or w,np.linalg.norm(b-a)),col,cell,g,np.stack([x,y,d],1))
def ring(prof,c,col,seg=10,cell='plain',g='decor',M=None,ur=1.,smooth=True):
    # surface of revolution round local y; prof: [(r,y),...]
    M=np.eye(3) if M is None else M;prof=np.array(prof,float);a=np.arange(seg+1)/seg*2*np.pi;P=[];N=[];U=[];d=np.gradient(prof,axis=0) if len(prof)>2 else np.repeat([prof[1]-prof[0]],2,0);L=np.r_[0,np.cumsum(np.hypot(*np.diff(prof,axis=0).T))]
    for (r,y),(dr,dy),l in zip(prof,d,L):
        n=np.array([dy,-dr]);n/=max(1e-9,np.linalg.norm(n))
        for t in a:P.append(M@V(r*np.cos(t),y,r*np.sin(t))+c);N.append(M@V(n[0]*np.cos(t),n[1],n[0]*np.sin(t)));U.append((t/(2*np.pi)*ur,l*.8))
    I=[]
    for j in range(len(prof)-1):
        for k in range(seg):q=j*(seg+1)+k;I+=[[q,q+1,q+seg+2],[q,q+seg+2,q+seg+1]]
    U=np.array(U);G[g].add(P,N,cuv(cell,U[:,0],U[:,1]),col,I)
def ball(c,r,col,seg=8,rows=5,g='decor',sq=1.):ring([(max(.0001,r*np.sin(t)),-r*np.cos(t)*sq) for t in np.linspace(0,np.pi,rows)],np.asarray(c,float),col,seg,g=g)
# ---- snow
SN=(1,1,1)
def rrect(x,z,w,d,step):
    P=[];n=[]
    for (ax,az),(bx,bz),(nx,nz) in (((-1,-1),(1,-1),(0,-1)),((1,-1),(1,1),(1,0)),((1,1),(-1,1),(0,1)),((-1,1),(-1,-1),(-1,0))):
        L=w if nz else d;m=max(2,int(round(L/step)))
        for k in range(m):
            t=k/m;P.append((x+w/2*(ax+(bx-ax)*t),z+d/2*(az+(bz-az)*t)))
            n.append((nx,nz) if k else (ax*.72,az*.72))
    return np.array(P),np.array(n,float)
def cap(x,z,w,d,y,th=.13,step=.58,over=1.):
    P,N=rrect(x,z,w,d,step);m=len(P);q=np.c_[P,np.full(m,y)];a=noise(q,1.7);b=noise(q+31.7,3.9);loops=[]
    k=min(1,min(w,d)/2.4);TOP=lambda X:y+th*(.86+.3*noise(np.c_[X,np.full(len(X),y)],.8))
    for off,h in ((.012,-(.03+.10*b*a)*over),(.055*over+.03*a,-.012),(.045*over+.025*a,th*.5),(-.05,th*.88),(-.45*k,None)):
        X=P+N*np.broadcast_to(off,m)[:,None];loops.append(np.c_[X[:,0],np.full(m,y)+h if h is not None else TOP(X),X[:,1]])
    Q=np.concatenate(loops);J=len(loops);c=np.array([[x,TOP(np.array([[x,z]]))[0],z]]);
    I=[]
    for j in range(J-1):
        for i in range(m):i2=(i+1)%m;I+=[[j*m+i,j*m+i2,(j+1)*m+i2],[j*m+i,(j+1)*m+i2,(j+1)*m+i]]
    if w>d*1.5 or d>w*1.5:# a ridge instead of one point: long roofs stay even
        al=np.array([1.,0]) if w>d else np.array([0,1.]);L=max(w,d)/2-min(w,d)/2;t=np.clip((P-[x,z])@al,-L,L);X=np.array([x,z])+t[:,None]*al;Q=np.r_[Q,np.c_[X[:,0],TOP(X),X[:,1]]]
        for i in range(m):i2=(i+1)%m;I+=[[(J-1)*m+i,(J-1)*m+i2,J*m+i2],[(J-1)*m+i,J*m+i2,J*m+i]]
    else:Q=np.r_[Q,c];I+=[[(J-1)*m+i,(J-1)*m+(i+1)%m,J*m] for i in range(m)]
    I=np.array(I);Q=np.array(Q);out=Q-np.array([x,y-min(w,d)*.3,z]);nn=np.zeros_like(Q);f=np.cross(Q[I[:,1]]-Q[I[:,0]],Q[I[:,2]]-Q[I[:,0]]);f*=np.sign((f*out[I].mean(1)).sum(1))[:,None]+1e-9
    for a_ in range(3):np.add.at(nn,I[:,a_],f)
    nn/=np.maximum(1e-9,np.linalg.norm(nn,axis=1))[:,None];sh=np.ones(len(Q));sh[:m]=.62;sh[m:2*m]=.86
    G['snow'].add(Q,nn,Q[:,[0,2]]/3.,np.repeat(sh[:,None],3,1),I)
def bank(P,N,H=.15,W=.55,closed=True):
    P,N=np.asarray(P,float),np.asarray(N,float);m=len(P);a=noise(P,.55);b=noise(P+9.1,1.6);h=H*(.35+1.0*a*.8+.35*b);w=W*(.55+.7*b+.4*a);L=[]
    for t,k in ((-.04,1),(.16,.92),(.42,.52),(.72,.16),(1,-.03)):
        X=P+N*(w*t)[:,None] if t>0 else P+N*t;L.append(np.c_[X[:,0],h*k,X[:,1]])
    Q=np.concatenate(L);I=[]
    for j in range(len(L)-1):
        for i in range(m if closed else m-1):i2=(i+1)%m;I+=[[j*m+i,j*m+i2,(j+1)*m+i2],[j*m+i,(j+1)*m+i2,(j+1)*m+i]]
    I=np.array(I);f=np.cross(Q[I[:,1]]-Q[I[:,0]],Q[I[:,2]]-Q[I[:,0]]);f*=np.where(f[:,1]<0,-1,1)[:,None];nn=np.zeros_like(Q)
    for a_ in range(3):np.add.at(nn,I[:,a_],f)
    nn/=np.maximum(1e-9,np.linalg.norm(nn,axis=1))[:,None];nn[-m:]=UP
    G['bank'].add(Q,nn,np.c_[(Q[:,0]+38)/76,(Q[:,2]+32)/64],1,I)
# ---- fir: cards of the forest's twig atlas (8 twigs, base left, tip right)
def twig(c,d,wd,L,W,n,shade=1.,extra=False,cell=None):
    k=rng.integers(8) if cell is None else cell;u0,v1=.5*(k%2),1-.25*(k//2);d,wd=unit(d),unit(wd);c=np.asarray(c,float);a=c-wd*W/2;b=c+wd*W/2
    G['firx' if extra else 'fir'].add([a,a+d*L,b+d*L,b],[unit(n+x) for x in (-wd*.5,-wd*.5,wd*.5,wd*.5)],[(u0+.004,v1-.246),(u0+.49,v1-.246),(u0+.49,v1-.004),(u0+.004,v1-.004)],np.array([[.62]*3,[1.05]*3,[1.05]*3,[.62]*3])*shade,[[0,1,2],[0,2,3]])
def along(pts,step):
    pts=np.asarray(pts,float);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];n=max(1,int(round(s[-1]/step)));t=(np.arange(n)+.5)/n*s[-1];q=np.stack([np.interp(t,s,pts[:,k]) for k in range(3)],1);e=np.stack([np.interp(t+.02,s,pts[:,k])-np.interp(t-.02,s,pts[:,k]) for k in range(3)],1);return q,e/np.maximum(1e-9,np.linalg.norm(e,axis=1))[:,None]
def garland(pts,out,r=.09,dens=9.,light=.3,red=.12,shade=1.):
    out=unit(np.asarray(out,float));q,e=along(pts,1/dens)
    for i,(p,d) in enumerate(zip(q,e)):
        _,x,y=frame(d);a=rng.random()*2*np.pi;w=np.cos(a)*x+np.sin(a)*y;s=1 if i%2 else -1;dr=unit(d*s+out*.35*rng.random()+(rng.random(3)-.5)*.9)
        twig(p-dr*r*1.2,dr,unit(np.cross(dr,out+w*.8)),r*(3.4+rng.random()),r*(2.1+.8*rng.random()),out+UP*.45,shade*(.8+.35*rng.random()),extra=i%5 in(1,3))
    if light:
        q,e=along(pts,light)
        for p in q:
            a=rng.random()*6.28;bulb(p+out*r*.95+V(0,np.sin(a)*r*.7,0)+np.cross(out,UP)*np.cos(a)*r*.3,.026,RED if rng.random()<red else WARM)
def swag(a,b,drop,n=9):
    a,b=np.asarray(a,float),np.asarray(b,float);t=np.linspace(0,1,n)[:,None];return a+(b-a)*t-UP*drop*(4*t*(1-t))
def wire(pts):
    pts=np.asarray(pts,float)
    for a,b in zip(pts[:-1],pts[1:]):wires.append((*a,*b))
def lights(pts,step,size=.03,cols=(WARM,),w=True):
    if w:wire(pts)
    q,_=along(pts,step)
    for i,p in enumerate(q):bulb(p-UP*size*1.2,size,cols[i%len(cols)])
CRIM=(.42,.012,.02)
def bow(c,out,s=1.,col=CRIM):
    c,o=np.asarray(c,float),unit(np.asarray(out,float));x=unit(np.cross(UP,o))
    def strip(P,W,wd):
        P=np.array(P);k=len(P);W=np.asarray(W)[:,None];Q=np.r_[P-wd*W/2,P+wd*W/2];t=np.gradient(P,axis=0);n=np.cross(t,wd);n/=np.maximum(1e-9,np.linalg.norm(n,axis=1))[:,None];n*=np.where((n@o)[:,None]<0,-1,1);n=np.tile(n*.6+o*.6,(2,1));n/=np.linalg.norm(n,axis=1)[:,None];I=[[i,i+1,k+i+1] for i in range(k-1)]+[[i,k+i+1,k+i] for i in range(k-1)];sh=np.tile(np.linspace(.75,1.15,k),2)[:,None]
        uv=cuv('plain',np.tile(np.linspace(.1,.9,k),2),np.repeat([.2,.6],k));G['decor'].add(Q,n,uv,np.array(col)*sh,I)
    for sg in (-1,1):
        t=np.linspace(0,1,6);P=[c+o*(.05+.055*np.sin(np.pi*2*a))*s+x*sg*s*.2*np.sin(np.pi*a)+UP*s*.07*np.sin(2*np.pi*a) for a in t];strip(P,s*(.05+.09*np.sin(np.pi*t)),UP)
        P=[c+o*(.05+.02*np.sin(a*4))*s+x*sg*s*(.03+.12*a)-UP*s*.34*a for a in np.linspace(0,1,4)];strip(P,s*np.array([.05,.08,.09,.1]),unit(x+UP*.3*sg))
    ball(c+o*.065*s,.042*s,col,6,4)
def wreath(c,out,r=.44,bows=True):
    c,o=np.asarray(c,float),unit(np.asarray(out,float));x=unit(np.cross(UP,o));N=26
    for i in range(N):
        a=i/N*2*np.pi;rad=x*np.cos(a)+UP*np.sin(a);tan=-x*np.sin(a)+UP*np.cos(a)
        for j,(w,tl) in enumerate(((-.05,-.35),(.05,.35))):
            d=unit(tan+rad*tl*(1+rng.random())+o*.25*rng.random());twig(c+rad*(r+w)-tan*.12+o*(.03+.05*rng.random()),d,np.cross(d,o+rad*.3*(rng.random()-.5)),.34+.08*rng.random(),.17,o+UP*.4+rad*.3,.75+.4*rng.random(),extra=bool((i+j)%2) and i%3!=0)
    for i in range(13):a=(i+.5)/13*2*np.pi;p=c+(x*np.cos(a)+UP*np.sin(a))*(r+(.045 if i%2 else -.04))+o*.13;bulb(p,.024)
    for a in (.5,2.2,3.7,5.3):bulb(c+(x*np.cos(a)+UP*np.sin(a))*r+o*.14,.03,RED)
    if bows:bow(c+UP*r+o*.09,o,1.15)
WR=(1.,1.,1.)
def gift(c,s,col,rib,a=0.):
    M=ry(a);c=np.asarray(c,float);c=c+UP*s[1]/2;box(c,s,col,'plain',rot=M);w=min(s)*.16
    box(c,(s[0]*1.02,s[1]*1.02,w),rib,'plain',rot=M);box(c,(w,s[1]*1.02,s[2]*1.02),rib,'plain',rot=M)
    for sg in (-1,1):box(c+UP*(s[1]/2+w*.45)+M@V(sg*w*.9,0,0),(w*1.7,w*.8,w*.9),rib,'plain',rot=M@rz(sg*.45))
GC=[((.36,.015,.02),(.62,.40,.10)),((.5,.33,.09),(.40,.01,.02)),((.03,.13,.05),(.6,.42,.14)),((.42,.02,.025),(.7,.68,.62)),((.60,.55,.45),(.38,.01,.02))]
def gifts(c,n,rad,seed=0,big=1.):
    r=np.random.default_rng(seed+5);
    for i in range(n):
        a=r.random()*6.28;d=rad*np.sqrt(r.random());s=(r.uniform(.26,.5)*big,r.uniform(.2,.42)*big,r.uniform(.24,.42)*big);gift(np.asarray(c)+V(np.cos(a)*d,0,np.sin(a)*d),s,*GC[r.integers(5)],r.random()*3)
IRON=(.035,.034,.036)
def lantern(c,s=1.,hang=.0):
    c=np.asarray(c,float);w=.085*s;h=.24*s
    for a in(-1,1):
        for b in(-1,1):box(c+V(a*w,0,b*w),(.014*s,h,.014*s),IRON)
    box(c-UP*h/2,(w*2.5,.022*s,w*2.5),IRON);ring([(w*1.75,h/2),(w*.55,h/2+.09*s),(.02*s,h/2+.12*s)],c,IRON,4,M=ry(np.pi/4));box(c,(w*1.7,h*.92,w*1.7),(1.,.5,.13),g='glow');bulb(c,.075*s)
    if hang:wire([c+UP*(h/2+.12*s),c+UP*(h/2+.12*s+hang)])
WOOD=(.80,.62,.46);DARKW=(.5,.36,.26)
def snowman(x,z,yaw,tophat=False):
    M=ry(yaw);b=lambda y,r:ring([(max(.001,r*np.sin(t)*(1+.03*np.sin(t*5))),y-r*np.cos(t)*.93) for t in np.linspace(.25,np.pi,6)],V(x,0,z),(1,1,1),10,g='snow')
    b(.36,.40);b(.90,.29);b(1.33,.205);p=lambda *a:M@V(*a)+V(x,0,z);G['snow'].u[-1]=G['snow'].u[-1]*.3
    COAL=(.012,.012,.013)
    for a in(-.075,.075):ball(p(a,1.39,-.185),.024,COAL,5,4)
    for y in(.98,.86,.74):ball(p(0,y,-.285-(0.0 if y>.8 else .015)),.026,COAL,5,4)
    for a in(-2,-1,0,1,2):ball(p(a*.032,1.285+abs(a)*.012,-.192),.013,COAL,4,3)
    ring([(.032,0),(.001,.2)],p(0,1.33,-.19),(.75,.20,.02),6,M=M@rx(-np.pi/2))
    ring([(.2,1.10),(.225,1.14),(.215,1.19),(.185,1.21)],V(x,0,z),CRIM,11);beam(p(.12,1.14,-.2),p(.17,.8,-.31),.085,CRIM,'plain',h=.03);beam(p(.17,.8,-.31),p(.175,.74,-.315),.087,(.7,.68,.62),'plain',h=.032)
    for s in(-1,1):beam(p(s*.24,.98,0),p(s*.62,1.24,-.06),.03,DARKW,'bark');beam(p(s*.5,1.16,-.04),p(s*.58,1.34,.02),.018,DARKW,'bark')
    if tophat:ring([(.255,1.47),(.255,1.495),(.165,1.50),(.16,1.75),(.001,1.76)],V(x,0,z),COAL,11);ring([(.17,1.505),(.169,1.56)],V(x,0,z),CRIM,11)
    else:ring([(.215,1.42),(.222,1.48),(.2,1.50)],V(x,0,z),(.75,.74,.70),11);ring([(.195,1.49),(.15,1.60),(.06,1.69),(.001,1.71)],V(x,0,z),CRIM,11);ball(V(x,1.73,z),.055,(.8,.79,.75),6,5)
def stall(x,z):# opens toward -z
    W,D=2.8,1.4;zf,zb=z-D/2,z+D/2
    for i in range(14):box((x-W/2+.1+i*.2,.5,zf),(.19,.92,.045),np.array(WOOD)*rng.uniform(.75,1.05),'wood',off=rng.random(2));box((x-W/2+.1+i*.2,1.05,zb),(.19,2.1,.04),np.array(DARKW)*rng.uniform(.8,1.1),'wood')
    for s in(-1,1):
        for i in range(7):box((x+s*W/2,(.5 if i<3 else 1.05),zf+.1+i*.2),(.04,.92 if i<3 else 2.05,.19),np.array(WOOD)*rng.uniform(.7,1),'wood')
        box((x+s*(W/2),1.12,zf),(.11,2.24,.11),DARKW,'wood');box((x+s*(W/2),1.05,zb),(.1,2.1,.1),DARKW,'wood')
    box((x,.98,zf-.08),(W+.25,.06,.5),WOOD,'wood');box((x,1.45,zb-.2),(W-.2,.04,.3),WOOD,'wood');box((x,2.2,zf),(W+.1,.12,.1),DARKW,'wood')
    # pitched roof, ridge along x
    r=np.arctan2(.62,D/2+.25)
    for s in(-1,1):
        box((x,2.46,z+s*(D/2+.22)/2),(W+.5,.06,np.hypot(.6,D/2+.25)),DARKW,'wood',rot=rx(s*r))
        L=np.hypot(.6,D/2+.25);M=rx(s*r);n=12;m=5;P=[];
        for i in range(n+1):
            for j in range(m+1):
                u,v=i/n*2-1,j/m*2-1;e=(1-u**8)*(1-(v*s)**6 if v*s>0 else 1);p=M@V(u*(W/2+.29),0,v*(L/2+.04));q=p+V(x,2.49+.02,z+s*(D/2+.22)/2);q[1]+=.13*e*(.8+.5*noise(np.array([[q[0],q[2]]]),2.)[0])-.03*(1-e);P.append(q)
        P=np.array(P);I=[[i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1] for i in range(n) for j in range(m)]+[[i*(m+1)+j,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j] for i in range(n) for j in range(m)];G['snow'].add(P,unit(M@UP+UP*.4),P[:,[0,2]]/3,1,I)
    for s in(-1,1):G['decor'].add([(x+s*(W/2+.1),2.15,zf-.1),(x+s*(W/2+.1),2.15,zb+.1),(x+s*(W/2+.1),2.74,z)],V(s,0,0),cuv('wood',[0,.6,.3],[0,0,.3]),DARKW,[[0,1,2]])
    G['glow'].add([(x-W/2+.05,1.05,zb-.06),(x+W/2-.05,1.05,zb-.06),(x+W/2-.05,2.1,zb-.06),(x-W/2+.05,2.1,zb-.06)],V(0,0,-1),0,np.array([[.30,.11,.02],[.30,.11,.02],[.55,.24,.06],[.55,.24,.06]]),[[0,1,2],[0,2,3]])
    JAR=[(.35,.03,.03),(.45,.30,.08),(.05,.2,.08),(.5,.46,.4)]
    for i in range(9):a=x-W/2+.32+i*.27;h=.14+.1*rng.random();ring([(.055,0),(.06,h*.8),(.035,h)],V(a,1.01,zf-.12+.12*rng.random()),JAR[i%4],7);ring([(.05,0),(.05,.16),(.03,.2)],V(a+.05,1.47,zb-.2),JAR[(i+1)%4],6)
    gift((x-.95,1.01,zf-.05),(.26,.2,.24),*GC[0],.2);gift((x+1.0,1.01,zf-.02),(.3,.16,.22),*GC[2],-.3)
    garland(swag((x-W/2-.1,2.24,zf-.09),(x,2.3,zf-.09),.16),(0,0,-1),.07,10,.2);garland(swag((x,2.3,zf-.09),(x+W/2+.1,2.24,zf-.09),.16),(0,0,-1),.07,10,.2);bow((x,2.3,zf-.17),(0,0,-1),1.1)
    lights([(x-W/2-.24,2.16,zf-.24),(x+W/2+.24,2.16,zf-.24)],.1,.026,w=False)
    lantern((x-.7,1.85,z),.9,.25);lantern((x+.7,1.85,z),.9,.25)
def brazier(x,z):
    c=V(x,0,z)
    for a in np.arange(8)/8*6.283:beam(c+V(np.cos(a)*.23,.32,np.sin(a)*.23),c+V(np.cos(a)*.35,.86,np.sin(a)*.35),.028,IRON,'plain')
    for y,r in((.33,.24),(.5,.275),(.68,.315),(.85,.355)):ring([(r-.012,y-.022),(r+.014,y-.022),(r+.014,y+.022),(r-.012,y+.022)],c,IRON,14,smooth=False)
    ring([(.001,.34),(.235,.35)],c,IRON,10);
    for a in(.4,2.5,4.6):beam(c+V(np.cos(a)*.2,.34,np.sin(a)*.2),c+V(np.cos(a)*.38,.0,np.sin(a)*.38),.04,IRON,'plain')
    for i,a in enumerate((.3,1.3,2.2,3.0,4.1,5.2)):beam(c+V(np.cos(a)*.24,.42+.05*(i%3),np.sin(a)*.24),c+V(np.cos(a+2.6)*.2,.62+.05*(i%2),np.sin(a+2.6)*.2),.085,(.25,.16,.1),'bark')
    ball(c+UP*.45,.2,(1.6,.42,.05),8,5,'glow',.5)
def barrel(x,z):
    c=V(x,0,z);ring([(.285,.0),(.29,.02),(.29,.28),(.303,.30),(.29,.32),(.29,.58),(.303,.60),(.29,.62),(.29,.86),(.30,.88)],c,(.62,.52,.46),16,'rust',ur=1.)
    ring([(.27,.88),(.262,.60)],c,(.10,.05,.03),16,'rust');ring([(.27,.62),(.001,.63)],c,(1.5,.36,.04),12,g='glow')
    for a in(.6,2.7,4.8):
        for y in(.2,.45):p=c+V(np.cos(a)*.297,y,np.sin(a)*.297);box(p,(.04,.05,.012),(1.6,.45,.05),g='glow',rot=ry(np.pi/2-a))
def sled(x,z,a):
    M=ry(a);p=lambda *q:M@V(*q)+V(x,0,z)
    for s in(-.24,.24):
        P=[p(-.62,.05,s),p(.42,.05,s),p(.62,.11,s),p(.74,.24,s),p(.72,.38,s),p(.6,.42,s)]
        for u,v in zip(P[:-1],P[1:]):beam(u,v,.045,DARKW,'wood')
        for q in(-.45,.0,.4):beam(p(q,.05,s),p(q,.36,s*.9),.04,DARKW,'wood')
    for i in range(5):box(p(0,.385,-.22+i*.11),(1.12,.028,.095),np.array(WOOD)*rng.uniform(.75,1),'wood',rot=M)
    for i in range(4):beam(p(-.52,.4,-.2+i*.133),p(-.68,.86,-.2+i*.133),.05,WOOD,'wood',h=.025)
    beam(p(-.685,.84,-.26),p(-.685,.84,.26),.06,DARKW,'wood');beam(p(.6,.42,-.24),p(.6,.42,.24),.035,DARKW,'wood')
def logs(x,z):# lie along x
    r=.13;row=0;y=r*.9
    for k in(6,5,4,3,1):
        for i in range(k):
            q=V(x+rng.uniform(-.05,.05),y,z+(i-(k-1)/2)*r*2.02);rr=r*rng.uniform(.88,1.06);M=rz(np.pi/2)@ry(rng.random()*6);ring([(rr,-.42),(rr,.42)],q,(.75,.7,.66),8,'bark',M=M)
            for s in(-1,1):ring([(rr,s*.42),(.001,s*.425)],q,(.85,.62,.4),8,'wood',M=M)
        y+=r*1.76
    P=V(x,y-.06,z);ball(P,.12,(1,1,1),8,4,'snow',.45)
def sign(x,z,a):
    M=ry(a);p=lambda *q:M@V(*q)+V(x,0,z)
    for s in(-1,1):
        T=M@rx(s*.28);c=p(0,.46,s*.13)
        for u in(-.25,.25):box(c+T@V(u,0,0),(.05,.96,.035),DARKW,'wood',rot=T)
        for i in range(4):box(c+T@V(0,-.12+i*.145,0),(.5,.135,.025),np.array(WOOD)*rng.uniform(.75,1),'wood',rot=T)
        # an arrow and a tree in paint, no words
        n=T@V(0,0,s);f=c+T@V(0,.1,s*.017)
        G['decor'].add([f+T@V(*q) for q in((-.16,-.04,0),(.04,-.04,0),(.04,.04,0),(-.16,.04,0),(.04,-.11,0),(.18,0,0),(.04,.11,0))],n,cuv('plain',[.5]*7,[.5]*7),(.62,.60,.55),[[0,1,2],[0,2,3],[4,5,6]])
# ---- the half quay (k=+1); mirrored below
C=[o for o in O if o['kind'] in('red','blue','green','dark') and o['h']>2.8 and min(o['w'],o['d'])>2]
mine=lambda o:o['z']>.01 or (abs(o['z'])<.01 and o['x']>0)
def covered(o):return any(p is not o and abs(p['y']-o['y']-o['h'])<.05 and abs(p['x']-o['x'])<1 and abs(p['z']-o['z'])<1 for p in O)
for o in C:
    if not mine(o):continue
    x,z,w,d,y,h=(o[k] for k in 'xzwdyh');along_x=w>d;top=y+h
    if not covered(o):cap(x,z,w,d,top)
    if y==0:bank(*rrect(x,z,w,d,.45))
    for (nx,nz) in((0,-1),(0,1),(-1,0),(1,0)):
        long_=(nx==0)==along_x;L=(w if nz else d);t=V(abs(nz),0,abs(nx));n=V(nx,0,nz);c=V(x,0,z)+n*((d if nz else w)/2)
        e=.075;m=3 if long_ and L>8 else 2 if long_ else 1;ty=top-.10
        for i in range(m):
            a=c+n*e+t*(-L/2+.08+(L-.16)*i/m)+UP*ty;b=c+n*e+t*(-L/2+.08+(L-.16)*(i+1)/m)+UP*ty;s=swag(a,b,.34 if long_ else .36);lights(s,.34,.027)
            if y==0 or x==0:garland(s,n,.045,5.,0,shade=.9)
        if o['kind']=='dark':
            for i in range(m):
                a=c+n*e+t*(-L/2+.08+(L-.16)*i/m)+UP*(y+.02);b=c+n*e+t*(-L/2+.08+(L-.16)*(i+1)/m)+UP*(y+.02);lights(swag(a,b,.3),.34,.027)
        if not(x==0 and y>0) and (y==0 or not long_ or (n@V(-x,0,-z)>0)):
            if not long_ and abs(z)==21 and min(abs(abs(c[0])-15.4),abs(abs(c[0])-13.7))<.02:continue# the narrow gaps
            wreath(c+n*.075+UP*(y+1.72)+(t*(1.05 if long_ and L<8 else 0)),n,.46 if y==0 else .5)
        elif x==0 and nx==0 and nz==-1:wreath(c+n*.075+UP*(y+1.75),n,.5)
for o in O:
    if mine(o) and o['kind'] in('concrete','wood'):
        cap(o['x'],o['z'],o['w'],o['d'],o['h'],.085,.3,.6);bank(*rrect(o['x'],o['z'],o['w'],o['d'],.35),.09,.4)
# tunnel: banks outside, gates, lanterns
for s in(-1,1):
    zz=np.linspace(16.7,25.3,20);bank(np.c_[np.full(20,s*1.70),zz],np.c_[np.full(20,s),np.zeros(20)],.16,.5,False)
    f=21+s*4.3;n=V(0,0,s);b=f+s*.1
    for q in(-1,1):garland([(q*1.6,.05,b),(q*1.6,1.5,b),(q*1.6,3.02,b)],n,.115,13,.2,.2);bow((q*1.6,2.98,b+s*.1),n,1.9);bank(*rrect(q*1.95,f+s*.35,.35,.35,.17),.22,.5)
    garland(swag((-1.6,3.02,b),(0,3.02,b),.16),n,.11,13,.2,.2);garland(swag((0,3.02,b),(1.6,3.02,b),.16),n,.11,13,.2,.2);bow((0,3.0,b+s*.1),n,1.9)
    for zz in(18.6,23.4):lantern((s*1.38,1.95,zz),1.15);beam((s*1.48,2.2,zz),(s*1.36,2.2,zz),.02,IRON,'plain')
    for i in range(3):a=17.1+i*2.6;lights(swag((s*1.44,2.78,a),(s*1.44,2.78,a+2.6),.3),.26,.026)
for i in range(3):lights(swag((-1.4,2.8,18.3+i*2.7),(1.4,2.8,18.3+i*2.7),.42),.26,.026)
# fence: a garland from post to post, a bow on every post, a lantern on every other one
def post(x,z,n,i):
    bow(V(x,3.28,z)+n*.21,n,1.5);cap(x,z,.34,.34,3.5,.09,.2,.5)
    if i%2==0:c=V(x,2.35,z)+n*.32;beam(V(x,2.75,z)+n*.17,V(x,2.75,z)+n*.34,.025,IRON,'plain');lantern(c,1.25,.12)
n=V(-1,0,0);zs=list(range(-28,29,4))
for i,z in enumerate(zs):
    post(36.5,z,n,i)
    if z<28:garland(swag((36.27,3.28,z),(36.27,3.28,z+4),.62),n,.085,8.5,.3)
n=V(0,0,-1);xs=list(range(-32,33,4))
for i,x in enumerate(xs):
    post(x,30.5,n,i)
    if x<32:garland(swag((x,3.28,30.27),(x+4,3.28,30.27),.62),n,.085,8.5,.3)
for a,b,n in(((36.32,-30.3),(36.32,30.3),(-1,0)),((-36.3,30.32),(36.3,30.32),(0,-1))):
    k=int(np.hypot(b[0]-a[0],b[1]-a[1])/.6);t=np.linspace(0,1,k)[:,None];bank(np.array(a)+(np.array(b)-np.array(a))*t,np.tile(n,(k,1)),.22,.95,False)
# stair rails
for s in(-1,1):
    r=[(29+s*1.35,3.1*(.5+dz/8)+.93,10.4+dz) for dz in(-3.9,-1.3,1.3,3.9)]
    for a,b in zip(r[:-1],r[1:]):lights(swag(a,b,.16),.24,.026)
# masts and the big swags
def mast(x,y0,y1,z):beam((x,y0,z),(x,y1,z),.09,DARKW,'wood');ball((x,y1+.03,z),.07,(1.7,1.1,.5),6,5,'glow');bulb((x,y1+.03,z),.13)
mast(0,6.2,9.0,21);mast(28,3.1,7.6,0);HUB=V(0,8.7,0)
def big(a,b,drop):lights(swag(a,b,drop,17),.72,.045)
big((34,9.8,27),HUB,2.2);big((34,9.8,-27),HUB,2.2);big((0,9,21),(34,9.8,27),1.9);big((0,9,21),(-34,9.8,27),1.9);big((0,9,21),(28,7.6,0),1.7);big((0,9,21),(-28,7.6,0),1.7);big((0,9,21),HUB,1.1);big((28,7.6,0),HUB,1.3)
big((28,7.6,0),(34,9.8,27),1.7);big((28,7.6,0),(34,9.8,-27),1.7)
for z in(-27,27):bulb((34,10.05,z),.17)
# set dressing, at the colliders of world.js
stall(9,17.95);brazier(17.6,12.6);barrel(30.35,-3.7);sled(21.3,-3.0,.35);logs(35.55,2.6);sign(24.6,2.5,1.1)
snowman(6.2,23.2,2.6,True);snowman(23.9,-18.8,-2.2);snowman(9.75,6.9,.9)
gifts((3.1,0,-4.6),5,.34,1,1.15);gifts((12.1,0,10.35),4,.3,2)
for g in G.values():g.mirror()
bulbs+=[(-x,y,-z,s,c) for x,y,z,s,c in bulbs];wires+=[(-a,b,-c,-d,e,-f) for a,b,c,d,e,f in wires]
# ---- the tree
H,R0=7.1,2.05;ring([(R0*.72*(1-t)+.02,.55+t*(H-.8)) for t in np.linspace(0,1,7)],V(0,0,0),(.012,.022,.012),12);ring([(.14,0),(.12,.8)],V(0,0,0),(.6,.5,.42),8,'bark')
lv=30
for j in range(lv):
    t=j/(lv-1);y=.55+t**.92*(H-.75);r=R0*(1-t)**.9+.10;m=int(8+26*(1-t))
    for i in range(m):
        a=(i+rng.random()*.7)/m*2*np.pi+j*.37;o=V(np.cos(a),0,np.sin(a));L=min(1.25,r*.95)*rng.uniform(.8,1.1)+.12;d=unit(o-UP*(.28+.25*(1-t))*rng.uniform(.6,1.2)+np.cross(UP,o)*rng.uniform(-.25,.25));s=np.cross(UP,o)
        twig(o*max(.02,r-L*.86)+UP*(y+.1),d,unit(s+UP*rng.uniform(-.55,.55)),L,L*.52,o*.75+UP*.7,rng.uniform(.72,1.12)*(.8+.25*t),extra=i%5 in(1,3))
for i in range(330):t=1-np.sqrt(1-(i+.5)/330*.985);y=.55+t**.92*(H-.75);r=(R0*(1-t)**.9+.10)*rng.uniform(.9,1.03);a=i*2.39996;bulb((np.cos(a)*r,y,np.sin(a)*r),.034,RED if i%9==0 else WARM)
for i in range(46):t=1-np.sqrt(1-(i+.5)/46*.93);y=.62+t**.92*(H-.75);r=(R0*(1-t)**.9+.10)*.93;a=i*2.39996+1;ball((np.cos(a)*r,y,np.sin(a)*r),.075,[(.5,.015,.02),(.62,.40,.10),(.55,.53,.48)][i%3],7,5)
for i in range(5):# the star
    a=np.pi/2+i*2*np.pi/5;p=V(np.cos(a)*.34,np.sin(a)*.34,0);l=V(np.cos(a+.628)*.14,np.sin(a+.628)*.14,0);r=V(np.cos(a-.628)*.14,np.sin(a-.628)*.14,0);c=V(0,H+.25,0)
    for s in(-1,1):G['glow'].add([c+p,c+l,c+V(0,0,s*.09)],V(0,0,s),0,(1.8,1.15,.42),[[0,1,2]]);G['glow'].add([c+p,c+r,c+V(0,0,s*.09)],V(0,0,s),0,(1.3,.8,.28),[[0,1,2]])
bulb((0,H+.25,0),.3,GOLD)
r=np.random.default_rng(9)
for i in range(16):a=i/16*6.283;d=1.15+.25*(i%2);s=(r.uniform(.3,.52),r.uniform(.22,.5),r.uniform(.28,.45));gift((np.cos(a)*d*.78,0,np.sin(a)*d*.78),s,*GC[[0,1,0,3,2,0][i%6]],a+r.random())
# ---- file: header, then per mesh int16 position (/512 m), int8 normal, uint16 uv (/4096+8), uint8 colour (/1.75, square root), indices
out=bytearray();meta={'meshes':{}}
def put(a):
    while len(out)%4:out.append(0)
    o=len(out);out.extend(a.tobytes());return o
for k,g in G.items():
    p,n,u,c,i=g.cat();q=np.round(p*512);assert abs(q).max()<32767,k;u=np.round((u+16)*2048);assert len(p)<65536 and u.min()>=0 and u.max()<65536,(k,u.min(),u.max())
    meta['meshes'][k]=dict(v=len(p),i=i.size,p=put(q.astype('<i2')),n=put(np.round(n/np.maximum(1e-9,np.linalg.norm(n,axis=1))[:,None]*127).astype('i1')),u=put(u.astype('<u2')),c=put(np.round(np.sqrt(np.clip(c/1.75,0,1))*255).astype('u1')),t=put(i.astype('<u2').ravel()));print(k,len(p),'verts',i.size//3,'tris')
order=np.random.default_rng(1).permutation(len(bulbs));B=np.array(bulbs)[order];big_=B[:,3]>.06;B=np.r_[B[big_],B[~big_]]# any first part of the list is spread over the whole quay
meta['bulbs']=dict(n=len(B),o=put(np.c_[np.round(B[:,:3]*512),np.round(B[:,3]*1000)*8+B[:,4]].astype('<i2')));meta['wires']=dict(n=len(wires),o=put(np.round(np.array(wires)*512).astype('<i2')))
# the same lights for the baked light (tools/gi326): Harbor's own lamps, a share of the bulbs and every fire and lantern
import math
L=json.load(open(R+'tools/gi326/harbor.lights.json'));C3=[(1,.52,.17),(1,.12,.06),(.2,.9,.3),(1,.7,.3)];small=B[~big_];n=min(1900,len(small));k=len(small)/n
for l in L['lamps']:
    if l['t']=='tube':l.update(c=[1,.6,.28],w=60)
L['sky']=[.10,.135,.20];L['lamps']+=[dict(t='point',g='glow',p=[round(float(v),3) for v in b[:3]],c=C3[int(b[4])],w=round(float(1.5*k*(b[3]/.03)**2),2)) for b in small[:n]]
L['lamps']+=[dict(t='point',g='glow',p=[round(float(v),3) for v in b[:3]],c=C3[int(b[4])],w=round(float(min(160,5200*b[3]**2)),1),r=.06) for b in B[big_]]
L['lamps']+=[dict(t='point',g='glow',p=[s*x,y,s*z],c=[1,.40,.10],w=w,r=.15) for s in(1,-1) for x,y,z,w in((17.6,1.15,12.6,420),(30.35,1.2,-3.7,260),(9,1.75,17.1,60))]
json.dump(L,open(R+'tools/gi326/harborwinter.lights.json','w'))
h=json.dumps(meta,separators=(',',':')).encode();h+=b' '*(-len(h)%4);os.makedirs(R+'assets/models/winter',exist_ok=True)
open(R+'assets/models/winter/harbor_v373.bin','wb').write(struct.pack('<I',len(h))+h+bytes(out));print('bulbs',len(B),'wires',len(wires),'bytes',len(out))
