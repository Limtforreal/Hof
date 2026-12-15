import {camoUV} from './presentation.js?v=1.0.0';
import {OPTIC_GEOMETRY} from './weapon-calibration.js?v=0.9.0';
import {OPTIC_FILES} from './loadout.js?v=0.7.0';
// Weapon-local visuals; never enable HDR or offscreen effects.
export async function buildWeaponVisuals(B,scene,rig,base,weapon,sockets,config,skin,asset,{safe=false}={}){
 const root=new B.TransformNode('loadout visuals',scene);root.parent=rig;
 const owned=[],loaded=[],surfaces=[],animated=[],cache=new Map();let tex=null,normal=null,laser=null,charm=null,boost=0;let dead=false;
 const V=(...a)=>new B.Vector3(...a),C=(...a)=>new B.Color3(...a);
 const sock=(name,fallback)=>sockets[name]||fallback;
 function own(x){owned.push(x);return x;}
 function groupMesh(m){m.renderingGroupId=1;m.isPickable=false;m.receiveShadows=false;surfaces.push(m);return m;}
 function material(n,color){const m=own(new B.StandardMaterial(n,scene));m.diffuseColor=C(...color);m.specularColor=C(.34,.36,.39);m.specularPower=64;m.maxSimultaneousLights=3;return m;}
 let metal=null;const getMetal=()=>metal||(metal=material('attachment finish',[.14,.15,.17]));
 function box(n,size,pos){const m=groupMesh(B.MeshBuilder.CreateBox(n,{width:size[0],height:size[1],depth:size[2]},scene));m.parent=root;m.position.set(...pos);m.material=getMetal();return m;}
 function cylinder(n,d,h,pos){const m=groupMesh(B.MeshBuilder.CreateCylinder(n,{diameter:d,height:h,tessellation:12},scene));m.parent=root;m.position.set(...pos);m.material=getMetal();return m;}
 function prepare(m,attachment=false){if(!m.getTotalVertices?.())return;groupMesh(m);if(attachment&&tex&&!m.isVerticesDataPresent?.('uv')){const pos=m.getVerticesData?.('position');if(pos?.length)m.setVerticesData('uv',camoUV(pos));}const original=m.material;if(!original)return;const tune=src=>{if(!src)return src;const uv=!!m.isVerticesDataPresent?.('uv');const cacheKey=src.uniqueId===undefined?null:src.uniqueId+':'+uv;if(cacheKey!==null&&cache.has(cacheKey))return cache.get(cacheKey);const clone=src.clone('weapon finish');if(!clone)return src;const mat=own(clone);if('roughness'in mat){if(typeof mat.roughness==='number')mat.roughness=Math.max(.3,Math.min(.85,mat.roughness));if(!mat.reflectionTexture&&typeof mat.metallic==='number')mat.metallic=Math.min(.38,mat.metallic);mat.maxSimultaneousLights=3;}if('specularPower'in mat)mat.specularPower=64;if(normal&&'bumpTexture'in mat&&!mat.bumpTexture&&m.isVerticesDataPresent?.('uv'))mat.bumpTexture=normal;if(tex&&uv){if('albedoTexture'in mat){mat.albedoTexture=tex;mat.albedoColor=C(1,1,1);mat.roughness=.40;mat.metallic=.22;mat.specularColor=C(.72,.78,.90);mat.specularPower=96;mat.environmentIntensity=.62;if(normal&&!mat.bumpTexture)mat.bumpTexture=normal;}else if('diffuseTexture'in mat){mat.diffuseTexture=tex;mat.diffuseColor=C(1,1,1);}if(!safe){mat.emissiveTexture=tex;mat.emissiveColor=C(.095,.095,.095);animated.push(mat);}}if(cacheKey!==null)cache.set(cacheKey,mat);return mat;};if(original.subMaterials){const multi=own(new B.MultiMaterial('weapon finishes',scene));multi.subMaterials=original.subMaterials.map(tune);m.material=multi;}else m.material=tune(original);}
 function dispose(){if(dead)return;dead=true;for(const a of loaded)a.dispose();root.dispose(false,false);for(const a of owned.reverse())a.dispose?.(false,false);tex?.dispose();normal?.dispose();key?.dispose();}
 let key=null;try{
 if(skin?.file){tex=new B.Texture(skin.file,scene);tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;}if(!safe){normal=new B.Texture('assets/textures/alpha07/weapon_micro_normal.png',scene);normal.level=.24;normal.uScale=normal.vScale=4;}
 for(const m of base.a.meshes)prepare(m);
 const add=async(file,point,scale=1,inherit=true)=>{const a=await asset(file,root);loaded.push(a);a.root.position.set(...point);a.root.scaling.setAll(scale);for(const m of a.a.meshes)if(m.getTotalVertices?.()){if(inherit)prepare(m,true);else groupMesh(m);}return a;};
 const muzzle=sock('muzzle',[0,0,-.5]).slice();let tip=muzzle.slice();
 const opticFile=OPTIC_FILES[config.optic];
 let sight=null;
 if(opticFile){const point=sock('optic',[0,.05,-.15]).slice();point[1]-=.001;const opticKey=opticFile.replace('.glb',''),lift=sockets.opticLift?.[opticKey]||0;if(lift>0){box('visual optic mount',[.028,lift+.002,.053],[point[0],point[1]+lift/2,point[2]]);point[1]+=lift;}await add('assets/models/optics/alpha08/'+opticFile,point);const g=OPTIC_GEOMETRY[opticKey];if(g)sight={center:[point[0],point[1]+g.centerY,point[2]+g.rearZ],clearHeight:g.clearHeight,magnified:!['red_dot','holo'].includes(config.optic)};}
 else {const p=sock('optic',[0,.05,-.15]);sight={center:[p[0],p[1]+.014,p[2]+.05],magnified:false,iron:true};}
 if(config.muzzle!=='none'){await add('assets/models/attachments/alpha08/att_'+config.muzzle+'.glb',muzzle);tip[2]-={monolithic:.176,compensator:.08,muzzle_brake:.072}[config.muzzle]||0;}
 let support=sock('forend',[0,-.04,-.28]).slice();
 if(config.underbarrel!=='none'){const point=sock('under',[0,-.04,-.28]).slice();point[1]+=.002;await add('assets/models/attachments/alpha08/att_'+config.underbarrel+'.glb',point);const drop={vert_grip:.055,stubby_grip:.033,angled_grip:.027}[config.underbarrel];if(drop)support=[point[0]-.009,point[1]-drop,point[2]+.006];}
 if(config.laser!=='none'){const p=sock('laser',[.025,.02,-.3]);await add('assets/models/attachments/alpha08/att_peq_laser.glb',p);const l=groupMesh(B.MeshBuilder.CreateSphere('laser emitter',{diameter:.009,segments:6},scene));l.parent=root;l.position.set(p[0]+.017,p[1],p[2]-.045);const m=own(new B.StandardMaterial('laser diode',scene));m.disableLighting=true;m.emissiveColor=config.laser==='red_laser'?C(1,.14,.08):C(.12,1,.28);l.material=m;laser=l;}
 // Integral magazine models cannot be split reliably: show a visible extension / sleeve, not a duplicate replacement.
 if(config.mag!=='none')await add('assets/models/attachments/alpha08/att_'+config.mag+'.glb',sock('mag',[0,-.11,-.2]));
 if(config.charm!=='none'){const p=sock('charm',[.026,.024,-.14]);charm=await add('assets/models/charms/'+config.charm+'.glb',p,config.charm==='charm_stardrop'?2.1:1.35,false);}
 if(!safe&&surfaces.length){key=new B.DirectionalLight('weapon-only fill',V(.35,-.65,-.65),scene);key.diffuse=C(.77,.86,1);key.specular=C(.65,.67,.7);key.intensity=.78;key.includedOnlyMeshes=surfaces;}
 const advance=(t,dt,quality,move=0,mode='all')=>{if(dead)return;boost=Math.max(0,boost-dt*1.5);if(tex&&!safe&&quality!=='low'&&mode!=='off'&&(skin?.reactive||mode==='all')){const speed=skin.sp||[.025,.012];const u=speed[0]||.018,v=speed[1]||.012;tex.uOffset=skin.reactive?(t*u)%1:0;tex.vOffset=skin.reactive?(t*v)%1:0;const pulse=skin.reactive?.12+.07*(.5+.5*Math.sin(t*2.1))+boost*.28:.05+.035*(.5+.5*Math.sin(t*1.4));for(const m of animated)m.emissiveColor.set(pulse,pulse,pulse);}else if(tex){tex.uOffset=tex.vOffset=0;const base=skin?.reactive ? .085 : .045;for(const m of animated)m.emissiveColor.set(base,base,base);}if(charm){charm.root.rotation.z=Math.sin(t*3.2)*(.08+move*.13);charm.root.rotation.x=Math.sin(t*2.1)*.10;}};
 return {root,dispose,advance,onKill(){boost=1;},tip,tipLocal:[...tip],laser,sight,support};
 }catch(e){dispose();throw e;}
}
