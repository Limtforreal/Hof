# What makes a wall with holes a house: window surrounds, casements, broken panes, shutters, doors, string courses, cornices, quoins, plinths,
# plaster that has come off, balconies, drainpipes, signs, mansard roofs with dormers and chimneys. All of it wears one sheet (trim.py, made in
# Blender). Nothing here stops anybody, and it has dice of its own, so the solid part of the map stays the same to the centimetre.
import numpy as np,math
import kit
from kit import A,MATS,add,rot
R=np.random.default_rng(423);ALL=[];Z=(0,0)
MATS.update(trim=(1,A(.92,.90,.87),(A(.66,.62,.57),.45,.7),0),ashlar=(.5,A(.80,.77,.72),(A(.55,.52,.48),.4,.9),.9),slate=(.4,A(.80,.84,.90),(A(.6,.6,.62),.5,.8),0))
REG=dict(stone=(0,2,1.2,3.2),soot=(0,2,0,1.2),paint=(2,3,2.2,3.2),iron=(3,3.5,2.7,3.2),glass=(3,3.5,2.2,2.7),zinc=(3.5,4,2.2,3.2),door=(2,2.55,0,2.2),shut=(2.6,3.1,.7,2.2),shutb=(3.15,3.65,.7,2.2),wood=(3.68,3.97,.7,2.2),panel=(2.6,3.3,0,.68),frieze=(3.33,4,0,.68),sign0=(0,2,3.6,4),sign1=(2,4,3.6,4),sign2=(0,2,3.2,3.6),sign3=(2,4,3.2,3.6))
def quad(p,n,reg,tint=1.,fit=False,two=False):
    """four corners (from below left, anticlockwise), the way it faces, and its piece of the sheet: laid on in metres, or fitted"""
    p=np.array(p,float);a=np.linalg.norm(p[1]-p[0]);b=np.linalg.norm(p[3]-p[0]);x0,x1,y0,y1=REG[reg];w,h=x1-x0-.016,y1-y0-.016;uv=np.array([(0,0),(1,0),(1,1),(0,1)],float)
    if not fit:
        turn=(a>b)!=(w>h+.3) and max(a,b)>min(w,h);s,t=(b,a) if turn else (a,b);s,t=min(s,w),min(t,h);o=(R.random()*(w-s),R.random()*(h-t));q=np.array([(0,0),(s,0),(s,t),(0,t)]);uv=(q if not turn else q[[1,2,3,0]])+o
    else:uv=uv*(w,h)
    uv=(uv+(x0+.008,y0+.008))/4;i=[0,1,2,0,2,3];f=np.dot(np.cross(p[1]-p[0],p[2]-p[0]),n)<0;i=i if not f else [0,2,1,0,3,2];add('trim',p[i],tint,None,uv[i].reshape(2,3,2),Z)
    if two:i=i[::-1];add('trim',p[i],tint*np.ones(3)*.7,None,uv[i].reshape(2,3,2),Z)
class Side:
    """one face of a wall: u along it, y up, w out of it"""
    def __init__(s,axis,c,t,side):s.ax,s.c,s.t,s.s=axis,c,t/2,side
    def p(s,u,y,w):o=s.c+s.s*(s.t+w);return (u,y,o) if s.ax=='x' else (o,y,u)
    def d(s,u,y,w):return A(u,y,s.s*w) if s.ax=='x' else A(s.s*w,y,u)
    def box(s,u0,u1,y0,y1,w0,w1,reg,tint=1.,skip='b',fit=False,turn=None):
        """skip: b back, f front, t top, d down, l and r the ends; turn: (u,y,angle) round a point of the wall"""
        def q(c,n,k,fit=False):
            if k in skip:return
            if turn:cu,cy,an=turn;co,si=math.cos(an),math.sin(an);c=[(cu+(u-cu)*co-(y-cy)*si,cy+(u-cu)*si+(y-cy)*co,w) for u,y,w in c];n=(n[0]*co-n[1]*si,n[0]*si+n[1]*co,n[2])
            quad([s.p(*v) for v in c],s.d(*n),reg,tint,fit)
        a,b=(u0,u1) if not fit or (s.ax=='x')==(s.s>0) else (u1,u0) # a sign reads from left to right on every side
        q([(a,y0,w1),(b,y0,w1),(b,y1,w1),(a,y1,w1)],(0,0,1),'f',fit);q([(u0,y0,w0),(u1,y0,w0),(u1,y1,w0),(u0,y1,w0)],(0,0,-1),'b',fit)
        q([(u0,y0,w0),(u0,y0,w1),(u0,y1,w1),(u0,y1,w0)],(-1,0,0),'l');q([(u1,y0,w0),(u1,y0,w1),(u1,y1,w1),(u1,y1,w0)],(1,0,0),'r')
        q([(u0,y1,w0),(u1,y1,w0),(u1,y1,w1),(u0,y1,w1)],(0,1,0),'t');q([(u0,y0,w0),(u1,y0,w0),(u1,y0,w1),(u0,y0,w1)],(0,-1,0),'d')
    def run(s,prof,a,b,y,tint=1.,reg='stone'):
        """a moulding: a profile of (out, up) from below to the top, drawn along the wall"""
        for (w0,y0),(w1,y1) in zip(prof,prof[1:]):quad([s.p(a,y+y0,w0),s.p(b,y+y0,w0),s.p(b,y+y1,w1),s.p(a,y+y1,w1)],s.d(0,-(w1-w0),y1-y0),reg,tint)
        for u,n in((a,-1),(b,1)):
            for i in range(1,len(prof)-1):
                c=[prof[0],prof[i],prof[i+1]];T=A(*[s.p(u,y+q,w) for w,q in c]);f=np.dot(np.cross(T[1]-T[0],T[2]-T[0]),s.d(n,0,0))<0;x=REG[reg];uv=np.array([((x[0]+.1+w)/4,(x[2]+.1+q)/4) for w,q in c]);j=[0,2,1] if f else [0,1,2];add('trim',T[j],tint,None,uv[j][None],Z)
def pieces(a,b,l=(1.1,1.85)):
    while a<b-.05:
        e=min(b,a+R.uniform(*l));e=b if b-e<.3 else e;yield a,e;a=e
BAND=[(0,0),(.07,.02),(.07,.15),(.03,.19),(0,.2)];CROWN=[(0,0),(.05,.03),(.06,.12),(.13,.17),(.15,.25),(.27,.31),(.29,.42),(.20,.46),(0,.5)]
def window(F,u0,u1,lo,hi,k,far,lit=1.):
    """k: the style; far: only ever seen from the street"""
    m=(u0+u1)/2;g=R.uniform(.9,1.08)*lit;s=.05 if k!='A' else .04;jw=.15
    for a,b in((u0-jw,u0),(u1,u1+jw)):F.box(a,b,lo,hi,0,s,'stone',g,'bdt')
    F.box(u0-jw-.05,u1+jw+.05,lo-.12,lo,0,.13,'stone',g*.97)
    if k=='C' and hi-lo>1.3:F.box(u0-jw,u1+jw,hi,hi+.2,0,s,'stone',g,'bd');F.run([(0,0),(.05,.02),(.13,.07),(.15,.13),(0,.17)],u0-jw-.1,u1+jw+.1,hi+.2,g)
    else:F.box(u0-jw-.03,u1+jw+.03,hi,hi+.2,0,s+.015,'stone',g,'b');F.box(m-.1,m+.1,hi-.02,hi+.26,0,s+.06,'stone',g*1.04,'b')
    st=R.random();y0,y1=lo+.01,hi;d0,d1=-.19,-.13;c=g*R.uniform(.75,1.05)
    skip='b' if far else '';bar=lambda a,b,c_,d,w0=d0,w1=d1:F.box(a,b,c_,d,w0,w1,'paint',c,skip+('lr' if b-a>d-c_ else 'td'))
    if st<.86:
        bar(u0,u0+.055,y0,y1);bar(u1-.055,u1,y0,y1);bar(u0,u1,y1-.06,y1);bar(u0,u1,y0,y0+.06)
        whole=far and st<.40
        if whole:quad([F.p(u0,y0,-.165),F.p(u1,y0,-.165),F.p(u1,y1,-.165),F.p(u0,y1,-.165)],F.d(0,0,1),'glass',R.uniform(.5,1.))
        tr=y1-(y1-y0)*.27
        if whole or R.random()<.7:bar(m-.035,m+.035,y0,y1)
        if whole or R.random()<.6:bar(u0,u1,tr-.03,tr+.03)
        for a,b in((u0+.055,m-.035),(m+.035,u1-.055)):
            if whole or R.random()<.45:
                for q in(1,2):
                    y=y0+(tr-y0)*q/3
                    if whole or R.random()<.7:bar(a,b,y-.012,y+.012,-.175,-.145)
            if not whole:
                for _ in range(R.integers(0,3)): # what is left of the panes
                    x,y=(a,b)[R.integers(2)],(y0+.06,tr,y1-.06)[R.integers(3)];dx=(1 if x==a else -1)*R.uniform(.12,b-a);dy=(1 if y<lo+.2 else -1)*R.uniform(.15,.5);T=A(F.p(x,y,-.16),F.p(x+dx,y,-.16),F.p(x+dx*R.uniform(0,.3),y+dy,-.16));o=REG['glass'];uv=(np.array([(0,0),(.3,0),(0,.3)])+(o[0]+.05,o[2]+.05))/4
                    for j in((0,1,2),(0,2,1)):add('trim',T[list(j)],1.5,None,uv[list(j)][None],Z)
def shutters(F,u0,u1,lo,hi,tint):
    w=min(.56,(u1-u0)/2+.02)
    for side in(-1,1):
        r=R.random()
        if r<.22:continue
        a,b=(u0-w-.02,u0-.02) if side<0 else (u1+.02,u1+w+.02);t=tint*R.uniform(.8,1.1);reg='shut' if r<.62 else 'shutb';hang=None if r<.84 else ((b if side<0 else a),hi-.15,side*-R.uniform(.12,.32))
        F.box(a,b,lo-.02,hi+.02,.055,.085,reg,t,'b',True,hang)
def doorway(F,u0,u1,hi,far,tint,k):
    for a,b in((u0-.19,u0),(u1,u1+.19)):F.box(a,b,0,hi,0,.07,'stone',.95,'bdt');F.box(a-.03,b+.03,0,.34,0,.10,'stone',.9,'bd')
    F.box(u0-.22,u1+.22,hi,hi+.22,0,.085,'stone',1.,'b');F.run([(0,0),(.06,.02),(.16,.08),(.18,.15),(0,.20)],u0-.3,u1+.3,hi+.22,1.)
    if k=='A':F.box((u0+u1)/2-.13,(u0+u1)/2+.13,hi-.03,hi+.3,0,.15,'stone',1.05,'b')
    for a,b in((u0,u0+.07),(u1-.07,u1)):F.box(a,b,0,hi,-.24,-.16,'paint',.8*tint,'dt')
    F.box(u0,u1,hi-.07,hi,-.24,-.16,'paint',.8*tint,'lr')
    w=2*F.t;a=u1+.02;l=min(.85,u1-u0-.1) # the leaf stands open against the wall inside
    if R.random()<.7:F.box(a,a+l,.02,hi-.08,-w-.10,-w-.055,'door',tint,'d',True)
def shopfront(F,u0,u1,hi,i,tint):
    for a,b in((u0-.30,u0),(u1,u1+.30)):F.box(a,b,0,hi+.05,0,.10,'door',tint,'bd',False);F.box(a-.03,b+.03,0,.5,0,.13,'door',tint*.9,'bd')
    F.box(u0-.36,u1+.36,hi+.05,hi+.55,0,.14,f'sign{i%4}',.85,'b',True);F.run([(.1,0),(.20,.03),(.26,.12),(.24,.16),(0,.2)],u0-.42,u1+.42,hi+.55,tint,'door')
    F.box(u0,u1,2.15,2.22,-.24,-.16,'door',tint,'lr');F.box((u0+u1)/2-.03,(u0+u1)/2+.03,2.2,hi,-.24,-.16,'door',tint,'dt')
    for a,b in((u0,u0+.06),(u1-.06,u1)):F.box(a,b,0,hi,-.24,-.16,'door',tint,'dt')
def balcony(F,u0,u1,y,far):
    d=.55;a,b=u0-.35,u1+.35;F.box(a,b,y-.13,y,0,d,'stone',.95);F.run([(0,0),(.1,-.0),(.3,.16),(.42,.24)],a+.12,a+.27,y-.37,.9);F.run([(0,0),(.1,-.0),(.3,.16),(.42,.24)],b-.27,b-.12,y-.37,.9)
    for z in(.10,.92):F.box(a+.02,b-.02,y+z,y+z+.03,d-.05,d-.02,'iron',.8,'');[F.box(q,q+.03,y+z,y+z+.03,0,d-.03,'iron',.8,'bf') for q in(a+.02,b-.05)]
    n=int((b-a)/.13)
    for i in range(n+1):
        if R.random()<.93:u=a+.03+(b-a-.08)*i/n;F.box(u,u+.018,y,y+.92,d-.045,d-.027,'iron',.75,'td')
    for q in(a+.02,b-.04):
        for w in(.12,.25,.38):F.box(q,q+.018,y,y+.92,w,w+.018,'iron',.75,'td')
def patch(F,u,y,r,mat,tint,core='brick'):
    """plaster that fell off: the bricks behind it and the thick broken lip round them"""
    n=11;t=np.arange(n)*2*math.pi/n+R.random();q=r*(.62+.55*R.random(n))*(1+.25*np.sin(2*t+R.random()*6));P=lambda s,w:[F.p(u+q[i]*s*math.cos(t[i])*1.15,y+q[i]*s*math.sin(t[i]),w) for i in range(n)]
    a,b,c=P(1.,.006),P(1.0+.012/r,.020),P(1.0+.10/r,.0);o=F.p(u,y,.006);n_=F.d(0,0,1);B=[];L=[];K=[]
    def put(l,*v):v=[A(*x) for x in v];l.append(v if np.dot(np.cross(v[1]-v[0],v[2]-v[0]),n_)>0 else [v[0],v[2],v[1]])
    for i in range(n):
        j=(i+1)%n;put(B,o,a[i],a[j]);put(L,b[i],c[i],c[j]);put(L,b[i],c[j],b[j]);e=[A(*a[i]),A(*a[j]),A(*b[j]),A(*b[i])];m=sum(e)/4-A(*o);v=[(e[0],e[1],e[2]),(e[0],e[2],e[3])];v=v if np.dot(np.cross(e[1]-e[0],e[2]-e[0]),m)<0 else [z[::-1] for z in v];K+=v
    add(core,B,.82,None,None,R.random(2)*7);add(mat,L,tint*1.05,None,None,R.random(2)*7);add(mat,K,tint*.45,None,None,Z)
def brick(c,s=1.,ry=None,m='brick',tint=None,flat=False):
    M=rot(0 if flat else R.uniform(-.5,.5),R.random()*6.28 if ry is None else ry,0 if flat else R.uniform(-.5,.5));v=(kit.CUBE*A(.22,.065,.105)*s)@M.T+A(*c);add(m,v[kit.CF],R.uniform(.55,1.1) if tint is None else tint,None,None,R.random(2)*7)
def wall(axis,c,a0,a1,H,T,full,t,holes,side,k,tint,far,top):
    """the outer face of one wall; k: A plaster over a stone ground floor, B brick with stone bands, C dressed stone, G the church"""
    F=Side(axis,c,t,side);h=lambda u:float(np.interp(u,sorted(T),[T[q] for q in sorted(T)]));stands=lambda a,b,y:min(h(a),h((a+b)/2),h(b))>y;door=[q for q in holes if q[2]<.3];wins=[q for q in holes if q[2]>=.3];mat='plaster' if k=='A' else 'ashlar' if k=='C' else 'brick';shc=A(*[(.95,1,.98),(1.25,1.1,.85),(.8,.95,1.25),(1.3,1.3,1.2)][R.integers(4)])
    for i,(u0,u1,lo,hi,ar) in enumerate(wins):
        if not stands(u0-.1,u1+.1,hi+.15) or ar:continue
        window(F,u0,u1,lo,hi,k,far)
        if k=='A' and R.random()<.62 and not any(d[0]-.75<(u0+u1)/2<d[1]+.75 and lo<2.4 and d[1]-d[0]>.1 for d in door):shutters(F,u0,u1,lo,hi,shc)
        elif lo>3 and R.random()<(.5 if k!='A' else .2):balcony(F,u0,u1,lo-.02 if hi-lo>2 else lo-.13,far)
    for u0,u1,lo,hi,ar in door:
        if ar or not stands(u0-.15,u1+.15,hi+.3):continue
        if far:shopfront(F,u0,u1,hi,R.integers(4),shc)
        else:doorway(F,u0,u1,hi,far,shc,k)
    clear=lambda a,b,y0,y1,m=.0:not any(q[0]-m<b and q[1]+m>a and q[2]-m<y1 and q[3]+m>y0 for q in holes)
    for a,b in pieces(a0,a1): # a stone foot
        for d in sorted(door):
            if d[0]<b and d[1]>a:
                if d[0]-.2-a>.15:F.box(a,d[0]-.2,0,.42,0,.055,'stone',.8,'bd')
                a=d[1]+.2
        if b-a>.12 and h((a+b)/2)>.6:F.box(a,b,0,.42,0,.055,'stone',R.uniform(.7,.88),'bd')
    f=1
    while f*3.3<full-.9: # the band at every floor
        y=f*3.3-.12
        for a,b in pieces(a0,a1):
            if stands(a,b,y+.3) and R.random()<.93 and clear(a,b,y,y+.2,-.06) and not(far and f==1 and any(d[0]-.45<b and d[1]+.45>a for d in door)):F.run(BAND,a,b,y,R.uniform(.88,1.04))
        f+=1
    if full>4: # the cornice, where the wall still reaches it
        for a,b in pieces(a0-.02,a1+.02):
            if stands(a,b,full-.12) and R.random()<.95:
                F.run(CROWN,a,b,full-.42,R.uniform(.9,1.04))
                if k!='B':
                    for u in np.arange(a+.2,b-.1,.42):F.box(u,u+.14,full-.36,full-.20,.05,.20,'stone',.95,'bt')
    if k in 'AB': # cornerstones
        for a,s in((a0,1),(a1,-1)):
            y,i=.44,0
            while y+.3<h(a+s*.2)-.05:
                w=.46 if i%2 else .30;u=sorted((a,a+s*w))
                if clear(u[0],u[1],y,y+.3,.16):F.box(u[0],u[1],y+.006,y+.318,0,.028,'stone',R.uniform(.84,1.06),'bd')
                y+=.33;i+=1
    if k=='A' or k=='C' and R.random()<.5:
        for _ in range(int((a1-a0)*max(1,full/3.3)*.16)+1):
            for _ in range(8):
                u,r=R.uniform(a0+.7,a1-.7),R.uniform(.28,.75);y=(R.uniform(.9,min(full,7))) if R.random()<.5 else R.uniform(3.6,max(3.8,full-.9))
                if k=='A' and 3.0-r<y<3.5+r:continue
                if clear(u-r*1.35,u+r*1.35,y-r*1.25,y+r*1.25,.06) and y-r*1.2>.5 and stands(u-r*1.4,u+r*1.4,y+r*1.35):patch(F,u,y,r,'ashlar' if k=='C' or y<3.3 and far else mat,tint);break
    if R.random()<.75 and full>5: # a drainpipe
        u=(a0+.55,a1-.55)[R.integers(2)];e=h(u)-.3
        if clear(u-.07,u+.07,0,e,.02) and e>3:
            lo=.15 if R.random()<.6 else R.uniform(1.6,3.2);P=[(u+.05*math.cos(g),.085+.05*math.sin(g)) for g in(-.9,.2,1.57,2.94,4.04)]
            for (x0,w0),(x1,w1) in zip(P,P[1:]):quad([F.p(x0,lo,w0),F.p(x1,lo,w1),F.p(x1,e,w1),F.p(x0,e,w0)],F.d((x0+x1)/2-u,0,(w0+w1)/2-.085),'zinc',.8)
            for y in np.arange(lo+.5,e,1.9):F.box(u-.075,u+.075,y,y+.05,0,.15,'iron',.8)
    U=sorted(T) # bricks along the torn edge
    for a,b in zip(U,U[1:]):
        if h((a+b)/2)<full-.15 and h((a+b)/2)>.5:
            for _ in range(R.integers(0,3)):u=R.uniform(a,b);p=F.p(u,h(u)+R.uniform(0,.06),-F.t+R.uniform(-.5,.5)*F.t*1.6);brick(p,R.uniform(.9,1.5),0 if axis=='x' else 1.57,'brick' if k!='C' else 'stone',None,True)
def lot(z,s,x0,x1,full,top,tint,k,deep=5.2):
    """what stands behind a street front: party walls, the floors, a mansard roof of slate with dormers, and chimneys"""
    keep,kit.rng=kit.rng,R;F=Side('x',z,.5,-s);h=lambda u:float(np.interp(u,[a for a,_ in top],[b for _,b in top]));S=[];W=[];n=max(4,round((x1-x0)/.9));e=[0]*(n+1);bays=max(1,int((x1-x0)/2.4));bw=(x1-x0)/bays
    for i in range(n+1):u=x0+(x1-x0)*i/n;e[i]=1. if h(u)>full-.1 else max(0,1-(full-h(u))*.55)
    for i in range(1,n):
        if e[i]==1 and R.random()<.25:e[i]=R.uniform(.45,.9)
    P=lambda u,v:F.p(u,full+.08+2.15*v,-.05-.85*v);Q=lambda u,v:F.p(u,full+2.23+1.0*v,-.9-(deep*.5-.9)*v)
    def sl(f,i,va,vb,tint=1.):
        u0,u1=x0+(x1-x0)*i/n,x0+(x1-x0)*(i+1)/n;q=[A(*f(u0,0)),A(*f(u1,0)),A(*f(u1,vb)),A(*f(u0,va))];T=[(q[0],q[1],q[2]),(q[0],q[2],q[3])];T=T if np.cross(q[1]-q[0],q[2]-q[0])[1]>0 else [t[::-1] for t in T];m=((x1-x0)/n);L=lambda p:((A(*p)-A(*f(x0,0)))[0]*.4,np.linalg.norm((A(*p)-A(*f(p[0],0))))*.4)
        add('slate',T,tint,None,np.array([[L(p) for p in t] for t in T]),Z)
    dorm=[x0+bw*(i+.5) for i in range(bays)]
    for i in range(n):
        if min(e[i],e[i+1])>.05:sl(P,i,e[i],e[i+1])
        if min(e[i],e[i+1])>.93 and R.random()<.8:sl(Q,i,R.uniform(.5,1),R.uniform(.5,1),.95)
        u=x0+(x1-x0)*i/n;v=min(1.1,e[i]+.25)
        if h(u)>full-.25:kit.beam('char',F.p(u,full,-.15),F.p(u,full+2.15*v,-.15-.85*v),.13)
    for c in dorm:
        i=min(n-1,int((c-x0)/(x1-x0)*n))
        if min(e[max(0,i-1):i+3])<.95 or R.random()<.2:continue
        y=full+.35;F.box(c-.62,c-.42,y,y+1.35,-.95,.02,'paint',.85,'bd');F.box(c+.42,c+.62,y,y+1.35,-.95,.02,'paint',.85,'bd');F.box(c-.66,c+.66,y-.1,y,-.5,.07,'stone',.9);window(F,c-.42,c+.42,y+.02,y+1.25,'D',True,.9)
        F.run([(0,0),(.10,.03),(.14,.12),(0,.16)],c-.72,c+.72,y+1.33,.95)
        for g in(-1,1):quad([F.p(c+g*.76,y+1.42,.12),F.p(c,y+1.95,.12),F.p(c,y+1.95,-1.2),F.p(c+g*.76,y+1.42,-1.0)],F.d(g*.5,1,0),'zinc',.9,two=True)
        T=A(F.p(c-.72,y+1.45,.03),F.p(c+.72,y+1.45,.03),F.p(c,y+1.93,.03));T=T if np.dot(np.cross(T[1]-T[0],T[2]-T[0]),F.d(0,0,1))>0 else T[[0,2,1]];o=REG['stone'];add('trim',T,.95,None,(np.array([[(0,0),(1.4,0),(.7,.5)]])+(.2,1.4))/4,Z)
    back=lambda w:F.p(0,0,-w)[2]
    for x,lo in((x0,h(x0)),(x1,h(x1))): # party walls, higher than the roof, with the chimneys on them
        g=full+2.9 if lo>full-.3 else lo;zz=sorted((z,back(deep)));y0,y1=(g,g*R.uniform(.45,.8)) if s>0 else (g*R.uniform(.45,.8),g);kit.wall('brick','z',x-.01 if x==x0 else x+.01,zz[0],zz[1],[(zz[0],y0),(sum(zz)/2,g*.97 if g>6 else g*.8),(zz[1],y1)],.36,col=None,core='brick',tint=.72,rag=.5)
        if lo>full-.3:
            w0=-R.uniform(1.2,2.0);H=full+R.uniform(3.6,4.3);a,b=x-.38,x+.38;q=[F.p(a,0,w0),F.p(b,0,w0-1.3)];zs=sorted((q[0][2],q[1][2]))
            T=(kit.CUBE*A(.72,H-full-.8,1.3)+A(x,(H+full+.8)/2,sum(zs)/2))[kit.CF[2:]];add('brick',T,.8,None,None,R.random(2)*7);F.box(a-.05,b+.05,H,H+.16,w0-1.38,w0+.08,'stone',.9,'')
            for i in range(3):kit.beam('tiles',(x,H+.1,zs[0]+.25+i*.4),(x,H+.1+R.uniform(.35,.6),zs[0]+.25+i*.4),.24,6,A(1.1,.8,.65),.19)
    fl=1
    while fl*3.3<full-1: # the floors, broken off
        i=x0
        while i<x1-.2:
            j=min(x1,i+1.5);w=deep*R.uniform(.25,.95) if h(i)>fl*3.3+.4 else deep*R.uniform(.0,.4)
            if w>.5:q=sorted((F.p(0,0,-.5)[2],F.p(0,0,-.5-w)[2]));T=(kit.CUBE*A(j-i,.26,q[1]-q[0])+A((i+j)/2,fl*3.3-.14,sum(q)/2))[kit.CF];add('conc',T,.55,None,None,R.random(2)*7)
            i=j
        fl+=1
    kit.rng=keep
def all():
    for a in ALL:gothic(*a[1:]) if a[0]=='G' else wall(*a)
def gothic(axis,c,T,full,t,holes):
    """the church: moulded arches round every opening, stone tracery in the windows, courses along the walls"""
    U=sorted(T);h=lambda u:float(np.interp(u,U,[T[q] for q in U]));a0,a1=U[0],U[-1]
    def line(H,e=0.,k=9):
        u0,u1,lo,hi,ar=H;w=u1-u0;m=(u0+u1)/2;P=[]
        for i in range(k+1):
            q=i/k
            if ar=='o':P.append((m-(w/2+e)*math.cos(2*math.pi*q),(lo+hi)/2+((hi-lo)/2+e)*math.sin(2*math.pi*q)));continue
            d=1-abs(2*q-1);y=w/2*math.sqrt(max(0,1-(1-d)**2)) if ar=='r' else w*.8*math.sqrt(max(0,1-(1-d)**2))**1.15
            base=hi-(w/2 if ar=='r' else w*.8);P.append((m+(q-.5)*(w+2*e),base+y*(1+e*1.7/w)))
        return P if ar=='o' else [(u0-e,max(0,lo)),*P,(u1+e,max(0,lo))]
    def bar(F,P,r,w0,w1,tint,gone=0.,closed=False):
        for p,q in zip(P,P[1:]):
            if R.random()<gone or max(p[1],q[1])+.05>min(h(p[0]),h(q[0])):continue
            d=A(q[0]-p[0],q[1]-p[1]);l=np.linalg.norm(d)
            if l<.02:continue
            d/=l;n=A(-d[1],d[0]);a,b=A(*p)-d*r*.5,A(*q)+d*r*.5;C=[a-n*r,b-n*r,b+n*r,a+n*r];fd=lambda x,y,w:F.d(x,y,w)
            quad([F.p(*v,w1) for v in C],fd(0,0,1),'stone',tint);quad([F.p(*v,w0) for v in C],fd(0,0,-1),'stone',tint*.9)
            for i,j,g in((3,2,1),(0,1,-1)):quad([F.p(*C[i],w0),F.p(*C[j],w0),F.p(*C[j],w1),F.p(*C[i],w1)],fd(n[0]*g,n[1]*g,0),'stone',tint*.95)
    for s in(1,-1):
        F=Side(axis,c,t,s)
        for H in holes:
            if not H[4]:continue
            g=R.uniform(.92,1.05);k=18 if H[4]=='o' else 10
            for e0,e1,w in((0,.15,.06),(.15,.27,.13)):
                P,Q=line(H,e0,k),line(H,e1,k)
                for a,b,c_,d in zip(P,P[1:],Q[1:],Q):
                    if max(c_[1],d[1])+.06>min(h(c_[0]),h(d[0])) or abs(a[0]-b[0])+abs(a[1]-b[1])<.01:continue
                    quad([F.p(*a,w),F.p(*b,w),F.p(*c_,w),F.p(*d,w)],F.d(0,0,1),'stone',g);n=A(d[0]-a[0],d[1]-a[1])
                    quad([F.p(*d,0),F.p(*c_,0),F.p(*c_,w),F.p(*d,w)],F.d(n[0],n[1],0),'stone',g);quad([F.p(*a,0),F.p(*b,0),F.p(*b,w),F.p(*a,w)],F.d(-n[0],-n[1],0),'stone',g*.9)
            if H[2]>.3 and H[4]!='o':F.box(H[0]-.3,H[1]+.3,H[2]-.18,H[2],0,.2,'stone',g,'b')
        y=1.15 # the courses
        for y in(1.15,4.35,8.5):
            for a,b in pieces(a0,a1):
                if min(h(a),h((a+b)/2),h(b))>y+.35 and not any(q[0]-.3<b and q[1]+.3>a and q[2]-.3<y+.2 and q[3]+.3>y for q in holes):F.run(BAND,a,b,y,R.uniform(.9,1.05))
        if full>4:
            for a,b in pieces(a0,a1):
                if min(h(a),h((a+b)/2),h(b))>full-.45:F.run(CROWN,a,b,full-.5,1.)
    F=Side(axis,c,0,1);pane(F,c,holes,h)
    for H in holes: # tracery
        u0,u1,lo,hi,ar=H;m=(u0+u1)/2;w=u1-u0
        if lo<.3 or ar not in('g','o'):continue
        loss=R.choice([.08,.3,.6]);ring=lambda x,y,r_,n=12:[(x+r_*math.cos(2*math.pi*i/n),y+r_*math.sin(2*math.pi*i/n)) for i in range(n+1)]
        if ar=='o':
            y,r_=(lo+hi)/2,w/2;bar(F,ring(m,y,r_*.34),.045,-.07,.07,1.,loss*.5)
            for i in range(8):q=i*math.pi/4;bar(F,[(m+r_*.34*math.cos(q),y+r_*.34*math.sin(q)),(m+r_*.66*math.cos(q),y+r_*.66*math.sin(q)),(m+r_*1.02*math.cos(q),y+r_*1.02*math.sin(q))],.035,-.07,.07,1.,loss)
            continue
        sp=hi-w*.8;ys=[lo+(sp-.1-lo)*i/4 for i in range(5)];bar(F,[(m,y) for y in ys],.05,-.08,.08,1.,loss*.5)
        for a,b in((u0,m),(m,u1)):bar(F,line((a,b,sp-.1,sp+w*.32,'g'),0,8)[1:-1],.035,-.07,.07,1.,loss)
        bar(F,ring(m,sp+w*.47,w*.17,10),.035,-.07,.07,1.,loss)
# ---------------------------------------------------------------- rubble and pavements
def lump(m,c,s,M,tint,skip=()):
    """a broken block: no two corners alike"""
    v=(kit.CUBE*A(*s)*(1+(R.random((8,3))-.5)*.34))@M.T+A(*c);add(m,v[kit.CF],tint,None,None,R.random(2)*7)
turn=lambda a=.5:rot(R.normal(0,a),R.random()*6.28,R.normal(0,a))
def bit(x,y,z,s,m):
    if m in('brick','debris') and s<.3:brick((x,y+.03,z),R.uniform(.9,1.3),None,'brick',None,R.random()<.6)
    elif m=='beam':lump('beam',(x,y+.03,z),(s*3,.05,.09),rot(0,R.random()*6.28,0),.7)
    else:lump('conc' if m=='debris' else m,(x,y+s*.2,z),(s*1.5,s*.55,s),turn(.25),R.uniform(.55,1.))
def rubble(x,z,r,rz,h,n,m,base):
    """a fallen wall: dust and crumbs in an uneven mound, pieces of wall and floor on it, loose bricks, a timber or two"""
    S,K=18,5;a=np.linspace(0,2*math.pi,S+1)[:S]+R.random();q=.82+.3*R.random(S);q=(q+np.roll(q,1))/2;n3=R.random((K+1,S));P=np.zeros((K+1,S,3))
    for k in range(K+1):
        f=k/K;y=h*(1-f**1.5)*(.72+.56*n3[k])*(1 if k<K else 0)-.02*(k==K);w=q*f*(1+.10*(n3[k]-.5) if k<K else 1);P[k]=np.stack([x+r*w*np.cos(a),y,z+rz*w*np.sin(a)],1)
    P[0]=(x,h*.95,z);T=[];N=[];G=np.zeros_like(P)
    for k in range(K):
        for i in range(S):
            j=(i+1)%S
            for t in(((k,i),(k+1,j),(k+1,i)),((k,i),(k,j),(k+1,j)))[:1 if k==0 else 2]:
                v=A(*[P[c] for c in t]);g=np.cross(v[1]-v[0],v[2]-v[0])
                if g[1]<0:t=(t[0],t[2],t[1]);v=v[[0,2,1]];g=-g
                T.append(v);N.append(t)
                for c in t:G[c]+=g
    G[0]=G[0].sum(0);G/=np.maximum(np.linalg.norm(G,axis=2,keepdims=True),1e-9);add(base,T,R.uniform(.8,.95),np.array([[G[c] for c in t] for t in N]),None,R.random(2)*7)
    at=lambda f,t:(x+r*f*math.cos(t),h*max(0,1-f**1.5)*.9,z+rz*f*math.sin(t));stone='stone' in m;main='stone' if stone else 'brick'
    for i in range(max(3,n//4)): # big pieces
        f,t=R.random()**.7*.95,R.random()*6.28;c=at(f,t);s=R.uniform(.35,.85)*min(1.2,.55+r*.3);k=R.random()
        if k<.5:M=turn(.45);lump(main,(c[0],c[1]+.06,c[2]),(s*1.3,.3*min(1,s+.3),s*.8),M,R.uniform(.7,1.))
        else:lump('conc',(c[0],c[1]+.05,c[2]),(s*1.5,.15,s),turn(.5),R.uniform(.6,.9))
    for i in range(int(n*(1.1 if stone else 2.2))+6):
        f,t=R.random()**.6*1.22,R.random()*6.28;c=at(f,t);c=(c[0],c[1]+.035,c[2])
        if stone and R.random()<.7:s=R.uniform(.12,.34);lump('stone',c,(s*1.3,s*.8,s),turn(.6),R.uniform(.6,1.))
        else:brick(c,R.uniform(.9,1.35),None,'brick' if 'brick' in m or 'debris' in m else main,R.uniform(.6,1.15))
    for _ in range(R.integers(0,3) if r>1.2 else 0):
        t=R.random()*6.28;c=at(.35,t);d=A(math.cos(t+.8),R.uniform(.05,.55),math.sin(t+.8))*R.uniform(.8,1.5);keep,kit.rng=kit.rng,R;kit.beam('char',A(*c)-d*.5,A(*c)+d,R.uniform(.09,.16),tint=1.6);kit.rng=keep
def pavements(objects):
    """flagstones and a kerb along the three streets; three centimetres high, so they are walked over like the cobbles they lie on"""
    lie=lambda x,z:any(abs(x-o[0])<o[2]/2+.1 and abs(z-o[1])<o[3]/2+.1 and o[6]<.05 and o[4]>.5 for o in objects)
    for x0,x1,z,s,w in((-24,-5.4,-5.0,1,1.15),(-24,-5.4,5.0,-1,1.15),(5.6,19.6,-7.0,1,1.5),(5.6,19.6,7.0,-1,1.5),(-24,-5.4,-23.75,1,1.5),(5.6,22,-23.75,1,1.5),(-24,-5.4,23.75,-1,1.5),(5.6,22,23.75,-1,1.5)):
        x=x0
        while x<x1:
            l=R.uniform(.62,1.0)
            for a,b in((0,w*.5),(w*.5,w)):
                c=(x+l/2,.008,z+s*(a+b)/2)
                if R.random()<.14 or lie(c[0],c[2]):continue
                t=R.normal(0,.012,2);v=(kit.CUBE*A(l-.025,.05,b-a-.025))@rot(t[0],R.normal(0,.01),t[1]).T+A(*c)+A(0,R.uniform(-.008,.004),0);o=(R.uniform(.02,.9),R.uniform(1.25,2.3))
                T=v[kit.CF[2:]];uv=(np.abs(T-v.min(0))[...,[0,2]]+np.abs(T-v.min(0))[...,[1]]+o)/4;add('trim',T,R.uniform(.55,.78),None,uv,Z)
            if R.random()<.94:
                c=z+s*(w+.09);v=(kit.CUBE*A(l-.02,.09,.17))@rot(R.normal(0,.02),R.normal(0,.015),0).T+A(x+l/2,.01,c);T=v[kit.CF[2:]]
                if not lie(x+l/2,c):uv=(np.abs(T-v.min(0))[...,[0,2]]+np.abs(T-v.min(0))[...,[1]]+(R.uniform(.02,.9),R.uniform(1.25,2.3)))/4;add('trim',T,R.uniform(.6,.85),None,uv,Z)
            x+=l
NW=[0]
def pane(F,c,holes,h):
    """stained glass (glass.py) that the fires inside light up, and the colours it throws on the ground outside"""
    for u0,u1,lo,hi,ar in holes:
        if ar not in('g','o') or lo<.3:continue
        rose=ar=='o';NW[0]+=1;k=NW[0];n=6;a0,b0=(3,(k%2)*.5) if rose else (k%3,0);H=.5 if rose else 1.;flip=k%4>1
        for i in range(n):
            a,b=u0+(u1-u0)*i/n,u0+(u1-u0)*(i+1)/n;ya,yb=min(hi,h(a)-.12),min(hi,h(b)-.12)
            if min(ya,yb)<lo+.3:continue
            uv=lambda x,y:((a0+.004+.992*((1-(x-u0)/(u1-u0)) if flip else (x-u0)/(u1-u0)))/4,b0+H*(y-lo)/(hi-lo));P=[(a,lo),(b,lo),(b,yb),(a,ya)];V=A(*[F.p(x,y,.03) for x,y in P]);U=A(*[uv(x,y) for x,y in P])
            add('glass',A(V[[0,1,2]],V[[0,2,3]]),1.,None,A(U[[0,1,2]],U[[0,2,3]]),Z)
        if not rose and lo<3 and min(h(u0),h(u1))>lo+1: # the floor of light it throws outside, wider with the distance
            m,w=(u0+u1)/2,(u1-u0)/2;q=lambda x,o:F.p(m+x,.055,o);V=A(q(-w*1.1,lo*.9),q(w*1.1,lo*.9),q(w*1.7,hi*.95),q(-w*1.7,hi*.95));x0,x1=((a0+1)/4,a0/4) if flip else (a0/4,(a0+1)/4);U=A((x0,.01),(x1,.01),(x1,.99),(x0,.99));i=[0,1,2,0,2,3]
            add('glasslight',V[i].reshape(2,3,3),1.,None,U[i].reshape(2,3,2),Z)
