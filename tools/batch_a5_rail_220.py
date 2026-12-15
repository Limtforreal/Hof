"""Batch the fifty static A5 rail teeth without dropping or changing any triangle.
All teeth share their parent, identity node transforms, one opaque material and
identical attribute formats. Names of the remaining nodes and all grip/magazine
parts are retained. The resulting render primitive uses the same face order.
"""
import json,struct,pathlib,re
import numpy as np
from index_static_meshes_220 import read_glb,DT,DIM
p=pathlib.Path(__file__).resolve().parents[1]/'assets/models/weapons/a5_carbine_static138.glb'
d,raw=read_glb(p);nodes=d['nodes'];meshes=d['meshes'];acc=d['accessors'];views=d['bufferViews'];assert not d.get('skins') and not d.get('animations')
ids=[i for i,n in enumerate(nodes) if re.fullmatch(r'Rail visual tooth \d+',n.get('name','')) and 'mesh' in n]
if len(ids)!=50:raise SystemExit('Expected 50 original rail teeth (already batched?)')
assert all(not any(k in nodes[i] for k in ['translation','rotation','scale','matrix','children','skin','extensions']) for i in ids)
assert sum(all(i in n.get('children',[]) for i in ids) for n in nodes)==1
ps=[meshes[nodes[i]['mesh']]['primitives'][0] for i in ids];assert all(len(meshes[nodes[i]['mesh']]['primitives'])==1 for i in ids)
assert all(x['material']==ps[0]['material'] and x.get('mode',4)==4 and not x.get('targets') and not x.get('extensions') for x in ps)
assert d['materials'][ps[0]['material']].get('alphaMode','OPAQUE')=='OPAQUE'
def read(i):
 a=acc[i];v=views[a['bufferView']];assert 'sparse' not in a and not v.get('byteStride');return np.frombuffer(raw,dtype=DT[a['componentType']],count=a['count']*DIM[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],DIM[a['type']])
data=[raw[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]
def add(a,arr,target):
 a={k:v for k,v in a.items() if k not in ['min','max','byteOffset','bufferView','count']};a['bufferView']=len(views);a['count']=len(arr)
 if target==34963 or a['type']=='VEC3':
  a['min']=arr.min(axis=0).tolist();a['max']=arr.max(axis=0).tolist()
 views.append({'buffer':0,'byteLength':arr.nbytes,'target':target});data.append(arr.tobytes());acc.append(a);return len(acc)-1
attrs={};orig={};idx=[];offset=0
for pr in ps:
 assert set(pr['attributes'])==set(ps[0]['attributes'])
 n=acc[pr['attributes']['POSITION']]['count'];idx.append(read(pr['indices']).reshape(-1).astype(np.uint32)+offset);offset+=n
for name in ps[0]['attributes']:
 arrays=[read(pr['attributes'][name]) for pr in ps];orig[name]=arrays;attrs[name]=add(acc[ps[0]['attributes'][name]],np.concatenate(arrays),34962)
indices=np.concatenate(idx).astype('<u2' if offset<=65536 else '<u4').reshape(-1,1);a={'componentType':5123 if offset<=65536 else 5125,'type':'SCALAR'};ind=add(a,indices,34963)
# Verify every triangle corner's attribute bytes are identical.
for name,arrays in orig.items():
 merged=np.concatenate(arrays);expected=np.concatenate([x[read(pr['indices']).reshape(-1)] for x,pr in zip(arrays,ps)]);assert np.array_equal(merged[indices.reshape(-1)].view('u1'),expected.view('u1'))
first=nodes[ids[0]]['mesh'];meshes[first]['primitives']=[{'attributes':attrs,'indices':ind,'material':ps[0]['material'],'mode':4}]
for i in ids[1:]:del nodes[i]['mesh']
# Compact unreferenced tables; this model has no animation, morphs, skin or compressed geometry.
used=sorted({n['mesh'] for n in nodes if 'mesh' in n});mp={v:i for i,v in enumerate(used)};d['meshes']=[meshes[i] for i in used]
for n in nodes:
 if 'mesh' in n:n['mesh']=mp[n['mesh']]
prims=[pr for m in d['meshes'] for pr in m['primitives']];assert all(not x.get('targets') and not x.get('extensions') for x in prims)
used=sorted({i for pr in prims for i in [*pr['attributes'].values(),*([pr['indices']] if 'indices' in pr else [])]});mp={v:i for i,v in enumerate(used)};d['accessors']=[acc[i] for i in used]
for pr in prims:
 pr['attributes']={k:mp[i] for k,i in pr['attributes'].items()}
 if 'indices' in pr:pr['indices']=mp[pr['indices']]
used=sorted({a['bufferView'] for a in d['accessors']}|{i['bufferView'] for i in d.get('images',[]) if 'bufferView' in i});mp={v:i for i,v in enumerate(used)};d['bufferViews']=[views[i] for i in used]
for a in d['accessors']+d.get('images',[]):
 if 'bufferView' in a:a['bufferView']=mp[a['bufferView']]
out=bytearray()
for q,i in zip(d['bufferViews'],used):
 out.extend(b'\0'*((-len(out))%4));q['byteOffset']=len(out);q['byteLength']=len(data[i]);out.extend(data[i])
d['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4));js=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4)
length=12+8+len(js)+8+len(out);old=p.stat().st_size;p.write_bytes(struct.pack('<4sII',b'glTF',2,length)+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(out),0x004e4942)+out);read_glb(p)
print(json.dumps({'file':str(p.name),'railDrawsBefore':50,'railDrawsAfter':1,'totalPrimitivesBefore':len(prims)+49,'totalPrimitivesAfter':len(prims),'railTriangles':len(indices)//3,'bytesBefore':old,'bytesAfter':length}))
