# python sky.py <overcast_soil_puresky 4k .hdr from Poly Haven, CC0> <out folder> <work folder> : a storm at dusk over a burning coast (v423).
# Writes sky1024_*.jpg and sky512_*.jpg, and faces.f32 (linear, 6 x 128 x 128 x RGBA) that tools/bday_v416/sky.cjs turns into sky.env.
import sys,cv2,numpy as np
src,out,work=sys.argv[1:4];im=cv2.imread(src,cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float64);H,W=im.shape[:2];L=np.maximum(im@np.array([.2126,.7152,.0722]),1e-4)
LIGHT=np.array([-.42,.64,.64]);LIGHT/=np.linalg.norm(LIGHT) # where the daylight comes from: over the sea; ENVIRONMENTS.day.direction in the runtime is its opposite
b=cv2.GaussianBlur(L,(0,0),W/28);y,x=np.unravel_index(np.argmax(b[:int(H*.42)]),b[:int(H*.42)].shape);yaw=np.arctan2(LIGHT[0],LIGHT[2])-(x+.5)/W*2*np.pi
# The scan is an even grey: take its broad light away and bring the cloud shapes forward, at three sizes.
g=np.log(L);wide=cv2.GaussianBlur(g,(0,0),W/14);mid=cv2.GaussianBlur(g,(0,0),W/90);fine=cv2.GaussianBlur(g,(0,0),1.1)
D=1.0*(wide-wide[:int(H*.48)].mean())+2.1*(mid-wide)+1.9*(fine-mid);D=np.concatenate([D[:,-2:],D,D[:,:3]],1).astype(np.float32)
MIST=np.array([.0235,.0315,.0420]) # the colour everything far away turns to: ENVIRONMENTS.day.fog in linear light, seen through the same film
def look(d):
    """game direction -> linear colour"""
    X,Y,Z=d[...,0],d[...,1],d[...,2];n=np.sqrt(X*X+Y*Y+Z*Z);el=np.arcsin(Y/n);az=np.arctan2(X,Z);u=((az-yaw)/(2*np.pi))%1;e=np.maximum(el,0);v=.5-np.maximum(e*.97+.022,.022)/np.pi
    l=np.exp(np.clip(cv2.remap(D,(u*W+1.5).astype(np.float32),(v*H-.5).astype(np.float32),cv2.INTER_CUBIC),-1.5,9));l=np.where(l>1.6,1.6+1.5*np.tanh((l-1.6)/3.2),l) # a hole in the clouds keeps its shape
    c=np.stack([.050*l**1.10,.068*l**1.04,.090*l**.98],-1)*(1-.30*np.clip(e/1.2,0,1))[...,None] # the darker the cloud, the bluer; heaviest overhead
    a=az+np.pi;turn=lambda c0,w:np.exp(-(((a-c0+np.pi)%(2*np.pi)-np.pi)/w)**2)
    gap=np.exp(-((e-.105)/.055)**2)*np.clip(.35+.55*l-.25,0,1.2)*(.35+.9*turn(5.69,.9)+.5*turn(2.4,.5)) # a strip of pale evening under the clouds, strongest over the sea
    c=c*(1-.35*np.minimum(gap,1)[...,None])+gap[...,None]*np.array([.105,.118,.126])
    low=np.exp(-e/.055)[...,None];c=c*(1-low)+low*MIST*1.35
    glow=sum(k*turn(c0,w) for c0,w,k in((3.0,.50,1.),(4.5,.26,.5),(.25,.42,.8),(5.0,.2,.3)));f=glow*np.exp(-e/.045)*(.35+.65*np.clip(l,0,1.5)) # fires of the city: north, east, south
    c=c*(1-.30*np.minimum(f,1)[...,None])+f[...,None]*np.array([.105,.040,.011])
    k=np.clip(-el/.05,0,1)[...,None];return c*(1-k)+k*MIST
def face(k,N):
    t,s=np.meshgrid((np.arange(N)+.5)/N*2-1,(np.arange(N)+.5)/N*2-1,indexing='ij');o=np.ones_like(s)
    return look(np.stack(dict(px=(o,-t,-s),nx=(-o,-t,s),py=(s,o,t),ny=(s,-o,-t),pz=(s,-t,o),nz=(-s,-t,-o))[k],-1))
K=('px','py','pz','nx','ny','nz');srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.power(np.maximum(c,1e-9),1/2.4)-.055);r=np.random.default_rng(5);S=2.2 # the picture is stored brighter than it is shown, or the darks would band
for k in K:
    f=srgb(face(k,1024)*S).clip(0,1)
    for N in(1024,512):
        q=(f if N==1024 else cv2.resize(f,(512,512),interpolation=cv2.INTER_AREA))*255+r.uniform(-.5,.5,(N,N))[...,None]
        cv2.imwrite(f'{out}/sky{N}_{k}.jpg',q.clip(0,255).round().astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,92 if N==1024 else 90])
np.stack([np.concatenate([face(k,128)*1.35,np.ones((128,128,1))],-1) for k in K]).astype('<f4').tofile(work+'/faces.f32')
t,s=np.meshgrid(np.linspace(1.2,-.12,700),np.linspace(-np.pi,np.pi,2400),indexing='ij');cv2.imwrite(work+'/sky_look.jpg',(srgb(look(np.stack([np.sin(s)*np.cos(t),np.sin(t),np.cos(s)*np.cos(t)],-1))*S)*255).clip(0,255).astype(np.uint8)[...,::-1])
