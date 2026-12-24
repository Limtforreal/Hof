const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const checks=[
 ['v341: the light pass draws standing water from the picture itself, with the rain map of the ground','if(wet)fx.setTexture(\'wetMap\',wet.map);'],
 ['floodlight LED faces are excluded','crane floodlight luminous face'],
 ['floodlights keep their diffuse light; PBR adds their specular (wet ground and metal catch the fixtures), Standard stays glare-free','l.diffuse=C.FromHexString(a.color);l.specular=isPbr?l.diffuse.clone():C.Black();'],
 ['v341: oval puddle decals step aside where the light pass draws the water','const on=wet>.055&&!lensWater;'],
 ['volumetric floodlight shafts are excluded','crane floodlight soft volumetric shaft'],
 ['puddle decals take the probe, dry or wet, so rain never recompiles them','puddleMat.reflectionTexture=reflection;'],
 ['asphalt carries no reflection texture','gmat.reflectionTexture=null'],
 ['asphalt stays fully matte','gmat.roughness=1;gmat.metallic=0;gmat.specularIntensity=0'],
 ['puddle water is non-metallic','puddleMat.metallic=0'],
 ['PBR water diffuse remains while specular is reduced','puddleMat.directIntensity=.72'],['puddle specular is low (0.12)','puddleMat.specularIntensity=.12']
];
for(const [label,needle] of checks)assert(s.includes(needle),label);
assert(s.includes('puddleMat._roughness=mobile?lerp(.27,.19):lerp(.12,.05)'));
assert(s.includes('puddleMat.alpha=Math.max(0,(wet-.035)/.965)*(mobile?.5:.78)'));
console.log(`PASS ${checks.length+2} wet-surface/reflection contracts.`);
