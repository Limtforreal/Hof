// v411: the gunsmith's weapon can be turned, tilted, zoomed and moved, and never swallows the eye.
const assert=require('assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8'),cut=(a)=>{const i=src.indexOf(`modules['${a}']=(`);return src.slice(i,src.indexOf('\n})();',i)+6);};
const modules={};vm.runInNewContext(cut('presentation.js')+cut('gunview411.js'),{modules,Math,Number,Float32Array});
const G=modules['gunview411.js'],P=modules['presentation.js'],near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);
const box=[[-.016,-.19,-.656],[.033,.058,.22]],fov=.9,rect={x:.5,y:.5,w:.6,h:.45},aspect=2.16,H=390;
const put=v=>G.place(v,P.previewFrame(box,aspect,fov,rect,p=>G.toScreen({yaw:G.YAW,pitch:.025},p)),box,aspect,fov,rect,H);
const settle=(v,n=90,still)=>{for(let i=0;i<n;i++){G.step(v,1/60,still);put(v);}return put(v);};
// Untouched it stands exactly where it always did.
{const v=G.create(),fit=P.previewFrame(box,aspect,fov,rect,p=>G.toScreen({yaw:G.YAW,pitch:.025},p)),l=settle(v);near(l.distance,fit.distance);near(l.x,fit.x);near(l.y,fit.y);assert(!G.changed(v));}
// Screen and gun axes are each other's inverse.
{const v={yaw:.7,pitch:-.4},p=G.toGun(v,G.toScreen(v,[.1,.2,.3]));[.1,.2,.3].forEach((x,i)=>near(p[i],x));}
// All the way round, tilt limited, follows the finger at once and glides to a stop; not with reduced motion.
{const v=G.create();v.held=true;for(let i=0;i<200;i++)G.turn(v,.1,.1,1/60);near(v.yaw,G.YAW+20);near(v.pitch,G.PITCH);G.release(v,false);const y=v.yaw;settle(v);assert(v.yaw>y+.3&&v.yaw<y+3);assert.equal(v.vy,0);
 v.held=true;G.turn(v,.1,0,1/60);G.release(v,true);const z=v.yaw;settle(v,5,true);near(v.yaw,z);
 // Back to rest by the short way, never unwinding every turn.
 G.reset(v);assert(Math.abs(v.t.yaw-v.yaw)<=Math.PI+1e-6);settle(v,200);assert(!G.turned(v));}
// Whatever the turn, tilt and zoom, the eye stays outside the box.
for(let i=0;i<400;i++){const v=G.create();v.held=true;v.t.yaw=v.yaw=i*.37;v.t.pitch=v.pitch=Math.sin(i)*G.PITCH;put(v);for(let k=0;k<8;k++){G.zoom(v,1.6,(i%7-3)*40,(i%5-2)*30);put(v);}G.step(v,1/60);const l=put(v);
 for(const x of [0,1])for(const y of [0,1])for(const z of [0,1]){const p=G.toScreen(v,[box[x][0]-l.at[0],box[y][1]-l.at[1],box[z][2]-l.at[2]]);assert(p[2]<=l.distance-.09,'the eye is in the gun');}}
// Zoom has both ends, and the point under the pinch stays under it.
{const v=G.create();settle(v);for(let i=0;i<30;i++){G.zoom(v,1.4);put(v);}assert(v.t.zoom>3&&v.t.zoom<=G.MAX);assert(G.close(v));for(let i=0;i<60;i++)G.zoom(v,.7);near(v.t.zoom,G.MIN);
 const w=G.create();w.held=true;G.zoom(w,2);let l=put(w);const px=90,at=G.toGun(w,[px*w.unit,0,0]).map((x,i)=>x+l.at[i]);G.zoom(w,1.5,px,0);l=put(w);near(G.toScreen(w,at.map((x,i)=>x-l.at[i]))[0]/w.unit,px,1.5);}
// Moving it cannot lose it.
{const v=G.create();v.held=true;G.zoom(v,3);put(v);for(let i=0;i<50;i++){G.pan(v,300,200);put(v);}const l=put(v);for(let i=0;i<3;i++)assert(l.at[i]>=box[0][i]-1e-6&&l.at[i]<=box[1][i]+1e-6);}
// v414: the point a line is drawn to is the point on the screen: the middle of the view is the middle of the page, and the muzzle is to the right of the stock.
{const v=G.create(),l=settle(v),W=H*aspect,mid=G.toGun({yaw:v.yaw,pitch:v.pitch+.025},[-l.x,-l.y,0]).map((x,i)=>x+l.at[i]),p=G.project(v,mid,l,fov,W,H);near(p[0],W/2);near(p[1],H/2);
 const a=G.project(v,[0,0,box[0][2]],l,fov,W,H),b=G.project(v,[0,0,box[1][2]],l,fov,W,H);assert(a[0]-b[0]>W*.2&&a.concat(b).every(Number.isFinite));}
// The names round the weapon: never on each other, never off the page; what a part changes is said the right way round; strings are in Arabic.
const noir=fs.readFileSync(path.join(__dirname,'../src/hof-noir-5.0.js'),'utf8'),ar=fs.readFileSync(path.join(__dirname,'../src/hof-i18n-1.0.js'),'utf8');
for(const m of noir.matchAll(/data-view="\w+" aria-label="([^"]+)"/g))assert(ar.includes(`'${m[1].toUpperCase()}':`),m[1]);
const page=vm.runInNewContext('('+noir.match(/const EFFECTS = [\s\S]*?\n(?=\n  const gs = )/)[0].replace(/^/,'()=>{')+'return {effects,spread}})()',{Math});
for(const row of ['top','bottom'])for(let i=0;i<200;i++){const W=568+i*3,rows=[0,1,2,3].slice(0,1+i%4).map(k=>({w:60+(i*7+k*31)%70,x:W/2+Math.sin(i+k)*W/2.2})).sort((a,b)=>a.x-b.x),at=page.spread(rows,row,W,16);
 at.forEach((x,k)=>assert(x>=16-1e-9&&x+rows[k].w<=W-16+1e-9&&(!k||x>=at[k-1]+rows[k-1].w+18-1e-9),`${row} ${i} ${at}`));}
{const fx=page.effects({silenced:true,rngMul:1.08,recMul:.94});assert.equal(JSON.stringify(fx.map(f=>[f.name,f.value,f.good])),JSON.stringify([['Quiet shots','',true],['Range','+8%',true],['Recoil','\u22126%',true]]));
 assert.equal(page.effects({spdMul:.95})[0].good,false);assert.equal(page.effects({}).length,0);
 for(const [,name] of noir.match(/const EFFECTS = (.*)/)[1].matchAll(/'\w+', '([^']+)'/g))assert(ar.includes(`'${name.toUpperCase()}':`),name);}
console.log('PASS gunsmith view 411');
