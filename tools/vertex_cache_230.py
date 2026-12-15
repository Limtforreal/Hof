"""Offline, lossless opaque triangle index reordering. Meshoptimizer-inspired cache
locality, independent implementation (no vendored code or runtime dependency).
Only accept reorders that improve simulated LRU cache misses at 16 and 32 entries.
Preserve ordered triples, accessor data, bones, animation and all other GLB bytes.
"""
from pathlib import Path
import json, struct, collections, numpy as np
ROOT=Path(__file__).resolve().parents[1]
def misses(rows,n):
 c=[];m=0
 for a in rows:
  for v in a:
   if v in c:c.remove(v)
   else:m+=1
   c.insert(0,v)
   if len(c)>n:c.pop()
 return m

def reorder(rows,n=24):
 adj=collections.defaultdict(list)
 for i,r in enumerate(rows):
  for v in set(r):adj[v].append(i)
 live={v:len(a) for v,a in adj.items()};done=bytearray(len(rows));cache=[];order=[];cursor=0
 for _ in rows:
  candidates={i for v in cache[:12] for i in adj[v] if not done[i]}
  if candidates:
   cached=set(cache);i=max(candidates,key=lambda j:(sum(v in cached for v in rows[j])*8-sum(min(live[v],20) for v in set(rows[j]))*.12,-j))
  else:
   while done[cursor]:cursor+=1
   i=cursor
  done[i]=1;order.append(i)
  for v in set(rows[i]):live[v]-=1
  for v in rows[i]:
   if v in cache:cache.remove(v)
   cache.insert(0,v)
  del cache[n:]
 return [rows[i] for i in order]

def optimize(p):
 raw=bytearray(p.read_bytes());n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);start=28+n
 if j.get('extensionsRequired'):return
 ps=[pr for m in j.get('meshes',[]) for pr in m['primitives']];uses=collections.Counter(pr.get('indices') for pr in ps);views=collections.Counter(a.get('bufferView') for a in j['accessors']);records=[]
 for pr in ps:
  ai=pr.get('indices');mat=j.get('materials',[])[pr['material']] if 'material' in pr else {}
  if ai is None or uses[ai]!=1 or pr.get('mode',4)!=4 or mat.get('alphaMode','OPAQUE')!='OPAQUE' or mat.get('extensions',{}).get('KHR_materials_transmission') or pr.get('extensions'):continue
  a=j['accessors'][ai];vi=a.get('bufferView');v=j['bufferViews'][vi] if vi is not None else {};dtype={5121:'u1',5123:'<u2',5125:'<u4'}.get(a['componentType'])
  if not dtype or a.get('sparse') or views[vi]!=1 or v.get('byteStride') or a['count']%3 or a['count']<150 or v.get('buffer',0)!=0:continue
  off=start+v.get('byteOffset',0)+a.get('byteOffset',0);arr=np.frombuffer(raw,dtype=dtype,count=a['count'],offset=off);rows=[tuple(map(int,r)) for r in arr.reshape(-1,3)];new=reorder(rows)
  old16,old32=misses(rows,16),misses(rows,32);new16,new32=misses(new,16),misses(new,32)
  if new16>=old16 or new32>=old32:continue
  assert collections.Counter(rows)==collections.Counter(new)
  encoded=np.array(new,dtype=dtype).tobytes();assert len(encoded)==arr.nbytes;raw[off:off+len(encoded)]=encoded
  records.append({'triangles':len(rows),'old16':old16,'new16':new16,'old32':old32,'new32':new32})
 if records:
  p.write_bytes(raw);return {'file':str(p.relative_to(ROOT)),'primitives':len(records),**{k:sum(r[k] for r in records) for k in records[0]}}
if __name__=='__main__':
 files=[*sorted((ROOT/'assets/models/operators').glob('*v121.glb')),ROOT/'assets/models/operators/swat.glb',*sorted((ROOT/'assets/models/weapons').glob('*.glb')),*sorted((ROOT/'assets/models/npc162').glob('*.glb'))]
 reports=[r for p in files if (r:=optimize(p))];report={'files':reports,'total':{k:sum(r[k] for r in reports) for k in ['primitives','triangles','old16','new16','old32','new32']}};(ROOT/'tools/vertex-cache-230-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report['total']))
