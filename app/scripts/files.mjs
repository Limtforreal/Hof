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
// Apps up to 1.0.238 leave an update over 30 MB for Wi-Fi, and only a new APK could change that. This second list has every
// file too, but ends with one that does not exist and has a size far below zero: the sum stays under their limit, they
// download and keep everything, stop at the last line, and find nothing left to download in the real list. vercel.json gives
// an app this one until it has asked for that last line (api/app-files.js), then the real one for two hours: an app that
// refused a broken version downloads it again with every turn. app/scripts/check-updates.mjs tries all this on every version.
export const ALL = 'src/app-files-all.list';
// Left out: the desktop-only 4K map textures (the runtime only asks for them when !mobile) and source files.
const SKIP_DIRS = new Set(['assets/textures/bday423/2k', 'assets/textures/bday423/1k', 'assets/textures/bday423/detail', /* phones read these two as assets/ktx2 */ 'assets/textures/harbor4k']);
const SKIP_FILE = /(\.(py|blend|psd|map)$|(^|\/)README[^/]*$)/i;

export function files() {
  const out = ['index.html'];
  const walk = (d) => { for (const f of readdirSync(join(root, d)).sort()) { const p = `${d}/${f}`; if (statSync(join(root, p)).isDirectory()) { if (!SKIP_DIRS.has(p)) walk(p); } else if (!SKIP_FILE.test(p) && p !== LIST && p !== ALL) out.push(p); } };
  ['assets', 'src', 'vendor'].forEach(walk);
  return out;
}
// Without the licence texts: .vercelignore keeps *.txt and *.md off the site.
export function list() {
  const version = readFileSync(join(root, 'sw.js'), 'utf8').match(/aegis-shell-v(\d+)/)[1];
  return `hof ${version} ${NATIVE}\n` + files().filter((p) => !/\.(md|txt)$/.test(p)).map((p) => { const b = readFileSync(join(root, p)); return `${createHash('sha256').update(b).digest('hex').slice(0, 32)} ${b.length} ${p}`; }).join('\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const all = list(); writeFileSync(join(root, LIST), all); writeFileSync(join(root, ALL), `${all}\n${'0'.repeat(32)} -1000000000000 src/end-of-list`); console.log(all.split('\n')[0]); }
