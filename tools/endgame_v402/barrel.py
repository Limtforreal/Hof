# python barrel.py : the scanned blue drum with its paint turned rust red, as in the pictures (red and blue swapped)
import json,struct,io,os
from PIL import Image
R=os.path.dirname(os.path.abspath(__file__))+'/../../assets/models/';b=open(R+'harbor3/barrel_rust.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);o=28+n;out=b''
im=next(i for i in g['images'] if i['name'].endswith('_diff'))['bufferView']
for k,v in enumerate(g['bufferViews']):
    d=b[o+v.get('byteOffset',0):][:v['byteLength']]
    if k==im:
        r,gr,bl=Image.open(io.BytesIO(d)).convert('RGB').split();f=io.BytesIO();Image.merge('RGB',(bl.point(lambda v:min(255,int(v*1.12))),gr.point(lambda v:int(v*.72)),r.point(lambda v:int(v*.72)))).save(f,'WEBP',quality=82);d=f.getvalue()
    v['byteOffset']=len(out);v['byteLength']=len(d);out+=d+b'\0'*(-len(d)%4)
g['buffers'][0]['byteLength']=len(out);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
open(R+'endgame/barrel_red_v402.glb','wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(j)+len(out),len(j),0x4E4F534A)+j+struct.pack('<II',len(out),0x004E4942)+out)
