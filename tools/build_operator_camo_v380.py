import numpy as np
from PIL import Image,ImageFilter
N=512;rng=np.random.default_rng(380)
pts=rng.random((140,2))*N
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
best=np.full((N,N),1e9,np.float32);idx=np.zeros((N,N),np.int32)
for i,(px,py) in enumerate(pts):
    dx=np.abs(xx-px);dx=np.minimum(dx,N-dx);dy=np.abs(yy-py);dy=np.minimum(dy,N-dy);d=dx*dx+dy*dy
    m=d<best;best[m]=d[m];idx[m]=i
# charcoal facets with faint violet and olive casts, like the concept's low-poly fabric
base=rng.uniform(.085,.15,len(pts));tint=rng.choice([0,1,2],len(pts),p=[.55,.25,.20])
cols=np.zeros((len(pts),3))
for i in range(len(pts)):
    b=base[i];cols[i]=[b,b*1.02,b*1.08] if tint[i]==0 else ([b*1.12,b*.95,b*1.22] if tint[i]==1 else [b*.98,b*1.10,b*.92])
img=(cols[idx]*255).clip(0,255).astype(np.uint8)
im=Image.fromarray(img).filter(ImageFilter.GaussianBlur(.6))
# fine fabric grain
g=(rng.normal(0,3,(N,N))).astype(np.int16)
a=np.array(im).astype(np.int16)+g[...,None];Image.fromarray(a.clip(0,255).astype(np.uint8)).save('./assets/operators/camo/shadow_v380.jpg',quality=90)
