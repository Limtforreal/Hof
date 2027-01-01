const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const modules={};for(const name of ['tracer-polish.js','vfx-premium.js']){const a=src.indexOf("modules['"+name+"']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number,Float32Array,Uint8Array});}
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}copyFrom(v){return this.set(v.x,v.y,v.z)}subtractInPlace(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}addInPlace(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/n,this.y/n,this.z/n)}scaleToRef(n,out){return out.set(this.x*n,this.y*n,this.z*n)}addToRef(v,out){return out.set(this.x+v.x,this.y+v.y,this.z+v.z)}static Distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)}}
const B={Vector3:V};
let wisp=false;const ray={origin:new V(),direction:new V(0,0,1)},ctx={B,modules,Math,Number,Float32Array,performance:{now:()=>0},scene:{},cam:{getForwardRay:()=>ray},vec:(...v)=>new V(...v),touchMode:true,appliedRender:{q:'high'},stats:null,vfxSafe:false,$:()=>({value:'full'}),catalog:JSON.parse(fs.readFileSync(__dirname+'/../src/catalog.json','utf8')),config:{camo:'original'},weapon:{id:'ak47'},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),hitfx:{tier:()=>({wisp}),TRAIL:{nexus:2,cryo:4},TRAIL_LIFE:.42},WISP_LIFE:.36,hitLight344:()=>({sky:[.5,.5,.5],sun:[.5,.4,.3]}),vfxRgb:h=>h};vm.createContext(ctx);
const start=src.indexOf('const CAMO_FX='),end=src.indexOf("const vfx173=modules['vfx173.js']",start);vm.runInContext(src.slice(start,end)+"\nglobalThis.t={addTracer,advanceTracers,tracerPool,worldFxVisible,tracerTheme,activeTracerTheme,CAMO_TRACER_PROFILES};",ctx);const t=ctx.t;
function reset(){t.advanceTracers(1,false);ray.origin.set(0,0,0);ray.direction.set(0,0,1);}
function active(){return t.tracerPool.find(x=>x.live)}
function guard(tr){assert(tr.on);for(let i=2;i<12;i+=3)assert(tr.vertices[i]>=1.25-1e-6);}
function span(tr){const v=tr.vertices;return Math.hypot((v[3]+v[9]-v[0]-v[6])/2,(v[4]+v[10]-v[1]-v[7])/2,(v[5]+v[11]-v[2]-v[8])/2);}
function width(tr,k){const v=tr.vertices,i=k*3;return Math.hypot(v[i+6]-v[i],v[i+7]-v[i+1],v[i+8]-v[i+2]);}
t.addTracer(new V(.2,0,.5),new V(.2,0,1),'original');t.advanceTracers(.02,true);assert(t.tracerPool.every(x=>!x.on));reset();
t.addTracer(new V(.2,-.2,.5),new V(0,0,40),'original');let tr=active();assert(!tr.on);t.advanceTracers(.065,true);guard(tr);assert(span(tr)>3&&span(tr)<=tr.length+1e-6&&tr.length<6,'short streak, never a beam');for(const k of [0,1]){const z=(tr.vertices[k*3+2]+tr.vertices[k*3+8])/2;assert(Math.abs(width(tr,k)-Math.min(1.1,Math.max(z*tr.widthK,tr.widthMin)))<1e-3,'as thick on screen at the tail as at the head');}ray.origin.z=30;t.advanceTracers(.01,true);assert(!tr.on);reset();
t.addTracer(new V(.3,0,4),new V(.3,0,.5),'original',true);tr=active();t.advanceTracers(.01,true);guard(tr);reset();
t.addTracer(new V(-4,0,.5),new V(4,0,.5),'original',true);t.advanceTracers(.02,true);assert(!active().on);reset();
t.addTracer(new V(0,0,.5),new V(0,0,40),'original');t.advanceTracers(.02,true);assert(!active().on);reset();
wisp=true;t.addTracer(new V(.2,0,.5),new V(0,0,20),'original');t.advanceTracers(.04,true);tr=active();assert(tr.smoke&&tr.air.every(v=>v>0&&v<=1),'the wisp takes the light of the place');t.advanceTracers(.2,true);assert(tr.live&&tr.smoke&&!tr.on,'the wisp outlives the streak');t.advanceTracers(.3,true);assert(!tr.live);wisp=false;reset();
// A signature trail: behind the bullet from the start, outlives it, stays off the eye, and gives way to the next shot.
wisp=true;t.addTracer(new V(.2,-.2,.5),new V(0,0,20),'nexus');tr=active();assert(tr.trail===2&&!tr.smoky);t.advanceTracers(.04,true);assert(tr.smoke&&tr.w0<1&&tr.w1>4);for(let i=2;i<12;i+=3)assert(tr.wisp[i]>=.95-1e-6);t.advanceTracers(.3,true);assert(tr.live&&tr.smoke&&!tr.on);
t.addTracer(new V(.2,-.2,.5),new V(0,0,20),'nexus');t.addTracer(new V(.2,-.2,.5),new V(1,0,20),'nexus');const two=t.tracerPool.filter(x=>x.live&&x!==tr);assert(two.length===2&&two.every(x=>x.trailLife===.42),'pellets of one shot keep theirs');assert(tr.life<=.34+.09+tr.travelTime+1e-6);t.advanceTracers(.2,true);assert(!tr.live&&two.every(x=>x.live));t.advanceTracers(.4,true);assert(!active());
t.addTracer(new V(.3,0,4),new V(.3,0,20),'nexus',true);assert(active().trailLife<.3);t.advanceTracers(.02,true);assert(active().smoke);wisp=false;reset();
assert.equal(t.activeTracerTheme('original','a5_astral'),'astral');assert.equal(t.activeTracerTheme('original','hellrider'),'hellfire');assert.equal(t.activeTracerTheme('original','stg_solstice'),'solstice');assert.equal(t.activeTracerTheme('original','venomous_hole'),'venom');assert.equal(t.activeTracerTheme('cryo','a5_astral'),'cryo');
for(let i=0;i<60;i++)t.addTracer(new V(.2,0,.5),new V(i,0,40),'original');assert.equal(t.tracerPool.length,56);t.advanceTracers(1,true);assert(t.tracerPool.every(x=>!x.live&&!x.on));assert(!t.worldFxVisible(new V(0,0,.9)));assert(t.worldFxVisible(new V(0,0,2)));
reset();
const ids=['original',...ctx.catalog.SKINS.map(s=>s.id),'crimson_dragon','frost_dragon','hellfire','solstice','venom'];
assert.equal(Object.keys(t.CAMO_TRACER_PROFILES).length,ids.length);
const coreSet=new Set(),rimSet=new Set();
for(const id of ids){reset();t.addTracer(new V(.2,0,.5),new V(0,0,40),id);const tr=active(),theme=t.tracerTheme(id);assert.equal(tr.core,theme.glow);assert.equal(tr.rim,theme.rim);assert.notEqual(theme.glow,theme.rim);coreSet.add(theme.glow);rimSet.add(theme.rim);t.advanceTracers(.04,true);guard(tr);assert(tr.fade>0);}
assert.equal(coreSet.size,ids.length);assert.equal(rimSet.size,ids.length);
reset();t.addTracer(new V(.2,0,.5),new V(0,0,20),'original');tr=active();for(let k=0;k<4;k++)t.advanceTracers(.02,true);const sNear=span(tr);t.advanceTracers(tr.length/tr.speed*.8,true);assert(!tr.on||span(tr)<sNear,'tail drains into the target');t.advanceTracers(1,true);assert(!tr.live);
const vp=modules['vfx-premium.js'];assert.equal(vp.tier('original',ctx.catalog),0);assert.equal(vp.tier('forest_raid',ctx.catalog),1);assert.equal(vp.tier('cryo',ctx.catalog),2);assert.equal(vp.tier('aurora',ctx.catalog),3);assert.equal(vp.tier('frost_dragon',ctx.catalog),4);assert.equal(vp.tier('aurora',ctx.catalog,1),1);
for(const [id,el] of [['magma_core','fire'],['cryo','ice'],['circuit','electric'],['nexus','neon'],['gilded','gold'],['original','ballistic']])assert.equal(vp.element(id).id,el);
for(let l=0;l<4;l++)assert(vp.tracer(l+1,true,false).length>vp.tracer(l,true,false).length);
ctx.weapon.id='a5_astral';assert.equal(t.activeTracerTheme(),'astral');ctx.weapon.id='a5_frost_dragon';assert.equal(t.activeTracerTheme(),'frost_dragon');ctx.config.camo='aurora';assert.equal(t.activeTracerTheme(),'aurora');
console.log('PASS 23 unique two-tone camo palettes, native skins and pool reuse');
console.log('PASS 3.8.0 ribbon: short streak that drains into the target, constant on-screen width, 2 triangles, depth guard, close/reverse/parallel/axial cases, camera movement, smoke wisp, signature trails, pooling.');
