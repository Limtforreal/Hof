# python surf.py -> assets/textures/bday423/surf_256.webp: what the surf on the beach is drawn with. Red: the lace foam leaves behind, green: soft noise. It repeats without a seam.
import numpy as np,os
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
n=512;r=np.random.default_rng(6);y,x=np.mgrid[:n,:n]/n;wr=lambda s:(lambda a:(a-a.min())/(a.max()-a.min()))(nd.gaussian_filter(r.standard_normal((n,n)),s,mode='wrap'))
def lace(k,q):p=r.random((k,2));p=np.concatenate([p+(i,j) for i in(-1,0,1) for j in(-1,0,1)]);d,_=cKDTree(p).query(np.dstack([y+.05*wr(14)-.025,x+.05*wr(14)-.025]).reshape(-1,2),2);e=(d[:,1]-d[:,0]).reshape(n,n)*k**.5;return np.exp(-e*q)
a=np.clip(lace(60,7)*.75+lace(260,5)*.5,0,1)*(.45+.75*wr(30));a=np.clip(a*1.15+.25*(wr(3)-.5),0,1);b=wr(26)*.6+wr(9)*.4
Image.fromarray((np.dstack([a,b,0*a])*255+.5).astype(np.uint8)).resize((256,256),Image.BOX).save(os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday423/surf_256.webp',quality=88,method=6)
