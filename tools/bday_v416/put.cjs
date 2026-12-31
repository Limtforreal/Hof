// node put.cjs <map.json> <aegis.js> : writes the map's numbers between the bday416 marks of the runtime, with the spots the bots need where a
// narrow gap falls between the points of the walking grid. Says how much of the floor the two teams can reach.
const fs=require('fs'),file=process.argv[3],R=.48,S=.125;let src=fs.readFileSync(file,'utf8');const M=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const round=v=>typeof v==='number'?+v.toFixed(3):Array.isArray(v)?v.map(round):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,round(x)])):v;
const put=(spots,text=src)=>{const a=text.indexOf('// bday416:begin\n')+17,b=text.indexOf('// bday416:end');if(a<17||b<a)throw Error('no marks');return text.slice(0,a)+'const MAP416='+JSON.stringify({spots,...round(M)})+';\n'+text.slice(b);};
src=put([]);const a=src.indexOf("modules['world.js']="),z=src.indexOf('\n})();',a)+6,m={'graphics.js':{MAP300:'bday'},'gi326.js':{SHARED:new Set(),fixtures:()=>[]}};
require('vm').runInNewContext(src.slice(a,z),{modules:m,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});const w=m['world.js'],nodes=w.nodes.map(n=>[...n]),out=[];
const free=(x,y)=>!w.blocked(x,y,0,R),line=(p,q)=>w.clearLine(...p,...q,R);
const groups=()=>{const id=nodes.map(()=>-1);let g=0;nodes.forEach((_,i)=>{if(id[i]>=0)return;const q=[i];id[i]=g;for(const u of q)nodes.forEach((n,v)=>{if(id[v]<0&&Math.hypot(n[0]-nodes[u][0],n[1]-nodes[u][1])<3.1&&line(nodes[u],n)){id[v]=g;q.push(v);}});g++;});return id;};
for(let t=0;t<60;t++){const id=groups(),size={};id.forEach(g=>size[g]=(size[g]||0)+1);const main=+Object.keys(size).sort((p,q)=>size[q]-size[p])[0];
 // spread from the main group over a fine grid until another group is met, then keep only the corners of the way
 const key=(i,j)=>i*4096+j,prev=new Map(),q=[],snap=n=>{for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){const c=[Math.round(n[0]/S)+i,Math.round(n[1]/S)+j],p=[c[0]*S,c[1]*S];if(free(...p)&&line(p,n))return c;}return null;},goal=new Map();
 nodes.forEach((n,i)=>{const c=snap(n);if(!c)return;if(id[i]===main){if(!prev.has(key(...c))){prev.set(key(...c),null);q.push(c);}}else goal.set(key(...c),i);});
 let hit=null;for(const c of q){if(goal.has(key(...c))){hit=c;break;}for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const d=[c[0]+i,c[1]+j];if(prev.has(key(...d))||!free(d[0]*S,d[1]*S)||!line([c[0]*S,c[1]*S],[d[0]*S,d[1]*S]))continue;prev.set(key(...d),c);q.push(d);}}
 if(!hit)break;const way=[];for(let c=hit;c;c=prev.get(key(...c)))way.push([c[0]*S,c[1]*S]);let at=0;const add=[way[0]];while(at<way.length-1){let k=way.length-1;while(k>at+1&&!(Math.hypot(way[k][0]-way[at][0],way[k][1]-way[at][1])<3&&line(way[at],way[k])))k--;add.push(way[at=k]);}
 nodes.push(...add);out.push(...add);}
// Then the short cuts: where the graph's way is much longer than the real one (a bridge the grid cannot step onto), the corners of the real way join it.
const F=.25,W=300,cell=(x,z)=>(Math.round(z/F)+120)*W+Math.round(x/F)+150,at=c=>[(c%W-150)*F,(Math.floor(c/W)-120)*F],open=new Uint8Array(W*240);for(let c=0;c<open.length;c++)open[c]=free(...at(c))?1:0;
function flood(from){const D=new Float32Array(open.length).fill(Infinity),P=new Int32Array(open.length).fill(-1),B=[[]],s=cell(...from);if(!open[s])return null;D[s]=0;B[0].push(s);
 for(let b=0;b<B.length;b++)for(const c of B[b]||[]){if(Math.round(D[c]*8)!==b)continue;for(const [d,l] of [[1,F],[-1,F],[W,F],[-W,F],[W+1,F*1.4142],[W-1,F*1.4142],[-W+1,F*1.4142],[-W-1,F*1.4142]]){const e=c+d,v=D[c]+l;if(!open[e]||v>=D[e]-1e-6||l>F&&(!open[c+(d>0?W:-W)]||!open[c+d-(d>0?W:-W)]))continue;D[e]=v;P[e]=c;(B[Math.round(v*8)]??=[]).push(e);}}return {D,P};}
function graph(){const L=nodes.map(()=>[]);nodes.forEach((p,i)=>{for(let j=i+1;j<nodes.length;j++){const l=Math.hypot(p[0]-nodes[j][0],p[1]-nodes[j][1]);if(l<3.1&&line(p,nodes[j])){L[i].push([j,l]);L[j].push([i,l]);}}});return i=>{const D=nodes.map(()=>Infinity),q=new Set([i]);D[i]=0;while(q.size){let u=-1;for(const v of q)if(u<0||D[v]<D[u])u=v;q.delete(u);for(const [v,l] of L[u])if(D[u]+l<D[v]){D[v]=D[u]+l;q.add(v);}}return D;};}
const seeds=nodes.map((_,i)=>i).filter(i=>i%9===0&&open[cell(...nodes[i])]),fine=new Map(seeds.map(i=>[i,flood(nodes[i])]));let worst;const skip=new Set();
for(let t=0;t<120;t++){const way=graph();worst=null;for(const i of seeds){const D=way(i),f=fine.get(i);nodes.forEach((n,j)=>{const d=f.D[cell(...n)];if(d<Infinity&&!skip.has(i+'|'+j)&&D[j]-d*1.12>4&&(!worst||D[j]-d*1.12>worst.gap))worst={i,j,d,g:D[j],gap:D[j]-d*1.12};});}
 if(!worst)break;const f=fine.get(worst.i),p=[];for(let c=cell(...nodes[worst.j]);c>=0;c=f.P[c])p.push(at(c));const add=[];let k=0;while(k<p.length-1){let e=p.length-1;while(e>k+1&&!(Math.hypot(p[e][0]-p[k][0],p[e][1]-p[k][1])<3&&line(p[k],p[e])))e--;add.push(p[k=e]);}
 const fresh=add.filter(q=>!nodes.some(n=>Math.hypot(n[0]-q[0],n[1]-q[1])<.1));if(!fresh.length){skip.add(worst.i+'|'+worst.j);continue;}nodes.push(...fresh);out.push(...fresh);}
console.log('short cuts: worst left',worst||'none','skipped',skip.size);
fs.writeFileSync(file,put(out));
const id=groups(),n={};id.forEach(g=>n[g]=(n[g]||0)+1);const by=Object.entries(n).sort((p,q)=>q[1]-p[1]);console.log('groups',by.map(e=>e[1]).join(' '),'added',out.length);for(const [g] of by.slice(1))console.log(' apart:',nodes.filter((_,i)=>id[i]===+g).slice(0,4).map(p=>p.map(v=>v.toFixed(1)).join()).join('  '));
