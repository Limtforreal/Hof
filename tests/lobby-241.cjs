const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../src/aegis-2.4.1.js','utf8');
const a=src.indexOf('function lobbyStageMaterial('),b=src.indexOf('\n\nconst operatorJointCache',a);
assert(a>=0&&b>a,'independent lobby scene functions found');
class Vec{constructor(){this.set(0,0,0)}set(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;return this}setAll(v){this.x=this.y=this.z=v;return this}}
class Node{constructor(name){this.name=name;this.position=new Vec();this.rotation=new Vec();this.scaling=new Vec();this.children=[];this.enabled=true;this.material=null;}set parent(p){this._parent=p;if(p?.children)p.children.push(this)}get parent(){return this._parent}setEnabled(v){this.enabled=!!v}isEnabled(){return this.enabled}getChildMeshes(){return this.children.flatMap(c=>c.getChildMeshes?c.getChildMeshes():[c])}}
class Mesh extends Node{constructor(name){super(name);this.isPickable=true;this.checkCollisions=true;this.receiveShadows=true;}getChildMeshes(){return this.children.flatMap(c=>c.getChildMeshes?c.getChildMeshes():[c])}}
class Mat{constructor(name){this.name=name;}forceCompilationAsync(){return Promise.resolve()}}
class Scene{constructor(engine){this.engine=engine;this.meshes=[];this.useRightHandedSystem=false;this.renderCount=0;}whenReadyAsync(){return Promise.resolve()}render(){this.renderCount++}}
class DynamicTexture{constructor(){this.ctx={clearRect(){},fillRect(){},strokeRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}}}};}getContext(){return this.ctx}update(){}}
const B={Scene,FreeCamera:class extends Node{setTarget(v){this.target=v}},HemisphericLight:Node,DirectionalLight:Node,PointLight:Node,TransformNode:Node,StandardMaterial:Mat,DynamicTexture,Color3:class{constructor(r=0,g=0,b=0){this.r=r;this.g=g;this.b=b}static FromHexString(){return new this(.5,.5,.5)}},Color4:class{constructor(r,g,b,a){Object.assign(this,{r,g,b,a})}},SceneLoader:{async LoadAssetContainerAsync(){return {instantiateModelsToScene(){const root=new Node('asset-root'),mesh=new Mesh('operator-mesh');mesh.parent=root;const group={name:'Lobby_Hold',started:false,stop(){this.started=false},start(){this.started=true}};return {rootNodes:[root],animationGroups:[group],meshes:[mesh]}}}}},MeshBuilder:{CreateBox(n){return new Mesh(n)},CreatePlane(n){return new Mesh(n)},CreateGround(n){return new Mesh(n)},CreateSphere(n){return new Mesh(n)}}};
const nodes={play:{hidden:false},operators:{hidden:true},operatorStatus:{textContent:''},operatorLiveStatus:{textContent:''},lobbyPlayerName:{textContent:''},lobbyPlayerLevel:{textContent:''},matchModeTitle:{textContent:''},matchModeSubtitle:{textContent:''},matchRuleLabel:{textContent:''},recordMatches:{textContent:''},recordWins:{textContent:''},recordKills:{textContent:''}};
const classes=new Set();
const ctx={URL,setTimeout:(fn)=>{queueMicrotask(fn);return 0;},clearTimeout(){},B,engine:{getCaps(){return {maxVertexTextureImageUnits:8}}},scene:{useRightHandedSystem:true},vec:(x=0,y=0,z=0)=>new Vec().set(x,y,z),touchMode:true,perfLegacy224:false,renderFailed:false,hofMenuFrame:false,lobbyScene:null,lobbyCamera:null,lobbySceneReady:false,lobbySceneLoading:null,lobbyStageActors:[],lobbyStageContainers:[],lobbyStageShadowMaterial:null,lobbyCameraLayout240:'',lobbyPoseAccumulator240:0,lobbySwayAccumulator240:0,optimizeSkin224(){},hofShowcaseActive(){return true},requestLobbyEquipment(){},hofStatus(v){nodes.operatorStatus.textContent=v;nodes.operatorLiveStatus.textContent=v},$:(id)=>nodes[id]||null,window:{innerWidth:844,innerHeight:390},performance:{now:()=>1000},document:{baseURI:'https://example.test/',body:{classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,v){if(v)classes.add(k);else classes.delete(k)}}}},console};
vm.createContext(ctx);
vm.runInContext(src.slice(a,b)+`\nglobalThis.__state=()=>({ready:lobbySceneReady,actors:lobbyStageActors.length,sceneMeshes:lobbyScene.meshes.length,templates:lobbyStageContainers.length,renderCount:lobbyScene.renderCount,report:window.hofLobbySceneReport241?.(),layout:lobbyCameraLayout240});`,ctx);
(async()=>{
 const ok=await ctx.createDedicatedLobbyScene();assert.equal(ok,true);let st=ctx.__state();assert.equal(st.ready,true);assert.equal(st.actors,1,'only the local player is shown in the lobby');assert.equal(st.templates,1,'only one operator asset is loaded');assert.equal(st.renderCount,1);assert.equal(st.report.renderScene,'independent-player-showcase');assert.equal(st.report.lobbyBots,0);assert.equal(st.report.botsSpawnedOnlyAfterDeploy,true);assert.equal(st.report.weaponPoseHz,30);
 ctx.frameLobbyOperator(1/60);assert(ctx.lobbyStageActors[0].root.isEnabled());assert.equal(ctx.__state().layout,'landscape');
 ctx.window.innerWidth=390;ctx.window.innerHeight=844;ctx.frameLobbyOperator(1/60);assert.equal(ctx.__state().layout,'portrait');
 ctx.hofSyncStage();assert(classes.has('hof-live-operator'));ctx.hofSetMenuVisibility(false);assert(!ctx.lobbyStageActors[0].root.isEnabled()&&!ctx.lobbyStageActors[0].shadow.isEnabled());
 const html=fs.readFileSync(__dirname+'/../index.html','utf8');const start=html.indexOf('<section aria-label="Local multiplayer lobby"'),end=html.indexOf('<div hidden><b id="recordMatches"',start),lobby=html.slice(start,end);
 assert(lobby.includes('aegis-player-identity')&&lobby.includes('lobbyPlayerName')&&lobby.includes('lobbyPlayerLevel'));
 assert(lobby.includes('data-lobby-mode="tdm"')&&lobby.includes('data-lobby-mode="domination"')&&lobby.includes('data-lobby-mode="hardpoint"')&&lobby.includes('data-lobby-mode="snd"')&&lobby.includes('data-lobby-mode="hq"'));
 assert(!lobby.includes('ALLY 01')&&!lobby.includes('ALLY 02')&&!lobby.includes('ALLY 03')&&!lobby.includes('aegis-roster-row'));
 assert(!lobby.includes('matchPreset')&&!lobby.includes('<select aria-label="Match length"'));
 assert(!lobby.includes('aegis-lobby-right')&&!lobby.includes('SQUAD STATUS')&&!lobby.includes('INDEPENDENT SQUAD BAY'));
 assert(html.includes('aegis-2.4.1.js?v=241')&&html.includes('aegis-lobby-2.4.1.css?v=241'));
 assert.equal((src.match(/new B\.Engine\(/g)||[]).length,1);
 assert(src.includes("domination:{id:'domination'")&&src.includes("ruleText:'5 MIN / 50 PTS'")&&!src.includes('MATCH_PRESETS'));
 assert(!src.includes('squad bay stage frame')&&!src.includes('AEGIS squad bay sign texture'));
 const css=fs.readFileSync(__dirname+'/../src/aegis-lobby-2.4.1.css','utf8');assert(css.includes('#lobbyFullStage::after{content:none!important'));assert(css.includes('.aegis-player-identity'));
 const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');assert(sw.includes('aegis-shell-v241')&&sw.includes('aegis-2.4.1.js?v=241')&&sw.includes('aegis-lobby-2.4.1.css?v=241'));

 // Verify the mode catalog, immutable default TDM rule, and persistent local profile progression.
 const ruleStart=src.indexOf('const MATCH_MODES=Object.freeze('),ruleEnd=src.indexOf('function message(s)',ruleStart);assert(ruleStart>=0&&ruleEnd>ruleStart);
 const modeButtons=['tdm','domination','hardpoint','snd','hq'].map(id=>({dataset:{lobbyMode:id},classList:{toggle(){}},setAttribute(){},addEventListener(){}}));
 const profileNodes={matchModeTitle:{textContent:''},matchModeSubtitle:{textContent:''},matchRuleLabel:{textContent:''},recordMatches:{textContent:''},recordWins:{textContent:''},recordKills:{textContent:''},lobbyPlayerName:{textContent:''},lobbyPlayerLevel:{textContent:''}};
 const store=new Map();const modeCtx={saved:{playerName:'DAGGER-9'},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v))},document:{querySelectorAll:()=>modeButtons},$:id=>profileNodes[id]||null,blue:1,red:0,kills:3,matchXP:1250};vm.createContext(modeCtx);
 vm.runInContext(src.slice(ruleStart,ruleEnd)+`\nglobalThis.__modeState=()=>({selectedLobbyMode,matchRules:{seconds:matchRules.seconds,score:matchRules.score},profile:{...playerProfile241},level:playerLevel241()});`,modeCtx);
 let ms=modeCtx.__modeState();assert.equal(ms.selectedLobbyMode,'tdm');assert.equal(ms.matchRules.seconds,300);assert.equal(ms.matchRules.score,50);assert.equal(profileNodes.matchRuleLabel.textContent,'5 MIN / 50 PTS');assert.equal(profileNodes.lobbyPlayerName.textContent,'DAGGER-9');assert.equal(profileNodes.lobbyPlayerLevel.textContent,'LEVEL 01');
 assert.equal(modeCtx.selectLobbyMode241('domination'),false,'unimplemented mode cannot be selected');assert.equal(modeCtx.selectLobbyMode241('tdm'),true);
 modeCtx.finishLobbyRecord();ms=modeCtx.__modeState();assert.equal(ms.profile.totalXP,1250);assert.equal(ms.level,2);assert.equal(profileNodes.lobbyPlayerLevel.textContent,'LEVEL 02');assert(store.has('aegis2.local.player-profile.v1'));
 const persistence=fs.readFileSync(__dirname+'/../src/aegis-persistence-241.js','utf8');assert(persistence.includes('aegis2.local.player-profile.v1')&&persistence.includes('aegis2.local.mode.v1'));

 console.log('PASS AEGIS 2.4.1 lobby: single player only, no lobby bots, visible mode list, fixed mode defaults, player name/level, frameless hangar, solo weapon preview, and v241 cache shell.');
})().catch(e=>{console.error(e);process.exit(1)});
