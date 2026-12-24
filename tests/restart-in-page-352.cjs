// A new quality or map must start the game again inside the same page. Reloading the page closed the game in front of the
// player, and an address left over from an online match took them online again after every reload.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const game = read('aegis-2.4.6.js'), ui = read('hof-ui-2.5.0.js'), net = read('hof-net-1.0.js'), gate = read('hof-gate-1.0.js');
const count = (s, r) => (s.match(r) || []).length;

// The only page reload left in the game is the button on its own error screen.
assert.strictEqual(count(game, /location\.(reload|replace|assign)|location\.href *=[^=]/g), 1, 'the runtime reloads the page');
assert(/function showEngineError.*\.onclick=\(\)=>location\.reload\(\)/.test(game));
assert(!/location\.(reload|replace|assign)|location\.href *=[^=]/.test(net), 'an online match on the other map reloads the page');
assert(!/location\.(reload|replace|assign)/.test(ui), 'the menus reload the page');
assert(!/searchParams\.set\('(join|lanjoin|pub|map)'/.test(net), 'the online match is written into the address');

// A listener that dispose352() cannot take off would keep the old game in memory and answer every tap twice.
assert.deepStrictEqual(game.match(/[\w.$]*addEventListener(\?\.)?\(\w*'?\w*/g), ['target.addEventListener(type', "canvas.addEventListener('webglcontextrestored"]);

// dispose352(): everything goes, the crash mark is cleared first, and it is the old run's last word.
const at = game.indexOf('function dispose352(quiet'), body = game.slice(at, game.indexOf('\n', at)), log = [];
const box = { playing: true, ready: true, gone352: false, deploying: false, loadSerial: 1, lobbyStageWeaponRevision: 1, off352: [() => log.push('off'), () => log.push('off')],
  exit() { log.push('exit'); box.playing = false; }, leave328: () => log.push('mark'), combatAudio: { close: () => log.push('audio') }, engine: { dispose: () => log.push('engine') },
  document: { body: { classList: { remove: () => log.push('class') } } }, window: { hofGame: {} } };
vm.runInNewContext(body + ';dispose352();', box);
assert.deepStrictEqual(log, ['exit', 'mark', 'off', 'off', 'audio', 'engine', 'class']);
assert(box.gone352 && box.deploying && !box.ready && box.off352.length === 0 && box.window.hofGame === null && box.loadSerial === 2);

// The menus stay up: no loading screen for a choice made there, and the last picture stays until the new operator is drawn.
assert(/function restart352\(\)\{readLoadout\(\);window\.hofRestart\(\);\}/.test(game));
assert(ui.includes('window.hofRestart({ map: id });') && ui.includes('id !== currentMap().id'), 'a map tapped while another is loading still counts');
assert(gate.indexOf('window.hofGame.dispose(') < gate.indexOf('old.replaceWith(next)'), 'the old graphics go before the new ones load');

// Another menu may be open when the operator is ready: the hidden operator still counts, or the stage stays empty for good.
const from353 = game.indexOf('const visibleMeshCount='), counted = game.slice(from353, game.indexOf(';', from353) + 1);
const mesh = (own) => ({ getTotalVertices: () => 9, isEnabled: (ancestors = true) => own && !ancestors });
assert.strictEqual(vm.runInNewContext(counted + 'visibleMeshCount', { actor: { meshes: [mesh(true), mesh(false)] } }), 1);

// Three quick choices: one restart at a time, and the last choice wins. The page is only reloaded when a restart failed.
(async () => {
  const from = gate.indexOf('let again = null;'), code = gate.slice(from, gate.indexOf('async function restart('));
  const run = (restart) => {
    const w = { reloads: 0, saved: '' };
    vm.runInNewContext(code, { window: w, restart: (o) => restart(o, w), set: (_, v) => { w.saved = v; }, URL, console: { warn() {} },
      location: { href: 'https://hof.test/?map=endgame', reload() { w.reloads++; } }, history: { replaceState(_, __, u) { w.url = String(u); } } });
    return w;
  };
  const built = []; let busy = 0;
  const w = run(async (o, me) => { assert.strictEqual(++busy, 1, 'two restarts at once'); built.push(me.saved); await new Promise((r) => setTimeout(r, 5)); busy--; });
  const first = w.hofRestart({ map: 'harbor' }); w.hofRestart({ map: 'endgame' }); w.hofRestart({ map: 'harbor' });
  await first; await null;
  assert.deepStrictEqual(built, ['harbor', 'harbor']);
  assert(w.hofRestarting === null && w.reloads === 0 && !w.url.includes('map='));
  const bad = run(async () => { throw new Error('no'); }); await bad.hofRestart(); assert.strictEqual(bad.reloads, 1);
  console.log('restart in the same page: PASS');
})();
