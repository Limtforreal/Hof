/* HOF progression 1.0: weapon camos are earned, not handed out.
 *
 * Every weapon has its own ladder, counted from eliminations made with that weapon:
 *   Standard  (ranks 1-5)   kills: 10, 25, 50, 80, 120
 *   Elite     (ranks 6-12)  headshot kills: 10, 20, 30, 45, 60, 80, 100, after the Standard ladder (120 kills)
 *   Mastery   (ranks 13-17) kills: 200, 300, 400, 550, 750, after the Elite ladder (100 headshot kills)
 *   Exclusive (one weapon)  weapon mastery: 750 kills and 100 headshot kills
 * The factory finish is always available. Counters live in localStorage (hof.progress.v1) and sync to the cloud save.
 */
(function (root) {
  'use strict';
  const KEY = 'hof.progress.v1';
  const KILLS = [10, 25, 50, 80, 120], HEADS = [10, 20, 30, 45, 60, 80, 100], MASTER = [200, 300, 400, 550, 750];
  const OPEN = 1e6;
  const uint = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);

  // What a camo needs: kills (k) and headshot kills (h) with its weapon, and which counter the player is working on.
  function rule(skin) {
    if (!skin || skin.id === 'original') return null;
    const r = Number(skin.rank) | 0;
    if (skin.tier === 'standard' && r >= 1 && r <= 5) return { k: KILLS[r - 1], h: 0, main: 'k' };
    if (skin.tier === 'elite' && r >= 6 && r <= 12) return { k: KILLS[4], h: HEADS[r - 6], main: 'h' };
    if (skin.tier === 'mastery' && r >= 13 && r <= 17) return { k: MASTER[r - 13], h: HEADS[6], main: 'k' };
    return { k: MASTER[4], h: HEADS[6], main: 'm' };
  }

  // { ok, label, have, need } for one camo given one weapon's counters.
  function status(stats, skin) {
    const q = rule(skin);
    if (!q) return { ok: true, label: '', have: 0, need: 0 };
    const k = uint(stats?.k), h = uint(stats?.h);
    if (k >= q.k && h >= q.h) return { ok: true, label: '', have: 0, need: 0 };
    if (q.main === 'm') return { ok: false, label: 'MASTER THIS WEAPON', have: Math.min(k, q.k), need: q.k };
    if (q.main === 'h' && k < q.k) return { ok: false, label: 'FINISH STANDARD · ' + q.k + ' KILLS', have: k, need: q.k };
    if (q.main === 'k' && h < q.h) return { ok: false, label: 'FINISH ELITE · ' + q.h + ' HEADSHOT KILLS', have: h, need: q.h };
    return q.main === 'h' ? { ok: false, label: q.h + ' HEADSHOT KILLS', have: h, need: q.h } : { ok: false, label: q.k + ' KILLS', have: k, need: q.k };
  }

  function read(storage) {
    try { const v = JSON.parse(storage.getItem(KEY) || '{}'); return v && typeof v === 'object' && v.w && typeof v.w === 'object' ? v : { v: 1, w: {} }; } catch (_) { return { v: 1, w: {} }; }
  }

  // Cloud merge: counters never go down, per weapon.
  function merge(a, b) {
    const out = { v: 1, w: {} }, A = (a && a.w) || {}, Bw = (b && b.w) || {};
    for (const id of new Set([...Object.keys(A), ...Object.keys(Bw)])) out.w[id] = { k: Math.max(uint(A[id]?.k), uint(Bw[id]?.k)), h: Math.max(uint(A[id]?.h), uint(Bw[id]?.h)) };
    for (const f of ['o', 'c']) if (a?.[f] === true || b?.[f] === true) out[f] = true;
    return out;
  }

  function create(storage) {
    let data = read(storage);
    const save = () => { try { storage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* private mode */ } };
    return {
      KEY, rule, status, merge,
      // The owner pass opens every ladder; the real counters keep counting underneath.
      stats(id) { data = read(storage); return data.o === true || data.c === true ? { k: OPEN, h: OPEN } : { k: uint(data.w[id]?.k), h: uint(data.w[id]?.h) }; },
      owner() { return read(storage).o === true; },
      setOwner() { data = read(storage); data.o = true; save(); },
      // A redeemed code: every ladder open, and nothing else of the owner pass (no free wheels).
      openCamos() { data = read(storage); data.c = true; save(); },
      // Count one elimination; returns the camos that this kill opened.
      record(id, head, skins) {
        if (!id) return [];
        data = read(storage);
        if (data.o === true || data.c === true) { const c = data.w[id] || {}; data.w[id] = { k: uint(c.k) + 1, h: uint(c.h) + (head ? 1 : 0) }; save(); return []; }
        const before = { k: uint(data.w[id]?.k), h: uint(data.w[id]?.h) };
        const after = { k: before.k + 1, h: before.h + (head ? 1 : 0) };
        data.w[id] = after; save();
        return (skins || []).filter((s) => !status(before, s).ok && status(after, s).ok);
      },
      unlockedCount(id, skins) { const st = this.stats(id); return (skins || []).filter((s) => status(st, s).ok).length; },
    };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { KEY, rule, status, merge, create }; return; }
  let storage = null; try { storage = root.localStorage; } catch (_) { /* blocked */ }
  root.hofProgress = create(storage || { getItem: () => null, setItem() {} });
})(typeof window !== 'undefined' ? window : globalThis);
