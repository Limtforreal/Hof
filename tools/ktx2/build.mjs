// Makes the compressed copies in assets/ktx2 of the pictures in list.json and writes their names into src/hof-ktx-1.0.js.
// node tools/ktx2/build.mjs <folder where "npm i ktx2-encoder@0.6.0" was run>   (needs python3 with Pillow)
// list.json: picture (or model.glb#imageN) -> "colour" or "data" (normals, roughness), "flip" when the game loads it with
// invertY (new B.Texture's default), "mips", "fine" where patches of colour would show (walls, ground and their depth: four times the file, the same memory). Not in the list: weapon normals, the packed effect
// sheets and the other colours of walls and ground: blocks or patches of colour show there.
import { createHash } from 'crypto';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const root = path.resolve(import.meta.dirname, '../..'), dir = path.join(root, 'assets/ktx2'), list = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'list.json')));
const { default: BASIS } = await import(pathToFileURL(path.resolve(process.argv[2], 'node_modules/ktx2-encoder/dist/basis/basis_encoder.js')));
const basis = await BASIS(), names = {}, log = console.log; basis.initializeBasis(); console.log = () => {};// the encoder talks a lot
const read = (key) => {
  const [file, image] = key.split('#image'), d = fs.readFileSync(path.join(root, file)); if (!image) return d;
  const n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), v = j.bufferViews[j.images[image].bufferView], at = 28 + n + (v.byteOffset || 0); return d.subarray(at, at + v.byteLength);
};
const pixels = (d) => { const o = execFileSync('python3', ['-Ic', 'import sys,io;from PIL import Image;i=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA");sys.stdout.buffer.write(i.width.to_bytes(4,"little")+i.height.to_bytes(4,"little")+i.tobytes())'], { input: d, maxBuffer: 1 << 28 }); return [o.readUInt32LE(0), o.readUInt32LE(4), new Uint8Array(o.subarray(8))]; };
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
for (const [key, how] of Object.entries(list)) {
  const [w, h, px] = pixels(read(key)), e = new basis.BasisEncoder(), colour = how.includes('colour'); if (w % 4 || h % 4) throw new Error(`${key}: ${w}x${h}, both sides must divide by 4`);
  const fine = how.includes('fine'); e.setUASTC(fine); if (fine) { e.setPackUASTCFlags(2); e.setRDOUASTC(true); e.setRDOUASTCQualityScalar(3); e.setKTX2UASTCSupercompression(true); } e.setCreateKTX2File(true); e.setKTX2AndBasisSRGBTransferFunc(colour); e.setPerceptual(colour); e.setMipGen(how.includes('mips')); e.setTexType(0); e.setYFlip(how.includes('flip')); e.setQualityLevel(230); e.setETC1SCompressionLevel(1);
  e.setSliceSourceImage(0, px, w, h, 0); const out = new Uint8Array(w * h * 6 + 65536), n = e.encode(out); e.delete(); if (!n) throw new Error(key + ': not encoded');
  const d = out.subarray(0, n), id = createHash('sha256').update(d).digest('hex').slice(0, 10); fs.writeFileSync(path.join(dir, id + '.ktx2'), d); names[key] = id;
}
const js = path.join(root, 'src/hof-ktx-1.0.js'); fs.writeFileSync(js, fs.readFileSync(js, 'utf8').replace(/const FILES = \{[^}]*\}/, 'const FILES = ' + JSON.stringify(names, null, 0).replace(/([{,])"/g, '$1\n"').replace(/\}$/, '\n}')));
log(Object.keys(names).length, 'pictures'); // then put the new names in src/offline.json
