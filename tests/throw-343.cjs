// The grenade stays in the hand while the button is down and leaves when it is let go; putting it away costs nothing.
const cur=require('./current-build.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('src/'+cur.runtimeFile),cut=(a,b)=>{const i=src.indexOf(a);assert(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const box={modules:{},atob,Uint8Array,Int16Array,Int8Array,Float32Array,Math,console};vm.createContext(box);vm.runInContext(cut("modules['reload339.js']=","modules['gunfeel.js']="),box);
const {decode,sample}=box.modules['reload339.js'],clip=decode(JSON.parse(read('assets/models/hands/throw_v343.json')));

// The clip: in order, ends where it starts, quaternions stay turns, and the body has every joint it needs.
assert(clip.pin<clip.hold&&clip.hold<clip.out&&clip.out<clip.ready&&clip.ready<=clip.throw.dur&&clip.body.dur===clip.throw.dur);
const T=clip.throw,a=[...sample(T,0).row],z=[...sample(T,1).row];assert(a[T.at.off]<.03&&z[T.at.off]<.03,'on the gun at both ends');for(let i=0;i<7;i++)assert(Math.abs(a[T.at.gun+i]-z[T.at.gun+i])<.01,'the gun comes back');
for(const k of ['mx_Spine','mx_Spine1','mx_Spine2','mx_LeftShoulder','UpperArmL','LowerArmL','WristL'])assert(k in clip.body.at,k);
for(const [c,at] of [[T,[T.at.left+3,T.at.gun+3]],[clip.body,Object.values(clip.body.at)]])for(let k=0;k<=100;k++){const r=sample(c,k/100).row;for(const i of at)assert(Math.abs(Math.hypot(r[i],r[i+1],r[i+2],r[i+3])-1)<.13,'turn at '+k);}

// The button, at any frame rate.
vm.runInContext(`let on=true,respawn=0,hanging422=()=>false,reloading=1,inspectTime=0,motion={},swap342={dir:0},thrown=0,pins=0,swaps=0;const active=()=>on,combatAudio={frag:k=>{if(k==='pin')pins++;}},swapWeapon342=()=>{swaps++;};
 const frags342={left:2,t:-1,clip:null,bits:[]};function releaseFrag342(){frags342.out=true;frags342.left--;thrown++;}
 ${cut('function throwFrag342()','function releaseFrag342()')}`,box);
box.clip=clip;const js=c=>vm.runInContext(c,box);js('frags342.clip=clip');const run=(s,fps=60)=>{for(let i=0;i<Math.round(s*fps);i++)js(`advanceThrow343(${1/fps})`);},fresh=()=>js('endThrow343();frags342.left=2;frags342.swap=false;thrown=pins=swaps=0;respawn=0;motion={}');
for(const fps of [15,60,144]){fresh();js('throwFrag342()');run(5,fps);assert.deepEqual([js('thrown'),js('pins'),js('frags342.t')],[0,1,clip.hold],fps+' fps: held');js('tossFrag343()');run(clip.out-clip.hold+2/fps,fps);assert.equal(js('thrown'),1,fps+' fps: let go');run(1,fps);assert.equal(js('frags342.t'),-1);}
fresh();js('throwFrag342();tossFrag343()');run(clip.out-.05);assert.equal(js('thrown'),0);run(.1);assert.equal(js('thrown'),1,'a tap throws');js('throwFrag342()');run(3);assert.deepEqual([js('thrown'),js('frags342.left')],[1,1],'pressed again during the throw: the next one is held');js('tossFrag343()');run(1);assert.equal(js('thrown'),2);js('throwFrag342()');assert.equal(js('frags342.t'),-1,'none left');
for(const [why,stop] of [['pause','cancelFrag343()'],['climbing','motion.mantle=true'],['dying','respawn=2']]){fresh();js('throwFrag342()');run(1);js(stop);run(1);assert.deepEqual([js('thrown'),js('frags342.left'),js('frags342.t')],[0,2,-1],why+' puts it away');js('tossFrag343()');run(1);assert.equal(js('thrown'),0,why);}
fresh();js('throwFrag342()');run(1);js('frags342.swap=true;cancelFrag343()');run(1);assert.deepEqual([js('thrown'),js('swaps')],[0,1],'swapping puts it away, then swaps');
fresh();js('throwFrag342()');assert(js('throwing343()'));js('tossFrag343()');run(clip.ready+.02);assert(!js('throwing343()'),'the gun is ready before the arm is back');

for(const id of ['creditsThrow343'])assert(read('index.html').includes(id));
console.log('PASS grenade: held while pressed, thrown on release at 15-144 FPS, put away for free');
