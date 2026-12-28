/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* Every sentence Sustain says, read back as a person reads it and counted a second time.
   Things are made up by chance, written down in lines as people write them, read by Sustain, and compared with what was meant. Then
   each sentence about them, and about the things in things.txt, is taken apart again: which parts it names, how many, after how long, one or several. What it claims is counted
   here with nothing but the plain rule and a clock that goes day by day. A sentence that is not recognised is a fault.
   node tests/says.js          node tests/says.js 500  for fewer things */
const S = require('../source/sustain.js'), W = require('../source/words.js'); let good = 0; const bad = new Map(); const ok = (c, what) => { if (c) good++; else bad.set(what.split('\n')[0].slice(0, 150), (bad.get(what.split('\n')[0].slice(0, 150)) || 0) + 1); return c; };
let seed = 20261224; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); }, pick = (a) => a[rnd(a.length)];

/* ---- the plain rule ---- */
const met = (m, i, on) => m.parts[i].needs && m.parts[i].needs.every((g) => g.some((x) => on.has(x)));
const shrink = (m, only) => { const on = new Set(m.parts.keys()); for (const [i, p] of m.parts.entries()) if ((only && !only.has(i)) || (!p.outside && !p.needs)) on.delete(i); for (let again = true; again;) { again = false; for (const i of on) if (!m.parts[i].outside && !met(m, i, on)) { on.delete(i); again = true; } } return on; };
const grow = (m, from = []) => { const on = new Set(from); for (const [i, p] of m.parts.entries()) if (p.outside) on.add(i); for (let again = true; again;) { again = false; for (const i of m.parts.keys()) if (!on.has(i) && met(m, i, on)) { on.add(i); again = true; } } return on; };
/* The clock. These parts are taken away on day 0 and, if back is given, carried back on that day. What lacks something counts its
   days and goes when they are over; what lacks nothing comes back. Days are counted in the smallest step that occurs. */
function clock(m, gone, back, tick = 1) {
  const out = new Set(gone), end = new Map(gone.map((i) => [i, 0])), on = shrink(m), need = new Map(); gone.forEach((i) => on.delete(i)); let returned = false;
  for (let t = 0; t < 400000; t++) {
    const now = t * tick, fall = () => { for (let again = true; again;) { again = false; for (const i of [...on]) if (!m.parts[i].outside && !met(m, i, on)) { if (!need.has(i)) need.set(i, now); if (now - need.get(i) >= m.parts[i].lasts - 1e-9) { on.delete(i); need.delete(i); end.set(i, now); again = true; } } else need.delete(i); } };
    fall(); if (back !== undefined && !returned && now >= back - 1e-9) { returned = true; gone.forEach((i) => on.add(i)); for (let again = true; again;) { again = false; for (const i of m.parts.keys()) if (!on.has(i) && met(m, i, on)) { on.add(i); again = true; } } fall(); }
    if ((back === undefined || returned) && ![...on].some((i) => need.has(i))) break;
  }
  return { on, end, out };
}
const same = (a, b) => { const x = new Set(a), y = new Set(b); return x.size === y.size && [...x].every((i) => y.has(i)); };

/* ---- something made up, and written as people write ---- */
const POOL = [['oven', 0], ['gas', 0], ['news', 0], ['glass', 0], ['baker', 0], ['trust', 0], ['customers', 1], ['algae', 1], ['people', 1], ['nurses', 1], ['children', 1], ['bread', 0], ['old bridge', 0], ['wages', 1]], PLURAL = new Set(POOL.filter((x) => x[1]).map((x) => x[0]));
function made() {
  const n = 1 + rnd(8), pool = POOL.slice().sort(() => rnd(3) - 1), who = pool.slice(0, n).map((x) => x[0]); if (!rnd(3)) who[rnd(n)] = 'me'; const parts = who.map((name) => ({ name, needs: null, outside: false, lasts: 0 }));
  for (const p of parts) { const k = rnd(10); if (k < 2 && p.name !== 'me') p.outside = true; else if (k < 9) { p.needs = Array.from({ length: rnd(9) ? 1 + rnd(3) : 0 }, () => [...new Set(Array.from({ length: rnd(3) ? 1 : 2 + rnd(2) }, () => rnd(n)))]); if (p.needs.length && !rnd(3)) p.lasts = pick([1, 2, 5, 7, 14, 30, 60, 3]); } }
  const used = new Set(parts.flatMap((p, i) => (p.needs || p.outside ? [i] : []).concat((p.needs || []).flat()))), wholes = !rnd(4) && used.size > 1 ? [{ name: 'shop', parts: [...used].filter(() => rnd(2)).slice(0, 4), needed: !rnd(2) }].filter((w) => w.parts.length) : [];
  const seen = !rnd(3) && used.size > 1 ? [{ what: [pick([...used])], rest: [...used].filter(() => !rnd(3)).slice(0, 3).map((i) => [i, rnd(2)]) }].map((s) => ({ ...s, rest: s.rest.filter(([i]) => !s.what.includes(i)) })).filter((s) => s.rest.length) : [];
  return { parts, used, wholes, seen };
}
function written(x) {
  const lines = [], N = (i) => x.parts[i].name, subject = (i) => (N(i) === 'me' ? 'I' : (rnd(5) ? '' : 'the ') + N(i)), object = (i) => (rnd(6) ? '' : pick(['the ', 'some ', 'enough '])) + N(i), more = (i) => N(i) === 'me' || PLURAL.has(N(i)), cap = (s) => (rnd(3) ? s : s[0].toUpperCase() + s.slice(1)), bullet = pick(['', '', '- ', '\u2022 ']);
  const and = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + pick([', ', ' and ', ', and ', ' & ']) + names.at(-1));
  for (const [i, p] of x.parts.entries()) {
    if (p.outside) lines.push(`${subject(i)} ${more(i) ? 'come' : 'comes'} from outside`);
    if (p.needs) { const g = p.needs.map((g) => (g.length > 1 ? (p.needs.length > 1 || !rnd(3) ? `(${g.map(object).join(' or ')})` : g.map(object).join(' or ')) : object(g[0]))); lines.push(`${subject(i)}${pick(['', '', '', ' also', ' always'])} ${more(i) ? 'need' : 'needs'} ${g.length ? and(g) : 'nothing'}${pick(['', '', '.', ' # as I heard'])}`); }
    if (p.lasts) lines.push(`${subject(i)} ${more(i) ? 'last' : 'lasts'} ${p.lasts === 7 ? 'one week' : p.lasts === 14 ? '2 weeks' : p.lasts === 30 ? '1 month' : p.lasts + (p.lasts === 1 ? ' day' : ' days')}`);
  }
  lines.sort(() => rnd(3) - 1); for (const w of x.wholes) { lines.push(`${w.name} is made of ${and(w.parts.map(object))}`); if (w.needed) lines.push('town needs shop'); }
  for (const s of x.seen) lines.push(`when ${object(s.what[0])} ended: ${s.rest.map(([i, stayed]) => N(i) + (stayed ? ' stayed' : ' ended')).join(', ')}`);
  return lines.map((l) => bullet + cap(l)).join(pick(['\n', '\r\n', '\n\n']));
}

/* ---- the sentences, one after the other ---- */
const NUM = { no: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, num = (w) => NUM[w.toLowerCase()] ?? +w, UNIT = { minute: 1 / 1440, hour: 1 / 24, day: 1, week: 7, month: 30, year: 365 };
const long = (t) => t.split(/, | and /).reduce((d, x) => { const [, a, u] = /^(\S+) (minute|hour|day|week|month|year)s?$/.exec(x); return d + num(a) * UNIT[u]; }, 0), when = (t) => (t === 'at once' ? 0 : long(t.replace(/^after /, '')));

function check(m, text) {
  const said = W.says(m), all = [...m.parts.keys()], name = (i) => (m.parts[i].me ? 'your work' : m.parts[i].name.replace(/^my /i, 'your ')), at = new Map(all.map((i) => [name(i).toLowerCase(), i])), more = (i) => (m.parts[i].me ? false : m.parts[i].many ?? (PLURAL.has(m.parts[i].name.toLowerCase()) || (/s$/i.test(m.parts[i].name) && !/^(?:gas|news|glass|bass|bus|canvas)$/i.test(m.parts[i].name)))), one = (list) => list.length === 1 && !more(list[0]);
  const it = (list) => (one(list) ? name(list[0]) : 'them'), they = (list) => (one(list) ? name(list[0]) : 'they');
  /* "bread, wage and three others": the ones that are not named are taken from what is counted */
  const all16 = (t, truth) => { const r = /^(.+) and (\S+) others$/.exec(t); if (!r) return same(ids(t), truth); const a = ids(r[1]); return a.every((i) => truth.includes(i)) && a.length + num(r[2]) === truth.length; };
  const ids = (t) => t.split(/, | and | or /).map((x) => { const i = at.get(x.toLowerCase().replace(/^\u201c|\u201d$/g, '')); if (i === undefined) throw 'no such part: ' + x; return i; }), grammar = (list, s, singular) => one(list) === singular || fail('grammar: ' + s);
  const H = shrink(m), L = grow(m), whole = (i) => !!m.parts[i].whole, outside = all.filter((i) => m.parts[i].outside), given = outside.filter((i) => m.parts[i].given), open = all.filter((i) => !m.parts[i].outside && !m.parts[i].needs), falls = all.filter((i) => !H.has(i) && !open.includes(i) && !whole(i)), lit = all.filter((i) => H.has(i) && !L.has(i) && !whole(i)), starts = all.filter((i) => L.has(i) && !m.parts[i].outside && !whole(i)), full = [...lit, ...starts], broken = falls.length + open.length > 0;
  const tick = m.parts.some((p) => p.lasts % 1) ? 1 / 24 : 1, endings = new Map(), ends = (i) => { if (!endings.has(i)) { const c = clock(m, [i], undefined, tick); endings.set(i, [...c.end].filter(([x]) => x !== i && !whole(x))); } return endings.get(i); }, loss = (i) => ends(i).length;
  let sentence = '', w = null, inner = new Set(), obs = null; const of = (w) => { const i = m.parts.findIndex((p) => p.whole && p.name.toLowerCase() === w.name.toLowerCase()); return i < 0 ? [] : [i]; }, within = (w) => { const s = new Set(w.parts); for (const i of s) if (m.parts[i].whole) for (const x of m.wholes) if (x.name.toLowerCase() === m.parts[i].name.toLowerCase()) x.parts.forEach((y) => s.add(y)); of(w).forEach((i) => s.delete(i)); return s; };
  const fail = (why) => { ok(false, `${why} | ${sentence}\n${text}`); return false; }, yes = (c, why) => ok(c, `${why} | ${sentence}\n${text}`);
  const ALL = broken ? 'everything that holds and does not come from outside' : 'everything that does not come from outside';
  /* "bread and wage would end, the last after two weeks" said of the end of part i */
  const lost = (t, i) => { const [, who, last, time] = /^(.+?) would end(, the last)? (at once|after .+)$/.exec(t) || []; if (!who) return fail('not understood: ' + t); const e = ends(i), days = e.map((x) => x[1]), other = full.filter((x) => x !== i); yes(who === ALL ? same(e.map((x) => x[0]), other) : /^\S+ other parts?$/.test(who) ? num(who.split(' ')[0]) === e.length : same(ids(who), e.map((x) => x[0])), 'what would end'); yes(Math.abs(Math.max(...days) - when(time)) < 1e-6 && (last ? new Set(days).size > 1 : new Set(days).size === 1), 'when it would end'); };
  const todo = [...H].filter((i) => !L.has(i)), lights = (set) => { const on = grow(m, set); return todo.every((i) => on.has(i)); }, cand = all.filter((i) => !L.has(i) && !whole(i)), smallest = () => { for (let k = 1; k <= cand.length; k++) { const out = []; (function go(f, s) { if (s.length === k) { if (lights(s)) out.push(s.slice()); return; } for (let i = f; i < cand.length; i++) go(i + 1, [...s, cand[i]]); })(0, []); if (out.length) return out; } return []; };
  const reach = (i) => { const r = new Set(), q = [i]; while (q.length) for (const g of m.parts[q.pop()].needs || []) for (const x of g) if (H.has(x) && !m.parts[x].outside && !r.has(x)) { r.add(x); q.push(x); } return r; }, top = (list) => { const most = Math.max(0, ...list.map(loss)); return most ? list.filter((i) => loss(i) === most) : []; };
  const helps = (i) => { const p = { ...m, parts: m.parts.map((q, j) => (j === i ? { ...q, outside: true } : q)) }, on = shrink(p); return all.filter((j) => j !== i && !whole(j) && on.has(j) && !H.has(j)); };

  const goesOn = (t) => { const i = at.get('your work'), c = clock(m, [i], undefined, tick), told = []; for (const x of t.trim().split(/(?<=\.) /).filter(Boolean)) { const [, a, b] = /^(.+) would go on with (.+)\.$/.exec(x); for (const j of ids(a)) { told.push(j); yes(c.on.has(j) && m.parts[j].needs.some((g) => g.includes(i)) && same(ids(b), m.parts[j].needs.filter((g) => g.includes(i)).flat().filter((y) => y !== i && c.on.has(y))), 'what goes on without me, and with whom'); } } yes(same(told, all.filter((j) => c.on.has(j) && !whole(j) && !m.parts[j].outside && j !== i && m.parts[j].needs.some((g) => g.includes(i)))), 'all that goes on is named'); };
  const RULES = {
    'What must be lit once': [
      [/^(.+?) (holds?) as long as everything runs, but cannot start (alone|by themselves)\.$/, (a, v, self) => { yes(all16(a, lit), 'what must be lit'); grammar(lit, v, v === 'holds'); grammar(lit, self, self === 'alone'); }],
      [/^It is enough to carry any one of them once\. Then (everything runs|they all run), and nothing has to be carried again\.$/, (run) => { yes(same(smallest().map((s) => s[0]), lit) && smallest()[0].length === 1, 'any one of them'); yes((run === 'everything runs') === !broken, 'everything'); }],
      [/^It is enough to carry (one of these )?once(?:: (.+?))?\. Then (everything runs|they all run|[^,]+ runs?), and nothing has to be carried again\.$/, (_, a, run) => { const s = smallest(); yes(s[0].length === 1 && same(ids(a), s.map((x) => x[0])), 'one of these is enough'); yes((run === 'everything runs') === !broken, 'everything'); }],
      [/^It is enough to carry (.+?) once\. Then (everything runs|they all run|[^,]+ runs?), and nothing has to be carried again\.$/, (a, run) => { const s = smallest(); yes(s.length === 1 && same(ids(a), s[0]) && s[0].length === 1, 'this one is enough, and it is the only one'); if (!/^(?:everything|they all)/.test(run)) { const [, x, v] = /^(.+) (runs?)$/.exec(run); yes(lit.length === 1 && same(ids(x), lit), 'who runs then'); grammar(lit, v, v === 'runs'); } yes((run === 'everything runs') === !broken, 'everything'); }],
      [/^One is not enough\. At least (\S+) have to be carried at the same time, once: (.+?)\. Then (everything runs|they all run), and nothing has to be carried again\.$/, (k, a, run) => { const s = smallest(); yes(s.length === 1 && s[0].length === num(k) && same(ids(a), s[0]) && num(k) > 1, 'the only smallest group'); yes((run === 'everything runs') === !broken, 'everything'); }],
      [/^One is not enough\. At least (\S+) have to be carried at the same time, once\. Each of these (pairs|groups) is enough:$/, (k, g) => { const s = smallest(); yes(s.length > 1 && s[0].length === num(k) && (g === 'pairs') === (num(k) === 2), 'how many are needed'); }],
      [/^LIST (.+)$/, (t) => { const s = smallest(), rows = t.split(' ; ').map(ids); yes(rows.length === Math.min(6, s.length) && rows.every((r) => s.some((x) => same(x, r))) && new Set(rows.map((r) => String(r.sort()))).size === rows.length, 'each of these groups is enough'); }],
      [/^(There are more such (?:pairs|groups)\. )?Then (everything runs|they all run), and nothing has to be carried again\.$/, (many, run) => { yes(!!many === smallest().length > 6, 'whether there are more'); yes((run === 'everything runs') === !broken, 'everything'); }],
    ],
    'What carries itself': [
      [/^WAY (.*)$/, (t) => { const [, way, more2, k] = /^(.+?)\.(?: (\S+) more parts? (?:is|are) bound into it\.()?)?$/.exec(t); const w = way.split(/ carr(?:y|ies) /), verbs = way.match(/ carr(?:y|ies) /g); let ring; if (/themselves$|itself$/.test(w.at(-1))) { ring = [ids(w[0])[0], ids(w[0])[0]]; grammar([ring[0]], way, /itself$/.test(way)); } else ring = w.map((x) => ids(x)[0]); yes(ring[0] === ring.at(-1), 'the ring is closed'); for (let k = 0; k + 1 < ring.length; k++) { yes((m.parts[ring[k + 1]].needs || []).flat().includes(ring[k]) && H.has(ring[k]), 'each one carries the next'); grammar([ring[k]], way, / carries /.test(verbs[k])); } const group = all.filter((i) => H.has(i) && !m.parts[i].outside && reach(i).has(ring[0]) && reach(ring[0]).has(i)); yes(group.length - new Set(ring).size === (more2 ? num(more2) : 0), 'how many more are bound into it'); }],
      [/^There are (\S+) more such rings\.$/, () => {}],
    ],
    'What has to be fed': [
      [/^(.+?) (comes?) from outside\.$/, (a, v) => { yes(same(ids(a), outside.filter((i) => !given.includes(i))), 'what comes from outside'); grammar(ids(a), v, v === 'comes'); }],
      [/^You have named nothing that comes from outside( but your own work)?\. That is rare\. Is it so\?$/, (mine) => yes(outside.length === given.length && !!mine === given.length > 0 && H.size > 0, 'nothing comes from outside')],
      [/^Your work is taken as always there, because no line says what it needs\.$/, () => yes(given.length === 1, 'my work is given')],
      [/^Nothing that holds here depends on (.+)\.$/, (a) => { yes(outside.every((i) => !loss(i)), 'nothing depends on it'); yes(a === (outside.length > 1 ? 'one of them alone' : it(outside)), 'on whom'); }],
      [/^Without (.+)\.$/, (t) => { yes(outside.length === 1 && t.startsWith(it(outside) + ' '), 'only one comes from outside'); lost(t.slice(it(outside).length + 1), outside[0]); }],
      [/^Most depends on ([^,.]+?): without (.+)\.$/, (a, t) => { yes(outside.length > 1 && same(ids(a), top(outside)) && t.startsWith(it(ids(a)) + ' '), 'on this one most depends, and on no other as much'); lost(t.slice(it(ids(a)).length + 1), ids(a)[0]); }],
      [/^Most depends on (.+?), on (one as much as on the other|each as much as on the others)\. If only one of them ended, (.+?) would end\.$/, (a, how, who) => { const t = ids(a); yes(same(t, top(outside)) && t.length > 1 && (how[0] === 'o') === (t.length === 2), 'on these equally'); for (const i of t) yes(who === ALL ? loss(i) === full.length : /^\S+ other parts?$/.test(who) ? num(who.split(' ')[0]) === loss(i) : same(ids(who), ends(i).map((x) => x[0])), 'what would end with only one of them'); }],
    ],
    'What starts by itself': [
      [/^(.+?) (forms?) step by step from (.+)\.$/, (a, v, from) => { yes(same(ids(a), starts.filter((i) => m.parts[i].needs.length)), 'what forms by itself'); grammar(ids(a), v, v === 'forms'); yes(from === (starts.some((i) => !m.parts[i].needs.length) || !outside.length ? 'what is there already' : given.length ? (outside.length > given.length ? 'what comes from outside and your work' : 'your work') : 'what comes from outside'), 'from what it forms'); }],
      [/^(.+?) (needs?) nothing, and (is|are) simply there\.$/, (a, v) => { yes(same(ids(a), starts.filter((i) => !m.parts[i].needs.length)), 'what needs nothing'); grammar(ids(a), v, v === 'needs'); }],
    ],
    'What cannot hold': [
      [/^No one has said what (.+?) (needs?), or that (.+) (comes?) from outside\. Until then nothing can rest on (.+)\.$/, (a, v, c, w, on) => { yes(same(ids(a), open), 'of whom nothing is said'); grammar(ids(a), v, v === 'needs'); grammar(ids(a), w, w === 'comes'); yes(c === they(open) && on === it(open), 'grammar'); }],
      [/^(.+?) cannot hold\. Something needed is missing\. (.+)$/, (a, rest) => { yes(same(ids(a), falls), 'what cannot hold'); const most = Math.max(0, ...all.filter((i) => !H.has(i) && !whole(i)).map((i) => helps(i).length)); if (rest === 'No single support would change that.') return yes(!most, 'no single support helps'); for (const t of rest.split(/(?<=hold\.) /)) { const [, x, y] = /^If (.+?) were there, (.+?) would hold\.$/.exec(t); yes(same(ids(y), helps(ids(x)[0])) && helps(ids(x)[0]).length === most, 'what would hold with this support'); } }],
    ],
    'What carries most': [
      [/^Every single part carries all the others: if any one ended, (.+) would end too\.$/, (a) => yes(a === ALL && full.length > 1 && full.every((i) => loss(i) === full.length - 1), 'every single part carries all others')],
      [/^(.+?) each carry all the others: if one of them ended, (.+) would end too\.$/, (a, b) => yes(b === ALL && ids(a).length > 1 && same(ids(a), full.filter((i) => loss(i) === full.length - 1)), 'each of these carries all others')],
      [/^(.+?) (carry|carries) all the others\. Without (.+)\.$/, (a, v, t) => { yes(same(ids(a), full.filter((i) => loss(i) === full.length - 1)) && ids(a).length === 1 && t.startsWith(it(ids(a)) + ' '), 'this one alone carries all others'); grammar(ids(a), v, v === 'carries'); lost(t.slice(it(ids(a)).length + 1), ids(a)[0]); }],
      [/^LIST (.+)$/, (t) => { const rows = t.split(' ; ').map((r) => /^If (.+?) ended, (.+)\.$/.exec(r)), some = full.filter((i) => loss(i) && (loss(i) < full.length - 1 || full.length === 2)).sort((a, b) => loss(b) - loss(a)); rows.forEach((r, k) => { lost(r[2], ids(r[1])[0]); yes(loss(ids(r[1])[0]) === loss(some[k]), 'the heaviest first'); }); yes(rows.length === Math.min(3, some.length), 'how many are named'); }],
      [/^(\S+) other parts? (carry|carries) as much as (each|the last) of these\.$/, (k, v, how) => { const some = full.map(loss).filter((x) => x && x < full.length - 1).sort((a, b) => b - a); yes(some.slice(3).filter((x) => x === some[2]).length === num(k) && (how === 'each') === (some[0] === some[2]), 'how many carry as much'); yes((num(k) === 1) === (v === 'carries'), 'grammar'); }],
    ],
    WHOLE: [
      [/^It holds(?:, fed by the rest with (.+?)| without anything from the rest)(?:, and gives (.+?) to it)?\.$/, (a, b) => { const inside = inner, needs = new Set([...inside, ...of(w)].flatMap((i) => (m.parts[i].needs || []).flat()).filter((x) => !inside.has(x) && !of(w).includes(x))), gives = new Set(all.filter((i) => !inside.has(i) && !whole(i)).flatMap((i) => (m.parts[i].needs || []).flat()).filter((x) => inside.has(x))); yes([...inside, ...of(w)].every((i) => H.has(i)) && same(a ? ids(a) : [], needs) && same(b ? ids(b) : [], gives), 'what the whole takes and gives'); }],
      [/^It cannot hold, because (.+?) cannot\.$/, (a) => yes(same(ids(a), [...inner].filter((i) => !H.has(i))), 'why the whole cannot hold')],
      [/^It cannot hold, because something it needs is missing\.$/, () => yes([...inner].every((i) => H.has(i)) && !of(w).every((i) => H.has(i)), 'it lacks something of its own')],
      [/^Cut off from the rest, with only what comes from outside, it would not hold\.$/, () => { const on = shrink(m, new Set([...inner, ...of(w), ...outside])); yes(![...inner, ...of(w)].every((i) => on.has(i)), 'the whole cut off'); }],
      [/^Within it (.+?) (leads?)( equally)?(?:, and in the whole as well|; in the whole (.+?) (does|do))\.$/, (a, v, eq, b, d) => { const inside = inner, score = (i) => ends(i).filter(([x]) => inside.has(x)).length, can = [...inside].filter((i) => H.has(i) && !whole(i)), most = Math.max(...can.map(score)), lead = can.filter((i) => score(i) === most), every = all.filter((i) => H.has(i) && !whole(i)); yes(most > 0 && same(ids(a), lead) && !!eq === lead.length > 1, 'who leads within'); yes(same(b ? ids(b) : ids(a), top(every)), 'who leads in the whole'); grammar(ids(a), v, v === 'leads'); if (b) grammar(ids(b), d, d === 'does'); }],
    ],
    'Held against the world': [
      [/^You saw what followed when (.+?) ended\. By your lines (.+?) (does|do) not hold in the first place, so they cannot tell what should have followed\.$/, (a, b, v) => { yes(same(ids(b), ids(a).filter((i) => !H.has(i))), 'what does not hold at first'); grammar(ids(b), v, v === 'does'); }],
      [/^What you saw when (.+?) ended is what your lines say\.$/, (a) => { const s = obs, c = clock(m, s.what, undefined, tick); yes(same(ids(a), s.what) && s.ended.every((i) => c.end.has(i)) && s.stayed.every((i) => c.on.has(i)), 'the lines agree with what was seen'); }],
      [/^(?!You saw|What you saw)(.+)$/, (t) => { const s = obs, c = clock(m, s.what, undefined, tick), told = new Set(); for (const x of t.split(/(?<=\.) (?=[^.]+? (?:stayed when|ended with) )/)) { let r;
        if ((r = /^(.+?) stayed when .+? ended\. By your lines (.+) should have gone at once\. Something carries (.+) that you have not written down\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.stayed.includes(i) && c.end.get(i) === 0), 'it stayed and should have gone at once'); yes(r[2] === they(ids(r[1])) && r[3] === it(ids(r[1])), 'grammar'); ids(r[1]).forEach((i) => told.add(i)); }
        else if ((r = /^(.+?) stayed when .+? ended\. By your lines (.+) would have gone (after .+?)\. If you watched for longer than that, something carries (.+) that you have not written down\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.stayed.includes(i) && Math.abs(c.end.get(i) - when(r[3])) < 1e-6 && c.end.get(i) > 0), 'it stayed and would have gone later'); yes(r[2] === they(ids(r[1])) && r[4] === it(ids(r[1])), 'grammar'); ids(r[1]).forEach((i) => told.add(i)); }
        else if ((r = /^(.+?) stayed when .+? ended\. By your lines (.+) cannot hold at all\. Something carries (.+) that you have not written down\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.stayed.includes(i) && !H.has(i)), 'it stayed and cannot hold'); yes(r[2] === they(ids(r[1])) && r[3] === it(ids(r[1])), 'grammar'); ids(r[1]).forEach((i) => told.add(i)); }
        else if ((r = /^(.+?) ended with .+?\. By your lines (.+) should have stayed\. There is a need you have not written down\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.ended.includes(i) && c.on.has(i)), 'it ended and should have stayed'); yes(r[2] === they(ids(r[1])), 'grammar'); ids(r[1]).forEach((i) => told.add(i)); }
        else if ((r = /^(.+?) ended with .+?, and no one has said what (.+) needs?\. Perhaps you should write: (.+)\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.ended.includes(i) && open.includes(i)), 'it ended, and nothing is said of it'); ids(r[1]).forEach((i) => told.add(i)); }
        else if ((r = /^(.+?) ended with .+?\. By your lines (.+) could not hold before that either\.$/.exec(x))) { yes(ids(r[1]).every((i) => s.ended.includes(i) && !H.has(i) && !open.includes(i)), 'it ended and could not hold before'); ids(r[1]).forEach((i) => told.add(i)); }
        else fail('not understood'); }
        yes(same(told, [...s.stayed.filter((i) => !c.on.has(i)), ...s.ended.filter((i) => !c.end.has(i))]), 'everything that differs is named'); }],
    ],
    'And you?': [
      [/^No line says \u201cI\u201d or \u201cme\u201d\. Whoever describes a thing easily leaves out their own work\. Does anything here need you\?$/, () => yes(!m.parts.some((p) => p.me), 'I am not in it')],
      [/^By your lines your work cannot hold\. Something needed is missing\.$/, () => yes(!H.has(at.get('your work')), 'my work cannot hold')],
      [/^By your lines nothing would end without your work\.((?: [^.]+ would go on with [^.]+\.)*) You can hand it over\.$/, (a) => { yes(!loss(at.get('your work')), 'nothing ends without me'); goesOn(a); }],
      [/^(.+?) (needs?) your work, and nothing is named that could take its place\.$/, (a, v) => { const i = at.get('your work'); yes(same(ids(a), all.filter((x) => x !== i && H.has(x) && !whole(x) && !m.parts[x].outside && m.parts[x].needs.some((g) => g.length === 1 && g[0] === i))), 'what needs only me'); grammar(ids(a), v, v === 'needs'); yes(ids(a).every((x) => clock(m, [i]).end.has(x)), 'and ends without me'); }],
      [/^(.+?) could turn to (.+?), but by your lines (.+) (does|do) not hold\.$/, (a, b, w, v) => { const i = at.get('your work'); yes(ids(b).every((x) => !H.has(x)) && m.parts[ids(a)[0]].needs.some((g) => g.includes(i) && g.length > 1 && !g.some((x) => x !== i && H.has(x))), 'who could take my place does not hold'); yes(w === they(ids(b)), 'grammar'); grammar(ids(b), v, v === 'does'); }],
      [/^(.+?) could turn to (.+?), but (.+) would end with your work as well\.$/, (a, b, v) => { const i = at.get('your work'), c = clock(m, [i]); yes(ids(b).every((x) => c.end.has(x)) && m.parts[ids(a)[0]].needs.some((g) => g.includes(i) && ids(b).every((x) => g.includes(x))), 'who would take my place ends as well'); yes(v === they(ids(b)), 'grammar'); }],
      [/^If your work ended, (.+?) would end(?: (at once|after .+)|, the first (at once|after .+?) and the last (after .+))\.$/, (a, t, f, l) => { const e = ends(at.get('your work')), d = e.map((x) => x[1]); yes(/^\S+ other parts?$/.test(a) ? num(a.split(' ')[0]) === e.length : same(ids(a), e.map((x) => x[0])), 'what ends without me'); yes(t ? new Set(d).size === 1 && Math.abs(d[0] - when(t)) < 1e-6 : Math.abs(Math.min(...d) - when(f)) < 1e-6 && Math.abs(Math.max(...d) - when(l)) < 1e-6 && Math.min(...d) < Math.max(...d), 'when it ends without me'); }],
      [/^((?:[^.]+ would go on with [^.]+\. ?)+)$/, (a) => goesOn(a)],
      [/^If you were away for less than (.+?), everything would stand again without help when you came back\.$/, (t) => { const i = at.get('your work'), d = long(t); yes(same(clock(m, [i], d - tick / 2, tick / 2).on, H) && !same(clock(m, [i], d, tick / 2).on, H), 'how long I may be away'); }],
      [/^To hand it over, name (for each of them )?who or what could do it instead\. For example in two lines:$/, () => {}],
      [/^LIST (.+?) (needs?) (?:me|us) or Anna ; Anna comes from outside$/, (a, v) => { const i = m.parts.findIndex((p) => p.name.toLowerCase() === a.toLowerCase()), t = S.read(`${a} ${v} me or Anna\nAnna comes from outside`); yes(i >= 0 && !t.faults.length && t.parts[0].needs[0].length === 2, 'the example can be read'); grammar([i], v, v === 'needs'); }],
    ],
  };
  for (const { title, lines } of said) { w = m.wholes.find((x) => x.name.toLowerCase() === title.toLowerCase()) || null; if (w) inner = within(w); let row = 0; const rules = w ? RULES.WHOLE : RULES[title]; if (!rules) { sentence = title; fail('a title nobody knows'); continue; }
    for (const l of lines) for (const t of typeof l === 'string' ? [l] : l.list ? ['LIST ' + l.list.join(' ; ')] : l.ways.map((w) => 'WAY ' + [...w.way.map(([a, b]) => `${a} ${b}`), w.end].join(' '))) { sentence = t; obs = m.seen[row++]; const r = rules.find(([re]) => re.test(t)); if (!r) { fail('not understood'); continue; } try { r[1](...r[0 + 0].exec(t).slice(1)); } catch (e) { fail(typeof e === 'string' ? e : e.stack.split('\n').slice(0, 2).join(' ')); } } }
  /* what has to be said is said */
  const has = (t) => said.some((s) => s.title === t); sentence = 'titles: ' + said.map((s) => s.title).join(' / '); yes(has('What must be lit once') === lit.length > 0 && has('What starts by itself') === starts.length > 0 && has('What cannot hold') === broken && has('What carries most') === full.some(loss) && has('Held against the world') === m.seen.length > 0 && (has('And you?') || !m.parts.length), 'nothing is left out');

  /* and what is said when a part is pressed */
  const press = (gone) => {
    const { title, lines } = W.ended(m, gone), t = W.plain(lines), c = clock(m, withParts(m, gone), undefined, tick), rest = [...c.end].filter(([i]) => !gone.includes(i)); sentence = title + ' ' + t.replace(/\n/g, ' / ');
    if (!gone.every((i) => H.has(i))) { const i = gone.find((i) => !H.has(i)); return yes(t.includes(`nothing can end with ${it([i])}.`) && title.toLowerCase() === name(i).toLowerCase(), 'a part that does not hold'); }
    yes(title === `If ${ids(title.replace(/^If (.+) ended$/, '$1')).map(name).join(' and ')} ended`, 'the title'); const table = lines.find((l, k) => l.times && lines[k - 1] === 'This would end too:'), told = new Map((table ? table.times : []).flatMap(([w, who]) => ids(who).map((i) => [i, when(w)])));
    yes(told.size === rest.length && rest.every(([i, d]) => Math.abs(told.get(i) - d) < 1e-6), 'what ends with it, and when'); if (!rest.length) yes(lines[0] === 'Nothing else would end.', 'nothing else ends');
    const stay = /^(?:Nothing|The other (\d+)|(.+?)) would stay\.$/m.exec(t.split('\n').find((l) => / would stay\.$/.test(l))); yes(stay[1] ? +stay[1] === c.on.size : same(stay[2] ? ids(stay[2]) : [], c.on), 'what stays');
    /* for a return just before, at and just after every ending: what stands again without help */
    const last = Math.ceil(Math.max(0, ...rest.map((x) => x[1]))) + 1, i = lines.findIndex((l) => typeof l === 'string' && l.startsWith('And if ')), rows = i < 0 ? null : lines[i + 1]?.times || [['later', lines[i].replace(/^And if .+? came back\? However (?:soon|late), /, '')]];
    if (i < 0) return yes(!rest.length && same(clock(m, withParts(m, gone), tick, tick).on, H), 'nothing is said of a return'); if (/However soon/.test(lines[i])) yes(!same(clock(m, withParts(m, gone), tick / 2, tick / 2).on, H), 'however soon'); if (/However late/.test(lines[i])) yes(same(clock(m, withParts(m, gone), last, tick).on, H), 'however late');
    for (const day of [...new Set([tick, last, ...rest.flatMap((x) => [x[1] - tick, x[1], x[1] + tick])].filter((d) => d > 1e-9).map((d) => Math.round(d / tick) * tick))]) { const on = clock(m, withParts(m, gone), day, tick).on, row = rows.find(([w]) => w === 'later' || day < long(w.replace('within ', '')))[1];
      if (/^everything would stand again without help\.$/.test(row)) { yes(same(on, H), `everything stands again on day ${day}`); continue; }
      const up = /^(.+?) would come back without help\./.exec(row), lit2 = /(?:^|\. )([^.]+?) would have to be lit again\./.exec(row), end = /(?:^|\. )([^.]+?) would end again\.$/.exec(row), again = rest.map((x) => x[0]).filter((x) => !on.has(x));
      yes(up ? (/^\S+ other parts?$/.test(up[1]) ? num(up[1].split(' ')[0]) === rest.filter(([x]) => on.has(x)).length : same(ids(up[1]), rest.map((x) => x[0]).filter((x) => on.has(x)))) : !rest.some(([x]) => on.has(x)), `what comes back by itself on day ${day}`); yes(lit2 ? (/^everything that ended with/i.test(lit2[1]) ? again.length === rest.length : /^\S+ other parts?$/.test(lit2[1]) ? num(lit2[1].split(' ')[0]) === again.length : same(ids(lit2[1]), again)) : !again.length, `what has to be lit again on day ${day}`); const own = end && end[1].replace(/^[Ww]ithout /, '').replace(again.length > 8 && !up ? 'that ' : it(again.length ? again : gone) + ' ', ''); yes(own ? same(ids(own), gone.filter((x) => !on.has(x))) : gone.every((x) => on.has(x)), `what would itself end again on day ${day}`); }
  };
  const one2 = (gone) => { try { press(gone); } catch (e) { fail(typeof e === 'string' ? e : e.stack.split('\n').slice(0, 2).join(' ')); } };
  if (all.length) { one2([rnd(all.length)]); if (all.length > 1) one2([...new Set([rnd(all.length), rnd(all.length)])]); }
}
const withParts = (m, gone) => { const all = new Set(gone); for (const i of all) if (m.parts[i].whole) for (const w of m.wholes) if (w.name.toLowerCase() === m.parts[i].name.toLowerCase()) w.parts.forEach((x) => all.add(x)); return [...all]; };

/* ---- go ---- */
let things = 0, sentences = 0, lines = 0, known = 0, about = 0; const told = (m) => W.says(m).reduce((s, y) => s + W.plain(y.lines).split('\n').length, 0);
for (let r = 0; r < (+process.argv[2] || 2500); r++) {
  const x = made(), text = written(x), m = S.read(text), i = (name) => m.parts.findIndex((p) => p.name.toLowerCase() === name.toLowerCase() || (p.me && name === 'me')); things++; lines += text.split('\n').filter((l) => l.trim()).length;
  /* was it read as it was meant? */
  let right = !m.faults.length; for (const k of x.used) { const p = x.parts[k], q = m.parts[i(p.name)]; if (!q) { right = false; break; } const needs = (g, of) => JSON.stringify((g || []).map((a) => a.map(of).sort()).sort()), given = p.name === 'me' && !p.needs; if (q.outside !== (p.outside || given) || !!q.needs !== (!!p.needs) || needs(q.needs, (y) => (m.parts[y].me ? 'me' : m.parts[y].name.toLowerCase())) !== needs(p.needs, (y) => x.parts[y].name) || q.lasts !== p.lasts) right = false; }
  ok(right, 'read as it was meant\n' + text + '\n' + JSON.stringify(m.faults)); if (!right) continue; check(m, text); sentences += told(m);
}
/* the examples of the page, and things as people have described them */
for (const [t, text] of S.EXAMPLES) { const m = S.read(text); ok(!m.faults.length && !m.notes.length && !m.doubts.length, t + ': read without a question'); check(m, text); }
for (const x of require('fs').readFileSync(require('path').join(__dirname, 'things.txt'), 'utf8').split(/^=== /m).slice(1)) { const [title, ...rest] = x.split('\n'), text = rest.join('\n').trim(), m = S.read(text); known++; ok(!m.faults.length || title === 'One word', title + ': a line is not understood: ' + JSON.stringify(m.faults)); check(m, title + '\n' + text); about += told(m); }

/* lengths of time: every one, said and read again, is the same */
for (let d = 0; d <= 4000; d++) ok(d === 0 ? W.span(0) === 'no time' : Math.abs(long(W.span(d)) - d) < 1e-9, 'a length of time: ' + d + ' ' + W.span(d)); for (let q = 1; q < 5000; q += 7) ok(Math.abs(long(W.span(q / 1440)) - q / 1440) < 1e-9, 'minutes: ' + q + ' ' + W.span(q / 1440)); for (const u of ['minute', 'hour', 'day', 'week', 'month', 'year']) for (let k = 1; k <= 60; k++) { const d = S.days(`${k} ${u}${k > 1 ? 's' : ''}`); ok(Math.abs(d - k * UNIT[u]) < 1e-3 && Math.abs(long(W.span(d)) - d) < 1e-9, `read: ${k} ${u}`); }
ok(W.span(540) === '18 months' && W.span(44) === '44 days' && W.span(14) === 'two weeks' && W.span(242) === 'eight months and two days' && W.span(1.5) === '36 hours', 'as a person would say it');

const n = [...bad.values()].reduce((a, b) => a + b, 0); console.log(`${things} things made up by chance and written down in ${lines} lines: read as they were meant. ${sentences} sentences about them and what was said of ${things * 2} endings, read back and counted a second time`); console.log(`${known} things as people describe them (a clinic, a choir, a marriage, a war economy): ${about} sentences, checked in the same way`);
console.log(n ? `\n${n} FAILED:\n${[...bad].slice(0, 14).map(([w, k]) => `  ${k} x ${w}`).join('\n')}` : `\n${good} checks, all held`); process.exitCode = n ? 1 : 0;
if (!n && !process.argv[2]) { const fs = require('fs'), to = require('path').join(__dirname, '..', 'results'); fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(to + '/says.json', JSON.stringify({ things, lines, sentences, endings: things * 2, known, about, checks: good }, null, 1) + '\n'); }
