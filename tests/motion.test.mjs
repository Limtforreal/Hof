import assert from 'node:assert/strict';
import {createRequire} from 'node:module';const {ship}=createRequire(import.meta.url)('./current-build.cjs');
const {createMotion,stepMotion,pose,carryTargets}=ship('motion.js');
const {blocked,floorAt,spawns}=ship('world.js');
const flat={blocked:()=>false,floorAt:()=>0};
const base={x:0,z:0,yaw:0,weight:1};
function run(s,seconds,input={},world=flat,h=1/60){for(let i=0;i<Math.round(seconds/h);i++)stepMotion(s,{...base,...input},world,h);return s;}
function press(s,input,world=flat){stepMotion(s,{...base,...input},world,1/60);}
let s=run(createMotion(),1,{z:1});assert(s.z< -4.5);assert(Math.abs(s.vz+5.8)<.01);
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){s=run(createMotion(),.5,{z:1,yaw});assert(s.x*(-Math.sin(yaw))+s.z*(-Math.cos(yaw))>2);s=run(createMotion(),.5,{x:1,yaw});assert(s.x*Math.cos(yaw)-s.z*Math.sin(yaw)>2);}
s=run(createMotion(),.5,{z:1,sprint:true});assert.equal(s.mode,'tactical');assert(Math.hypot(s.vx,s.vz)>8);run(s,4,{z:1,sprint:true});assert.equal(s.mode,'sprint');assert(Math.abs(Math.hypot(s.vx,s.vz)-8)<.02);
press(s,{z:1,sprint:true,crouchPress:true});assert.equal(s.mode,'slide');assert(!s.sprinting);assert(s.body<1.5);run(s,.2,{z:1,sprint:true});assert.equal(s.mode,'slide');press(s,{z:1,jump:true});assert.equal(s.mode,'air');assert(s.vy>0);assert.equal(s.slide,0);run(s,1.2,{});assert(s.ground);assert.equal(s.y,0);
s=run(createMotion(),.5,{z:1,sprint:true});press(s,{z:1,crouchPress:true});run(s,.15,{z:1});press(s,{z:1,crouchPress:true});assert.equal(s.slide,0);press(s,{z:1,crouchPress:true});assert.equal(s.slide,0);
s=run(createMotion(),.7,{z:1,aim:true,sprint:true});assert(s.ads>.99);assert(Math.abs(s.vz+4.1)<.01);assert(!s.sprinting);
const wall={blocked:(x,z)=>z< -2,floorAt:()=>0};s=run(createMotion(),2,{z:1,sprint:true},wall);assert(s.z>=-2);assert.equal(s.vz,0);
const low={blocked:(x,z,y,r,h)=>h>1.2,floorAt:()=>0};s=createMotion();run(s,.3,{crouch:true},low);run(s,.3,{},low);assert(s.body<1.2);
const a=run(createMotion(),2,{z:1,sprint:true},flat,1/30),b=run(createMotion(),2,{z:1,sprint:true},flat,1/120);assert(Math.abs(a.z-b.z)<.03);
for(const xy of [...spawns.blue,...spawns.red]){s=createMotion(...xy);run(s,1,{z:1,sprint:true},{blocked,floorAt});assert(!blocked(s.x,s.z,s.y,.42,s.body));}
const p=pose(s,0,.5,.05,.03,1/60);assert(Object.values(p).every(Number.isFinite));assert.equal(pose(s,0,-1,0,0,1/60,true).roll,0);
console.log('PASS: direction, sprint phases, slide, cancel, jump, landing, ADS, collision, crouch clearance, fixed steps, map spawns, pose');

// Legacy timing, pose targets and recovery checks.
let q=run(createMotion(),2,{z:1,sprint:true});assert.equal(q.mode,'tactical');assert(Math.abs(q.stamina-.412)<.005);assert(Math.abs(q.tacBlend-1)<.001);assert(Math.abs(Math.hypot(q.vx,q.vz)-9.6)<.01);
let tp=pose(q,0,-1,0,0,1/60,false,false);assert(tp.rx>1 && tp.rx<1.08);assert(tp.supportDrop>.99);assert(Math.abs(tp.x-.218)<.015);assert(Math.abs(tp.z+.330)<.002);
let pp=pose(q,0,-1,0,0,1/60,false,true);assert(pp.rx>.82&&pp.rx<.9);assert.equal(carryTargets(false).tac[3],1.04);
run(q,.5,{z:1,aim:true});assert(q.tacBlend<.005);assert(q.ads>.99);assert(pose(q,0,-1,0,0,1/60).supportDrop<.0001);
q=run(createMotion(),4.3,{z:1,sprint:true});assert(q.exhausted);assert.equal(q.mode,'sprint');run(q,4.3,{});assert(!q.exhausted);assert(q.stamina>.95);run(q,.7,{z:1,sprint:true});assert.equal(q.mode,'tactical');
console.log('PASS: legacy stamina depletion/recharge, rifle/pistol carry, tactical arm release, ADS recovery');
