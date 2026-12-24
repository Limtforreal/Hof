const __CUR=require('./current-build.cjs');
const fs=require('fs'),assert=require('assert'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'../src/'+__CUR.runtimeFile+''),'utf8');
const checks=[
 ['crane floodlights keep diffuse light; specular only on PBR presets','l.diffuse=C.FromHexString(a.color);l.specular=isPbr?l.diffuse.clone():C.Black();'],
 ['realtime floodlights skip the ground only while it shows the baked light','world.groundBaked360?.()!==false'],
 ['the world reports whether the visible asphalt carries the baked light','groundBaked360:()=>ground.material===gmat&&realReady230'],
 ['v360: the rain-night asphalt blends in standing water and damp patches by wetness','d.diffuseBlendLevel=w;d.roughnessBlendLevel=w;'],
 ['moonlight has zero specular unless realism mode adds a dim blue highlight',"sun.specular=real?C.FromHexString('#647d9c'):C.Black()"],
 ['beacon lights have zero specular',"l.diffuse=C.FromHexString('#ff2938');l.specular=C.Black();"],
 ['v360: a strike lifts the light that is there; a light of its own rebuilds every shader of the map','sun.intensity=moonLightBase*moonLightFactor*(1+FLASH_SUN360*flash);'],
 ['PBR asphalt ignores metallic blue channel','gmat.useMetallnessFromMetallicTextureBlue=false;'],
 ['PBR asphalt metallic is zero','gmat.metallic=0;'],
 ['PBR asphalt specular is zero','gmat.specularIntensity=0;'],
 ['PBR asphalt clearcoat is disabled','gmat.clearCoat.isEnabled=false;'],
 ['asphalt has no environment reflection','gmat.reflectionTexture=null;gmat.environmentIntensity=0;'],
 ['Standard asphalt specular is black','gmat.specularColor=C.Black();gmat.specularPower=8;'],
 ['puddle decals reflect the probe','puddleMat.reflectionTexture=reflection;'],
 ['puddle direct PBR specular is reduced','puddleMat.specularIntensity=.12;'],
 ['diagnostics expose ground reflection state','groundHasEnvironmentReflection:!!gmat.reflectionTexture'],
 ['diagnostics expose moon specular','moonSpecular:[sun.specular?.r??0,sun.specular?.g??0,sun.specular?.b??0]']
];
for(const [label,needle] of checks)assert(s.includes(needle),label);
console.log(`PASS ${checks.length} lighting contracts.`);
