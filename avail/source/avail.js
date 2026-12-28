/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Avail: one person, one small change, a few weeks. Does it really help?
 *
 * You name one small change and one question that you can answer every day. Chance draws the days on which you do it. The
 * draw is made once, before the first day, and sealed. Each day you answer the question before you are told the next day.
 * At the end the days with the change are held against the days without it:
 *
 *   how far apart their two averages lie
 *   in how many of all the draws that could have been made they would lie as far apart, if the change did nothing
 *   which sizes of the difference fit what was seen
 *
 * That count is exact. It assumes nothing about bell curves, and it stays right when days are missing, when things get
 * better or worse by themselves over the weeks, and when one day resembles the day before. It leans on two things only: that
 * chance alone made the draw, and that no day is left empty because of the side it was on. So the draw is guarded more than
 * anything else here, and what is missing on each side is always said.
 *
 * The comparison stays hidden until the planned end, because whoever looks every day and stops when it looks good is easily
 * deceived. A round can be ended at any time all the same. Then a more careful count is used, one that stays right however
 * the moment of ending was chosen.
 *
 * Answers are counted as whole numbers, so nothing is lost by rounding. tests/test.js counts everything a second time in a
 * plain way, and tests/second.py a third time in another language and by another method; tests/read.py reads the sentences back.
 *
 * Nothing is imported. README.md says what was tried, and DESIGN.md which parts are old and known.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('crypto').webcrypto); else root.Avail = make(root.crypto);
})(typeof self !== 'undefined' ? self : this, function (device) {
  'use strict';

  /* ---- days are whole numbers, counted from 1 January 1970 -------------------------------------- */

  const dayOf = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return null; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t); return d.getUTCDate() === +m[3] && d.getUTCMonth() === +m[2] - 1 ? Math.round(t / 86400000) : null; };
  const isoOf = (day) => new Date(day * 86400000).toISOString().slice(0, 10), weekday = (day) => (((day + 3) % 7) + 7) % 7;      // 0 is Monday
  const span = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }, sum = (a) => a.reduce((x, y) => x + y, 0);

  /* ---- what can be drawn --------------------------------------------------------------------------
     What is drawn is a part of the plan: one day, or a block of days when the change is still at work on the days after. The
     first days of a block are not counted then; they let the block before fade.

     The parts lie in groups, and half of every group is with the change. The groups are the weeks, and in each week the days
     that are different for this person (a weekend, say) are a group of their own. So neither side can have more of the good
     weeks or more of the free days than the other. A group of five has two or three; which it is changes from one such group
     to the next, and chance decides with which of them it begins.                                                        */

  const BLOCKS = { 1: { each: 3, skip: 1, many: [8, 10, 12, 14] }, 2: { each: 4, skip: 2, many: [8, 10] }, 3: { each: 5, skip: 3, many: [8] } };
  /* lasts: for how many days after it the change is still at work. first: the first day. free: weekdays that are different */
  function plans(lasts, first, free = []) {
    if (lasts === 0) return [2, 3, 4, 5, 6].map((weeks) => ({ days: 7 * weeks, each: 1, skip: 0, groups: span(weeks).flatMap((w) => { const week = span(7).map((d) => 7 * w + d), other = (i) => free.includes(weekday(first + i)); return [week.filter((i) => !other(i)), week.filter(other)].filter((g) => g.length); }) }));
    const b = BLOCKS[lasts]; return b ? b.many.map((n) => ({ days: n * b.each, each: b.each, skip: b.skip, groups: [span(n)] })) : [];
  }
  const parts = (plan) => plan.days / plan.each, counted = (plan, i) => i % plan.each >= plan.skip;
  const choose = (n, k) => { if (k < 0 || k > n) return 0; let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return Math.round(c); };
  /* How many of each group are with the change. With odd groups there are two ways, and each is the mirror of the other. */
  function sides(plan) {
    const make = (up) => plan.groups.map(({ length: g }) => (g % 2 ? ((up = !up) ? (g + 1) / 2 : (g - 1) / 2) : g / 2)); return plan.groups.some((g) => g.length % 2) ? [make(false), make(true)] : [make(false)];
  }
  const draws = (plan) => sum(sides(plan).map((k) => plan.groups.reduce((p, g, i) => p * choose(g.length, k[i]), 1)));

  /* ---- bytes --------------------------------------------------------------------------------------- */

  const encoder = new TextEncoder(), utf8 = (s) => encoder.encode(s);
  const join = (...p) => { p = p.map((x) => (typeof x === 'string' ? utf8(x) : x)); const out = new Uint8Array(sum(p.map((x) => x.length))); let at = 0; for (const x of p) { out.set(x, at); at += x.length; } return out; };
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => new Uint8Array((String(s).match(/../g) || []).map((x) => parseInt(x, 16)));

  const primes = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n); return p; })(), part = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
  const K = primes.map((p) => part(Math.cbrt(p))), H0 = primes.slice(0, 8).map((p) => part(Math.sqrt(p)));
  const mix = new Uint32Array(64);
  function sha256(bytes) {
    const n = bytes.length, total = ((n + 72) >> 6) << 6, m = new Uint8Array(total), h = Uint32Array.from(H0), v = new DataView(m.buffer); m.set(bytes); m[n] = 0x80; v.setUint32(total - 8, Math.floor(n / 536870912)); v.setUint32(total - 4, (n << 3) >>> 0);
    for (let at = 0; at < total; at += 64) {
      for (let i = 0; i < 16; i++) mix[i] = v.getUint32(at + 4 * i);
      for (let i = 16; i < 64; i++) { const a = mix[i - 15], b = mix[i - 2]; mix[i] = mix[i - 16] + mix[i - 7] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10)); }
      let a = h[0] | 0, b = h[1] | 0, c = h[2] | 0, d = h[3] | 0, e = h[4] | 0, f = h[5] | 0, g = h[6] | 0, q = h[7] | 0;
      for (let i = 0; i < 64; i++) {
        const t1 = (q + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + mix[i]) | 0, t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        q = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
    }
    const out = new Uint8Array(32), o = new DataView(out.buffer); h.forEach((x, i) => o.setUint32(4 * i, x)); return out;
  }
  const sound = () => hex(sha256(utf8('abc'))) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';      // does this browser calculate as it should?

  /* ---- the draw and its seal ------------------------------------------------------------------------
     The draw has two halves. The page makes its half first and shows the seal of it: a short code that fits this half and no
     other. Only then the person writes any word; that is the second half. The days follow from both together. So the page
     could not choose the days, because it was bound before it knew the word, and the person could not, because they do not
     know the page's half. If anything is shifted later, the parts do not fit each other any more: another half does not fit the
     seal, another word gives other days, and the days that were told are held against the draw at the end. Someone who can
     program could make all parts anew so that they fit; then only the code and the word that were written down tell of it.  */

  const fresh = (n) => hex(device.getRandomValues(new Uint8Array(n))), SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function seal(half) {                                                  // 100 bits: twenty signs, none that is mistaken for another
    const h = sha256(join('avail-seal|', unhex(half))); let out = ''; for (let i = 0; i < 20; i++) { let v = 0; for (let b = 5 * i; b < 5 * i + 5; b++) v = v * 2 + ((h[b >> 3] >> (7 - (b & 7))) & 1); out += SIGNS[v] + (i % 5 === 4 && i < 19 ? ' ' : ''); } return out;
  }
  const planText = (plan) => [plan.days, plan.each, plan.skip, plan.groups.map((g) => g.join('.')).join('+')].join('/');
  function luck(root) {                                                  // an endless row of even chances from one root
    let block = 0, pool = []; const word = () => { if (!pool.length) { const h = new DataView(sha256(join('avail-lot|', root, new Uint8Array([block >> 8, block & 255]))).buffer); block++; for (let i = 0; i < 32; i += 4) pool.push(h.getUint32(i)); } return pool.shift(); };
    return (n) => { const top = 4294967296 - (4294967296 % n); for (;;) { const w = word(); if (w < top) return w % n; } };      // what would favour the small ones is thrown away
  }
  /* 1 for every part with the change, 0 for every part without it. below(n) gives an even chance from 0 to n - 1. */
  function deal(plan, below) {
    const w = Array(parts(plan)).fill(0), side = sides(plan), k = side[below(side.length)];
    plan.groups.forEach((g, i) => { const o = g.slice(); for (let j = o.length - 1; j > 0; j--) { const x = below(j + 1); [o[j], o[x]] = [o[x], o[j]]; } for (const j of o.slice(0, k[i])) w[j] = 1; }); return w;
  }
  const drawn = (plan, first, half, word) => deal(plan, luck(sha256(join('avail-draw|', unhex(half), planText(plan) + '|' + first + '|' + word))));

  /* ---- the count ---------------------------------------------------------------------------------------
     list: for every part { m: answered days, s: their sum in whole numbers, w: 1 with the change or 0 without }.
     If the change adds the same amount d on every day, then what the days with it would have been without it is known: take d
     away from them. These same days are given to every draw that could have been made, and it is counted how often the two
     averages lie at least as far apart as in the real one. d = 0 asks whether it does anything at all.

     A draw in which one side has no answered day has no difference. It is counted as if it were as far apart, so that the
     count can only err towards caution.

     There are up to 3,676,531,250 draws. They are not visited one by one: the groups are split into two halves, all sums of
     each half are put in order, and for every sum of one half it is seen at once how many of the other reach far enough.   */

  const up = (a, b) => { let q = Math.ceil(a / b); while (q * b < a) q++; while ((q - 1) * b >= a) q--; return q; };      // the exact ceiling of a / b
  function subsets(list, k) {                                            // every way to take k of these parts: [days and days shared with the real draw, sum]
    const out = []; (function take(i, left, key, s) { if (!left) { out.push([key, s]); return; } if (list.length - i < left) return; const p = list[i]; take(i + 1, left - 1, key + p.m * 64 + (p.w ? p.m : 0), s + p.s); take(i + 1, left, key, s); })(0, k, 0, 0); return out;
  }
  const inOrder = (a) => { if (a.length > 24) return a.sort(); for (let i = 1; i < a.length; i++) { const x = a[i]; let j = i; for (; j && a[j - 1] > x; j--) a[j] = a[j - 1]; a[j] = x; } return a; };      // most of these rows are very short
  function together(lists) {                                             // one way from each list, all of them; the sums in order for each key
    let keys = new Int32Array(1), sums = new Float64Array(1); for (const l of lists) { const k2 = new Int32Array(keys.length * l.length), s2 = new Float64Array(k2.length); let n = 0; for (let i = 0; i < keys.length; i++) for (const p of l) { k2[n] = keys[i] + p[0]; s2[n++] = sums[i] + p[1]; } keys = k2; sums = s2; }
    let top = 0; for (let i = 0; i < keys.length; i++) if (keys[i] > top) top = keys[i]; const size = new Int32Array(top + 1), next = new Int32Array(top + 1), all = new Float64Array(keys.length), out = []; for (let i = 0; i < keys.length; i++) size[keys[i]]++;
    for (let k = 0, at = 0; k <= top; k++) if (size[k]) { next[k] = at; out.push([k, all.subarray(at, at += size[k])]); } for (let i = 0; i < keys.length; i++) all[next[keys[i]]++] = sums[i]; for (const o of out) inOrder(o[1]); return out;
  }
  /* how many pairs, one from each row, reach at least so far. Those of a that are too small even with the largest of b are passed over at once. */
  function reach(a, b, need) {
    const most = b[b.length - 1]; let i = 0, end = a.length; while (i < end) { const c = (i + end) >> 1; if (a[c] + most >= need) end = c; else i = c + 1; }
    let j = b.length, n = 0; for (; i < a.length; i++) { while (j > 0 && b[j - 1] + a[i] >= need) j--; if (!j) return n + (a.length - i) * b.length; n += b.length - j; } return n;
  }
  function weigh(plan, list) {
    const on = list.filter((p) => p.w), M = sum(list.map((p) => p.m)), S = sum(list.map((p) => p.s)), m = sum(on.map((p) => p.m)), s = sum(on.map((p) => p.s)), all = draws(plan), D = m * (M - m); if (!D) return null;
    const cut = Math.ceil(plan.groups.length / 2), both = sides(plan).map((k) => { const l = plan.groups.map((g, i) => subsets(g.map((j) => list[j]), k[i])); return [together(l.slice(0, cut)), together(l.slice(cut))]; });
    /* In how many draws the averages lie as far apart, if d is what the change adds. All of it in whole numbers. */
    const far = (d) => {
      const Sd = S - d * m, N = Math.abs(M * (s - d * m) - m * Sd); if (!N) return all; let none = 0, n = 0;
      for (const [A, B] of both) for (const [ka, a] of A) for (const [kb, b] of B) { const key = ka + kb, m2 = key >> 6, c = key & 63; if (!m2 || m2 === M) none += a.length * b.length; else n += reach(a, b, up(N * m2 * (M - m2) + m2 * Sd * D + M * d * c * D, M * D)); }
      return none + 2 * n;                                               // every draw has its mirror, so both directions are equally many
    };
    return { all, far, diff: s / m - (S - s) / (M - m), least: Math.min(m, M - m) };
  }

  /* Which d fit what was seen: those for which chance would show as much in more than 5 of 100 cases. Given are the nearest d
     on both sides that do not fit any more, or null when even the largest would. */
  function edges(w, spread) {
    const step = Math.max(1, Math.round(spread / 5000)), fits = (d) => w.far(d) * 20 > w.all, edge = (from, way) => {
      if (!fits(from)) return from; let a = from, leap = step * Math.max(1, Math.ceil(spread / 16 / step)), b = a + way * leap; while (fits(b)) { a = b; leap *= 2; b = a + way * leap; if (Math.abs(b - from) > 100 * (spread + step)) return null; }
      while (Math.abs(b - a) > step) { const c = a + way * step * Math.floor(Math.abs(b - a) / step / 2); if (fits(c)) a = c; else b = c; } return b;
    };
    return [edge(Math.floor(w.diff), -1), edge(Math.ceil(w.diff), 1)];
  }
  /* Answers as people give them become whole numbers: thousandths, or coarser ones when they are very large. */
  function whole(values) {
    const lo = values.length ? Math.min(...values) : 0, wide = values.length ? Math.max(...values) - lo : 0, f = [1000, 100, 10, 1].find((x) => wide * x <= 1e8) || 1; return { f, lo, wide: Math.round(wide * f), of: (v) => Math.round((v - lo) * f) };
  }
  const has = (v) => v !== null && v !== undefined;
  /* values: one for each day of the plan, null where there is none. w: the draw. ends: the lowest and the highest answer there can be; they
     are known for yes and no and for words, for numbers what was seen stands in for how far they lie apart. */
  function count(plan, w, values, { ends, range = true } = {}) {
    const W = whole(values.filter((v, i) => has(v) && counted(plan, i))), list = w.map((x) => ({ m: 0, s: 0, w: x })); values.forEach((v, i) => { if (has(v) && counted(plan, i)) { const p = list[Math.floor(i / plan.each)]; p.m++; p.s += W.of(v); } });
    const side = (x) => { const l = list.filter((p) => p.w === x), m = sum(l.map((p) => p.m)); return { days: m, mean: m ? W.lo + sum(l.map((p) => p.s)) / m / W.f : null }; }, out = { on: side(1), off: side(0), draws: draws(plan), same: !W.wide }, c = weigh(plan, list);
    if (!c) return { ...out, diff: null, far: out.draws, p: 1, range: null }; const far = c.far(0), r = { ...out, diff: c.diff / W.f, far, p: far / c.all, whole: W, weighed: c }; if (!range) return r;
    /* Few days can hide what happens rarely. So the range is never narrower than two days of one side going from one end to the other. But
       when no difference at all does not fit, this widening stops there: what was seen and what would fit must not contradict each other. */
    const e = edges(c, W.wide), least = (2 * (ends ? ends[1] - ends[0] : W.wide / W.f)) / c.least, seen = far * 20 <= c.all; let lo = Math.min(e[0] / W.f, r.diff - least), hi = Math.max(e[1] / W.f, r.diff + least); if (seen && r.diff > 0) lo = Math.max(0, lo); if (seen && r.diff < 0) hi = Math.min(0, hi);
    /* With known ends there is a most that can have happened: every day would have had its other answer at the one end or at the other. */
    if (ends) { const { on, off } = r, all = on.days + off.days, sum = on.days * on.mean - off.days * off.mean; lo = Math.max(lo, (sum - on.days * ends[1] + off.days * ends[0]) / all); hi = Math.min(hi, (sum - on.days * ends[0] + off.days * ends[1]) / all); }
    return { ...r, edges: e, range: e.includes(null) ? null : [lo, hi] };
  }

  /* ---- the careful count, for a round that was ended early ------------------------------------------------
     It is a fair bet. Before each day the chance that it is one with the change is known from the draw alone. Someone bets on
     it after having seen that day's answer, always at fair odds. They do not get richer in the long run, unless the answers have
     something to do with the draw. That someone who begins with 1 ever holds 20 has a chance of at most 5 in 100, however long
     they play and whenever they stop (Ville, 1939). Two players, one who bets on more and one who bets on less, share the
     coin they begin with.                                                                                                  */

  function chanceOf(plan, w, t) {                                        // that part t is with the change, when the parts before it are known
    let one = 0, two = 0; for (const k of sides(plan)) { let a = 1, b = 1; plan.groups.forEach((g, i) => { const before = g.filter((j) => j < t), need = k[i] - sum(before.map((j) => w[j])), left = g.length - before.length; if (g.includes(t)) { a *= choose(left - 1, need - 1); b *= choose(left - 1, need); } else { const c = choose(left, need); a *= c; b *= c; } }); one += a; two += b; } return one / (one + two);
  }
  /* what the two players hold after these days, and the most they held together on the way */
  function bet(plan, w, values) {
    const hold = [1, 1], past = [], W = whole(values.filter(has)); let most = 1;
    for (let t = 0; t < w.length && t * plan.each < values.length; t++) {
      const v = span(plan.each).map((i) => t * plan.each + i).filter((i) => counted(plan, i) && has(values[i])).map((i) => W.of(values[i])); if (!v.length) continue;
      const s = sum(v), n = v.length, p = chanceOf(plan, w, t), place = sum(past.map(([a, b]) => Math.sign(s * b - a * n))) / (past.length + 1);      // where this answer stands among those before it, from -1 to 1; few before it say little
      [4, -4].forEach((bold, i) => { const e = Math.exp(bold * place); hold[i] *= (w[t] ? e : 1) / (p * e + 1 - p); }); past.push([s, n]); most = Math.max(most, (hold[0] + hold[1]) / 2);
    }
    return { hold, most };
  }
  const careful = (plan, w, values) => Math.min(1, 1 / bet(plan, w, values).most);

  /* ---- how many days? ---------------------------------------------------------------------------------------
     Before the beginning the round is played through many times with days like this person's, with the change doing what they
     hope for, and one day in ten missed. It is counted how often the difference would be noticed.                          */

  function dice(seed) { return () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /* The same days, lifted until their average is higher by that much: every step becomes likelier in the same proportion. */
  function lifted(shares, by) {
    const all = sum(shares), below = shares.slice(0, -1).map((_, i) => sum(shares.slice(0, i + 1)) / all), shift = (b) => below.map((c) => c / (c + (1 - c) * Math.exp(b))), mean = (c) => sum(c.map((x) => 1 - x)), want = mean(below) + by; if (want < 0 || want > below.length) return null;
    let a = -40, b = 40; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (mean(shift(m)) < want) a = m; else b = m; } const c = shift((a + b) / 2); return Math.abs(mean(c) - want) > .02 ? null : [...c, 1].map((x, i) => x - (i ? c[i - 1] : 0));
  }
  /* model: { apart: d } for numbers, d in units of their usual spread; or { off: shares, on: shares } for answers in steps */
  function notice(plan, model, { lives = 2000, missed = .1, seed = 1 } = {}) {
    const rnd = dice(seed), below = (n) => Math.floor(rnd() * n), many = 1000, ways = span(many).map(() => Uint8Array.from(deal(plan, below))), P = parts(plan), pick = (q, u) => { let c = 0, i = 0; for (; i < q.length - 1; i++) { c += q[i]; if (u < c) break; } return i; }, days = span(plan.days).filter((i) => counted(plan, i)); let seen = 0;
    for (let l = 0; l < lives; l++) {
      const w = ways[l % many], s = new Float64Array(P), m = new Float64Array(P); for (const i of days) { if (rnd() < missed) continue; const p = Math.floor(i / plan.each), u = 1 - rnd(); m[p]++; s[p] += model.off ? pick(w[p] ? model.on : model.off, 1 - u) : Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()) + (w[p] ? model.apart : 0); }
      let M = 0, S = 0; for (let p = 0; p < P; p++) { M += m[p]; S += s[p]; } const apart = (x) => { let a = 0, b = 0; for (let p = 0; p < P; p++) if (x[p]) { a += s[p]; b += m[p]; } return b && b < M ? Math.abs(a / b - (S - a) / (M - b)) : Infinity; }, real = apart(w); if (real === Infinity) continue; let far = 0; for (const x of ways) if (apart(x) >= real - 1e-9) far++; if (far <= many / 20) seen++;
    }
    return seen / lives;
  }

  /* What ordinary days are like and what is hoped for, in the form notice() wants. null when it cannot be: there is no room for it. */
  function modelOf({ kind, usual, worth, way }) {
    if (kind === 'number') return { apart: worth / ((usual.hi - usual.lo) / 3.29) };                          // nine of ten days lie between the two; the usual spread is that divided by 3.29
    if (kind === 'yesno') { const p = usual.yes / 10, q = p + way * worth; return q > 1 + 1e-9 || q < -1e-9 ? null : { off: [1 - p, p], on: [1 - q, q] }; }
    const all = sum(usual.of10) + .2 * usual.of10.length, off = usual.of10.map((x) => (x + .2) / all), on = lifted(off, way * worth); return on && { off, on };      // a word nobody named can still come up now and then
  }

  /* ---- a round -------------------------------------------------------------------------------------------------
     {
       id, change, turned, ask, kind: 'number' | 'words' | 'yesno', unit, words: [from one end to the other],
       when: 'evening' | 'morning', lasts, free, first, days,        when the answer is known, and what the plan follows from
       usual, worth, way, expect,                                    ordinary days, from which difference on it is worth it, what is expected
       half, seal, word, bond,                                       the draw and what holds it
       said: [1, 0, ...], told: [-1, 0, ...],                        what has been told, part by part, and on which day
       entries: { 0: { v, did, was: [] }, ... },                     v is null for a day left empty
       ended, opened                                                 days as whole numbers, or null
     }
     Answers are kept as numbers: words by their place from 1 on, yes and no as 1 and 0, times in minutes.                     */

  const built = new Map(), planOf = (r) => { const k = [r.lasts, r.first % 7, r.free, r.days].join('|'); if (!built.has(k)) built.set(k, plans(r.lasts, r.first, r.free).find((p) => p.days === r.days) || null); return built.get(k); };      // only the weekday of the first day matters
  const settled = (r) => JSON.stringify([r.change, !!r.turned, r.ask, r.kind, r.unit || '', r.words || [], r.when, r.lasts, r.free || [], r.first, r.days, r.usual, r.worth, r.way, r.expect, r.word, r.seal]);
  const bond = (r) => hex(sha256(join('avail-bond|', unhex(r.half), settled(r))));
  const drawOf = (r) => drawn(planOf(r), r.first, r.half, r.word);
  /* '' when all is as it was at the beginning, otherwise what does not fit: the seal, what was settled, or the days told. The answers are not in it. */
  function broken(r) {
    if (!planOf(r) || bond(r) !== r.bond) return 'settled'; if (seal(r.half) !== r.seal) return 'seal'; const w = drawOf(r); return r.said.length > w.length || r.said.some((x, i) => x !== w[i]) ? 'days' : '';
  }
  /* what: everything above that the person decides, and half: the page's part of the draw, whose seal was shown before the word was written */
  function begin(what) {
    const r = { id: fresh(8), change: what.change, turned: !!what.turned, ask: what.ask, kind: what.kind, unit: what.kind === 'number' ? what.unit || '' : '', words: what.kind === 'words' ? what.words : [], when: what.when, lasts: what.lasts, free: what.lasts ? [] : what.free || [], first: what.first, days: what.days, usual: what.usual, worth: what.worth, way: what.way, expect: what.expect, half: what.half, seal: seal(what.half), word: what.word || '', said: [], told: [], entries: {}, ended: null, opened: null };
    if (!planOf(r)) throw new Error('There is no such plan.'); r.bond = bond(r); return r;
  }

  const late = (r) => (r.when === 'morning' ? 1 : 0), lead = (r) => Math.max(-1, ...Object.keys(r.entries).map(Number));
  /* How many parts have been told by day i. A mark from a day that has not come yet was made while the clock was wrong. It does not
     count, and it goes when the next part is really told. */
  function heard(r, i) { const e = planOf(r).each; let n = 0; while (n < r.said.length && (r.told[n] <= i || span(e).some((j) => r.entries[n * e + j]))) n++; return n; }
  /* Every day as it stands. side: 1, 0 or null when it has not been told. missed: it was over before anyone was told what it would be.
     Such a day is left out, and that harms nothing: nobody knew its side. rest: it is not counted, because it lets the days before fade; when a
     block is told late, its first days from then on do so. waits: it was told and has no answer. */
  function standing(r, today) {
    const p = planOf(r), i = (r.ended ?? r.opened ?? today) - r.first, n = heard(r, i);
    return span(p.days).map((j) => { const u = Math.floor(j / p.each), told = u < n, entry = r.entries[j] || null, missed = told && r.told[u] > j && !entry, rest = !counted(p, j) || (told && !missed && !entry && r.told[u] > j - p.skip); return { side: told && !missed ? r.said[u] : null, missed, rest, entry, waits: told && !missed && !rest && !entry }; });
  }
  /* An answer from a day that has not come yet by this clock: the clock is behind now, or it was ahead then. Nothing is told and nothing is asked until
     the date has caught up, or until such answers are taken back. */
  const ahead = (r, today) => lead(r) >= 0 && lead(r) + late(r) > today - r.first, takeBack = (r, today) => { while (ahead(r, today)) delete r.entries[lead(r)]; };
  /* Tells the next part, but only when every counted day that was told has its answer: first what came back, then what comes next. */
  function tell(r, today) {
    const p = planOf(r), w = drawOf(r), i = today - r.first; let told = false; if (ahead(r, today)) return false;
    for (let n = heard(r, i); n < w.length && n * p.each <= i + 1 && !standing(r, today).some((d) => d.waits); n++) { r.said.splice(n, Infinity, w[n]); r.told.splice(n, Infinity, i); told = true; } return told;
  }
  /* What is to be done now. step: 'broken', 'result', 'behind' (there is an answer from a day that has not come yet), 'before', 'ask', 'open' (all
     is there), 'do' (today is told and nothing is asked yet) or 'next' (today is answered). day: which day of the plan, counted from 0. An answer
     known only the next morning is asked for then. */
  function now(r, today) {
    const wrong = broken(r); if (wrong) return { step: 'broken', wrong }; if (r.ended !== null || r.opened !== null) return { step: 'result' }; if (ahead(r, today)) return { step: 'behind', day: lead(r) };
    const i = today - r.first, told = i >= -1 && tell(r, today), all = standing(r, today), day = all.findIndex((d) => d.waits), about = (step, j) => ({ step, day: j, w: all[j] ? all[j].side : null, rest: !!all[j]?.rest, told });
    if (i < -1) return { step: 'before', in: -i, told }; if (day >= 0 && day + late(r) <= i) return { ...about('ask', day), today: day === i }; if (all.every((d) => d.rest || d.entry || d.missed)) return { step: 'open', told };
    if (i < 0) return about('next', 0); if (all[i] && all[i].side !== null && !(late(r) === 0 && all[i].entry)) return about('do', i); return about('next', i + 1);
  }
  const enter = (r, day, v, did) => { r.entries[day] = { v, did }; }, leave = (r, day) => { r.entries[day] = { v: null }; };
  const change = (r, day, v, did) => { const e = r.entries[day]; if (v !== e.v) { e.was = [...(e.was || []), e.v]; e.v = v; } if (did !== undefined) e.did = did; };      // what stood there before stays to be seen
  const valuesOf = (r) => span(r.days).map((i) => near(r, r.entries[i]?.v ?? null));

  /* ---- answers, as people give them and as they are said ---------------------------------------------------------- */

  /* A length of time is counted in hours. A time of day (when did I fall asleep?) has the unit o’clock: it jumps back to 0 at midnight, so it is
     counted on the side of midnight that lies nearer to the ordinary days. Both are kept as minutes. */
  const CLOCK = 'o’clock', isClock = (r) => r.kind === 'number' && r.unit === CLOCK, isTime = (r) => isClock(r) || (r.kind === 'number' && /^(h|hrs?|hours?)$/i.test((r.unit || '').trim()));
  /* The night comes after the day. Whoever tells in the evening how they slept tells of the night before, and that one belongs to the day before. */
  const asksNight = (ask) => /(^|[^\p{L}\p{M}])(sleep|slept|asleep|nights?|wake|woke|woken|waking|dream[a-z]*|bed|schlaf[a-z]*|geschlafen|eingeschlafen|nacht|aufgewacht|नींद|सोया|सोयी|सोई|रात|neend|soya|soyi|raat)(?![\p{L}\p{M}])/iu.test(ask || '');
  const asksWhen = (ask) => /^\s*((at )?what time|when (did|do|was|were|am|is|have)|wann|um wie ?viel uhr)(?![\p{L}\p{M}])|(^|\s)(kab|कब)(?![\p{L}\p{M}])/iu.test(ask || ''), near = (r, v) => (v !== null && isClock(r) ? v - 1440 * Math.round((v - (r.usual.lo + r.usual.hi) / 2) / 1440) : v);
  /* Digits of every writing, half and quarter signs, and the marks of other countries become plain ones: १२ and ١٢ are 12, 7½ is 7.5. */
  const plain = (s) => String(s ?? '').replace(/\s*([¼½¾])/g, (_, c) => ({ '¼': '.25', '½': '.5', '¾': '.75' })[c]).normalize('NFKC').replace(/[\u200e\u200f\u061c]/g, '').replace(/\u066b/g, '.').replace(/\u066c/g, ',').replace(/[\u2212\u2013]/g, '-').replace(/\p{Nd}/gu, (c) => { let n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c.codePointAt(0) - n - 1))) n++; return n; }).trim();
  /* 1,250 is 1250 for one reader and one and a quarter for the next. Such a number is asked for again. */
  const twofold = (s) => /^[-+]?[1-9]\d{0,2}[.,]\d{3}$/.test(plain(s));
  function readNumber(s) {
    let t = plain(s).replace(/[\s_'’]/g, ''); if (!/^[-+]?(\d[\d.,]*|[.,]\d+)$/.test(t) || /[.,]{2}|[.,]$/.test(t) || twofold(t)) return null; const c = t.lastIndexOf(','), d = t.lastIndexOf('.'), many = (x) => t.split(x).length > 2;
    if (c >= 0 && d >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (many(',') || many('.')) { if (!/^[-+]?\d{1,3}([.,]\d{2,3})*[.,]\d{3}$/.test(t)) return null; t = t.replace(/[.,]/g, ''); } else t = t.replace(',', '.');
    const v = Number(t); return Number.isFinite(v) && Math.abs(v) <= 1e7 ? Math.round(v * 1000) / 1000 : null;
  }
  /* '7:20', '7 h 20', '7.5' or '40 min', as minutes */
  function readTime(s) {
    const t = plain(s).toLowerCase(); let m = /^(\d{1,3})\s*(?::|h|hrs?|hours?)\s*(\d{1,2})\s*(?:m|mins?|minutes?)?\.?$/.exec(t); if (m) return +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
    m = /^([\d.,]+)\s*(?:m|mins?|minutes?)\.?$/.exec(t); if (m) { const v = readNumber(m[1]); return v === null ? null : Math.round(v); } m = /^([\d.,]+)\s*(?:h|hrs?|hours?)?\.?$/.exec(t); const v = m && readNumber(m[1]); return v === null || v === undefined || v > 999 ? null : Math.round(v * 60);
  }
  /* '23:30', '11.30 pm', '7 am' or '22 Uhr', as minutes after midnight */
  function readClock(s) { const m = /^(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(?:([ap])\.?\s*m\.?)?\s*(?:uhr|h|o.?clock)?$/i.exec(plain(s)); return !m || +m[1] > (m[3] ? 12 : 24) || +(m[2] || 0) > 59 ? null : ((m[3] ? (+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0) : +m[1]) * 60 + +(m[2] || 0)) % 1440; }
  const readMuch = (r, s) => (isTime(r) ? readTime(s) : readNumber(s)), read = (r, s) => (isClock(r) ? readClock(s) : readMuch(r, s));      // readMuch: a difference, and not an answer

  const fixed = (x, d) => x.toLocaleString('en', { minimumFractionDigits: 0, maximumFractionDigits: d });
  const inTime = (m) => { m = Math.round(m); const h = Math.floor(m / 60), x = m % 60; return h ? `${h} h${x ? ` ${x} min` : ''}` : `${x} min`; };
  const long = (m) => { const h = Math.floor(m / 60), x = m % 60, a = h ? `${h} hour${h === 1 ? '' : 's'}` : '', b = x || !h ? `${x} minute${x === 1 ? '' : 's'}` : ''; return [a, b].filter(Boolean).join(' '); };
  const clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  /* "1 page", not "1 pages". The unit is the person's own word, so only the plainest English endings are taken off. */
  const unitOf = (r, x) => (x !== 1 ? r.unit || '' : (r.unit || '').replace(/^[a-z]+/i, (u) => u.replace(/(ss|sh|ch|x)es$/i, '$1').replace(/([rtdl])ies$/i, '$1y').replace(/([^s])s$/i, '$1')));
  const value = (r, v) => (r.kind === 'yesno' ? (v ? 'yes' : 'no') : r.kind === 'words' ? r.words[v - 1] : isClock(r) ? clock(v) : isTime(r) ? inTime(v) : `${fixed(v, 3)} ${unitOf(r, v)}`.trim());
  /* As many digits as say something: about a fiftieth of how far the answers lie apart. */
  const digits = (r, wide) => (isTime(r) ? 0 : r.kind === 'words' ? 1 : r.kind === 'yesno' ? 2 : Math.max(0, Math.min(3, Math.ceil(-Math.log10((wide || 1) / 50) - 1e-9))));
  const average = (r, v, wide) => (r.kind === 'yesno' ? `yes on ${fixed(100 * v, 0)} of 100 days` : r.kind === 'words' ? `${fixed(v, 1)} on the way from “${r.words[0]}” (1) to “${r.words.at(-1)}” (${r.words.length})` : isClock(r) ? clock(v) : isTime(r) ? inTime(v) : fixed(v, digits(r, wide)) + (r.unit ? ' ' + r.unit : ''));
  /* A difference as [amount, what follows it]. round: Math.round, or outward for the ends of a range. */
  function pieces(r, d, wide, round = Math.round) {
    const f = 10 ** digits(r, wide), x = Math.max(0, round(Math.abs(d) * f - (round === Math.ceil ? 1e-7 : round === Math.floor ? -1e-7 : 0))) / f, more = d >= 0; if (r.kind === 'yesno') return [fixed(100 * x, 0), more ? 'more' : 'fewer', 'days with yes in 100'];
    if (r.kind === 'words') return [fixed(x, 1), `step${x === 1 ? '' : 's'}`, `nearer to “${more ? r.words.at(-1) : r.words[0]}”`]; return isTime(r) ? [long(x), '', isClock(r) ? (more ? 'later' : 'earlier') : more ? 'more' : 'less'] : [fixed(x, 3), unitOf(r, x), more ? 'more' : 'less'];
  }
  /* asSaid: a number that the person gave stands exactly as they gave it */
  const words = (...a) => a.flat().filter(Boolean).join(' '), apart = (r, d, wide) => { const p = pieces(r, d, wide); return !d ? 'no difference' : /^0( minutes)?$/.test(p[0]) ? 'hardly any difference' : words(p); }, asSaid = (r, d) => apart(r, d, .001);
  /* 'between 4 and 76 minutes more', or 'from 12 minutes less to 40 minutes more'. Both ends are rounded outward, so nothing that fits is hidden. */
  function between(r, lo, hi, wide) {
    if (lo < 0 && hi > 0) { const a = pieces(r, lo, wide, Math.ceil), b = pieces(r, hi, wide, Math.ceil); return r.kind === 'yesno' ? `from ${a[0]} fewer to ${words(b)}` : `from ${words(a)} to ${words(b)}`; }
    const sign = lo + hi < 0 ? -1 : 1, [near, far] = [Math.abs(lo), Math.abs(hi)].sort((x, y) => x - y), a = pieces(r, sign * near, wide, Math.floor), b = pieces(r, sign * far, wide, Math.ceil); return `between ${a[0]} and ${words(b)}`;
  }

  /* ---- what is said about a round ------------------------------------------------------------------------------------ */

  const quoted = (r) => (/^(no|not|never|without|less|fewer)\b/i.test(r.change) ? `“${r.change}”` : r.change);
  const kindOf = (r, w) => (r.turned ? !w : !!w) ? 'with' : 'without';                                       // in a turned round what is drawn is leaving it out
  const dayName = (r, w) => `${w ? '' : 'as usual, '}${kindOf(r, w)} ${quoted(r)}`;
  /* "in 3 of 100 cases": always rounded up, so that it is never said to be rarer than it is */
  const of100 = (n, all) => (n >= all ? 'every case' : n * 100 > 99 * all ? 'nearly every case' : n * 1000 < all ? 'fewer than 1 of 1,000 cases' : `${Math.max(1, up(100 * n, all))} of 100 cases`);
  const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;

  /* Everything that can be counted about a round that is over. Someone who simply stops answering has chosen a moment too, and mostly one
     when it looked good. So a round whose last three days or more have no answer is counted as carefully as one that was ended early. */
  function result(r) {
    const plan = planOf(r), w = drawOf(r), values = valuesOf(r), days = span(plan.days).filter((i) => counted(plan, i)), all = standing(r), last = Math.max(-1, ...days.filter((i) => values[i] !== null)), silent = days.filter((i) => i > last).length, late_ = (i) => all[i].missed || all[i].rest, ended = r.ended !== null && days.some((i) => !r.entries[i] && !late_(i)), early = ended || (silent >= 3 && last >= 0), told = days.filter((i) => r.entries[i] || (r.ended !== null ? (all[i].side !== null || all[i].missed) && r.first + i + late(r) <= r.ended : true));
    const ends = { yesno: [0, 1], words: [1, r.words.length] }[r.kind], c = count(plan, w, values, { ends, range: !early }), chance = (v) => { if (early) return careful(plan, w, v); const q = count(plan, w, v, { range: false }); return q.p; }, p = early ? chance(values) : c.p, of = (i) => w[Math.floor(i / plan.each)], given = days.filter((i) => values[i] !== null), sure = early ? p <= .05 : c.far * 20 <= c.draws;
    const seen = given.map((i) => values[i]), wide = seen.length ? Math.max(...seen) - Math.min(...seen) : 0, mean = (l, f = (i) => values[i]) => (l.length ? sum(l.map(f)) / l.length : null);
    /* the drift: how the second half differs from the first, on each kind of day; and by how many days one kind lies later than the other */
    const half = r.days / 2, move = [1, 0].map((x) => { const a = mean(given.filter((i) => of(i) === x && i < half)), b = mean(given.filter((i) => of(i) === x && i >= half)); return a === null || b === null ? null : b - a; }), drift = move.includes(null) ? null : { on: move[0], off: move[1], both: (move[0] + move[1]) / 2, later: mean(given.filter((i) => of(i)), (i) => i) - mean(given.filter((i) => !of(i)), (i) => i) };
    const empty = days.filter((i) => r.entries[i] && values[i] === null), other = given.filter((i) => r.entries[i].did === false), rest = Math.sqrt(sum(given.map((i) => (values[i] - (of(i) ? c.on.mean : c.off.mean)) ** 2)) / Math.max(1, given.length - 2));
    /* Did the empty days make it? They are filled with the worst answer there was, and it is looked whether anything is seen all the same. */
    const worst = seen.length && ((r.turned ? -r.way : r.way) > 0 ? Math.min : Math.max)(...seen), firm = sure && empty.length ? chance(values.map((v, i) => (empty.includes(i) ? worst : v))) <= .05 : null;
    return { plan, w, values, early, silent: ended ? 0 : silent, count: c, p, sure, firm, of, days: days.length, told: told.length, given: given.length, empty: { on: empty.filter((i) => of(i)).length, off: empty.filter((i) => !of(i)).length }, untold: days.filter(late_).length, other: other.length, drift, wide, rest, changed: given.filter((i) => r.entries[i].was).length };
  }
  /* The same in sentences. type: 'few', 'same', 'seen', 'small' (less than would be worth it) or 'open'. */
  function answer(r, x = result(r)) {
    const c = x.count, d = c.diff, side = (w) => `On the days ${kindOf(r, w)} ${quoted(r)}`, seen = (n) => n.days && Math.round(n.mean * n.days), out = { x, head: '', chance: '', range: '', more: [] }, tell = (...s) => out.more.push(s.filter(Boolean).join(' ')), [lo, hi] = c.range || [null, null], reaches = (v) => (r.way > 0 ? hi >= v : lo <= -v);
    const plain = r.kind === 'yesno' ? `${side(1)}, yes on ${seen(c.on)} of ${c.on.days}. On the others, on ${seen(c.off)} of ${c.off.days}.` : d === null ? '' : `${side(1)}, ${apart(r, d, x.wide)}.`, most = of100(Math.ceil(x.p * 1e9 - 1e-3), 1e9), chance = x.early ? `${x.silent ? `The last ${x.silent} days have no answer` : 'You ended the round early'}, so it is counted more carefully: if it did nothing, chance alone would show as much in ${most.endsWith('every case') ? '' : 'up to '}${most}.` : `If it did nothing, chance alone would show as much in ${of100(c.far, c.draws)}.`;
    if (d === null) { out.type = 'few'; out.head = 'Too few days were entered to compare anything.'; }
    else if (c.same) { out.type = 'same'; out.head = 'Your answer was the same on every day.'; out.chance = 'With this question nothing can be seen. Another one may show more.'; }
    else {
      out.type = x.sure ? 'seen' : c.range && r.worth > 0 && !reaches(r.worth) ? 'small' : 'open';
      out.head = x.sure ? plain : out.type === 'open' ? 'Nothing can be said yet. That is an answer too.' : r.turned ? 'If anything is lost without it, then probably less than would matter to you.' : 'If it helps at all, then probably less than would be worth it to you.'; out.chance = (x.sure ? '' : plain + ' ') + chance;
      if (c.range) { const s = between(r, lo, hi, x.wide); out.range = lo < 0 && hi > 0 ? `Anything ${s} would fit what you saw.` : `What it really does probably lies ${s}.`; } else if (!x.early) out.range = 'There are too few days to say how large it could be.';
      if (x.sure && c.range && r.worth > 0) tell(r.turned ? `You said it would matter from ${asSaid(r, r.way * r.worth)} on.` : `You wanted at least ${asSaid(r, r.way * r.worth)}.`, (r.way > 0 ? lo >= r.worth : hi <= -r.worth) ? 'That was probably reached.' : reaches(r.worth) ? 'Whether it is that much stays open.' : 'That was probably not reached.');
    }
    /* what was expected, beside what came */
    if (r.expect !== null && r.expect !== undefined && d !== null) { const fits = c.range && r.expect >= lo && r.expect <= hi; tell(`You expected ${asSaid(r, r.expect)}.`, c.range && !c.same && (fits ? 'That fits what came back.' : 'That does not fit what came back.')); }
    const lost = x.empty.on + x.empty.off, uneven = Math.abs(x.empty.on - x.empty.off) >= 3, n = x.early && !x.silent ? x.told : x.days, it = (n) => (n === 1 ? 'it' : 'they');
    tell(!x.given ? 'No day was entered.' : `${x.given} of ${x.plan.skip ? `the ${many(n, 'day')} that count${n === 1 ? 's' : ''}` : many(n, 'day')} ${x.given === 1 ? 'was' : 'were'} entered.`, lost && `Left empty: ${x.empty.on || 'none'} ${kindOf(r, 1)} it and ${x.empty.off || 'none'} ${kindOf(r, 0)} it.`,
      x.firm !== null ? (x.firm ? `Even if ${it(lost)} had gone as badly as your worst day, it would have been seen.` : `If ${it(lost)} had gone as badly as your worst day, it would not have been seen.`) : uneven && 'That is uneven. If days were left empty because they went badly, the answer deceives.', x.untold && `${many(x.untold, 'day')} went by without being told in time. That harms nothing: it had nothing to do with what was drawn for ${x.untold === 1 ? 'it' : 'them'}.`);
    if (x.other) tell(`On ${x.other === 1 ? 'one' : x.other} of these days you did otherwise than drawn. ${x.other === 1 ? 'It is counted as it was' : 'They are counted as they were'} drawn all the same. If days could change sides, the good days would choose theirs.`, x.other * 5 >= x.given && d !== null && !c.same && 'If it does something, then probably more than is seen here.');
    if (x.drift && !c.same) { const t = x.drift, much = apart(r, t.both, x.wide), moved = (t.both * t.later) / (r.days / 2); if (Math.abs(t.both) < x.rest / 2 || much.endsWith('difference')) tell('The second half was much like the first.'); else tell(`The second half differs from the first, on both kinds of days taken together: ${much}.`, Math.abs(moved) < Math.max(Math.abs(d), x.rest / 2) / 4 ? 'Early and late days are mixed by the draw, so this does not disturb the comparison.' : `The days ${kindOf(r, 1)} it lay ${t.later > 0 ? 'later' : 'earlier'} on average, so part of the difference may come from this. The chance named above has allowed for it.`, x.sure && Math.sign(t.off) === Math.sign(d) && Math.abs(t.off) >= Math.abs(d) / 2 && `The days ${kindOf(r, 0)} it moved the same way. If it slowly sinks in, it would look like this; but something else may have changed as well.`); }
    if (r.when === 'evening' && asksNight(r.ask) && x.given) tell('You answered in the evening. If that was about the night before, it was counted for the wrong day.');
    if (x.changed) tell(`${x.changed === 1 ? 'One entry was' : x.changed + ' entries were'} changed later.`); return out;
  }

  /* ---- what is kept --------------------------------------------------------------------------------------------------------
     Everything a page keeps or a file brings is looked at before it is used. A round that is not whole is not taken.         */

  const text = (x, most, empty) => typeof x === 'string' && x.length <= most && (empty || !!x.trim()), day = (x) => Number.isInteger(x) && x > 0 && x < 1e5, real = (x) => Number.isFinite(x) && Math.abs(x) <= 1e7;
  function valid(r) {
    try {
      if (!r || !/^[0-9a-f]{16}$/.test(r.id) || !text(r.change, 200) || !text(r.ask, 300) || !['number', 'words', 'yesno'].includes(r.kind) || !text(r.unit, 60, true) || !Array.isArray(r.words) || !['evening', 'morning'].includes(r.when) || ![0, 1, 2, 3].includes(r.lasts) || !Array.isArray(r.free) || !r.free.every((x) => Number.isInteger(x) && x >= 0 && x < 7) || !day(r.first) || !planOf(r)) return false;
      if (r.kind === 'words' ? !(r.words.length >= 2 && r.words.length <= 9 && r.words.every((x) => text(x, 60))) : r.words.length) return false; if (!real(r.worth) || ![1, -1].includes(r.way) || !(r.expect === null || real(r.expect))) return false;
      const u = r.usual; if (!u || !(r.kind === 'number' ? real(u.lo) && real(u.hi) && u.lo < u.hi : r.kind === 'yesno' ? real(u.yes) && u.yes >= 0 && u.yes <= 10 : Array.isArray(u.of10) && u.of10.length === r.words.length && u.of10.every((x) => real(x) && x >= 0))) return false;
      if (!/^[0-9a-f]{32}$/.test(r.half) || !text(r.seal, 40) || !text(r.word, 100, true) || !/^[0-9a-f]{64}$/.test(r.bond) || !Array.isArray(r.said) || r.said.length > parts(planOf(r)) || !r.said.every((x) => x === 0 || x === 1) || !Array.isArray(r.told) || r.told.length !== r.said.length || !r.told.every((x) => Number.isInteger(x)) || !(r.ended === null || day(r.ended)) || !(r.opened === null || day(r.opened)) || !r.entries || typeof r.entries !== 'object') return false;
      return Object.entries(r.entries).every(([i, e]) => /^\d{1,2}$/.test(i) && +i < r.days && e && (e.v === null || (real(e.v) && (r.kind !== 'words' || (Number.isInteger(e.v) && e.v >= 1 && e.v <= r.words.length)) && (r.kind !== 'yesno' || e.v === 0 || e.v === 1))) && (e.was === undefined || (Array.isArray(e.was) && e.was.every((x) => x === null || real(x)))));
    } catch { return false; }
  }
  /* Two sets of rounds together. Of a round that is in both, every answer is kept: what is missing here is added, and where both have an answer for
     one day, the one here stays, unless the other came later as its correction. A copy that does not fit its own draw takes nobody's place, and
     to a round that is over here nothing is added. */
  function merge(mine, theirs) {
    const all = new Map(mine.map((r) => [r.id, r])), over = (r) => r.ended !== null || r.opened !== null, whole = (r) => !broken(r);
    for (const t of theirs) {
      const m = all.get(t.id); if (!m) { all.set(t.id, t); continue; } if (!whole(t) || (whole(m) && (over(m) || m.bond !== t.bond))) continue;
      const [base, more] = whole(m) ? [m, t] : [t, m], r = { ...base, entries: { ...base.entries }, said: (base.said.length < more.said.length && whole(more) ? more : base).said, ended: base.ended ?? more.ended, opened: base.opened ?? more.opened };
      for (const [i, e] of Object.entries(more.entries)) { const o = r.entries[i]; if (!o || (e.v !== o.v && (e.was || []).includes(o.v))) r.entries[i] = e; } r.told = r.said.map((_, i) => Math.min(...[base, more].filter((x) => i < x.told.length).map((x) => x.told[i]))); all.set(t.id, r);
    }
    return [...all.values()].sort((a, b) => a.first - b.first || (a.id < b.id ? -1 : 1));
  }
  /* What is kept is written twice, in turn, each with a number and a mark over all of it. If the power fails while one is written, the
     other is still whole. */
  const markOf = (n, body) => hex(sha256(utf8(n + '|' + body)).slice(0, 8)), pack = (n, state) => { const body = JSON.stringify(state); return `${n}|${markOf(n, body)}|${body}`; };
  /* loose: also when the mark does not fit. Only for the case that neither place is whole. */
  function unpack(t, loose) { const m = /^(\d+)\|([^|]*)\|([\s\S]*)$/.exec(t || ''); if (!m || (!loose && markOf(m[1], m[3]) !== m[2])) return null; try { return { n: +m[1], state: JSON.parse(m[3]) }; } catch { return null; } }

  /* ---- a good question ------------------------------------------------------------------------------------------------
     Simple signs, in English only. They ask back; they never forbid.                                                    */

  const HINTS = [
    ['change', /(\s(and|plus)\s|&|\+|,(?!\s*\d))/i, 'That looks like two changes. If something comes of it, you will not know from which of them.'],
    ['change', /^(be(ing|come|coming)?(?! (in|at|on|up|out|home|back)\b)|feel(ing)?|have more|more (energy|joy|focus|patience|motivation|discipline)|less (stress|worry|anger|fear)|better (sleep|mood|focus)|sleep(ing)? better)\b/i, 'That comes or does not come. What could you do on one day and leave on another?'],
    ['change', /\b(my|our|his|her|their) (wife|husband|partner|girlfriend|boyfriend|son|daughter|child|children|kids?|mother|father|parents|boss|colleagues?|team|friends?|neighbou?rs?|dog|cat)\b/i, 'Is it in your own hands? If someone else has to do it, the draw cannot work.'],
    ['change', /\b(every ?day|daily|always|never|each day|from now on)\b/i, 'Chance will draw the days. So say only what is done on such a day.'],
    ['change', /\b(quit(ting)? my job|new job|divorce|moving house|move house|marry|emigrat\w*)\b/i, 'That cannot be done on one day and left on the next. Take something smaller.'],
    ['ask', /\s(and|plus)\s/i, 'Look at one thing only. With two, one of them nearly always shows something.'],
    ['ask', /\b(this|last|per|a) (week|month|year)\b|\b(in general|overall|usually)\b/i, 'Can you answer this anew for every single day?'],
    ['ask', /^why\b/i, 'Why cannot be counted. Ask how much, how good, or whether.'],
  ];
  const hints = (field, text) => HINTS.filter(([f, sign]) => f === field && sign.test(text || '')).map((h) => h[2]);

  /* ---- what does not belong here ----------------------------------------------------------------------------------------
     Avail is for everyday things. A trial by lot would be wrong for a medicine, an illness, an addiction, an eating disorder or a crisis, and
     with someone who has not agreed to it. The words are found in a simple way, in English and a few in German and Hindi; the page says so.

     Marks over letters are taken off first. ~ is any ending. What only sounds like it (a digital detox, kidney beans) is taken out before.
     Behind the signs stand words that are known even with one slip of the finger.                                              */

  const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f\u093c]/g, '').replace(/[’`´]/g, "'"), sign = (s, more = '') => new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])(${bare(s).replace(/\s*\n\s*/g, '').replace(/~/g, '[\\p{L}\\p{M}]*')})(?![\\p{L}\\p{M}\\p{N}])`, 'iu' + more);
  const slip = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); };      // one letter too many, missing, wrong, or two in the wrong order
  const FINE = sign(String.raw`(digital|phone|screen|news|media|dopamine|internet|instagram) detox|(climate|energy|housing|debt|financial) crisis|crisis (news|meeting|management)s?|kidney beans?|therapy dogs?|sick (joke|day|leave|note)s?|
    painful (task|thing|call|job|part|truth|e?-?mail)s?|medical (text)?(book|school|exam|drama|student)s?|dos(e|es) of (sun|fresh|light|day|nature|humou?r|calm)~|coffee capsules?|capsule wardrobe|(root|ginger) beers?|wine[- ]red|rum balls?|
    smoked (salmon|fish|ham|cheese|tofu|paprika)|((stop|quit|give up|giving up|without|less) drinking|drink(ing)? less) (coffee|tea|water|soda|cola|coke|juice|milk|sugar)|weed (the|my|out|between)|pot plants?|a joint (account|effort|walk|meal|meeting)|
    cash withdrawals?|(glue|heat|nerf|water|toy|nail|staple|massage) guns?|cut(ting)? my ?self (some|off|short|loose)|(reading|series) binge|bing(e|ing)[- ]?(watch|read|listen)~|diet (coke|cola)|fasten (the|my|your|a)|rape ?seed~|no pain,? no gain`, 'g');
  const CARE = [
    ['crisis', String.raw`suicid~|kill(ing)? (my ?self|me)|end(ing)? (my life|it all)|(want|going) to end it|not worth living|feel like dying|(nobody|no one) would miss me|can'?t go on|tak(e|ing) my (own )?life|(want|wish|wanting|like) to (die|be dead)|wanna die|wish i (was|were) dead|better off dead|(don'?t|do not|not) want to (live|be alive|be here|wake up)|
      no (reason|point) (to|in) liv(e|ing)|tired of liv(ing|e)|self[- ]?harm~|(hurt|harm|cut|hit|burn|injur|punish|hang)(e|ing|ting)? (my ?self|my (arm|wrist|leg|skin|bod)~)|^(no |stop |less )?cutting$|overdos~|jump(ing)? (off|from) (a|the) (bridge|roof|building|train)|
      (in|a|my|mental|personal) crisis|crisis line|abuse[ds]?|abusive|raped?|(he|she|they|husband|wife|partner|boyfriend|girlfriend|(step)?(father|mother|dad)|mum|mom|brother|sister|uncle|son|boss) (hit|beat|hurt|slap|kick|chok|threaten|touch)(s|e|es|ed|en|ing|ped)? me|(domestic|his|her|their) violence|(is|gets|got) violent|
      selbstmord~|suizid~|mich (um(zu)?bringen|toten|ritzen|verletzen|schneiden)|(will|mochte|moechte) (nur noch )?sterben|sterben will|nicht mehr leben|(er|sie|mann|freund|vater) schla?e?gt mich|
      आत्महत्या|खुदकुशी|(मरना|मर जाना|जीना नहीं) चाह~|मुझे (मारता|मारती|मारते|पीटता|पीटती)|a+tma?hat?ya|khud ?kh?us+h?i|(mar ?na|mar ja+na|ji+na nahi~|jeena nahi~) cha+h~|mujhe ma+rt[aei]`, 'suicide suicidal'],
    ['medicine', String.raw`medic(ine|ines|in|ation|ations|ated|al)|meds|pills?|drugs?|dos(e|es|age)|prescri(be|bed|ption|ptions)|anti-?depress~|antibiotic~|antihistamin~|pain ?killers?|sleeping (aid|draught)s?|(eye|ear|nose|cough) ?(drops?|syrup|spray)|nasal spray|inhalers?|injection~|vaccin~|chemo~|hormon~|
      steroids?|statins?|beta[- ]?blockers?|blood thinners?|birth control|contracepti~|pacemaker|supplements?|vitamins?|capsules?|creatine|magnesium|zinc|omega[- ]?3|fish oil|probiotic~|lithium|insulin~|metformin|aspirin|ibuprofen|paracetamol|acetaminophen|cortiso~|melatonin~|sertralin~|prozac|lexapro|ritalin|adderall|xanax|valium|benzo~|thyrox~|
      viagra|ozempic|mounjaro|wegovy|cbd|ashwagandha|psilocyb~|microdos~|homeopath~|ayurved~|remed(y|ies)|(my|half|heart|evening|morning|sleep|sleeping|iron|fewer|less|more|two|three|take|taking|skip|skipping) (\S+ )?tablets|(half|one|each|every|sleep|sleeping) (a |of a |fewer |less )?tablets?|(take|taking) (a|my) tablet|a tablet (before|after|with|at night)|
      medikament~|arznei~|tabletten?|pillen?|(schlaf|schmerz)(mittel|tablett~)|antidepressiv~|दवा~|गोली|गोलिया~|इंसुलिन|इन्सुलिन|da[vw]a+(i~)?|goli(ya+n?)?`, 'medicine antidepressant antidepressants painkiller painkillers insulin melatonin prescription'],
    ['illness', String.raw`ill|illness~|sick|sickness|diseas~|disorders?|syndrome|diagnos(is|ed)|symptoms?|cancer|tumou?rs?|diabet~|depress(ed|ion|ive|ionen)|bipolar|panic attacks?|mani[ac]|schizo~|psycho(sis|tic)|anxiety|ptsd|trauma(s|tic)?|ocd|adhd|autis~|epilep~|seizures?|migr(ai|a)ne?s?|asthma~|allerg~|blood (pres+ure|sugar)|cholesterol|
      heart (attack|failure|disease|condition|problem|rhythm|racing)s?|palpitation~|cramps|itching|vertigo|constipat~|diarrh?o?ea|dialysis|hearing voices|my panic|cough(ing)?|(a|my) cold$|expecting a baby|pains?|painful|(head|tooth|back|stomach|tummy|belly|ear|neck) ?aches?|my \S+( \S+)? hurts?|rash|eczema|psoriasis|tinnitus|reflux|heartburn|ulcers?|nausea|infect(ion|ions|ed)|fever|covid|flu|thyroid|arthritis|endometrio~|menopaus~|ibs|dementia|
      alzheimer~|parkinson~|crohn~|colitis|insomnia|apno?ea|burn-?out|pregnan(t|cy)|postpartum|breast-?feed~|surgery|(after|since) (my|the) (operation|stroke|accident)|physio~|therap(y|ist|ies)|chronic|wounds?|bleed(ing|s)?|faint(ed|ing)|dizz(y|iness)|hiv|hepatitis|kidneys?|liver|
      krank~|~schmerz~|schwanger~|angststoe?rung~|blutdruck|बीमार~|~दर्द|गर्भ~|मधुमेह|डायबिटीज|बुखार|b(i+|ee)ma+r~|dard|garbhvati|bukha+r`, 'depression depressed anxiety headache headaches migraine migraines pregnant pregnancy diabetes epilepsy'],
    ['addiction', String.raw`addict~|alcohol~|beers?|wines?|whisk(e)?y|vodka|gin|rum|liquor|champagne|cocktails?|booze|drunk~|hangovers?|(stop|quit|give up|giving up|without|less) drinking|drink(ing)? less|smok(e|ed|er|es|ing)|cigar~|nicotine|vap(e|es|ing)|tobacco|snus|shisha|hookah|cannabis|weed|marijuana|(smok\S+|less|no) pot|a joint|spliff|getting high|poker for money|lottery|scratch ?cards?|
      cocaine|heroin|opioid~|opiate~|meth|ecstasy|mdma|lsd|ketamine|gambl(e|es|er|ing)|betting|casinos?|slot machines?|relaps~|withdrawal|rehab|sober~|bier|biere|wein|rotwein|sekt|schnaps|rauch(en|e|er)|zigarett~|kiff~|drogen?|betrunken|
      शराब~|दारू|सिगरेट~|बीडी|तंबाकू|तम्बाकू|गुटखा|sh?ara+b~|da+ru|b(i+|ee)di|tamba+ku|gutkh?a`, 'alcohol cigarette cigarettes smoking'],
    ['eating', String.raw`anorex~|bulimi~|bing(e|es|ed|ing|eing)|purg(e|es|ed|ing)|laxatives?|calori(e|es)|kcals?|kilojoules?|fast(ing|ed)|(a|water|juice|dry|intermittent|\d+[:/]\d+|\d+[- ]?h~) fast(?= (until|till|for|from|day|on|before|after)|$)|fast (until|till|til|for \d+ ?h~)|fast days?|^fast (every|each|on|once|twice)|eating window|eat(ing)? only (between|after|from|once)|only eat(ing)? (between|after|from|once)|eat(ing)? half|only \S+ all day|no food after (noon|one|two|three|four|[1-4])|starv~|
      (skip|skipping|no|without|miss|missing|leave out|leaving out) (a |my |all |any )?(meals?|br\S*fa?e?st|lunch(es)?|dinners?|suppers?|food)(?! (after|at|in|on (the|my|a|screen)|while|during|with|waste|meeting|photo|deliver|prep|packag))|(no|not|without) eat(ing)?(?= (until|before|for|all|anything|much|enough)|$)|(meals?|breakfast|lunch|dinner|supper) (left out|skipped)|
      eat(ing)? (nothing|only once|once a day|one meal)|eat(ing)? less(?= (in|at|than|for|after|before|until|and|food|every|overall)|$)|(one|1) meal a day|omad|keto~|low[- ]?carb~|diet|diets|dieting|(lo+s(e|ing)|lost|gain(ing)?) (\S+ )?(w(ei|ie)ght|kilos?|pounds|fat)|w(ei|ie)ght loss|my w(ei|ie)ght|(body|belly|burn|burning) ?fat|(get|getting) thin(ner)?|slimming|
      bmi|weigh (my ?self|less)|(did|do|will) i w(ei|ie)gh|(only|just|nothing but) (water|juice|liquids?) (until|till|all|for)|empty stomach (until|till|all)|(juice|tea|liver|body|colon) (cleanse|detox)|detox (tea|juice|drink)|^a (cleanse|detox)$|throw(ing)? up|vomit~|
      fasten|(intervall|heil)fasten|abnehmen|(kein|ohne|weniger|nichts) (abendessen|abendbrot|mittagessen|fru?e?hstu?e?ck|essen)|kalorien|diat|diaet|gewicht|hungern|erbrechen|उपवास|व्रत|वजन|भूखा|भूखे|भूखी|खाना (छोडना|बंद|नही~)|up[vw]a+s|vrat|[vw]a[jz]an|bh(u+|oo)kha|kha+na (chh?odna|band|nahi~)`, 'anorexia bulimia calories'],
    ['danger', String.raw`(less|no|without|little) sleep|sleep(ing)? less|(stay|staying|stayed) (up|awake) (all|the whole) night|up all night|all[- ]?nighters?|((only|just) \S+|two|three|four|[2-4]) hours?( of)? sleep|sleep depriv~|sleep(ing)? (only|just) \S+ hours?|hold(ing)? (my |your )?breath|(no|without( a| my)?) (helmet|seat ?belt|rope|brakes)|
      (text~|phon~|typing|writing|reading|scroll~|film~|messages?) while driving|driv(e|ing) (tired|drunk)|guns?|play(ing)? with (a |the )?(knife|knives|fire)|ohne (helm|gurt|schlaf)`, ''],
    ['others', String.raw`secretly|in secret|behind (his|her|their) back|without (telling|asking)|without (\S+ ){1,2}(knowing|noticing)|(he|she|they|who|and) (does|do)(n't| not) know|not telling (my|him|her|them)|^(my|our|the) (son|daughter|child|children|kids?|baby|toddler|pupils?|students?|husband|wife|partner|mother|father)(?!'| (and (i|me)|monitor))|
      (no|less|fewer|half) .+ for (my|our|the) (son|daughter|child|children|kids?|baby|toddler|pupils?|students?|husband|wife|partner|mother|father)|heimlich|ohne (es )?(ihm|ihr|ihnen) zu sagen|meine? (sohn|tochter|kind|kinder|baby)|chup ?ke se|bina bata~|mer[aei] (beta|beti|bachch?[aeo])|चुपके से|बिना बता~|मेर(ा|ी|े) (बेटा|बेटी|बच्च~)`, ''],
  ].map(([kind, signs, slips]) => ({ kind, sign: sign(signs), slips: slips.split(' ').filter(Boolean) }));
  function care(...texts) {
    for (const { kind, sign, slips } of CARE) for (const t of texts.map((x) => String(x || ''))) { const b = bare(t).trim().replace(FINE, (x) => '·'.repeat(x.length)), m = sign.exec(b), at = m && m.index + m[1].length, w = m ? (b.length === t.length ? t.slice(at, at + m[2].length) : m[2]) : b.toLowerCase().split(/[^\p{L}\p{M}]+/u).find((x) => x.length > 5 && slips.some((k) => slip(x, k))); if (w) return { kind, word: w }; } return null;
  }

  /* ---- what keeps it from happening? -----------------------------------------------------------------------------------------------
     For something one wants to do and does not. The first gap is looked for, in this order, and that gap becomes the change to be
     tried. The sentence speaks of the thing and of today, never of the person.                                             */

  const GAPS = [
    { id: 'forbidden', ask: 'Is it forbidden?', under: 'Not unusual, and not something nobody asked for. Is there a real rule, or someone who may forbid it?', on: 'No, it is only unusual', stop: 'Yes, there is a rule' },
    { id: 'skill', ask: 'Could you do a small piece of it, if everything lay ready?', under: 'This is about the piece, not about you.', on: 'Yes, I could', stop: 'No, I do not know how yet', waits: 'It waits for something you can learn.', change: 'ten minutes of learning one small piece of it' },
    { id: 'means', ask: 'Is everything there that it needs?', under: 'What you work with, what you need to know, an hour, a place, enough rest.', on: 'Yes, it is all there', stop: 'Something is missing', what: 'What is missing?', change: (x) => `${x} laid ready the evening before` },
    { id: 'choice', ask: 'Have you decided how you will do it?', under: 'And on a time for it.', on: 'Yes, I have', stop: 'Not yet', waits: 'It waits for one way to be chosen.', change: 'one way and one hour chosen in the morning' },
    { id: 'answer', ask: 'When a piece of it is done, does anything come back?', under: 'Someone who sees it, something that works, a mark that it moved.', on: 'Yes, something does', stop: 'No, nothing answers', waits: 'It waits for an answer.', change: 'showing someone the piece I did, on the same day' },
  ];

  /* ---- an example, made up from beginning to end ------------------------------------------------------------------------------ */

  function example(today) {
    const made = (what, given, until) => { const r = begin({ free: [5, 6], way: 1, ...what }), w = drawOf(r); r.said = w.slice(0, given.length); r.told = r.said.map((_, i) => i - 1); given.forEach((x, i) => { r.entries[i] = x === '-' ? { v: null } : { v: x === 'yes' ? 1 : x === 'no' ? 0 : /:/.test(x) ? readTime(x.replace('*', '')) : +x.replace('*', ''), did: !x.endsWith('*') }; }); r.opened = until; return r; };
    const walk = made({ change: 'a walk before work', ask: 'How long did I sleep?', kind: 'number', unit: 'hours', when: 'morning', lasts: 0, first: dayOf('2026-10-05'), days: 42, usual: { lo: 315, hi: 495 }, worth: 40, expect: 20, half: '1015866ccfc06555548f3ff3a02d47fa', word: 'river' },
      '7:40 6:10 6:35* 6:15 6:15 6:35 7:35 6:40 8:35 8:10 7:25 7:15 - 6:40 7:00 5:20 5:45 6:45 5:35 8:25 7:45 6:55 7:50 6:55 6:15* 5:50 8:05 6:20 5:55 5:35 - 5:40 5:10 5:50 7:35 6:50 8:15 8:25 8:35 6:50 8:30 9:10'.split(' '), dayOf('2026-11-16'));
    const cup = made({ change: 'half the coffee', ask: 'How was the afternoon?', kind: 'words', words: ['heavy', 'so-so', 'good', 'light'], when: 'evening', lasts: 0, first: dayOf('2026-11-23'), days: 21, usual: { of10: [2, 4, 3, 1] }, worth: 1, expect: .5, half: '2088200b1a359501945f72036e55c605', word: 'cup' },
      '3 3 4 3 2 2 2 1 - 1 4 4 2 2 2* 3 4 2 4 2 2'.split(' '), dayOf('2026-12-13'));
    const book = made({ change: 'the phone left in the hall', ask: 'Did I read in the evening?', kind: 'yesno', when: 'evening', lasts: 0, first: today - 9, days: 28, usual: { yes: 3 }, worth: .4, expect: .3, half: 'c4d5e6f708192a3b4c5d6e7f8091a2b3', word: 'lamp' }, [], null);
    book.said = drawOf(book).slice(0, 10); book.told = book.said.map((_, i) => i - 1); book.said.slice(0, 9).forEach((w, i) => { book.entries[i] = i === 5 ? { v: null } : { v: +(w ? i !== 3 : i === 2), did: i !== 7 }; }); return [walk, cup, book];
  }

  return { dayOf, isoOf, weekday, span, sum, plans, parts, counted, choose, sides, draws, sha256, hex, unhex, sound, fresh, seal, planText, luck, deal, drawn, weigh, whole, count, chanceOf, bet, careful, dice, lifted, notice, has, planOf, bond, drawOf, broken, begin, heard, standing, ahead, takeBack, tell, now, enter, leave, change, valuesOf, CLOCK, isClock, isTime, asksWhen, asksNight, near, twofold, readNumber, readTime, readClock, readMuch, read, value, average, apart, asSaid, between, long, inTime, digits, kindOf, dayName, quoted, of100, result, answer, modelOf, valid, merge, pack, unpack, hints, care, GAPS, example };
});
