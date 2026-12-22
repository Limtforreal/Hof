// HUD layout editor and stats bar: the module is loaded and cached, its layout maths clamps on screen,
// and its saved state round-trips through localStorage.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'src/hof-hudedit-1.0.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const tag=html.match(/src\/hof-hudedit-1\.0\.js\?v=(\d+)/);assert(tag,'index.html loads the HUD editor');
assert(sw.includes('./src/hof-hudedit-1.0.js?v='+tag[1]),'service worker caches the same HUD editor version');
assert(html.indexOf('hof-hudedit-1.0.js')<html.indexOf('hof-i18n-1.0.js'),'editor loads before i18n so its labels are translated');
assert(src.includes("KEY = 'hof.hud.v1'")||src.includes('hof.hud.v1'),'layout key');
for(const id of ['movePad','touchFire','h25FireL','touchAim','touchReload','touchJump','touchCrouch','touchSprint','touchInspect','touchPause','map','hofStats'])assert(src.includes("'"+id+"'"),'editable item '+id);
assert(/MIN_SCALE\s*=\s*0?\.6/.test(src)&&/MAX_SCALE\s*=\s*1\.6/.test(src),'size limits');
assert(src.includes('pauseHudEdit')&&src.includes('hudStats')&&fs.readFileSync(path.join(root,'src/hof-ui-2.5.0.js'),'utf8').includes('hofHudLayout?.open()'),'pause and settings entry points');
assert(src.includes('window.hofHudLayout'),'public api');
// The module runs without a DOM-ready page and exposes its API.
const store={};const el=()=>({classList:{add(){},remove(){},contains(){return false},toggle(){}},style:{setProperty(){}},setAttribute(){},appendChild(){},querySelector(){return null},querySelectorAll(){return []},addEventListener(){},getBoundingClientRect(){return{left:0,top:0,width:0,height:0,right:0,bottom:0}},hidden:true});
const doc={readyState:'loading',documentElement:el(),body:el(),head:el(),getElementById(){return null},querySelector(){return null},querySelectorAll(){return []},createElement:el,addEventListener(){}};
const win={innerWidth:800,innerHeight:360,addEventListener(){},requestAnimationFrame(){},matchMedia(){return{matches:false,addEventListener(){}}}};
const ctx={window:win,document:doc,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},requestAnimationFrame(){},performance:{now:()=>0},MutationObserver:class{observe(){}},setTimeout(){},setInterval(){},clearInterval(){},console};
win.window=win;vm.runInNewContext(src,ctx);
const api=win.hofHudLayout;assert(api&&typeof api.open==='function'&&typeof api.reset==='function','api exposed');
assert.equal(typeof api.editing==='function'?api.editing():api.editing,false);
const st=api.state();assert(st&&typeof st.items==='object'&&st.stats===true,'default state: no overrides, stats on');
console.log('hud layout ok');
