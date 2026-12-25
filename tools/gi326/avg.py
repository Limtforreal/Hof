# mean linear albedo + mean alpha per exported material -> <map>.mats.json
import json,sys,io,struct,os,re
import numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/';name=sys.argv[1];d=json.load(open(f'{name}.json'));out={}
def glbimg(p,i):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bs=20+n+8;v=j['bufferViews'][j['images'][i]['bufferView']];o=bs+v.get('byteOffset',0);return b[o:o+v['byteLength']]
for k,m in d['mats'].items():
    c=np.array(m['color']);a=1.
    t=(m['tex'] or '').split('?')[0]
    if t:
        try:
            g=re.match(r'data:(.*\.glb)#image(\d+)',t)
            im=Image.open(io.BytesIO(glbimg(R+g[1],int(g[2]))) if g else R+os.path.normpath(t)).convert('RGBA').resize((64,64),Image.BOX)
            x=np.asarray(im)/255.;al=x[...,3];w=al.mean() if m['cut'] else 1.;a=w;rgb=(x[...,:3]**2.2*(al[...,None] if m['cut'] else 1)).mean((0,1))/max(w,.05);c=c*rgb
        except Exception as e: print('avg fail',k,t,e)
    out[k]=dict(c=[float(min(.9,v)) for v in c],a=float(a));print(f"{k:38s} {np.round(out[k]['c'],3)} {a:.2f}")
json.dump(out,open(f'{name}.mats.json','w'))
