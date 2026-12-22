// v327 surfaces: scans with height on Ultra/Epic, the replaced parallax loop, and the light turf layer of weak devices.
const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src',__CUR.runtimeFile),'utf8'),tex=f=>path.join(root,'assets/textures',f);
const a=src.indexOf("modules['depth327.js']="),z=src.indexOf('\n})();',a)+6;assert(a>0&&z>a);
const modules={};vm.runInNewContext(src.slice(a,z),{modules,Math});const depth=modules['depth327.js'];

// Every normal map the relief is switched on for carries height in alpha.
const alpha=f=>{const b=fs.readFileSync(tex(f));return b.toString('ascii',12,16)==='VP8X'&&(b[20]&16)>0;};
for(const s of [2048,4096]){for(const k of ['plaster','wall','slab','planks','wood','tin','ground'])assert(alpha(`endgame4k/${k}_n_${s}.webp`),k);for(const k of ['asphalt','concrete','wood','red','door'])assert(alpha(`harbor4k/${k}_n_${s}.webp`),k);}
for(const f of ['endgame/turf_v327_512.webp','endgame/turf_v327_1024.webp','endgame4k/turf_2048.webp'])assert(alpha(f),f);
assert(fs.statSync(tex('endgame/turf_v327_512.webp')).size<3e5,'phones download a small turf');

// The real Babylon include is patched once, keeps the rest of the file, and stains no longer slide.
const vendor=fs.readFileSync(path.join(root,'vendor/babylon.js'),'utf8');for(const s of ['vec2 parallaxOcclusion(vec3','vec2 parallaxOffset(vec3','vDetailUV+uvOffset','vLightmapUV+uvOffset'])assert(vendor.includes(s),'Babylon still has '+s);
const store=()=>({IncludesShadersStore:{bumpFragmentFunctions:'A vec2 parallaxOcclusion(x) old vec2 parallaxOffset(y) B'},ShadersStore:{p:'t(vDetailUV+uvOffset)t(vAlbedoUV+uvOffset)'}});
const scene=(v,gpu=false)=>({getEngine:()=>({webGLVersion:v,isWebGPU:gpu})});
const B={Effect:store()},m={bumpTexture:{}};
depth.relief(B,scene(1),m,.03,3);assert(!m.useParallax,'WebGL1 stays flat');depth.relief(B,scene(2,true),m,.03,3);assert(!m.useParallax);
depth.relief(B,scene(2),m,.03,3);assert(m.useParallaxOcclusion&&Math.abs(m.parallaxScaleBias-.01)<1e-9);
const inc=B.Effect.IncludesShadersStore.bumpFragmentFunctions;assert(inc.startsWith('A '+depth.MARCH)&&inc.endsWith('vec2 parallaxOffset(y) B')&&!inc.includes('old'));
assert.equal(B.Effect.ShadersStore.p,'t(vDetailUV)t(vAlbedoUV+uvOffset)');
const flat={};depth.relief(B,scene(2),flat,.03,3);assert(!flat.useParallax,'no normal map, no relief');
// Weak devices: relief only where the scans load, two texture reads for the turf.
assert(src.includes("if(h4&&o.depth)modules['depth327.js'].relief(")&&src.includes("if(hi410&&depth327[name])modules['depth327.js'].relief(")&&src.includes("if(hiA)modules['depth327.js'].relief("));
assert.equal(depth.BLEND.match(/texture2D\(/g).length,2);
console.log('PASS surfaces 3.27: height, parallax loop, turf');
