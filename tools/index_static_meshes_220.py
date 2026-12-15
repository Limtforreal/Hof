"""Lossless glTF vertex welding for non-indexed triangle lists; no decimation.
Only process independent tightly-packed attribute buffer views. Reconstruct and
compare the exact bytes of every original triangle attribute before writing.
"""
import collections, json, pathlib, struct, sys
import numpy as np
ROOT=pathlib.Path(__file__).resolve().parents[1]
DT={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1',5122:'<i2',5120:'i1'}
DIM={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def read_glb(p):
 b=p.read_bytes();magic,ver,length=struct.unpack_from('<4sII',b);assert magic==b'glTF' and ver==2 and length==len(b)
 n,t=struct.unpack_from('<II',b,12);assert t==0x4e4f534a
 d=json.loads(b[20:20+n]);m,t=struct.unpack_from('<II',b,20+n);assert t==0x004e4942
 return d,b[28+n:28+n+m]
def optimize(p):
 d,raw=read_glb(p);a=d['accessors'];v=d['bufferViews'];ps=[pr for m in d['meshes'] for pr in m['primitives']]
 if len(d['buffers'])!=1 or d.get('skins') or d.get('animations') or d.get('extensionsRequired'):return None
 uses=collections.Counter(i for pr in ps for i in pr['attributes'].values());view_uses=collections.Counter(q.get('bufferView') for q in a)
 views=[raw[q.get('byteOffset',0):q.get('byteOffset',0)+q['byteLength']] for q in v];before=after=prims=tri=0
 for pr in ps:
  if 'indices' in pr or pr.get('mode',4)!=4 or pr.get('targets') or pr.get('extensions'):continue
  ids=list(pr['attributes'].values());aa=[a[i] for i in ids];n=aa[0]['count']
  if n%3 or not all(q['count']==n and q.get('type') in DIM and q.get('componentType') in DT and 'sparse' not in q and q.get('byteOffset',0)==0 and uses[i]==1 and view_uses[q.get('bufferView')]==1 and q.get('bufferView') is not None for i,q in zip(ids,aa)):continue
  if not all(v[q['bufferView']].get('buffer',0)==0 and not v[q['bufferView']].get('byteStride') and v[q['bufferView']]['byteLength']==n*np.dtype(DT[q['componentType']]).itemsize*DIM[q['type']] for q in aa):continue
  rows=[np.frombuffer(views[q['bufferView']],dtype=np.uint8).reshape(n,-1) for q in aa];combined=np.ascontiguousarray(np.concatenate(rows,axis=1));_,first,inv=np.unique(combined,axis=0,return_index=True,return_inverse=True)
  order=np.argsort(first);first=first[order];remap=np.empty(len(order),dtype=np.int64);remap[order]=np.arange(len(order));idx=remap[inv]
  if len(first)>.85*n:continue
  dtype='<u2' if len(first)<=65536 else '<u4';index=idx.astype(dtype)
  if sum(r.nbytes for r in rows)<=sum(r[first].nbytes for r in rows)+index.nbytes:continue
  for q,r in zip(aa,rows):
   compact=r[first];assert np.array_equal(compact[index],r),'attribute mismatch';views[q['bufferView']]=compact.tobytes();q['count']=len(first)
  pr['indices']=len(a);a.append({'bufferView':len(v),'componentType':5123 if dtype=='<u2' else 5125,'count':n,'type':'SCALAR','min':[int(index.min())],'max':[int(index.max())]});v.append({'buffer':0,'byteOffset':0,'byteLength':index.nbytes,'target':34963});views.append(index.tobytes());before+=n;after+=len(first);prims+=1;tri+=n//3
 if not prims:return None
 out=bytearray()
 for q,data in zip(v,views):
  out.extend(b'\0'*((-len(out))%4));q['byteOffset']=len(out);q['byteLength']=len(data);out.extend(data)
 d['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4));js=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4)
 total=12+8+len(js)+8+len(out);encoded=struct.pack('<4sII',b'glTF',2,total)+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(out),0x004e4942)+out
 old=p.stat().st_size;p.write_bytes(encoded);read_glb(p)
 return {'file':str(p.relative_to(ROOT)),'primitives':prims,'triangles':tri,'verticesBefore':before,'verticesAfter':after,'bytesBefore':old,'bytesAfter':len(encoded)}
if __name__=='__main__':
 results=[]
 for folder in ['weapons','npc162']:
  for p in sorted((ROOT/'assets/models'/folder).glob('*.glb')):
   r=optimize(p)
   if r:results.append(r)
 print(json.dumps(results,indent=2))
