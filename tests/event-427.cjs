// The B-Day event (4.27): its parts one after the other, the shells, the gun, who wins, the last fight and the prize.
const fs = require('fs'), assert = require('assert/strict'), vm = require('vm'), root = __dirname + '/..', read = f => fs.readFileSync(root + '/' + f, 'utf8');
const js = read('src/aegis-2.4.6.js'), net = read('src/hof-net-1.0.js');
const i = js.indexOf("modules['event427.js']="), E = vm.runInNewContext('const modules={};' + js.slice(i, js.indexOf('\n})();', i) + 6) + ";modules['event427.js']"), { TIME, SHELL } = E;
const plain = x => JSON.parse(JSON.stringify(x)), P = o => ({ flying: 0, points: [0, 0], held: [0, 0], on: [0, 0], alive: [], near: [], human: true, ...o });
// Runs from `now` for `s` seconds or until the part changes; `o` may follow the clock.
const run = (S, now, s, o, fps = 10) => { const p = S.p, end = now + s; while (now < end && S.p === p) { now += 1 / fps; E.step(S, now, 1 / fps, P(typeof o === 'function' ? o(now) : o)); } return now; };

// Planes: to the end of their time, or as soon as the sky has been empty for a moment, never in the first minute.
{ const S = E.create(); let t = run(S, 0, 999, { flying: 3 }); assert(S.p === 1 && Math.abs(t - TIME.air) < .2); const Q = E.create(); t = run(Q, 0, 999, { flying: 0 }); assert(Q.p === 1 && Math.abs(t - TIME.quiet) < .3); const R = E.create(); t = run(R, 0, 999, n => ({ flying: n < 100 ? 2 : 0 })); assert(R.p === 1 && t > 104 && t < 106); assert(!('quiet' in R)); }
const at = p => { const S = E.create(); let t = 240; S.p = p; S.at = t; S.end = t + 180; return [S, t]; };
// Town: two points held give twice the shells, no more than fit, the same at any frame rate.
{ const go = fps => { const S = E.create(); let t = run(S, 0, 999, { flying: 1 }, fps); t = run(S, t, 999, { held: [2, 1] }, fps); return [S, t]; }, [S, t] = go(10), [Q] = go(60); assert(S.p === 2 && Math.abs(t - TIME.air - TIME.town) < .4); assert(S.sh[0] === SHELL.max && Math.abs(S.sh[1] - 7) < .1, S.sh + ''); assert(Math.abs(S.sh[1] - Q.sh[1]) < .1); }
// Gun: with shells it is loaded in half a minute or so, without much slower; both there: nothing moves.
{ let [S, t] = at(2); S.sh = [8, 0]; const a = run(S, t, 36.3, { on: [1, 0] }) - t; assert(S.own === 0 && S.cd > 19 && Math.abs(S.sh[0] - 2) < .1, [a, S.own, S.cd, S.sh].join()); [S, t] = at(2); run(S, t, 36.3, { on: [0, 1] }); assert(S.own === -1 && S.ld[1] > 2 && S.ld[1] < 3); [S, t] = at(2); S.sh = [9, 9]; run(S, t, 60, { on: [1, 1] }); assert.deepEqual(plain(S.ld), [0, 0]); }
// The countdown waits while an enemy stands there, and an enemy alone stops it and costs two shells.
{ let [S, t] = at(2); S.sh = [6, 0]; t = run(S, t, 37, { on: [1, 0] }); const cd = S.cd; t = run(S, t, 8, { on: [1, 1] }); assert(Math.abs(S.cd - cd) < .01); t = run(S, t, 2.5, { on: [0, 1] }); assert(S.own === 0); t = run(S, t, 1, { on: [0, 1] }); assert(S.own === -1 && S.ld[0] === 4 && !S.cd);
  t = run(S, t, 28.3, { on: [1, 0] }); assert.equal(S.own, 0); const b = t; t = run(S, t, 99, { on: [0, 0] }); assert(S.p === 3 && S.win === 0 && Math.abs(t - b - SHELL.count) < .5, 'fires by itself'); }
// Time over: more loaded wins, then more points, then more shells; a running countdown gets a little longer.
for (const [ld, points, sh, win] of [[[1, 3], [50, 0], [9, 0], 1], [[2, 2], [3, 9], [0, 0], 1], [[0, 0], [4, 4], [3, 1], 0], [[0, 0], [0, 0], [0, 0], 0]]) { const [S, t] = at(2); Object.assign(S, { ld, sh }); run(S, t, 999, { points }); assert.deepEqual([S.p, S.win], [3, win]); }
{ const [S, t] = at(2); S.own = 1; S.ld = [0, 6]; S.cd = 190; const e = run(S, t, 999, {}); assert(S.p === 3 && S.win === 1 && Math.abs(e - t - 190) < .5); const [Q] = at(2); Q.own = 1; Q.ld = [0, 6]; Q.cd = 20; const f = run(Q, t, 999, { on: [1, 1] }); assert(Q.win === 1 && f - t < 180 + TIME.late + .5, 'never endless'); }
// The films, then the winners alone; nobody is hurt in a film, and afterwards only winners hurt each other.
const last = ids => { const [S, t0] = at(2); S.win = 1; S.p = 3; S.at = t0; S.end = t0 + TIME.strike; let t = run(S, t0, 99, {}); assert(S.p === 4 && !E.fair(S, 0, 1)); t = run(S, t, 99, { alive: ids }); assert(S.p === 5); assert.deepEqual(plain(S.who), ids); return [S, t]; };
{ const [S] = last(['a', 'b', 'c']); assert(E.fair(S, 1, 1) && !E.fair(S, 0, 1) && !E.fair(S, 1, 0) && !E.fair(S, 0, 0)); S.p = 1; assert(E.fair(S, 0, 1) && !E.fair(S, 0, 0)); }
// The prize: five seconds alone beside it; with somebody else there it waits, whoever leaves starts again; then it must be kept.
{ let [S, t] = last(['a', 'b', 'c']); const all = ['a', 'b', 'c']; t = run(S, t, 4, { alive: all, near: ['a'] }); t = run(S, t, 3, { alive: all, near: ['a'] }); const tk = S.tk; assert(S.take === 'a' && tk > 2); t = run(S, t, 5, { alive: all, near: ['a', 'b'] }); assert.equal(S.tk, tk); t = run(S, t, .3, { alive: all }); assert.equal(S.tk, 0);
  t = run(S, t, 5.2, { alive: all, near: ['b'] }); assert.equal(S.got, 'b'); t = run(S, t, 5, { alive: ['a', 'c'] }); assert(S.got === '' && S.p === 5, 'dropped with its owner'); t = run(S, t, 5.2, { alive: ['a', 'c'], near: ['c'] }); const g = t; t = run(S, t, 99, { alive: ['a', 'c'] }); assert(S.p === 6 && S.got === 'c' && Math.abs(t - g - TIME.keep) < .5); }
{ let [S, t] = last(['a', 'b']); t = run(S, t, 2, { alive: ['a'] }); assert.equal(S.p, 5, 'a moment for everybody to come back'); run(S, t, 9, { alive: ['a'] }); assert(S.p === 6 && S.got === 'a', 'the last one alive'); }
{ let [S, t] = last(['a', 'b', 'c']); const e = run(S, t, 999, { alive: ['b', 'c'] }); assert(S.got === 'b' && Math.abs(e - t - TIME.last) < .5, 'the nearest when time is up'); [S, t] = last(['a', 'b', 'c']); const f = run(S, t, 999, { alive: ['b', 'c'], human: false }); assert(f - t < TIME.grace + TIME.lone + .5, 'no long wait for bots'); [S, t] = last(['x']); run(S, t, 99, { alive: ['x'] }); assert(S.p === 6 && S.got === 'x', 'a team of one'); [S, t] = last([]); run(S, t, 99, {}); assert(S.p === 6 && S.got === ''); }
// The state goes over the network, small, and nobody glows red.
{ const S = last(['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd', 'eeeeeeee'])[0]; S.tk = 1.23456; const m = E.pack(S); assert(JSON.stringify(m).length < 260 && m.tk === 1.23 && S.tk === 1.23456); for (const [r, g, b] of E.GLOW) assert(r < .2 || g > .6 || b > .6); assert.equal(new Set(plain(S.who).map(id => E.glow(S, id).join())).size, 5); }
// The whole event fits into the match, in the game and online.
{ const M = vm.runInNewContext(js.slice(js.indexOf('const MATCH_MODES='), js.indexOf('let selectedLobbyMode')) + ';MATCH_MODES'), whole = TIME.air + TIME.town + TIME.gun + TIME.late + TIME.strike + TIME.hole + TIME.last; assert(M.assault.seconds >= whole && M.assault.seconds < whole + 60, whole + ''); assert(net.includes(`assault: [${M.assault.seconds}, 999]`)); }
// Online: the side that wins the strike is ahead, the winners live once more (the host too, whose own game is a step ahead of its room), and nobody comes back.
{ let e = null; const g = { event: () => e, fair: (a, b) => e.p === 5 || (e.p < 3 && a !== b) };
  const Host = vm.runInNewContext(net.slice(net.indexOf('const PROTO ='), net.indexOf("  // ------------------------------------------------------------------ client")) + ';Host', { window: { hofGame: g }, performance, Math, Map, Object, setTimeout: () => 0, clearInterval() {}, setInterval: () => 0, game: () => g, me: {}, rid: () => 'x', localStorage: { getItem: () => null } });
  const h = Object.create(Host.prototype), mk = (pid, team) => ({ pid, team, hp: 100, ar: 0, alive: true, k: 0, d: 0, hits: [], frags: 0, fragAt: -9e9, st: { x: 0, y: 0, z: 0, f: 0 }, peer: { open: true, send() {} } }), a = mk('a', 'A'), b = mk('b', 'A'), c = mk('c', 'B');
  Object.assign(h, { players: new Map([a, b, c].map(p => [p.pid, p])), seats: new Map(), cfg: { mode: 'assault', score: 999, seconds: 999 }, state: 'match', score: { A: 3, B: 30 }, t0: 0, hostPid: 'a' }); h.finish = () => { h.state = 'done'; };
  e = { p: 2, own: 0, take: '', got: '', win: -1, who: [] }; h.event(0); h.hit(a, { v: 'b', d: 50 }); assert.equal(b.hp, 100, 'not the own side');
  e = { ...e, p: 3, win: 0 }; h.event(0); assert(h.score.A > h.score.B, 'the strike decides'); h.hit(a, { v: 'c', d: 50 }); assert.equal(c.hp, 100, 'nobody is hurt in a film');
  const was = { ...h.score }; e = { ...e, p: 5, who: ['a', 'b'] }; h.message?.(a, { t: 'spawn' }); h.event(0); assert(a.alive && b.alive && !c.alive, 'only the winners'); h.hit(c, { v: 'a', d: 50 }); assert.equal(a.hp, 100);
  for (const p of [a, b]) p.ar = 0; h.hit(a, { v: 'b', d: 120 }); assert(!b.alive && a.k === 1 && h.score.A === was.A, 'one life, and the score stays'); assert.equal(h.event(0), false); e = { ...e, p: 6, got: 'a' }; assert.equal(h.event(0), true, 'over'); }

// The prize: the gun for good against people, then its parts, then coins; only coins against bots; the wheel does not get dearer by it.
{ const m = new Map(), w = require('../src/hof-wallet-1.0.js').create({ getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }), id = 'venomous_hole', won = people => w.prize(id, people), cost = w.cost('venom');
  assert.deepEqual(won(false), { coins: 100 }); assert(!w.owns(id)); assert.deepEqual(won(true), { gun: true }); assert(w.owns(id)); assert.equal(w.cost('venom'), cost);
  assert.deepEqual([won(true), won(true)], [{ part: true }, { part: true }]); assert.equal(w.cost('venom'), cost); assert.deepEqual(won(true), { coins: 500 }); assert.equal(w.balance(), 600); }
console.log('PASS the B-Day event');
