// Another operator in the lobby: same place, size and stance as the first, and the gun stays in the hands.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8');
const cut = (from, to) => { const a = game.indexOf(from), b = game.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return game.slice(a, b); };
const src = cut('async function loadLobbyStageContainer', "listen(window,'hof:wallet'");
assert.doesNotMatch(cut('function frameLobbyOperator', 'function hofSyncStage'), /scaling|position\.set/, 'the place and size are set when an operator is made, not later');

async function swap({ held, wanted }) {
  const log = [], files = {}, root = () => ({ dispose() { log.push('old root gone'); }, setEnabled() {} });
  const holder = { parent: 'old root' }, gun = held && { signature: held, holder };
  const was = { operator: '', groups: [], model: { a: { skeletons: [] } }, shadow: { dispose() {} }, root: root(), weapon: gun };
  const box = { lobbyStageFiles373: new Map(), lobbyStageContainers: [], lobbyStageActors: [was], lobbySceneReady: true, lobbyStageWeaponSignature: wanted, lobbyScene: {}, LOBBY_OPERATOR327: 'hof_operator_v327.glb',
    OPERATOR_SKINS320: { reaper: { model: 'reaper' } }, operatorSkinId320: () => 'reaper', operatorFile373: () => 'assets/reaper.glb', skinOperator320() {}, optimizeSkin224() {}, engine: { getCaps() {} }, document: { baseURI: 'http://x/' }, URL, console, Map,
    B: { SceneLoader: { LoadAssetContainerAsync: async (_, f) => (files[f] = { animationGroups: [{ playing: true, stop() { this.playing = false; } }, { stop() {} }] }) } },
    instantiateLobbyStageActor(c) { assert.equal(c.animationGroups[0].playing, false, "the file's own nodes stay in the rest pose"); const a = { operator: 'reaper', root: root(), shadow: {}, weapon: null }; box.lobbyStageActors.push(a); return a; },
    releaseLobbyStageWeapons240() { log.push('released'); was.weapon = null; }, castShadow376: (a) => log.push(a.weapon ? 'shadow with gun' : 'shadow'), hofShowcaseActive: () => true, frameLobbyOperator() {}, requestLobbyEquipment: () => log.push('asked') };
  await vm.runInNewContext(`${src};dressLobby373()`, box);
  return { log, gun, holder, now: box.lobbyStageActors };
}
(async () => {
  let r = await swap({ held: 'ak', wanted: 'ak' });
  assert.equal(r.now.length, 1); assert.equal(r.now[0].weapon, r.gun); assert.equal(r.holder.parent, r.now[0].root); assert.deepEqual(r.log, ['old root gone', 'shadow with gun', 'asked']);
  r = await swap({ held: 'ak', wanted: 'mp5' }); assert.deepEqual(r.log, ['released', 'old root gone', 'asked'], 'a gun still on its way is asked for again'); assert.equal(r.now[0].weapon, null);
  r = await swap({ held: '', wanted: '' }); assert.equal(r.log[0], 'released');
  console.log('lobby-swap-380 ok');
})().catch((e) => { console.error(e); process.exit(1); });
