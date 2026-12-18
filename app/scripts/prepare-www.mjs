// Copies the live game into app/www for the Android build. Everything the phone path can load is bundled so the
// game plays offline after install. Left out: the desktop-only 4K map textures (the runtime only asks for them
// when !mobile), the service worker (the APK already holds every file), and source-only folders.
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, '..', 'www');

const SKIP_DIRS = new Set([
  'assets/textures/endgame4k',
  'assets/textures/harbor4k',
]);
const SKIP_FILE = /(\.(py|blend|psd|map)$|(^|\/)README[^/]*$)/i;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const keep = (src) => {
  const rel = relative(root, src).split(sep).join('/');
  if (SKIP_DIRS.has(rel)) return false;
  if (statSync(src).isFile() && SKIP_FILE.test(rel)) return false;
  return true;
};

cpSync(join(root, 'index.html'), join(out, 'index.html'));
for (const dir of ['src', 'assets', 'vendor']) {
  cpSync(join(root, dir), join(out, dir), { recursive: true, filter: keep });
}

let bytes = 0, files = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else { bytes += s.size; files++; } } };
walk(out);
for (const must of ['index.html', 'vendor/babylon.js', 'vendor/babylonjs.loaders.min.js', 'src/catalog.json']) {
  if (!existsSync(join(out, must))) throw new Error('app/www is missing ' + must);
}
writeFileSync(join(out, 'app-build.json'), JSON.stringify({ files, bytes, built: new Date().toISOString() }, null, 1));
console.log(`app/www ready: ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
