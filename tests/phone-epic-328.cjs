// v328: phones hold EPIC. Resolution jumps, one post chain that ends in a single full-size pass, one compile per material, and stepping down after a crash.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const ctx={modules:{},Math,Number,Uint8Array};vm.createContext(ctx);{const a=src.indexOf("modules['cinema430.js']=");vm.runInContext(src.slice(a,src.indexOf('\n})();',a)+6),ctx);}
const m=ctx.modules['cinema430.js'];
// A phone whose GPU needs `need` of the pixels to hold 60. One call per measuring window of 2.2 s.
const play=(fps,{factor=.9,min=.62,windows=60}={})=>{const s={factor,min},log=[];for(let i=0;i<windows;i++)if(m.phoneStep(s,fps(s.factor),i*2.2))log.push([i,s.factor]);return {s,log};};
const gpu=need=>f=>Math.min(60,60*need*need/(f*f));
{const {s,log}=play(gpu(.71));assert.equal(s.factor,.7,'settles on the largest size that holds 60');assert.equal(log[0][1],.7,'in one jump');assert(log[0][0]<=1,'after two poor windows');}
{const {log}=play(gpu(.71),{windows:200});assert(log.length<=11,'failed raises get rarer, was '+log.length);}
{const {s}=play(gpu(1));assert.equal(s.factor,1,'a fast phone climbs to full size');}
{const {s,log}=play(()=>30,{windows:20});assert.equal(s.factor,.9,'30 Hz battery saver: the cut is undone');assert.equal(log.length,2);}
{const {s}=play(gpu(.2));assert.equal(s.factor,.62,'never below the floor');assert.equal(play(gpu(.2),{min:.5}).s.factor,.5,'weak phones have a lower one');}
{const s={factor:.9,min:.62};assert(!m.phoneStep(s,20,0)&&!m.phoneStep(s,60,2.2)&&!m.phoneStep(s,20,4.4),'a single hitch changes nothing');assert.equal(s.factor,.9);}
// Crash mark: only a mark that survived the page steps the preset down, once.
{const a=src.indexOf("const localKey='aegis2.alpha.loadout'"),b=src.indexOf('let saved={};',a);assert(a>0&&b>a);
 const boot=(mark,quality)=>{const store={'aegis2.alpha.loadout':JSON.stringify({quality,weapon:'x'}),...(mark?{'hof.gfx.guard':mark}:{})};
  const c={JSON,setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}}};vm.createContext(c);
  const out=vm.runInContext(src.slice(a,b)+';stepped328',c);return {out,q:JSON.parse(store['aegis2.alpha.loadout']),mark:store['hof.gfx.guard']};};
 let r=boot('epic','epic');assert.deepEqual([r.out,r.q.quality,r.q.weapon,r.mark],['ultra','ultra','x',undefined]);
 r=boot('','epic');assert.deepEqual([r.out,r.q.quality],['','epic'],'a clean exit keeps the preset');
 r=boot('low','low');assert.deepEqual([r.out,r.q.quality],['','low']);r=boot('garbage','epic');assert.equal(r.q.quality,'epic');}
// Wiring.
for(const k of ['dayGround300Mat.reflectionTexture=null;',"window.addEventListener('pagehide',leave328);","deploying=true;if(touchMode)guard328(appliedRender.q,30000);","if(touchMode)guard328(appliedRender.q,30000);$('deploy').disabled=true;message('Joining",'e.preventDefault();contextLost328();',
 'new B.ShadowGenerator(size,light,undefined,undefined,true)','probe.sphericalPolynomial=sp;',"/_(normal|mr)$/.test(key)?(mobile?512:",
 'bright.onSizeChangedObservable.add(()=>sceneDepth341(bright));'])assert(src.includes(k),k);
{const p=m.plan('epic',{mobile:true});assert.deepEqual([p.levels,p.air,p.msaa],[1,.25,1],'phones: one bloom size and a quarter-size light pass');assert(!/#version/.test(m.FUSED_FS+m.airFS(p)+m.softFS(p)));}
console.log('PASS phone EPIC: resolution jumps, crash step-down, one post chain');
