const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const a=s.indexOf("modules['graphics.js']="),b=s.indexOf('\n})();',a)+6,modules={};
assert(a>=0&&b>a,'graphics module must exist');
vm.runInNewContext(s.slice(a,b),{modules,Math,Uint8Array});
const {moonCloudTarget,ENVIRONMENTS,dockLightBudget180}=modules['graphics.js'];
const d=ENVIRONMENTS.night.direction,n=Math.hypot(...d),m={x:-d[0]/n,y:-d[1]/n,z:-d[2]/n};
let min=1,max=0,count=0;
for(const steps of [2,3,5,6])for(let t=0;t<2000;t+=.25){
 const lo=moonCloudTarget(m,t,.6,steps),hi=moonCloudTarget(m,t,1,steps);
 assert(lo>=.88&&lo<=1,'clouds must preserve at least 88% of moonlight');
 assert(hi>=.88&&hi<=lo+1e-12,'denser storm clouds must not increase direct moonlight');
 min=Math.min(min,hi);max=Math.max(max,lo);count+=2;
}
assert(max-min>.005,'cloud movement should subtly modulate moonlight');
for(const q of ['low','medium','high','ultra','epic']){
 const budget=dockLightBudget180(q,true,false);
 assert.equal(budget.shadowSize,0,'floodlights must not allocate shadow maps');
 assert.equal(budget.shadowCount,0);
 assert(budget.enabled);
}
for(const removed of ['tickMoonBeams','ensureBeams','moon mist shafts','Directional crepuscular scattering'])assert(!s.includes(removed),removed);
console.log(`PASS ${count} cloud samples; moon factor ${min.toFixed(4)}–${max.toFixed(4)}; moon remains dominant; no extra floodlight shadow maps.`);
