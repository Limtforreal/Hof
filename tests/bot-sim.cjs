const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8');
const modules={};
for(const name of ['world.js','bot-ai.js','combat300.js','frag342.js']){const a=src.indexOf(`modules['${name}']=`),z=src.indexOf('\n})();',a)+6;assert(a>=0&&z>a);vm.runInNewContext(src.slice(a,z),{modules,Math,Number,Float64Array,Int32Array,Set});}
const w=modules['world.js'],ai=modules['bot-ai.js'];
const tickStart=src.indexOf('function botTick(dt){'),tickEnd=src.indexOf('\n// Separate HUD overlay',tickStart);assert(tickStart>=0&&tickEnd>tickStart);
const tickAndSim=src.slice(tickStart,tickEnd);
function vec(x=0,y=0,z=0){return {x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;return this;},setAll(v){return this.set(v,v,v);}};}
function run(renderHz){let seed=19;const math=Object.create(Math);math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);const bots=[];let shots=0,kills=0,simSteps=0;
 function resetBot(b,i){const p=w.spawns[b.team][i%3];b.root.position.set(p[0]+(b.team==='blue'?1:-1),0,p[1]+.6);b.root.rotation.set(0,b.team==='blue'?Math.PI/2:-Math.PI/2,0);b.body.scaling.y=1;b.body.position.y=.9;b.body.isPickable=true;b.dead=0;b.hp=100;b.vx=b.vz=b.visualSpeed=0;b.ai={think:0,shot:.7,slide:0,slideCD:1+i*.4,air:0,jumpCD:3+i,stanceTimer:0,reload:0,rounds:12,side:i%2?1:-1,state:'patrol',route:[],memory:0,reaction:0,seen:false,scan:0,target:null,round:i,stuck:0,flash:0,pendingShot:null};b._simTeleport233=true;}
 for(let i=0;i<6;i++){const b={index:i,team:i<3?'blue':'red',name:'bot'+i,a:{harbor:false},personality:ai.profiles[i%3],botWeapon:{cat:'ar',auto:true,rpm:700,mag:30},body:{scaling:vec(1,1,1),position:vec(0,.9,0),setEnabled(){}},root:{position:vec(),rotation:vec(),setEnabled(){}},blob:{position:vec(0,.018,0),scaling:vec(1,1,1)},vx:0,vz:0,visualSpeed:0};resetBot(b,i);bots.push(b);}
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const ctx={performance,matchRules:{},calm427:()=>false,playerCallsign:{team:'blue'},foe427:(a,b)=>a.team!==b.team,phase427:()=>-1,ffa427:()=>false,zones427:()=>false,air419:{on:false},up419:()=>false,drop419:()=>false,remote419(){},goal394:()=>null,combat300:modules['combat300.js'],frag342:modules['frag342.js'],frags342:{live:[]},botFrag342(){},motion:{vx:0,vz:0,ground:true,mode:'idle'},Math:math,touchMode:true,bots,respawn:0,cam:{position:{x:-4,y:1.65,z:0}},yaw:0,botAI:ai,...w,clamp,lerp:(a,b,t)=>a+(b-a)*t,resetBot,advanceBotDeath(){},setEnemyOutline(){},resetActorClips(){},damage(){},killBot(b){b.dead=2.5;kills++;},combatAudio:{enemy(){shots++;},movement(){},forget(){}},damageBearing:()=>0,damp:(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt),smoothTurn:(a,b,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-12*dt)),moveActor338(){},audioSpace:()=>({level:1,pan:0,cutoff:12000}),audioSurface:()=>'asphalt'};
 vm.createContext(ctx);vm.runInContext(tickAndSim,ctx);
 for(let frame=0;frame<renderHz*45;frame++){ctx.advanceBotSimulation233(1/renderHz);simSteps+=vm.runInContext('botSimulation233.steps',ctx);for(const b of bots){const p=b.root.position;assert(Number.isFinite(p.x+p.y+p.z+b.vx+b.vz));assert(!w.blocked(p.x,p.z,0,.42,1.7),`collision at ${JSON.stringify(p)} @${renderHz}Hz`);}}
 assert(shots>10,`No combat at ${renderHz}Hz`);return {renderHz,simSteps,shots,kills,positions:bots.map(b=>[b.root.position.x,b.root.position.z])};
}
const results=[20,30,40,60,120].map(run);
for(const r of results){assert(r.simSteps>=1348&&r.simSteps<=1351,`wrong sim cadence at ${r.renderHz}Hz: ${r.simSteps}`);}
for(let i=1;i<results.length;i++)assert.equal(results[i].shots,results[0].shots,'combat decisions should be render-rate independent');
// Held down up close, shorter bursts farther out, single rounds at long range or from a gun without full auto; and no more
// than about two and a half times the damage of the old one shot every half second.
const gun={auto:true,rpm:700,mag:30},mean=(w,d)=>{let n=0,t=0,h=0;for(let i=0;i<4000;i++){const f=ai.fire(w,d,Math.random);assert(f.n>=1&&f.rest>.1);n+=f.n;t+=(f.n-1)*60/w.rpm+f.rest;for(let k=0;k<f.n;k++)h+=ai.grip(f.n,k);}return {n:n/4000,hits:h/t};};
assert(mean(gun,8).n>10&&mean(gun,20).n>4&&mean(gun,20).n<9&&mean(gun,28).n<4.5);assert.equal(mean(gun,40).n,1);assert.equal(mean({...gun,auto:undefined},8).n,1);
for(const d of [8,20,28,40]){const k=mean(gun,d).hits/2;assert(k>1&&k<3.2,`strength at ${d} m: ${k}`);console.log('strength at',d,'m x'+k.toFixed(2));}
console.log('PASS integrated current bot AI + fixed-step wrapper at 20/30/40/60/120 render Hz');
console.log(results.map(({renderHz,simSteps,shots,kills})=>({renderHz,simSteps,shots,kills})));
