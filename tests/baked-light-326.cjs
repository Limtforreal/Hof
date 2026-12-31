// 3.26 baked global illumination: the atlas decoder, the files of both maps, every lamp's fixture and the clear space round it.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8');
const slice=name=>{const a=src.indexOf(`modules['${name}']=`),z=src.indexOf('\n})();',a)+6;assert(a>=0&&z>a,name);return src.slice(a,z);};
const modules={};vm.runInNewContext(slice('gi326.js'),{modules,Math,Set,Uint8Array,Object,Array,console});const gi=modules['gi326.js'];

// Atlas: rows are +x -x +y -y +z -z then sun visibility, columns are height layers. One marked texel must land in its cell.
const {NX,NY,NZ}=gi,w=NX*NY,px=new Uint8Array(w*NZ*7*4),d=3,y=9,z=20,x=77;
px[((d*NZ+z)*w+y*NX+x)*4+1]=200;px[((6*NZ+z)*w+y*NX+x)*4]=90;
const vol=gi.decode(px,w),at=(((d*NY+y)*NZ+z)*NX+x)*4;
assert.equal(vol.length,NX*NY*NZ*6*4);assert.equal(vol[at+1],200);assert.equal(vol[at+3],90,'sun visibility rides in alpha');
assert.equal(vol.reduce((n,v)=>n+(v===200),0),1);assert.equal(vol.reduce((n,v)=>n+(v===90),0),6,'visibility repeats for the six directions');

const webp=f=>{const b=fs.readFileSync(f),i=b.indexOf('VP8 ')+14;return [b.readUInt16LE(i)&0x3fff,b.readUInt16LE(i+2)&0x3fff,b.length];};
for(const map of ['harbor','bday']){
 const [vw,vh,size]=webp(path.join(root,'assets/gi',map+'_vol.webp'));assert.equal(vw,w);assert.equal(vh,NZ*7);let total=size;
 for(const f of ['_ground','_groundlow'])total+=webp(path.join(root,'assets/gi',map+f+'.webp'))[2];
 assert(total<1.3e6,map+' baked light download '+total);
 const mods={'graphics.js':{MAP300:map},'gi326.js':gi};vm.runInNewContext(slice('world.js'),{modules:mods,Math,Number,Float64Array,Int32Array,Set,Map,Array,Object});
 for(const f of gi.fixtures(map))assert(gi.SHARED.has(f.m)&&fs.existsSync(path.join(root,'assets/models/lamps',f.m+'.glb')),f.m);
 // A lamp inside a collider would have been baked black.
 for(const l of gi.LAMPS[map])if(!['stand','fire'].includes(l[0])){const X=l[1]+l[4]*.25,Z=l[3]+(l[0]==='tube'?0:l[5]*.25);assert(!mods['world.js'].objects.some(o=>Math.abs(X-o.x)<o.w/2&&Math.abs(Z-o.z)<o.d/2&&l[2]>o.y&&l[2]<o.y+o.h),`${map} lamp ${l.slice(0,4)}`);}
}
assert.equal(gi.supported({MaterialPluginBase:1,RawTexture3D:1},{webGLVersion:1}),false,'WebGL1 keeps the real-time lights');
assert.equal(gi.supported({MaterialPluginBase:1,RawTexture3D:1},{webGLVersion:2},true),false,'so does safe mode');
// The halo round a lamp is built from numbers: some browsers noise every canvas. White, solid in the middle, nothing at the rim.
{let made=null,n=0;class T{constructor(px,w,h){made={px,w,h};}}Object.assign(T,{BILINEAR_SAMPLINGMODE:2});const B={RawTexture:T,Texture:T,Constants:{TEXTUREFORMAT_RGBA:5},Color3:class{},Color4:class{},Vector3:class{},SpriteManager:class{},Sprite:class{constructor(){n++;}}};
 try{gi.glow(B,{},'harbor');}catch(e){assert(made,e.message);}const at=(x,y)=>[...made.px.slice((y*made.w+x)*4,(y*made.w+x)*4+4)];assert.equal(made.px.length,made.w*made.h*4);assert(at(32,32)[3]>240);assert.equal(at(0,0)[3],0);let last=256;for(let x=32;x<64;x++){const p=at(x,32);assert(p[0]===255&&p[1]===255&&p[2]===255&&p[3]<=last);last=p[3];}}
console.log('PASS baked light: decoder, files, fixtures');
