const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8'),ctx=vm.createContext({modules:{},console});
for(const [a,b] of [['presentation.js','combat-audio.js'],['weapon-calibration.js','actor-motion.js'],['loadout.js','weapon-visuals.js'],['weapon-visuals.js','graphics.js']])vm.runInContext(s.slice(s.indexOf(`modules['${a}']=`),s.indexOf(`modules['${b}']=`)),ctx);
{const a=s.indexOf("modules['vfx173.js']="),z=s.indexOf('\n})();',a)+6;vm.runInContext(s.slice(a,z),ctx);}
const {buildWeaponVisuals}=ctx.modules['weapon-visuals.js'];let uid=0;
class Vec{constructor(...a){this.set(...a)}set(...a){this.a=a}setAll(a){this.a=[a,a,a]}}
class Node{constructor(name){this.name=name;this.position=new Vec();this.scaling=new Vec();this.rotation={};this.children=[]}set parent(p){this._parent=p;p?.children?.push(this)}getChildMeshes(){return this.children.flatMap(n=>[...(n.getTotalVertices?[n]:[]),...n.getChildMeshes()])}dispose(){this.disposed=true}}
class Mat{constructor(name){this.name=name;this.uniqueId=++uid;this.diffuseTexture=null;this.bumpTexture=null;this.alpha=1}clone(name){return Object.assign(new Mat(name),this,{name,uniqueId:++uid})}dispose(){}}
class Mesh extends Node{constructor(n){super(n);this.mat=null;this.uv=false}getTotalVertices(){return 3}isVerticesDataPresent(){return this.uv}getVerticesData(){return [0,0,0,1,0,0,0,1,0]}setVerticesData(k,d){this.uv=d.length===6}setEnabled(v){this.enabled=v}}
class Tex{constructor(url){this.url=url}dispose(){}}
class Multi extends Mat{constructor(n){super(n);this.subMaterials=[]}}
const B={TransformNode:Node,Vector3:Vec,Color3:Vec,StandardMaterial:Mat,PBRMaterial:Mat,MultiMaterial:Multi,Texture:Tex,DirectionalLight:Node,MeshBuilder:new Proxy({},{get:()=>n=>new Mesh(n)})};
const mk=(n,mat=new Mat(n))=>Object.assign(new Mesh(n),{material:mat});
(async()=>{for(const safe of [false,true])for(const original of [false,true]){
const rig=new Node('rig'),baseRoot=new Node('base');baseRoot.parent=rig;
const body=mk('future weapon body'),clear=mk('lens'),mixed=mk('mixed');mixed.material=new Multi('mixed');const lens=new Mat('glass');mixed.material.subMaterials=[new Mat('housing'),lens];for(const m of [body,clear,mixed])m.parent=baseRoot;
const assets=[];const asset=async(file,root)=>{const n=new Node(file);n.parent=root;const solid=mk('future solid'),glass=mk('glass'),transparent=mk('transparent'),flag=mk('special');transparent.material.alpha=.3;flag.metadata={gltf:{extras:{camoExclude:true}}};for(const m of [solid,glass,transparent,flag])m.parent=n;assets.push({solid,glass,transparent,flag});return {root:n,a:{meshes:[solid,glass,transparent,flag]},dispose(){}}};
const v=await buildWeaponVisuals(B,{},rig,{a:{meshes:[body,clear,mixed]}},{id:'a5_carbine',cat:'ar'},{},{optic:'red_dot',muzzle:'monolithic',underbarrel:'vert_grip',laser:'red_laser',grip:'rubber_grip',mag:'none',charm:'charm_stardrop'},original?null:{file:'assets/camos/future_new.jpg',reactive:true},asset,{safe});
const surfaces=rig.getChildMeshes(),colored=surfaces.filter(m=>m.material?.diffuseTexture);assert.equal(!!body.material.diffuseTexture,!original);assert.equal(body.material.diffuseTexture?.url,original?undefined:'assets/camos/future_new.jpg');assert.equal(clear.material.diffuseTexture,null);assert.equal(mixed.material.subMaterials[1],lens);assert.equal(!!mixed.material.subMaterials[0].diffuseTexture,!original);
for(const a of assets){assert.equal(!!a.solid.material.diffuseTexture,!original);for(const m of [a.glass,a.transparent,a.flag])assert.equal(m.material.diffuseTexture,null)}
for(const n of ['rear grip wrap','rear grip cap','rear grip strap']){const m=surfaces.find(x=>x.name===n);assert(m);const rubber=n==='rear grip wrap'/* 3.7.0: the wrap is the stippled rubber (grip role) and keeps its finish */;assert.equal(!!m.material.diffuseTexture,!original&&!rubber,n);if(!original)assert(m.uv)}assert.equal(surfaces.find(x=>x.name==='laser emitter').material.diffuseTexture,null);v.advance(1,.016,'ultra');if(!original&&!safe)assert(colored.every(m=>m.material.emissiveTexture===body.material.diffuseTexture));v.dispose();
}console.log('PASS 4 complete material-pipeline scenarios: future imported assets, procedural rear grip, optics, original finish, safe mode, UV fallback, transparent and FX exclusions, reactive texture sharing');})().catch(e=>{console.error(e);process.exit(1)});
