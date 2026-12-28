/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Innate: endless worlds, each with a law of its own that no one tells you.
 *
 * A world is a law about rows of stones. A row holds in it or falls. That is all the world ever says.
 *
 *   stone     dark or light, round or square or pointed, large or small
 *   law       a sentence that is true or not true of a row, built from small laws, one inside the other
 *   world     a number, or a word, that always gives the same law
 *   possible  all laws a world like this could have that agree with everything seen so far
 *
 * Nothing is imported. DESIGN.md tells how it came about, and what is known from elsewhere.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Innate = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FORM = 2;                                                      // if the laws below are ever changed, worlds change with them: raise this. Rows and codes of another form are then not taken for this one

  /* ---- stones ----------------------------------------------------------------------------- */

  const WAYS = { shade: ['dark', 'light'], form: ['round', 'square', 'pointed'], size: ['large', 'small'] }, EACH = Object.values(WAYS).flat();
  const STONES = []; for (const size of WAYS.size) for (const form of WAYS.form) for (const shade of WAYS.shade) STONES.push({ shade, form, size });
  const IS = {}; for (const a in WAYS) for (const v of WAYS[a]) IS[v] = STONES.map((s) => s[a] === v);
  const OF = {}; for (const a in WAYS) OF[a] = STONES.map((s) => WAYS[a].indexOf(s[a]));
  const WAY = {}; for (const a in WAYS) for (const v of WAYS[a]) WAY[v] = a;
  const LONGEST = 7;

  /* ---- small laws. Each kind has its test and its sentence. s and u are qualities, w is a way of differing ---- */

  const count = (r, is) => { let n = 0; for (const x of r) if (is[x]) n++; return n; };
  const NUMBER = ['no', 'one', 'two', 'three', 'four'], JOIN = ['and', 'or', 'if'], JOINED = { and: (a, b) => a && b, or: (a, b) => a || b, if: (a, b) => !a || b };
  const two = (t, sentence) => ({ test: ({ p, q }) => { const f = testOf(p), g = testOf(q); return (r) => JOINED[t](f(r), g(r)); }, say: ({ p, q }) => sentence(words(p), words(q)) });
  const KINDS = {
    has: { test: ({ s }) => (r) => r.some((x) => IS[s][x]), say: ({ s }) => `there is at least one ${s} one` },
    none: { test: ({ s }) => (r) => !r.some((x) => IS[s][x]), say: ({ s }) => `there is no ${s} one` },
    exactly: { test: ({ s, n }) => (r) => count(r, IS[s]) === n, say: ({ s, n }) => `there ${n === 1 ? 'is' : 'are'} exactly ${NUMBER[n]} ${s} one${n === 1 ? '' : 's'}` },
    least: { test: ({ s, n }) => (r) => count(r, IS[s]) >= n, say: ({ s, n }) => `there are at least ${NUMBER[n]} ${s} ones` },
    most: { test: ({ s, n }) => (r) => count(r, IS[s]) <= n, say: ({ s, n }) => `there ${n === 1 ? 'is' : 'are'} at most ${NUMBER[n]} ${s} one${n === 1 ? '' : 's'}` },
    even: { test: ({ s }) => (r) => count(r, IS[s]) % 2 === 0, say: ({ s }) => `the number of ${s} ones is even` },
    odd: { test: ({ s }) => (r) => count(r, IS[s]) % 2 === 1, say: ({ s }) => `the number of ${s} ones is odd` },
    more: { test: ({ s, u }) => (r) => count(r, IS[s]) > count(r, IS[u]), say: ({ s, u }) => `there are more ${s} ones than ${u} ones` },
    asmany: { test: ({ s, u }) => (r) => count(r, IS[s]) === count(r, IS[u]), say: ({ s, u }) => `there are as many ${s} ones as ${u} ones` },
    first: { test: ({ s }) => (r) => r.length > 0 && IS[s][r[0]], say: ({ s }) => `the first one is ${s}` },
    last: { test: ({ s }) => (r) => r.length > 0 && IS[s][r[r.length - 1]], say: ({ s }) => `the last one is ${s}` },
    ends: { test: ({ w }) => (r) => !r.length || OF[w][r[0]] === OF[w][r[r.length - 1]], say: ({ w }) => `the two ends are alike in ${w}` },
    endsnot: { test: ({ w }) => (r) => r.length > 0 && OF[w][r[0]] !== OF[w][r[r.length - 1]], say: ({ w }) => `the two ends differ in ${w}` },
    pair: { test: ({ w }) => (r) => { for (let i = 1; i < r.length; i++) if (OF[w][r[i]] === OF[w][r[i - 1]]) return true; return false; }, say: ({ w }) => `somewhere two neighbours are alike in ${w}` },
    nopair: { test: ({ w }) => (r) => { for (let i = 1; i < r.length; i++) if (OF[w][r[i]] === OF[w][r[i - 1]]) return false; return true; }, say: ({ w }) => `no two neighbours are alike in ${w}` },
    beside: { test: ({ s, u }) => (r) => r.every((x, i) => !IS[s][x] || (i > 0 && IS[u][r[i - 1]]) || (i + 1 < r.length && IS[u][r[i + 1]])), say: ({ s, u }) => `every ${s} one has ${s === u ? 'another' : 'a'} ${u} one beside it` },
    apart: { test: ({ s, u }) => (r) => { for (let i = 1; i < r.length; i++) if ((IS[s][r[i]] && IS[u][r[i - 1]]) || (IS[u][r[i]] && IS[s][r[i - 1]])) return false; return true; }, say: ({ s, u }) => (s === u ? `no two ${s} ones stand side by side` : `no ${s} one stands beside a ${u} one`) },
    together: { test: ({ s }) => (r) => { let runs = 0, on = false; for (const x of r) { if (IS[s][x] && !on) runs++; on = IS[s][x]; } return runs <= 1; }, say: ({ s }) => `the ${s} ones stand together, with nothing between them` },
    before: { test: ({ s, u }) => (r) => { let seen = false; for (const x of r) { if (IS[u][x]) seen = true; else if (IS[s][x] && seen) return false; } return true; }, say: ({ s, u }) => `no ${s} one stands anywhere after a ${u} one` },
    mirror: { test: ({ w }) => (r) => { for (let i = 0, j = r.length - 1; i < j; i++, j--) if (OF[w][r[i]] !== OF[w][r[j]]) return false; return true; }, say: ({ w }) => `the row is the same in ${w} from both ends` },
    alike: { test: ({ w }) => (r) => r.every((x) => OF[w][x] === OF[w][r[0]]), say: ({ w }) => `all are alike in ${w}` },
    evenrow: { test: () => (r) => r.length % 2 === 0, say: () => 'the number of stones is even' },
    oddrow: { test: () => (r) => r.length % 2 === 1, say: () => 'the number of stones is odd' },
    row: { test: ({ n }) => (r) => r.length >= n, say: ({ n }) => `there are at least ${NUMBER[n]} stones` },
    /* laws made of laws */
    and: two('and', (p, q) => `${p}, and ${q}`), or: two('or', (p, q) => `either ${p}, or ${q}, or both`), if: two('if', (p, q) => `if ${p}, then ${q}`),
    /* a law that rules only within its scope: the others stand there, and it does not see them */
    among: { test: ({ s, p }) => { const f = testOf(p); return (r) => f(r.filter((x) => IS[s][x])); }, say: ({ s, p }) => `take away all but the ${s} ones: ${words(p)}` },
  };
  const testOf = (law) => KINDS[law.t].test(law), words = (law) => KINDS[law.t].say(law);
  const say = (law) => { const s = words(law); return s[0].toUpperCase() + s.slice(1) + '.'; };
  /* The same as lines, each inner law set further in. From depth six on a single sentence would leave open what belongs to what. */
  function lines(law, deep = 0) {
    const l = (x, d = deep) => ({ deep: d, text: x });
    if (law.t === 'among') return [l(`Take away all but the ${law.s} ones:`), ...lines(law.p, deep + 1)];
    if (law.t === 'and') return [l('Both are true:'), ...lines(law.p, deep + 1), ...lines(law.q, deep + 1)];
    if (law.t === 'or') return [l('At least one of these is true:'), ...lines(law.p, deep + 1), ...lines(law.q, deep + 1)];
    if (law.t === 'if') return [l('If this is true:'), ...lines(law.p, deep + 1), l('then this is true:'), ...lines(law.q, deep + 1)];
    return [l(say(law))];
  }
  const touches = (law, way) => law.w === way || (law.s && WAY[law.s] === way) || (law.u && WAY[law.u] === way);
  const partsOf = (law) => (law.p ? [law, ...partsOf(law.p), ...(law.q ? partsOf(law.q) : [])] : [law]);

  /* How much has to be seen together: 1 a single stone, 2 a number of stones or two places, 3 neighbours, or two numbers,
     4 how two kinds stand to each other. A scope adds one. People find "and" sooner than "or", and "or" sooner than "if". */
  const LOOK = { has: 1, none: 1, first: 1, last: 1, exactly: 2, least: 2, most: 2, alike: 2, ends: 2, endsnot: 2, evenrow: 2, oddrow: 2, row: 2, even: 3, odd: 3, more: 3, asmany: 3, pair: 3, nopair: 3, together: 3, beside: 4, apart: 4, before: 4, mirror: 4 };
  const look = (law) => (law.t === 'among' ? 1 + look(law.p) : law.p ? look(law.p) + look(law.q) + JOIN.indexOf(law.t) : law.s && law.s === law.u ? 3 : LOOK[law.t]);

  /* Where a law speaks of something that is not in the row it still has to say hold or fall. "Every dark one has a round one
     beside it" is true of a row without a dark one, but nobody can know this before they have seen such a row. This gives the
     law once for each place in it where that can happen, read the other way there. */
  const BARE = { beside: ({ s }) => (r) => !count(r, IS[s]), together: ({ s }) => (r) => !count(r, IS[s]), even: ({ s }) => (r) => !count(r, IS[s]), asmany: ({ s, u }) => (r) => !count(r, IS[s]) && !count(r, IS[u]), ends: () => (r) => r.length === 1, endsnot: () => (r) => r.length === 1 };
  function readings(law) {
    const f = testOf(law), { t, s, p, q } = law;
    if (t === 'among') { const inner = testOf(p), only = (r) => r.filter((x) => IS[s][x]); return [(r) => (only(r).length ? f(r) : !f(r)), ...readings(p).map((g) => (r) => { const o = only(r); return o.length ? g(o) : inner(o); })]; }
    if (p) { const a = testOf(p), b = testOf(q); return [...(t === 'if' ? [(r) => a(r) && b(r)] : []), ...readings(p).map((g) => (r) => JOINED[t](g(r), b(r))), ...readings(q).map((g) => (r) => JOINED[t](a(r), g(r)))]; }
    if (!BARE[t]) return []; const bare = BARE[t](law); return [(r) => f(r) !== bare(r)];
  }

  /* Said beside a law when it is told: what it means for a row that has nothing of what it speaks of. */
  function aside(law) {
    const { t, s, u } = law, bare = STONES.findIndex((_, i) => !(s && IS[s][i]) && !(u && t === 'asmany' && IS[u][i])), says = testOf(law)([bare]) ? 'holds' : 'falls';
    if (t === 'if') return 'A row for which the first part is not true holds.'; if (t === 'ends' || t === 'endsnot') return `A single stone ${says}.`;
    return bare < 0 || !(t === 'among' || BARE[t]) ? '' : `A row with no ${s} one${t === 'asmany' ? ` and no ${u} one` : ''} ${says}.`;
  }

  function smallLaws(ways) {                                           // ways: { shade: [...], form: [...], size: [...] } as far as this world differs
    const out = [], q = Object.values(ways).flat(), w = Object.keys(ways), add = (t, x = {}) => out.push({ t, ...x });
    for (const s of q) { add('has', { s }); add('none', { s }); for (const n of [1, 2]) add('exactly', { s, n }); for (const n of [2, 3]) add('least', { s, n }); for (const n of [1, 2]) add('most', { s, n }); add('even', { s }); add('odd', { s }); add('first', { s }); add('last', { s }); add('together', { s }); }
    for (const a of w) { for (const s of ways[a]) for (const u of ways[a]) if (s !== u) { add('more', { s, u }); if (s < u) add('asmany', { s, u }); add('before', { s, u }); } add('ends', { w: a }); add('endsnot', { w: a }); add('pair', { w: a }); add('nopair', { w: a }); add('mirror', { w: a }); add('alike', { w: a }); }
    for (const s of q) for (const u of q) { add('beside', { s, u }); if (s <= u) add('apart', { s, u }); }
    add('evenrow'); add('oddrow'); for (const n of [2, 3, 4]) add('row', { n });
    return out;
  }

  /* ---- chance that always falls the same way for the same world ------------------------------ */

  function luck(seed) {
    let h = 2166136261; for (const c of 'innate ' + FORM + ' ' + seed) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } let a = h >>> 0, b = 0x9e3779b9, c = 0x243f6a88, d = 1;
    const next = () => { const t = (a + b + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0; return t >>> 0; };
    for (let i = 0; i < 16; i++) next();
    const below = (n) => Math.floor((next() / 4294967296) * n); return { below, pick: (l) => l[below(l.length)], next };
  }

  /* ---- how deep a world is, and which stones are in it ---------------------------------------- */

  const SCOPES = [null,
    { shade: ['dark', 'light'], form: ['round', 'square'] },
    { shade: ['dark', 'light'], form: ['round', 'square'], size: ['large', 'small'] },
    { shade: ['dark', 'light'], form: ['round', 'square', 'pointed'], size: ['large', 'small'] }];
  const scope = (depth) => SCOPES[Math.min(depth, 3)];
  const stonesOf = (depth) => { const w = scope(depth); return STONES.map((_, i) => i).filter((i) => w.form.includes(STONES[i].form) && (w.size || STONES[i].size === 'large')); };
  const START = [0, 1, 6, 13, 25, 51, 101], LAST = 999999999999;       // the first world of each depth, and the last number that can be typed
  /* Beyond a hundred one depth more for every ten times as many worlds. Counted in whole numbers: a logarithm may be rounded differently from one machine to the next. */
  const depthOf = (n) => { let d = 1; while (d < 6 && n >= START[d + 1]) d++; if (d === 6) for (let x = 1001; n >= x; x = (x - 1) * 10 + 1) d++; return d; };

  /* Rows on which laws are told apart: every short row, and long ones by chance. Two laws that agree on all of them count as
     one law, and it is always said in its shortest way. The mark of a law is one bit for each row. */
  const ROWS = 1600, probes = {}, simple = {};
  function probesOf(depth) {
    const d = Math.min(depth, 3); if (probes[d]) return probes[d];
    const st = stonesOf(d), rows = [], c = luck('probes ' + d); let layer = [[]];
    for (let n = 1; n <= (st.length > 8 ? 2 : 3); n++) { layer = layer.flatMap((r) => st.map((s) => r.concat(s))); rows.push(...layer); }
    while (rows.length < ROWS) rows.push(Array.from({ length: 3 + c.below(LONGEST - 2) }, () => c.pick(st)));
    return (probes[d] = rows);
  }
  const mark = (f, rows) => { const m = new Uint32Array(ROWS / 32); rows.forEach((r, i) => { if (f(r)) m[i >> 5] |= 1 << (i & 31); }); return m; };
  const nameOf = (m) => { let a = 0x811c9dc5, b = 0x1b873593; for (const x of m) { a = Math.imul(a ^ x, 0x01000193) ^ (a >>> 15); b = Math.imul(b ^ (x >>> 7) ^ (x << 9), 0xcc9e2d51) ^ (b >>> 13); } return (a >>> 0) * 1048576 + (b >>> 12); };
  const bits = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
  const shareOf = (m) => { let s = 0; for (const x of m) s += bits(x); return s / ROWS; };
  const fair = (share) => share >= .25 && share <= .75;                // a world where nearly everything holds, or nearly nothing, has nothing to show

  /* All small laws of a depth that really differ. */
  function small(depth) {
    const d = Math.min(depth, 3); if (simple[d]) return simple[d];
    const rows = probesOf(d), seen = new Set(), laws = [], tests = [], marks = [];
    for (const law of smallLaws(scope(d))) { const f = testOf(law), m = mark(f, rows), id = nameOf(m); if (seen.has(id)) continue; const s = shareOf(m); if (s === 0 || s === 1) continue; seen.add(id); laws.push(law); tests.push(f); marks.push(m); }
    return (simple[d] = { laws, tests, marks, seen, rows });
  }
  /* The mark of a larger law, put together from the marks of its small laws. Inside a scope these are judged on the rows as the scope leaves them. */
  const views = {}, YES = { t: 'yes' }, NO = { t: 'no' };
  function markOf(law, within = []) {
    const { t, s, p, q } = law;
    if (t === 'among') return markOf(p, [...within, s].sort());
    if (law === YES || law === NO) return new Uint32Array(ROWS / 32).fill(t === 'yes' ? 0xffffffff : 0);
    if (p) { const a = markOf(p, within), b = markOf(q, within); return a.map((x, i) => (t === 'and' ? x & b[i] : t === 'or' ? x | b[i] : ~x | b[i])); }
    const v = (views[within] ||= view(within)); if (!v.marks.has(law)) { const f = testOf(law), says = v.rows.map(f), m = new Uint32Array(ROWS / 32); v.at.forEach((k, i) => { if (says[k]) m[i >> 5] |= 1 << (i & 31); }); v.marks.set(law, m); }
    return v.marks.get(law);
  }
  /* what a scope leaves of the rows. Many of them become the same, so each is judged only once */
  function view(within) {
    const seen = new Map(), rows = [], at = small(3).rows.map((r) => { const l = r.filter((x) => within.every((k) => IS[k][x])), k = l.join(); if (!seen.has(k)) { seen.set(k, rows.length); rows.push(l); } return seen.get(k); });
    return { rows, at, marks: new Map(within.length ? [] : small(3).laws.map((l, i) => [l, small(3).marks[i]])) };
  }
  /* All laws that rule within one scope. */
  let ones = null;
  function scopes() {
    if (ones) return ones; const { laws: inner, seen } = small(3), laws = [], marks = [], names = new Map();
    for (const s of EACH) for (const p of inner) { if (touches(p, WAY[s])) continue; const law = { t: 'among', s, p }, m = markOf(law), id = nameOf(m); if (!fair(shareOf(m)) || seen.has(id) || names.has(id)) continue; names.set(id, laws.length); laws.push(law); marks.push(m); }
    return (ones = { laws, marks, names, tests: laws.map(testOf) });
  }
  /* All laws made of two small ones. Kept as numbers: which way of joining, which two. A person may make worlds in which
     fewer rows hold, or more, than in those that chance makes. */
  const twos = {}, enough = (share) => share >= .05 && share <= .95;
  function pairs(byHand = false) {
    if (twos[byHand]) return twos[byHand];
    const { marks, seen } = small(3), names = new Map(), list = [], m = new Uint32Array(ROWS / 32), all = marks.map((a) => shareOf(a) * ROWS), good = byHand ? enough : fair;
    const add = (k, i, j, hold) => {
      if (!good(hold / ROWS)) return; const a = marks[i], b = marks[j]; for (let x = 0; x < m.length; x++) m[x] = k === 0 ? a[x] & b[x] : k === 1 ? a[x] | b[x] : ~a[x] | b[x];
      const id = nameOf(m); if (!seen.has(id) && !names.has(id)) { names.set(id, list.length); list.push(k * 4194304 + i * 2048 + j); }
    };
    for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) {
      const a = marks[i], b = marks[j]; let n = 0; for (let x = 0; x < a.length; x++) n += bits(a[x] & b[x]);   // from the rows for which both hold follow all four
      add(0, i, j, n); add(1, i, j, all[i] + all[j] - n); add(2, i, j, ROWS - all[i] + n); add(2, j, i, ROWS - all[j] + n);
    }
    return (twos[byHand] = { list: Int32Array.from(list), names });
  }
  const pairLaw = (x) => ({ t: JOIN[x >> 22], p: small(3).laws[(x >> 11) & 2047], q: small(3).laws[x & 2047] });

  /* ---- the law of a world -------------------------------------------------------------------- */

  /* First a kind of law, then a law of that kind: otherwise the kinds with many laws would crowd out the others. */
  const byKind = {};
  function some1(c, d, but) {
    const kinds = (byKind[d] ||= Object.values(small(d).laws.reduce((m, l) => { (m[l.t] ||= []).push(l); return m; }, {})));
    for (;;) { const law = c.pick(c.pick(kinds)); if (!but || !touches(law, but)) return law; }
  }
  const among = (c) => { const s = c.pick(EACH); return { t: 'among', s, p: some1(c, 3, WAY[s]) }; };   // among dark ones nothing is said about shade: there it is settled
  const joined = (c, ways = 3) => ({ t: JOIN[c.below(ways)], p: some1(c, 3), q: some1(c, 3) });
  const clear = (law, way) => !partsOf(law).some((x) => (x.t === 'among' ? WAY[x.s] === way : !x.p && touches(x, way)));
  /* One part more: a small law beside what is there, or a scope around it. */
  function added(law, c) {
    const s = c.pick(EACH), p = some1(c, 3); if (c.below(3) === 0 && clear(law, WAY[s])) return { t: 'among', s, p: law };
    return c.below(2) ? { t: c.pick(JOIN), p, q: law } : { t: c.pick(JOIN), p: law, q: p };
  }
  /* Every part has to count: if a small law in it were taken as settled, or a scope left out, at least one row in a hundred would be answered otherwise. */
  const swap = (law, part, by) => (law === part ? by : law.p ? { ...law, p: swap(law.p, part, by), ...(law.q && { q: swap(law.q, part, by) }) } : law);
  function counts(law) {
    const whole = markOf(law), parts = partsOf(law), least = parts.filter((x) => !x.p); if (new Set(least).size < least.length) return false;
    return parts.every((x) => (x.t === 'among' ? [x.p] : x.p ? [] : [YES, NO]).every((by) => markOf(swap(law, x, by)).reduce((n, y, i) => n + bits(y ^ whole[i]), 0) >= ROWS / 100));
  }
  /* A law of depth six and more: two parts to begin with, and one part more for every depth. */
  function grown(depth, c) {
    for (;;) {
      let law = c.below(2) ? among(c) : joined(c), deep = 5;
      for (let k = 0; deep < depth && k < 40 * (depth - 5); k++) { const next = added(law, c); if (fair(shareOf(markOf(next))) && counts(next)) { law = next; deep++; } }
      if (deep === depth) return law;
    }
  }
  const simpler = (id, depth) => small(3).seen.has(id) || (depth > 5 && (scopes().names.has(id) || pairs().names.has(id)));
  function born(depth, c) {
    for (;;) {
      const law = depth <= 3 ? some1(c, depth) : depth === 4 ? among(c) : depth === 5 ? joined(c) : grown(depth, c), m = depth <= 3 ? mark(testOf(law), probesOf(depth)) : markOf(law);
      if (fair(shareOf(m)) && (depth <= 3 || !simpler(nameOf(m), depth))) return law;       // not simpler than it says
    }
  }

  const BEGIN = [{ t: 'has', s: 'dark' }, { t: 'first', s: 'round' }, { t: 'nopair', w: 'shade' }, { t: 'more', s: 'dark', u: 'light' }, { t: 'beside', s: 'dark', u: 'round' }];
  /* The worlds from the sixth to the hundredth in their order. Each depth begins with what a single stone shows and goes on to
     what needs the whole row, with a lighter one now and then. At depth two and three every law uses what is new there. No
     law comes twice or as the plain reverse of another, and one is not followed by others of its family. */
  const FAMILY = {}; ['has none exactly least most', 'even odd evenrow oddrow', 'more asmany', 'first last', 'ends endsnot mirror', 'pair nopair alike', 'beside apart', 'together before', 'row'].forEach((l, i) => l.split(' ').forEach((t) => { FAMILY[t] = i; }));
  const family = (law) => partsOf(law).filter((x) => !x.p).map((x) => FAMILY[x.t]).sort().join(), WEIGHT = { 2: '1232344', 3: '123342341344' }, lists = {};
  function inOrder(d) {
    if (lists[d]) return lists[d];
    const c = luck('order ' + d), n = START[d + 1] - START[d], out = [], names = new Set(), isNew = (l) => (d === 2 ? touches(l, 'size') : d > 3 || l.s === 'pointed' || l.u === 'pointed');
    for (let tries = 0; out.length < n; tries++) {                      // when nothing of the wanted weight can be found, the next best is taken
      const i = out.length, weight = d < 4 ? +WEIGHT[d][i] : 2 + Math.round((d === 4 ? 3 : 6) * i / (n - 1) * (i % 3 === 2 ? .5 : 1)), before = out.slice(tries < 400 ? -3 : -1).map(family);
      const law = d < 4 ? some1(c, d) : d === 4 ? among(c) : joined(c, i < 9 ? 1 : i < 18 ? 2 : 3); if (Math.abs(look(law) - weight) > (tries < 800 ? 0 : 1) || !isNew(law) || before.includes(family(law)) || (d === 4 && i && out[i - 1].s === law.s)) continue;
      const m = d < 4 ? mark(testOf(law), probesOf(d)) : markOf(law), id = nameOf(m); if (!fair(shareOf(m)) || names.has(id) || (d > 3 && simpler(id, d))) continue; names.add(id); names.add(nameOf(m.map((x) => ~x))); out.push(law); tries = 0;
    }
    return (lists[d] = out);
  }

  /* id: a whole number from 1, or { word, depth }, or { code } of a world that someone made. The same word is the same world,
     however a device writes its letters and blanks, and whatever it hides between them. seed is what all these have in common. */
  const plain = (word) => String(word).normalize('NFKC').replace(/[\u00ad\u200b\u2060\ufeff]/g, '').trim().replace(/\s+/g, ' ');
  function world(id) {
    const no = (what) => { throw new Error(what); }, made = (name, depth, law, seed) => ({ id: name, depth, law, seed, holds: testOf(law), stones: stonesOf(depth), says: say(law) });
    if (id && typeof id === 'object' && id.code !== undefined) { const law = readCode(id.code), code = law && makeCode(...(law.p ? [law.p, law.t, law.q] : [law])); return law ? made({ code }, need(law), law, code) : no('This is not a world. Look at the code again.'); }
    if (id && typeof id === 'object') { const word = plain(id.word ?? ''), depth = Math.max(1, Math.min(12, Math.floor(id.depth) || 2)), seed = `word ${plain(word.toLowerCase())} ${depth}`; return word ? made({ word, depth }, depth, born(depth, luck(seed)), seed) : no('Write a word or a name.'); }
    const n = typeof id === 'number' ? id : NaN; if (!(Number.isInteger(n) && n >= 1 && n <= LAST)) no(`Write a whole number from 1 to ${LAST.toLocaleString('en')}.`);
    const depth = depthOf(n), seed = 'world ' + n; return made(n, depth, n <= BEGIN.length ? BEGIN[n - 1] : depth <= 5 ? inOrder(depth)[n - START[depth]] : born(depth, luck(seed)), seed);
  }
  /* A world made by a person for another: one small law, or two joined. Its code hides the law from the eye, not from a program. */
  const LETTERS = 'bcdfghjkmnpqrstvwxyz23456789', check = (x) => Math.imul(x ^ 0x5bd1e9 ^ (FORM << 20), 0x9e3779b1) >>> 17, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const need = (law) => (law.p ? 5 : [1, 2, 3].find((d) => small(d).laws.some((l) => same(l, law))));
  function makeCode(p, how, q) {
    const { laws, seen } = small(3), at = (l) => laws.findIndex((x) => same(x, l)), i = at(p), j = how ? at(q) : 0; if (i < 0 || j < 0) throw new Error('This law is not one of the small laws.');
    if (how) {
      const m = markOf({ t: how, p: laws[i], q: laws[j] }), share = shareOf(m); if (seen.has(nameOf(m))) throw new Error('Joined, these two say no more than one law alone. Choose another.');
      if (!enough(share)) throw new Error(`With these two, ${share === 0 || share === 1 ? 'every' : 'nearly every'} row ${share > .5 ? 'holds' : 'falls'}. There would be nothing to find. Choose another.`);
    }
    const x = (how ? JOIN.indexOf(how) : 3) * 65536 + i * 256 + j; let n = (x ^ (check(x) * 53 & 0x3ffff)) * 32768 + check(x), s = ''; for (let c = 0; c < 7; c++) { s = LETTERS[n % 28] + s; n = Math.floor(n / 28); } return 'innate-' + s;
  }
  function readCode(code) {
    const m = /innate[\s\-\u2010-\u2015]*([a-z0-9]{7})(?![a-z0-9])/i.exec(String(code)) || /^\s*([a-z0-9]{7})\s*$/i.exec(String(code)); if (!m) return null; let n = 0; for (const c of m[1].toLowerCase()) { const i = LETTERS.indexOf(c); if (i < 0) return null; n = n * 28 + i; }
    const sum = n % 32768, x = Math.floor(n / 32768) ^ (sum * 53 & 0x3ffff), { laws } = small(3); if (x < 0 || x >= 262144 || check(x) !== sum) return null;
    const p = laws[(x >> 8) & 255], q = laws[x & 255], k = x >> 16; return !p || (k < 3 && !q) ? null : k === 3 ? p : { t: JOIN[k], p, q };
  }

  /* ---- what is still possible ----------------------------------------------------------------
     Every law a world of this depth could have: up to depth three all small laws, at depth four all that rule within one
     scope, at depth five all that are made of two. From depth six on they are too many to be listed; then it is all the
     simpler ones and many deep ones by chance, always with the true one among them. */
  function possible(w) {
    const deep = w.depth > 5, base = small(w.depth), two = w.depth > 4 ? pairs(w.id.code !== undefined) : { list: [], names: new Map() }, n1 = w.depth < 4 || deep ? base.laws.length : 0, n2 = n1 + two.list.length;
    const some = w.depth === 4 || deep ? scopes() : { laws: [], marks: [], tests: [], names: new Map() }, extra = some.laws.slice(), marks = some.marks.slice(), tests = some.tests.slice(), names = new Map(some.names);
    const put = (law, m, f, id) => { names.set(id, extra.length); extra.push(law); marks.push(m); tests.push(f); }, truth = w.depth < 4 ? mark(w.holds, base.rows) : markOf(w.law), name = nameOf(truth);
    if (deep) {
      const c = luck('others in ' + w.seed);
      for (let i = 0; i < 1600; i++) { let law = c.below(2) ? among(c) : joined(c); for (let k = c.below(w.depth - 5); k >= 0; k--) law = added(law, c); const m = markOf(law), id = nameOf(m); if (fair(shareOf(m)) && !names.has(id) && !simpler(id, 6)) put(law, m, testOf(law), id); }
    }
    let own = n1 ? base.marks.findIndex((m) => nameOf(m) === name) : -1; if (own < 0 && two.names.has(name)) own = n1 + two.names.get(name); if (own < 0) { if (!names.has(name)) put(w.law, truth, w.holds, name); own = n2 + names.get(name); }
    const total = n2 + extra.length, alive = new Uint8Array(total).fill(1), one = new Uint8Array(base.laws.length), weights = base.laws.map(look), chance = luck('named'); let left = total, out = null;
    const pairAt = (i) => two.list[i - n1], lawAt = (i) => (i === own ? w.law : i < n1 ? base.laws[i] : i < n2 ? pairLaw(pairAt(i)) : extra[i - n2]);
    const weightAt = (i) => { if (i < n1) return weights[i]; if (i >= n2) return look(extra[i - n2]); const x = pairAt(i); return weights[(x >> 11) & 2047] + weights[x & 2047] + (x >> 22); };
    /* judge takes the row, says answers for one law after the other */
    let row = []; const judge = (r) => { row = r; if (n2) for (let i = 0; i < one.length; i++) one[i] = base.tests[i](r) ? 1 : 0; };
    const says = (i) => { if (i === own) return +w.holds(row); if (i < n1) return one[i]; if (i >= n2) return +tests[i - n2](row); const x = pairAt(i), a = one[(x >> 11) & 2047], b = one[x & 2047], k = x >> 22; return k === 0 ? a & b : k === 1 ? a | b : (a ^ 1) | b; };
    /* one answer of the world: which laws does it leave? One of those that go is kept to be named, the plainest. */
    function see(r, held) {
      judge(r); let gone = 0, best = 99, ties = 0, named = -1;
      for (let i = 0; i < total; i++) if (alive[i] && says(i) !== +held) { alive[i] = 0; gone++; const k = weightAt(i); if (k < best) { best = k; ties = 0; } if (k === best && chance.below(++ties) === 0) named = i; }
      left -= gone; out = named < 0 ? null : lawAt(named); return gone;
    }
    const draw = (l, limit, c) => { if (l.length <= limit) return l; for (let k = 0; k < limit; k++) { const j = k + c.below(l.length - k); [l[k], l[j]] = [l[j], l[k]]; } return l.slice(0, limit); };
    const still = (limit, c) => { const l = []; for (let i = 0; i < total; i++) if (alive[i]) l.push(i); return draw(l, limit, c); };
    /* laws that a person may well have in mind, whether they still fit or not: up to depth four all of them, beyond it those that are right for seven rows in ten. And the rows on which such a law and the true one part */
    const wordAt = (i, x) => { if (i < n1) return base.marks[i][x]; if (i >= n2) return marks[i - n2][x]; const y = pairAt(i), a = base.marks[(y >> 11) & 2047][x], b = base.marks[y & 2047][x], k = y >> 22; return k === 0 ? a & b : k === 1 ? a | b : ~a | b; };
    function near(limit, c) { const l = [], far = deep || w.depth > 4 ? ROWS * .3 : ROWS; for (let i = 0; i < total; i++) { if (i === own) continue; let d = 0; for (let x = 0; x < truth.length && d <= far; x++) d += bits(wordAt(i, x) ^ truth[x]); if (d <= far) l.push(i); } return draw(l, limit, c); }
    const parting = (i) => base.rows.filter((_, r) => (wordAt(i, r >> 5) ^ truth[r >> 5]) >>> (r & 31) & 1);
    const splits = (r, list) => { judge(r); let y = 0; for (const i of list) y += says(i); return y; };
    return { see, some: still, near, parting, judge, says, splits, lawAt, total, alive, own, get left() { return left; }, get out() { return out; } };
  }

  /* ---- rows that tell ------------------------------------------------------------------------ */

  const key = (r) => r.join();
  function candidates(w, tried, c, many) {
    const out = new Map(), st = w.stones, add = (r) => { if (r.length >= 1 && r.length <= LONGEST && !tried.has(key(r))) out.set(key(r), r); };
    const old = [...tried.values()];
    for (let i = 0; i < many; i++) {
      if (old.length && i % 2) { const r = c.pick(old).slice(), at = c.below(r.length); const how = c.below(3); if (how === 0) r[at] = c.pick(st); else if (how === 1) r.splice(at, 1); else r.splice(at, 0, c.pick(st)); add(r); }
      else add(Array.from({ length: 1 + c.below(i % 5 ? 5 : LONGEST) }, () => c.pick(st)));
    }
    return [...out.values()];
  }
  /* A row whose answer would leave as few laws as possible, whatever it is. Of equally telling ones, the shortest. While more than one law is left there is always such a row. */
  function telling(w, p, tried, c) {
    const list = p.some(1500, c); let best = null;
    const among = (rows) => { for (const r of rows) { const y = p.splits(r, list), off = Math.abs(y / list.length - .5) + r.length * .004; if (y && y < list.length && (!best || off < best.off)) best = { r, off }; } };
    for (let k = 0; k < 6 && (!best || best.off > .1); k++) among(candidates(w, tried, c, 260)); if (!best) among(probesOf(w.depth));    // two laws that count as two differ on at least one of these
    return best && best.r;
  }
  /* When one law is left no row takes away more, but a person may still not see it. Then what helps is a row that differs by one
     stone from one that was laid, and is answered the other way. */
  function turning(w, tried, c) {
    const out = [], add = (r, h) => { if (r.length && r.length <= LONGEST && !tried.has(key(r)) && w.holds(r) !== h) out.push(r); };
    for (const r of tried.values()) { const h = w.holds(r); for (let i = 0; i <= r.length; i++) { if (i < r.length) add([...r.slice(0, i), ...r.slice(i + 1)], h); for (const x of w.stones) { add([...r.slice(0, i), x, ...r.slice(i)], h); if (i < r.length) add([...r.slice(0, i), x, ...r.slice(i + 1)], h); } } }
    return out.length ? c.pick(out) : null;
  }
  /* The world asks back: rows not yet seen, some that hold and some that fall, picked so that an idea which is only nearly right
     is found out. Nothing is asked that rests on a case the person has seen no example of, unless there is no other row. */
  function asks(w, p, tried, c, many = 6) {
    const laid = [...tried.values()], unseen = readings(w.law).filter((g) => !laid.some((r) => g(r) !== w.holds(r))), used = new Map(tried), out = [], nearly = p.near(400, c), rivals = new Map(); let yes = 0;
    for (const i of nearly) rivals.set(i, 1); for (const i of p.some(400, c)) if (i !== p.own) rivals.set(i, 3);
    while (out.length < many) {
      const i = out.length, needYes = many - i <= 2 - yes, needNo = many - i <= 2 - (i - yes); let best = null; if (!rivals.size) for (const k of nearly) rivals.set(k, 1);
      /* rows by chance, and some on which a few of the ideas still standing are sure to fail */
      const sure = rivals.size ? [1, 2, 3, 4].flatMap(() => { const l = p.parting(c.pick([...rivals.keys()])); return Array.from({ length: Math.min(12, l.length) }, () => c.pick(l)); }).filter((r) => !used.has(key(r))) : [];
      for (let round = 0; !best && round < 20; round++) for (const r of [...candidates(w, used, c, 180), ...(round ? [] : sure)]) {
        const h = w.holds(r); if (r.length < 2 || (needYes && !h) || (needNo && h) || (h ? yes : i - yes) >= many - 2) continue;
        p.judge(r); let worth = 0; for (const [k, v] of rivals) if (p.says(k) !== +h) worth += v; worth = worth * (r.length > 5 ? .8 : 1) + (h === (i % 2 === 0) ? .4 : 0) - Math.abs(r.length - 4) * .1; if (unseen.some((g) => g(r) !== h)) worth -= 1e6;
        if (!best || worth > best.worth) best = { r, h, worth };
      }
      if (!best) break; used.set(key(best.r), best.r); out.push({ row: best.r, holds: best.h }); if (best.h) yes++;
      p.judge(best.r); let found = 0; for (const k of [...rivals.keys()]) if (p.says(k) !== +best.h) { rivals.delete(k); found++; } if (!found) rivals.clear();
    }
    for (let i = out.length - 1; i > 0; i--) { const j = c.below(i + 1);[out[i], out[j]] = [out[j], out[i]]; } return out;
  }
  /* Two rows of which one holds and one falls, and only a single stone lies between them: there the law shows itself. */
  function edges(seen) {
    const out = [], one = (a, b) => { if (a.length === b.length) { let d = 0, at = -1; a.forEach((x, i) => { if (x !== b[i]) { d++; at = i; } }); return d === 1 ? { at, kind: 'other' } : null; } if (b.length !== a.length + 1) return null; for (let i = 0; i < b.length; i++) if (key(b.slice(0, i).concat(b.slice(i + 1))) === key(a)) return { at: i, kind: 'more' }; return null; };
    for (const a of seen) for (const b of seen) if (a.holds && !b.holds) { const d = one(a.row, b.row), e = d ? null : one(b.row, a.row); if (d) out.push({ holds: a.row, falls: b.row, at: d.at, kind: d.kind, in: 'falls' }); else if (e) out.push({ holds: a.row, falls: b.row, at: e.at, kind: e.kind, in: 'holds' }); }
    return out;
  }

  return { FORM, LAST, STONES, WAYS, LONGEST, world, makeCode, readCode, smallLaws: () => small(3).laws, possible, telling, turning, asks, edges, say, lines, aside, testOf, luck, depthOf, stonesOf, scope, inside: { small, scopes, pairs, pairLaw, inOrder, smallLaws, probesOf, KINDS, grown, counts, partsOf, readings, look, family, mark, markOf, nameOf, shareOf, fair } };
});
