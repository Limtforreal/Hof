// The rooms behind the windows of B-Day: every glass pane and every painted window of both map files is found, and nothing else is cut out.
const fs=require('fs'),path=require('path'),assert=require('assert'),R=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(R,'src/aegis-2.4.6.js'),'utf8'),a=src.indexOf('function panes436('),b=src.indexOf('function rooms436(');
assert(a>0&&b>a);const panes=new Function(src.slice(a,b)+';return panes436;')();
for(const f of ['assets/models/bday/map_v423.bin','assets/models/low/map_v423.bin']){
 const buf=fs.readFileSync(path.join(R,f)),n=buf.readUInt32LE(0),head=JSON.parse(buf.subarray(4,4+n));let at=4+n;
 const take=(T,l)=>{const o=new T(new Uint8Array(buf.subarray(at,at+l*T.BYTES_PER_ELEMENT)).buffer);at+=Math.ceil(l*T.BYTES_PER_ELEMENT/4)*4;return o;};const found=[0,0,0];
 for(const g of head.groups){const p=take(Int16Array,g.v*3),uv=take(Int16Array,g.v*2),nn=take(Int8Array,g.v*3),c=take(Uint8Array,g.v*3),ix=take(g.v>65535?Uint32Array:Uint16Array,g.i),k=1/(g.s||400);
  const col=new Float32Array(g.v*4);for(let i=0;i<g.v;i++)for(let j=0;j<3;j++)col[i*4+j]=c[i*3+j]/255;
  const r=panes(g.m,Float32Array.from(p,v=>v*k),Float32Array.from(uv,v=>v/1024),Float32Array.from(nn,v=>v/127),col,Uint32Array.from(ix));
  assert.strictEqual(r.ind.length+r.out.length*6,ix.length,'two triangles for a pane');
  for(const [mid,nor,w,h,kind] of r.out){found[kind]++;assert(Math.hypot(...nor)===1&&w>.3&&w<.7&&h>.5&&h<1.3&&mid.every(Number.isFinite));if(!kind)assert(Math.abs(Math.abs(mid[2])-23.92)<.05,'glass stands in the two closed rows');}}
 console.log(f,found);assert.strictEqual(found[0],28);assert(found[1]>300&&found[2]>25);}
// The seed of a room reaches the pixels as a whole number, or the room comes apart in stripes.
assert(src.includes('k=vec4(floor(K.xyz+.5),K.w)')&&src.includes('*97);'));
console.log('rooms ok');
