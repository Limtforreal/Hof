// Does every older Android app get today's version, however big the update is? Needs git with the whole history and a JDK.
//   node app/scripts/check-updates.mjs                                 every version, against the files in this folder
//   node app/scripts/check-updates.mjs --cuts 60 387 407            a bad phone line: every 60th file does not arrive
//   node app/scripts/check-updates.mjs --site https://playhof.vercel.app 407     these versions, against the real site
// Each version runs the HofUpdate.java it was built with, once on mobile data and once on Wi-Fi, then every file of the new
// version is compared. "empty" is an app that has none of the files: the biggest update there can be.
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIST, list } from './files.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), JAVA = 'app/android/app/src/main/java/app/playhof/hof/HofUpdate.java';
const args = process.argv.slice(2), at = args.indexOf('--site'), site = at < 0 ? null : args.splice(at, 2)[1];
const cut = args.indexOf('--cuts'), cuts = cut < 0 ? 0 : Number(args.splice(cut, 2)[1]);
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 28 }).toString();
if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('old versions are missing here: git fetch --unshallow');
if (!site && readFileSync(join(root, LIST), 'utf8') !== list()) throw new Error(`${LIST} is old: run node app/scripts/files.mjs`);

const work = mkdtempSync(join(tmpdir(), 'hof-updates-')), apps = new Map();   // HofUpdate.java -> the lists of the versions that had it
const add = (java, name, text) => { const a = apps.get(java) || { dir: join(work, 'app' + apps.size), lists: [] }; apps.set(java, a); mkdirSync(a.dir, { recursive: true }); const f = join(a.dir, name); if (!existsSync(f)) { writeFileSync(f, text); a.lists.push(f); } };
const seen = git('log', '--format=%H', 'HEAD', '--', LIST).trim().split('\n');
for (const c of seen) { const text = git('show', `${c}:${LIST}`), v = text.split(' ')[1]; if (!args.length || args.includes(v)) add(git('show', `${c}:${JAVA}`), v, text); }
if (!args.length || args.includes('empty')) add(git('show', `${seen.at(-1)}:${JAVA}`), 'empty', `hof 1 1\n${'f'.repeat(32)} 1 index.html`);

const last = createRequire(import.meta.url)('../../api/app-files.js');
// The site: these files with the rules of vercel.json that matter here (exact paths, "has" and "missing").
const rules = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
let asked = 0;
const server = createServer((q, r) => {
  if (cuts && /^\/(assets|vendor|src)\//.test(q.url) && !q.url.includes('app-files') && ++asked % cuts === 0) return r.writeHead(503).end();
  const path = decodeURIComponent(q.url), jar = Object.fromEntries((q.headers.cookie || '').split(/;\s*/).map((c) => c.split('=')));
  const is = (c) => { const v = c.type === 'cookie' ? jar[c.key] : q.headers[c.key]; return v !== undefined && (!c.value || new RegExp(`^(?:${c.value})$`).test(v.replace(/^"|"$/g, ''))); };
  const on = (x) => x.source === path && (x.has || []).every(is) && !(x.missing || []).some(is);
  const to = rules.redirects.find(on); if (to) return r.writeHead(307, { location: to.destination }).end();
  if (rules.rewrites.some((x) => x.source === path && x.destination === '/api/app-files')) return last(q, r);
  for (const x of rules.headers.filter(on)) for (const h of x.headers) r.setHeader(h.key, h.value);
  const f = normalize(join(root, path));
  if (!f.startsWith(root) || !/^\/(index\.html$|src\/|assets\/|vendor\/)/.test(path) || !existsSync(f)) return r.writeHead(404).end();
  createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const jobs = [];
for (const [java, a] of apps) {
  writeFileSync(join(a.dir, 'HofUpdate.java'), java);
  execFileSync('javac', ['-nowarn', '-d', a.dir, join(a.dir, 'HofUpdate.java'), join(root, 'app/scripts/CheckUpdates.java')]);
  for (let i = 0; i < 3; i++) { const part = a.lists.filter((_, n) => n % 3 === i); if (part.length) jobs.push(new Promise((ok) => {
    const proxy = site && process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null;
    spawn('java', [...(proxy ? [`-Dhttps.proxyHost=${proxy.hostname}`, `-Dhttps.proxyPort=${proxy.port}`] : []), `-Dasks=${cuts ? 60 : 4}`, '-cp', a.dir, 'app.playhof.hof.CheckUpdates', site || `http://127.0.0.1:${server.address().port}`, join(a.dir, 'phone' + i), ...part], { stdio: 'inherit' }).on('exit', ok);
  })); }
}
const bad = (await Promise.all(jobs)).filter(Boolean).length;
server.close(); rmSync(work, { recursive: true });
console.log(bad || !jobs.length ? 'NOT every version gets the update' : 'every version gets the update');
process.exit(bad || !jobs.length ? 1 : 0);
