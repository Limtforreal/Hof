// Shotguns: what a shell does to a player in full armour (200) at each distance, pellets inside the ring, claims online.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const src=read('src/aegis-2.4.6.js'),cat=JSON.parse(read('src/catalog.json')),i=src.indexOf(" // 3.1 gunplay: learnable recoil"),c=vm.runInNewContext('(()=>{'+src.slice(i,src.indexOf('coverSpots,coverPoint,peekPoint,flank};',i))+'coverSpots,coverPoint,peekPoint,flank};})()',{Math});
let seed=7;const rand=()=>(seed=seed*16807%2147483647)/2147483647;
for(let n=12;n<=14;n++)for(let k=0;k<n;k++){const [x,y]=c.pellet(k,n,rand()*6,rand);assert(Math.hypot(x,y)<=1.0001);}
// Thick in the middle, thin at the edge: well over half the pellets inside half the area.
{let near=0;for(let s=0;s<500;s++)for(let k=0;k<12;k++)if(Math.hypot(...c.pellet(k,12,rand()*6,rand))<.707)near++;assert(near/6000>.55&&near/6000<.75,'pattern '+near/6000);}
// A man standing: chest .5 m wide, aimed at 1.2 m, feet at 0, head from 1.45 to 1.75 m and .22 m wide.
function shell(w,d,spread){let sum=0;const N=600;for(let s=0;s<N;s++){const t=rand()*6.283;for(let k=0;k<w.pellets;k++){const [a,b]=c.pellet(k,w.pellets,t,rand),x=a*spread/2*d,y=1.2+b*spread/2*d,h=y>1.45;if(y>0&&y<1.75&&Math.abs(x)<(h?.11:.25))sum+=w.dmg*(h?w.hs:1)*c.falloff('shotgun',d);}}return sum/N;}
const guns=cat.WEAPONS.filter(w=>w.pellets>1);assert.equal(guns.length,5);
for(const w of guns){assert(src.includes(`"id":"${w.id}"`)&&src.includes(JSON.stringify(w).slice(0,300)),w.id+' the same in the bundle');const row=[4,8,12,16,20,28].map(d=>[d,shell(w,d,w.sp),shell(w,d,w.ads)]);
 if(process.argv[2])console.log(w.id.padEnd(14),row.map(([d,h,a])=>`${d}m ${h|0}/${a|0}`).join('  '),' rpm',w.rpm);
 const at=d=>row.find(r=>r[0]===d);assert(shell(w,2,w.ads)>=(['spas12','m1014'].includes(w.id)?160:200),'one shell up close, two from the fast ones');assert(at(12)[2]>=80,'middle: three at most');assert(at(20)[2]>=35&&at(20)[2]<150,'far: weak');assert(at(28)[2]<65,'not a rifle');assert(at(12)[1]<at(12)[2],'aiming keeps the shell together');}// a claim is capped at 260 online: more than any player has
assert.match(src,/c\.hd>c\.d\/2/);assert.match(read('src/hof-net-1.0.js'),/air === 'heli' \? 40 : g \? 180 : 260/);assert.match(read('src/hof-ui-2.5.0.css'),/#crosshair\.pellets::before/);
// The aim assist pulled every stray pellet to the middle of the chest, so a shell had no pattern on phones.
assert(src.includes('if(count<2&&aimAssistOn())'));
// What sits on the barrels or under the pump moves with them in a reload.
assert(src.includes("['double_barrel','over_under'].includes(weapon.id)?{barrels:")&&src.includes('{pump:[pumpGrip.root]}')&&src.includes('n.setParent(node(part))'));
// Every pellet is drawn, not only the first three: a shell must not look like a rifle shot. The streak pool holds a whole shell, on Low too.
assert(!/i<3&&count>1/.test(src)&&src.includes('false,count>1?i+1:0)'));
{const [,low,phone,pc]=src.match(/function tracerLimit\(\)\{return touchMode\?\(appliedRender\?\.q==='low'\?(\d+):(\d+)\):(\d+);\}/),most=Math.max(...guns.map(w=>w.pellets));assert(+low>=most*1.5&&+phone>=most*2&&+pc>=most*2);}
// 4.1.5: a shell is a big cloud on every tier, for the shooter and for everyone who watches. The extra pellets cost no rays and do no damage.
{const box={modules:{},Math};vm.runInNewContext(src.slice(src.indexOf("modules['hitfx344.js']="),src.indexOf('\n})();',src.indexOf("modules['hitfx344.js']="))+6),box);const hf=box.modules['hitfx344.js'],room={low:32,medium:56,high:56,ultra:56,epic:56};
 for(const [q,seen] of Object.entries({low:22,medium:28,high:36,ultra:36,epic:36})){const t=hf.tier(q,true);assert(12+t.shell>=seen,q+' '+t.shell);assert(room[q]>=14+t.shell*.7&&t.marks>=12+t.shell,q+': a whole shell fits');}
 const a=src.indexOf('function shellMore415('),b=src.indexOf('function shellBlast415(',a),more=src.slice(a,b);assert(!/pickWithRay|damage|hurt/.test(more));assert.equal(src.split('shellMore415(').length,4,'own shots and everyone else');
 class V{constructor(x,y,z){Object.assign(this,{x,y,z});}add(v){return new V(this.x+v.x,this.y+v.y,this.z+v.z);}addInPlace(v){return Object.assign(this,this.add(v));}subtract(v){return this.add(v.scale(-1));}scale(n){return new V(this.x*n,this.y*n,this.z*n);}scaleInPlace(n){return Object.assign(this,this.scale(n));}normalize(){return this.scaleInPlace(1/Math.hypot(this.x,this.y,this.z));}static Dot(p,q){return p.x*q.x+p.y*q.y+p.z*q.z;}}
 const streaks=[],hits=[],shoot=vm.runInNewContext('('+more+')',{Math,B:{Vector3:V},hitfx:hf,appliedRender:{q:'high'},touchMode:true,surface415:()=>'concrete',addTracer:(s,e,c,npc,p)=>streaks.push([e,npc,p]),hitFx344:(p,n,kind,c,hit)=>hits.push([p,kind,hit])}),eye=new V(0,1.6,0),wall={x:0,y:0,p:new V(0,1.6,8),dist:8,n:new V(0,0,-1),hit:'wall'};
 shoot(eye,eye,new V(0,0,1),new V(1,0,0),new V(0,1,0),.106,[wall,{x:.9,y:0,dist:4}],'original');assert.equal(streaks.length,24);assert(hits.length>8&&hits.length<24,'what is near an enemy leaves no hole in the air');
 for(const [p,kind] of hits){assert(kind==='concrete'&&Math.abs(p.z-8)<1e-6,'on the wall');assert(Math.hypot(p.x,p.y-1.6)<=.053*8*1.5,'inside the ring');}
 streaks.length=0;shoot(eye,eye,new V(0,0,1),new V(1,0,0),new V(0,1,0),.106,[wall],'original',true);assert.equal(streaks.length,12);assert(streaks.every(s=>s[1]===true));}
console.log('PASS shotguns');
