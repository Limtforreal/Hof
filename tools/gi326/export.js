// static geometry -> window.__ex = {meta,bin}; world space, thin instances expanded
const skip=/skybox|ocean|sea|water|foam|wave|spent brass|crane floodlight (luminous|soft)|muzzle|lightning|rain|contact|tire|baked|light pool|scorch|scars|^war |chainlink|collider|operator|weapon|bullet|fence$|^winter (bulbs|flakes|fire|wires|lanterns|snow bank|santa)/i;
const T=BABYLON.Vector3,out=[],P=[],I=[];let vo=0;const mats={};
for(const m of scene.meshes){if(!m.getTotalVertices?.()||!m.isEnabled()||!m.isVisible||m.skeleton||m.infiniteDistance||m.getScene()!==scene)continue;
 if(m.parent&&!m.isWorldMatrixFrozen)continue;if(skip.test(m.name)||/chainlink|fence|skybox/i.test(m.material?.name||''))continue;
 let root=m;while(root.parent)root=root.parent;if(/view|rig|bot|actor|camera/i.test(root.name)&&root!==m)continue;
 m.computeWorldMatrix(true);const w=m.getWorldMatrix(),p=m.getVerticesData('position'),ix=m.getIndices(),col=m.getVerticesData('color');if(!ix)continue;
 const mm=m.material,mn=mm?.name||'none';if(!mats[mn]){const t=mm?.albedoTexture||mm?.diffuseTexture,c=mm?.albedoColor||mm?.diffuseColor,e=mm?.emissiveColor;mats[mn]={tex:t?.url||t?.name||null,embedded:!!(t&&!/^assets|\.(webp|jpg|png)$/.test(t.name||'')),color:c?[c.r,c.g,c.b]:[.5,.5,.5],emissive:e?[e.r,e.g,e.b]:[0,0,0],cut:mm?.needAlphaTesting?.()||false};}
 const ins=m.thinInstanceCount?m.thinInstanceGetWorldMatrices():[null];let g=1;if(col){g=0;for(let i=0;i<col.length;i+=4)g+=col[i];g/=col.length/4;}
 const flip=w.determinant()<0;
 for(const t of ins){const M=t?t.multiply(w):w;const a=new Float32Array(p.length),v=new T(),r=new T();for(let i=0;i<p.length;i+=3){v.set(p[i],p[i+1],p[i+2]);T.TransformCoordinatesToRef(v,M,r);a[i]=r.x;a[i+1]=r.y;a[i+2]=r.z;}
  P.push(a);I.push(Uint32Array.from(ix));out.push({n:m.name,mat:mn,v:p.length/3,i:ix.length,g});}}
const tot=P.reduce((s,a)=>s+a.byteLength,0)+I.reduce((s,a)=>s+a.byteLength,0),buf=new Uint8Array(tot);let o=0;for(let k=0;k<P.length;k++){buf.set(new Uint8Array(P[k].buffer),o);o+=P[k].byteLength;buf.set(new Uint8Array(I[k].buffer),o);o+=I[k].byteLength;}
const lights=scene.lights.map(l=>({n:l.name,on:l.isEnabled(),i:l.intensity,d:[l.diffuse.r,l.diffuse.g,l.diffuse.b],p:l.position?.asArray(),dir:l.direction?.asArray(),a:l.angle}));
let bin='';for(let i=0;i<buf.length;i+=32768)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+32768));
return {meta:{meshes:out,mats,lights},b64:btoa(bin)};
