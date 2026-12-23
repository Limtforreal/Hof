// Resolves the files the live game actually loads, straight from index.html and sw.js,
// so tests follow the current build instead of hard-coding a release number.
// When an update swaps the runtime or lobby stylesheet, tests pick it up automatically.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

function pick(re, what) {
  const m = html.match(re);
  if (!m) throw new Error(`current-build: could not find the ${what} in index.html`);
  return m;
}

// The main runtime is the script with the boot-failure handler.
const runtime = pick(/src="src\/(aegis-\d+\.\d+\.\d+\.js)\?v=(\d+)"/, 'main runtime script');
const lobbyCss = pick(/href="src\/(aegis-lobby-\d+\.\d+\.\d+\.css)\?v=(\d+)"/, 'lobby stylesheet');
const persistence = pick(/src="src\/(aegis-persistence-\d+\.js)\?v=(\d+)"/, 'persistence bootstrap');
const shell = sw.match(/const SHELL_CACHE = '(aegis-shell-v\d+)'/);
if (!shell) throw new Error('current-build: SHELL_CACHE not found in sw.js');

// Source of top-level declarations (function/const/let) from a runtime, by name, so a
// test sandbox can include current helper code instead of a stale hand-written stub.
const STARTS = /^(?:async function |function |const |let |var |class |\/\/|\/\*|[A-Za-z_$][\w$.]*\s*[=(])/m;
function decls(src, names) {
  return names.map((name) => {
    const esc = name.replace(/[$]/g, '\\$');
    const m = new RegExp(`^(?:async function|function|const|let|var|class)\\s+${esc}\\b`, 'm').exec(src);
    if (!m) throw new Error(`current-build: declaration ${name} not found in runtime`);
    const rest = src.slice(m.index + m[0].length);
    const next = STARTS.exec(rest);
    return src.slice(m.index, m.index + m[0].length + (next ? next.index : rest.length)).trimEnd();
  }).join('\n') + '\n';
}

// One module of the shipping runtime, so a test checks the code players run.
let shipped;
function ship(name) {
  if (!shipped) {
    const src = fs.readFileSync(path.join(root, 'src', runtime[1]), 'utf8');
    shipped = new Function('const modules={};' + src.slice(src.indexOf("modules['"), src.indexOf("modules['main.js']=")) + '\nreturn modules;')();
  }
  if (!shipped[name]) throw new Error(`current-build: module ${name} not in the runtime`);
  return shipped[name];
}

module.exports = {
  decls,
  ship,
  root,
  runtimeFile: runtime[1],                       // e.g. aegis-2.4.6.js
  runtimeRef: `${runtime[1]}?v=${runtime[2]}`,   // e.g. aegis-2.4.6.js?v=246
  lobbyCssFile: lobbyCss[1],
  lobbyCssRef: `${lobbyCss[1]}?v=${lobbyCss[2]}`,
  persistenceFile: persistence[1],
  persistenceRef: `${persistence[1]}?v=${persistence[2]}`,
  shellCache: shell[1],                          // e.g. aegis-shell-v258
};
