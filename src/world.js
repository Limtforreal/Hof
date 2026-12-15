export const half=[35.5,29.5];
export const spawns={blue:[[-33,-9],[-33,0],[-33,9]],red:[[33,-9],[33,0],[33,9]]};
export const objects=[]; export const ramps=[];
const box=(x,z,w,d,h,kind,y=0)=>objects.push({x,z,w,d,h,kind,y});
const cargo=(x,z,axis,c,y=0,open=false,len=9.2)=>{const w=axis==='x'?len:3.4,d=axis==='x'?3.4:len;if(open){for(const s of [-1,1])axis==='x'?box(x,z+s*1.59,w,.22,3.1,c,y):box(x+s*1.59,z,.22,d,3.1,c,y);box(x,z,w,d,.22,c,y+2.88);}else box(x,z,w,d,3.1,c,y);};
for(const s of [-1,1]){const z=s*21;cargo(-20,z,'x',s<0?'red':'green');cargo(-20,z,'x','dark',3.1);cargo(-9.1,z,'x','green');cargo(9.1,z,'x','red');cargo(20,z,'x','blue');cargo(20,z,'x','dark',3.1);cargo(0,z,'z','blue',0,true,8.6);cargo(0,z,'z','red',3.1,false,8.6);cargo(-29,s*19,'z','blue');cargo(29,s*19,'z','green');}
for(const s of [-1,1]){cargo(s*28,0,'z',s<0?'blue':'red',0,false,7);cargo(s*12.1,s*6.3,'z',s<0?'green':'red',0,false,6.8);box(s*5.7,-s*4.6,4.1,1,1.25,'concrete');box(s*11.6,-s*9.9,4.1,1,1.25,'concrete');for(const [x,z] of [[19,-7.3],[23,8.6],[23,10.6]])box(s*x,s*z,1.6,1.6,1.35,'wood');box(s*31.7,-s*16,1,4.1,1.25,'concrete');}
ramps.push({x:-29,z:-10.4,sign:-1},{x:29,z:10.4,sign:1});
export function blocked(x,z,y=0,r=.42,height=1.7){return Math.abs(x)>half[0]-r||Math.abs(z)>half[1]-r||objects.some(o=>y+height>o.y+.05&&y<o.y+o.h-.05&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r);}
export function floorAt(x,z,y){let h=0;for(const r of ramps)if(Math.abs(x-r.x)<1.4&&Math.abs(z-r.z)<4){const rh=3.1*(.5+r.sign*(z-r.z)/8);if(y>=rh-.25)h=Math.max(h,rh);}for(const o of objects)if(Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2&&y>=o.y+o.h-.22)h=Math.max(h,o.y+o.h);return h;}
export function clearLine(x,z,X,Z){const n=Math.ceil(Math.hypot(X-x,Z-z)/.35);for(let i=1;i<n;i++)if(blocked(x+(X-x)*i/n,z+(Z-z)*i/n,0,.05))return false;return true;}
const nodes=[];for(let x=-32;x<=32;x+=4)for(let z=-28;z<=28;z+=4)if(!blocked(x,z))nodes.push([x,z]);const edges=nodes.map((a,i)=>nodes.flatMap((b,j)=>i!==j&&Math.hypot(a[0]-b[0],a[1]-b[1])<6&&clearLine(...a,...b)?[j]:[]));
export function path(x,z,X,Z){const nearest=(x,z)=>nodes.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(nodes[best][0]-x,nodes[best][1]-z)?i:best,0);let a=nearest(x,z),b=nearest(X,Z),q=[a],prev=new Map([[a,-1]]);for(let i=0;i<q.length&&!prev.has(b);i++)for(const j of edges[q[i]])if(!prev.has(j)){prev.set(j,q[i]);q.push(j);}if(!prev.has(b))return [];let result=[];for(let i=b;i!==-1;i=prev.get(i))result.unshift(nodes[i]);return result;}
export function buildWorld(B,s,shadow,{mobile=false}={}){
 const V=B.Vector3,C=B.Color3,colors={red:'#85443b',blue:'#395b77',green:'#50694e',dark:'#454e56',concrete:'#9b9a8d',wood:'#806247'};
 const mats={},staticGroups=new Map(),normalPairs=[]; const textureRoot='assets/textures/';
 const tex=(name)=>{const t=new B.Texture(textureRoot+name+'.jpg',s);t.anisotropicFilteringLevel=mobile?2:8;return t;};
 function mat(name,color,texture){const metal=['red','blue','green','dark','steel'].includes(name);let m;
  if(mobile){m=new B.StandardMaterial(name,s);m.diffuseColor=C.FromHexString(color);m.specularColor=new C(metal?.22:.07,metal?.22:.07,metal?.22:.07);m.specularPower=metal?48:18;if(texture){m.diffuseTexture=tex(texture);m.diffuseColor=C.White();const normal=tex(texture==='ocean_water'?'water_normal':texture+'_normal');normal.gammaSpace=false;normal.level=.35;normalPairs.push([m,normal]);} }
  else{m=new B.PBRMaterial(name,s);m.albedoColor=C.FromHexString(color);m.roughness=metal?.65:.83;m.metallic=metal?.38:.02;if(texture){m.albedoTexture=tex(texture);m.albedoColor=C.White();const normal=tex(texture==='ocean_water'?'water_normal':texture+'_normal');normal.gammaSpace=false;normal.level=.50;m.bumpTexture=normal;normalPairs.push([m,normal]);if(['red','blue','green','dark','concrete','wood','asphalt'].includes(name)){m.metallicTexture=tex('alpha05/'+texture+'_mr');m.metallicTexture.gammaSpace=false;m.useRoughnessFromMetallicTextureGreen=true;m.useRoughnessFromMetallicTextureAlpha=false;m.useMetallnessFromMetallicTextureBlue=true;}}}return m;
 }
 for(const [k,c] of Object.entries(colors))mats[k]=mat(k,c,['red','blue','green','dark'].includes(k)?'container_'+k:k==='concrete'?'concrete_wall':'wood_planks');
 const steel=mat('steel','#46535d','rusty_metal'),paint=mat('paint','#c3a04f'),black=mat('rubber','#252b30'),water=mat('water','#334657','ocean_water');
 const lampMat=new B.StandardMaterial('lamp glass',s);lampMat.emissiveColor=C.FromHexString('#ffe4b2');lampMat.disableLighting=true;
 const make=(name,x,y,z,w,h,d,m,solid=false)=>{const a=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},s);a.position.set(x,y,z);a.material=m;a.isPickable=solid;a.receiveShadows=true;if(solid)shadow?.addShadowCaster(a);else{if(!staticGroups.has(m))staticGroups.set(m,[]);staticGroups.get(m).push(a);}return a;};
 const ground=B.MeshBuilder.CreateGround('dock',{width:76,height:64},s);ground.material=mat('asphalt','#646b6f','shipment_asphalt');ground.material.roughness=.72;ground.material.metallic=.04;for(const t of [ground.material.metallicTexture,ground.material.albedoTexture,ground.material.diffuseTexture,ground.material.bumpTexture,normalPairs.find(a=>a[0]===ground.material)?.[1]])if(t)t.uScale=t.vScale=10;ground.receiveShadows=true;ground.isPickable=false;
 const sea=B.MeshBuilder.CreateGround('harbor water',{width:180,height:180},s);sea.position.y=-.85;sea.material=water;sea.isPickable=false;for(const t of [water.diffuseTexture,water.albedoTexture,water.bumpTexture,normalPairs.find(a=>a[0]===water)?.[1]])if(t)t.uScale=t.vScale=14;
 for(const o of objects){make('cover',o.x,o.y+o.h/2,o.z,o.w,o.h,o.d,mats[o.kind],true);if(o.h>2&&Math.min(o.w,o.d)>.5&&Math.max(o.w,o.d)>3&&['red','blue','green','dark'].includes(o.kind)){const long=o.w>o.d;for(let i=-Math.max(o.w,o.d)/2+.4;i<Math.max(o.w,o.d)/2;i+=.65)for(const k of [-1,1])make('rib',o.x+(long?i:k*(o.w/2+.02)),o.y+o.h/2,o.z+(long?k*(o.d/2+.02):i),.065,o.h-.32,.065,steel);}}
 for(const o of objects){if(o.h<2.8||Math.min(o.w,o.d)<2||!['red','blue','green','dark'].includes(o.kind))continue;const alongX=o.w>o.d;for(const sign of [-1,1]){const end=sign*(Math.max(o.w,o.d)/2+.025);for(const t of [-.95,-.32,.32,.95])make('locking bar',o.x+(alongX?end:t),o.y+1.55,o.z+(alongX?t:end),.085,2.55,.085,steel);for(const y of [.18,2.94])make('door frame',o.x+(alongX?end:0),o.y+y,o.z+(alongX?0:end),alongX?.09:Math.min(o.w,o.d),.13,alongX?Math.min(o.w,o.d):.09,steel);}}
 for(const r of ramps){let a=make('ramp',r.x,1.42,r.z,2.8,.25,8.58,steel);a.rotation.x=-r.sign*Math.atan2(3.1,8);for(const k of [-1,1]){let rail=make('rail',r.x+k*1.35,2.3,r.z,.08,.08,8.58,paint);rail.rotation.x=a.rotation.x;for(const dz of [-3,0,3])make('rail post',r.x+k*1.35,3.1*(.5+r.sign*dz/8)+.46,r.z+dz,.075,.92,.075,steel);}}
 // Perimeter is unchanged for physics and ray picking; upper bands and posts are decorative.
 for(const x of [-36.5,36.5]){make('quay fence',x,1.6,0,.25,3.2,61,steel,true);for(let z=-28;z<=28;z+=4)make('bollard',x,1.75,z,.34,3.5,.34,black);}
 for(const z of [-30.5,30.5]){make('quay fence',0,1.6,z,73,3.2,.25,steel,true);for(let x=-32;x<=32;x+=4)make('bollard',x,1.75,z,.34,3.5,.34,black);}
 for(const x of [-34,34])for(const z of [-27,27]){make('tower',x,5,z,.4,10,.4,steel);make('floodlight',x,10,z,2,.4,.7,lampMat);}
 // Harbor silhouettes beyond the playable bounds, with no gameplay colliders.
 for(const z of [-44,44])for(const x of [-19,19]){for(const k of [-1,1])make('crane',x+k*5,8,z,.65,16,.65,steel);make('crane beam',x,16,z,15,.7,.7,paint);make('crane boom',x,15,z+(z<0?7:-7),.8,.8,15,steel);}
 for(const x of [-53,53]){make('freighter hull',x,.0,0,12,5,53,black);make('freighter deck',x,2.7,0,11,.4,52,steel);make('bridge',x,5.4,-17,8,5,8,mats.dark);for(const z of [-8,4,15]){make('deck cargo',x-2,4.4,z,3.4,3.1,9,mats.red);make('deck cargo',x+2,4.4,z,3.4,3.1,9,mats.blue);}make('bridge window',x,6.6,-12.95,6,.55,.06,lampMat);}
 // Painted lanes and safety lines are visible but not pickable.
 for(let z=-26;z<27;z+=4)for(const x of [-34,34])make('mark',x,.015,z,1.4,.018,.12,paint);
 for(const z of [-27,27])for(let x=-32;x<=32;x+=4)make('mark',x,.018,z,2,.018,.11,paint);
 for(const [x,z] of [[-21,0],[0,0],[21,0]])for(const k of [-1,1]){make('zone paint',x+k*3.5,.018,z,.13,.018,2.4,paint);make('zone paint',x,.018,z+k*3.5,2.4,.018,.13,paint);}
 // Merge decorative meshes by material; retain original collision meshes for raycasting.
 for(const [m,group] of staticGroups){if(group.length>1){const batch=B.Mesh.MergeMeshes(group,true,true,undefined,false,false);if(batch){batch.name='decor '+m.name;batch.material=m;batch.isPickable=false;batch.receiveShadows=true;}}}
 function decalMat(name,file,color,alpha){const m=new B.StandardMaterial(name,s);m.diffuseTexture=new B.Texture(textureRoot+'alpha06/'+file+'.png',s);m.diffuseTexture.hasAlpha=true;m.useAlphaFromDiffuseTexture=true;m.diffuseColor=C.FromHexString(color);m.emissiveColor=C.FromHexString(color);m.specularColor=C.Black();m.disableLighting=true;m.alpha=alpha;m.disableDepthWrite=true;return m;}
 const contact=decalMat('contact shade','contact','#10151a',.38),pool=decalMat('dock pool','pool','#e1bd83',.13);const pools=[];let shades=[];
 function decal(name,x,z,w,d,m,y){const a=B.MeshBuilder.CreateGround(name,{width:w,height:d},s);a.position.set(x,y,z);a.material=m;a.isPickable=false;return a;}
 for(const o of objects)if(o.y===0&&Math.min(o.w,o.d)>.5)shades.push(decal('ambient contact',o.x,o.z,o.w+2.2,o.d+2.2,contact,.012));
 for(const [x,z] of [[-30,-24],[30,-24],[-30,24],[30,24],[0,-19],[0,19]])pools.push(decal('light pool',x,z,17,15,pool,.014));
 function mergeDecals(arr,material){if(arr.length<2)return arr;const m=B.Mesh.MergeMeshes(arr,true,true,undefined,false,false);if(!m)return arr;m.material=material;m.isPickable=false;return [m];}
 shades=mergeDecals(shades,contact);const poolBatch=mergeDecals(pools,pool);
 return {ground,setLampLevel(level,q){lampMat.emissiveColor=C.FromHexString('#ffe4b2').scale(.35+level*.65);pool.alpha=.16*level;for(const m of poolBatch)m.setEnabled(level>0&&q!=='low');},setQuality(q,safe){for(const [m,n] of normalPairs)m.bumpTexture=(!safe&&(!mobile||q==='high')&&q!=='low')?n:null;for(const a of shades)a.setEnabled(!safe&&q!=='low');if(safe)for(const a of poolBatch)a.setEnabled(false);}};
}
