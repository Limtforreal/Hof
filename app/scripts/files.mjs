// The files of the game that go into the Android app, and the list the app compares to update itself (HofUpdate.java).
// Run `node app/scripts/files.mjs` after any change to the game: it writes src/app-files.list (tests/app-update-387.cjs checks it).
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
// What the app must be able to do for this version of the game: HofUpdate.NATIVE. Raising it stops updates on older apps.
const NATIVE = 1;
export const LIST = 'src/app-files.list';
// Left out: the desktop-only 4K map textures (the runtime only asks for them when !mobile) and source files.
const SKIP_DIRS = new Set(['assets/textures/bday423/2k', 'assets/textures/bday423/1k', 'assets/textures/bday423/detail', /* phones read these two as assets/ktx2 */ 'assets/textures/harbor4k']);
const SKIP_FILE = /(\.(py|blend|psd|map)$|(^|\/)README[^/]*$)/i;

export function files() {
  const out = ['index.html'];
  const walk = (d) => { for (const f of readdirSync(join(root, d)).sort()) { const p = `${d}/${f}`; if (statSync(join(root, p)).isDirectory()) { if (!SKIP_DIRS.has(p)) walk(p); } else if (!SKIP_FILE.test(p) && p !== LIST) out.push(p); } };
  ['assets', 'src', 'vendor'].forEach(walk);
  return out;
}
// Without the licence texts: .vercelignore keeps *.txt and *.md off the site.
export function list() {
  const version = readFileSync(join(root, 'sw.js'), 'utf8').match(/aegis-shell-v(\d+)/)[1];
  return `hof ${version} ${NATIVE}\n` + files().filter((p) => !/\.(md|txt)$/.test(p)).map((p) => { const b = readFileSync(join(root, p)); return `${createHash('sha256').update(b).digest('hex').slice(0, 32)} ${b.length} ${p}`; }).join('\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(join(root, LIST), list()); console.log(list().split('\n')[0]); }
