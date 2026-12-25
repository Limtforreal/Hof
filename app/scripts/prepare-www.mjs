// Copies the live game into app/www for the Android build. Everything the phone path can load is bundled so the
// game plays offline after install (files.mjs says which files); later versions come through HofUpdate.java.
import { cpSync, rmSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { files as wanted, list, LIST } from './files.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, '..', 'www');

if (readFileSync(join(root, LIST), 'utf8') !== list()) throw new Error(LIST + ' is old: run node app/scripts/files.mjs');
rmSync(out, { recursive: true, force: true });
let bytes = 0;
const all = [...wanted(), LIST], files = all.length;
for (const f of all) { cpSync(join(root, f), join(out, f)); bytes += statSync(join(root, f)).size; }
for (const must of ['index.html', 'vendor/babylon.js', 'vendor/babylonjs.loaders.min.js', 'src/catalog.json']) {
  if (!existsSync(join(out, must))) throw new Error('app/www is missing ' + must);
}
writeFileSync(join(out, 'app-build.json'), JSON.stringify({ files, bytes, built: new Date().toISOString() }, null, 1));
console.log(`app/www ready: ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
