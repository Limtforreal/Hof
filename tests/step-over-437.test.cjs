// Nothing low on the ground stops a player: sprint straight over every stone, crate and mound up to .6 m on both maps, slide off
// corners, stop at walls, and never walk up a broken wall.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8');
function load(MAP){const modules={'graphics.js':{MAP300:MAP}};for(const n of ['world.js','motion.js']){const a=src.indexOf(`modules['${n}']=`),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules});}return [modules['world.js'],modules['motion.js']];}
for(const MAP of ['bday','harbor']){const [w,m]=load(MAP),p={blocked:w.playerBlocked235,floorAt:w.playerFloor235};let over=0;
 const go=(s,yaw,n,each)=>{for(let i=0;i<n;i++){m.stepMotion(s,{x:0,z:1,yaw,weight:1,sprint:true},p,1/60);assert(!p.blocked(s.x,s.z,s.y,.42,s.body),'inside a wall');each?.(s);}return s;};
 for(const o of w.objects){if(o.y>.01||o.h<=.22||o.h>.6)continue;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const l=(dx?o.w:o.d)/2+1.4,x=o.x-dx*l,z=o.z-dz*l,clear=t=>!p.blocked(o.x+dx*t,o.z+dz*t,o.h+.02,.44,1.7)&&p.floorAt(o.x+dx*t,o.z+dz*t,1)<=o.h+.01;
   let ok=!p.blocked(x,z,0,.42,1.7);for(let t=-l;ok&&t<=l;t+=.1)ok=clear(t);if(!ok)continue;
   const s=m.createMotion(x,z);let eye=null,jump=0;go(s,Math.atan2(-dx,-dz),90,s=>{const e=s.y-s.stepUp;if(eye!==null)jump=Math.max(jump,Math.abs(e-eye));eye=e;});
   assert((s.x-o.x)*dx+(s.z-o.z)*dz>l-.5||Math.hypot(s.x-x,s.z-z)>2*l-.5,`${MAP}: ${o.kind} at ${o.x},${o.z} (${o.h} m) stops a player`);assert(jump<.14,'the eyes follow softly, '+jump.toFixed(2));over++;}}
 console.log(MAP,'walked over',over);if(MAP==='bday')assert(over>20);}
{// One pillar: a shoulder on its corner slides past, a hit in the middle stops. A kerb wall of 1.1 m is not walked up.
 const [,m]=load('harbor'),box=(x,z,W,D,H)=>({blocked:(X,Z,y,r)=>y<H-.05&&Math.hypot(Math.max(0,Math.abs(X-x)-W/2),Math.max(0,Math.abs(Z-z)-D/2))<r,floorAt:(X,Z,y)=>y>=H-.22&&Math.hypot(Math.max(0,Math.abs(X-x)-W/2),Math.max(0,Math.abs(Z-z)-D/2))<.42?H:0});
 const run=(x,w)=>{const s=m.createMotion(x,0);for(let i=0;i<120;i++)m.stepMotion(s,{x:0,z:1,yaw:0,weight:1,sprint:true},w,1/60);return s;};
 assert(run(.75,box(0,-4,1,1,3)).z<-8,'slides off a corner');assert(run(0,box(0,-4,1,1,3)).z>-3.2,'a wall stops');const low=run(0,box(0,-4,1,1,1.1));assert(low.z>-3.2&&low.y===0,'1.1 m is not a step');}
console.log('step over ok');
