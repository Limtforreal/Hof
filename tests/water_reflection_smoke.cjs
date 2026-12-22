const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const checks=[
 ['planar reflection remains available',"new B.MirrorTexture('HOF puddle scene reflection'"],
 ['mirror keeps the storm sky','if(reflectionSky&&!puddleMirrorList.includes(reflectionSky))puddleMirrorList.push(reflectionSky)'],
 ['floodlight LED faces are excluded','crane floodlight luminous face'],
 ['floodlights keep their diffuse light; PBR adds their specular (wet ground and metal catch the fixtures), Standard stays glare-free','l.diffuse=C.FromHexString(a.color);l.specular=isPbr?l.diffuse.clone():C.Black();'],
 ['v360: desktop mirror is mipmapped and trilinear so PBR roughness blurs what the wet slab reflects',"new B.MirrorTexture('HOF puddle scene reflection',size,s,true,undefined,B.Texture.TRILINEAR_SAMPLINGMODE)"],
 ['v360: the night asphalt takes the planar mirror on desktop ULTRA/EPIC, the storm probe elsewhere','const r=night?mirror||probe:null;'],
 ['v360: oval puddle decals step aside where the slab mirrors its own standing water','const on=wet>.055&&!groundMirror360();'],
 ['volumetric floodlight shafts are excluded','crane floodlight soft volumetric shaft'],
 ['puddles take the planar mirror on desktop and the probe on phones, dry or wet, so rain never recompiles them','puddleMat.reflectionTexture=puddleMirror||reflection;'],
 ['asphalt no longer receives the planar mirror (matte ground, no reflection texture)','gmat.reflectionTexture=null'],
 ['water mirror energy is restrained','puddleMirror.level=.42'],
 ['asphalt stays fully matte','gmat.roughness=1;gmat.metallic=0;gmat.specularIntensity=0'],
 ['puddle water is non-metallic','puddleMat.metallic=0'],
 ['PBR water diffuse remains while specular is reduced','puddleMat.directIntensity=.72'],['puddle specular is low (0.12)','puddleMat.specularIntensity=.12'],
 ['next-run diagnostic exposes ground mirror routing','groundUsesPlanarMirror:gmat.reflectionTexture===puddleMirror']
];
for(const [label,needle] of checks)assert(s.includes(needle),label);
assert(s.includes('puddleMat.roughness=mobile?lerp(.27,.19):lerp(.12,.05)'));
assert(s.includes('puddleMat.alpha=Math.max(0,(wet-.035)/.965)*(mobile?.5:.78)'));
console.log(`PASS ${checks.length+2} wet-surface/reflection contracts.`);
