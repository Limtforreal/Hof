const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../src/aegis-2.4.0.js','utf8');
const a=src.indexOf('function lobbyStageMaterial('),b=src.indexOf('\n\nconst operatorJointCache',a);
assert(a>=0&&b>a,'dedicated lobby scene functions found');
class Vec{constructor(){this.set(0,0,0)}set(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;return this}setAll(v){this.x=this.y=this.z=v;return this}}
class Node{constructor(name){this.name=name;this.position=new Vec();this.rotation=new Vec();this.scaling=new Vec();this.children=[];this.enabled=true;this.material=null;}set parent(p){this._parent=p;if(p?.children)p.children.push(this)}get parent(){return this._parent}setEnabled(v){this.enabled=!!v}isEnabled(){return this.enabled}getChildMeshes(){return this.children.flatMap(c=>c.getChildMeshes?c.getChildMeshes():[c])}}
class Mesh extends Node{constructor(name){super(name);this.isPickable=true;this.checkCollisions=true;this.receiveShadows=true;}getChildMeshes(){return this.children.flatMap(c=>c.getChildMeshes?c.getChildMeshes():[c])}}
class Mat{constructor(name){this.name=name;}forceCompilationAsync(){return Promise.resolve()}}
class Scene{constructor(engine){this.engine=engine;this.meshes=[];this.useRightHandedSystem=false;this.renderCount=0;}whenReadyAsync(){return Promise.resolve()}render(){this.renderCount++}}
class DynamicTexture{constructor(){this.ctx={clearRect(){},fillRect(){},strokeRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}}}};}getContext(){return this.ctx}update(){}}
const B={
 Scene,FreeCamera:class extends Node{setTarget(v){this.target=v}},
 HemisphericLight:Node,DirectionalLight:Node,PointLight:Node,TransformNode:Node,
 StandardMaterial:Mat,DynamicTexture,
 Color3:class{constructor(r=0,g=0,b=0){this.r=r;this.g=g;this.b=b}static FromHexString(){return new this(.5,.5,.5)}},
 Color4:class{constructor(r,g,b,a){Object.assign(this,{r,g,b,a})}},
 SceneLoader:{async LoadAssetContainerAsync(){return {instantiateModelsToScene(){const root=new Node('asset-root'),mesh=new Mesh('operator-mesh');mesh.parent=root;const group={name:'Idle_Gun',started:false,stop(){this.started=false},start(){this.started=true}};return {rootNodes:[root],animationGroups:[group],meshes:[mesh]}}}}},
 MeshBuilder:{CreateBox(n){return new Mesh(n)},CreatePlane(n){return new Mesh(n)},CreateGround(n){return new Mesh(n)},CreateSphere(n){return new Mesh(n)}}
};
const nodes={play:{hidden:false},operators:{hidden:true},operatorStatus:{textContent:''},operatorLiveStatus:{textContent:''}};
const classes=new Set();
const ctx={URL,setTimeout:(fn)=>{queueMicrotask(fn);return 0;},clearTimeout(){},B,engine:{getCaps(){return {maxVertexTextureImageUnits:8}}},scene:{useRightHandedSystem:true},vec:(x=0,y=0,z=0)=>new Vec().set(x,y,z),touchMode:true,perfLegacy224:false,renderFailed:false,hofMenuFrame:false,lobbyScene:null,lobbyCamera:null,lobbySceneReady:false,lobbySceneLoading:null,lobbyStageActors:[],lobbyStageContainers:[],lobbyStageShadowMaterial:null,lobbyCameraLayout240:'',lobbyPoseAccumulator240:0,lobbySwayAccumulator240:0,optimizeSkin224(){},hofShowcaseActive(){return true},requestLobbyEquipment(){},hofStatus(v){nodes.operatorStatus.textContent=v;nodes.operatorLiveStatus.textContent=v},$:id=>nodes[id],window:{innerWidth:844,innerHeight:390},performance:{now:()=>1000},document:{baseURI:'https://example.test/',body:{classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,v){if(v)classes.add(k);else classes.delete(k)}}}},console};
vm.createContext(ctx);
vm.runInContext(src.slice(a,b)+`\nglobalThis.__state=()=>({ready:lobbySceneReady,actors:lobbyStageActors.length,sceneMeshes:lobbyScene.meshes.length,templates:lobbyStageContainers.length,renderCount:lobbyScene.renderCount,report:window.hofLobbySceneReport240?.(),layout:lobbyCameraLayout240});`,ctx);
(async()=>{
 const ok=await ctx.createDedicatedLobbyScene();assert.equal(ok,true);let st=ctx.__state();assert.equal(st.ready,true);assert.equal(st.actors,4);assert.equal(st.templates,2);assert.equal(st.renderCount,1);assert.equal(st.report.renderScene,'independent-squad-bay');assert.equal(st.report.mapSceneRendered,false);assert.equal(st.report.weaponPoseHz,30);
 ctx.frameLobbyOperator(1/60);assert(ctx.lobbyStageActors.every(x=>x.root.isEnabled()));assert.equal(ctx.__state().layout,'landscape');
 nodes.play.hidden=true;nodes.operators.hidden=false;ctx.frameLobbyOperator(1/60);assert(ctx.lobbyStageActors[0].root.isEnabled());assert(ctx.lobbyStageActors.slice(1).every(x=>!x.root.isEnabled()));
 ctx.window.innerWidth=390;ctx.window.innerHeight=844;ctx.frameLobbyOperator(1/60);assert.equal(ctx.__state().layout,'portrait');
 ctx.hofSyncStage();assert(classes.has('hof-live-operator'));
 ctx.hofSetMenuVisibility(false);assert(ctx.lobbyStageActors.every(x=>!x.root.isEnabled()&&!x.shadow.isEnabled()));
 const html=fs.readFileSync(__dirname+'/../index.html','utf8');const lobbyStart=html.indexOf('<section aria-label="Local multiplayer lobby"'),lobbyEnd=html.indexOf('<div hidden><b id="recordMatches"',lobbyStart);const play=html.slice(lobbyStart,lobbyEnd);
 assert(play.includes('aegis-lobby-left')&&play.includes('aegis-lobby-right')&&play.includes('aegis-lobby-bottom'));
 assert(play.includes('INDEPENDENT SQUAD BAY')&&play.includes('NOT A GAME MAP'));
 assert(!play.includes('harbor.jpg'));
 assert(html.includes('aegis-2.4.0.js?v=240')&&html.includes('aegis-lobby-2.4.0.css?v=240')&&html.includes('aegis-persistence-240.js?v=240'));
 assert.equal((src.match(/new B\.Engine\(/g)||[]).length,1);assert(src.includes('lobbyScene=new B.Scene(engine)'));
 assert(src.includes('lobbyPoseAccumulator240<1/30'));assert(src.includes('releaseLobbyStageWeapons240();'));assert(src.includes('if(lobbySceneReady){if(weapon&&hofShowcaseActive()&&!deploying)requestLobbyStageWeapons();return;}'));
 const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');assert(sw.includes('aegis-shell-v240')&&sw.includes('aegis-2.4.0.js?v=240')&&sw.includes('aegis-lobby-2.4.0.css?v=240'));
 console.log('PASS AEGIS 2.4.0 lobby: independent scene, 4 operators, landscape/portrait framing, solo operator view, cached layout, 30 Hz weapon pose budget, map-free UI and v240 shell.');
})().catch(e=>{console.error(e);process.exit(1)});
