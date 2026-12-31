// One picture of each of End Game's two firs (assets/textures/low/firs.webp): weak devices draw a tree as two crossed cards
// with it instead of about 130 leaf cards over each other.   NODE_PATH=<global modules> node tools/low_v407/firs.cjs   (Playwright, python3 with numpy, Pillow)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), root = path.resolve(__dirname, '../..');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  await p.route('http://localhost/**', (r) => { const u = new URL(r.request().url()).pathname; r.fulfill(u === '/' ? { contentType: 'text/html', body: '<canvas width=1024 height=2048></canvas><script src=/vendor/babylon.js></script><script src=/vendor/babylonjs.loaders.min.js></script>' } : { body: fs.readFileSync(path.join(root, u)) }); });
  await p.goto('http://localhost/');
  const out = await p.evaluate(async () => {
    const B = BABYLON, e = new B.Engine(document.querySelector('canvas'), false, { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }), s = new B.Scene(e); s.clearColor = new B.Color4(0, 0, 0, 0);
    const c = await B.SceneLoader.LoadAssetContainerAsync('/assets/models/endgame/', 'nature_v327.glb', s), cam = new B.FreeCamera('c', new B.Vector3(0, 6.75, -30), s); cam.setTarget(new B.Vector3(0, 6.75, 0)); cam.mode = 1; cam.orthoTop = 7.1; cam.orthoBottom = -7.1; cam.orthoLeft = -4.9; cam.orthoRight = 4.9;
    const m = new B.StandardMaterial('m', s), t = m.diffuseTexture = new B.Texture('/assets/textures/endgame/fir_v327_1024.webp', s); t.hasAlpha = true; m.disableLighting = true; m.emissiveColor = B.Color3.White(); m.backFaceCulling = false; m.alphaCutOff = .38;
    const k = new B.StandardMaterial('k', s); k.disableLighting = true; k.emissiveColor = B.Color3.FromHexString('#6d5a49').scale(.8); const trunk = B.MeshBuilder.CreateCylinder('t', { height: 12.5, diameterTop: .05, diameterBottom: .42, tessellation: 7 }, s); trunk.position.y = 6.2; trunk.material = k;
    const res = []; for (const n of ['fir_a_lo', 'fir_b_lo']) { const d = B.VertexData.ExtractFromMesh(c.meshes.find((x) => x.name === n)); d.colors = d.colors.map(Math.sqrt); const x = new B.Mesh(n, s); d.applyToMesh(x); x.material = m; await s.whenReadyAsync(); s.render(); res.push([e.getRenderingCanvas().toDataURL('image/png').split(',')[1], x.getBoundingInfo().boundingBox.minimumWorld.asArray(), x.getBoundingInfo().boundingBox.maximumWorld.asArray()]); x.dispose(); } return res; });
  await b.close(); for (const [, a, z] of out) console.log(a.map((v) => v.toFixed(2)), z.map((v) => v.toFixed(2)));
  // Smaller by averaging what is there; the empty part takes the nearest colour, so no dark edge shows.
  execFileSync('python3', ['-Ic', `import sys,io,base64,json
import numpy as np
from PIL import Image,ImageFilter
o=Image.new('RGBA',(512,512))
for i,d in enumerate(json.load(sys.stdin)):
    a=np.asarray(Image.open(io.BytesIO(base64.b64decode(d))).convert('RGBA')).astype(float).reshape(512,4,256,4,4);w=a[...,3:]/255
    c=(a[...,:3]*w).sum((1,3));n=w.sum((1,3));al=n/16;rgb=np.where(n>0,c/np.maximum(n,1e-6),0);have=(n[...,0]>0).astype(float)
    for _ in range(40):
        s=sum(np.roll(rgb*have[...,None],q,(0,1)) for q in ((0,1),(0,-1),(1,0),(-1,0)));k=sum(np.roll(have,q,(0,1)) for q in ((0,1),(0,-1),(1,0),(-1,0)))
        new=(have==0)&(k>0);rgb[new]=(s/np.maximum(k,1)[...,None])[new];have[new]=1
    o.paste(Image.fromarray(np.concatenate([rgb,np.clip(al*1.25,0,1)*255],2).round().astype('uint8'),'RGBA'),(i*256,0))
o.save(sys.argv[1],'WEBP',quality=88,exact=True)`, path.join(root, 'assets/textures/low/firs.webp')], { input: JSON.stringify(out.map((o) => o[0])) });
})();
