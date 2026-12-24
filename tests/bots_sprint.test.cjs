const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const start=s.indexOf("modules['motion.js']=(()=>{");const end=s.indexOf('\n})();',start);const ms=s.slice(start,end+6);
const sb={modules:{}};vm.createContext(sb);vm.runInContext(ms,sb);const {createMotion,stepMotion}=sb.modules['motion.js'];let m=createMotion();const input={x:0,z:1,yaw:0,weight:1,sprint:true,crouch:false,aim:false,reload:false};const flat={blocked:()=>false,floorAt:()=>0};for(let k=0;k<60;k++)stepMotion(m,input,flat,1/60);assert(m.mode==='tactical'&&Math.abs(m.vz)>9);stepMotion(m,{...input,aim:true},flat,1/60);assert(m.tactical===0);stepMotion(m,input,flat,1/60);assert(m.tactical===1);
// MW2019-style: tac sprint is a limited burst; normal sprint continues after it runs out.
for(let k=0;k<60*4;k++)stepMotion(m,input,flat,1/60);assert(m.mode==='sprint'&&m.tactical===0&&Math.abs(Math.hypot(m.vx,m.vz)-8)<.05,'tac runs out into sprint');
{const r=createMotion();for(let k=0;k<60*8;k++)stepMotion(r,{...input,tireless:true},flat,1/60);assert(r.tactical===1&&r.stamina===1,'the RUNNER streak perk never tires');}
// Slide, then slide cancel: no recovery crouch, tac sprint refilled and re-engaged straight away.
stepMotion(m,{...input,crouchPress:true},flat,1/60);assert(m.slide>0&&m.mode==='slide');for(let k=0;k<12;k++)stepMotion(m,input,flat,1/60);
stepMotion(m,{...input,crouchPress:true},flat,1/60);assert.equal(m.slide,0);assert.equal(m.slideRecover,0);assert(m.stamina>.99);for(let k=0;k<20;k++)stepMotion(m,input,flat,1/60);assert.equal(m.mode,'tactical','cancel goes straight back to tac sprint');
// Without a cancel the slide ends in a crouched recovery before sprint returns.
stepMotion(m,{...input,crouchPress:true},flat,1/60);let sawRecover=false;for(let k=0;k<70;k++){stepMotion(m,input,flat,1/60);if(m.slideRecover>0){sawRecover=true;assert.notEqual(m.mode,'tactical');}}assert(sawRecover);
// Bunny hop: a jump keeps the sprint speed through the air.
m=createMotion();for(let k=0;k<40;k++)stepMotion(m,input,flat,1/60);stepMotion(m,{...input,jump:true},flat,1/60);let minAir=99;while(!m.ground){stepMotion(m,{...input,sprint:false},flat,1/60);minAir=Math.min(minAir,Math.hypot(m.vx,m.vz));}assert(minAir>9,'air keeps momentum '+minAir);
// Prone toggles, crawls slowly and stands with a jump; a press while firing drops fast (dropshot); a press from a sprint dives.
m=createMotion();stepMotion(m,{...input,sprint:false,z:0,pronePress:true},flat,1/60);assert(m.prone);for(let k=0;k<60;k++)stepMotion(m,{...input,sprint:false},flat,1/60);assert.equal(m.mode,'prone');assert(Math.hypot(m.vx,m.vz)<1.3);assert(m.body<.9&&m.stance<.6);
stepMotion(m,{...input,sprint:false,jump:true},flat,1/60);assert(!m.prone);
m=createMotion();stepMotion(m,{...input,sprint:false,z:0,fire:true,pronePress:true},flat,1/60);for(let k=0;k<6;k++)stepMotion(m,{...input,sprint:false,z:0,fire:true},flat,1/60);const fast=m.stance;m=createMotion();stepMotion(m,{...input,sprint:false,z:0,pronePress:true},flat,1/60);for(let k=0;k<6;k++)stepMotion(m,{...input,sprint:false,z:0},flat,1/60);assert(fast<m.stance-.15,'dropshot drops faster');
m=createMotion();for(let k=0;k<40;k++)stepMotion(m,input,flat,1/60);stepMotion(m,{...input,pronePress:true},flat,1/60);assert.equal(m.mode,'dive');for(let k=0;k<120&&!m.prone;k++)stepMotion(m,{...input,sprint:false},flat,1/60);assert(m.prone&&m.ground,'dive lands prone');
console.log('PASS tac sprint burst, slide cancel refill, slide recovery, bunny hop momentum, prone, dropshot, dive');
let seed=9;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);const math=Object.create(Math);math.random=rand;
// The mock-world bot section (tactical run / slide / crouch clips) targeted an older botTick
// that ran without the real map. Current bot movement and combat are covered by
// bot-sim.cjs against the real world module.
