// v341 picture: baked sun and lamps for the light in the air, the weapon's key light, the colour cube, calmer paint, texture
// filtering and shadow reads on phones, and the smoke columns on the horizon.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/'+__CUR.runtimeFile),'utf8');
const ctx={modules:{'graphics.js':{MAP300:'bday'}},Math,Number,Uint8Array,Float32Array,Object,console};vm.createContext(ctx);
for(const k of ['gi326.js','world.js','warsmoke341.js','cinema430.js']){const a=src.indexOf(`modules['${k}']=`);assert(a>0,k);vm.runInContext(src.slice(a,src.indexOf('\n})();',a)+6),ctx);}
const gi=ctx.modules['gi326.js'],smoke=ctx.modules['warsmoke341.js'],cine=ctx.modules['cinema430.js'];
const fn=(name,sandbox)=>{const a=src.indexOf('function '+name+'(');assert(a>0,name);vm.createContext(sandbox);vm.runInContext(src.slice(a,src.indexOf('\nfunction ',a+10)),sandbox);return sandbox[name];};

// The chain runs on desktop High and up and on phone EPIC only, and phones get the small version of every pass.
for(const [q,mobile,on] of [['low',false,0],['medium',false,0],['high',false,1],['ultra',false,1],['epic',false,1],['low',true,0],['medium',true,0],['high',true,0],['ultra',true,0],['epic',true,1]])assert.equal(cine.plan(q,{mobile}).lens,!!on,q+' mobile='+mobile);
{const phone=cine.plan('epic',{mobile:true}),desk=cine.plan('epic');for(const k of ['air','steps','taps','march'])assert(phone[k]<desk[k],k);assert(!cine.plan('epic',{safe:true}).lens&&!cine.plan('epic',{webgl2:false}).lens);}

// Sun visibility for the air is one channel of the baked volume; lamps stay under what the shader holds.
{const n=gi.NX*gi.NY*gi.NZ,px=new Uint8Array(n*4).map((_,i)=>i%4===3?i%251:9),g=gi.airGrid(px);assert.equal(g.length,n);assert.equal(g[5],23);}
for(const map of ['harbor','bday']){const l=gi.airLamps(map,cine.LAMP_MAX);assert(gi.LAMPS[map].length<=cine.LAMP_MAX,map+' lamps fit');assert.equal(l.p.length,cine.LAMP_MAX*4);assert.equal(l.f.length,cine.LAMP_MAX*3);assert([...l.p,...l.c,...l.f].every(Number.isFinite));
 gi.LAMPS[map].forEach(([,x,,z],i)=>assert(Math.hypot(l.p[i*4]-x,l.p[i*4+2]-z)<.6,map+' lamp '+i+' in place'));}
assert.equal(gi.lean(0,1,0),null,'no baked light, no guess');

// Colour cube: greys keep their order and stay near grey, black stays black, white stays white, loud paint comes down.
for(const [env,map] of [['day','bday'],['day','harbor'],['night','harbor'],['menu','harbor']]){const c=cine.lut(env,map),N=Math.round(Math.cbrt(c.length/4)),at=(r,g,b)=>[...c.slice(((b*N+g)*N+r)*4,((b*N+g)*N+r)*4+3)];assert.equal(N**3*4,c.length);
 let last=-1;for(let i=0;i<N;i++){const [r,g,b]=at(i,i,i),y=.2126*r+.7152*g+.0722*b;assert(y>=last&&(y>last||y>250),`${env} ${map} grey ${i}`);last=y;assert(Math.max(r,g,b)-Math.min(r,g,b)<26,'greys stay near grey');}
 assert(Math.max(...at(0,0,0))<10&&Math.min(...at(N-1,N-1,N-1))>238,`${env} ${map} ends`);
 if(env!=='menu'){const sat=c=>1-Math.min(...c)/Math.max(...c),k=Math.round((N-1)*.75);assert(sat(at(0,0,k))<.9,'a loud blue is calmed');}}

// Phones without the chain get calmer paint in the material itself, and get their own colour back when the chain is on.
{class Color3{constructor(r,g,b){Object.assign(this,{r,g,b});}clone(){return new Color3(this.r,this.g,this.b);}}const rgb=m=>[m.albedoColor.r,m.albedoColor.g,m.albedoColor.b];
 const a=src.indexOf('const PAINT341='),b=src.indexOf('\nfunction ',src.indexOf('function calmPaint341(',a)+10),red={name:'red',albedoColor:new Color3(1,1,1)},other={name:'crate',albedoColor:new Color3(1,1,1)};
 const box={cinema430:null,scene:{materials:[red,other]},engine:{},touchMode:true,B:{Color3}};vm.createContext(box);vm.runInContext(src.slice(a,b),box);box.calmPaint341();
 const tint=rgb(red);assert(tint[0]<tint[2],'red paint is pulled towards grey');assert.deepEqual(rgb(other),[1,1,1],'nothing else changes');
 box.calmPaint341();assert.deepEqual(rgb(red),tint,'not twice');box.cinema430={attached:true};box.calmPaint341();assert.deepEqual(rgb(red),[1,1,1],'the colour cube does it instead');}

// Texture filtering on phones: 4 reads at most for colour, 1 for relief and gloss; desktop untouched.
{const t=()=>({anisotropicFilteringLevel:16}),m={bumpTexture:t(),metallicTexture:t(),albedoTexture:t()},caps={maxAnisotropy:16},run=touchMode=>{fn('phoneFilter341',{touchMode,engine:{getCaps:()=>caps},scene:{materials:[m]}})();};
 run(false);assert.equal(caps.maxAnisotropy,16);run(true);assert.deepEqual([caps.maxAnisotropy,m.bumpTexture.anisotropicFilteringLevel,m.metallicTexture.anisotropicFilteringLevel],[4,1,1]);}

// Smoke: one mesh far away in the direction asked for, never on the low tier, and hidden behind the gunsmith.
for(const map of ['harbor','bday']){const look=smoke.LOOK[map];
 look.cards.forEach((card,i)=>{const d=smoke.cards([card]),P=[];for(let k=0;k<d.positions.length;k+=3)P.push(d.positions.slice(k,k+3));const quad=P.slice(-4),cx=quad.reduce((s,p)=>s+p[0],0)/4,cz=quad.reduce((s,p)=>s+p[2],0)/4,fwd=[-Math.sin(card[0]),-Math.cos(card[0])];
  assert((cx*fwd[0]+cz*fwd[1])/Math.hypot(cx,cz)>.97,`${map} column ${i} stands at its yaw`);assert(quad[2][1]>quad[0][1]&&quad[0][1]<0,'foot below the horizon');assert.equal(d.indices.length,(card[4]?2:1)*6);assert.equal(d.uvs2.length/2,P.length);});}
{let built=0;const B={Mesh:class{constructor(){built++;throw Error('built');}}};const s=smoke.start(B,{},'harbor');s.set(false);assert.equal(built,0,'nothing is made or downloaded until a tier wants it');assert.throws(()=>s.set(true),/built/);}
assert(src.includes("warSmoke341?.set(p.q!=='low'&&!safe)")&&src.includes('/^(war |harbor skybox$)/.test(m.name)'));
{const file=src.match(/assets\/textures\/war_smoke_v341\.webp/)[0],size=fs.statSync(path.join(root,file)).size;assert(size<80000,'smoke picture '+size);}
assert(fs.statSync(path.join(root,'assets/models/hands/sleeve_folds_v341.webp')).size<150000);
console.log('PASS v341 picture: chain per tier, air volume and lamps, colour cube, calmer paint, phone filtering, horizon smoke');
