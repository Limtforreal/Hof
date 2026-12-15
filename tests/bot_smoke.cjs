const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/aegis-1.7.8.js'),'utf8'),modules={};
for(const name of ['world.js','bot-ai.js']){const a=s.indexOf(`modules['${name}']=`),z=s.indexOf('\n})();',a)+6;assert(a>=0&&z>a);vm.runInNewContext(s.slice(a,z),{modules,Math,Number,Float64Array,Int32Array,Set});}
const w=modules['world.js'],ai=modules['bot-ai.js'];let routes=0,empty=0;
for(const team of ['red','blue'])for(let i=0;i<3;i++)for(let round=0;round<20;round++){
 const a=w.spawns[team][i],g=ai.patrol(team,i,round),r=w.path(...a,...g);if(!r.length){empty++;continue;}
 let prev=a;for(const n of r){assert(!w.blocked(...n,0,.42));assert(w.clearLine(...prev,...n,.42));prev=n;}routes++;
}
assert(routes>=100,`Too many missing paths ${empty}`);
for(const o of w.objects.filter(o=>o.y===0&&o.h>1.5)){assert(!w.botSight({x:o.x-o.w/2-.2,y:1,z:o.z},{x:o.x+o.w/2+.2,y:1,z:o.z}));}
const p={x:0,z:0},c=(key,x,z,seen=true)=>({key,pos:{x,z},seen});assert.equal(ai.choose([c('hidden',0,2,false),c('seen',0,7)],null,0,p).key,'seen');assert.equal(ai.choose([c('behind',0,-12)],null,0,p),null);assert.equal(ai.choose([c('prior',0,9),c('new',0,6)],'prior',0,p).key,'prior');assert.equal(ai.decide({memory:2,reload:0},10,false,100),'search');assert.equal(ai.decide({memory:0,reload:0},10,false,100),'patrol');assert.equal(ai.decide({memory:0,reload:1},10,true,100),'crouch');
for(const a of ai.profiles){const p=path.join(root,'assets/models/npc162',a.id+'.glb'),b=fs.readFileSync(p);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());assert(j.meshes.length>0);}
assert(s.includes('await equipBot(b,i)'));assert(s.includes('scene.onAfterAnimationsObservable.add'));assert(s.includes('if(botSight(eye,end))'));assert(s.includes('addTracer(from,end,\'original\',true)'));assert(s.includes('attacker.botWeapon'));
console.log(`PASS ${routes} map route cases; ${empty} unreachable destinations rejected; obstacle LOS, target persistence, perception, state selection, three GLBs, equipment and effect wiring`);
const start=s.indexOf('function botTick(dt){'),end=s.indexOf('\nfunction fire()',start);let nframes=0,shots=0,kills=0;
for(const fps of [20,30,60,120]){let seed=19;const math=Object.create(Math);math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);let bots=[];
 function resetBot(b,i){const team=i<3?'blue':'red',p=w.spawns[team][i%3];b.root={position:{x:p[0]+(team==='blue'?1:-1),y:0,z:p[1]+.6},rotation:{y:team==='blue'?Math.PI/2:-Math.PI/2}};b.ai={think:0,shot:.7,slide:0,slideCD:1+i*.4,air:0,jumpCD:3+i,stanceTimer:0,reload:0,rounds:12,side:i%2?1:-1,state:'patrol',route:[],memory:0,reaction:0,seen:false,scan:0,target:null,round:i,stuck:0,flash:0,pendingShot:null};b.dead=0;b.hp=100;b.vx=b.vz=b.visualSpeed=0;}
 for(let i=0;i<6;i++){const b={team:i<3?'blue':'red',name:'bot'+i,a:{harbor:false},personality:ai.profiles[i%3],botWeapon:{cat:'ar'},body:{scaling:{},position:{}}};resetBot(b,i);bots.push(b);}
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));let count=0,elims=0;
 const ctx={Math:math,bots,respawn:0,cam:{position:{x:-4,y:1.65,z:0}},yaw:0,botAI:ai,...w,clamp,resetBot,damage(){},killBot(b){b.dead=2.5;elims++;},combatAudio:{enemy(){count++;},movement(){},forget(){}},damageBearing:()=>0,damp:(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt),smoothTurn:(a,b,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-12*dt)),locomotion:()=>({clip:'Walk',rate:1}),animation(){},blendActorClips(){},audioSpace:()=>({}),audioSurface:()=>''};
 vm.createContext(ctx);vm.runInContext(s.slice(start,end),ctx);for(let frame=0;frame<fps*45;frame++){ctx.botTick(1/fps);for(const b of bots){const p=b.root.position;assert(Number.isFinite(p.x+p.y+p.z+b.vx+b.vz));assert(!w.blocked(p.x,p.z,0,.42,1.7),`collision at ${JSON.stringify(p)}`);}nframes++;}assert(count>10,`No combat at ${fps}`);shots+=count;kills+=elims;
}
console.log(`PASS ${nframes} simulated bot frames across 4 frame rates; ${shots} simulated firing events; ${kills} bot eliminations; no collision/NaN`);
