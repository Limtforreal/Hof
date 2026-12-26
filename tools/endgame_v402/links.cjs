// node links.cjs <aegis.js> : spots the bots need between the pieces of the walking grid (narrow gaps the 2 m grid steps over). Prints them as JSON.
const src=require('fs').readFileSync(process.argv[2],'utf8'),a=src.indexOf("modules['world.js']="),z=src.indexOf('\n})();',a)+6,R=.48,S=.125,m={'graphics.js':{MAP300:'endgame'},'gi326.js':{SHARED:new Set(),fixtures:()=>[]}};
require('vm').runInNewContext(src.slice(a,z).replace(/"spots":\[\[.*?\]\]/,'"spots":[]'),{modules:m,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});const w=m['world.js'],nodes=w.nodes.map(n=>[...n]),out=[];
const free=(x,y)=>!w.blocked(x,y,0,R),line=(p,q)=>w.clearLine(...p,...q,R);
const groups=()=>{const id=nodes.map(()=>-1);let g=0;nodes.forEach((_,i)=>{if(id[i]>=0)return;const q=[i];id[i]=g;for(const u of q)nodes.forEach((n,v)=>{if(id[v]<0&&Math.hypot(n[0]-nodes[u][0],n[1]-nodes[u][1])<3.1&&line(nodes[u],n)){id[v]=g;q.push(v);}});g++;});return id;};
for(let t=0;t<60;t++){const id=groups(),size={};id.forEach(g=>size[g]=(size[g]||0)+1);const main=+Object.keys(size).sort((p,q)=>size[q]-size[p])[0];
 // spread from the main group over a fine grid until another group is met, then keep only the corners of the way
 const key=(i,j)=>i*4096+j,prev=new Map(),q=[],snap=n=>{for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){const c=[Math.round(n[0]/S)+i,Math.round(n[1]/S)+j],p=[c[0]*S,c[1]*S];if(free(...p)&&line(p,n))return c;}return null;},goal=new Map();
 nodes.forEach((n,i)=>{const c=snap(n);if(!c)return;if(id[i]===main){if(!prev.has(key(...c))){prev.set(key(...c),null);q.push(c);}}else goal.set(key(...c),i);});
 let hit=null;for(const c of q){if(goal.has(key(...c))){hit=c;break;}for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const d=[c[0]+i,c[1]+j];if(prev.has(key(...d))||!free(d[0]*S,d[1]*S)||!line([c[0]*S,c[1]*S],[d[0]*S,d[1]*S]))continue;prev.set(key(...d),c);q.push(d);}}
 if(!hit)break;const way=[];for(let c=hit;c;c=prev.get(key(...c)))way.push([c[0]*S,c[1]*S]);let at=0;const add=[way[0]];while(at<way.length-1){let k=way.length-1;while(k>at+1&&!(Math.hypot(way[k][0]-way[at][0],way[k][1]-way[at][1])<3&&line(way[at],way[k])))k--;add.push(way[at=k]);}
 nodes.push(...add);out.push(...add);}
const id=groups(),n={};id.forEach(g=>n[g]=(n[g]||0)+1);console.error('groups',Object.values(n).sort((a,b)=>b-a).join(' '),'added',out.length);console.log(JSON.stringify(out));
