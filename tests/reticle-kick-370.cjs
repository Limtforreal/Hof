// The reticle must stay in its sight window while a shot kicks the gun: same centre, same size, and no shift at rest.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(process.argv[2]||path.join(__dirname,'..'),'src/aegis-2.4.6.js'),'utf8');
const line=src.match(/^ if\(!dot\.hidden\)\{const q=vec\(0,0,0\).*$/m);assert(line,'the reticle follows the sight');
function run(pos){const css={},dot={hidden:false,style:{setProperty:(k,v)=>css[k]=v}};
 const vec=(x,y,z)=>({x,y,z,rotateByQuaternionToRef(_,r){Object.assign(r,{x,y,z});},addInPlace(o){this.x+=o.x;this.y+=o.y;this.z+=o.z;}});
 new Function('dot','vec','sight','viewRig','projection',line[0])(dot,vec,{center:[0,.05,-.18],clearHeight:.022,cross:true},{position:vec(...pos)},{fov:.8});
 const [x,y]=dot.style.translate.split(' ').map(parseFloat);return {x,y,size:parseFloat(css['--ring-size'])};}
const rest=run([0,-.05,.09]),sway=run([.0003,-.05,.09]),kick=run([0,-.047,.13]);
assert.deepEqual([rest.x,rest.y],[0,0]);assert.equal(sway.x,0,'a small sway keeps the point of aim');
const k=50/.05/Math.tan(.4);assert(Math.abs(kick.y+.003*k)<.5,'the reticle rises with the sight');assert(Math.abs(kick.size-.022*k)<.1&&kick.size>rest.size,'and grows with it');
console.log('reticle follows the sight: ok');
