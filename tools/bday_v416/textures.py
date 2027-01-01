# python textures.py <folder with <key>_Diffuse|nor_gl|arm .jpg and <key>_Displacement.png from polyhaven.com, 8K, CC0> <folder of build.py's map.json and touch.json> [ground] [key ...]
# The surfaces of the B-Day map into assets/textures/bday423, all from 8K scans: 512 px for weak devices, 1k/ for strong phones (packed by tools/ktx2),
# 2k/ for strong computers, and detail/: a piece of the scan at its full 8K grain, laid over the others up close. Depth comes from the 16-bit scan.
import numpy as np,sys,os,json,math
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None
W,M=sys.argv[1:3];D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday423/';[os.makedirs(D+d,exist_ok=True) for d in('2k','1k','detail')]
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055);im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
# key: how much of its colour stays, how bright it ends up on average (linear), tint, roughness added, the big size
S=dict(stucco=(.55,.30,(1,.97,.91),.0,2048),ashlar=(.6,.25,(1,.97,.92),.0,2048),slate=(.5,.055,(.93,.97,1.06),-.12,2048),bricks=(.62,.085,(1,.95,.90),.0,2048),masonry=(.55,.21,(1,.96,.88),.02,2048),conc=(.45,.16,(1,.99,.96),-.05,2048),setts=(.5,.13,(.99,.99,1.01),-.25,2048),mud=(.75,.055,(1,.96,.90),-.12,2048),sand=(.6,.15,(1,.95,.86),-.08,2048),
 debris=(.6,.17,(1,.97,.93),0,2048),rooftiles=(.6,.07,(1,.93,.88),0,2048),steel=(.55,.085,(.96,.98,.96),-.05,2048),planks=(.6,.10,(1,.96,.91),0,2048),beam=(.55,.12,(1,.96,.91),0,1024))
DETAIL=("stucco","ashlar","bricks","masonry","conc","setts","mud","sand","beam")
def box(a,s):k=a.shape[0]//s;return a.reshape(s,k,s,k,-1).mean((1,3))
def rd(k,p,mode='RGB'):f=f'{W}/{k}_{p}.'+('png' if p=='Displacement' else 'jpg');i=Image.open(f);i=i.convert(mode) if mode else i;return np.asarray(i if i.size==(8192,8192) else i.resize((8192,8192),Image.BOX))
for k,(sat,mean,tint,rough,big) in S.items():
    if len(sys.argv)>3 and k not in sys.argv[3:]:continue
    a=lin(np.arange(256)/255.).astype(np.float32)[rd(k,'Diffuse')];n=rd(k,'nor_gl').astype(np.float32)/127.5-1;o=rd(k,'arm').astype(np.float32)/255;h=rd(k,'Displacement',None).astype(np.float32);h=h[...,0] if h.ndim>2 else h
    N=a.shape[0];lo,hi=np.percentile(h[::7,::7],(.3,99.7));h=np.clip((h-lo)/(hi-lo),0,1);g=a@np.array([.2126,.7152,.0722],np.float32);gain=mean/g.mean();a=(g[...,None]+(a-g[...,None])*sat)*gain*np.array(tint,np.float32)
    knee=.62;a=np.where(a>knee,knee+(1-knee)*np.tanh((a-knee)/(1-knee)),a) # bright scans keep their lights
    for s in(512,1024,big):
        c=box(a,s);q=box(n,s);l=np.linalg.norm(q,axis=2,keepdims=True);w=box(o,s);r=np.clip(w[...,1]+rough,.1,1)
        w[...,1]=np.clip((r**4+.6*np.clip((1-l[...,0])/np.maximum(l[...,0],.3),0,.25))**.25,.1,1) # the grain too small for this size lives on as roughness
        q=q/np.maximum(l,1e-6);c,w,q,d=im(srgb(c)),im(w),im(q*.5+.5),im(box(h[...,None],s)[...,0])
        if s==512:c.save(D+k+'_512.jpg',quality=86);w.save(D+k+'_orm_512.jpg',quality=76);q.save(D+k+'_n_512.jpg',quality=84)
        if s==1024:e=q.copy();e.putalpha(d);[x.save(D+f'1k/{k}{t}.webp',quality=z,method=6,**m) for x,t,z,m in((c,'',90,{}),(w,'_orm',75,{}),(e,'_n',90,dict(alpha_quality=80,exact=True)))]
        if s==big:q.putalpha(d);c.save(D+f'2k/{k}.webp',quality=84,method=6);w.save(D+f'2k/{k}_orm.webp',quality=66,method=6);q.save(D+f'2k/{k}_n.webp',quality=82,alpha_quality=75,exact=True,method=6)
    if k not in DETAIL:continue
    # the full grain: 1024 px of the scan as they are, without what the small pictures already show, its edges woven into each other
    m,t=1024,160;best=None
    for y in range(0,N-m-t,1024): # the piece with the most even light and the liveliest grain
        for x in range(0,N-m-t,1024):
            z=g[y:y+m+t:4,x:x+m+t:4];b=nd.gaussian_filter(z,24);v=(z-b).std()/b.mean()-3*b.std()/b.mean()
            if best is None or v>best[0]:best=(v,y,x)
    _,y,x=best;cut=np.s_[y:y+m+t,x:x+m+t];L=np.log(np.maximum(g[cut],.002));L=L-nd.gaussian_filter(L,12);V=n[cut];V=V[...,:2]-np.stack([nd.gaussian_filter(V[...,i],7) for i in(0,1)],2);Q=o[cut][...,1];Q=Q-nd.gaussian_filter(Q,12)
    P=np.dstack([L*1.1,V*1.6,Q]);f=np.linspace(0,1,t)*math.pi/2;u,v=np.sin(f)[:,None,None],np.cos(f)[:,None,None];T=P[:m].copy();T[:t]=P[:t]*u+P[m:m+t]*v;P=np.swapaxes(T,0,1);T=P[:m].copy();T[:t]=P[:t]*u+P[m:m+t]*v;P=np.swapaxes(T,0,1);P-=P.mean((0,1))
    e=np.stack([nd.gaussian_filter(P[...,i]**2,40,mode='wrap') for i in range(4)],2)**.5;P*=np.minimum(1,.8*np.median(e,(0,1))/np.maximum(e,1e-5)) # joints and big cracks would repeat all over the wall: no louder than the grain
    im(np.dstack([.5+np.clip(P[...,0]*.5,-.42,.42),.5+P[...,2]*.5,.5+P[...,3]*.5,.5+P[...,1]*.5])).save(D+f'detail/{k}.webp',quality=82,alpha_quality=82,exact=True,method=6)
    print(k,N,'mean',srgb(a.mean((0,1))).round(2),'detail at',best[1:],flush=True)
# --- a sandbag's own picture: hessian (cloth scan, 0.27 m), the folds a full sack has towards its tied ends, the seam, stains. u along the bag, v round it
if len(sys.argv)<4 or 'sandbag' in sys.argv[3:]:
    n=1024;r=np.random.default_rng(5);fit=lambda i:np.tile(np.asarray(i.resize((n//2,n//3+1),Image.LANCZOS),np.float32),(3,2)+(1,)*(i.mode=='RGB'))[:n,:n]/255
    O=lambda p:Image.open(f'{W}/cloth_{p}.jpg').convert('RGB');a=lin(fit(O('Diffuse')));q=fit(O('nor_gl'))*2-1;ao=fit(O('arm'))
    v,u=np.mgrid[:n,:n]/n;e=np.minimum(u,1-u);H=np.zeros((n,n));blob=lambda s:nd.gaussian_filter(r.standard_normal((n,n)),s,mode='wrap')
    w=blob(40);w/=w.std()
    for k in range(9):f=r.integers(7,19);H+=np.sin(2*np.pi*(f*v+r.random())+w*1.1*(.3+e*2))*np.exp(-e/r.uniform(.05,.16))*r.uniform(.5,1)
    H=H/H.std()*.0035;b=blob(70);H+=b/b.std()*.006*np.clip(e*5,0,1);b=blob(18);H+=b/b.std()*.0016;c=np.abs(v-.27)*.95;H-=.005*np.exp(-(c/.006)**2);H+=.002*np.exp(-((c-.014)/.006)**2)*(.6+.4*np.sin(u*2*np.pi*46))
    gy,gx=np.gradient(H);N_=np.dstack([-gx*n/.64*1.2,gy*n/.95*1.2,np.ones((n,n))]);N_=np.dstack([N_[...,0]+q[...,0]*.8,N_[...,1]+q[...,1]*.8,q[...,2]]);N_/=np.linalg.norm(N_,axis=2,keepdims=True)
    cav=np.clip((H-nd.gaussian_filter(H,14,mode='wrap'))/.0045,-1,1);b=blob(60);b=np.clip(b/b.std()*.5+.5,0,1);g=a@np.array([.2126,.7152,.0722]);a=(g[...,None]+(a-g[...,None])*.55)*(.155/g.mean())*(1+.42*cav)[...,None]*(1-.45*b)[...,None]*np.array([1,.96,.84])
    ao[...,0]*=np.clip(1+.5*cav,.3,1);ao[...,1]=np.clip(ao[...,1]-.12*b,.4,1);ao[...,2]=0
    for s,d in((512,D),(1024,D+'1k/'),(1024,D+'2k/')):
        z=lambda i:im(i).resize((s,s),Image.LANCZOS);c=z(srgb(a));m=z(ao);l=z(N_*.5+.5)
        if s==512:c.save(d+'sandbag_512.jpg',quality=86);m.save(d+'sandbag_orm_512.jpg',quality=76);l.save(d+'sandbag_n_512.jpg',quality=84)
        else:l.putalpha(im((H-H.min())/(H.max()-H.min())));c.save(d+'sandbag.webp',quality=88,method=6);m.save(d+'sandbag_orm.webp',quality=70,method=6);l.save(d+'sandbag_n.webp',quality=84,alpha_quality=70,exact=True,method=6)
    print('sandbag')
if len(sys.argv)>3 and 'ground' not in sys.argv[3:]:sys.exit()
# --- the ground map: craters, ruts, soot, dust round the rubble and wet sand, over the whole 76 x 64 m, as a share of the tiled picture ---
H,Wd=1280,1520;ys=np.linspace(-32,32,H);xs=np.linspace(-38,38,Wd);X,Y=np.meshgrid(xs,ys);r=np.random.default_rng(3);px=Wd/76
def noise(f,k):q=np.random.default_rng(k).random((int(64*f)+3,int(76*f)+3));return nd.map_coordinates(q,[(Y+32)*f+1,(X+38)*f+1],order=3,mode='nearest')
f=noise(.12,1)*.5+noise(.35,2)*.3+noise(1.1,3)*.2;m=np.ones((H,Wd,3))*(.74+.52*(f-.5))[...,None];mud=np.clip((f-.47)*3.2,0,1)*.75;h=(noise(.5,4)-.5)*.10+(noise(2,5)-.5)*.045+(noise(6,6)-.5)*.02
damp=np.clip((noise(.09,7)-.52)*5,0,1)*np.clip((noise(.6,8)-.3)*3,0,1);m*=(1-.38*damp)[...,None]*np.array([1,1,1.01])
for c,w in((-20.,.0),(0,0),(20,0)): # wheel ruts down the three lanes
    q=c+.9*np.sin(X*.11+c);k=(abs(X)>4.4)&(X>-25)&(X<36);lane=np.exp(-((Y-q)/2.6)**2);m*=(1+.10*lane*k)[...,None];mud=np.maximum(mud,.62*np.exp(-((Y-q)/1.9)**2)*k*np.clip(noise(.5,int(60+c))*1.9-.25,0,1))
    for o in(-.85,.85):
        t=np.exp(-((Y-q-o-(noise(.3,int(20+c))-.5)*.5)/.16)**2)*np.clip((noise(.4,int(41+o*2))-.25)*3,0,1)*k*np.where(X>22,1.6,1);h-=.05*t;mud=np.maximum(mud,.85*t);m*=(1-.22*t)[...,None]
wet=np.clip((-31.2-X+(noise(.35,9)-.5)*2.2)/2.4,0,1);m*=(1-.42*wet)[...,None];h*=1-.8*wet # the sand the waves reach
for a,b in((-34.2,.55),(-33.1,.3)):l=np.exp(-((X-a-(noise(.22,int(-a*10))-.5)*1.4)/.10)**2)*np.clip((noise(.8,int(-a*7))-.35)*3,0,1);m+=(l*b)[...,None]*np.array([.55,.57,.6])
for x in(-25.1,22.4):m*=(1-.35*np.exp(-((X-x)/.5)**2))[...,None]
for x in(-4.3,4.3):m*=(1-.30*np.exp(-((X-x)/.35)**2))[...,None]
for t in json.load(open(M+'/touch.json')):
    k,x,z,s=t;d=np.hypot(X-x,Y-z)/s*(1+.35*(f-.5));w=np.clip(1-d,0,1)
    if k=='dust':m*=(1+.34*(w**.8)[...,None]*np.array([1.05,.98,.9]))
    else:m*=(1-.72*w**1.2)[...,None]
    mud=np.maximum(mud,np.clip(w*2.2,0,1)*(.8 if k=='dust' else .35))
J=json.load(open(M+'/map.json'))
for d in J['decals']:
    if d[0]!='crater':continue
    _,x,_,zz,w,*_=d;R=w*.5;t=np.arctan2(Y-zz,X-x);u=np.hypot(X-x,Y-zz)/R*(1+.05*np.sin(t*2+x)+.04*np.sin(t*5+zz)+.03*np.sin(t*13));mud=np.maximum(mud,np.clip((1.75-u)*1.6,0,1));h+=.30*np.exp(-((u-.95)/.22)**2)-.55*np.clip(1-(u/.8)**2,0,1);m*=(1-.55*np.exp(-(u/.75)**2)*(1+.12*np.sin(t*9+3*np.sin(t*4))))[...,None];m*=(1+.14*np.exp(-((u-1)/.2)**2))[...,None]
occ=np.zeros((H,Wd)) # contact shade beside everything solid that stands on the ground
for x,z,w,d,hh,k,y in J['objects']:
    if y<.05 and hh>.5:occ[max(0,int((z-d/2+32)*H/64)):int((z+d/2+32)*H/64)+1,max(0,int((x-w/2+38)*px)):int((x+w/2+38)*px)+1]=1
m*=(1-.55*np.clip(nd.gaussian_filter(occ,px*.35),0,1)-.18*np.clip(nd.gaussian_filter(occ,px*1.1),0,1))[...,None]
gy,gx=np.gradient(h,64/H,76/Wd);sun=np.array([.30,.62,-.72]);sun/=np.linalg.norm(sun);nz=1/np.sqrt(gx**2+gy**2+1);m*=(.35+.65*np.clip((-gx*sun[0]+sun[1]-gy*sun[2])*nz/sun[1],0,1.9))[...,None]
top=np.percentile(m,99.5);print('ground scale',top,'mean',m.mean((0,1)));
# In alpha: how far mud and dust have covered the setts (to .8), and above that the water standing in the lowest places.
for z in(3.75,-3.75,5.4,-5.4,22.1,-22.1):mud=np.maximum(mud,.55*np.exp(-((Y-z)/.28)**2)*np.clip(noise(.6,int(abs(z)*9))*2-.4,0,1)) # the gutters
mud=np.maximum(mud,np.clip((X-19.6)/2.4,0,1)*(.6+.5*f));mud=np.maximum(mud,np.clip((-22.6-X)/2.2,0,1)*(.5+.6*f));mud*=np.where(abs(X)<4.6,.35,1)
low=nd.gaussian_filter(h,px*.22);pud=np.clip((noise(.33,71)*.62+noise(.9,72)*.38-.60-low*1.6)*9,0,1)*np.clip((mud-.12)*4,0,1)*(1-np.clip(nd.gaussian_filter(occ,px*.3)*2,0,1))*(X<22)*(abs(X)>4.7)
a=np.clip(np.maximum(.8*np.clip(mud,0,1),.8*np.clip(pud*3,0,1)+.2*pud),0,1);print('mud',mud.mean(),'water',(pud>.3).mean());im(np.dstack([srgb(np.clip(m/top,0,1)),a])[::-1]).save(D+'ground423.webp',quality=82,alpha_quality=85,exact=True)
# --- scars: scorch, crater rim, soot, bullet holes on one sheet ---
S=512;yy,xx=np.mgrid[0:S,0:S]/(S-1.)*2-1;t=np.arctan2(yy,xx);u=np.hypot(xx,yy);sheet=np.zeros((S*2,S*2,4))
fb=lambda s,k:sum(nd.zoom(np.random.default_rng(k+i).random((int(s*2**i)+1,)*2),S/(int(s*2**i)+1),order=3)[:S,:S]*.5**i for i in range(4))/1.875
ray=nd.map_coordinates(fb(10,5),[abs(t)/np.pi*(S-2),(u*60)%S],order=1);f=fb(5,1)
sc=np.clip(1.25-u*1.35+(ray-.5)*.9+(f-.5)*.7,0,1)*np.clip((1-u)*4,0,1);sheet[:S,:S,:3]=np.array([.035,.03,.027])+.05*f[...,None];sheet[:S,:S,3]=sc**1.3*.93
rim=np.exp(-((u-.62+.03*np.sin(t*2+1)+.02*np.sin(t*5)+(f-.5)*.2)/.13)**2);cr=np.clip(1.1-u*1.6+(ray-.5)*.8,0,1);al=np.clip(cr*.95+rim*.42,0,1)*np.clip((1-u)*4,0,1);k=np.clip(rim*(1-cr*.7),0,1)[...,None];sheet[:S,S:,:3]=np.array([.04,.034,.03])*(1-k)+np.array([.20,.135,.08])*k*(.7+.6*f[...,None]);sheet[:S,S:,3]=al
v=(yy+1)/2 # row 0 = top of the picture
soot=np.clip(1.15-np.hypot(xx*1.05,np.where(yy>.25,(yy-.25)*1.7,(yy-.25)*.8))*1.25+(fb(6,31)-.5)*1.0,0,1)*np.clip((1-abs(xx))*4,0,1)*np.clip((1-abs(yy))*4,0,1);sheet[S:,:S,:3]=np.array([.05,.043,.038]);sheet[S:,:S,3]=soot**1.2*.9
q=np.random.default_rng(8);A=np.zeros((S,S));Cc=np.zeros((S,S,3))
for i in range(46):
    x,y=q.normal(0,.36,2);rr=q.uniform(.018,.05)*(2 if i%9==0 else 1)
    if max(abs(x),abs(y))>.86:continue
    tt=np.arctan2(yy-y,xx-x);d=np.hypot(xx-x,yy-y)/rr*(1+.07*np.sin(tt*3+i)+.05*np.sin(tt*7+2*i)+.05*np.sin(tt*13+i));chip=np.clip((2.1-d)*2,0,1);hole=np.clip((.95-d)*3,0,1);col=(np.array([.080,.066,.053])*(1.0-.35*(yy-y<0)[...,None])*(1-hole[...,None])+.03*hole[...,None]);w=np.maximum(chip*.9,hole);g=(w>A)[...,None];Cc=np.where(g,col,Cc);A=np.maximum(A,w)
sheet[S:,S:,:3]=Cc;sheet[S:,S:,3]=A
Image.fromarray((np.clip(np.dstack([srgb(sheet[...,:3]),sheet[...,3]]),0,1)*255).astype(np.uint8)).save(D+'scars.webp',quality=82,alpha_quality=85,exact=True)
