const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../src/aegis-2.0.0.js','utf8'),html=fs.readFileSync(__dirname+'/../index.html','utf8');
assert(html.includes('src/aegis-2.0.0.js?v=200'));assert(src.includes('HOF UI 2.0.0 · UNIVERSAL HIT FX'));
const modules={};const a=src.indexOf("modules['tracer-polish.js']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number});
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}copyFrom(v){return this.set(v.x,v.y,v.z)}clone(){return new V(this.x,this.y,this.z)}subtractInPlace(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/n,this.y/n,this.z/n)}scaleToRef(n,out){return out.set(this.x*n,this.y*n,this.z*n)}addToRef(v,out){return out.set(this.x+v.x,this.y+v.y,this.z+v.z)}static Distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)}}
let creates=0;const B={Vector3:V,Color3:{FromHexString:s=>s},MeshBuilder:{CreateLines:(name,opts)=>{creates++;assert.equal(opts.points.length,2);return {position:new V(),scaling:new V(),setEnabled(v){this.enabled=v}}},CreateCylinder(){throw Error('solid cylinder forbidden')},CreateSphere(){throw Error('solid projectile forbidden')}}};
const ray={origin:new V(0,0,0),direction:new V(0,0,1)};const ctx={B,modules,Math,Number,scene:{},cam:{getForwardRay:()=>ray},vec:(...v)=>new V(...v),touchMode:true,appliedRender:{q:'high'},vfxSafe:false,fxFor:()=>['#00ccff','#aaeeff'],turnFromY:()=>({}),clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};vm.createContext(ctx);
const start=src.indexOf('// 1.9.9: use true line'),end=src.indexOf('const impactPool=[]',start);vm.runInContext("const tracerPool=[],tracerPolish=modules['tracer-polish.js'];\n"+src.slice(start,end)+"\nglobalThis.t={addTracer,advanceTracers,tracerPool,worldFxVisible};",ctx);const {t}=ctx;
function reset(){t.advanceTracers(1,false);ray.origin.set(0,0,0);ray.direction.set(0,0,1);}
// Close wall: no line even after advancing. No emission ahead of the near guard.
t.addTracer(new V(0,0,.5),new V(0,0,1),'original');t.advanceTracers(.02,true);assert(t.tracerPool.every(x=>!x.line.enabled));reset();
// Normal fire: start hidden, then visible beyond the guard. Verify endpoints.
t.addTracer(new V(0,0,.5),new V(0,0,40),'original');let tr=t.tracerPool.find(x=>x.live);assert(!tr.line.enabled);t.advanceTracers(.02,true);assert(tr.line.enabled);assert(tr.line.position.z-tr.line.scaling.y/2>=1.25-1e-8);assert(tr.line.scaling.y<=5.5+1e-8);assert.equal(tr.line.renderingGroupId,0);
// Camera moves ahead of tracer; it should disappear rather than enter viewmodel.
ray.origin.z=20;t.advanceTracers(.01,true);assert(!tr.line.enabled);reset();
// Incoming fire is clipped from the opposite direction too.
t.addTracer(new V(0,0,4),new V(0,0,.5),'original',true);tr=t.tracerPool.find(x=>x.live);t.advanceTracers(.01,true);assert(tr.line.enabled);assert(tr.line.position.z-tr.line.scaling.y/2>=1.25-1e-8);reset();
// Parallel near-camera shot must be hidden.
t.addTracer(new V(-4,0,.5),new V(4,0,.5),'original',true);t.advanceTracers(.02,true);assert(t.tracerPool.every(x=>!x.line.enabled));reset();
for(let i=0;i<30;i++)t.addTracer(new V(0,0,.5),new V(i,0,40),'original');assert.equal(t.tracerPool.length,12);assert.equal(creates,12);t.advanceTracers(1,true);assert(t.tracerPool.every(x=>!x.live&&!x.line.enabled));
assert(!t.worldFxVisible(new V(0,0,.9)));assert(t.worldFxVisible(new V(0,0,2)));assert(!t.worldFxVisible(new V(0,0,-3)));
assert(src.includes('s.vy=(s.vy-5.4*dt)*drag;s.vx*=drag;s.vz*=drag'));assert(src.includes('s.mesh.rotation.z+=s.spin*dt'));assert(src.includes('mesh.material.opacityTexture.isReady()'));assert(!src.includes("effekseerBridge.playImpact?.(kind,point)"));
console.log('PASS 2.0.0: no solid tracer geometry, close-wall suppression, forward/reverse/parallel clipping, camera motion, pool cap/reuse, texture readiness, preserved shard physics.');
