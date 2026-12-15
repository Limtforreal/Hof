import zipfile,struct,json,io,copy, pathlib
import numpy as np
from PIL import Image
root=pathlib.Path(__file__).resolve().parent.parent
models=root/'assets/models/operators';models.mkdir(parents=True,exist_ok=True)
COMP={5123:'<u2',5125:'<u4',5126:'<f4'}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read(d):
 l=struct.unpack_from('<I',d,12)[0];j=json.loads(d[20:20+l]);b=d[28+l:28+l+j['buffers'][0]['byteLength']];return j,b
def arr(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];assert 'byteStride' not in v and 'sparse' not in a
 return np.frombuffer(b,dtype=COMP[a['componentType']],count=a['count']*N[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],N[a['type']])
def optimize(d):
 j,b=read(d);old=copy.deepcopy(j);buf=bytearray(b)
 def view(data,target=None):
  buf.extend(b'\0'*(-len(buf)%4));v={'buffer':0,'byteOffset':len(buf),'byteLength':len(data)}
  if target:v['target']=target
  j['bufferViews'].append(v);buf.extend(data);return len(j['bufferViews'])-1
 def accessor(a,kind,ct,target):
  v=view(a.tobytes(),target);out={'bufferView':v,'componentType':ct,'count':len(a),'type':kind}
  if target==34963 or kind=='VEC3':out.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
  j['accessors'].append(out);return len(j['accessors'])-1
 orig=j['meshes'][0]['primitives']; groups={}; untouched=[]
 for p in orig:
  m=j['materials'][p['material']];f=m['pbrMetallicRoughness'];weights=arr(old,b,p['attributes']['WEIGHTS_0']);slots=int(np.max(np.where(weights!=0,np.arange(1,5),0)))
  if m['name']=='operator_team_patch' or slots!=1:untouched.append(p);continue
  assert set(m)=={'name','pbrMetallicRoughness'} and set(f)<= {'baseColorFactor','metallicFactor','roughnessFactor','baseColorTexture'}
  groups.setdefault(f.get('baseColorTexture',{}).get('index',-1),[]).append(p)
 j['samplers']=[{'magFilter':9728,'minFilter':9728,'wrapS':33071,'wrapT':33071}]
 # Existing fabric texture previously used default sampling. Explicit sampler only on palette.
 palettes=[];merged=[];reports=[]
 for tex,ps in groups.items():
  if len(ps)<2:untouched+=ps;continue
  colors=[];uvs=[];indices=[];data={k:[] for k in ps[0]['attributes']};offset=0;palette=[];maxerr=0
  for slot,p in enumerate(ps):
   f=j['materials'][p['material']]['pbrMetallicRoughness'];attrs={k:arr(old,b,i) for k,i in p['attributes'].items()};n=len(attrs['POSITION']);idx=arr(old,b,p['indices']).astype(np.uint32)+offset;indices.append(idx);offset+=n
   for k,a in attrs.items():data[k].append(a)
   colors.append(np.tile(np.array(f['baseColorFactor'][:3],dtype='<f4'),(n,1)));uvs.append(np.tile(np.array([(slot+.5)/len(ps),.5],dtype='<f4'),(n,1)))
   rough,metal=f['roughnessFactor'],f['metallicFactor'];g,bl=round(rough*255),round(metal*255);palette.append((255,g,bl));maxerr=max(maxerr,abs(g/255-rough),abs(bl/255-metal))
  image=Image.new('RGB',(len(ps),1));image.putdata(palette);o=io.BytesIO();image.save(o,format='PNG');j['images'].append({'bufferView':view(o.getvalue()),'mimeType':'image/png','name':'234 material coefficients'});j['textures'].append({'source':len(j['images'])-1,'sampler':0});mr=len(j['textures'])-1
  f={'baseColorFactor':[1,1,1,1],'metallicFactor':1,'roughnessFactor':1,'metallicRoughnessTexture':{'index':mr,'texCoord':1}}
  if tex>=0:f['baseColorTexture']={'index':tex}
  j['materials'].append({'name':'operator_batch234_'+('fabric' if tex>=0 else 'solid'),'pbrMetallicRoughness':f})
  attrs={k:accessor(np.concatenate(a),old['accessors'][ps[0]['attributes'][k]]['type'],old['accessors'][ps[0]['attributes'][k]]['componentType'],34962) for k,a in data.items()}
  attrs['COLOR_0']=accessor(np.concatenate(colors),'VEC3',5126,34962);attrs['TEXCOORD_1']=accessor(np.concatenate(uvs),'VEC2',5126,34962)
  ind=np.concatenate(indices);assert offset<65536;ind=ind.astype('<u2');merged.append({'attributes':attrs,'indices':accessor(ind,'SCALAR',5123,34963),'material':len(j['materials'])-1,'mode':4});reports.append({'oldMaterials':[p['material'] for p in ps],'triangles':int(len(ind)/3),'vertices':offset,'maxMetalRoughError':maxerr})
 j['meshes'][0]['primitives']=copy.deepcopy(untouched)+merged
 # Compact only buffer/accessor references; nodes, skin, animation channels and original image remain identical.
 used=set()
 for p in j['meshes'][0]['primitives']:used.update(p['attributes'].values());used.add(p['indices'])
 for skin in j['skins']:used.add(skin['inverseBindMatrices'])
 for a in j['animations']:
  for s in a['samplers']:used.update([s['input'],s['output']])
 amap={old:i for i,old in enumerate(sorted(used))};j['accessors']=[j['accessors'][i] for i in sorted(used)]
 for p in j['meshes'][0]['primitives']:p['attributes']={k:amap[v] for k,v in p['attributes'].items()};p['indices']=amap[p['indices']]
 for skin in j['skins']:skin['inverseBindMatrices']=amap[skin['inverseBindMatrices']]
 for a in j['animations']:
  for s in a['samplers']:s['input']=amap[s['input']];s['output']=amap[s['output']]
 usedv=sorted({a['bufferView'] for a in j['accessors']}|{i['bufferView'] for i in j['images']});vmap={old:i for i,old in enumerate(usedv)};newbuf=bytearray();newviews=[]
 for i in usedv:
  v=copy.deepcopy(j['bufferViews'][i]);start=v.get('byteOffset',0);newbuf.extend(b'\0'*(-len(newbuf)%4));v['byteOffset']=len(newbuf);newbuf.extend(buf[start:start+v['byteLength']]);newviews.append(v)
 j['bufferViews']=newviews
 for a in j['accessors']:a['bufferView']=vmap[a['bufferView']]
 for i in j['images']:i['bufferView']=vmap[i['bufferView']]
 j['buffers'][0]['byteLength']=len(newbuf);j['asset']['generator']+=' / AEGIS material batches 234';js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);newbuf.extend(b'\0'*(-len(newbuf)%4));out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(newbuf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(newbuf),b'BIN\0')+newbuf
 # Validate every merged vertex and index against source, including original skin weights and positions.
 jj,bb=read(out);assert len(jj['meshes'][0]['primitives'])==4
 for before,after in zip(untouched,jj['meshes'][0]['primitives'][:len(untouched)]):
  assert before['material']==after['material']
  for k,i in before['attributes'].items():np.testing.assert_array_equal(arr(old,b,i),arr(jj,bb,after['attributes'][k]))
  np.testing.assert_array_equal(arr(old,b,before['indices']),arr(jj,bb,after['indices']))
 for ps,after in zip(groups.values(),jj['meshes'][0]['primitives'][len(untouched):]):
  a={k:arr(jj,bb,i) for k,i in after['attributes'].items()};idx=arr(jj,bb,after['indices']);vo=ioff=0
  for p in ps:
   n=old['accessors'][p['attributes']['POSITION']]['count'];cnt=old['accessors'][p['indices']]['count']
   for k,i in p['attributes'].items():np.testing.assert_array_equal(arr(old,b,i),a[k][vo:vo+n])
   np.testing.assert_array_equal(arr(old,b,p['indices']),idx[ioff:ioff+cnt].astype(np.int64)-vo)
   np.testing.assert_array_equal(a['COLOR_0'][vo:vo+n],np.tile(np.array(old['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor'][:3],dtype=np.float32),(n,1)))
   vo+=n;ioff+=cnt
 for oa,na in zip(old['animations'],jj['animations']):
  assert oa['channels']==na['channels']
  for os,ns in zip(oa['samplers'],na['samplers']):
   for k in ['input','output']:np.testing.assert_array_equal(arr(old,b,os[k]),arr(jj,bb,ns[k]))
 for os,ns in zip(old['skins'],jj['skins']):
  np.testing.assert_array_equal(arr(old,b,os['inverseBindMatrices']),arr(jj,bb,ns['inverseBindMatrices']))
 assert old['nodes']==jj['nodes'];return out,reports
for color in ('black','tan'):
 name=f'harbor_operator_{color}_v121.glb';d=(models/name).read_bytes();out,report=optimize(d);(models/f'harbor_operator_{color}_v234.glb').write_bytes(out);print(color,len(d),len(out),report)
