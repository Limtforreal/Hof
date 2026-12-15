import json, pathlib, re, subprocess, struct, numpy as np, sys
root=pathlib.Path(__file__).resolve().parents[1]; old=pathlib.Path(sys.argv[1]); s=(old/'aegis_webgpu/aegis_01_catalogs_and_math.js').read_text(); w=(old/'aegis_webgpu/aegis_05_weapons_and_glb.js').read_text()
js='\n'.join(re.search(r'  const '+n+r' = (.*?);\n',s if n not in ['WEAPON_GLB_FIT','WEAPON_SOCKETS'] else w,re.S).group(0) for n in ['WEAPONS','ATTACHMENTS','SCOPES','SKINS','WEAPON_GLB_FIT','WEAPON_SOCKETS'])+'\nconsole.log(JSON.stringify({WEAPONS,ATTACHMENTS,SCOPES,SKINS,WEAPON_GLB_FIT,WEAPON_SOCKETS}));'
data=json.loads(subprocess.check_output(['node','-e',js]));
for x in data['WEAPONS']:
 f=x['id']+'.glb'; x['file']=f if (root/'assets/models/weapons'/f).exists() else None
(root/'src/catalog.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
# Preserve original arm mesh/material buffers; add actual glTF skin and inverse bind matrices.
p=root/'assets/models/hands/fps_hands.glb'; raw=p.read_bytes(); n=struct.unpack_from('<I',raw,12)[0]; src=json.loads(raw[20:20+n]); b=raw[28+n:];
for side,parts in [('left',[0,1,2]),('right',[5,6])]:
 j=json.loads(json.dumps(src)); buf=bytearray(b); j['nodes']=[]; j['skins']=[]; j['scenes']=[{'nodes':[0,*range(3,3+len(parts))]}]; j['scene']=0
 j['nodes']=[{'name':'Forearm','children':[1]},{'name':'Wrist','translation':[0,0,0],'children':[2]},{'name':'Palm','translation':[0,0,0]}]
 def add(a,typ,comp):
  while len(buf)%4:buf.append(0)
  off=len(buf);bb=a.tobytes();buf.extend(bb); vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(bb)}); ai=len(j['accessors']);j['accessors'].append({'bufferView':vi,'componentType':comp,'count':len(a),'type':typ});return ai
 ib=add(np.tile(np.eye(4,dtype='<f4').reshape(1,16),(3,1)), 'MAT4',5126); j['skins']=[{'name':side+' skin','joints':[0,1,2],'skeleton':0,'inverseBindMatrices':ib}]
 for ix in parts:
  node=src['nodes'][ix]; mi=node['mesh']; mesh=json.loads(json.dumps(src['meshes'][mi]));
  for prim in mesh['primitives']:
   a=src['accessors'][prim['attributes']['POSITION']];bv=src['bufferViews'][a['bufferView']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0); pos=np.ndarray((a['count'],3),dtype='<f4',buffer=b,offset=off,strides=(bv.get('byteStride',12),4)); joints=np.zeros((len(pos),4),dtype='<u2'); weights=np.zeros((len(pos),4),dtype='<f4');
   if ix in [0,5]:
    t=np.clip((.08-pos[:,1])/.08,0,1);joints[:,1]=1;weights[:,0]=1-t;weights[:,1]=t
   else: joints[:,0]=2;weights[:,0]=1
   prim['attributes']['JOINTS_0']=add(joints,'VEC4',5123);prim['attributes']['WEIGHTS_0']=add(weights,'VEC4',5126)
  j['meshes'].append(mesh);j['nodes'].append({'name':node['name'],'mesh':len(j['meshes'])-1,'skin':0})
 j['buffers'][0]['byteLength']=len(buf);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buf.extend(b'\0'*((-len(buf))%4));out=struct.pack('<III',0x46546c67,2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf;(p.parent/('rigged_'+side+'.glb')).write_bytes(out)
print('migrated',len(data['WEAPONS']),'catalog entries',sum(bool(x['file']) for x in data['WEAPONS']),'direct models')
