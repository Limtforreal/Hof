import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildWorld} from '../src/world.js';
import {createGraphics,ENVIRONMENTS} from '../src/graphics.js';
class V {constructor(...v){this.set(...v)}set(x=0,y=0,z=0){Object.assign(this,{x,y,z});}}
class C {constructor(r=0,g=0,b=0){Object.assign(this,{r,g,b})} static FromHexString(s){return new C(...[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255))}static White(){return new C(1,1,1)}static Black(){return new C()}scale(v){return new C(this.r*v,this.g*v,this.b*v)}}
class M {constructor(name){this.name=name}}
const loaded=[],pending=[];
class T {constructor(url){this.url=url;loaded.push(url)} dispose(){this.disposed=true}}T.SKYBOX_MODE=5;
class Cube extends T {constructor(url,s,ext,noMip,files,onLoad,onError){super(url);pending.push({tex:this,onLoad,onError})}}
const mesh=(name)=>({name,position:new V(),rotation:new V(),setEnabled(v){this.enabled=v}});
const B={Vector3:V,Color3:C,Color4:C,StandardMaterial:M,PBRMaterial:M,Texture:T,CubeTexture:Cube,PointLight:class {constructor(n,v){this.position=v}},MeshBuilder:{CreateBox:mesh,CreateGround:mesh},Mesh:{MergeMeshes:(arr)=>mesh('merged')}};
for(const mobile of [true,false]){
 const scene={imageProcessingConfiguration:{}},light=()=>({position:new V(),direction:new V()});const world=buildWorld(B,scene,null,{mobile});const g=createGraphics(B,scene,light(),light(),world,{mobile});
 g.quality('high');g.select('night');pending.at(-1).onLoad();g.select('dusk');pending.at(-1).onLoad();g.quality('low');g.select('overcast');pending.at(-1).onError('simulated');g.select('off');g.quality('auto');
 const safe=createGraphics(B,scene,light(),light(),world,{mobile,safe:true});const count=pending.length;safe.select('night');assert.equal(pending.length,count);
}
const base='/mnt/data/AEGIS2_ALPHA/';
for(const f of loaded){if(f.includes('alpha06/')&&!f.endsWith('.png')){for(const side of ['px','nx','py','ny','pz','nz'])assert(fs.existsSync(f+'_'+side+'.jpg'),f);continue;}assert(fs.existsSync(f)||fs.existsSync(base+f),f);}
assert.equal(Object.keys(ENVIRONMENTS).length,3);console.log('PASS: graphics control-flow using test doubles, texture paths, cube faces, fallback and safe mode (not GPU rendering)');
