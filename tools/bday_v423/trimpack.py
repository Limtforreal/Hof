# <python with OpenEXR, Pillow> trimpack.py <trim_.exr of trim.py> : the sheet into assets/textures/bday423: 1K for phones, 2K for strong computers.
import OpenEXR,sys,os,numpy as np
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday423/';F={k:v.pixels.astype(np.float64) for p in OpenEXR.File(sys.argv[1],separate_channels=True).parts for k,v in p.channels.items()};g=lambda k,c:np.dstack([F[k+'.'+x] for x in c])
a,n,o,r=g('alb','RGB'),g('Normal','XYZ'),F['AmbientOcclusion.R'],F['rough.V']
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055);im=lambda v:Image.fromarray((np.clip(v,0,1)*255+.5).astype(np.uint8))
a=a*(.45+.55*o[...,None]) # the grooves stay dark on phones, which read this picture alone
n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6);c=im(srgb(a));nn=im(n*.5+.5);m=im(np.dstack([.3+.7*o,np.clip(r,.1,1),np.zeros_like(r)]))
c.save(D+'2k/trim.webp',quality=84);nn.save(D+'2k/trim_n.webp',quality=84);m.save(D+'2k/trim_orm.webp',quality=66)
for i,k,q in((c,'',84),(nn,'_n',82),(m,'_orm',74)):i.resize((1024,1024),Image.LANCZOS).save(D+f'trim{k}_1024.jpg',quality=q)
print(a.mean((0,1)),r.mean())
