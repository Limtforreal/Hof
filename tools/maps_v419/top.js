// The top-down pictures of the maps (assets/ui/maps419). Run in the page on Epic, 1024 x 1024, then window.__snap() and a screenshot of the canvas:
// 108 m a side, north (-z) up. Then: convert shot.png -gamma 1.75 (winter 1.15) -modulate 100,122 -sigmoidal-contrast 2.5x45% -quality 78 <map>.webp
(()=>{window.__go=()=>{};scene.fogEnabled=false;const hw=54;
for(const m of scene.meshes)if(/skybox|^war |sun disc|marks|operator|badge|hitbox|cloud|rain|splash|beam |mirrored|santa|sleigh|scars_no|ship|cargo|bulk|snow fall|flake/i.test(m.name)&&!/^(bday|harbor3)/.test(m.name)||m.renderingGroupId===1||bots.some(b=>m.isDescendantOf?.(b.root)))m.setEnabled(false);
const c=new B.FreeCamera('top',new B.Vector3(0,70,0),scene);c.mode=1;c.orthoLeft=-hw;c.orthoRight=hw;c.orthoTop=hw;c.orthoBottom=-hw;c.minZ=1;c.maxZ=120;c.upVector=new B.Vector3(0,0,-1);c.setTarget(new B.Vector3(0,0,0.0001));c.layerMask=cam.layerMask;
for(const p of [...(scene.postProcessRenderPipelineManager?.supportedPipelines||[])])try{scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(p._name,cam);}catch{}
window.__snap=()=>{scene.activeCamera=c;scene.activeCameras=[];scene.materials.forEach(m=>{m.unfreeze?.();m.markAsDirty?.(31);});for(let i=0;i<6;i++){engine.beginFrame();scene.render();engine.endFrame();}};window.__go=()=>window.__snap();
return {rh:scene.useRightHandedSystem,half:playerHalf235,mode:c.mode,names:scene.meshes.filter(m=>m.isEnabled()&&m.isVisible&&m.getTotalVertices()).map(m=>m.name).filter(n=>!/^(bday|harbor3)/.test(n)).slice(0,60)};})()
