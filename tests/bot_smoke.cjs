const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8'),modules={};
for(const name of ['world.js','bot-ai.js']){const a=s.indexOf(`modules['${name}']=`),z=s.indexOf('\n})();',a)+6;assert(a>=0&&z>a);vm.runInNewContext(s.slice(a,z),{modules,Math,Number,Float64Array,Int32Array,Set});}
const w=modules['world.js'],ai=modules['bot-ai.js'];let routes=0,empty=0;
for(const team of ['red','blue'])for(let i=0;i<3;i++)for(let round=0;round<20;round++){
 const a=w.spawns[team][i],g=ai.patrol(team,i,round),r=w.path(...a,...g);if(!r.length){empty++;continue;}
 let prev=a;for(const n of r){assert(!w.blocked(...n,0,.42));assert(w.clearLine(...prev,...n,.42));prev=n;}routes++;
}
assert(routes>=100,`Too many missing paths ${empty}`);
for(const o of w.objects.filter(o=>o.y===0&&o.h>1.5)){assert(!w.botSight({x:o.x-o.w/2-.2,y:1,z:o.z},{x:o.x+o.w/2+.2,y:1,z:o.z}));}
const p={x:0,z:0},c=(key,x,z,seen=true)=>({key,pos:{x,z},seen});assert.equal(ai.choose([c('hidden',0,2,false),c('seen',0,7)],null,0,p).key,'seen');assert.equal(ai.choose([c('behind',0,-12)],null,0,p),null);assert.equal(ai.choose([c('prior',0,9),c('new',0,6)],'prior',0,p).key,'prior');assert.equal(ai.decide({memory:2,reload:0},10,false,100),'search');assert.equal(ai.decide({memory:0,reload:0},10,false,100),'patrol');assert.equal(ai.decide({memory:0,reload:1},10,true,100),'crouch');
const guns=JSON.parse(fs.readFileSync(path.join(root,'src/catalog.json'),'utf8')).WEAPONS;
for(const a of ai.profiles){const p=path.join(root,'assets/models/weapons',guns.find(w=>w.id===a.id).file),b=fs.readFileSync(p);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());assert(j.meshes.length>0);}
assert(s.includes('await equipBot(b,i,BOT_KITS233[i%BOT_KITS233.length])'));assert(s.includes('scene.onAfterAnimationsObservable.add'));assert(s.includes('if(botSight(eye,end))'));assert(s.includes('addTracer(from,end,activeTracerTheme(b.camo||\'original\',b.botWeapon?.id),true)'));assert(s.includes('attacker.botWeapon'));
console.log(`PASS ${routes} map route cases; ${empty} unreachable destinations rejected; obstacle LOS, target persistence, perception, state selection, three GLBs, equipment and effect wiring`);
// The botTick frame simulation that used to follow is covered against the current
// runtime by bot-sim.cjs (fixed-step wrapper at 20-120 Hz).
