const fs=require('fs'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/aegis-1.8.6.js'),'utf8');
const checks=[
 ['planar reflection remains available',"new B.MirrorTexture('HOF puddle scene reflection'"],
 ['mirror keeps the storm sky','if(reflectionSky&&!puddleMirrorList.includes(reflectionSky))puddleMirrorList.push(reflectionSky)'],
 ['floodlight LED faces are excluded','crane floodlight luminous face'],
 ['floodlight diffuse light is preserved while specular is reduced','l.specular=C.FromHexString(a.color).scale(.12)'],
 ['volumetric floodlight shafts are excluded','crane floodlight soft volumetric shaft'],
 ['puddles still receive the planar mirror','puddleMat.reflectionTexture=wet>.08?(puddleMirror||reflection):null'],
 ['asphalt no longer receives the planar mirror','gmat.reflectionTexture=reflection;gmat.environmentIntensity=wet>.12?.16:.22'],
 ['water mirror energy is restrained','puddleMirror.level=mobile?.34:.42'],
 ['wet asphalt roughness is increased','gmat.roughness=lerp(1,.82)'],
 ['puddle water is non-metallic','puddleMat.metallic=0'],
 ['PBR water diffuse remains while specular is reduced','puddleMat.directIntensity=.72;puddleMat.specularIntensity=.28'],
 ['next-run diagnostic exposes ground mirror routing','groundUsesPlanarMirror:gmat.reflectionTexture===puddleMirror']
];
for(const [label,needle] of checks)assert(s.includes(needle),label);
assert(s.includes('puddleMat.roughness=lerp(.27,.19)'));
assert(s.includes('puddleMat.alpha=Math.max(0,(wet-.035)/.965)*.78'));
console.log(`PASS ${checks.length+2} wet-surface/reflection contracts.`);
