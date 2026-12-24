'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../sw.js'), 'utf8');
const listeners = {};
const puts = [];
const fakeCache = { put: async (key, response) => puts.push({ key, response }) };
const context = {
  URL,
  Response,
  caches: {
    open: async () => fakeCache,
    match: async () => undefined,
    keys: async () => [],
    delete: async () => true
  },
  fetch: async request => new Response(request.url.endsWith('/update.html') ? 'update-page' : 'game-index', { status: 200 }),
  self: {
    location: { origin: 'https://hof.example' },
    registration: { scope: 'https://hof.example/' },
    clients: { claim: async () => {} },
    addEventListener: (name, fn) => { listeners[name] = fn; },
    skipWaiting: async () => {}
  }
};
vm.runInNewContext(source, context, { filename: 'sw.js' });

async function navigate(path) {
  let responsePromise;
  const request = {
    method: 'GET',
    mode: 'navigate',
    url: 'https://hof.example' + path,
    headers: { has: () => false }
  };
  listeners.fetch({ request, waitUntil() {}, respondWith: promise => { responsePromise = promise; } });
  const response = await responsePromise;
  return response.text();
}

(async () => {
  const updateBody = await navigate('/update.html');
  assert.equal(updateBody, 'update-page');
  assert.equal(puts.length, 0, 'update page must not overwrite the offline game index cache');
  const gameBody = await navigate('/');
  assert.equal(gameBody, 'game-index');
  assert.equal(puts.length, 1, 'game root should still refresh the app-shell cache');
  assert.equal(puts[0].key, 'https://hof.example/index.html');
  console.log('PASS: /update.html stays out of the game index cache; / still refreshes index.html.');
})().catch(error => { console.error(error); process.exit(1); });
