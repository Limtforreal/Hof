'use strict';
const assert = require('node:assert/strict');
process.env.GITHUB_OWNER = 'Limtforreal';
process.env.GITHUB_REPO = 'Hof-source';
process.env.GITHUB_BASE_BRANCH = 'main';
process.env.GITHUB_TOKEN = 'test-github-token';
process.env.UPDATE_ADMIN_KEY = 'test-admin-key';

const handler = require('../api/update.js');
const SHA_PARENT = 'a'.repeat(40);
const SHA_TREE = 'b'.repeat(40);
const SHA_BLOB = 'c'.repeat(40);
let calls = [];
let lastTreeBody = null;
let nextBlobSha = SHA_BLOB;
let blobStore = new Map();
let blobCounter = 10;
let mockMode = 'normal';

function json(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

global.fetch = async (url, options = {}) => {
  const u = new URL(url);
  const path = u.pathname + u.search;
  const method = options.method || 'GET';
  calls.push({ method, path, body: options.body ? JSON.parse(options.body) : null });

  if (path.endsWith('/git/ref/heads/main')) return json({ object: { sha: SHA_PARENT } });
  if (path.endsWith(`/git/commits/${SHA_PARENT}`)) return json({ tree: { sha: SHA_TREE } });
  if (path.endsWith(`/git/trees/${SHA_TREE}?recursive=1`)) {
    if (mockMode === 'truncated') return json({ truncated: true, tree: [] });
    return json({ truncated: false, tree: [
      { path: 'index.html', type: 'blob', size: 100, sha: '1'.repeat(40) },
      { path: 'assets/models/old.glb', type: 'blob', size: 200, sha: '2'.repeat(40) },
      { path: 'api/update.js', type: 'blob', size: 300, sha: '3'.repeat(40) },
      { path: 'update.html', type: 'blob', size: 400, sha: '4'.repeat(40) },
      { path: 'vercel.json', type: 'blob', size: 500, sha: '5'.repeat(40) },
      { path: 'README.md', type: 'blob', size: 600, sha: '6'.repeat(40) },
      { path: 'tests/test.js', type: 'blob', size: 700, sha: '7'.repeat(40) },
      { path: 'tools/build.py', type: 'blob', size: 800, sha: '8'.repeat(40) },
      { path: 'src/main.js', type: 'blob', size: 900, sha: '9'.repeat(40) }
    ] });
  }
  if (path.endsWith('/git/blobs') && method === 'POST') {
    const body = JSON.parse(options.body);
    const sha = (++blobCounter).toString(16).padStart(40, '0');
    blobStore.set(sha, body.content);
    return json({ sha });
  }
  if (/\/git\/blobs\/[a-f0-9]{40}$/.test(path)) {
    const sha = path.split('/').pop();
    const content = blobStore.get(sha);
    return content ? json({ encoding: 'base64', content }) : json({ message: 'blob not found' }, 404);
  }
  if (path.endsWith('/git/trees') && method === 'POST') {
    lastTreeBody = JSON.parse(options.body);
    return json({ sha: 'd'.repeat(40) });
  }
  if (path.endsWith('/git/commits') && method === 'POST') return json({ sha: 'e'.repeat(40) });
  if (path.endsWith('/git/refs') && method === 'POST') return json({ ref: 'refs/heads/hof-update/test' });
  if (path.endsWith('/pulls') && method === 'POST') return json({ number: 42, html_url: 'https://github.com/Limtforreal/Hof-source/pull/42' });
  if (path.endsWith('/pulls/42')) return json({
    number: 42, html_url: 'https://github.com/Limtforreal/Hof-source/pull/42',
    state: 'open', mergeable: true, head: { sha: 'f'.repeat(40), ref: 'hof-update/test', repo: { full_name: 'Limtforreal/Hof-source' } },
    base: { ref: 'main' }
  });
  if (path.endsWith(`/commits/${'f'.repeat(40)}/check-runs?per_page=100`)) {
    return json({ check_runs: [{ name: 'Vercel', status: 'completed', conclusion: 'success', details_url: 'https://vercel.com/preview' }] });
  }
  if (path.endsWith(`/commits/${'f'.repeat(40)}/status`)) return json({ statuses: [], state: 'success' });
  if (path.endsWith('/pulls/42/merge') && method === 'PUT') return json({ merged: true, sha: 'f'.repeat(40) });
  return json({ message: `Unhandled mock route: ${method} ${path}` }, 404);
};

async function invoke(action, body = {}, auth = 'test-admin-key') {
  const req = { method: 'POST', query: { action }, headers: { authorization: `Bearer ${auth}` }, body };
  let statusCode = 200, payload;
  const res = {
    setHeader() { return this; },
    status(code) { statusCode = code; return this; },
    json(value) { payload = value; return this; }
  };
  await handler(req, res);
  return { statusCode, payload };
}

(async () => {
  // Auth gate.
  let r = await invoke('inventory', {}, 'wrong');
  assert.equal(r.statusCode, 401, 'reject wrong admin key');

  // Inventory includes all deployable source files but excludes ignored/docs files.
  calls = [];
  r = await invoke('inventory');
  assert.equal(r.statusCode, 200);
  assert.equal(r.payload.count, 6);
  const inventoryPaths = r.payload.files.map(f => f.path);
  assert(inventoryPaths.includes('index.html'));
  assert(inventoryPaths.includes('assets/models/old.glb'));
  assert(inventoryPaths.includes('api/update.js'));
  assert(inventoryPaths.includes('update.html'));
  assert(inventoryPaths.includes('vercel.json'));
  assert(!inventoryPaths.includes('README.md'));
  assert(!inventoryPaths.includes('tests/test.js'));
  assert(!inventoryPaths.includes('tools/build.py'));

  // ZIP-extracted bytes are uploaded as chunks and reassembled into a replacement Git blob.
  const partA = await invoke('chunk', { path: 'assets/models/old.glb', contentBase64: Buffer.from('new-').toString('base64') });
  const partB = await invoke('chunk', { path: 'assets/models/old.glb', contentBase64: Buffer.from('model').toString('base64') });
  assert.equal(partA.statusCode, 200);
  assert.equal(partB.statusCode, 200);
  const assembled = await invoke('assemble', { path: 'assets/models/old.glb', chunks: [
    { sha: partA.payload.sha, size: partA.payload.size },
    { sha: partB.payload.sha, size: partB.payload.size }
  ] });
  assert.equal(assembled.statusCode, 200);
  assert.equal(assembled.payload.path, 'assets/models/old.glb');
  assert.equal(assembled.payload.size, 9);
  assert.equal(Buffer.from(blobStore.get(assembled.payload.sha), 'base64').toString(), 'new-model');

  // Reject traversal and protected management paths.
  r = await invoke('blob', { path: 'assets/../../api/update.js', contentBase64: Buffer.from('x').toString('base64') });
  assert.equal(r.statusCode, 400);
  r = await invoke('blob', { path: 'api/update.js', contentBase64: Buffer.from('x').toString('base64') });
  assert.equal(r.statusCode, 400);

  // New Git tree uses the same path to replace the existing blob, while adding new paths.
  calls = []; lastTreeBody = null;
  r = await invoke('commit', { title: 'Test patch', files: [
    { path: 'assets/models/old.glb', sha: 'c'.repeat(40) },
    { path: 'src/new-style.css', sha: 'd'.repeat(40) }
  ] });
  assert.equal(r.statusCode, 200);
  assert.equal(r.payload.replaced, 1);
  assert.equal(r.payload.added, 1);
  assert(lastTreeBody.tree.some(x => x.path === 'assets/models/old.glb' && x.sha === 'c'.repeat(40)));
  assert(lastTreeBody.tree.some(x => x.path === 'src/new-style.css'));

  // Publishing is gated by a successful Vercel check and explicit confirmation.
  r = await invoke('status', { pullNumber: 42 });
  assert.equal(r.statusCode, 200);
  assert.equal(r.payload.vercelState, 'success');
  r = await invoke('publish', { pullNumber: 42, confirmPublish: true });
  assert.equal(r.statusCode, 200);
  assert.equal(r.payload.merged, true);

  // Never report a truncated GitHub tree as a complete inventory.
  mockMode = 'truncated';
  r = await invoke('inventory');
  assert.equal(r.statusCode, 503);

  console.log('PASS: auth, source inventory filtering, chunk upload/reassembly, path safety, overwrite/new-file accounting, preview gate, publish gate, truncated-tree handling.');
})().catch(error => { console.error(error); process.exit(1); });
