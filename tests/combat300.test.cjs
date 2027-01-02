// 3.1 gunplay and squad AI helpers: recoil pattern and recovery, bloom, range falloff, cover and flanking.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const a=src.indexOf("modules['combat300.js']="),b=src.indexOf("modules['main.js']=",a);assert(a>=0&&b>a,'combat300 module present');
const modules={};vm.runInNewContext(src.slice(a,b),{modules,Math,String,Infinity});
const c=modules['combat300.js'];
// Falloff: full damage up close, a floor at range, snipers never fall off.
assert.equal(c.falloff('ar',10),1);assert(Math.abs(c.falloff('ar',36)-.87)<1e-9);assert.equal(c.falloff('ar',80),.74);
assert.equal(c.falloff('sniper',200),1);assert.equal(c.falloff('shotgun',30),.3);assert.equal(c.falloff('unknown',100),.74);
// Recoil: same weapon, same pattern (noise fixed); climb grows; first shot gentlest; ADS softer.
const w={id:'ak47',rv:.015,rh:.006};const spray=(aim)=>{const s=c.create();return Array.from({length:12},()=>c.shot(s,w,{aim,rand:()=>.5}));};
const A=spray(false),B=spray(false);assert.deepEqual(A,B,'pattern is learnable');
assert(A[0].pitch<A[1].pitch&&A[1].pitch<A[10].pitch,'climb grows');const ads=spray(true);assert(ads[5].pitch<A[5].pitch&&Math.abs(ads[5].yaw)<Math.abs(A[5].yaw)+1e-12);
assert.notDeepEqual(spray(false).map(x=>x.yaw),(()=>{const s=c.create();return Array.from({length:12},()=>c.shot(s,{id:'mp5',rv:.015,rh:.006},{rand:()=>.5}).yaw);})(),'each weapon has its own drift');
// Recovery: nothing while firing, settles back once the trigger rests, never below the start.
const s=c.create();let up=0;for(let i=0;i<10;i++)up+=c.shot(s,w,{rand:()=>.5}).pitch;for(let i=0;i<4;i++)c.kick(s,1/60);assert.equal(c.recover(s,.016),0,'no recovery mid-burst');for(let i=0;i<60;i++)c.kick(s,1/60);
let down=0;for(let i=0;i<120;i++)down+=c.recover(s,1/60);assert(down>up*.97&&down<=up+1e-9,'climb returns to where the burst started');
// Pulling down during the spray is credited, so recovery does not overshoot.
const t=c.create();let u2=0;for(let i=0;i<10;i++)u2+=c.shot(t,w,{rand:()=>.5}).pitch;for(let i=0;i<60;i++)c.kick(t,1/60);c.look(t,u2*.6);let d2=0;for(let i=0;i<120;i++)d2+=c.recover(t,1/60);assert(Math.abs(d2-u2*.4)<1e-6);
// The kick is spread over a few frames but always adds up to the same climb, whatever the frame rate.
for(const hz of [30,60,144]){const k=c.create();const total=c.shot(k,w,{rand:()=>.5});const first=c.kick(k,1/hz);assert(first.pitch<total.pitch);let sum=first.pitch;for(let i=0;i<hz;i++)sum+=c.kick(k,1/hz).pitch;assert(Math.abs(sum-total.pitch)<1e-9);}
// A held trigger climbs steadily: no dip between shots, and the same height at 30 and 144 fps.
{const gun={id:'ak47',cat:'ar',auto:true,rpm:600,rv:.015,rh:.006},climb=hz=>{const k=c.create();let y=0,next=0,min=0;for(let f=0;f<hz;f++){next-=1/hz;const d=c.kick(k,1/hz).pitch-c.recover(k,1/hz);min=Math.min(min,d);y+=d;if(next<=0){c.shot(k,gun,{aim:true,rand:()=>.5});next+=.1;}}assert.equal(min,0,'no dip mid-spray');return y*180/Math.PI;};
 const a=climb(30),b=climb(144);assert(a>1.2&&a<3,'ten rounds climb '+a);assert(Math.abs(a-b)<.6,a+' vs '+b);}
// Scope sway: small, bounded, steadied by holding the breath, and worse once the breath runs out.
{const peak=(st,secs,o)=>{let m=0;for(let i=0;i<secs*60;i++){const v=c.sway(st,1/60,o);m=Math.max(m,Math.hypot(v.yaw,v.pitch));}return m;};
 const free=peak({},8,{});assert(free>.001&&free<.005);const st={};peak(st,1,{hold:true});assert(peak(st,2,{hold:true})<free*.3,'held breath is steady');peak(st,2,{hold:true});assert(peak(st,6,{hold:true})>free,'out of breath');assert(peak({},8,{low:true})<free*.7);}
// Bloom: sustained hip fire widens, ADS barely; it settles back after a pause; moving and jumping widen it.
const q=c.create();for(let i=0;i<8;i++)c.shot(q,w);assert(c.spread(q,false)>1.8&&c.spread(q,true)<1.3);for(let i=0;i<60;i++)c.recover(q,1/60);assert(c.spread(q,false)<1.05);
assert(c.spread(c.create(),false,6,true)>c.spread(c.create(),false,0,false)+1);
// Bots: weapon-based damage within limits, aim settles in, moving targets are harder.
assert(c.botDamage({dmg:34,cat:'ar'},10)>c.botDamage({dmg:21,cat:'smg'},10));assert(c.botDamage({dmg:99,cat:'ar'},5)<=12.5&&c.botDamage({dmg:1,cat:'ar'},5)>=6);
assert(c.trackAim(0)===.5&&c.trackAim(5)===1);assert(c.evade(6,true,'slide')>c.evade(0)+.2);
// Cover: picks the far side of a container that the threat cannot see; ignores low or floating boxes.
const objects=[{x:0,z:0,y:0,w:2.4,d:6,h:2.6},{x:3,z:3,y:0,w:2,d:2,h:.5},{x:-3,z:-3,y:2,w:2,d:2,h:3}];
const sight=(e,p)=>!(Math.sign(e.x)!==Math.sign(p.x)&&Math.abs(p.z)<3);const blocked=()=>false;
// Hiding places: one behind the long box, away from the threat, never where a team mate already is.
const spots=[{x:1.9,z:2.65,safe:255},{x:1.9,z:-2.65,safe:255},{x:-1.9,z:2.65,safe:255}],at={x:-2,z:4},threat={x:-10,y:1.6,z:0};
assert.deepEqual([...c.coverPoint(spots,at,threat,sight)],[1.9,2.65]);assert.deepEqual([...c.coverPoint(spots,at,threat,sight,14,[[1.9,2.65]])],[1.9,-2.65]);
assert.equal(c.coverPoint(spots.map(o=>({...o,safe:0})),at,threat,sight),null,'open towards the threat');
// Out of cover: standing up when that is enough, else the shortest free step to a side; null when blind.
const peek=(see,block=()=>false)=>c.peekPoint([1.9,2.65],{x:-10,y:1.6,z:2.65},see,block,()=>true);
assert.deepEqual(peek(()=>true),[1.9,2.65]);assert(peek(e=>e.z>3)[1]>3);assert.equal(peek(()=>false),null);assert.equal(peek(()=>true,()=>true),null);
assert.equal(c.coverPoint(spots,at,threat,()=>true),null,'no hidden spot, no cover');
// Flanking: even bots go straight, odd bots swing six metres to the side.
assert.deepEqual(c.flank([10,0],{x:0,z:0},2,1,blocked),[10,0]);const f=c.flank([10,0],{x:0,z:0},1,1,blocked);assert(Math.abs(Math.hypot(f[0]-10,f[1])-6)<1e-9);
// Wired into the live runtime.
for(const needle of ['combat300.shot(recoil300,stats','combat300.recover(recoil300,dt)','combat300.falloff(weapon.cat,hit.distance/stats.reach)','combat300.coverPoint(covers396','combat300.botDamage(b.botWeapon,dist)','combat300.trackAim(s.track)'])assert(src.includes(needle),needle);
// Fire clock: run the live loop's own lines at several frame rates; the rate must not depend on them.
{const i=src.indexOf('nextShot=trigger&&stats.auto?'),line=src.slice(i,src.indexOf('fireReady=Math.max(0,fireReady-dt)',i)),j=src.indexOf('const canFire=()=>'),loop=src.slice(j,src.indexOf('\n if(reloading>0){reloading-=dt',j));assert(i>0&&j>i);
 const run=new Function('hz','rpm','auto','let nextShot=0,fireReady=0,reloading=0,ammo=1e9,shots=0,trigger=true,shotQueued=true;const frags342={t:-1},swapping342=()=>false,throwing343=()=>false,sighted396=()=>true,advanceFire396=()=>{},advanceShell434=()=>{},motion={},stats={rpm,auto},dt=1/hz;const fire=()=>{shots++;};for(let f=0;f<hz*10;f++){'+line+loop+'}return shots;');
 for(const hz of [20,30,60,144])for(const rpm of [600,920,1250]){const n=run(hz,rpm,true);assert(Math.abs(n-rpm/6)<=1.01,hz+' fps '+rpm+' rpm fired '+n);}
 assert.equal(run(60,300,false),1,'semi-auto fires once per press');}
console.log('PASS combat300: recoil pattern and recovery, bloom, falloff, bot damage, cover and flanking.');
