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
assert.deepStrictEqual(game.match(/[\w.$]*addEventListener\(\w*'?\w*/g), ['target.addEventListener(type', "canvas.addEventListener('webglcontextrestored"]);

// dispose352(): everything goes, the crash mark is cleared first, and it is the old run's last word.
const at = game.indexOf('function dispose352()'), body = game.slice(at, game.indexOf('\n', at)), log = [];
const box = { playing: true, ready: true, gone352: false, deploying: false, loadSerial: 1, lobbyStageWeaponRevision: 1, off352: [() => log.push('off'), () => log.push('off')],
  exit() { log.push('exit'); box.playing = false; }, leave328: () => log.push('mark'), combatAudio: { close: () => log.push('audio') }, engine: { dispose: () => log.push('engine') },
  document: { body: { classList: { remove: () => log.push('class') } } }, window: { hofGame: {} } };
vm.runInNewContext(body + ';dispose352();', box);
assert.deepStrictEqual(log, ['exit', 'mark', 'off', 'off', 'audio', 'engine', 'class']);
assert(box.gone352 && box.deploying && !box.ready && box.off352.length === 0 && box.window.hofGame === null && box.loadSerial === 2);

// The page is only reloaded when starting again in place failed.
assert(/hofRestarting \|\|= restart\(o\)\.catch\(\(e\) => \{[^}]*location\.reload\(\); \}\)/.test(gate));
assert(gate.indexOf('window.hofGame.dispose();') < gate.indexOf('old.replaceWith(next)'), 'the old graphics go before the new ones load');
console.log('restart in the same page: PASS');
