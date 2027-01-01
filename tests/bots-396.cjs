// Bots: hiding places all over both maps, the plates they wear, and the one-button aim and fire of the phone.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict'),root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'src/aegis-2.4.6.js'),'utf8'),cut=(a,b)=>{const i=src.indexOf(a);assert(i>=0,a);return src.slice(i,src.indexOf(b,i));};
for(const map of ['harbor','bday']){
 const modules={'graphics.js':{MAP300:map}};for(const n of ['world.js','combat300.js'])vm.runInNewContext(cut(`modules['${n}']=`,'\n})();')+'\n})();',{modules,Math,Number,Float64Array,Int32Array,Set,localStorage:{getItem:()=>map}});
 const w=modules['world.js'],c=modules['combat300.js'],spots=c.coverSpots(w.objects,w.blocked,w.botSight,w.clearLine,w.reachable);assert(spots.length>100,map+' '+spots.length);
 for(const o of spots){assert(!w.blocked(o.x,o.z,0,.42,1.7));assert(w.path(w.spawns.red[0][0],w.spawns.red[0][1],o.x,o.z).length,`${map} ${o.x},${o.z} can be reached`);}
 // From nearly anywhere there is somewhere to hide from an enemy 18 m away, and it hides.
 let asked=0,got=0;for(const n of w.nodes)for(let k=0;k<4;k++){const t={x:n[0]+18*Math.sin(k*1.57),y:1.6,z:n[1]+18*Math.cos(k*1.57)};if(w.blocked(t.x,t.z)||!w.botSight(t,{x:n[0],y:1,z:n[1]}))continue;asked++;const at=c.coverPoint(spots,{x:n[0],z:n[1]},t,w.botSight);if(at){got++;assert(!w.botSight(t,{x:at[0],y:1,z:at[1]}));}}
 assert(got/asked>(map==='bday'?.75:.9)/* its beach and streets are open ground */,`${map}: cover for ${got} of ${asked}`);console.log(map,spots.length,'spots, cover',got+'/'+asked);
}
const {hurtBot396}=new Function('const calm427=()=>false;'+cut('function hurtBot396','\n')+'\nreturn {hurtBot396};')(),b={hp:100,ar:100};
hurtBot396(b,30);assert.deepEqual(b,{hp:100,ar:70});hurtBot396(b,90);assert.deepEqual(b,{hp:80,ar:0});hurtBot396(b,30);assert.deepEqual(b,{hp:50,ar:0});
const net=fs.readFileSync(path.join(root,'src/hof-net-1.0.js'),'utf8');assert(net.includes('bot: true, hp: 100, ar: 100')&&net.includes('v.hp = v.ar = 100')&&!net.includes('p.bot ? 0 : 100'));

// One button: press aims, the round waits for the sights, a tap still fires, letting go lowers the gun.
const box=vm.createContext({set:'on',motion:{ads:0},weapon:{cat:'ar'},contacts:new Map(),moveId:null,aim:false,trigger:false,shotQueued:false,reloading:0,$:()=>({value:box.set})});
vm.runInContext(cut('const oneButton396=','\nfunction move(e)').replace(/^const (\w+396)/gm,'var $1'),box);
const run=c=>vm.runInContext(c,box),state=()=>run('[aim,trigger,shotQueued,sighted396()].map(Number).join("")');
run('pressFire396()');assert.equal(state(),'1110');run('motion.ads=.9');assert.equal(state(),'1111');run('shotQueued=false;releaseFire396();advanceFire396(.016)');assert.equal(state(),'0001');
run('motion.ads=0;pressFire396();releaseFire396();advanceFire396(.016)');assert.equal(state(),'1010','a tap keeps aiming until its round is gone');run('advanceFire396(.6)');assert.equal(state(),'1011','never waits for ever');
run('pressFire396();shotQueued=false;advanceFire396(.1)');assert.equal(state().slice(0,2),'11','a second press takes the aim over');run('releaseFire396();advanceFire396(.1)');assert.equal(state(),'0001');
run('weapon.cat="sniper";pressFire396();advanceFire396(.1)');assert.equal(state(),'1000','a sniper only aims');run('releaseFire396()');assert.equal(state().slice(0,3),'101');run('shotQueued=false;advanceFire396(.1)');assert.equal(state(),'0001');
run('aim=true;pressFire396();releaseFire396();shotQueued=false;advanceFire396(.1)');assert.equal(state().slice(0,2),'10','aim opened by its own button stays');
run('aim=false;pressFire396();releaseFire396(true);advanceFire396(.1)');assert.equal(state().slice(0,3),'000','a cancelled touch does not fire');
box.set='off';run('pressFire396()');assert.equal(state(),'0111');
console.log('PASS cover spots on both maps, bot plates, one-button fire');
