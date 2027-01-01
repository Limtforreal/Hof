// 4.2.4: a shotgun's fire, smoke and pellets have a look of their own; the weapon room works again after the game restarts inside the page.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('src/aegis-2.4.6.js');
const a=src.indexOf("modules['hitfx344.js']="),box={modules:{},Math};vm.runInNewContext(src.slice(a,src.indexOf('\n})();',a)+6),box);const hf=box.modules['hitfx344.js'];
let last=-1;for(let u=0;u<=1;u+=.01){const f=hf.puff(u);assert(f>=last&&f>=0&&f<=7);last=f;}assert(last>6.9,'the cloud gets to its last picture');
for(const k of Object.keys(hf.PUFF)){assert.equal(hf.PUFF[k].length,8);assert.equal(hf.between(hf.PUFF[k],7),hf.PUFF[k][7]);assert(hf.PUFF[k].every((v,i,l)=>!i||v>=l[i-1]),k+' only grows');}
// Both sheets ship, and the cheap one is for Low.
for(const f of ['shell_v424','shell_v424_lo'])assert(fs.existsSync(path.join(__dirname,'../assets/textures',f+'.webp'))&&JSON.stringify(JSON.parse(read('src/offline.json'))).includes(f+'.webp'));
assert(src.includes("name.startsWith('hit_lo')?'shell_v424_lo':'shell_v424'"));
// The thread of smoke ends by itself, never outgrows the mesh, and leaves with the shotgun.
const b=src.indexOf('const thread424='),code=src.slice(b,src.indexOf('// Everything alive this frame goes into the one mesh',b));
const room=vm.runInNewContext(`const visuals={root:{}},cam={position:{x:0,y:0,z:0},getForwardRay:()=>({direction:{x:0,y:0,z:1}})},HF344={clock:0},vec=(x,y,z)=>({x,y,z}),muzzleAt424=()=>({x:0,y:1,z:1});let weapon={cat:'shotgun'};${code};({thread424,advanceThread424,drop(){weapon={cat:'smg'};}})`,{Math,Float32Array});
let most=0;const run=(n,space)=>{for(let i=0;i<n;i++){let quads=0;room.advanceThread424(1/60,true,O=>{quads++;assert(O.every(Number.isFinite));},()=>quads<space);most=Math.max(most,quads);assert(quads<=space);}};
const shoot=()=>Object.assign(room.thread424,{on:true,t:0,next:0,level:2,a:[.2,.2,.2]});shoot();run(60,99);assert(most>=8&&most<=20,'points '+most);run(120,99);assert.equal(room.thread424.points.length,0);
shoot();run(40,3);room.drop();run(1,99);assert(!room.thread424.on&&!room.thread424.points.length);
// A new map or quality makes a new weapon view: the names must follow every one of them, not only the first.
const noir=read('src/hof-noir-5.0.js'),f=noir.indexOf('const follow = '),cut=noir.slice(f,noir.indexOf('\n',noir.indexOf("'hof:gunview'",f))),hear=[],page={gs:{},draw(){},window:{},document:{addEventListener:(n,fn,o)=>hear.push([fn,o])}};vm.runInNewContext(cut,page);
assert.equal(hear.length,1);for(let i=0;i<3;i++){page.window.hofGunView={};assert(!hear[0][1]?.once);hear[0][0]();assert.equal(page.window.hofGunView.onframe,page.draw,'view '+i);}
assert(/for\(const m of scene\.meshes\)if\(\/\^\(war \|harbor skybox\$\)\/\.test\(m\.name\)\)m\.layerMask=on\?0/.test(src),'the sky does not cover the weapon room');
console.log('PASS shell fire, weapon room after a restart');
