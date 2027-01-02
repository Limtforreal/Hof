// 3.66: other players move evenly over an uneven line, and on B-Day nobody is drawn behind a whole wall.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const game=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8'),cut=(a,b)=>{const i=game.indexOf(a),j=game.indexOf(b,i);assert(i>=0&&j>i,a);return game.slice(i,j);};
const N=vm.createContext({clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerpAngle233:(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t});
vm.runInContext(cut('const NET_LAG366=','const NET_KITS233=')+cut('function wallRuns366(','function packSignMatrices231(')+cut('function occluderFaces231(',"// 3.66: B-Day")+';Object.assign(globalThis,{NET_LAG366,netArrive366,netSample366,wallRuns366,occluderFaces231,coveredBox231});',N);
// One player runs at 6 m/s. Their positions leave every `gap` ms and arrive after an uneven delay; a frame is drawn every 16.7 ms.
function run({gap=50,ping=40,jitter=0,loss=0,seed=5,clock=1e6,old=false}){
 let r=seed;const rnd=()=>(r=r*16807%2147483647)/2147483647,n={buf:[]},mail=[];
 for(let c=0;c<20000;c+=gap)if(rnd()>=loss)mail.push({at:c+ping+rnd()*jitter,st:{...(old?{}:{c:Math.round(c+clock)}),x:c*.006,y:0,z:0,yaw:0,pitch:0,vx:6,vz:0,f:0}});
 mail.sort((a,b)=>a.at-b.at);const steps=[];let last=null,worst=0;
 for(let t=0,i=0;t<19000;t+=1000/60){while(i<mail.length&&mail[i].at<=t)n.lagAt=N.netArrive366(n,{...mail[i].st},mail[i++].at);const s=N.netSample366(n,t,1/60);if(!s)continue;if(t>4000){steps.push((s.x-last)*60);worst=Math.max(worst,t*.006-s.x);}last=s.x;}
 return {min:Math.min(...steps),max:Math.max(...steps),behind:worst,n};
}
for(const [name,line,behind] of [['good line',{},1.2],['mobile data',{ping:90,jitter:120},2.2],['some lost',{ping:60,jitter:40,loss:.05},2.2],['relay',{gap:100,ping:120,jitter:90},2.6]]){const m=run(line);process.env.SHOW||assert(m.min>4.5&&m.max<7.5,name+' even speed: '+JSON.stringify([m.min,m.max]));assert(m.behind<behind,name+' behind '+m.behind);}
if(process.env.SHOW)for(const l of [{},{ping:90,jitter:120},{ping:60,jitter:40,loss:.05},{gap:100,ping:120,jitter:90}]){const m=run(l);console.log(JSON.stringify(l),m.min.toFixed(2),m.max.toFixed(2),m.behind.toFixed(2),m.n.lag.toFixed(0));}
assert(run({jitter:0,old:true}).min>4.5,'a player whose game is older still moves');
// The delay stays within its limits, however bad the line is.
assert(run({jitter:900}).n.lag<=N.NET_LAG366.max);
// The same position twice, an overtaken one, and a new page with a new clock.
{const n={buf:[]},st=c=>({c,x:0,y:0,z:0,yaw:0,vx:0,vz:0,f:0});assert(N.netArrive366(n,st(9000),100));assert(!N.netArrive366(n,st(9000),110));assert(!N.netArrive366(n,st(8950),120));assert(N.netArrive366(n,st(9050),150));assert(N.netArrive366(n,st(40),200)&&n.buf.length===1);assert(N.netArrive366(n,st('x'),260));}
// Their clock stood still while the phone slept: what they do next is not old news.
{const n={buf:[]};for(let c=0;c<500;c+=50)N.netArrive366(n,{c,x:0,y:0,z:0,yaw:0,vx:0,vz:0,f:0},c);N.netArrive366(n,{c:500,x:1,y:0,z:0,yaw:0,vx:0,vz:0,f:0},9000);assert(n.buf.at(-1).t===9000);}
// Silence: they carry on for a moment and stop. A respawn across the map is a jump, not a flight.
{const n={buf:[]};N.netArrive366(n,{c:0,x:0,y:0,z:0,yaw:0,vx:6,vz:0,f:0},0);assert(Math.abs(N.netSample366(n,9000,0).x-1.08)<1e-6);N.netArrive366(n,{c:50,x:30,y:0,z:0,yaw:0,vx:0,vz:0,f:0},50);n.out=null;assert(N.netSample366(n,n.lag+25,0).x===0);}
// One hiccup of the line does not put everyone further back for the next seconds, and the way back to the real place is no jump.
{const n={buf:[]},st=c=>({c,x:c*.006,y:0,z:0,yaw:0,pitch:0,vx:6,vz:0,f:0});let at=0,last=0,worst=0,i=0;const mail=[];for(let c=0;c<9000;c+=33)mail.push([c>=5000&&c<5260?5290:c+30,c]);
 for(let t=0;t<9000;t+=1000/60){while(i<mail.length&&mail[i][0]<=t)N.netArrive366(n,st(mail[i++][1]),t);const s=N.netSample366(n,t,1/60);if(!s)continue;if(t>3000){worst=Math.max(worst,Math.abs(s.x-last));assert(n.lag<150,'delay '+n.lag+' at '+t);}last=s.x;}
 assert(worst<.28,'jump '+worst);}

// Walls of thin pieces, side by side.
const piece=(x,h,w=.75)=>({x,y:0,z:0,w,d:.35,h,kind:'concrete'}),eye=[0,1.6,-6],hides=(objects,x=0,z=4)=>N.coveredBox231([x-1.15,-.05,z-1.15],[x+1.15,2.15,z+1.15],eye,N.occluderFaces231(N.wallRuns366(objects),eye));
const row=(hs)=>hs.map((h,i)=>piece((i-(hs.length-1)/2)*.75,h));
assert(hides(row([2.6,2.5,2.4,2.5,2.6,2.3])),'a whole wall');
assert(!hides(row([2.6,2.5,1.0,2.5,2.6,2.3])),'a broken place in it');
assert(!hides(row([2.6,2.5,2.4,2.5,2.6,2.3]).filter((o,i)=>i!==2)),'a doorway');
assert(!hides(row([2.6,2.5,2.4,2.5,2.6,2.3]).map(o=>({...o,kind:'metal'}))),'a fence');assert(!hides([{x:0,y:0,z:0,w:5.2,d:2.1,h:2.6,kind:'dark'}]),'the van: its window is broken');
assert(!hides(row([2.6,2.5,2.4,2.5,2.6,2.3]),4),'past its end');
assert(/occluders231:wallRuns366\(objects\)/.test(game));
console.log('net smooth 366 ok');
