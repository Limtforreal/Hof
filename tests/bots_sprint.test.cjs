const __CUR=require('./current-build.cjs');
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const start=s.indexOf("modules['motion.js']=(()=>{");const end=s.indexOf('\n})();',start);const ms=s.slice(start,end+6);
const sb={modules:{}};vm.createContext(sb);vm.runInContext(ms,sb);const {createMotion,stepMotion}=sb.modules['motion.js'];let m=createMotion();const input={x:0,z:1,yaw:0,weight:1,sprint:true,crouch:false,aim:false,reload:false};const flat={blocked:()=>false,floorAt:()=>0};for(let k=0;k<60*45;k++)stepMotion(m,input,flat,1/60);assert(m.stamina===1&&m.mode==='tactical'&&Math.abs(m.vz)>9);stepMotion(m,{...input,aim:true},flat,1/60);assert(m.tactical===0);stepMotion(m,input,flat,1/60);assert(m.tactical===1);stepMotion(m,{...input,crouchPress:true},flat,1/60);assert(m.slide>0&&m.mode==='slide');console.log('PASS 45s unlimited tactical sprint, ADS interruption, slide');
let seed=9;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);const math=Object.create(Math);math.random=rand;
// The mock-world bot section (tactical run / slide / crouch clips) targeted an older botTick
// that ran without the real map. Current bot movement and combat are covered by
// bot-sim.cjs against the real world module.
