// Two weapons and two grenades: the throw is the same on every screen, walls stop it and shield from it, and the host counts.
const cur=require('./current-build.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('src/'+cur.runtimeFile),html=read('index.html'),modules={};
const from=src.indexOf("modules['frag342.js']=");vm.runInNewContext(src.slice(from,src.indexOf('})();',from)+5),{modules,Math});
const F=modules['frag342.js'],near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} and ${b}`);
const wall={x:0,y:0,z:-6,w:8,h:3,d:.5},world=obs=>({half:[20,20],nearby:(x,z,r)=>obs.filter(o=>Math.abs(x-o.x)<=o.w/2+r&&Math.abs(z-o.z)<=o.d/2+r),ramps:[],rampAt:()=>null});

// Frame rate does not move the landing point.
const run=fps=>{const g=F.create([0,1.5,0],F.toss([.2,.1,-.97])),w=world([wall]);let n=0;while(!F.step(g,1/fps,w))assert(++n<fps*4);near(n/fps,F.FUSE,1/fps+.01,'fuse');return g;};
const at=run(60);for(const fps of [12,30,144]){const g=run(fps);for(const k of 'xyz')near(g[k],at[k],1e-9,fps+' fps '+k);}
assert(at.z>-5.75,'the wall holds it');near(at.y,F.R,.02,'it lies on the ground');
const far=F.landing([0,1.5,0],F.toss([0,0,-1]),world([]));assert(far.z<-12&&far.z>-20,'thrown flat it goes '+far.z);
const edge=F.landing([19,1.5,0],F.toss([1,.3,0]),world([]));assert(edge.x<20,'never leaves the map');

// Bots: a lob comes down on its mark, and nobody throws what an arm cannot.
for(const d of [6,11,15]){const v=F.lob([0,1.5,0],[d,0,0]);assert(v,'reach '+d);const g=F.create([0,1.5,0],v);let hit=null;while(!F.step(g,F.STEP,world([])))if(hit===null&&g.hit)hit=g.x;near(hit,d,.5,'lob');}
assert.equal(F.lob([0,1.5,0],[60,0,0]),null);

// Damage falls with distance; cover takes it away.
assert(F.damage(1)>100&&F.damage(4.4)>=100&&F.damage(6)<80&&F.damage(F.REACH)===0);let last=999;for(let d=0;d<8;d+=.1){assert(F.damage(d)<=last);last=F.damage(d);}
const boom={x:0,y:.05,z:0},man={x:3,y:0,z:0};assert(F.harm(boom,man,()=>true)>=100);assert.equal(F.harm(boom,man,()=>false),0);
const half=F.harm(boom,man,(a,b)=>b.y>1.4);assert(half>0&&half<F.harm(boom,man,()=>true),'a low wall helps');

// Online: the host allows two a life, takes the hit after the thrower died, and gives nobody a point for a mistake.
let now=0;const box={console,crypto:require('node:crypto').webcrypto,performance:{now:()=>now},setInterval:()=>0,clearInterval(){},setTimeout(){},localStorage:{getItem:()=>null,setItem(){}},location:{port:'',protocol:'https:',href:'https://x/',search:''},document:{readyState:'loading',addEventListener(){}},URLSearchParams,hofGame:{map:()=>'endgame'}};box.window=box;
vm.runInNewContext(read('src/hof-net-1.0.js'),box);const {Host,PROTO}=box.hofNet,host=new Host({code:'ABCDE',via:'test',roomName:'T',perTeam:1});
const [a,b]=[0,1].map(i=>{const p={open:true,kind:'fake',got:[],send(m){this.got.push(m);},close(){}};host.attach(p);p.onmessage({t:'hello',v:PROTO,pid:'p'+i,name:'P'+i,weapon:'ak47',side:'usp'});return p;});
now=1000;host.start();assert.equal(host.state,'match');const [pa,pb]=['p0','p1'].map(k=>host.players.get(k)),place=(p,x)=>{p.onmessage({t:'spawn'});host.players.get(p===a?'p0':'p1').ar=0;p.onmessage({t:'st',s:{x,z:0}});};place(a,0);place(b,10);
const thrown=()=>b.got.filter(m=>m.t==='frag').length,toss=()=>a.onmessage({t:'frag',o:[0,1.5,0],v:[10,3,0]});
a.onmessage({t:'hit',v:'p1',d:80,g:[10,0]});assert.equal(pb.hp,100,'no grenade was thrown');
a.onmessage({t:'frag',o:[0,NaN,0],v:[1,1,1]});a.onmessage({t:'frag',o:[0,1.5,0],v:[900,0,0]});assert.equal(thrown(),0,'nonsense is not passed on');
toss();toss();toss();assert.equal(thrown(),2,'two a life');
a.onmessage({t:'hit',v:'p1',d:80,g:[60,0]});assert.equal(pb.hp,100,'too far from the blast');
b.onmessage({t:'hit',v:'p0',d:150});assert.equal(pa.alive,false);now+=2600;a.onmessage({t:'hit',v:'p1',d:150,g:[9,0]});assert.equal(pb.alive,false,'it still goes off after its thrower died');assert.equal(host.score.A,1);assert.equal(host.score.B,1);assert(a.got.some(m=>m.t==='kill'&&m.g===true));
place(a,0);place(b,10);toss();assert.equal(thrown(),3,'a new life, new grenades');a.onmessage({t:'hit',v:'p0',d:150,g:[1,0]});assert.equal(pa.alive,false);assert.deepEqual([host.score.A,host.score.B,pa.k,pa.d],[1,1,1,2],'own grenade: a death, no point');
place(a,0);now+=20000;a.onmessage({t:'hit',v:'p1',d:90,g:[10,0]});assert.equal(pb.hp,100,'an old throw does not count');

// Every way to use them is on the screen: keys, touch buttons, counters, the warning, and the HUD editor.
for(const id of ['touchSwap','touchNade','nadeLeft','fragLeft','fragWarn'])assert(html.includes(`id="${id}"`),id);
for(const id of ['touchSwap','touchNade'])assert(read('src/hof-hudedit-1.0.js').includes(id),'editor '+id);
assert(html.includes('Firewarden3D'),'the grenade model is CC BY');
const start='async function boot(){catalog=',i=src.indexOf(start)+start.length,catalog=JSON.parse(src.slice(i,src.indexOf("};options('weapon'",i)+1));
assert(catalog.WEAPONS.some(w=>!w.hidden&&w.slot==='secondary'&&w.cat==='pistol'),'a pistol for the second slot');
for(const f of ['assets/models/weapons/frag_v343.glb','assets/ui/weapon_icons400/frag.png','assets/textures/blast_v342.webp','assets/audio/frag342/pin.mp3','assets/audio/frag342/blast_0.mp3','assets/audio/frag342/blast_far.mp3'])assert(fs.existsSync(path.join(__dirname,'..',f)),f);
console.log('PASS two weapons and grenades: same landing at 12-144 FPS, cover, two a life, host rules');
