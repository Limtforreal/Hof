// v411 gunplay: recoil and gun motion are the same at any frame rate, come to rest, stay in bounds, and differ by kind of gun.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(process.env.GUNPLAY_SRC||path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8'),modules={};
for(const name of ['motion.js','gunfeel.js','combat300.js']){const a=src.indexOf(`modules['${name}']=`),b=src.indexOf('\n})();',a)+6;vm.runInNewContext(src.slice(a,b),{modules,Math,Number,Object});}
const {'motion.js':M,'gunfeel.js':G,'combat300.js':C}=modules,half=()=>.5,near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} vs ${b}`);
const gun=(cat,o={})=>({id:'x',cat,auto:['ar','smg','lmg'].includes(cat),rpm:600,rv:.015,rh:.006,mag:30,...o}),cats=['ar','smg','lmg','sniper','shotgun','pistol'];
const kick=(w,extra={})=>G.profile(w,{...w,...extra},{});

// Gun kick: 30, 60 and 144 fps pass through the same positions; it settles; kickMul scales it.
const peaks={};
for(const cat of cats){const p=kick(gun(cat)),at=hz=>{const s=G.create();G.impulse(s,p,{rand:half});const out=[];for(let i=1;i<=hz;i++){const f=G.advance(s,1/hz);if(i%(hz/6)===0)out.push(f.z,f.rx,f.rz);}return {out,s};};
 const a=at(30),b=at(60),c=at(144);a.out.forEach((v,i)=>{near(v,b.out[i],1e-5,cat);near(v,c.out[i],1e-5,cat);});for(const k of ['z','rx','ry','rz'])near(b.s[k],0,2e-4,cat+' rests');
 const s=G.create();G.impulse(s,p,{rand:half});const curve=[];for(let i=0;i<240;i++)curve.push(G.advance(s,1/240).rx);const top=Math.max(...curve);peaks[cat]={up:top,low:Math.min(...curve)/top,last:curve.findLastIndex(v=>Math.abs(v)>top*.05)/240};}
assert(peaks.sniper.up>peaks.pistol.up&&peaks.pistol.up>peaks.ar.up&&peaks.ar.up>peaks.smg.up,'weight of the kick by kind');
assert(peaks.smg.last<peaks.ar.last&&peaks.ar.last<peaks.sniper.last,'an SMG is back first, a sniper rifle last');assert(peaks.lmg.low>peaks.pistol.low,'a pistol rocks, an LMG does not');
{const top=o=>{const s=G.create();G.impulse(s,kick(gun('ar'),o),{rand:half});let m=0;for(let i=0;i<60;i++)m=Math.max(m,G.advance(s,1/60).z);return m;};near(top({kickMul:.7})/top({}),.7,1e-6,'kickMul');}
{const s=G.create(),p=kick(gun('ar')),top=[];for(let n=0;n<12;n++){G.impulse(s,p,{rand:half});let m=0;const v=s.vrx;top.push(v);for(let i=0;i<6;i++)m=Math.max(m,G.advance(s,1/60).rx);assert(m<=.2);}assert(top[0]>top[8],'the first round kicks hardest');}
{const s=G.create();G.settle(s,kick(gun('ar')));for(let i=0;i<60;i++){const f=G.advance(s,1/60);assert(Math.abs(f.rx)<.03);}near(s.rx,0,2e-4,'a drawn gun rests');}

// Spray: strong first round, up before sideways, the same height as before (sum of the old curve), and the view comes back in both directions.
const spray=(w,n=30)=>{const s=C.create();return Array.from({length:n},()=>C.shot(s,w,{aim:true,rand:half}));},cam=.015*.72*.86*.36;
const old=n=>{let t=0;for(let i=0;i<n;i++)t+=(i?1:.55)*Math.max(.62,1.05-Math.max(0,i-3)*.05);return t*cam;},sum=(a,k)=>a.reduce((t,v)=>t+v[k],0);
for(const cat of ['ar','smg','lmg']){const a=spray(gun(cat));assert.deepEqual(a,spray(gun(cat)));assert(a[0].pitch>a[5].pitch*1.2,'first round');assert.equal(a[0].yaw,0);
 for(const n of [6,10,30])near(sum(a.slice(0,n),'pitch')/old(n),1,.13,cat+' as hard to hold as before, '+n);
 let x=0,far=0,y=0;for(const v of a){x+=v.yaw;y+=v.pitch;far=Math.max(far,Math.abs(x));}assert(far<y*.6,'sideways stays inside the climb');assert(Math.abs(sum(a.slice(0,4),'yaw'))<sum(a.slice(0,4),'pitch')*.15,'straight up first');}
assert(G.profile({...gun('ar'),id:'m249'},gun('ar'),{}).kind===G.profile(gun('lmg'),gun('lmg'),{}).kind&&spray({...gun('ar'),id:'m249'})[0].pitch>spray(gun('ar'))[0].pitch,'belt-fed guns are LMGs');
const turns=cat=>{const a=spray(gun(cat));let n=0;for(let i=3;i<30;i++)if(a[i].yaw*a[i-1].yaw<0)n++;return n;};assert(turns('smg')>turns('lmg'),'an SMG swings quicker');
const burst=hz=>{const s=C.create(),w=gun('ar');let yaw=0,pitch=0,next=0,left=8,mid;for(let i=0;i<hz*3;i++){next-=1/hz;const k=C.kick(s,1/hz);yaw+=k.yaw;pitch+=k.pitch-C.recover(s,1/hz);yaw-=s.back;while(next<=1e-9&&left){C.shot(s,w,{rand:half});next+=.1;left--;}if(i+1===Math.round(hz*.7))mid=pitch;}return {yaw,pitch,mid};};
for(const hz of [30,60,144]){const b=burst(hz);near(b.pitch,0,1e-6,'back down');near(b.yaw,0,1e-6,'back to the middle');}near(burst(30).mid,burst(144).mid,.006,'mid-burst height');
{const s=C.create();for(let i=0;i<14;i++)C.shot(s,gun('ar'),{rand:half});for(let i=0;i<90;i++)C.kick(s,1/60);const side=s.side;assert(side!==0);C.look(s,0,-side*2);assert.equal(s.side,0,'the player already turned back');C.look(s,0,.1);assert.equal(s.side,0);}

// Body: the gun lags, swings a little past and rests, at any frame rate; it is up when a sprint lets it fire (.12 s, tactical .17 s).
const world={blocked:()=>false,floorAt:()=>0},input=o=>({x:0,z:0,yaw:0,weight:1,...o});
const walk=(hz,plan,secs)=>{const s=M.createMotion(),out=[];for(let i=0;i<hz*secs;i++){const t=i/hz;M.stepMotion(s,input(plan(t)),world,1/hz);const p=M.pose(s,0,-1,t<.3?.02:0,0,1/hz);out.push([t+1/hz,p.x,p.y,p.z,p.rx,p.ry,s.run,s.tacBlend,s.gunLand]);}return out;};
const at=(rows,t)=>rows.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a);
{const stop=t=>({z:t<.5?1:0,jump:t>=1&&t<1.02}),rows=[30,60,144].map(hz=>walk(hz,stop,3));for(const t of [.25,.6,1.8,2.8])for(let k=1;k<6;k++){near(at(rows[0],t)[k],at(rows[1],t)[k],.012,'30/60 '+t+' '+k);near(at(rows[2],t)[k],at(rows[1],t)[k],.012,'144/60 '+t+' '+k);}
 const land=rows[1].map(r=>r[8]);assert(Math.max(...land)>.01&&Math.min(...land)<-.0008,'a landing dips and comes back up');near(land.at(-1),0,1e-4,'landing rests');
 for(let i=1;i<rows[1].length;i++)for(let k=1;k<6;k++)assert(Math.abs(rows[1][i][k]-rows[1][i-1][k])<.06,'no snap');}
for(const [tac,free] of [[false,.12],[true,.17]]){const r=walk(60,t=>({z:1,sprint:t<1,autoTac:tac}),1.4),v=at(r,1+free);assert(at(r,1)[6]+at(r,1)[7]>.98);assert(v[6]+v[7]<.14,'up in time: '+(v[6]+v[7]));}

// The bolt: open one frame after the shot, closed before the next one, without a jump.
{const travel=vm.runInNewContext(src.match(/const boltTravel=.*;/)[0]+'boltTravel',{Math});assert.equal(travel(0),0);assert(travel(1)<1e-9&&travel(.8)>.999);for(let k=.01;k<=1;k+=.01)assert(Math.abs(travel(k)-travel(k-.01))<.09);}
console.log('PASS gunplay 411',JSON.stringify(Object.fromEntries(Object.entries(peaks).map(([k,v])=>[k,[+(v.up*57.3).toFixed(1)+'°',+(v.last*1e3).toFixed(0)+'ms']]))));
