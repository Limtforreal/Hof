// Puts the showcase operator's hands on every weapon: node tools/grips_v376/solve.cjs [weapon ids] [--write]   (about 5 s a weapon)
// Runs the game's own lobby in a browser. The weapon's mesh becomes a cloud of points in the weapon's frame [forward, up, right side];
// the palm is pushed along its normal until it touches, then every finger joint turns until its bone touches. Several places
// (and, for the support hand, tilts) are tried and the one with the most contact wins. --write puts the table in src/aegis-2.4.6.js.
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path'), R = path.join(__dirname, '../..'), FILE = R + '/src/aegis-2.4.6.js';
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), type = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', glb: 'model/gltf-binary' };
const swap = (s, a, b) => { if (!s.includes(a)) throw Error('changed in the game: ' + a); return s.replace(a, b); };
const src = fs.readFileSync(FILE, 'utf8'), body = swap(swap(src, 'function tick(dt){', 'window.__e=c=>eval(c);function tick(dt){'), 'const R=opt.right||H.R;', 'if(opt.left!==PISTOL_HAND347)window.__f376={g,s,fw,uw,rw};const R=opt.right||H.R;');

function solve() { // in the page
  return `(()=>{
  const actor=lobbyStageActors[0],model=actor.model,e=actor.weapon,F=window.__f376,axes=[F.fw,F.uw,F.rw],D=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],nrm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);},X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const gun=v=>{const d=v.subtract(F.g);return axes.map(a=>B.Vector3.Dot(d,a));},sup=gun(F.s);
  // the weapon as a field of distances to its surface, 3 mm cells round both hands
  const C=.003,FAR=9,lo=[-.2,-.26,-.13],size=[Math.ceil((sup[0]+.2-lo[0])/C),Math.ceil(.42/C),Math.ceil(.26/C)],field=new Uint8Array(size[0]*size[1]*size[2]).fill(255),near=[],seen=new Set(),at3=(x,y,z)=>(x*size[1]+y)*size[2]+z;
  for(let x=-FAR;x<=FAR;x++)for(let y=-FAR;y<=FAR;y++)for(let z=-FAR;z<=FAR;z++){const d=Math.hypot(x,y,z);if(d<=FAR)near.push([x,y,z,Math.round(d*20)]);}
  const stamp=q=>{const c=q.map((v,i)=>Math.floor((v-lo[i])/C));if(c.some((v,i)=>v<0||v>=size[i]))return;const k=at3(...c);if(seen.has(k))return;seen.add(k);for(const [x,y,z,d] of near){const X=c[0]+x,Y=c[1]+y,Z=c[2]+z;if(X<0||Y<0||Z<0||X>=size[0]||Y>=size[1]||Z>=size[2])continue;const i=at3(X,Y,Z);if(d<field[i])field[i]=d;}};
  for(const m of e.holder.getChildMeshes(false)){if(!m.getTotalVertices()||/glow|flame|ember|smoke|ribbon|ring|star|snow|laser|beam|spark/i.test(m.name+' '+(m.material?.name||''))||m.material?.alpha<.5)continue;const p=m.getVerticesData('position'),ix=m.getIndices(),W=m.computeWorldMatrix(true),P=i=>gun(B.Vector3.TransformCoordinates(vec(p[i*3],p[i*3+1],p[i*3+2]),W));
   for(let t=0;t<ix.length;t+=3){const a=P(ix[t]),b=P(ix[t+1]),c=P(ix[t+2]);if(Math.min(a[0],b[0],c[0])>sup[0]+.2||Math.max(a[0],b[0],c[0])<-.2)continue;const u=add(b,a,-1),v=add(c,a,-1),n=Math.min(150,Math.ceil(Math.max(Math.hypot(...u),Math.hypot(...v),Math.hypot(...add(u,v,-1)))/C));for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)stamp(n?add(add(a,u,i/n),v,j/n):a);}}
  const dist=p=>{const x=Math.floor((p[0]-lo[0])/C),y=Math.floor((p[1]-lo[1])/C),z=Math.floor((p[2]-lo[2])/C);if(x<0||y<0||z<0||x>=size[0]||y>=size[1]||z>=size[2])return .03;const d=field[at3(x,y,z)];return d===255?.03:d*C/20;};
  const seg=(a,b,r=0)=>{let m=9;for(let i=1;i<=4;i++)m=Math.min(m,dist(add(a,add(b,a,-1),i/4)));return m-r;};
  // the hand as it is, straight fingers, in its own frame [along, out of the palm, across]
  let HR,HL;const hand=S=>{const rig=handRig324(model,S);lobbyWorld340(rig.wr);const h=lobbyHandFrame340(rig),x=B.Vector3.Cross(h.f,h.n),loc=v=>{const d=v.subtract(h.m);return [B.Vector3.Dot(d,h.f),B.Vector3.Dot(d,h.n),B.Vector3.Dot(d,x)];},out={};
   for(const name of ['Index','Middle','Ring','Pinky','Thumb']){const b=rig.finger(name).filter(Boolean);for(const n of b){const q=model.rest.get(n.name.replace(/^aegis-squad-\\d+-/,''))?.q;if(q)n.rotationQuaternion=q.clone();}const p=b.map(n=>loc(lobbyWorld340(n)));while(p.length>1&&Math.hypot(...add(p[p.length-1],p[p.length-2],-1))>.12){p.pop();b.pop();}const a=p[p.length-2],z=p[p.length-1];p.push(add(z,nrm(add(z,a,-1)),name==='Thumb'?.034:.028));out[name]=p;}
   out.wrist=loc(rig.wr.getAbsolutePosition());return out;};
  const rot=(p,o,ax,t)=>{const v=add(p,o,-1),c=Math.cos(t),s=Math.sin(t),x=X(ax,v),d=D(ax,v)*(1-c);return [0,1,2].map(i=>o[i]+v[i]*c+x[i]*s+ax[i]*d);};
  const R=.0095,PALM=.013,LIM={Index:[1.5,1.7,1.1],Middle:[1.6,1.7,1.1],Ring:[1.6,1.7,1.1],Pinky:[1.6,1.7,1.1],Thumb:[.55,.45,.35]};
  const place=(H,f,n,at)=>{const x=X(f,n);return p=>add(add(add(at,f,p[0]),n,p[1]),x,p[2]);};
  const close=(H,name,put,flat)=>{let P=H[name].map(put);const N=flat,ax=nrm(X(add(P[1],P[0],-1),N)),angles=[];let touch=0;for(let j=0;j<P.length-1;j++){let t=0,hit=false;const free=()=>{let m=9;for(let i=j;i<P.length-1;i++)m=Math.min(m,seg(P[i],P[i+1],R));return m;};
     const lim=LIM[name][j]??1.2,step=.05;if(free()<0){while(t>-.5&&free()<0){for(let i=j+1;i<P.length;i++)P[i]=rot(P[i],P[j],ax,-step);t-=step;}hit=true;}else while(t<lim){const Q=P.slice();for(let i=j+1;i<P.length;i++)P[i]=rot(P[i],P[j],ax,step);if(free()<0){P=Q;hit=true;break;}t+=step;}
     angles.push(+t.toFixed(2));if(hit)touch+=1;}
   const tip=seg(P[P.length-2],P[P.length-1],R);return {angles,touch,tip,bad:free0(P)};};
  const free0=P=>{let m=0;for(let i=0;i<P.length-1;i++)m+=Math.max(0,-seg(P[i],P[i+1],R)-.002);return m;};
  // A finger cannot reach round a grip in one sweep (the magazine is in the way), so every bend of it is looked at instead: none may sink
  // into the weapon; the best touches with most bones and is closed the furthest, with the last joint following the middle one.
  const bends=(H,name)=>name==='Thumb'?[-1.2,-.8,-.4,0,.3,.6].flatMap(side=>bend(H[name].map((p,i,l)=>i?rot(p,l[0],[0,1,0],side):p),name).map(q=>(q.side=side,q))):bend(H[name],name);
  const bend=(L,name)=>{const N=[0,1,0],ax=nrm(X(add(L[1],L[0],-1),N)),out=[],three=L.length>3,thumb=name==='Thumb';for(let a=-.3;a<=(thumb?.6:1.35);a+=.1)for(let b=0;b<=(thumb?1:1.7);b+=.1)for(const c of three?[.35,.6,.85]:[0]){const P=L.map(p=>[...p]);[a,b,b*c].slice(0,three?3:2).forEach((t,j)=>{for(let i=j+1;i<P.length;i++)P[i]=rot(P[i],P[j],ax,t);});out.push({P,angles:(three?[a,b,b*c]:[a,b]).map(v=>+v.toFixed(2))});}return out;};
  // height of the part the hand holds above x (a scope over it does not count): a thumb that shows over it looks like a thumb held up
  const tops=new Map(),top=x=>{const c=Math.round((x-lo[0])/C);if(!tops.has(c)){let y=-1;for(let j=Math.max(0,Math.round((sup[1]-.03-lo[1])/C));j<size[1];j++){let on=false;for(let k=0;k<size[2]&&!on;k++)on=c>=0&&c<size[0]&&field[at3(c,j,k)]<20;if(on)y=j;else if(y>=0&&j-y>4)break;}tops.set(c,y<0?-.1:lo[1]+y*C);}return tops.get(c);};
  const wrap=(H,name,put,goal)=>{const far=H===HR?-1:1; // the side of the weapon a closed finger has to reach
   H.bends??={};let best=null;for(const q of H.bends[name]??=bends(H,name)){const P=q.P.map(put);let touch=0,bad=0;for(let i=0;i<P.length-1&&bad<.004;i++){const d=seg(P[i],P[i+1],R);bad+=Math.max(0,-d-.0015);if(d<.003)touch++;}if(bad>=.004)continue;const sum=q.angles.reduce((x,y)=>x+y,0),v=touch-bad*400+Math.min(1,sum/2.8)*(name==='Thumb'?.4:1.6)-(name==='Thumb'&&far<0?Math.max(0,P[P.length-1][1]-put(H.Index[0])[1]+.006)*80:0)-(goal?goal.reduce((x,g,i)=>x+Math.abs(g-q.angles[i]),0)*1.5:0)-(name==='Thumb'&&far>0?P.slice(-2).reduce((x,p)=>x+Math.max(0,p[1]-top(p[0])+.004),0)*200:0)-(name==='Thumb'?Math.max(0,dist(P[P.length-1])-R-.003)*150:0)+(name==='Thumb'?0:Math.max(-.02,Math.min(.012,P[P.length-1][2]*far))*120);if(!best||v>best.v)best={v,angles:q.angles,touch,side:q.side};}return best||{v:-4,angles:[.3,.3,.2],touch:0};};
  const palm=(H,put)=>{let m=9,c=0;for(const n of ['Index','Middle','Ring','Pinky'])for(const t of [0,.15,.3]){const d=dist(put(add(H[n][0],add(H.wrist,H[n][0],-1),t)))-PALM;m=Math.min(m,d);if(d<.006)c++;}return {m,c};};
  const seek=(H,f,n,fs,us,mid,prior,extra=0)=>{let best=null;for(const a of fs)for(const u of us){let at=[a,u,0],d=-.14,hit=false;const go=k=>add(at,n,k);for(;d<.06;d+=.003){if(palm(H,place(H,f,n,go(d))).m<0){d-=.003;hit=true;break;}}if(!hit)continue;const A=go(d),put=place(H,f,n,A),c=palm(H,put).c,res={};let score=c*.3+extra-Math.max(0,...['Middle','Ring','Pinky'].map(m=>dist(put(H[m][0]))-PALM-.004))*60;const T=res.Thumb=wrap(H,'Thumb',put);score+=T.v*.8;
     for(const name of ['Index','Middle','Ring','Pinky'])if(name==='Index'&&H===HR){const q=res[name]=close(H,name,put,n);score+=q.touch*.3-q.bad*200;}else{const q=res[name]=wrap(H,name,put);score+=q.v;}
     score-=Math.hypot(A[0]-prior[0],(A[1]-prior[1])*(H===HR?1.8:1))*(H===HR?55:22);if(!best||score>best.score)best={score,at:A,f,n,res,put};}
   // no finger stands out from its neighbours: each is closed again near the middle one of the row
   if(best){const row=['Index','Middle','Ring','Pinky'].slice(H===HR?1:0),mid=[0,1].map(i=>{const v=row.map(m=>best.res[m].angles[i]).sort((a,b)=>a-b);return (v[Math.floor((v.length-1)/2)]+v[Math.ceil((v.length-1)/2)])/2;});for(const m of row)best.res[m]=wrap(H,m,best.put,mid);}
   return best;};
  const range=(a,b,s)=>{const o=[];for(let v=a;v<=b+1e-9;v+=s)o.push(v);return o;},ortho=(f,n)=>{f=nrm(f);n=nrm(add(n,f,-D(n,f)));return [f,n];};
  const k=B.Vector3.TransformNormal(vec(1,0,0),e.holder.getWorldMatrix()).length(),pack=(H,b,n)=>{const r=v=>v.map(q=>+q.toFixed(3));return {at:b.at.map(v=>+(v/k).toFixed(4)),f:r(b.f),n:r(b.n),curl:Object.fromEntries(Object.entries(b.res).map(([m,q])=>[m,q.angles]).concat([['side',b.res.Thumb.side]]))};};
  HR=hand('R');HL=hand('L');let right=null,left=null;
  for(const y of [.1,.25,.42,.6]){const [f,n]=ortho([Math.sqrt(1-y*y)*.95,.26,y],[y,0,-Math.sqrt(1-y*y)]),b=seek(HR,f,n,range(-.024,.042,.006),range(-.05,.01,.006),0,[-.002,-.022],-Math.abs(y-.35)*2);if(b&&(!right||b.score>right.score))right=b;}
  for(const fx of [.2,.45,.65])for(const t of [.3,.55,.8,1.05]){const [f,n]=ortho([fx,-Math.cos(t),Math.sin(t)],[0,Math.sin(t),Math.cos(t)]),b=seek(HL,f,n,range(sup[0]-.10,sup[0]+.02,.015),range(sup[1]-.07,sup[1]+.04,.01),0,[sup[0]-.05,sup[1]-.02],-Math.abs(t-.55)*2-Math.abs(fx-.45)*3);if(b&&(!left||b.score>left.score))left=b;}
  const out={id:e.w.id,points:seen.size,scores:[right?.score,left?.score]};if(right)out.right=pack(HR,right);if(left){out.left=pack(HL,left);out.left.at=add(left.at,sup,-1).map(v=>+(v/k).toFixed(4));}
  for(const S of ['R','L'])handRig324(model,S).curls.clear();return out;})()`;
}

(async () => {
  const server = http.createServer((a, b) => { const f = path.normalize(path.join(R, decodeURIComponent(a.url.split('?')[0]))); if (!f.startsWith(R + '/')) return b.writeHead(403).end(); fs.readFile(f, (e, d) => e ? b.writeHead(404).end() : b.writeHead(200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' }).end(d)); });
  await new Promise((ok) => server.listen(0, ok));
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost' }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 480, height: 222 }, serviceWorkers: 'block' });
  await ctx.route(/aegis-2\.4\.6\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body }));
  await ctx.addInitScript(() => { const s = (k, v) => localStorage.setItem(k, v); s('hof.gate.v1', '{"mode":"guest","named":true,"at":1}'); s('hof.fov.v1', '1'); s('hof.tier.v1', '1'); s('hof.season', '1'); s('hof.play', 'bots'); s('aegis2.alpha.loadout', JSON.stringify({ weapon: 'ak47', quality: 'high' })); });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.error('ERR', e.message.slice(0, 300)));
  await page.goto(`http://localhost:${server.address().port}/index.html?debug=1`); await page.waitForFunction(() => window.hofGame?.ready && document.body.classList.contains('hof-live-operator'), null, { timeout: 90000 });
  const all = await page.evaluate(() => __e("catalog.WEAPONS.filter(w=>w.file&&w.cat!=='pistol').map(w=>w.id)")), table = {};
  for (const id of all.filter((i) => !only.length || only.includes(i))) {
    await page.evaluate((i) => __e(`weapon=catalog.WEAPONS.find(w=>w.id==='${i}');config=normalize(catalog,weapon,{});requestLobbyStageWeapons()`), id);
    await page.waitForFunction((i) => __e(`(()=>{const w=lobbyStageActors[0]?.weapon;return w?.w.id==='${i}'&&w.poseReady})()`), id, { timeout: 30000 }); await page.waitForTimeout(150);
    const t = Date.now(), q = await page.evaluate((s) => __e(s), solve()); table[id] = { right: q.right, left: q.left }; console.log(id, q.points, 'points', q.scores.map((v) => v?.toFixed(1)).join(' '), Date.now() - t, 'ms', JSON.stringify(table[id]));
  }
  await browser.close(); server.close();
  if (process.argv.includes('--write')) { const now = fs.readFileSync(FILE, 'utf8'), line = now.match(/^const GRIPS376=(.*);$/m), old = JSON.parse(line[1]); fs.writeFileSync(FILE, now.replace(line[0], () => 'const GRIPS376=' + JSON.stringify({ ...old, ...table }) + ';')); }
})().catch((e) => { console.error('FAIL', e.message.slice(0, 900)); process.exit(1); });
