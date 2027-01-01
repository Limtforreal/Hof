// v410: Low draws the real screen and gives pixels up only while the phone falls behind; operators are posed at half rate.
const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8'),line=re=>{const m=src.match(re);assert(m,String(re));return m[0];};
const floor=(low,dpr,q='low')=>vm.runInNewContext(line(/const LOW410=.*;/)+`floor410('${q}')*Math.min(LOW410,window.devicePixelRatio)`,{lowTier309:low,window:{devicePixelRatio:dpr}});
for(const dpr of [1.5,2,3])assert(Math.abs(floor(true,dpr)-.62)<1e-9,'a weak phone may still go as low as before');
assert(Math.abs(floor(false,3)-.93)<1e-9);
const start=(q,saved,touchMode=true,low=true,w=1920,h=1080)=>vm.runInNewContext(line(/const resKey410=.*;/)+line(/function phoneStart328\(q\)\{.*\}/)+`phoneStart328('${q}')`,{localStorage:{getItem:k=>saved[k]??null},dynamicResolution:{min:.31},touchMode,lowTier309:low,innerWidth:w,innerHeight:h,devicePixelRatio:1,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});
assert.equal(start('low',{}),1);assert(Math.abs(start('low',{},false)-.659)<.01,'a weak computer starts a 1080p screen near 720p');assert.equal(start('low',{},false,true,1024,600),1);assert.equal(start('low',{},false,false),1);assert.equal(start('low',{'hof.res.low':'.5'}),1,'a figure measured against the old size does not count');assert.equal(start('low',{'hof.res.low410':'.7'}),.7);assert.equal(start('high',{'hof.res.high':'.8'}),.8);
// Two operators at 60 fps: each posed every other frame, never on the same one; every frame at 30 fps; a shot does not wait.
const half=vm.runInNewContext(src.slice(src.indexOf('function halfRate410'),src.indexOf('\nfunction ',src.indexOf('function halfRate410')+9)>0?src.indexOf('b.due410!==false)return prepare.apply(this,a);};}}')+'b.due410!==false)return prepare.apply(this,a);};}}'.length:0)+';halfRate410',{engine:{getDeltaTime:()=>16.7}});
const run=(ms,frames=60)=>{const bots=[{},{}],n=[0,0];let both=0;for(let f=0;f<frames;f++){bots.forEach((b,i)=>{half(b,i,ms);n[i]+=b.due410;});both+=bots[0].due410&&bots[1].due410;}return {n,both};};
const a=run(16.7);assert(a.n.every(v=>v===30),a.n+'');assert.equal(a.both,0);assert(run(33.4).n.every(v=>v===60));
const b={};half(b,0,16.7);half(b,0,16.7);b.ai={pendingShot:{}};half(b,0,16.7);assert(b.due410);
let prepared=0;const c={a:{a:{skeletons:[{prepare(){prepared++;}}]}}};for(let f=0;f<10;f++){half(c,0,16.7);c.a.a.skeletons[0].prepare();}assert.equal(prepared,5,'bones are sent only when they moved');
console.log('PASS weak phone 410');
