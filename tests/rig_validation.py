import struct,json,math
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
p=Path(__file__).parents[1]/'assets/models/operators/harbor_operator_rigged_v119.glb'
f=p.open('rb');magic,ver,size=struct.unpack('<4sII',f.read(12));n,t=struct.unpack('<I4s',f.read(8));g=json.loads(f.read(n));n,t=struct.unpack('<I4s',f.read(8));raw=f.read(n);assert magic==b'glTF' and ver==2 and size==p.stat().st_size
arity={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};ctype={5126:'<f4',5125:'<u4',5123:'<u2'}
def read(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(raw,dtype=ctype[a['componentType']],count=a['count']*arity[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,arity[a['type']])
for p in g['meshes'][0]['primitives']:
 a=p['attributes'];pos=read(a['POSITION']);j=read(a['JOINTS_0']);w=read(a['WEIGHTS_0']);assert np.max(j)<18 and np.all(w>=0) and np.allclose(w.sum(1),1) and np.max(read(p['indices']))<len(pos)
 assert np.all(np.isfinite(pos))
nodes=g['nodes'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
def fk(i,trans,rot,cache):
 if i not in cache:
  m=np.eye(4);m[:3,:3]=Rotation.from_quat(rot[i]).as_matrix();m[:3,3]=trans[i];cache[i]=fk(parents[i],trans,rot,cache)@m if i in parents else m
 return cache[i]
trans=[np.array(n.get('translation',[0,0,0])) for n in nodes];r=[[0,0,0,1]]*len(nodes);ib=read(g['skins'][0]['inverseBindMatrices']);assert all(np.allclose(fk(i,trans,r,{})@ib[k].reshape(4,4).T,np.eye(4),atol=1e-6) for k,i in enumerate(g['skins'][0]['joints']))
for a in g['animations']:
 channels={(c['target']['node'],c['target']['path']):read(a['samplers'][c['sampler']]['output']) for c in a['channels']};t=read(a['samplers'][0]['input']).ravel();assert np.all(np.diff(t)>0)
 for (i,path),v in channels.items():
  assert np.isfinite(v).all() and np.allclose(v[0],v[-1],atol=1e-5)
  if path=='rotation':assert np.allclose(np.linalg.norm(v,axis=1),1,atol=1e-5)
 foot=[]
 for k in range(len(t)):
  tr=trans.copy();tr[17]=channels[17,'translation'][k];ro=[channels[i,'rotation'][k] for i in range(18)];cache={};foot.append([fk(i,tr,ro,cache)[:3,3] for i in [0,3]])
 foot=np.array(foot);assert foot[:,:,1].min()>=.077-1e-5
 print(a['name'],'frames',len(t),'ankle height range',np.round([foot[:,:,1].min(),foot[:,:,1].max()],3))
print('PASS skin indices/weights, inverse bind matrices, looping rotations, ground contact')
