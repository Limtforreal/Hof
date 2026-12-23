// The simple menus (hof-ui-2.5.0) drive the game's real controls: every control they name must exist, and every label needs Arabic.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), vm = require('vm');
const root = path.resolve(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), ui = read('src/hof-ui-2.5.0.js'), game = read('src/aegis-2.4.6.js'), edit = read('src/hof-hudedit-1.0.js');
let n = 0;

// Settings: segmented buttons only offer values the real <select> has; sliders sit on real range inputs.
for (const [, id, obj] of ui.matchAll(/seg\('(\w+)', (\{[^}]*\}|OFF_ON)/g)) {
  if (id === 'hudStats') { assert(edit.includes('id="hudStats"') || edit.includes("id = 'hudStats'"), id); n++; continue; }
  const m = html.match(new RegExp('<select[^>]*id="' + id + '"[^>]*>(.*?)</select>', 's'));
  assert(m, 'select ' + id);
  const have = [...m[1].matchAll(/<option([^>]*)>([^<]*)/g)].map((o) => (o[1].match(/value="([^"]*)"/) || [0, o[2]])[1]);
  for (const v of obj === 'OFF_ON' ? ['off', 'on'] : [...obj.matchAll(/(\w+):/g)].map((k) => k[1])) { assert(have.includes(v), `${id} has no value ${v} (${have})`); n++; }
}
for (const [, id] of ui.matchAll(/slide\('(\w+)'/g)) { assert(new RegExp('<input[^>]*id="' + id + '"').test(html), 'slider ' + id); n++; }
for (const id of ['deploy', 'exit', 'resume', 'summary', 'pauseTitle', 'weapon', 'camo', 'gfxApply', 'gfxReset']) { assert(html.includes(`id="${id}"`), id); n++; }

// Pause and result screens read the match through one hook.
const hook = game.match(/ match:\(\)=>\(\{([^}]*)\}\)/); assert(hook, 'hofGame.match');
for (const k of new Set([...ui.matchAll(/\bm\.(\w+)/g)].map((m) => m[1]).filter((k) => ['kills', 'deaths', 'heads', 'blue', 'red', 'xp', 'coins', 'over', 'online'].includes(k)))) { assert(new RegExp('\\b' + k + '\\b').test(hook[1]), 'match().' + k); n++; }
assert(/observe\(el\('pauseTitle'\), \{ childList: true \}\)/.test(ui), 'a match that ends behind an open pause menu still shows its result'); n++;

// Settings opened over a paused match and closed again: the lobby under it must not still show them after leaving.
{
  const at = ui.indexOf('function show(v)'), src = ui.slice(at, ui.indexOf('function onClick(e)', at)), body = { dataset: { hs: 'play' } };
  const sections = ['play', 'weapon', 'settings'].map((v) => ({ dataset: { v }, hidden: v !== 'play' }));
  const { show, back } = new Function('document', 'root', 'playing', `let view='play',before='play',mine=false,cls='',weapons=[];const $=()=>null,el=()=>null,TAB={},PARENT={},buildSettings=()=>{},drawStrip=()=>{},refresh=()=>{};${src};return{show,back}`)(
    { body }, { querySelectorAll: (q) => (q === 'section' ? sections : []) }, () => true);
  show('settings'); assert(!sections[2].hidden); assert(back());
  assert.deepEqual(sections.filter((s) => !s.hidden).map((s) => s.dataset.v), ['play'], 'closing settings in a match leaves them open in the lobby'); assert.equal(body.dataset.hs, 'play'); n++;
}

// Arabic for every settings row and page name.
const sandbox = { localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
sandbox.window = sandbox; vm.runInNewContext(read('src/hof-i18n-1.0.js'), sandbox);
const words = [...ui.matchAll(/(?:row|head|button)\('([^']+)'/g)].map((m) => m[1]);
assert(words.length > 25);
for (const w of words) { assert(/FSR/.test(w) || sandbox.hofI18n.translate(w), 'no Arabic for: ' + w); n++; }

console.log('ui-simple-329: ' + n + ' checks passed');
