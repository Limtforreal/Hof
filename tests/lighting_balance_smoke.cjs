const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const checks=[
 ['moonlight remains primary','sun:1.08'],
 ['cool ambient fill','hemi:.34'],
 ['cloud attenuation remains capped','return 1-.12*(1-Math.exp(-depth));'],
 ['moon diagnostic','window.hofMoonlightReport'],
 ['crane floodlight shadow maps remain disabled','shadowSize:0,shadowCount:0'],
 ['moon shadow darkness retained (daylight uses 0)','shadow.darkness=ctx.world.daylight?.()?0:.22'],
 ['moon source position and light direction are unified','sun.direction.set(-moonDirection.x,-moonDirection.y,-moonDirection.z)']
];
for(const [label,needle] of checks)assert(s.includes(needle),label);

assert(!s.includes('moonlight volumetric ray'));
console.log(`PASS ${checks.length} moonlight / shadow balance contracts.`);
