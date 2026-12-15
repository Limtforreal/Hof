(()=>{
class Vec {constructor(x=0,y=0,z=0,w=1){this.set(x,y,z,w)}set(x=0,y=0,z=0,w=1){Object.assign(this,{x,y,z,w,r:x,g:y,b:z,a:w});return this}scale(n){return new Vec(this.x*n,this.y*n,this.z*n)}clone(){return new Vec(this.x,this.y,this.z,this.w)}static White(){return new Vec(1,1,1)}static Black(){return new Vec(0,0,0)}static FromHexString(){return new Vec(.5,.5,.5)}static Zero(){return new Vec()}}
class Obj {constructor(name){this.name=name;this.position=new Vec();this.rotation=new Vec();this.scaling=new Vec(1,1,1);this.direction=new Vec();this.enabled=true;}setEnabled(v){this.enabled=v}isEnabled(){return this.enabled}dispose(){}setTarget(){}attachPostProcess(p){(this.passes??=[]).push(p);window.mockPasses=this.passes.length;}detachPostProcess(p){this.passes=(this.passes||[]).filter(x=>x!==p);window.mockPasses=this.passes.length;}setFloat(){}setVector3(){}setColor3(){}setWeightForAllAnimatables(){}start(){}stop(){}}
class Tex extends Obj {clone(){return new Tex(this.name)}}
class Cube extends Tex {constructor(name,s,a,b,c,onload){super(name);queueMicrotask(()=>onload?.())}}
class Shader extends Obj {forceCompilationAsync(){return Promise.resolve()}}
class PBR extends Obj {constructor(n){super(n);this.albedoTexture=null;this.clearCoat={};this.maxSimultaneousLights=4;}}
class Standard extends Obj {constructor(n){super(n);this.diffuseTexture=null;this.maxSimultaneousLights=4;}}
class Scene {constructor(){this.imageProcessingConfiguration={};this.fogColor=new Vec();this.meshes=[];}setRenderingAutoClearDepthStencil(){}getMeshByName(n){return this.meshes.find(m=>m.name===n)}render(){window.mockFrames=(window.mockFrames||0)+1;}}
class Engine {resize(){}getCaps(){return {maxTextureSize:4096,maxRenderTextureSize:4096,supportDepthStencilTexture:true}}getRenderWidth(){return 844}getRenderHeight(){return 390}setHardwareScalingLevel(){}getDeltaTime(){return 16.66}runRenderLoop(cb){window.mockLoop=cb;setTimeout(cb,20)}stopRenderLoop(){}}
class PostProcess extends Obj {constructor(n,f,p,s,ratio){super(n);this.width=Math.floor(844*ratio);this.height=Math.floor(390*ratio);this.isSupported=true;}isReady(){return true;}}
class Shadow extends Obj{addShadowCaster(){}}
const make=(n,o,s)=>{const m=new Obj(n);s.meshes.push(m);return m};
const builder=new Proxy({}, {get:()=>make});
window.BABYLON={PostProcess,Effect:{ShadersStore:{}},Vector3:Vec,Color3:Vec,Color4:Vec,Engine,Scene,FreeCamera:Obj,HemisphericLight:Obj,DirectionalLight:Obj,PointLight:Obj,TransformNode:Obj,StandardMaterial:Standard,PBRMaterial:PBR,Texture:Tex,CubeTexture:Cube,ColorCurves:Obj,MeshBuilder:builder,Mesh:{MergeMeshes:(a)=>a[0],DOUBLESIDE:2},ShaderMaterial:Shader,ShadowGenerator:Shadow,SceneLoader:{IsPluginForExtensionAvailable:()=>true,LoadAssetContainerAsync:async()=>{throw new Error('mock intentionally does not load models')}}};
})();
