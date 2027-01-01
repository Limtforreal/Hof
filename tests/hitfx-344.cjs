// 3.44 hits, bullet marks and tracers: the tiers, the cards of each surface, and the real runtime on a small Babylon mock.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const modules={'graphics.js':{MAP300:'harbor'},'gi326.js':{at:()=>({sky:[.3,.35,.4],sun:[.5,.4,.3]})}};
for(const name of ['vfx173.js','hitfx344.js']){const a=src.indexOf("modules['"+name+"']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math});}
const hf=modules['hitfx344.js'],TIERS=['low','medium','high','ultra','epic'],KINDS=['metal','wood','concrete','dirt','water','step','character','head'];
// Low is the cheap path: fewest cards, no smoke or thrown light, the small sheet. Nothing gets cheaper going up.
for(const mobile of [true,false]){let last=null;for(const q of TIERS){const t=hf.tier(q,mobile);if(last)assert(t.cards>=last.cards&&t.marks>=last.marks&&t.far>=last.far);last=t;
 assert(t.cards+76<=hf.QUADS,'every card, streak and wisp fits in the one mesh');assert(t.marks<=hf.MAX_MARKS);assert(fs.existsSync(path.join(root,'assets/textures/hit'+t.sheet+'_v344.webp')));
 for(const kind of KINDS)for(const front of [true,false]){const p=hf.plan(kind,front,t);assert(p.length>=1&&p.length<=3);for(const [row,size,time,cover,tone] of p){assert(hf.DRAWN[hf.ROW[row]]&&size>0&&time>0&&cover>0&&cover<=1);assert(tone==='spark'||hf.ALBEDO[tone],tone);}assert(hf.plan(kind,front,t,3).length<=1,'pellets after the first add one card');}
 if(q==='low'){assert(!t.wisp&&!t.glow&&!t.rich&&t.sheet==='_lo');for(const k of KINDS)assert(hf.plan(k,true,t).length<=(k==='character'||k==='head'?2:1));}}}
for(const f of ['marks_v344','trails_v345'])assert(fs.existsSync(path.join(root,'assets/textures/'+f+'.webp')));
// 3.45: every special finish has a trail of its own, in the order the art was packed; plain guns and paint jobs keep the real streak.
{const names=fs.readFileSync(path.join(root,'tools/trails_v345/trails.py'),'utf8').match(/^NAMES = \{(.*)\}/m)[1].match(/'\w+'/g),cat=JSON.parse(fs.readFileSync(path.join(root,'src/catalog.json'),'utf8')),plain=['original','forest_raid','dune_stripe','city_grid','ice_splinter','contour'];assert.equal(names.length,15);
 assert.equal(new Set(Object.values(hf.TRAIL)).size,14);for(const r of Object.values(hf.TRAIL))assert(r>=1&&r<=15);assert.equal(names[hf.TRAIL.nexus-1],"'helix'");assert.equal(names[hf.TRAIL.carbon_weave-1],"'braid'");
 for(const s of cat.SKINS)assert.equal(!!hf.TRAIL[s.id],!plain.includes(s.id),s.id);for(const id of plain)assert(!hf.TRAIL[id]);}
// A hit on metal stays about as big as a hand.
for(const mobile of [true,false])for(const q of TIERS)for(const [,size,,cover] of hf.plan('metal',true,hf.tier(q,mobile)))assert(size<=.5&&cover<=.8,'metal hit '+size);
let f=-1;for(let i=0;i<=100;i++){const v=hf.frame(i/100);assert(v>=f&&v>=0&&v<=15);f=v;}assert(hf.frame(.2)>4,'most pictures are spent early');
// A mark never hangs over the edge of its box.
const wall={x:0,y:0,z:0,w:4,h:3,d:.4,kind:'concrete'};assert.equal(hf.room(wall,{x:0,y:1.5,z:.2},{x:0,y:0,z:1},.23),.23);assert(hf.room(wall,{x:1.9,y:1.5,z:.2},{x:0,y:0,z:1},.23)<.16);assert.equal(hf.room(wall,{x:1.99,y:1.5,z:.2},{x:0,y:0,z:1},.23),0);
// The runtime.
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}clone(){return new V(this.x,this.y,this.z)}copyFrom(v){return this.set(v.x,v.y,v.z)}subtract(v){return new V(this.x-v.x,this.y-v.y,this.z-v.z)}addInPlace(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}scale(n){return this.clone().scaleInPlace(n)}scaleInPlace(n){return this.set(this.x*n,this.y*n,this.z*n)}length(){return Math.hypot(this.x,this.y,this.z)}lengthSquared(){return this.length()**2}normalize(){return this.scaleInPlace(1/(this.length()||1))}normalizeToNew(){return this.clone().normalize()}static Dot(a,b){return a.x*b.x+a.y*b.y+a.z*b.z}static CrossToRef(a,b,o){return o.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}static Cross(a,b){return V.CrossToRef(a,b,new V())}}
V.UpReadOnly=new V(0,1,0);V.RightReadOnly=new V(1,0,0);
let meshes=0,ready=true;class Mesh{constructor(){meshes++;this.subMeshes=[{indexCount:0,setBoundingInfo(){}}];this.onAfterRenderObservable={addOnce:f=>this.drawn=f}}setVerticesData(){}setIndices(){}getBoundingInfo(){}setEnabled(v){this.on=v}isEnabled(){return !!this.on}updateVerticesData(k,b){for(const v of b)if(!Number.isFinite(v))throw Error(k+' is not finite')}}
const B={Vector3:V,Mesh,Ray:class{},Texture:class{constructor(u){assert(fs.existsSync(path.join(root,u)),u)}isReady(){return ready}dispose(){}},ShaderMaterial:class{setTexture(){}setVector3(){}setFloat(){}},Constants:{ALPHA_PREMULTIPLIED:7}};
const cam={position:new V(0,1.6,0)},objects=[{x:0,y:0,z:8,w:6,h:3,d:1,kind:'concrete'},{x:20,y:0,z:8,w:6,h:3,d:1,kind:'prop'}],tracers=[],motion={value:'off'};
const ctx={B,modules,bday416Soil:()=>'',cam,objects,scene:{pickWithRay:()=>null},floorAt:()=>0,blocked:()=>true,Math,Number,Float32Array,Object,console,URLSearchParams,location:{search:''},touchMode:true,appliedRender:{q:'epic'},audioPuddles:[],graphics:null,visuals:null,weapon:null,setTimeout:(f,ms,...a)=>f(...a),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),vec:(...v)=>new V(...v),$:()=>motion,tracerPool:tracers,SHOT_NEAR_DEPTH:1.25,cameraShotRay:()=>({origin:cam.position,direction:new V(0,0,1)}),shotDepth:(p,r)=>p.z-r.origin.z,worldFxVisible:p=>p.z-cam.position.z>=1.25,vfxRgb:()=>[1,.5,.2],hitTintHex:()=>'#fff',premiumHit(){},applyBotHitReaction(){}};
vm.createContext(ctx);const a=src.indexOf("const vfx173=modules['vfx173.js']"),b=src.indexOf('// 3.8.0 premium firing VFX runtime.',a);assert(a>0&&b>a);
vm.runInContext(src.slice(a,b)+'\nglobalThis.t={HF344,addImpact,ensureHitFx344,advanceHitFx344,clearHitFx344,hitFx344};',ctx);const t=ctx.t,H=t.HF344,hit=(name,n)=>({pickedMesh:{name},getNormal:()=>new V(...n)}),live=()=>H.cards.filter(c=>c.live).length,quads=()=>H.mesh.on?H.mesh.subMeshes[0].indexCount/6:0;
t.ensureHitFx344();assert.equal(meshes,2);t.advanceHitFx344(.016,true);assert(H.mesh.on&&H.marks.on,'drawn once while loading, so the first shot compiles nothing');H.mesh.drawn();H.marks.drawn();t.advanceHitFx344(.016,true);assert(!H.mesh.on,'nothing alive, nothing drawn');
t.addImpact(new V(0,1.5,7.5),'original',false,hit('cover',[0,0,-1]));assert(live()>=2);assert.equal(H.markCount,1);t.advanceHitFx344(.05,true);assert.equal(quads(),live());
t.advanceHitFx344(3,true);assert.equal(live(),0);t.advanceHitFx344(.016,true);assert(!H.mesh.on);assert(H.marks.on,'the mark stays');
t.addImpact(new V(20,1.5,7.5),'original',false,hit('prop',[0,0,-1]));assert.equal(H.markCount,1,'no mark in the air next to a rounder prop');t.addImpact(new V(0,1.5,7.5),'cryo',true,hit('hitbox',[0,0,-1]));assert.equal(H.markCount,1,'none on a character');
t.advanceHitFx344(3,true);t.addImpact(new V(0,1,.9),'original',true,hit('hitbox',[0,0,-1]));assert.equal(live(),0,'nothing inside the near guard');
// Far walls are hit when the tracer arrives.
objects.push({x:0,y:0,z:50,w:6,h:3,d:1,kind:'metal'});t.addImpact(new V(0,1.5,49.5),'original',false,hit('cover',[0,0,-1]));t.advanceHitFx344(.016,true);assert.equal(quads(),0);t.advanceHitFx344(.2,true);assert(quads()>0);
ctx.appliedRender.q='low';t.clearHitFx344();t.addImpact(new V(0,1.5,49.5),'original',false,hit('cover',[0,0,-1]));assert.equal(live(),0);t.addImpact(new V(0,1.5,49.5),'original',true,hit('hitbox',[0,0,-1]));assert(live()>0,'a far enemy always shows the hit, on Low too');
// A long fight never outgrows the mesh; a full set of streaks and wisps still fits.
for(let i=0;i<12;i++)tracers.push({live:true,on:true,smoke:true,trail:i%2?hf.TRAIL.nexus:0,trailLife:.4,npc:i%3===0,age:.05,travelTime:.1,speed:300,core:[1,1,1],rim:[1,1,1],air:[1,1,1],w0:0,w1:5,wisp:new Float32Array(12),vertices:new Float32Array(12),energy:1,fade:1,burn:0});
for(const q of TIERS){ctx.appliedRender.q=q;t.clearHitFx344();const T=hf.tier(q,true);for(let i=0;i<200;i++)t.addImpact(new V((i%50)/10-2.5,1.5,7.5),'original',false,hit('cover',[0,0,-1]));t.advanceHitFx344(.016,true);assert(H.markCount===T.marks);assert(quads()<=hf.QUADS&&quads()>=24);}
ready=false;t.advanceHitFx344(.016,true);assert.equal(quads(),24,'streaks do not wait for the sheet');ready=true;tracers.length=0;
t.advanceHitFx344(.016,false);assert.equal(live(),0,'a pause clears the air');t.clearHitFx344();assert(!H.marks.on&&!H.markCount);assert.equal(meshes,2);
motion.value='on';t.addImpact(new V(0,1.5,7.5),'original',false,hit('cover',[0,0,-1]));assert(!H.cards.some(c=>c.live&&c.row===hf.ROW.glow),'reduced motion: no light flash');
// Wiring.
assert(!ctx.t.addImpact.warned);const fire=src.slice(src.indexOf('function fire(){'),src.indexOf('function inspectWeapon'));assert(fire.includes('hitFxShown=new Set()'));assert(fire.includes('if(!hitFxShown.has(b)){addImpact(hit.pickedPoint,activeTracerTheme(),true,hit,high);hitFxShown.add(b);}'));assert(!fire.includes("weapon.id==='"));
assert(!src.includes("$('hit')")&&html.includes('id="hit" aria-hidden="true" style="display:none!important"'),'the old crosshair hit marker stays off');assert(!/hof-hit\//.test(src));
console.log('PASS 3.44 hits: tiers, surfaces, marks inside their box, arrival time, pools and caps, pause, near guard, reduced motion, routing.');
