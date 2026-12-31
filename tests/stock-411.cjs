// 4.11: taking the factory stock off, the replacement stocks, their numbers, and the cut on every weapon model.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const R=process.argv[2]||path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(R,f)),game=String(read('src/aegis-2.4.6.js')),c=JSON.parse(read('src/catalog.json'));
const mod=(n,extra='')=>{const a=game.indexOf(`modules['${n}']=(()=>{`),b=game.indexOf('\n})();',a);return Function(`const modules={};${extra}${game.slice(a,b+6)};return modules['${n}'];`)();};
const L=mod('loadout.js'),{cutStock,capLines}=mod('stocks411.js');
const by=id=>c.WEAPONS.find(w=>w.id===id),stocks=c.ATTACHMENTS.stock.slice(1);
// who has it
const without=c.WEAPONS.filter(w=>L.available(c,w,'stock').length<2).map(w=>w.id).sort();
assert.deepEqual(without,['aug','deagle','hellrider','m9','minigun','p90','python','stg_solstice','usp']);
assert(!L.available(c,by('uzi'),'stock').some(a=>a.id==='no_stock'),'nothing to take off');
// old saves, unknown parts, the limit of five
const old={optic:'red_dot',muzzle:'monolithic',underbarrel:'vert_grip',laser:'tac_laser',grip:'rubber_grip',camo:'original'};
assert.equal(L.normalize(c,by('ak47'),old).stock,'none');for(const k in old)assert.equal(L.normalize(c,by('ak47'),old)[k],old[k]);
assert.equal(L.normalize(c,by('ak47'),{stock:'from_the_future'}).stock,'none');assert.equal(L.normalize(c,by('p90'),{stock:'heavy_stock'}).stock,'none');
assert.equal(L.normalize(c,by('ak47'),{...old,stock:'heavy_stock'}).stock,'none','five parts are the most');
assert.equal(L.countSlots(L.normalize(c,by('ak47'),{stock:'no_stock'})),1);
// numbers: the factory stock changes nothing, every other one gives something and costs something, 20% at most
const base=L.derive(c,by('ak47'),{});assert.equal(base.kickMul,1);assert.equal(base.adsSpeed,(c.SCOPES.find(a=>a.id==='iron_sight').adsSpeed||100)/100);assert.equal(base.rv,by('ak47').rv);
for(const a of stocks){const m=k=>a[k]??1,gain=[m('spdMul')>1,m('adsMul')>1,m('recMul')<1,m('swayMul')<1].filter(Boolean).length,cost=[m('spdMul')<1,m('adsMul')<1,m('recMul')>1,m('swayMul')>1,m('spMul')>1].filter(Boolean).length;
 assert(gain&&cost,a.id+' is a trade');for(const k in a)if(k.endsWith('Mul'))assert(a[k]>=.8&&a[k]<=1.2,a.id+' '+k);
 const s=L.derive(c,by('ak47'),{stock:a.id});assert(Math.abs(s.spd-by('ak47').spd*a.spdMul)<1e-9&&Math.abs(s.rv-by('ak47').rv*a.recMul)<1e-9&&Math.abs(s.adsSpeed-base.adsSpeed*a.adsMul)<1e-9&&s.kickMul===a.kickMul);
 assert(fs.existsSync(path.join(R,'assets/ui/attachments/'+a.id+'.webp')));if(a.id!=='no_stock')assert(read('src/offline.json').includes('v413/att_'+a.id+'.glb?v=230'));}
// the cut itself: a box from z -1 to 1, cut at 0, and the same with a grip that stays below y -.5
const P=[],I=[];for(const z of [-1,1])for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])P.push(x,y,z);for(const q of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])I.push(q[0],q[1],q[2],q[0],q[2],q[3]);
const pts=(P,r)=>r.indices.map(i=>{if(i<P.length/3)return P.slice(3*i,3*i+3);const [a,b,d,x,y,z]=r.mix[i-P.length/3];return [0,1,2].map(k=>P[3*a+k]*x+P[3*b+k]*y+P[3*d+k]*z);});
let r=cutStock(P,I,{z:0});assert(pts(P,r).every(p=>p[2]<=1e-9));const cap=capLines(r.lines);assert(cap.positions.every((v,i)=>i%3!==2||Math.abs(v)<1e-9));
let area=0;for(let i=0;i<cap.positions.length;i+=9){const q=cap.positions.slice(i,i+9);area+=Math.abs((q[3]-q[0])*(q[7]-q[1])-(q[6]-q[0])*(q[4]-q[1]))/2;}assert(Math.abs(area-4)<1e-6,'the cap covers the opening');
r=cutStock(P,I,{z:0,grip:[-.5,.6]});assert(pts(P,r).every(p=>p[2]<=1e-9||p[1]<=-.5+1e-9&&p[2]<=.6+1e-9)&&pts(P,r).some(p=>p[2]>.5));assert.equal(cutStock(P,I,{z:2}),null);
// every model: only what is behind the cut goes, and it is a real part of the gun
const mul=(a,b)=>{const o=Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o;};
const trs=n=>{if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],s=n.scale||[1,1,1],t=n.translation||[0,0,0];return [(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,...t,1];};
let checked=0;
for(const w of c.WEAPONS.filter(w=>w.stock&&!w.stock.bare&&!w.stock.hide)){const g=read('assets/models/weapons/'+w.file),jl=g.readUInt32LE(12),J=JSON.parse(g.subarray(20,20+jl)),bin=20+jl+8,F=c.WEAPON_GLB_FIT[w.id]||{pos:[0,0,0],scale:1};
 const acc=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3}[a.type],[sz,rd,max]={5121:[1,'readUInt8',255],5122:[2,'readInt16LE',32767],5123:[2,'readUInt16LE',65535],5125:[4,'readUInt32LE',1],5126:[4,'readFloatLE',1]}[a.componentType],o=[];for(let k=0;k<a.count;k++)for(let m=0;m<n;m++)o.push(g[rd](bin+(v.byteOffset||0)+(a.byteOffset||0)+k*(v.byteStride||n*sz)+m*sz)/(a.normalized?max:1));return o;};
 let all=0,kept=0;const ry=F.rotY||0,fit=[Math.cos(ry)*F.scale,0,-Math.sin(ry)*F.scale,0,0,F.scale,0,0,Math.sin(ry)*F.scale,0,Math.cos(ry)*F.scale,0,...F.pos,1];
 const walk=(i,M)=>{const n=J.nodes[i];M=mul(M,trs(n));if(n.mesh!==undefined&&!/magazine|default_mag|bolt|_irons/i.test(n.name+J.meshes[n.mesh].name))for(const p of J.meshes[n.mesh].primitives){const V=acc(p.attributes.POSITION),Q=[];for(let k=0;k<V.length;k+=3)for(let m=0;m<3;m++)Q.push(M[m]*V[k]+M[4+m]*V[k+1]+M[8+m]*V[k+2]+M[12+m]);
   const T=acc(p.indices),r=cutStock(Q,T,w.stock),[gy,gz]=w.stock.grip||[-1e9,-1e9];all+=T.length/3;kept+=(r?r.indices.length:T.length)/3;if(r){const ok=q=>q[2]<=w.stock.z+1e-6||q[1]<=gy+1e-6&&q[2]<=gz+1e-6;assert(pts(Q,r).every(ok),w.id+' keeps nothing behind the cut');
    const front=T.filter((_,k)=>k%3===0).length&&[...Array(T.length/3)].filter((_,k)=>[0,1,2].every(m=>Q[3*T[3*k+m]+2]<=w.stock.z)).length,back=r.indices.length&&[...Array(r.indices.length/3)].filter((_,k)=>[0,1,2].every(m=>r.indices[3*k+m]<Q.length/3&&Q[3*r.indices[3*k+m]+2]<=w.stock.z)).length;assert(back>=front,w.id+' keeps everything in front');}}
  for(const k of n.children||[])walk(k,M);};
 for(const i of J.scenes[J.scene||0].nodes)walk(i,fit);
 assert(kept<all&&kept>all*.5,w.id+' loses only its stock: '+kept+' of '+all);checked++;}
// 4.12: the parts keep real sizes: joint at the origin, butt behind it, 80% to 100% on each gun
for(const a of stocks.filter(a=>a.id!=='no_stock')){const g=read('assets/models/attachments/v413/att_'+a.id+'.glb'),J=JSON.parse(g.subarray(20,20+g.readUInt32LE(12))),b=J.accessors[J.meshes[0].primitives[0].attributes.POSITION];
 assert(Math.abs(b.min[2])<.01&&b.max[2]>.2&&b.max[2]<.26,a.id+' length');assert(b.max[1]-b.min[1]>.1&&b.max[1]-b.min[1]<.16,a.id+' height');assert(J.accessors[J.meshes[0].primitives[0].indices].count/3<5200&&g.length<3e5,a.id+' weight');}
for(const w of c.WEAPONS.filter(w=>w.stock))assert(w.stock.s>=.8&&w.stock.s<=1,w.id+' stock size');
console.log('PASS stocks: '+stocks.length+' choices on '+(c.WEAPONS.length-without.length)+' weapons, '+checked+' models cut');
