#!/usr/bin/env node
// Runs every Node test in this folder, one process per file, and prints a summary.
// Usage: node tests/run-all.cjs [filter]   (filter = substring of the file name)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dir = __dirname;
const root = path.resolve(dir, '..');
const skip = new Set(['current-build.cjs', 'run-all.cjs']);
const filter = process.argv[2] || '';
const files = fs.readdirSync(dir)
  .filter(f => /\.(cjs|mjs)$/.test(f) && !skip.has(f) && f.includes(filter))
  .sort();

const failed = [];
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, f), root], { cwd: root, encoding: 'utf8', timeout: 120000 });
  const ok = r.status === 0 && !r.error;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${f} (${Date.now() - t0} ms)`);
  if (!ok) failed.push({ f, out: (r.stdout || '') + (r.stderr || '') + (r.error ? String(r.error) : '') });
}
for (const { f, out } of failed) console.log(`\n--- ${f} ---\n${out.trim().split('\n').slice(-25).join('\n')}`);
console.log(`\n${files.length - failed.length}/${files.length} passed`);
process.exitCode = failed.length ? 1 : 0;
