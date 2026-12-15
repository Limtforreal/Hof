// Forward-rendered environments. No HDR processing, post-process targets, or WebGPU requirement.
export const ENVIRONMENTS={
 night:{hemi:.72,hemiColor:'#b0c7e5',ground:'#41434a',sun:.88,sunColor:'#c6d9f4',direction:[.5,-1,.4],fog:'#344556',density:.0035,lamps:1.05,exposure:1.03},
 dusk:{hemi:.89,hemiColor:'#bac6e0',ground:'#5c4840',sun:1.22,sunColor:'#ffd1a1',direction:[.75,-.6,.5],fog:'#8a7374',density:.0030,lamps:.70,exposure:1},
 overcast:{hemi:1.1,hemiColor:'#d7e5ed',ground:'#65717a',sun:.78,sunColor:'#e0e7ec',direction:[.4,-1,.35],fog:'#9caeb9',density:.0025,lamps:.25,exposure:1},
};
export function createGraphics(B,scene,hemi,sun,world,{mobile=false,safe=false}={}){
 const C=B.Color3,lights=[]; let activeTexture=null,pending=null,serial=0,environment='night',q='auto';
 const sky=B.MeshBuilder.CreateBox('harbor skybox',{size:160},scene);
 sky.infiniteDistance=true;sky.isPickable=false;sky.receiveShadows=false;sky.setEnabled(false);
 const mat=new B.StandardMaterial('skybox material',scene);mat.backFaceCulling=false;mat.disableLighting=true;mat.fogEnabled=false;mat.diffuseColor=C.Black();mat.specularColor=C.Black();mat.disableDepthWrite=true;sky.material=mat;
 // One extra diffuse dock light on phones, two on desktop. Decorative pools supply remaining illumination.
 for(const [x,z] of (mobile?[[0,-18]]:[[-24,-19],[24,19]])){
   const l=new B.PointLight('harbor fill',new B.Vector3(x,7,z),scene);l.diffuse=C.FromHexString('#ffd8a7');l.specular=C.FromHexString('#a58e78');l.range=26;l.intensity=0;lights.push(l);
 }
 const applyLights=()=>{const a=ENVIRONMENTS[environment];hemi.intensity=a.hemi;hemi.diffuse=C.FromHexString(a.hemiColor);hemi.groundColor=C.FromHexString(a.ground);sun.intensity=a.sun;sun.diffuse=C.FromHexString(a.sunColor);sun.direction.set(...a.direction);sun.position.set(-a.direction[0]*40,-a.direction[1]*40,-a.direction[2]*40);scene.fogColor=C.FromHexString(a.fog);scene.clearColor=new B.Color4(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);scene.fogDensity=a.density;scene.imageProcessingConfiguration.exposure=a.exposure;scene.imageProcessingConfiguration.contrast=1;for(const l of lights)l.intensity=safe||q==='low'?0:a.lamps;world.setLampLevel(safe?0:a.lamps,q);};
 function select(value){environment=Object.hasOwn(ENVIRONMENTS,value)?value:'night';applyLights();const id=++serial;if(pending){pending.dispose();pending=null;}if(safe||value==='off'){sky.setEnabled(false);mat.reflectionTexture=null;activeTexture?.dispose();activeTexture=null;return;}
   const base='assets/textures/alpha06/'+environment;let tex;try{tex=new B.CubeTexture(base,scene,undefined,false,undefined,()=>{if(id!==serial){tex?.dispose();return;}pending=null;const previous=activeTexture;activeTexture=tex;mat.reflectionTexture=tex;sky.setEnabled(true);previous?.dispose();},(err)=>{if(id!==serial)return;pending=null;tex?.dispose();if(!activeTexture)sky.setEnabled(false);console.warn('Skybox unavailable; solid sky remains',err);});tex.coordinatesMode=B.Texture.SKYBOX_MODE;pending=tex;}catch(e){console.warn('Skybox unavailable',e);if(!activeTexture)sky.setEnabled(false);}
 }
 function quality(value){q=value;applyLights();world.setQuality(q,safe);}
 return {select,quality};
}
