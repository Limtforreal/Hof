import assert from 'node:assert/strict';import {createRequire} from 'node:module';const {ship}=createRequire(import.meta.url)('./current-build.cjs');
const {safeRigZ,supportVisible,damageBearing,previewDistance,camoUV}=ship('presentation.js');
const bounds=[[-.032,-.18231,-.653],[.032,.04712,.36]];let checks=0;
for(let i=0;i<=100;i++){const angle=i/100*1.1,rot=([x,y,z])=>[x,Math.cos(angle)*y-Math.sin(angle)*z,Math.sin(angle)*y+Math.cos(angle)*z];for(const z of [-.18,-.39,-.8]){const safe=safeRigZ(z,bounds,rot);assert(safe<=z);for(const x of [-.032,.032])for(const y of [-.18231,.04712])for(const zz of [-.653,.36])assert(safe+rot([x,y,zz])[2]<=-.07+1e-10);checks++;}}
for(const [blend,was,want] of [[0,true,true],[.93,true,true],[.95,true,false],[.93,false,false],[.79,false,true]])assert.equal(supportVisible('tactical',blend,was),want);
assert(Math.abs(damageBearing(0,0,-1))<1e-9);assert(Math.abs(damageBearing(0,1,0)-Math.PI/2)<1e-9);assert(Math.abs(damageBearing(0,-1,0)+Math.PI/2)<1e-9);assert(Math.abs(Math.abs(damageBearing(0,0,1))-Math.PI)<1e-9);
assert(previewDistance(bounds,.5,.9)>previewDistance(bounds,2,.9));const uv=camoUV(new Float32Array([0,0,0,1,0,0,0,1,1]));assert.equal(uv.length,6);assert(uv.every(Number.isFinite));assert.notEqual(uv[0],uv[2]);console.log('PASS: '+checks+' A5 clearance cases, support-hand hysteresis, damage direction, preview and generated UV.');
