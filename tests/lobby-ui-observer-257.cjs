// Regression: the 2.4.12 and 2.4.15 lobby scripts both rewrote the "HOF UI x.y.z"
// status label from a MutationObserver. Each forced its own version, so every
// write re-triggered the other observer and the page froze on load.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = __dirname + '/..';
const html = fs.readFileSync(root + '/index.html', 'utf8');
const ui12 = fs.readFileSync(root + '/src/aegis-lobby-ui-2.4.12.js', 'utf8');
const ui15 = fs.readFileSync(root + '/src/aegis-lobby-ui-2.4.15.js', 'utf8');

// Cache-first service worker: fixed files must ship under new URLs.
assert(html.includes('src/aegis-lobby-ui-2.4.12.js?v=350'));
assert(html.includes('src/aegis-lobby-ui-2.4.15.js?v=257'));

// 2.4.15 must only write changed text and batch observer work.
assert(ui15.includes('if (value !== current) textNode.nodeValue = value;'));
assert(ui15.includes('new MutationObserver(scheduleUpdate)'));

// 2.4.12 must not downgrade a newer label. Run its replace logic on samples.
const m = ui12.match(/const older=.*?;\n\s*const next=old\.replace\((\/.*?\/i),/s);
assert(m, '2.4.12 version guard not found');
const olderSrc = ui12.match(/const older=(\(v\)=>\{.*?\});/)[1];
const older = eval(olderSrc);
const re = eval(m[1]);
const apply = (s) => s.replace(re, (all, v) => older(v) ? 'HOF UI 2.4.12' : all);
assert.equal(apply('WEBGL · HOF UI 2.1.1 · READY'), 'WEBGL · HOF UI 2.4.12 · READY');
assert.equal(apply('WEBGL · HOF UI 2.4.15 · READY'), 'WEBGL · HOF UI 2.4.15 · READY');
assert.equal(apply('WEBGL · HOF UI 2.4.12 · READY'), 'WEBGL · HOF UI 2.4.12 · READY');
console.log('Lobby UI observer loop guard (2.4.12 / 2.4.15): PASS');
