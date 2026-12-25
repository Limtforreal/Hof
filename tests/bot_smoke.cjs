const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8'),modules={};
for(const name of ['world.js','bot-ai.js']){const a=s.indexOf(`modules['${name}']=`),z=s.indexOf('\n})();',a)+6;assert(a>=0&&z>a);vm.runInNewContext(s.slice(a,z),{modules,Math,Number,Float64Array,Int32Array,Set});}
const w=modules['world.js'],ai=modules['bot-ai.js'];let routes=0,empty=0;
// Three bots of a team comb the map: every goal is reachable without cutting a corner, and between them they see nearly all of it.
const reach=w.nodes.map(n=>w.path(...w.spawns.red[0],...n).length>0),seen=[],been=new Set();let seed=7;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const at=w.spawns.red.slice(0,3).map(p=>p.slice());
for(let round=0;round<60;round++)for(let i=0;i<3;i++){
 const g=ai.roam(w.nodes,seen,{x:at[i][0],z:at[i][1]},round*10+i,random),r=w.path(...at[i],...g);if(!r.length){empty++;continue;}
 let prev=at[i];for(const n of r){assert(!w.blocked(...n,0,.42));assert(w.clearLine(...prev,...n,.42));prev=n;w.nodes.forEach((q,k)=>{if(Math.hypot(q[0]-n[0],q[1]-n[1])<4.1)been.add(k);});}at[i]=g;routes++;
}
{const all=reach.filter(Boolean).length,got=[...been].filter(k=>reach[k]).length;assert(got/all>.9,`only ${got} of ${all} spots visited`);}
assert(routes>=100,`Too many missing paths ${empty}`);
for(const o of w.objects.filter(o=>o.y===0&&o.h>1.5)){assert(!w.botSight({x:o.x-o.w/2-.2,y:1,z:o.z},{x:o.x+o.w/2+.2,y:1,z:o.z}));}
const p={x:0,z:0},c=(key,x,z,seen=true)=>({key,pos:{x,z},seen});assert.equal(ai.choose([c('hidden',0,2,false),c('seen',0,7)],null,0,p).key,'seen');assert.equal(ai.choose([c('behind',0,-12)],null,0,p),null);assert.equal(ai.choose([c('prior',0,9),c('new',0,6)],'prior',0,p).key,'prior');assert.equal(ai.decide({memory:2,reload:0},10,false,100),'search');assert.equal(ai.decide({memory:0,reload:0},10,false,100),'patrol');assert.equal(ai.decide({memory:0,reload:1},10,true,100),'crouch');
assert.equal(ai.decide({reload:0},20,true,100,ai.RANGE.smg),'advance');assert.equal(ai.decide({reload:0},20,true,100,ai.RANGE.ar),'strafe');assert.equal(ai.decide({reload:0},3,true,100,ai.RANGE.ar),'backstep');assert.equal(ai.decide({reload:0,state:'advance'},11,true,100,ai.RANGE.smg),'advance','keeps closing in past the edge');
const guns=JSON.parse(fs.readFileSync(path.join(root,'src/catalog.json'),'utf8')).WEAPONS;
for(const a of ai.profiles){const p=path.join(root,'assets/models/weapons',guns.find(w=>w.id===a.id).file),b=fs.readFileSync(p);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());assert(j.meshes.length>0);}
assert(s.includes('await equipBot(b,i,BOT_KITS233[i%BOT_KITS233.length])'));assert(s.includes('scene.onAfterAnimationsObservable.add'));assert(s.includes('if(botSight(eye,end))'));assert(s.includes('addTracer(from,end,activeTracerTheme(b.camo||\'original\',b.botWeapon?.id),true)'));assert(s.includes('attacker.botWeapon'));
console.log(`PASS ${routes} map route cases; ${empty} unreachable destinations rejected; obstacle LOS, target persistence, perception, state selection, three GLBs, equipment and effect wiring`);
// The botTick frame simulation that used to follow is covered against the current
// runtime by bot-sim.cjs (fixed-step wrapper at 20-120 Hz).
