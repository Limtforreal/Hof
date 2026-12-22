const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');const a=s.indexOf('async function boot(){catalog=')+'async function boot(){catalog='.length,c=JSON.parse(s.slice(a,s.indexOf(";options('weapon'",a)));const ctx=vm.createContext({modules:{}});
for(const [start,end] of [["modules['loadout.js']=", "modules['weapon-visuals.js']="],["modules['gunfeel.js']=", "modules['main.js']="]])vm.runInContext(s.slice(s.indexOf(start),s.indexOf(end)),ctx);
const calm=()=>.5;const {derive,normalize,available,EMPTY}=ctx.modules['loadout.js'],g=ctx.modules['gunfeel.js'];let tested=0,changed=0;const unique=new Set();
for(const w of c.WEAPONS.filter(x=>x.file)){
 const conf=normalize(c,w,{}),base=derive(c,w,conf),p=g.profile(w,base,conf);unique.add(JSON.stringify(p));
 for(const hz of [30,60,120]){
  const shot=g.create(),dry=g.create(),last=g.create(),ads=g.create();g.impulse(shot,p,{rand:calm});g.impulse(dry,p,{dry:true,rand:calm});g.impulse(last,p,{last:true,rand:calm});g.impulse(ads,p,{ads:1,rand:calm});
  let peak=0,dp=0,lp=0,ap=0;for(let i=0;i<hz;i++){const dt=1/hz;const a=g.advance(shot,dt),b=g.advance(dry,dt),c=g.advance(last,dt),d=g.advance(ads,dt);peak=Math.max(peak,a.rx);dp=Math.max(dp,b.rx);lp=Math.max(lp,c.rx);ap=Math.max(ap,d.rx);assert(Object.values(a).every(Number.isFinite));}assert(peak>0);assert(dp>0&&dp<peak*.4);assert(lp>=peak);assert(ap<peak);assert(['z','rx','ry','rz'].every(k=>Math.abs(shot[k])<2e-4&&Math.abs(dry[k])<2e-4),w.id+' returns to rest');tested++;
 }
 for(const slot of ['optic','muzzle','underbarrel','mag'])for(const item of available(c,w,slot)){if(item.id===EMPTY[slot])continue;const cfg=normalize(c,w,{[slot]:item.id}),st=derive(c,w,cfg),q=g.profile(w,st,cfg);assert(Object.values(q).every(Number.isFinite));if(JSON.stringify(q)!==JSON.stringify(p))changed++;}
 const burst=g.create();for(let i=0;i<180;i++){if(i%3===0)g.impulse(burst,p);const f=g.advance(burst,1/120);assert(f.z<=.13&&f.rx<=.25&&Math.abs(f.rz)<=.09);}
}
assert.equal(unique.size,c.WEAPONS.filter(x=>x.file).length);assert(changed>0);console.log(`PASS ${unique.size} unique playable profiles; ${tested} weapon/FPS animation cases; ${changed} existing attachment configurations changed visual response; bounded burst and dry fire`);
