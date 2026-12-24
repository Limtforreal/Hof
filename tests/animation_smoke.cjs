const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const s=fs.readFileSync(require('path').join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const modules={};
for(const name of ['motion.js','actor-motion.js','presentation.js','support-arm.js']){
 const start=s.indexOf(`modules['${name}']=`),end=s.indexOf('\n})();',start)+6;assert(start>=0&&end>start);vm.runInNewContext(s.slice(start,end),{modules,Math,Number,Float32Array});
}
const {createMotion,stepMotion,pose}=modules['motion.js'];const {supportVisible}=modules['presentation.js'];const {setActorClip,blendActorClips,resetActorClips}=modules['actor-motion.js'];
const world={blocked:()=>false,floorAt:()=>0};let frames=0;
for(const fps of [20,30,40,60,120])for(const cat of ['ar','smg','pistol','sniper','lmg','shotgun'])for(const reduced of [false,true]){
 const dt=1/fps,m=createMotion();let prev,visible=true;
 for(let i=0;i<fps*8;i++){
  const t=i/fps,sprint=t>=.5&&t<1.6,aim=t>=1.6&&t<2.7,reload=t>=3&&t<4.1,inspect=t>=4.5&&t<5.6?(t-4.5)/1.1:-1;
  stepMotion(m,{x:0,z:sprint?1:0,yaw:0,sprint,crouch:false,jump:t>=6&&t<6+dt*.95,aim,reload,weight:1,adsSpeed:1},world,dt);
  const p=pose(m,0,reload?(t-3)/1.1:-1,0,0,dt,reduced,cat==='pistol',inspect,cat);
  assert(Object.values(p).every(Number.isFinite));assert(p.reloadHand>=0&&p.reloadHand<=1);assert(p.supportDrop>=0&&p.supportDrop<=1);
  visible=supportVisible(m.mode,p.supportDrop,visible);
  if(t>1.3&&t<1.55)assert(!visible);if(t>2.3&&t<2.7)assert(visible);
  if(prev){assert(Math.abs(p.y-prev.y)<.15);assert(Math.abs(p.rx-prev.rx)<.65);}
  prev=p;frames++;
 }
 assert(m.reloadMix[1]<.001);assert(m.inspectMix.every(x=>Math.abs(x)<.001));
}
function group(name){return {name,speedRatio:1,playing:false,w:0,start(loop,rate){this.playing=true;this.speedRatio=rate;},stop(){this.playing=false;},setWeightForAllAnimatables(w){this.w=w;},getCurrentFrame(){return 0;},animatables:[]};}
let transitions=0;for(const fps of [20,30,60,120]){const a={},gs=['idle','run','slide','walk','jump'].map(group);setActorClip(a,gs[0],1);for(let i=0;i<fps*5;i++){if(i%Math.max(1,Math.round(fps*.075))===0){setActorClip(a,gs[transitions++%gs.length],1.2);}
 blendActorClips(a,1/fps);assert(Math.abs(a.clipTracks.reduce((s,t)=>s+t.w,0)-1)<1e-8);assert(a.clipTracks.every(t=>t.w>=0&&t.g.playing));}
 setActorClip(a,gs[0],.9);for(let i=0;i<fps;i++)blendActorClips(a,1/fps);assert.equal(a.clipTracks.length,1);resetActorClips(a);assert(gs.every(g=>!g.playing));}
console.log('PASS',frames,'animation frames;',transitions,'interrupted clip transitions; arm visibility, reload settling, finite outputs, blend normalization.');
const {moveWeights,setActorBlend}=modules['actor-motion.js'];const {spring,inspectPose,reloadPose}=modules['motion.js'];let blendFrames=0;
for(const fps of [20,30,40,60,120])for(const aiming of [true,false]){const actor={},groups=new Map();const of=n=>groups.get(n)||groups.set(n,group(n)).get(n);for(let i=0;i<fps*12;i++){const t=i/fps,speed=3.7+3.7*Math.sin(t*2.3);const weights=moveWeights(speed*Math.cos(t),speed*Math.sin(t),aiming,t>9);assert(Math.abs(weights.reduce((a,e)=>a+e[1],0)-1)<1e-9);let entries=weights.map(([n,w,rate],k)=>({g:of(n),w,rate,sync:k>0}));if(t>3&&t<3.4)entries=[{g:of('Move_Slide'),w:1,rate:1}];if(t>7&&t<7.5)entries=[{g:of('Move_Air'),w:1,rate:1}];setActorBlend(actor,entries);blendActorClips(actor,1/fps);assert(Math.abs(actor.clipTracks.reduce((a,e)=>a+e.w,0)-1)<1e-8);assert(actor.clipTracks.every(e=>Number.isFinite(e.w)&&e.w>=0&&e.w<=1&&e.g.playing));blendFrames++;}resetActorClips(actor);assert([...groups.values()].every(g=>!g.playing));}
let endpoints=[];for(const fps of [20,30,40,60,120]){const s={};for(let i=0;i<fps;i++)spring(s,'x',.1,26,1/fps);endpoints.push(s.x);}assert(Math.max(...endpoints)-Math.min(...endpoints)<1e-10);
for(const k of ['ar','smg','pistol','sniper','lmg','shotgun']){assert.equal(reloadPose(0,k).hand,0);assert.equal(reloadPose(1,k).hand,0);assert.equal(reloadPose(.57,k).hand,1);}
for(const t of [0,1,-1])assert(Object.values(inspectPose(t)).every(v=>v===0));console.log('PASS',blendFrames,'continuous locomotion frames; spring timestep consistency; reload and inspect endpoints.');
