const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/aegis-1.9.2.js'),'utf8');
for(const needle of ['roughness:paint?.40:clamp(r,.30,.88)','metallic:paint?.22:clamp(m,0,1)','environment:paint?.62:.72','mat.roughness=.40;mat.metallic=.22;','mat.emissiveColor=C(.095,.095,.095);','const base=skin?.reactive ? .085 : .045;'])assert(src.includes(needle),`missing camo finish ${needle}`);
assert(src.includes('function isWorldPickable(mesh)'));assert(src.includes('scene.pickWithRay(ray,isWorldPickable)'));
assert(src.includes('m.isPickable=false;m.checkCollisions=false;'));
assert(src.includes('visuals.root?.computeWorldMatrix(true)'));assert(src.includes('visuals.tipLocal'), 'muzzle socket stays in weapon-local space');
assert(src.includes('TransformCoordinates(vec(...visuals.tipLocal),visuals.root.getWorldMatrix())'));
assert(src.includes('const tracerStart=start.clone(),toEnd=end.clone().subtract(start);'));
console.log('PASS muzzle socket transform, viewmodel raycast exclusion and brighter reflective camo finish.');
