/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* What Sustain counts, counted a second time in the slowest and plainest way: by looking at every possible group of parts, and by a
   clock that goes day by day. And how it reads: lines.txt holds lines as people write and paste them, and beside each what must be
   understood. The sentences are tested in says.js, the page in page.mjs. The numbers of the last good run are kept in results/.      node tests/test.js */
const fs = require('fs'), path = require('path'), S = require('../source/sustain.js'), W = require('../source/words.js'); let good = 0; const bad = []; const ok = (c, what) => { if (c) good++; else bad.push(what); };
let seed = 20261223; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); };

/* a thing made up by chance: up to 9 parts, needs with and without choice, some from outside, some not said */
function made() {
  const n = 2 + rnd(8), parts = Array.from({ length: n }, (_, i) => ({ name: 'p' + i, needs: null, outside: false, lasts: rnd(3) ? 0 : 1 + rnd(9) }));
  for (const p of parts) { const k = rnd(10); if (k < 2) p.outside = true; else if (k < 9) { p.needs = Array.from({ length: rnd(8) ? 1 + rnd(3) : 0 }, () => [...new Set(Array.from({ length: rnd(3) ? 1 : 2 }, () => rnd(n)))]); if (!rnd(12)) p.outside = true; } }
  return { parts, wholes: [{ name: 'w', at: -1, parts: [...new Set(Array.from({ length: 1 + rnd(4) }, () => rnd(n)))] }], seen: [] };
}
const inSet = (set, i) => (set >> i) & 1, all = (n) => (1 << n) - 1, toSet = (on) => on.reduce((s, x, i) => (x ? s | (1 << i) : s), 0), bits = (list) => list.reduce((s, i) => s | (1 << i), 0), count = (s) => s.toString(2).replace(/0/g, '').length;
const met = (m, i, set) => m.parts[i].needs && m.parts[i].needs.every((g) => g.some((x) => inSet(set, x)));
/* A group stands if each of its parts comes from outside or has every need met within the group. What can hold is all such groups together. */
function slowHolds(m, gone = 0, given = 0) { const n = m.parts.length; let sum = 0; for (let s = 0; s <= all(n); s++) { if (s & gone) continue; let stands = true; for (let i = 0; i < n && stands; i++) if (inSet(s, i) && !m.parts[i].outside && !inSet(given, i) && !met(m, i, s)) stands = false; if (stands) sum |= s; } return sum; }
/* A group is closed if it holds everything from outside and every part whose needs are met in it. What can start is what lies in every closed group. */
function slowStarts(m, given = 0, gone = 0) { const n = m.parts.length; let common = all(n); for (let s = 0; s <= all(n); s++) { let closed = true; for (let i = 0; i < n && closed; i++) if (!inSet(s, i) && !inSet(gone, i) && (m.parts[i].outside || inSet(given, i) || met(m, i, s))) closed = false; if (closed) common &= s; } return common; }
/* one part after the other, as it would really go */
const grow = (m, set) => { for (let again = true; again;) { again = false; for (let i = 0; i < m.parts.length; i++) if (!inSet(set, i) && (m.parts[i].outside || met(m, i, set))) { set |= 1 << i; again = true; } } return set; };
/* The clock. These parts are taken away on day 0 and, if back is given, carried back on that day. What lacks something counts its days
   and goes when they are over. What lacks nothing comes back. */
function clock(m, H, gone, back) {
  const n = m.parts.length, end = new Array(n).fill(null), since = new Array(n).fill(null); let on = H & ~bits(gone), returned = false; gone.forEach((i) => { end[i] = 0; });
  for (let t = 0; t <= 400; t++) {
    const fall = () => { for (let again = true; again;) { again = false; for (let i = 0; i < n; i++) if (inSet(on, i)) { if (m.parts[i].outside || met(m, i, on)) since[i] = null; else { if (since[i] === null) since[i] = t; if (t - since[i] >= m.parts[i].lasts) { on &= ~(1 << i); since[i] = null; end[i] = t; again = true; } } } } };
    fall(); if (t === back) { returned = true; on = grow(m, on | bits(gone)); fall(); } if ((back === undefined || returned) && !since.some((x, i) => x !== null && inSet(on, i))) break;
  }
  return { on, end };
}

let tangle = null, models = 0, lit = 0, falls = 0, days = 0, outside = 0;
for (let r = 0; r < 2500; r++) {
  const m = made(), n = m.parts.length, H = slowHolds(m), L = slowStarts(m); models++;
  ok(toSet(S.holds(m)) === H, 'what can hold'); ok(toSet(S.starts(m).map((s) => s >= 0)) === L, 'what can start'); ok((L & ~H) === 0, 'what starts also holds');
  const st = S.states(m); ok(st.every((s, i) => s === (m.parts[i].outside ? 'outside' : !m.parts[i].needs ? 'open' : !inSet(H, i) ? 'falls' : inSet(L, i) ? 'starts' : 'lit')), 'states');
  /* the fewest to be lit, among everything that does not stand yet: also among what cannot hold by itself, like a match */
  const todo = H & ~L, sp = S.sparks(m); if (todo) lit++;
  let least = 99, many = 0, match = false; if (todo) for (let s = 1; s <= all(n); s++) { if (s & L) continue; const k = count(s); if (k > least) continue; if ((grow(m, s) & todo) === todo) { if (k < least) { least = k; many = 0; match = false; } many++; if (s & ~H) match = true; } } if (match) outside++;
  ok(sp.exact && sp.size === (todo ? least : 0) && (!todo || (sp.sets.length === (least === 1 ? many : Math.min(many, 6)) && !!sp.more === (least > 1 && many > 6) && sp.sets.every((s) => (grow(m, bits(s)) & todo) === todo))), `the fewest to be lit: ${sp.size} and ${least}, ${sp.sets.length} of ${many}`);
  /* one or two parts end */
  if (H) for (let t = 0; t < 2; t++) {
    const can = S.list(S.holds(m)), gone = [...new Set(Array.from({ length: 1 + rnd(2) }, () => can[rnd(can.length)]))], G = bits(gone), f = S.fall(m, gone), stay = slowHolds(m, G), c = clock(m, H, gone); falls++;
    ok(bits(f.stays) === (stay & H) && bits(f.ended.map((e) => e.i)) === (H & ~stay), 'what falls and what stays'); ok(f.ended.every((e) => c.end[e.i] === e.at) && c.end.filter((e) => e !== null).length === f.ended.length, 'when each one falls: ' + JSON.stringify(f.ended) + ' ' + JSON.stringify(c.end));
    /* and when they return after everything has fallen: what forms again from what stayed and from them, and then holds */
    const again = slowStarts(m, (stay & H) | G), sub = { parts: m.parts.map((p, i) => (inSet(again, i) ? p : { ...p, needs: null, outside: false })) }, back = slowHolds(sub, all(n) & ~again);
    ok(f.back.every((i) => inSet(back, i)) && f.again.every((i) => !inSet(back, i)) && f.back.length + f.again.length === f.ended.length - gone.length && f.returns.every((i) => inSet(back, i)), 'what comes back by itself');
    /* and when they return on any other day */
    const R = S.returns(m, gone), last = f.ended.at(-1).at + 1; for (let d = 1; d <= last; d++) { days++; const w = R.find((x) => d < x.until), on = clock(m, H, gone, d).on; if (bits(w.lost) !== (H & ~on)) { ok(false, `what does not stand again when they return on day ${d}: ${JSON.stringify(R)} ${S.list([...Array(n).keys()].map((i) => inSet(on, i)))}`); break; } else good++; }
  }
  for (const x of S.missing(m)) { const g = slowHolds(m, 0, 1 << x.i); ok(x.lets.every((j) => inSet(g, j) && !inSet(H, j)) && x.lets.length === count(g & ~H & ~(1 << x.i)), 'what a missing support would let hold'); }
  /* a whole within it: what crosses its border, whether it holds when it is cut off, and who leads in it */
  { const w = m.wholes[0], In = bits(w.parts), o = S.whole(m, w), out = bits(m.parts.map((p, i) => (p.outside ? i : -1)).filter((i) => i >= 0)), needs = (i) => bits((m.parts[i].needs || []).flat()), score = w.parts.map((i) => (inSet(H, i) ? count(H & ~slowHolds(m, 1 << i) & In & ~(1 << i)) : 0)), top = Math.max(...score);
    ok(bits(o.takes) === (w.parts.reduce((s, i) => s | needs(i), 0) & ~In) && bits(o.gives) === ([...m.parts.keys()].filter((i) => !inSet(In, i)).reduce((s, i) => s | needs(i), 0) & In), 'what a whole takes and gives'); ok(o.holds === ((H & In) === In) && o.apart === ((slowHolds(m, all(n) & ~(In | out)) & In) === In), 'whether a whole holds, and alone'); ok(bits(o.leads.map((x) => x.i)) === (top ? bits(w.parts.filter((_, k) => score[k] === top)) : 0), 'all that lead in a whole'); }
  /* loops: two parts are in one loop exactly when each supports the other over some way among what holds */
  const reach = Array.from({ length: n }, (_, i) => m.parts.map((p, j) => inSet(H, i) && inSet(H, j) && !m.parts[i].outside && !p.outside && !!m.parts[i].needs && m.parts[i].needs.flat().includes(j))); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (reach[i][k] && reach[k][j]) reach[i][j] = true;
  const L2 = S.loops(m), of = new Array(n).fill(-1); L2.forEach((l, k) => l.parts.forEach((i) => { of[i] = k; })); let right = true; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!!(reach[i][j] && reach[j][i]) !== !!(of[i] >= 0 && of[i] === of[j] && (i !== j || reach[i][i]))) right = false; ok(right, 'loops');
  ok(L2.every((l) => l.ring.every((i, k) => m.parts[l.ring[(k + 1) % l.ring.length]].needs.flat().includes(i))), 'each one in a ring is needed by the next');
}
console.log(`${models} things made up by chance, up to 9 parts each: what holds, starts, must be lit, falls, when, and returns, all as counting every group of parts and a clock give it (${lit} of them had something to light, in ${outside} of these a part that cannot hold alone was one of the smallest answers; ${falls} endings, ${days} days of return)`);

/* reading: lines as people write them. In lines.txt a line stands at the left, below it what must be understood ("="), what is said back
   ("~"), what is asked ("?") and what is complained about ("!") */
const back = (m) => { const N = (i) => m.parts[i].name, and = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)), out = []; for (const p of m.parts) { if (p.outside) out.push(`= ${p.name} ${p.given ? 'is always there' : 'comes from outside'}`); if (p.needs) out.push(`= ${p.name} needs ${and(p.needs.map((g) => (g.length > 1 ? `(${g.map(N).join(' or ')})` : N(g[0])))) || 'nothing'}`); if (p.lasts) out.push(`= ${p.name} lasts ${W.span(p.lasts)}`); } for (const w of m.wholes) out.push(`= ${w.name} is made of ${and(w.parts.map(N))}`); for (const s of m.seen) out.push(`= when ${and(s.what.map(N))} ended: ${[...s.ended.map((i) => N(i) + ' ended'), ...s.stayed.map((i) => N(i) + ' stayed')].join(', ')}`); for (const x of m.notes) out.push('~ ' + x.say); for (const [a, b] of m.doubts) out.push(`? ${N(a)} and ${N(b)}`); for (const f of m.faults) out.push('! ' + f.why); return out; };
const table = fs.readFileSync(path.join(__dirname, 'lines.txt'), 'utf8').split(/\r?\n/), given = (t) => t.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\v/g, '\v').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); let lines = 0;
for (let i = 0; i < table.length; i++) { if (!table[i].trim() || /^\s|^\/\//.test(table[i])) continue; const want = []; for (let k = i + 1; k < table.length && /^\s+\S/.test(table[k]); k++) want.push(table[k].trim()); lines++; const got = back(S.read(given(table[i]))); ok(got.join('\n') === want.join('\n'), `the line "${table[i]}" was read as\n      ${got.join('\n      ')}\n   and not as\n      ${want.join('\n      ')}`); }
/* rubbish: nothing may stop the page, and no line may be misread or vanish without a word */
const RUBBISH = ['bread', 'flour', 'oven', 'the', 'a', 'and', 'or', ',', ';', '.', ':', 'needs', 'need', 'comes from outside', 'from outside', 'comes from', 'lasts', 'last', '2', 'weeks', 'two', 'is made of', 'when', 'stopped', 'ended', 'stayed', 'not', "doesn't", 'either', 'both', '"', '(', ')', '\t', '-', '1.', '\u2022', 'I', 'me', 'one of', '&', '/', '?', '!', '#', 'nothing', 'also', 'will', 'may', '\u092c\u0947\u0915\u0930', '\u9762\u5305', '\ud83c\udf5e', 'without', 'every', '\u201c', '\u201d', "'", 'outside', 'etc', '1,000', '\\', '$&', '__proto__', 'constructor', 'half', 'but', 'who', 'itself', '\0'];
for (let r = 0; r < 40000; r++) { const t = Array.from({ length: 1 + rnd(9) }, () => RUBBISH[rnd(RUBBISH.length)]).join(rnd(9) ? ' ' : ''); let m; try { m = S.read(t); S.states(m); W.says(m); if (m.parts.length) W.ended(m, [rnd(m.parts.length)]); } catch (e) { ok(false, `the line ${JSON.stringify(t)} stopped the page: ${e.message}`); break; }
  const said = m.faults.length + m.notes.length, odd = m.parts.concat(m.wholes).some((p) => !p.name || /^\s|\s$|[\0\u0001\u0002]/.test(p.name) || (/(?:^|\s)(?:needs?|and|or|not|either|both|without)(?:\s|$)|^(?:the|a) /i.test(p.name) && !/["'(\u201c\u201d]/.test(t))); ok(said || (!odd && (m.parts.length || m.wholes.length || m.seen.length || !t.replace(/(?:#|\/\/).*/s, '').replace(/[\0\s.!:,;\u2022\-\d"\u201c\u201d'()&?/|\\]/g, ''))), 'misread in silence: ' + JSON.stringify(t)); }
console.log(`${lines} lines as people write and paste them, and 40,000 lines of rubbish: each understood as meant, said back, or complained about`);
{ const m = S.read('bread needs flour, oven\nflour comes from outside\nwhen the oven stopped: bread ended, customers stayed\ncustomers need bread'), name = (i) => m.parts[i].name, ag = S.against(m, m.seen[0]); ok(ag.base.map(name).join() === 'oven', 'what was watched does not stand by the lines'); }

/* times that are equal are equal: seven hours, and five and then two */
for (let a = 1; a < 30; a++) for (let b = 1; b < 30; b++) { const m = S.read(`a needs x\na lasts ${a + b} hours\nb needs x\nb lasts ${a} hours\nc needs b\nc lasts ${b} hours\nx comes from outside`), at = (n) => S.fall(m, [m.parts.findIndex((p) => p.name === 'x')]).ended.find((e) => m.parts[e.i].name === n).at; ok(at('a') === at('c'), `${a} and ${b} hours are ${a + b} hours`); }

/* the examples say what they are there to show */
const ex = (t) => { const x = S.read(S.EXAMPLES.find((e) => e[0] === t)[1]); ok(!x.faults.length && !x.notes.length && !x.doubts.length, t + ' has a line that is not understood: ' + JSON.stringify([x.faults, x.notes])); return { x, n: (i) => x.parts[i].name, st: S.states(x), of: (s) => x.parts.findIndex((p) => p.name === s) }; };
for (const [t] of S.EXAMPLES) ex(t);
{ const e = ex('A bakery'), R = S.returns(e.x, [e.of('oven')]); ok(R.length === 2 && R[0].until === 44 && !R[0].lost.length && R[1].lost.length === 6, 'the oven may be gone for 44 days: ' + JSON.stringify(R)); }
{ const e = ex('A sourdough'); ok(e.st[e.of('starter')] === 'lit' && JSON.stringify(S.sparks(e.x).sets.map((s) => s.map(e.n))) === '[["starter"]]', 'a starter must be lit once: ' + JSON.stringify(S.sparks(e.x).sets.map((s) => s.map(e.n)))); const f = S.fall(e.x, [e.of('starter')]); ok(f.back.map(e.n).join() === 'bread' && f.returns.length === 1, 'a starter that returns'); }
{ const e = ex('A power grid after a blackout'), sp = S.sparks(e.x); ok(e.st[e.of('power')] === 'lit' && sp.size === 1, 'a black start: ' + JSON.stringify(sp.sets.map((s) => s.map(e.n)))); }
{ const e = ex('A school on a grant'), f = S.fall(e.x, [e.of('grant')]); ok(e.st[e.of('fees')] === 'open' && f.stays.map(e.n).join() === '' && f.ended.at(-1).at > 0, 'the grant ends: ' + f.ended.map((x) => e.n(x.i) + ' ' + x.at).join(', ')); }
{ const e = ex('A founder who does everything'), k = S.keystones(e.x)[0]; ok(['founder', 'sleep', 'salary'].includes(e.n(k.i)), 'the founder: ' + S.keystones(e.x).slice(0, 4).map((x) => e.n(x.i) + ' ' + x.falls.length).join(', ')); }
/* large ones are quick, the search says when it did not try everything, and says the same every time */
{ const n = 120, big = () => { seed = 5; return { parts: Array.from({ length: n }, (_, i) => ({ name: 'p' + i, needs: [[(i + 1) % n], [rnd(n)]], outside: false, lasts: 0 })), wholes: [], seen: [] }; }, took = [], sets = new Set(); let sp; for (let k = 0; k < 3; k++) { const m = big(), t = process.hrtime.bigint(); S.keystones(m); sp = S.sparks(m); W.says(m); took.push(Number(process.hrtime.bigint() - t) / 1e6); sets.add(String(sp.sets)); ok(S.starts(m, { given: new Set(sp.sets[0]) }).every((s) => s >= 0), 'a large one is lit'); } ok(Math.min(...took) < 3000 && sets.size === 1, 'a large one: ' + took); tangle = { parts: n, light: sp.size, exact: sp.exact, ms: Math.round(Math.min(...took)) }; console.log(`120 parts in one tangle: ${sp.size} to be lit (${sp.exact ? 'none smaller' : 'perhaps fewer'}), ${Math.min(...took).toFixed(0)} ms, the best of three`); }
console.log(bad.length ? `\n${bad.length} FAILED, for example: ${[...new Set(bad)].slice(0, 6).join('; ')}` : `\n${good} checks, all held`); process.exitCode = bad.length ? 1 : 0;
if (!bad.length) { const to = path.join(__dirname, '..', 'results'); fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, 'test.json'), JSON.stringify({ things: models, somethingToLight: lit, notOnlyWhatHolds: outside, endings: falls, daysOfReturn: days, lines, rubbish: 40000, tangle, checks: good }, null, 1) + '\n'); }
