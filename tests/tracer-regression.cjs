const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const modules={};const a=src.indexOf("modules['tracer-polish.js']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number});
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}copyFrom(v){return this.set(v.x,v.y,v.z)}subtractInPlace(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/n,this.y/n,this.z/n)}scaleToRef(n,out){return out.set(this.x*n,this.y*n,this.z*n)}addToRef(v,out){return out.set(this.x+v.x,this.y+v.y,this.z+v.z)}static Distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)}}
let creates=0,ready=true;class Mesh{constructor(){creates++;this.position=new V()}setEnabled(v){this.enabled=v}updateVerticesData(kind,v,ext){assert.equal(kind,'position');assert(ext);this.vertices=Array.from(v)}}class VertexData{applyToMesh(m,updatable){assert(updatable);assert.equal(this.positions.length,12);assert.equal(this.indices.length,6);assert.equal(this.uvs.length,8)}}class Texture{constructor(url){assert(fs.existsSync(path.join(__dirname,'..',url)))}isReady(){return ready}}Texture.CLAMP_ADDRESSMODE=0;
const B={Vector3:V,Mesh,VertexData,Texture,VertexBuffer:{PositionKind:'position'},ShaderMaterial:class{constructor(n,s,sh,o){this.shader=sh;this.opts=o;this.values={};assert(o.needAlphaBlending);assert(sh.fragmentSource.includes("texture2D(trailMask,vUV).a"));}setTexture(k,v){this.values[k]=v}setColor3(k,v){this.values[k]=v}setFloat(k,v){this.values[k]=v}},Material:{MATERIAL_ALPHABLEND:2},Engine:{ALPHA_COMBINE:2},Color3:{FromHexString:s=>s,Black:()=>0},MeshBuilder:{CreateCylinder(){throw Error('solid cylinder forbidden')},CreateSphere(){throw Error('solid sphere forbidden')}}};
const ray={origin:new V(),direction:new V(0,0,1)},ctx={B,modules,Math,Number,Float32Array,scene:{},cam:{getForwardRay:()=>ray},vec:(...v)=>new V(...v),touchMode:true,appliedRender:{q:'high'},vfxSafe:false,catalog:JSON.parse(fs.readFileSync(__dirname+'/../src/catalog.json','utf8')),config:{camo:'original'},weapon:{id:'ak47'},clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};vm.createContext(ctx);
const start=src.indexOf('const CAMO_FX='),end=src.indexOf('const impactPool=[]',start);vm.runInContext(src.slice(start,end)+"\nglobalThis.t={addTracer,advanceTracers,tracerPool,worldFxVisible,tracerTheme,activeTracerTheme,CAMO_TRACER_PROFILES};",ctx);const t=ctx.t;
function reset(){t.advanceTracers(1,false);ray.origin.set(0,0,0);ray.direction.set(0,0,1);ready=true;}
function active(){return t.tracerPool.find(x=>x.live)}
function guard(tr){assert(tr.ribbon.enabled);for(let i=2;i<12;i+=3)assert(tr.ribbon.position.z+tr.ribbon.vertices[i]>=1.25-1e-7);assert(tr.mat.disableDepthWrite);assert(!tr.ribbon.isPickable);}
function span(tr){const v=tr.ribbon.vertices;return Math.hypot(v[6]-v[0],v[7]-v[1],v[8]-v[2]);}
function width(tr){const v=tr.ribbon.vertices;return Math.hypot(v[3]-v[0],v[4]-v[1],v[5]-v[2]);}
t.addTracer(new V(.2,0,.5),new V(.2,0,1),'original');t.advanceTracers(.02,true);assert(t.tracerPool.every(x=>!x.ribbon.enabled));reset();
t.addTracer(new V(.2,-.2,.5),new V(0,0,40),'original');let tr=active();assert(!tr.ribbon.enabled);t.advanceTracers(.065,true);guard(tr);assert(span(tr)>9&&span(tr)<=10.50001);assert(width(tr)>.075&&width(tr)<=.160001);assert.equal(tr.ribbon.renderingGroupId,0);ray.origin.z=30;t.advanceTracers(.01,true);assert(!tr.ribbon.enabled);reset();
t.addTracer(new V(.3,0,4),new V(.3,0,.5),'original',true);tr=active();t.advanceTracers(.01,true);guard(tr);reset();
t.addTracer(new V(-4,0,.5),new V(4,0,.5),'original',true);t.advanceTracers(.02,true);assert(!active().ribbon.enabled);reset();
t.addTracer(new V(0,0,.5),new V(0,0,40),'original');t.advanceTracers(.02,true);assert(!active().ribbon.enabled);reset();
ready=false;t.addTracer(new V(.2,0,.5),new V(0,0,40),'original');t.advanceTracers(.02,true);assert(!active().ribbon.enabled);ready=true;t.advanceTracers(.02,true);guard(active());reset();
for(let i=0;i<30;i++)t.addTracer(new V(.2,0,.5),new V(i,0,40),'original');assert.equal(t.tracerPool.length,12);assert.equal(creates,12);t.advanceTracers(1,true);assert(t.tracerPool.every(x=>!x.live&&!x.ribbon.enabled));assert(!t.worldFxVisible(new V(0,0,.9)));assert(t.worldFxVisible(new V(0,0,2)));
reset();
const ids=['original',...ctx.catalog.SKINS.map(s=>s.id),'crimson_dragon','frost_dragon'];
assert.equal(Object.keys(t.CAMO_TRACER_PROFILES).length,ids.length);
const coreSet=new Set(),rimSet=new Set();
for(const id of ids){reset();t.addTracer(new V(.2,0,.5),new V(0,0,40),id);const tr=active(),theme=t.tracerTheme(id);assert.equal(tr.mat.values.coreTint,theme.glow);assert.equal(tr.mat.values.rimTint,theme.rim);assert.notEqual(theme.glow,theme.rim);assert.equal(tr.mat.alphaMode,B.Engine.ALPHA_COMBINE);coreSet.add(theme.glow);rimSet.add(theme.rim);t.advanceTracers(.04,true);guard(tr);assert(tr.mat.values.fade>0);}
assert.equal(coreSet.size,ids.length);assert.equal(rimSet.size,ids.length);
ctx.weapon.id='stg44_godzilla';assert.equal(t.activeTracerTheme(),'godzilla_blue');ctx.weapon.id='a5_frost_dragon';assert.equal(t.activeTracerTheme(),'frost_dragon');ctx.config.camo='cosmic_nebula';assert.equal(t.activeTracerTheme(),'cosmic_nebula');
console.log('PASS 18 unique two-tone camo palettes, shader uniform binding, native skins and pool reuse');
console.log('PASS 2.1.4 ribbon: 10.5-unit length, bounded width, 2 triangles, depth guard, close/reverse/parallel/axial cases, camera movement, texture readiness, pooling.');
