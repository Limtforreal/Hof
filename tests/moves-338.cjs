// Movement: every clip the game can ask for exists and fits the operator's joints, the cycles keep step and close, the feet
// cover the ground really moved, and a clip that joins others never overwrites them.
const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'src/aegis-2.4.6.js'),'utf8'),near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m||''} ${a} != ${b}`);
const glb=f=>{const b=fs.readFileSync(path.join(root,'assets/models/operators',f)),n=b.readUInt32LE(12);return Object.assign(JSON.parse(b.subarray(20,20+n)),{bin:b.subarray(28+n)});};
const m=glb('hof_moves_v393.glb'),clips=new Map(m.animations.map(a=>[a.name,a]));assert(js.includes("'hof_moves_v393.glb'"));
const cut=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const {moveWeights,setActorBlend,blendActorClips}=new Function(cut('const WAY338=','return {smoothTurn,locomotion,moveWeights')+'return {moveWeights,setActorBlend,blendActorClips};')();

for(const f of ['hof_operator_v327.glb','hof_operator_low_v327.glb']){
 const names=new Set(glb(f).nodes.map(n=>n.name));
 for(const a of m.animations)for(const c of a.channels){const n=m.nodes[c.target.node].name;assert(names.has(n),f+' '+n);assert(c.target.path==='rotation'||c.target.path==='translation'&&n==='mx_Hips');}
}
const asked=new Set(['Move_Slide','Move_Air']);
for(const aim of [true,false])for(const low of [true,false])for(let s=0;s<=10;s+=.5)for(let d=0;d<360;d+=15){
 const a=d*Math.PI/180,f=s*Math.cos(a),l=s*Math.sin(a),e=moveWeights(f,l,aim,low);near(e.reduce((t,x)=>t+x[1],0),1,1e-9);
 // the feet cover what the operator moves, up to the fastest cadence
 let x=0,z=0,w=0,rate=0;for(const [n,k,r] of e){if(k>0)asked.add(n);const S=m.extras.stride[n];if(!S)continue;const way={'':0,FL:1,L:2,BL:3,B:4,BR:5,R:6,FR:7}[n.replace(/^Move_(Walk|Run|Jog|Crouch)_?/,'')]*Math.PI/4;w+=k;x+=k*S*Math.sin(way);z+=k*S*Math.cos(way);rate=r;}
 if(s>2.6&&rate<(low?2.3:2.1)){near(Math.hypot(x,z)/w*rate/.8,s,.02,`speed ${s} way ${d}`);const off=Math.atan2(x,z)-a;assert(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<.16,`way ${d} ${s}`);}
}
for(const n of asked)assert(n==='Idle_Gun'||clips.has(n),n);assert.strictEqual(asked.size,m.animations.length+1,'unused clip in the file');
assert.deepStrictEqual(moveWeights(0,0,false,true),[['Move_Crouch_Idle',1,1]]);assert(moveWeights(7,0,false,false).some(e=>e[0]==='Move_Run'&&e[1]===1));assert(moveWeights(5,5,false,false).some(e=>e[0]==='Move_Run_FL'&&e[1]>.99),'sprinting half to a side is still a run');

for(const a of m.animations){const cyc=a.name in m.extras.stride,end=Math.max(...a.samplers.map(s=>m.accessors[s.input].max[0]));if(cyc)near(end,.8,1e-6,a.name);if(a.name==='Move_Slide')assert(end>.86+.2);
 if(a.name!=='Move_Slide')for(const s of a.samplers){const o=m.accessors[s.output],v=m.bufferViews[o.bufferView],w=o.type==='VEC3'?3:4,r=i=>Array.from({length:w},(_,k)=>w===3?m.bin.readFloatLE(v.byteOffset+(i*3+k)*4):m.bin.readInt16LE(v.byteOffset+(i*4+k)*2)/32767),p=r(0),q=r(o.count-1);
  if(w===3)p.forEach((x,k)=>near(x,q[k],1e-4,a.name));else near(Math.abs(p.reduce((t,x,k)=>t+x*q[k],0)),1,1e-3,a.name+' seam');}}

// In Babylon itself, clips that join and leave: same foot as the clip already playing, the hips stay at the 1 m every clip keeps them
// at (they leapt up to 51 cm for one frame), and each joint takes its share of every clip (the legs stuck when it shared a clip's value).
const B=require('../vendor/babylon.js'),engine=new B.NullEngine(),scene=new B.Scene(engine),hips=new B.TransformNode('hips',scene);new B.FreeCamera('c',B.Vector3.Zero(),scene);
hips.position.y=1;hips.rotationQuaternion=B.Quaternion.Identity();const turn=x=>B.Quaternion.RotationAxis(B.Axis.X,x);
const clip=(name,x)=>{const g=new B.AnimationGroup(name,scene);g.x=x;for(const [prop,type,value] of [['position',B.Animation.ANIMATIONTYPE_VECTOR3,()=>new B.Vector3(0,1,0)],['rotationQuaternion',B.Animation.ANIMATIONTYPE_QUATERNION,()=>turn(x)]]){const a=new B.Animation(name+prop,prop,60,type,B.Animation.ANIMATIONLOOPMODE_CYCLE);a.setKeys([0,48].map(frame=>({frame,value:value()})));g.addTargetedAnimation(a,hips);}return g;};
const jog=clip('jog',0),run=clip('run',1),walk=clip('walk',-.6),slide=clip('slide',.4);
for(const steps of [1,3]){engine.getDeltaTime=()=>1000/60*steps;const body={};
 const play=(...e)=>{for(let i=0;i<5;i++){for(let k=0;k<steps;k++){setActorBlend(body,e);blendActorClips(body,1/60);}scene.render();
  const on=e.map(x=>x.g.name).join();near(hips.position.y,1,1e-3,'hips '+on);near(2*Math.atan2(hips.rotationQuaternion.x,hips.rotationQuaternion.w),body.clipTracks.reduce((t,c)=>t+c.w*c.g.x,0),.004,'joint '+on);
  const f=body.clipTracks.filter(t=>t.sync).map(t=>t.g.getCurrentFrame());for(const a of f){const d=Math.abs(a-f[0])%48;assert(Math.min(d,48-d)<4,'out of step '+f);}}};
 for(let i=0;i<4;i++){play({g:jog,w:1,rate:1,sync:true});play({g:jog,w:.4,rate:1.2,sync:true},{g:run,w:.6,rate:1.2,sync:true});play({g:run,w:.5,rate:1.3,sync:true},{g:walk,w:.5,rate:1.3,sync:true});play({g:slide,w:1,rate:1,fresh:true});play({g:run,w:1,rate:1.3,sync:true});play({g:slide,w:1,rate:1,fresh:true});}
 // a slide from a crouch skips its standing start, the first time and when the clip is still fading out
 for(const rest of [6,1]){for(let i=0;i<rest*20;i++){setActorBlend(body,[{g:jog,w:1,rate:1,sync:true}]);blendActorClips(body,1/60);}scene.render();setActorBlend(body,[{g:slide,w:1,rate:1,fresh:true,from:6}]);blendActorClips(body,1/60);scene.render();assert(slide.getCurrentFrame()>=6&&slide.getCurrentFrame()<10,'slide from '+slide.getCurrentFrame());}
 for(const t of body.clipTracks)t.g.stop();}
engine.dispose();
console.log('moves-338 ok');
