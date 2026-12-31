# python sky.py <overcast_soil_puresky 1k .hdr from Poly Haven, CC0> <out folder> <work folder> : heavy blue-grey clouds over a burning city.
# Writes sky1024_*.jpg and sky512_*.jpg, and faces.f32 (linear, 6 x 128 x 128 x RGBA) that sky.cjs turns into sky.env.
import sys,cv2,numpy as np
src,out,work=sys.argv[1:4];im=cv2.imread(src,cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float64);H,W=im.shape[:2];L=im@np.array([.2126,.7152,.0722]);L=np.maximum(L,1e-4)
LIGHT=np.array([-.42,.64,.64]);LIGHT/=np.linalg.norm(LIGHT) # where the daylight comes from: over the sea; ENVIRONMENTS.day.direction in the runtime is its opposite
up=L[:int(H*.45)];m=np.exp(np.log(up).mean());b=cv2.GaussianBlur(L,(0,0),W/28);y,x=np.unravel_index(np.argmax(b[:int(H*.42)]),b[:int(H*.42)].shape);u0=(x+.5)/W
yaw=np.arctan2(LIGHT[0],LIGHT[2])-u0*2*np.pi
def look(d):
    """game direction -> linear colour"""
    X,Y,Z=d[...,0],d[...,1],d[...,2];n=np.sqrt(X*X+Y*Y+Z*Z);el=np.arcsin(Y/n);az=np.arctan2(X,Z);u=((az-yaw)/(2*np.pi))%1;v=.5-np.maximum(el,.012)/np.pi
    l=cv2.remap(np.concatenate([L[:,-2:],L,L[:,:3]],1).astype(np.float32),(u*W+1.5).astype(np.float32),(v*H-.5).astype(np.float32),cv2.INTER_CUBIC)/m;l=np.maximum(l,.05)**1.5
    c=np.stack([.060*l**1.02,.080*l**.98,.108*l**.92],-1) # the darker the cloud, the bluer
    low=np.exp(-np.maximum(el,0)/.16)[...,None];c=c*(1-.30*low)+low*np.array([.085,.092,.102]) # mist towards the horizon
    a=az+np.pi;glow=sum(k*np.exp(-(((a-c0+np.pi)%(2*np.pi)-np.pi)/w)**2) for c0,w,k in ((3.0,.55,1.),(4.5,.30,.45),(.25,.5,.8),(5.6,.35,.5))) # fires of the city: north, east, south
    f=glow*np.exp(-np.maximum(el,0)/.085)*(.55+.45*np.clip(l,0,1.6));c=c*(1-.45*np.minimum(f,1)[...,None])+f[...,None]*np.array([.34,.115,.024])
    g=np.clip(-el/.10,0,1)[...,None];return c*(1-g)+g*np.array([.022,.025,.030])
def face(k,N):
    t,s=np.meshgrid((np.arange(N)+.5)/N*2-1,(np.arange(N)+.5)/N*2-1,indexing='ij');o=np.ones_like(s)
    return look(np.stack(dict(px=(o,-t,-s),nx=(-o,-t,s),py=(s,o,t),ny=(s,-o,-t),pz=(s,-t,o),nz=(-s,-t,-o))[k],-1))
K=('px','py','pz','nx','ny','nz');srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.power(np.maximum(c,1e-9),1/2.4)-.055);r=np.random.default_rng(5)
for k in K:
    f=srgb(face(k,2048)).clip(0,1);f=cv2.resize(f,(1024,1024),interpolation=cv2.INTER_AREA)
    for N in(1024,512):
        g=f if N==1024 else cv2.resize(f,(512,512),interpolation=cv2.INTER_AREA);g=g*255+r.uniform(-.7,.7,g.shape[:2])[...,None] # a grain against bands
        cv2.imwrite(f'{out}/sky{N}_{k}.jpg',g.clip(0,255).round().astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,86 if N==1024 else 80])
np.stack([np.concatenate([face(k,128),np.ones((128,128,1))],-1) for k in K]).astype('<f4').tofile(work+'/faces.f32')
t,s=np.meshgrid(np.linspace(.62,-.12,500),np.linspace(-np.pi,np.pi,2000),indexing='ij');cv2.imwrite(work+'/sky_look.jpg',(srgb(look(np.stack([np.sin(s)*np.cos(t),np.sin(t),np.cos(s)*np.cos(t)],-1)))*255).clip(0,255).astype(np.uint8)[...,::-1])
