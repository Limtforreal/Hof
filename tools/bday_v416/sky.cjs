// node sky.cjs <work folder with faces.f32> <out .env> : the same sky as a filtered reflection and ambient probe, made by Babylon itself. Needs Playwright.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright'),[,,work,out]=process.argv,N=128;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage();p.on('console',m=>console.log(m.text().slice(0,200)));
 await p.setContent('<canvas id=c width=64 height=64></canvas>');await p.addScriptTag({path:path.join(__dirname,'../../vendor/babylon.js')});
 const env=await p.evaluate(async({b64,N})=>{const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,n=N*N*4,B=BABYLON,E=new B.Engine(document.querySelector('#c')),s=new B.Scene(E),faces=[];
  // Babylon wants +X -X +Y -Y +Z -Z here; the file holds px py pz nx ny nz
  for(const i of [0,3,1,4,2,5])faces.push(new Float32Array(raw,i*n*4,n));
  const t=new B.RawCubeTexture(s,faces,N,B.Constants.TEXTUREFORMAT_RGBA,B.Constants.TEXTURETYPE_FLOAT,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);t.gammaSpace=false;
  const f=new B.HDRFiltering(E,{hdrScale:1,samples:1024});const sp=t.sphericalPolynomial;await t.sphericalPolynomialAsync;await f.prefilter(t);console.log('ambient',JSON.stringify(t.sphericalPolynomial?.x),JSON.stringify(t.sphericalPolynomial?.yy));
  const a=new Uint8Array(await B.EnvironmentTextureTools.CreateEnvTextureAsync(t,{imageType:'image/webp',imageQuality:.9}));let q='';for(let i=0;i<a.length;i+=8192)q+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(q);},{b64:fs.readFileSync(path.join(work,'faces.f32')).toString('base64'),N});
 fs.writeFileSync(out,Buffer.from(env,'base64'));console.log(out,fs.statSync(out).size);await b.close();})().catch(e=>{console.error(e);process.exit(1);});
