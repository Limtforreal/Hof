const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile+''),'utf8'),modules={};
const a=src.indexOf("modules['gunfeel.js']="),b=src.indexOf("\nmodules['vfx173.js']",a);assert(a>=0&&b>a);vm.runInNewContext(src.slice(a,b),{modules,Math,Number});
const g=modules['gunfeel.js'],weapon={id:'a5_carbine',cat:'ar',rv:.012,rh:.0045,mag:32},stats={rv:.012,rh:.0045,mag:32},cfg={optic:'red_dot',underbarrel:'none',muzzle:'none',grip:'none'};
const p=g.profile(weapon,stats,cfg),full=g.create(),ads=g.create(),dry=g.create();
g.impulse(full,p);g.impulse(ads,p,{ads:1});g.impulse(dry,p,{dry:true});
let peak=0,adsPeak=0,dryPeak=0;
for(let i=0;i<30;i++){peak=Math.max(peak,g.advance(full,1/60).rx);adsPeak=Math.max(adsPeak,g.advance(ads,1/60).rx);dryPeak=Math.max(dryPeak,g.advance(dry,1/60).rx);}
assert(peak>.035,'rifle visual kick must be visible');assert(adsPeak>peak*.65&&adsPeak<peak,'ADS still has readable weapon recoil');assert(dryPeak<peak*.4,'dry fire remains restrained');
for(const needle of ['function poseShotArms(f)','poseShotArms(f);','const attenuation=1-.45*ads','viewRig.position.z+=f.z*(1-.55*ads)','combat300.shot(recoil300,stats,{aim:!!aim,crouch:kick})','wrist.rotationQuaternion=wristRot.multiply'])assert(src.includes(needle),`missing recoil response ${needle}`);
console.log('PASS weapon-class recoil profile, ADS kick, camera impulse, trigger/support hand flex and return path.');
