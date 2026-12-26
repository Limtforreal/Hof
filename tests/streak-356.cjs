// 3.56: kill streaks: counted for everyone in the one path all kills take, cleared by death, with words in both languages.
const fs = require('fs'), assert = require('assert'), vm = require('vm'), root = __dirname + '/..';
const js = fs.readFileSync(root + '/src/aegis-2.4.6.js', 'utf8'), html = fs.readFileSync(root + '/index.html', 'utf8');
const from = js.indexOf('const STREAKS356='), code = js.slice(from, js.indexOf('function addKillFeed(', from));
assert(from > 0, 'streak code present');
const el = { classList: { toggle() {} }, value: 'on' }, kids = [], host = { children: kids, append: (e) => kids.push(e), get lastChild() { return { remove: () => kids.pop() }; } }, svg = () => ({ setAttribute() {}, append() {} }), body = { classList: { contains: () => body.ar } };
const g = vm.runInNewContext('let hurtAt233=0;const earn357=()=>{};const matchRules={};const frags342={left:0},frag342={PER_LIFE:2},playerCallsign={name:"YOU"};' + code + ';({playerCallsign,countStreak356,streakWord356,say356,state:()=>streak356,hasPerk356,STREAKS356,matchRules,frags342,hurtAt:(v)=>v==null?hurtAt233:(hurtAt233=v)})', { document: { body, createElementNS: svg }, $: (id) => id === 'perks356' ? host : el });
const me = g.playerCallsign, bot = { name: 'B' }, foe = { name: 'F' };
g.countStreak356(me, foe); assert(el.hidden, 'one kill shows no counter');
for (let i = 0; i < 4; i++) g.countStreak356(me, foe);
assert.equal(me.streak356, 5); assert.equal(el.textContent, '×5'); assert(!el.hidden);
for (let i = 0; i < 3; i++) g.countStreak356(bot, foe);
g.countStreak356(me, bot); assert.equal(bot.streak356, 0, 'death clears a bot too'); assert.equal(g.state().ended, 3, 'the player ended a streak of 3');
g.countStreak356(foe, me); assert.equal(me.streak356, 0); assert(el.hidden); assert.equal(g.state().ended, 6, "the player's own streak ended at 6"); assert.equal(g.state().best, 6);
g.countStreak356(me, me); assert.equal(me.streak356, 0, 'your own grenade is no kill'); assert.equal(g.state().ended, 0);
g.countStreak356(undefined, bot); assert.equal(bot.streak356, 0, 'a death without a known killer still counts as a death');
assert.deepEqual([1, 2, 3, 4, 5, 7, 10, 15, 16, 20].map(n => !!g.streakWord356(n)), [false, false, true, false, true, true, true, true, false, true]);
assert.equal(g.streakWord356(5), 'UNSTOPPABLE'); assert.equal(g.say356('KILLED BY'), 'KILLED BY');
// Perks: only in a mode that has them, and the normal one does not.
const run = n => { me.streak356 = n - 1; g.hurtAt(50); g.frags342.left = 0; g.countStreak356(me, foe); };
run(15); assert(!g.STREAKS356.some(t => g.hasPerk356(t[3])) && !kids.length && g.hurtAt() === 50 && g.frags342.left === 0, 'no perks in a normal match');
assert.deepEqual(js.slice(js.indexOf('const MATCH_MODES='), js.indexOf('let selectedLobbyMode')).split('\n').filter(l => /perks:true/.test(l)).map(l => l.match(/id:'(\w+)'/)[1]), ['rush'], 'perks belong to Streak Rush alone');
// With them: one at each step, kept until death.
g.matchRules.perks = true;
for (const [n, perks] of [[2, []], [3, ['hands']], [5, ['hands', 'radar']], [7, ['hands', 'radar', 'wind']], [10, ['hands', 'radar', 'wind', 'runner']], [15, ['hands', 'radar', 'wind', 'runner', 'resupply']]]) {
  run(n); assert.equal(g.STREAKS356.map(t => t[3]).filter(g.hasPerk356).join(), perks.join(), 'perks at ' + n); assert.equal(kids.length, perks.length, 'icons at ' + n);
  assert.equal(g.hurtAt() < 0, n >= 7, 'a kill starts the healing'); assert.equal(g.frags342.left, n >= 15 ? 1 : 0, 'a kill gives a grenade');
}
g.countStreak356(foe, me); assert(!g.hasPerk356('hands') && !kids.length, 'death takes them all');
for (const t of g.STREAKS356) assert.equal(t.length, 9, 'step ' + t[0] + ' has both languages and an icon');
assert(js.includes("reloading-=dt*(hasPerk356('hands')?1.4:1)") && js.includes("tireless:hasPerk356('runner')") && js.includes("||hasPerk356('radar')"), 'perks reach the game');
// The host heals and counts grenades itself: same steps as the game.
const net = fs.readFileSync(root + '/src/hof-net-1.0.js', 'utf8'), at = id => g.STREAKS356.find(t => t[3] === id)[0];
assert(net.includes(`WIND_AT = ${at('wind')}, RESUPPLY_AT = ${at('resupply')};`), 'host and game agree');
body.ar = true; for (const n of [3, 5, 7, 10, 15]) assert(/[\u0600-\u06ff]/.test(g.streakWord356(n)), 'Arabic word for ' + n);
assert.equal(g.say356('Dagger-9'), 'Dagger-9', 'names stay as they are');
assert(js.includes('if(victim)countStreak356(attacker,victim);'), 'every kill feed line counts');
assert(/function resetKillUI\(\)\{[^}]*for\(const p of \[playerCallsign,\.\.\.bots\]\)p\.streak356=p\.tally368=p\.rung=0/.test(js), 'a new match starts from zero');
assert(html.includes('id="streak356"'), 'counter in the HUD');
console.log('Kill streaks (3.56): PASS');
