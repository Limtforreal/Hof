# Winter Event textures (v373): python3 textures.py <folder with the Poly Haven snow scans, CC0> <objects.json> -> assets/textures/winter/
# snow_{512,1024,2048}.webp + snow_n_*.webp : clean snow (snow_02), normal map with OpenGL green, as Babylon reads it here
# ground_{2048,4096}.webp : the whole quay from above, multiplied over the snow: tyre tracks, footprints, trodden lanes, slush
# decor_1024.webp : planks, bark, rust and a plain cell for the decorations
import json,sys,os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/';D=sys.argv[1]+'/';out=R+'assets/textures/winter/';os.makedirs(out,exist_ok=True)
img=lambda f,n:np.asarray(Image.open(D+f).convert('RGB').resize((n,n),Image.LANCZOS),np.float32)/255
save=lambda a,f,q:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(out+f,quality=q,method=6)
# snow: the scan's marks stay, its grey cast goes, and slow stains that would show the tile are taken out
c=img('snow_02_Diffuse.jpg',2048);l=c.mean(-1);slow=nd.gaussian_filter(l,160,mode='wrap');d=(l-slow);d=np.where(d<0,d*.55,d*1.1);t=img('snow_01_Diffuse.jpg',2048).mean(-1);t=t-nd.gaussian_filter(t,60,mode='wrap')
g=np.clip(.86+d*1.0+t*.10,0,1);snow=np.stack([g*.985,g*.995,g*1.012],-1)
n=img('snow_02_nor_gl.jpg',2048)*2-1;n1=img('snow_01_nor_gl.jpg',2048)*2-1;n=np.dstack([n[...,0]*1.15+n1[...,0]*.35,n[...,1]*1.15+n1[...,1]*.35,n[...,2]]);n/=np.linalg.norm(n,axis=-1)[...,None]
for s in (512,1024,2048):
    r=lambda a:np.stack([np.asarray(Image.fromarray(a[...,k].astype(np.float32)).resize((s,s),Image.BOX)) for k in range(3)],-1)
    save(r(snow),f'snow_{s}.webp',84);save(r(n)*.5+.5,f'snow_n_{s}.webp',84)
# the quay from above; row 0 = z +32 (images are flipped on upload), x to the right
W,H=4096,4096;SX,SZ=W/76,H/64;O=json.load(open(sys.argv[2]))['objects'];rng=np.random.default_rng(7)
def fbm(cells,seed,oct=4):
    r=np.random.default_rng(seed);a=np.zeros((1024,1024),np.float32);k=1.
    for o in range(oct):m=cells*2**o;a+=k*np.asarray(Image.fromarray(r.random((m+3,m+3)).astype(np.float32)).resize((1024,1024),Image.BICUBIC));k*=.5
    a=(a-a.min())/(a.max()-a.min());return np.asarray(Image.fromarray(a).resize((W,H),Image.BICUBIC))
def curve(P,n=600):# closed Catmull-Rom or open
    P=np.array(P,float);closed=np.allclose(P[0],P[-1]);Q=P[:-1] if closed else P;m=len(Q);r=[]
    for i in range(m if closed else m-1):
        g=lambda k:Q[(i+k)%m] if closed else Q[min(max(i+k,0),m-1)];a,b,c,d=g(-1),g(0),g(1),g(2);t=np.linspace(0,1,60,endpoint=False)[:,None];r.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.concatenate(r+[Q[:1] if closed else Q[-1:]])
rut=np.zeros((H,W),np.float32)# 0..1 pressed down; tread inside
tread=np.zeros((H,W),np.float32)
def track(P,k=1.,gauge=1.62,wd=.27):
    P=curve(P);s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];t=np.arange(0,s[-1],.0125);p=np.stack([np.interp(t,s,P[:,i]) for i in (0,1)],1);d=np.gradient(p,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];nn=np.c_[d[:,1],-d[:,0]];fade=np.clip(np.minimum(t,t[-1]-t)/2.5,0,1) if not np.allclose(P[0],P[-1]) else np.ones(len(t));fade=fade*(.55+.45*np.sin(t*.23+k*9)**2)
    for side in (-1,1):
        for u in np.arange(-wd/2,wd/2,.0125):
            q=p+nn*(side*gauge/2+u)[...,None] if np.ndim(u) else p+nn*(side*gauge/2+u)
            a=1-(abs(u)/(wd/2))**4;bar=(np.mod(t/.115+abs(u)/.09,1)<.52).astype(np.float32)*(abs(u)>.012)
            for m in (1,-1):
                x=((q[:,0]*m+38)*SX).astype(int);y=((32-q[:,1]*m)*SZ).astype(int);ok=(x>=0)&(x<W-1)&(y>=0)&(y<H-1);v=(a*fade*k)[ok]
                for ox in (0,1):
                    for oy in (0,1):np.maximum.at(rut,(y[ok]+oy,x[ok]+ox),v);np.maximum.at(tread,(y[ok]+oy,x[ok]+ox),v*bar[ok])
loop=lambda x,z,a,b,r=0:[(x+a*np.cos(t)*np.cos(r)-b*np.sin(t)*np.sin(r),z+a*np.cos(t)*np.sin(r)+b*np.sin(t)*np.cos(r)) for t in np.linspace(0,2*np.pi,13)]
track(loop(12.1,6.3,4.6,6.3),1);track(loop(12.4,6.0,5.5,7.3,.12),.8);track(loop(0,0,4.1,4.6,.3),.7)
track([(-24,13.6),(-15,12.2),(-8,13.2),(0,11.0),(7,13.6),(16,15.6),(24,16.0)],1);track([(-24.6,15.2),(-14,16.9),(-4,16.6),(3,10.2),(5.2,2),(4.2,-6),(8,-13),(17,-15.8),(24.6,-14.6)],.9)
track([(24.3,17),(24.2,8),(20.8,1),(20.6,-6),(24.2,-13),(24.2,-17)],1);track([(23.0,17.2),(21.4,9),(18.6,2.4),(17.4,-5),(20.8,-12.4),(23,-17)],.75);track([(33.2,-29),(33.7,-16),(33.0,-3),(33.8,9),(33.2,29)],.95)
track([(-35,27.0),(-20,25.7),(-6,24.8),(5.8,24.9),(18,25.4),(35,26.2)],.8);track([(2.2,15.8),(1.2,11),(2.6,7),(8,1.8),(13.4,-2.4),(20,-.4),(23.6,4.2)],.7)
n3=fbm(110,3,3);rag=np.clip((nd.gaussian_filter(rut,2.2)+(n3-.5)*1.5-.22)/.45,0,1);rut=nd.gaussian_filter(rut,1.)*rag;tread=nd.gaussian_filter(tread,.55)*rag;h=-rut*.35-tread*.55;h+=np.clip(nd.gaussian_filter(rut,6)-rut,0,1)*.8# ridges pushed up beside the tyres
foot=np.zeros((H,W),np.float32)
def step(x,z,a,left,k=1.):
    for m in (1,-1):
        cx,cy=(x*m+38)*SX,(32-z*m)*SZ;b=a if m>0 else a+np.pi;R_=14;xs,ys=np.meshgrid(np.arange(int(cx)-R_,int(cx)+R_+1),np.arange(int(cy)-R_,int(cy)+R_+1));u,v=(xs-cx)/SX,-(ys-cy)/SZ;f=u*np.cos(b)+v*np.sin(b);s=(-u*np.sin(b)+v*np.cos(b))*left
        A=np.hypot((f-.055)/.092,s/.050);B_=np.hypot((f+.085)/.052,s/.040);q=np.clip((1.12-np.minimum(A,B_))/.24,0,1)*k;ok=(xs>=0)&(xs<W)&(ys>=0)&(ys<H);np.maximum.at(foot,(ys[ok],xs[ok]),q[ok])
def walk(P,wander=.12,k=1.):
    P=curve(P);s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];L=1;o=rng.uniform(-wander,wander)
    for t in np.arange(rng.random()*.7,s[-1],.72):
        x,z=(np.interp(t,s,P[:,i]) for i in (0,1));a=np.arctan2(np.interp(t+.1,s,P[:,1])-z,np.interp(t+.1,s,P[:,0])-x);o=o*.9+rng.normal()*wander*.3;step(x-np.sin(a)*(o+L*.11)+rng.normal()*.03,z+np.cos(a)*(o+L*.11)+rng.normal()*.03,a+rng.normal()*.12+L*.12,L,k*rng.uniform(.6,1));L=-L
for i in range(9):
    e=rng.normal()*.8;walk([(33.6+e,-29+rng.random()*3),(33.4+rng.normal()*.9,-10),(33.8+rng.normal()*.9,8),(33.4+rng.normal()*.8,28)][::rng.choice([1,-1])]);walk([(-34,26.6+rng.normal()*.8),(-12,26.3+rng.normal()*.7),(9,25.4+rng.normal()*.7),(34,26.4+rng.normal()*.8)][::rng.choice([1,-1])])
for i in range(8):walk([(rng.normal()*.45,29.4),(rng.normal()*.4,25.4),(rng.normal()*.35,21),(rng.normal()*.4,16.4),(rng.normal()*2.2,11),(rng.normal()*7+2,4+rng.normal()*2)][::rng.choice([1,-1])])
for i in range(26):
    a=rng.uniform(-24,24),rng.uniform(1,16);walk([a,(a[0]+rng.normal()*7,a[1]+rng.normal()*5),(a[0]+rng.normal()*13,np.clip(a[1]+rng.normal()*9,-16,16))],.1,.9)
for x,z,r in ((9,16.2,1.6),(17.6,12.6,1.5),(0,0,3.0),(30.4,-5,1.1),(6.2,22.9,1.3)):
    for i in range(int(16*r)):t=rng.random()*6.28;q=r*rng.uniform(.65,1.25);step(x+np.cos(t)*q,z+np.sin(t)*q,rng.random()*6.28,rng.choice([1,-1]),rng.uniform(.5,1))
foot=nd.gaussian_filter(foot,.8);h-=foot*1.05;h+=np.clip(nd.gaussian_filter(foot,4)-foot,0,1)*.7
n1,n2=fbm(9,1),fbm(28,2);h+=n3*.10+n2*.12
gx,gy=nd.sobel(h,1),nd.sobel(h,0);shade=np.clip(1+(gx*.55-gy*.75)*.20,.62,1.22)
# trodden and dirty: along the lanes, in front of the tunnel, wherever tyres went often
wear=np.clip(nd.gaussian_filter(np.maximum(rut,foot*.8),26)*2.6,0,1);zz,xx=np.mgrid[0:H,0:W].astype(np.float32);xx=xx/SX-38;zz=32-zz/SZ
tun=np.clip(1-np.maximum(np.abs(xx)-1.2,0)/1.6,0,1)*np.clip(1-np.maximum(np.abs(np.abs(zz)-21)-4.2,0)/3.4,0,1);tree=np.clip(1-(np.hypot(xx,zz)-1.2)/2.4,0,1)
dirt=np.clip(wear*(.25+.75*n2)*.55+tun*(.35+.8*n2)*.75+tree*.25*n2+np.clip(n1-.62,0,1)*.5,0,1)
base=np.stack([1-dirt*.36,1-dirt*.385,1-dirt*.42],-1);cool=(1-.05*np.clip(n1*1.6-.3,0,1))[...,None]*np.array([.985,.995,1.01],np.float32)
r_=np.clip(rut*.34+tread*.66,0,1)*(.6+.6*n2);base*=cool*(1-r_[...,None]*np.array([.44,.47,.52],np.float32));base*=1-foot[...,None]*np.array([.30,.27,.23],np.float32);base*=shade[...,None]
slush=np.clip((tun*1.2+wear*.35+n3*.55-1.02)*3.2,0,1)[...,None];base=base*(1-slush)+slush*np.array([.34,.31,.29],np.float32)*(.8+.4*n3[...,None])
for s in (2048,4096):
    a=Image.fromarray((np.clip(base,0,1)*255+.5).astype(np.uint8));a=a.resize((s,s),Image.BOX) if s!=W else a;a.save(out+f'ground_{s}.webp',quality=80 if s==4096 else 84,method=6)
# decorations
T=lambda f:Image.open(R+'assets/textures/'+f).convert('RGB');A=np.ones((1024,1024,3),np.float32)
def cell(f,x,y,mean,rot=False,crop=1.):
    i=T(f);i=i.crop((0,0,int(i.width*crop),int(i.height*crop))).resize((512,512),Image.LANCZOS);i=i.rotate(90) if rot else i;a=np.asarray(i,np.float32)/255;a=a/a.mean()*mean;A[y:y+512,x:x+512]=np.clip(a,0,1)
# These three sheets left with the old map in v416; take them from git history (assets/textures/endgame) to run this again.
cell('endgame/wood_512.jpg',0,0,.62);cell('endgame/bark_512.jpg',512,0,.42);cell('endgame/tin_512.jpg',0,512,.34)
p=.93+.10*(nd.gaussian_filter(np.random.default_rng(3).random((512,512)).astype(np.float32),1.2)-.5);A[512:,512:]=p[...,None]
save(A,'decor_1024.webp',86);os.system('ls -la '+out)
