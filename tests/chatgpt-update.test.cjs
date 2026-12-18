'use strict';

const assert = require('node:assert/strict');
const { isAllowedPath, validatePatch } = require('../tools/chatgpt-update.cjs');

assert.equal(isAllowedPath('index.html'), true);
assert.equal(isAllowedPath('sw.js'), true);
assert.equal(isAllowedPath('src/aegis.js'), true);
assert.equal(isAllowedPath('.github/workflows/chatgpt-update.yml'), false);
assert.equal(isAllowedPath('tests/run-all.cjs'), false);
assert.equal(isAllowedPath('src/../README.md'), false);

const validPatch = [
  'diff --git a/src/new.js b/src/new.js',
  'new file mode 100644',
  'index 0000000..1f2e3d4',
  '--- /dev/null',
  '+++ b/src/new.js',
  '@@ -0,0 +1 @@',
  '+console.log("ok");',
  ''
].join('\n');
assert.deepEqual(validatePatch(validPatch), ['src/new.js']);

assert.throws(
  () => validatePatch(validPatch.replaceAll('src/new.js', 'tests/new.js')),
  /not allowed/
);
assert.throws(
  () => validatePatch(validPatch.replaceAll('src/new.js', 'src\/..\/README.md')),
  /not allowed/
);
assert.throws(
  () => validatePatch(validPatch.replace('new file mode 100644', 'rename from src/old.js')),
  /Renames/
);
assert.throws(() => validatePatch(''), /empty or invalid patch/);

console.log('PASS: ChatGPT updater limits generated patches to supported game source paths.');
