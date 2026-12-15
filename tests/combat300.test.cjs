// 3.1 gunplay and squad AI helpers: recoil pattern and recovery, bloom, range falloff, cover and flanking.
const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile),'utf8');
const a=src.indexOf("modules['combat300.js']="),b=src.indexOf("modules['main.js']=",a);assert(a>=0&&b>a,'combat300 module present');
const modules={};vm.runInNewContext(src.slice(a,b),{modules,Math,String,Infinity});
const c=modules['combat300.js'];
// Falloff: full damage up close, a floor at range, snipers never fall off.
assert.equal(c.falloff('ar',10),1);assert(Math.abs(c.falloff('ar',36)-.87)<1e-9);assert.equal(c.falloff('ar',80),.74);
assert.equal(c.falloff('sniper',200),1);assert.equal(c.falloff('shotgun',30),.22);assert.equal(c.falloff('unknown',100),.74);
// Recoil: same weapon, same pattern (noise fixed); climb grows; first shot gentlest; ADS softer.
const w={id:'ak47',rv:.015,rh:.006};const spray=(aim)=>{const s=c.create();return Array.from({length:12},()=>c.shot(s,w,{aim,rand:()=>.5}));};
const A=spray(false),B=spray(false);assert.deepEqual(A,B,'pattern is learnable');
assert(A[0].pitch<A[1].pitch&&A[1].pitch<A[10].pitch,'climb grows');const ads=spray(true);assert(ads[5].pitch<A[5].pitch&&Math.abs(ads[5].yaw)<Math.abs(A[5].yaw)+1e-12);
assert.notDeepEqual(spray(false).map(x=>x.yaw),(()=>{const s=c.create();return Array.from({length:12},()=>c.shot(s,{id:'mp5',rv:.015,rh:.006},{rand:()=>.5}).yaw);})(),'each weapon has its own drift');
// Recovery: nothing while firing, settles back once the trigger rests, never below the start.
const s=c.create();let up=0;for(let i=0;i<10;i++)up+=c.shot(s,w,{rand:()=>.5}).pitch;assert.equal(c.recover(s,.016),0,'no recovery mid-burst');
let down=0;for(let i=0;i<120;i++)down+=c.recover(s,1/60);assert(down>up*.97&&down<=up+1e-9,'climb returns to where the burst started');
// Pulling down during the spray is credited, so recovery does not overshoot.
const t=c.create();let u2=0;for(let i=0;i<10;i++)u2+=c.shot(t,w,{rand:()=>.5}).pitch;c.look(t,u2*.6);let d2=0;for(let i=0;i<120;i++)d2+=c.recover(t,1/60);assert(Math.abs(d2-u2*.4)<1e-6);
// Bloom: sustained hip fire widens, ADS barely; it settles back after a pause; moving and jumping widen it.
const q=c.create();for(let i=0;i<8;i++)c.shot(q,w);assert(c.spread(q,false)>1.8&&c.spread(q,true)<1.3);for(let i=0;i<60;i++)c.recover(q,1/60);assert(c.spread(q,false)<1.05);
assert(c.spread(c.create(),false,6,true)>c.spread(c.create(),false,0,false)+1);
// Bots: weapon-based damage within limits, aim settles in, moving targets are harder.
assert(c.botDamage({dmg:34,cat:'ar'},10)>c.botDamage({dmg:21,cat:'smg'},10));assert(c.botDamage({dmg:99,cat:'ar'},5)<=12.5&&c.botDamage({dmg:1,cat:'ar'},5)>=6);
assert(c.trackAim(0)===.5&&c.trackAim(5)===1);assert(c.evade(6,true,'slide')>c.evade(0)+.2);
// Cover: picks the far side of a container that the threat cannot see; ignores low or floating boxes.
const objects=[{x:0,z:0,y:0,w:2.4,d:6,h:2.6},{x:3,z:3,y:0,w:2,d:2,h:.5},{x:-3,z:-3,y:2,w:2,d:2,h:3}];
const sight=(e,p)=>!(Math.sign(e.x)!==Math.sign(p.x)&&Math.abs(p.z)<3);const blocked=()=>false;
const cp=c.coverPoint(objects,{x:-2,z:4},{x:-10,y:1.6,z:0},sight,blocked);assert.deepEqual(cp,[1.9,0]);
assert.equal(c.coverPoint(objects,{x:-2,z:4},{x:-10,y:1.6,z:0},()=>true,blocked),null,'no hidden spot, no cover');
// Flanking: even bots go straight, odd bots swing six metres to the side.
assert.deepEqual(c.flank([10,0],{x:0,z:0},2,1,blocked),[10,0]);const f=c.flank([10,0],{x:0,z:0},1,1,blocked);assert(Math.abs(Math.hypot(f[0]-10,f[1])-6)<1e-9);
// Wired into the live runtime.
for(const needle of ['combat300.shot(recoil300,stats','combat300.recover(recoil300,dt)','combat300.falloff(weapon.cat,hit.distance)','combat300.coverPoint(objects','combat300.botDamage(b.botWeapon,dist)','combat300.trackAim(s.track)'])assert(src.includes(needle),needle);
console.log('PASS combat300: recoil pattern and recovery, bloom, falloff, bot damage, cover and flanking.');
