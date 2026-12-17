const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile,'utf8');
const modules={};const a=src.indexOf("modules['vfx-premium.js']="),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number,Float32Array,Uint8Array});
const vp=modules['vfx-premium.js'],catalog=JSON.parse(fs.readFileSync(__dirname+'/../src/catalog.json','utf8'));
// Every camo resolves to an element with a trail, a hit recipe and a muzzle style.
for(const id of ['original',...catalog.SKINS.map(s=>s.id),'godzilla_blue','crimson_dragon','frost_dragon']){const el=vp.element(id);assert(el.trail&&el.hit.length&&el.muzzle.petals>=3,id);assert(id==='original'||vp.THEME_ELEMENT[id],'unmapped camo '+id);}
// Budgets: mobile is capped, low quality has no trail motes, LOD falls to zero at range.
for(const q of ['low','medium','high','ultra','epic']){const m=vp.budget(q,true),d=vp.budget(q,false);assert(m.cap<=128&&d.cap>=m.cap);assert.equal(vp.lod(0,m),1);assert.equal(vp.lod(m.far+1,m),0);assert(vp.lod((m.near+m.far)/2,m)>0&&vp.lod((m.near+m.far)/2,m)<1);}
assert.equal(vp.budget('low',true).trail,0);
// Higher VFX levels mean more particles; distance and quality reduce them.
const hb=vp.budget('high',false),sum=p=>p.reduce((n,s)=>n+s.count,0);
for(const el of Object.keys(vp.ELEMENTS).map(k=>vp.element(k==='ballistic'?'original':Object.keys(vp.THEME_ELEMENT).find(i=>vp.THEME_ELEMENT[i]===k)))){let prev=-1;for(let l=0;l<=4;l++){const n=sum(vp.hitPlan(el,l,'enemy',hb,1));assert(n>=prev);prev=n;}assert(sum(vp.hitPlan(el,4,'enemy',hb,.2))<sum(vp.hitPlan(el,4,'enemy',hb,1)));assert(sum(vp.hitPlan(el,2,'surface',hb,1))<=sum(vp.hitPlan(el,2,'enemy',hb,1)));assert.equal(vp.hitPlan(el,4,'enemy',hb,0).length,0);}
// Character impact: flash, blended mist and droplet spray; headshots are bigger, distance and quality only thin it out.
const ie=vp.impactPlan('enemy',hb,1),ih=vp.impactPlan('head',hb,1),il=vp.impactPlan('enemy',vp.budget('low',true),.2);assert(ie.some(s=>s.shape===5&&s.blend)&&ie.some(s=>s.shape===6&&s.blend)&&ie.some(s=>s.shape===3&&!s.blend));assert(sum(ih)>sum(ie)&&sum(il)<sum(ie)&&sum(il)>=3);
// Muzzle flash shrinks while aiming and when suppressed.
const hip=vp.muzzle('ar',2,false,0,vp.element('cryo')),ads=vp.muzzle('ar',2,false,1,vp.element('cryo')),sup=vp.muzzle('ar',2,true,0,vp.element('cryo'));assert(ads.size<hip.size*.5&&ads.alpha<hip.alpha&&sup.size<hip.size*.4);
// Tracers: fast, short, thin; NPC streaks shorter.
for(let l=0;l<=4;l++){const t=vp.tracer(l,true,false);assert(t.speed>=300&&t.length<6&&t.linger<=.08);}assert(vp.tracer(0,true,true).length<vp.tracer(0,true,false).length);
// Pool: fixed capacity, reuse, physics, and buffer writes that hide dead and too-close particles.
const pool=vp.createPool(8),ray={origin:{x:0,y:0,z:0},direction:{x:0,y:0,z:1}},P=new Float32Array(8*4*3),C=new Float32Array(8*16),K=new Float32Array(8*16),V=new Float32Array(8*16);
for(let i=0;i<20;i++)pool.emit({x:0,y:1,z:5,vx:0,vy:2,vz:0,life:.3,s0:.05,s1:.01,r:1,g:.5,b:.2,shape:1,gravity:9.8,drag:0,stretch:.02});
assert.equal(pool.count,8);assert.equal(pool.emit({x:0,y:0,z:5,life:1,s0:.1,r:1,g:1,b:1}),-1);
pool.step(.1);const j=0;assert(Math.abs(pool.data[j+4]-(2-.98))<1e-5&&pool.data[j+1]>1);
assert.equal(pool.write(P,C,K,V,ray,1.25,0),8);assert(C[2]>0&&K[3]>0&&Math.abs(V[1]-pool.data[4]*.02)<1e-6);
ray.origin.z=4.5;assert.equal(pool.write(P,C,K,V,ray,1.25,0),0);assert(C.every((v,i)=>i%4!==2||v===0));
pool.step(1);assert.equal(pool.count,0);pool.emit({x:0,y:0,z:9,life:1,s0:.1,r:1,g:1,b:1});pool.clear();assert.equal(pool.count,0);
// Runtime wiring: one shared particle mesh, additive, pooled; hooks into fire, impacts, bots and the frame loop.
for(const k of ["makeVfxSystem('premium vfx particles',B.Engine.ALPHA_ADD,1)","makeVfxSystem('premium vfx impact mist',B.Engine.ALPHA_COMBINE,.5)","vfxPremium.impactPlan(kind,b,k)","mesh.alwaysSelectAsActiveMesh=true","if(i===0){premiumMuzzle(start,activeTracerTheme());pulseMuzzleLight430(start);ejectBrass430(start);}","premiumHit(point,n,camo,'surface')","advancePremiumVfx(dt,playing&&!paused)","premiumBurst(from,delta.scale(1/dist),'original','bot',0)","tracerTrailHook=premiumTrail"])assert(src.includes(k),k);
console.log('PASS 3.8.0 premium VFX: themed elements/tiers, quality budgets, distance LOD, level progression, ADS/suppressed muzzle, short tracers, pooled particle physics and near-guarded GPU buffers.');
