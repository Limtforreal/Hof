/* HOF wallet 1.0: coins and lucky wheels.
 *
 * Coins are earned in matches and spent on lucky-wheel spins.
 *   Online   kill 10 · headshot +5 · win 100 · finished match 30
 *   Offline  kill 2  · headshot +1 · win 20  · finished match 5, at most 60 a match
 * A wheel holds a fixed set of prizes. Every spin wins one prize that is still on
 * the wheel, so nothing repeats and the last spin always gives what is left; the
 * price goes up with each spin. Coin prizes go straight back into the balance.
 *
 * Some weapons grow (LEVELS): each upgrade part won on their wheel opens the next level.
 * Their wheels also hold looks for the attachments ('kit' prizes, one for scopes, one for the rest). A look belongs to
 * the weapon: every attachment fitted on it wears the look by itself, the gunsmith stays as it is.
 *
 * Saved in localStorage (hof.wallet.v1) and synced by hof-cloud: earned and spent
 * totals only go up, owned items and wheel results are unions, so merging two
 * devices never loses anything.
 */
(function (root) {
  'use strict';
  const KEY = 'hof.wallet.v1';
  const RATES = {
    online: { kill: 10, head: 5, win: 100, finish: 30, cap: Infinity },
    offline: { kill: 2, head: 1, win: 20, finish: 5, cap: 60 }
  };
  // `on`: the only weapon a camo prize fits; without it the camo goes on every weapon.
  const WHEELS = {
    astral: {
      id: 'astral', name: 'ASTRAL WHEEL', weapon: 'a5_astral',
      // 21,500 for all eight spins, 1,500 of it comes back as coins: the gun with its camo, both upgrade parts and both attachment looks costs 20,000.
      costs: [500, 900, 1400, 2100, 2900, 3800, 4700, 5200],
      prizes: [
        { id: 'w:a5_astral', type: 'weapon', ref: 'a5_astral', label: 'A5 ASTRAL', tier: 'jackpot', weight: 1 },
        { id: 'c:500', type: 'coins', amount: 500, label: '500 COINS', tier: 'common', weight: 40 },
        { id: 'p:a5_astral:1', type: 'part', ref: 'p:a5_astral:1', on: 'a5_astral', label: 'ASTRAL CORE', tier: 'epic', weight: 10 },
        { id: 'k:a5_astral:optic', type: 'kit', ref: 'k:a5_astral:optic', on: 'a5_astral', label: 'ASTRAL SCOPES', tier: 'legendary', weight: 11 },
        { id: 's:astral', type: 'camo', ref: 'astral', on: 'a5_astral', label: 'ASTRAL', tier: 'legendary', weight: 12 },
        { id: 'c:1000', type: 'coins', amount: 1000, label: '1000 COINS', tier: 'rare', weight: 27 },
        { id: 'k:a5_astral:parts', type: 'kit', ref: 'k:a5_astral:parts', on: 'a5_astral', label: 'ASTRAL ATTACHMENTS', tier: 'legendary', weight: 11 },
        { id: 'p:a5_astral:2', type: 'part', ref: 'p:a5_astral:2', on: 'a5_astral', label: 'ASTRAL CORE', tier: 'epic', weight: 10 }
      ]
    },
    hell: {
      id: 'hell', name: 'HELL WHEEL', weapon: 'hellrider',
      // 23,000 for all eight spins, 3,000 of it comes back as coins: the gun with both upgrade parts and both attachment looks costs 20,000.
      costs: [500, 900, 1500, 2200, 3100, 4100, 5100, 5600],
      prizes: [
        { id: 'w:hellrider', type: 'weapon', ref: 'hellrider', label: 'HELLRIDER', tier: 'jackpot', weight: 1 },
        { id: 'c:500', type: 'coins', amount: 500, label: '500 COINS', tier: 'common', weight: 40 },
        { id: 'p:hellrider:1', type: 'part', ref: 'p:hellrider:1', on: 'hellrider', label: 'HELL CORE', tier: 'epic', weight: 10 },
        { id: 'k:hellrider:optic', type: 'kit', ref: 'k:hellrider:optic', on: 'hellrider', label: 'HELL SCOPES', tier: 'legendary', weight: 11 },
        { id: 'c:1000', type: 'coins', amount: 1000, label: '1000 COINS', tier: 'rare', weight: 27 },
        { id: 'c:1500', type: 'coins', amount: 1500, label: '1500 COINS', tier: 'rare', weight: 12 },
        { id: 'k:hellrider:parts', type: 'kit', ref: 'k:hellrider:parts', on: 'hellrider', label: 'HELL ATTACHMENTS', tier: 'legendary', weight: 11 },
        { id: 'p:hellrider:2', type: 'part', ref: 'p:hellrider:2', on: 'hellrider', label: 'HELL CORE', tier: 'epic', weight: 10 }
      ]
    },
    solstice: {
      id: 'solstice', name: 'SOLSTICE WHEEL', weapon: 'stg_solstice',
      // 23,000 for all eight spins, 3,000 of it comes back as coins: the gun with both upgrade parts and both attachment looks costs 20,000.
      costs: [500, 900, 1500, 2200, 3100, 4100, 5100, 5600],
      prizes: [
        { id: 'w:stg_solstice', type: 'weapon', ref: 'stg_solstice', label: 'STG SOLSTICE', tier: 'jackpot', weight: 1 },
        { id: 'c:500', type: 'coins', amount: 500, label: '500 COINS', tier: 'common', weight: 40 },
        { id: 'p:stg_solstice:1', type: 'part', ref: 'p:stg_solstice:1', on: 'stg_solstice', label: 'GOLD STAR', tier: 'epic', weight: 10 },
        { id: 'k:stg_solstice:optic', type: 'kit', ref: 'k:stg_solstice:optic', on: 'stg_solstice', label: 'SOLSTICE SCOPES', tier: 'legendary', weight: 11 },
        { id: 'c:1000', type: 'coins', amount: 1000, label: '1000 COINS', tier: 'rare', weight: 27 },
        { id: 'c:1500', type: 'coins', amount: 1500, label: '1500 COINS', tier: 'rare', weight: 12 },
        { id: 'k:stg_solstice:parts', type: 'kit', ref: 'k:stg_solstice:parts', on: 'stg_solstice', label: 'SOLSTICE ATTACHMENTS', tier: 'legendary', weight: 11 },
        { id: 'p:stg_solstice:2', type: 'part', ref: 'p:stg_solstice:2', on: 'stg_solstice', label: 'GOLD STAR', tier: 'epic', weight: 10 }
      ]
    },
    venom: {
      id: 'venom', name: 'VENOM WHEEL', weapon: 'venomous_hole',
      // 23,000 for all eight spins, 3,000 of it comes back as coins: the gun with both upgrade parts and both attachment looks costs 20,000.
      costs: [500, 900, 1500, 2200, 3100, 4100, 5100, 5600],
      prizes: [
        { id: 'w:venomous_hole', type: 'weapon', ref: 'venomous_hole', label: 'VENOMOUS HOLE', tier: 'jackpot', weight: 1 },
        { id: 'c:500', type: 'coins', amount: 500, label: '500 COINS', tier: 'common', weight: 40 },
        { id: 'p:venomous_hole:1', type: 'part', ref: 'p:venomous_hole:1', on: 'venomous_hole', label: 'VOID CORE', tier: 'epic', weight: 10 },
        { id: 'k:venomous_hole:optic', type: 'kit', ref: 'k:venomous_hole:optic', on: 'venomous_hole', label: 'VENOM SCOPES', tier: 'legendary', weight: 11 },
        { id: 'c:1000', type: 'coins', amount: 1000, label: '1000 COINS', tier: 'rare', weight: 27 },
        { id: 'c:1500', type: 'coins', amount: 1500, label: '1500 COINS', tier: 'rare', weight: 12 },
        { id: 'k:venomous_hole:parts', type: 'kit', ref: 'k:venomous_hole:parts', on: 'venomous_hole', label: 'VENOM ATTACHMENTS', tier: 'legendary', weight: 11 },
        { id: 'p:venomous_hole:2', type: 'part', ref: 'p:venomous_hole:2', on: 'venomous_hole', label: 'VOID CORE', tier: 'epic', weight: 10 }
      ]
    },
    relic: {
      id: 'relic', name: 'RELIC WHEEL', weapon: 'mp40',
      costs: [60, 120, 200, 300, 450, 650],
      prizes: [
        { id: 'w:mp40', type: 'weapon', ref: 'mp40', label: 'KP-40 RELIC', tier: 'jackpot', weight: 1 },
        { id: 's:relic_crimson', type: 'camo', ref: 'relic_crimson', on: 'mp40', label: 'CRIMSON RELIC', tier: 'legendary', weight: 2 },
        { id: 'c:250', type: 'coins', amount: 250, label: '250 COINS', tier: 'rare', weight: 3 },
        { id: 's:relic_phantom', type: 'camo', ref: 'relic_phantom', on: 'mp40', label: 'PHANTOM RELIC', tier: 'epic', weight: 3 },
        { id: 'c:120', type: 'coins', amount: 120, label: '120 COINS', tier: 'common', weight: 5 },
        { id: 'c:60', type: 'coins', amount: 60, label: '60 COINS', tier: 'common', weight: 6 }
      ]
    }
  };
  // Bundles at a fixed price. 'o:<skin>' is an operator skin; a gun that sits on a wheel counts as won there, so the wheel only
  // has its upgrade parts, looks and coins left (the gun itself starts at level 1 like a won one). `event`: sold only while the
  // Winter Event is on; what was bought stays.
  const PACKS = { reaper: { id: 'reaper', name: 'REAPER', cost: 20000, event: true, gives: ['o:reaper', 'stg_solstice'] } };
  // How many levels a weapon has. Parts are owned as 'p:<weapon>:<n>' and opened levels as 'up:<weapon>:<level>', so merging two devices is the same union as every prize.
  const LEVELS = { a5_astral: 3, hellrider: 3, stg_solstice: 3, venomous_hole: 3 };
  const uint = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
  const ids = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 40) : []);

  function clean(v) {
    const o = v && typeof v === 'object' ? v : {};
    const wh = {};
    if (o.wh && typeof o.wh === 'object') for (const k of Object.keys(o.wh)) if (WHEELS[k]) wh[k] = ids(o.wh[k]);
    return { v: 1, e: uint(o.e), s: uint(o.s), own: ids(o.own), wh };
  }
  function read(storage) { try { return clean(JSON.parse(storage.getItem(KEY) || '{}')); } catch (_) { return clean({}); } }

  // Cloud merge: totals take the larger side, owned items and wheel results are unions.
  function merge(a, b) {
    const A = clean(a), Bv = clean(b), wh = {};
    for (const k of new Set([...Object.keys(A.wh), ...Object.keys(Bv.wh)])) wh[k] = [...new Set([...(A.wh[k] || []), ...(Bv.wh[k] || [])])];
    return { v: 1, e: Math.max(A.e, Bv.e), s: Math.max(A.s, Bv.s), own: [...new Set([...A.own, ...Bv.own])], wh };
  }

  function pick(list, rnd) {
    const total = list.reduce((n, p) => n + p.weight, 0);
    let r = rnd() * total;
    for (const p of list) { r -= p.weight; if (r < 0) return p; }
    return list[list.length - 1];
  }
  function cryptoRandom() {
    try { const a = new Uint32Array(1); root.crypto.getRandomValues(a); return a[0] / 4294967296; } catch (_) { return Math.random(); }
  }

  function create(storage, opts) {
    const o = opts || {};
    const rnd = o.random || cryptoRandom;
    const isOwner = o.owner || (() => false);
    const emit = o.emit || (() => {});
    let data = read(storage), session = 0;
    const save = () => { try { storage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* private mode */ } emit(); };
    const fresh = () => { data = read(storage); return data; };
    const give = (n) => { fresh(); data.e = uint(data.e + n); save(); return n; };
    // Offline earnings stop at the per-match cap; online has none.
    const earn = (n, online) => {
      const cap = (online ? RATES.online : RATES.offline).cap;
      const add = Math.max(0, Math.min(n, cap - session));
      session += add;
      return add ? give(add) : 0;
    };
    const api = {
      KEY, RATES, WHEELS, PACKS, LEVELS, merge,
      balance() { fresh(); return Math.max(0, data.e - data.s); },
      earned() { return fresh().e; },
      begin() { session = 0; },
      kill(head, online) { const r = online ? RATES.online : RATES.offline; return earn(r.kill + (head ? r.head : 0), !!online); },
      match(won, online) { const r = online ? RATES.online : RATES.offline; const n = earn(won ? r.win : r.finish, !!online); session = 0; return n; },
      owns(id) { return isOwner() || fresh().own.includes(id); },
      level(id) { const own = fresh().own; let n = 1; while (n < (LEVELS[id] || 1) && own.includes(`up:${id}:${n + 1}`)) n++; return n; },
      // Parts still to spend. The owner account has every part, like every other prize.
      parts(id) { const got = isOwner() ? (LEVELS[id] || 1) - 1 : fresh().own.filter((x) => x.startsWith(`p:${id}:`)).length; return Math.max(0, got - (api.level(id) - 1)); },
      // Does this weapon's `part` ('optic' or 'parts') wear its own look? Only weapons whose wheel has one, the owner account included.
      kit(id, part) { const ref = `k:${id}:${part}`; return Object.values(WHEELS).some((w) => w.prizes.some((p) => p.ref === ref)) && api.owns(ref); },
      upgrade(id) {
        const next = api.level(id) + 1;
        if (next > (LEVELS[id] || 1) || !api.owns(id) || !api.parts(id)) return false;
        data.own.push(`up:${id}:${next}`); save(); return true;
      },
      // What you already have is off the wheel, however you got it: a spin, a pack, the event or a code.
      won(wheelId) { const got = new Set(fresh().wh[wheelId]); for (const p of WHEELS[wheelId]?.prizes || []) if (p.ref && api.owns(p.ref)) got.add(p.id); return [...got]; },
      left(wheelId) { const w = WHEELS[wheelId]; if (!w) return []; const got = new Set(api.won(wheelId)); return w.prizes.filter((p) => !got.has(p.id)); },
      cost(wheelId) { const w = WHEELS[wheelId]; if (!w) return 0; if (isOwner()) return 0; fresh(); return w.costs[w.prizes.filter((p) => (data.wh[wheelId] || []).includes(p.id)).length - data.own.filter((x) => x === 'free:' + wheelId || x.startsWith('free:' + wheelId + ':')).length] || 0; },
      // A redeemed code (hof-redeem-1.0.js): its mark is owned like a prize, so it counts once even after two devices merge.
      redeem(id, coins) {
        if (fresh().own.includes('r:' + id)) return false;
        data.own.push('r:' + id); data.e = uint(data.e + uint(coins)); save(); return true;
      },
      // The gun of the B-Day event. In an online match against people it is won for good, then its upgrade parts one by one; anywhere else, or with nothing left to win, coins.
      prize(id, people) {
        const ref = people && [id, `p:${id}:1`, `p:${id}:2`].find((x) => !api.owns(x));
        if (!ref) return { coins: give(people ? 500 : 100) };
        data.own.push(ref);
        for (const w of Object.values(WHEELS)) for (const x of w.prizes) {
          const got = data.wh[w.id] = data.wh[w.id] || [];
          if (x.ref === ref && !got.includes(x.id)) { got.push(x.id); data.own.push('free:' + w.id + ':' + x.id.replaceAll(':', '-')); } // no spin was paid for it
        }
        save(); return ref === id ? { gun: true } : { part: true };
      },
      // { ok, cost } or { ok:false, reason: 'pack' | 'owned' | 'over' | 'coins' }
      buy(id) {
        const p = PACKS[id];
        if (!p) return { ok: false, reason: 'pack' };
        if (p.gives.every(api.owns)) return { ok: false, reason: 'owned' };
        if (o.open && !o.open(p)) return { ok: false, reason: 'over' };
        if (api.balance() < p.cost) return { ok: false, reason: 'coins', cost: p.cost };
        data.s = uint(data.s + p.cost);
        for (const ref of p.gives) if (!data.own.includes(ref)) data.own.push(ref);
        for (const w of Object.values(WHEELS)) for (const x of w.prizes) {
          const got = data.wh[w.id] = data.wh[w.id] || [];
          if (p.gives.includes(x.ref) && !got.includes(x.id)) { got.push(x.id); data.own.push('free:' + w.id); }   // no spin was paid for it: the price per spin goes on where it was
        }
        save(); return { ok: true, cost: p.cost };
      },
      // { ok, prize, cost } or { ok:false, reason: 'empty' | 'coins' | 'wheel' }
      spin(wheelId) {
        const w = WHEELS[wheelId];
        if (!w) return { ok: false, reason: 'wheel' };
        const left = api.left(wheelId);
        if (!left.length) return { ok: false, reason: 'empty' };
        const cost = api.cost(wheelId);
        fresh();
        if (Math.max(0, data.e - data.s) < cost) return { ok: false, reason: 'coins', cost };
        const prize = pick(left, rnd);
        data.s = uint(data.s + cost);
        (data.wh[wheelId] = data.wh[wheelId] || []).push(prize.id);
        if (prize.type === 'coins') data.e = uint(data.e + prize.amount);
        else if (!data.own.includes(prize.ref)) data.own.push(prize.ref);
        save();
        return { ok: true, prize, cost };
      }
    };
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { KEY, RATES, WHEELS, PACKS, LEVELS, merge, create }; return; }
  let storage = null; try { storage = root.localStorage; } catch (_) { /* blocked */ }
  root.hofWallet = create(storage || { getItem: () => null, setItem() {} }, {
    owner: () => !!root.hofProgress?.owner?.(),
    open: (p) => !p.event || !!root.hofWinter?.(),
    emit: () => { try { root.dispatchEvent(new CustomEvent('hof:wallet')); } catch (_) { /* old browser */ } }
  });
})(typeof window !== 'undefined' ? window : globalThis);
