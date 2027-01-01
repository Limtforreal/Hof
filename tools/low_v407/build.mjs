// Light copies of the props, the arms and B-Day's buildings for weak devices (assets/models/low): about a third of the
// triangles, and for the props the colour picture alone, which is all the Low preset ever showed.
// node tools/low_v407/build.mjs <folder where "npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@1" was run>   (needs python3 with Pillow; then "map": only the buildings, or the names of models: only those and the buildings)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
const root = path.resolve(import.meta.dirname, '../..'), req = createRequire(path.resolve(process.argv[2], 'x.js')), load = (n) => import(pathToFileURL(req.resolve(n)));
const only = process.argv.slice(3).filter((a) => a !== 'map'); // names of single models
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions'), { MeshoptSimplifier: S } = await load('meshoptimizer');
await S.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), models = path.join(root, 'assets/models'), out = path.join(models, 'low');
fs.mkdirSync(out, { recursive: true });
const tris = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const DIRS = { harbor3: /./, bday: /./, lamps: /./, ships: /^(tug|bulk_low|cargo_low)/, hands: /^fps_arm_(left|right)_v323/ };
if (process.argv[3] !== 'map') for (const [dir, which] of Object.entries(DIRS)) for (const f of fs.readdirSync(path.join(models, dir)).filter((n) => n.endsWith('.glb') && which.test(n) && (!only.length || only.some((o) => n.startsWith(o))))) {
  const doc = await io.read(path.join(models, dir, f)), was = tris(doc), arm = dir === 'hands';
  if (!arm) for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null); if (m.getBaseColorTexture()) for (const x of m.listExtensions()) x.dispose(); }
  // Small things carry a 256 px picture, vehicles 512.
  if (!arm) for (const t of doc.getRoot().listTextures()) t.setImage(execFileSync('python3', ['-Ic', 'import sys,io;from PIL import Image;i=Image.open(io.BytesIO(sys.stdin.buffer.read()));n=int(sys.argv[1]);i.thumbnail((n,n),Image.LANCZOS);o=io.BytesIO();i.save(o,"WEBP",quality=82);sys.stdout.buffer.write(o.getvalue())', /tank|truck|burnt|car|forklift/.test(f) && !/card/.test(f) ? '512' : '256'], { input: t.getImage() })).setMimeType('image/webp');
  // Props are cut into many flat pieces: 'Permissive' lets the edge between two of them move, as long as the light and the picture on it stay close.
  if (!arm) { await doc.transform(F.dequantize(), F.weld()); for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const pos = Float32Array.from(p.getAttribute('POSITION').getArray()), n = pos.length / 3, nor = p.getAttribute('NORMAL')?.getArray(), uv = p.getAttribute('TEXCOORD_0')?.getArray(), A = new Float32Array(n * 5), ix = Uint32Array.from(p.getIndices().getArray()), ship = dir === 'ships';
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) A[i * 5 + k] = nor?.[i * 3 + k] || 0; for (let k = 0; k < 2; k++) A[i * 5 + 3 + k] = uv?.[i * 2 + k] || 0; }
    const [q] = S.simplifyWithAttributes(ix, pos, 3, A, 5, ship ? [.1, .1, .1, .5, .5] : [.3, .3, .3, 1, 1], null, Math.min(ix.length, Math.max(300, Math.floor(ix.length / 3 * (was > 6000 ? .25 : .38)) * 3)), ship ? .02 : .025, ['Prune', 'Permissive']); p.getIndices().setArray(q);
  } await doc.transform(F.prune({ keepLeaves: true }), F.dedup()); }
  // Arms are close to the eye: their outline may move by 0.4 % of their size.
  else await doc.transform(F.weld(), F.simplify({ simplifier: S, ratio: .38, error: .004 }), F.prune({ keepAttributes: true, keepLeaves: true }), F.dedup());
  await io.write(path.join(out, f), doc); console.log(f, was, '->', tris(doc));
}
// map_v423.bin: the same layout as tools/bday_v416/kit.py writes and loadMap() reads.
{ const b = fs.readFileSync(path.join(models, 'bday/map_v423.bin')), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)); let at = 4 + n, was = 0, now = 0; const parts = [];
  const take = (T, len) => { const a = new T(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + len * T.BYTES_PER_ELEMENT)); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  for (const g of head.groups) { const all = /^gl/.test(g.m), bags = g.m === 'cloth', far = !!g.s; // the land beyond the walls: 30 cm
    const pos = take(Int16Array, g.v * 3), uv = take(Int16Array, g.v * 2), nor = take(Int8Array, g.v * 3), col = take(Uint8Array, g.v * 3), ix = Uint32Array.from(take(g.v > 65535 ? Uint32Array : Uint16Array, g.i)), P = Float32Array.from(pos, (v) => v / (g.s || 400)), A = new Float32Array(g.v * 8);
    for (let i = 0; i < g.v; i++) for (let k = 0; k < 3; k++) { A[i * 8 + k] = nor[i * 3 + k] / 127; A[i * 8 + 3 + k] = col[i * 3 + k] / 255; if (k < 2) A[i * 8 + 6 + k] = uv[i * 2 + k] / 1024; }
    const keep = [], rest = []; for (let i = 0; i < g.i; i += 3) (g.m === 'trim' && [0, 1, 2].every((k) => uv[ix[i + k] * 2 + 1] > 819) ? keep : rest).push(ix[i], ix[i + 1], ix[i + 2]); // the shop signs stay readable
    const [less] = S.simplifyWithAttributes(Uint32Array.from(rest), P, 3, A, 8, [.03, .03, .03, .06, .06, .06, .03, .03], null, Math.floor(g.i / 3 * (all ? 1 : bags ? .14 : far ? .09 : g.m === 'trim' ? .22 : g.m === 'brick' ? .2 : .3)) * 3, bags ? .08 : far ? .5 : g.m === 'trim' ? .07 : g.m === 'brick' ? .1 : .07, ['ErrorAbsolute', 'Prune', 'Permissive']);// 4 cm; sandbags are round and many: 6 cm
    const q = Uint32Array.from([...less, ...keep]), [map, v] = S.compactMesh(q), pick = (a, w) => { const o = new a.constructor(v * w); map.forEach((to, from) => { if (to !== 0xffffffff) for (let k = 0; k < w; k++) o[to * w + k] = a[from * w + k]; }); return o; };
    was += g.i / 3; now += q.length / 3; g.v = v; g.i = q.length; parts.push(pick(pos, 3), pick(uv, 2), pick(nor, 3), pick(col, 3), v > 65535 ? q : Uint16Array.from(q));
  }
  let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
  fs.writeFileSync(path.join(out, 'map_v423.bin'), Buffer.concat([len, h, ...parts.map((a) => Buffer.concat([Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.alloc((4 - a.byteLength % 4) % 4)]))])); console.log('map', was, '->', now); }
