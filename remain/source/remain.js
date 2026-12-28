/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Remain: what remains when you are gone, and who can go on with it.
 *
 * Someone writes down what there is: people, and things (a telephone, an account, a dog, a contract, a key). For each thing
 * the ways in are written: what one needs to get to it. Everything on one way is needed together; a second way does as well.
 * From that alone it follows, exactly and without guessing,
 *
 *   what the others can still reach when someone is taken out, over which steps, and after how many days
 *   what nobody can reach, and why
 *   the fewest and smallest things to put right, so that all that needs someone is reached in time
 *   who is enough together for each thing, and who would be missed most after that
 *
 * There is a single rule. A thing is reached when everything that one of its ways asks for is in hand. One begins with the
 * people who are there and goes on until nothing more can be reached. What is missing then can be reached by nobody, in
 * whatever order they try. tests/test.js tries all orders and all groups.
 *
 * No secret is kept: everything that is written to the device, to a file or to paper goes through tidy(), and tidy() lets
 * nothing pass that guard.js recognises. All of it was worked out from Epimystic's own principles, as one whole.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./guard.js')); else root.Remain = make(root.Guard);
})(typeof self !== 'undefined' ? self : this, function (Guard) {
  'use strict';

  const ANY = '*', OFFICE = '+';                                          // two needs that are no things: anyone who is there; the papers that offices give after a death
  /* how soon something has to be reached, in days. What can wait may take long, but it must be reached at all; so its number is large and not endless. */
  const EVER = 1e9, DUE = { day: 1, week: 7, months: 90, wait: EVER }, WHEN = ['day', 'week', 'months', 'wait'];

  /* What kinds of things there are. says: how one speaks of the person who has it (# is the thing). size: how much work it is
     to give it to a second person: 1 is done at home in some minutes, 2 needs a form, a visit or some practice. */
  const KINDS = {
    being: { one: 'Someone who needs care', says: ['can look after #', 'can look after #'], it: 'them', size: 2 },
    plant: { one: 'Plants', says: ['can look after #', 'can look after #'], it: 'them', size: 2 },
    device: { one: 'Telephone or computer', says: ['can open #', 'can open #'], it: 'it', size: 2 },
    account: { one: 'Account', says: ['gets into #', 'get into #'], it: 'it', size: 2 },
    contract: { one: 'Contract', says: ['may act on #', 'may act on #'], it: 'it', size: 2 },
    paper: { one: 'Paper, list or notebook', says: ['', ''], it: 'it', size: 1 },
    key: { one: 'Key', says: ['has #', 'have #'], it: 'it', size: 1 },
    code: { one: 'Password or number code', says: ['knows #', 'know #'], it: 'it', size: 1 },
    place: { one: 'House, room or safe', says: ['gets into #', 'get into #'], it: 'it', size: 2 },
    duty: { one: 'Something you do', says: ['can do #', 'can do #'], it: 'it', size: 2 },
    record: { one: 'Only a record: pictures, letters', says: ['gets to #', 'get to #'], it: 'it', size: 1 },
    other: { one: 'Something else', says: ['gets to #', 'get to #'], it: 'it', size: 2 },
  };

  /* ---- what can be reached ---------------------------------------------------------------------------------------------- */

  /* The same in numbers: 0 is anyone, 1 the papers of the offices, then the people, then the things. A way: the thing it leads
     to, what it needs, how many of these are enough, and how many days it takes. Ways that failed when they were tried are
     left out until they are put right. */
  function compile(S) {
    const ids = [ANY, OFFICE, ...S.people.map((p) => p.id), ...S.things.map((t) => t.id)], at = new Map(ids.map((x, i) => [x, i])), ways = [], users = ids.map(() => []), into = ids.map(() => []), first = 2 + S.people.length;
    S.things.forEach((t, i) => t.ways.forEach((w, k) => {
      const needs = [...new Set(w.needs)].map((x) => at.get(x)); if (w.failed || !needs.length || needs.includes(undefined)) return;
      const n = ways.push({ of: first + i, needs, k: w.of ? Math.min(w.of, needs.length) : needs.length, days: w.days || 0, way: k }) - 1; into[first + i].push(n); for (const x of needs) users[x].push(n);
    }));
    return { ids, at, ways, users, into, first, n: ids.length };
  }
  /* From what is in hand on day 0, always the earliest first. When the last thing that a way asks for arrives, the way opens;
     so nothing can be reached earlier than this says (Knuth 1977 showed it for such sums). Gives for each the day, the way and what was used. */
  function reach(c, start, lost) {
    const at = new Array(c.n).fill(Infinity), by = new Array(c.n).fill(-1), got = c.ways.map(() => []), wait = [];
    for (const s of start) if (!lost.has(s) && at[s] !== 0) { at[s] = 0; wait.push(s); }
    while (wait.length) {
      let b = 0; for (let i = 1; i < wait.length; i++) if (at[wait[i]] < at[wait[b]]) b = i; const v = wait.splice(b, 1)[0];
      for (const w of c.users[v]) {
        const W = c.ways[w]; if (got[w].length === W.k) continue; got[w].push(v); if (got[w].length < W.k) continue;
        const x = W.of, t = at[v] + W.days; if (lost.has(x) || t >= at[x]) continue; if (at[x] === Infinity) wait.push(x); at[x] = t; by[x] = w;
      }
    }
    return { at, by, got };
  }

  /* ---- a whole within the whole ------------------------------------------------------------------------------------------ */

  const whole = (S, id) => S.wholes.find((w) => w.id === id);
  function inside(S, id, of) { for (let w = whole(S, id), n = 0; w && n < 50; w = whole(S, w.in), n++) if (w.id === of) return true; return false; }        // is this whole a part of that one?
  /* Who leaves an office leaves only that. Their own things (the telephone at home that gets the code of the club's bank) go with them. */
  const belongs = (S, t, of) => !of || !t.whole || inside(S, t.whole, of) || inside(S, of, t.whole);

  /* ---- a question, and everything that follows from it ------------------------------------------------------------------------ */

  /* q: { out: people who are not there, lost: things that are gone, how: 'ill' they cannot be asked, 'died', 'left' an office,
     of: only this whole }.  given: things taken as already put right. */
  function view(S, q = {}, given = []) {
    const c = compile(S), out = new Set(q.out || []), gone = new Set(q.lost || []); if (q.how === 'left') { out.add('me'); for (const t of S.things) if (!belongs(S, t, q.of)) gone.add(t.id); }
    const lost = new Set([...gone].map((x) => c.at.get(x)).filter((x) => x !== undefined)), here = S.people.filter((p) => !out.has(p.id)), present = here.map((p) => c.at.get(p.id));
    const start = [...present, ...(here.length ? [0, ...(q.how === 'died' ? [1] : [])] : [])], opened = given.map((x) => c.at.get(x)).filter((x) => x !== undefined), r = reach(c, [...start, ...opened], lost);
    const need = S.things.filter((t) => t.due && t.runs !== 'ends' && !t.done && !gone.has(t.id) && (!q.of || inside(S, t.whole, q.of))).map((t) => ({ id: t.id, x: c.at.get(t.id), due: DUE[t.due] }));
    const state = new Map(S.things.map((t) => { const x = c.at.get(t.id), a = r.at[x]; return [t.id, gone.has(t.id) ? 'lost' : a === Infinity ? 'out' : t.due && a > DUE[t.due] ? 'late' : 'now']; }));
    return { S, q, c, r, start, lost, gone, out, here, present, opened, need, state, is: (id) => state.get(id), day: (id) => r.at[c.at.get(id)], all: () => reach(c, [0, ...S.people.map((p) => c.at.get(p.id))], new Set()) };
  }
  const missing = (V) => V.need.filter((n) => V.r.at[n.x] > n.due);

  /* ---- who is enough together --------------------------------------------------------------------------------------------------- */

  /* For each thing the smallest groups of people who reach it; an empty group means anyone. It is built up from the ways: whoever
     has every group a way asks for has the way. null when there are too many to be told. */
  function groups(V, most = 4000) {
    const { c, lost } = V, who = V.present.filter((p) => c.users[p].length); if (who.length > 30) return null;
    const fam = Array.from({ length: c.n }, () => []); if (V.present.length) { fam[0] = [0]; if (V.q.how === 'died') fam[1] = [0]; } who.forEach((p, i) => { fam[p] = [1 << i]; }); for (const x of V.opened) if (!lost.has(x)) fam[x] = [0];
    const add = (x, m) => { const f = fam[x]; if (f.some((g) => (g & m) === g)) return false; fam[x] = f.filter((g) => (g & m) !== m); fam[x].push(m); return true; };
    let work = 0, moved = true;
    while (moved) {
      moved = false;
      for (const W of c.ways) {
        if (lost.has(W.of)) continue;
        let some = [[0, 0]];                                              // [people so far, how many needs are met]
        for (let i = 0; i < W.needs.length; i++) { const next = [], rest = W.needs.length - i - 1; for (const [m, k] of some) { if (k + rest >= W.k) next.push([m, k]); if (k < W.k) for (const g of fam[W.needs[i]]) next.push([m | g, k + 1]); } some = next; if ((work += some.length) > most * 50 || some.length > most) return null; }
        for (const [m, k] of some) if (k === W.k && add(W.of, m)) moved = true;
      }
    }
    const names = (m) => who.filter((_, i) => (m >> i) & 1).map((p) => c.ids[p]);
    return new Map(V.S.things.map((t) => [t.id, fam[c.at.get(t.id)].map(names).sort((a, b) => a.length - b.length)]));
  }

  /* ---- the fewest and smallest things to put right --------------------------------------------------------------------------------- */

  /* To put a thing right means: someone who is left can get into it themselves. Of all choices that bring everything that needs
     someone within reach in time, the fewest are looked for, and among these the ones that are the least work.
     Every choice of the same number is tried, with two shortcuts that lose nothing: something has to be put right among what the
     missing thing hangs on, and what another one opens anyway need not be tried itself. exact: no smaller number is possible;
     least: and no choice of this number is less work. Both are false or true, and never guessed. */
  function repairs(V, { time = 500 } = {}) {
    const { S, c, r, lost, start } = V, end = Date.now() + time, isThing = (x) => x >= c.first, item = (x) => S.things[x - c.first], size = (x) => KINDS[item(x).kind].size, base = [...start, ...V.opened];
    const may = (x) => isThing(x) && !lost.has(x) && !item(x).fixed, open = (set) => reach(c, [...base, ...set], lost), best = open(Array.from({ length: c.n }, (_, x) => x).filter(may));
    const never = V.need.filter((n) => best.at[n.x] > n.due), need = V.need.filter((n) => best.at[n.x] <= n.due), bad = (r2) => need.filter((n) => r2.at[n.x] > n.due), gains = (r2) => need.filter((n) => r2.at[n.x] <= n.due).length;
    if (!bad(r).length) return { sets: [], set: [], never: never.map((n) => c.ids[n.x]), exact: true, one: null, more: [] };
    /* what a thing hangs on, as far as it is not in hand already */
    const under = (x, r2, set) => { const seen = new Set([x]), todo = [x], list = []; while (todo.length) { const y = todo.pop(); if (may(y) && r2.at[y] > 0 && !set.includes(y)) list.push(y); for (const w of c.into[y]) if (c.ways[w].needs.filter((z) => best.at[z] < Infinity).length >= c.ways[w].k) for (const z of c.ways[w].needs) if (isThing(z) && !lost.has(z) && r2.at[z] > 0 && !seen.has(z)) { seen.add(z); todo.push(z); } } return list; };
    let exact = true, late = false, found = [];
    for (let k = 1; !found.length && !late; k++) {
      const seen = new Set();
      (function go(set, r2) {
        if (late || Date.now() > end) { late = true; return; } const miss = bad(r2); if (!miss.length) { found.push({ set, r: r2 }); return; } if (set.length === k) return;
        let some = null; for (const m of miss) { const h = under(m.x, r2, set); if (!some || h.length < some.length) some = h; if (some.length < 2) break; }
        const tries = some.map((x) => ({ x, r: open([...set, x]), size: size(x) }));
        for (const a of tries) {
          if (tries.some((b) => b !== a && b.r.at[a.x] === 0 && b.size <= a.size && !(a.r.at[b.x] === 0 && a.size === b.size && a.x < b.x))) continue;      // whoever has b has a as well
          const next = [...set, a.x].sort((p, q2) => p - q2), name = next.join(); if (seen.has(name)) continue; seen.add(name); go(next, a.r);
        }
      })([], r);
    }
    if (!found.length) {                                        // too many to try all: always the one that brings back most, and then whatever proves needless is left out
      exact = false; const set = []; let r2 = r; while (bad(r2).length) { let top = null; const all = new Set(bad(r2).flatMap((m) => under(m.x, r2, set))); for (const x of all) { const r3 = open([...set, x]), g = gains(r3) + (Infinity > r3.at[x] ? .001 * r3.at.filter((a) => a < Infinity).length : 0) - .0001 * size(x); if (!top || g > top.g) top = { x, r: r3, g }; } set.push(top.x); r2 = top.r; }
      for (let i = set.length - 1; i >= 0; i--) { const less = set.filter((_, j) => j !== i); if (!bad(open(less)).length) set.splice(i, 1); } found = [{ set, r: open(set) }];
    }
    const work = (set) => set.reduce((s, x) => s + size(x), 0), things = (r2) => r2.at.filter((a) => a < Infinity).length; found.sort((a, b) => a.set.length - b.set.length || work(a.set) - work(b.set) || things(b.r) - things(a.r) || (a.set.join() < b.set.join() ? -1 : 1));
    /* in which order: each time the one that brings back most of what is still missing */
    const left = found[0].set.slice(), order = []; let now = r; while (left.length) { let top = null; for (const x of left) { const r2 = open([...order.map((o) => o.x), x]), g = gains(r2) + .001 * things(r2); if (!top || g > top.g) top = { x, r: r2, g }; } order.push({ x: top.x, brings: list(c, now, top.r) }); now = top.r; left.splice(left.indexOf(top.x), 1); }
    /* the single one that does most, for whoever does only one; and what could stand in for each */
    let one = null; for (const x of new Set(bad(r).flatMap((m) => under(m.x, r, [])))) { const r2 = open([x]), g = gains(r2) + .001 * things(r2) - .0001 * size(x); if (!one || g > one.g) one = { x, g, r: r2 }; }
    const chosen = found[0].set, instead = (x) => { const rest = chosen.filter((y) => y !== x); return [...new Set(bad(open(rest)).flatMap((m) => under(m.x, open(rest), rest)))].filter((y) => y !== x && !bad(open([...rest, y])).length); };
    return { set: order.map((o) => c.ids[o.x]), brings: order.map((o) => o.brings), instead: order.map((o) => instead(o.x).map((x) => c.ids[x])), size: work(chosen), sets: found.map((f) => f.set.map((x) => c.ids[x])), never: never.map((n) => c.ids[n.x]), exact, least: exact && !late, one: one && { id: c.ids[one.x], brings: list(c, r, one.r) } };
  }
  const list = (c, before, after) => c.ids.filter((_, x) => x >= c.first && before.at[x] === Infinity && after.at[x] < Infinity || (x >= c.first && after.at[x] < before.at[x] && before.at[x] < Infinity));

  /* ---- what else hangs on one person or one thing ------------------------------------------------------------------------------------- */

  /* Who would be missed most after that: for each one who is still there, what would no longer be reached in time without them. */
  function hangs(V) {
    const now = V.need.filter((n) => V.r.at[n.x] <= n.due); return V.here.filter((p) => V.c.users[V.c.at.get(p.id)].length).map((p) => { const r = view(V.S, { ...V.q, out: [...V.out, p.id] }, V.opened.map((x) => V.c.ids[x])).r; return { id: p.id, without: now.filter((n) => r.at[n.x] > n.due).map((n) => n.id), of: now.length }; }).sort((a, b) => b.without.length - a.without.length);
  }
  /* If this thing were lost tomorrow and everybody were there, you too: what could no longer be reached? */
  const without = (S, id) => { const a = view(S, {}), b = view(S, { lost: [id] }); return S.things.filter((t) => t.id !== id && !['code', 'key'].includes(t.kind) && a.is(t.id) !== 'out' && b.is(t.id) === 'out').map((t) => t.id); };

  /* ---- ways that close upon themselves ---------------------------------------------------------------------------------------------------- */

  /* The e-mail needs the telephone and the telephone needs the e-mail: whoever is in neither gets into neither. Among what
     cannot be reached, every group in which each one waits for the others, told as its shortest ring. opens: those of the ring that
     open all the others when they are put right. It need not be any of them, because one may ask for something else as well. */
  function loops(V) {
    const { c, r, lost } = V, shut = (x) => x >= c.first && r.at[x] === Infinity && !lost.has(x), to = Array.from({ length: c.n }, (_, x) => (shut(x) ? [...new Set(c.into[x].flatMap((w) => c.ways[w].needs))].filter(shut) : []));
    const from = (s) => { const seen = new Set(), todo = [...to[s]]; while (todo.length) { const y = todo.pop(); if (seen.has(y)) continue; seen.add(y); todo.push(...to[y]); } return seen; }, far = to.map((_, x) => (to[x].length ? from(x) : new Set())), done = new Set(), out = [];
    for (let s = c.first; s < c.n; s++) {
      if (done.has(s) || !far[s].has(s)) continue; const g = [...far[s]].filter((x) => far[x].has(s)); g.forEach((x) => done.add(x)); let ring = null;
      for (const a of g) { const back = new Map([[a, null]]), todo = [a]; let hit = null; while (todo.length && hit === null) { const v = todo.shift(); for (const w of to[v]) { if (w === a) { hit = v; break; } if (g.includes(w) && !back.has(w)) { back.set(w, v); todo.push(w); } } } if (hit !== null) { const way = []; for (let v = hit; v !== null; v = back.get(v)) way.unshift(v); if (!ring || way.length < ring.length) ring = way; } }
      const opens = ring.filter((x) => { const r2 = reach(c, [...V.start, ...V.opened, x], lost); return ring.every((y) => r2.at[y] < Infinity); });
      out.push({ ring: ring.map((x) => c.ids[x]), all: g.map((x) => c.ids[x]), opens: opens.map((x) => c.ids[x]) });
    }
    return out;
  }

  /* ---- told in sentences ---------------------------------------------------------------------------------------------------- */

  /* A sentence is a list of words and of names; a name is { n: the name, id }. So the page can show names as names, and the
     paper too. The voice says how the writer is called: "you" on the page, by name for those who read it later. */
  const text = (s) => s.map((x) => (typeof x === 'string' ? x : x.n)).join(''), or = (a) => a.flatMap((x, i) => (i ? [', or ', x] : [x])).flat();
  /* "A, B and C". Where a name holds a comma itself, the names are set apart more clearly: "Edda, my mother; Biscuit, the dog; and Car" */
  const and = (a, last = 'and') => { const wide = a.some((x) => text([x].flat()).includes(',')), mid = wide ? '; ' : ', ', end = (wide ? (a.length > 2 ? ';' : ',') : '') + ` ${last} `; return a.flatMap((x, i) => (i ? [i === a.length - 1 ? end : mid, x] : [x])).flat(); };
  const cap = (s) => (typeof s[0] === 'string' ? [s[0][0].toUpperCase() + s[0].slice(1), ...s.slice(1)] : s);
  /* "Photographs need", "The house needs": the last word before "of", "in" or a comma decides */
  function plural(name) {
    if (/^\S+ing\b/i.test(name)) return false; const head = name.split(/,|\s(?:of|in|on|at|for|with|to|from|by|under|behind)\s/i)[0]; if (/,.*,/.test(name)) return true;
    if (/\s(?:and|&)\s/i.test(head)) return !/\s(?:card|account|contract|subscription|bill|insurance|policy|folder|box|app|shop|store|bank|membership)$/i.test(head);      // "Marks and Spencer card" is one card
    return /[^aius]s$|ies$|oes$|[aeiou]ys$|cards$|mails$/i.test(head) && !/(?:^|\s)(?:gas|news|lens|chess|mercedes|james|charles|agnes|hermes|frances|ines|moses)$/i.test(head);
  }
  const them = (t) => KINDS[t.kind].it === 'them' || plural(t.name);        // nobody who needs care is called "it"
  const first = (name) => { const w = name.trim().split(/\s+/); return w.length > 1 && w[0].length > 2 && !/\.$|^(?:the|my|our|mrs?|miss|dr|prof|sir|aunt|uncle|herr|frau|mme|sri|shri|smt)$/i.test(w[0]) ? w[0] : name; };      // "Leela Brandt" is called Leela in a sentence
  /* Father and son may both be called Peter. Then the writer is called by the whole name, and where that is not enough, "Peter (the writer)". */
  function called(S, me) { const low = (n) => n.trim().toLowerCase(), word = (n) => low(n).split(/\s+/)[0], same = S.people.slice(1).filter((p) => word(p.name) === word(me)); return !same.length ? first(me) : /\s/.test(me.trim()) && !same.some((p) => low(p.name) === low(me)) ? me : me + ' (the writer)'; }
  function speaker(S, me = 'you') {
    const own = me === 'you' ? null : called(S, me), thing = (id) => S.things.find((x) => x.id === id), person = (id) => S.people.find((x) => x.id === id);
    const nameOf = (id) => { if (id === 'me') return own ? { n: own, id } : 'you'; const p = person(id) || thing(id); return p ? { n: p.name, id } : id === ANY ? 'someone who is there' : id === OFFICE ? 'the papers that offices give after a death' : 'something that is no longer here'; };
    const who = (ids, last) => and(ids.map(nameOf), last);
    /* who does what with it: "you know it", "Tomas has Key of the house". name: null says "it" */
    const does = (t, ids, name) => {
      const many = ids.length > 1 || (ids[0] === 'me' && !own), more = plural(t.name), it = them(t) ? 'them' : 'it';
      if (t.kind === 'paper') return [many ? 'know where ' : 'knows where ', name || (more ? 'they' : 'it'), more ? ' are' : ' is']; const says = KINDS[t.kind].says[many ? 1 : 0].split('#'); return [says[0], name || it, says[1]].filter((x) => x !== '');
    };
    /* what one needs, as one would say it: "in The house, with Password of my computer" */
    const means = (ids) => { const place = ids.filter((x) => thing(x)?.kind === 'place'), rest = ids.filter((x) => !place.includes(x)); return [...(place.length ? ['in ', ...who(place)] : []), ...(place.length && rest.length ? [', '] : []), ...(rest.length ? ['with ', ...who(rest)] : [])]; };
    return { nameOf, who, does, means, thing, person };
  }
  const days = (d) => (d === 1 ? 'one day' : d < 14 ? d + ' days' : d % 7 === 0 && d <= 84 ? d / 7 + ' weeks' : d < 60 ? d + ' days' : 'about ' + Math.round(d / 30) + ' months'), after = (d) => (d ? 'after ' + days(d) : 'at once');

  /* Why nobody gets to it: what is missing on each way, down to where it begins. told: what was explained already and need not be
     explained again. it: the name stands above it already, so the first sentence may say "it". */
  function why(V, id, me, told = new Set(), it = false) {
    const { S, r, c } = V, sp = speaker(S, me), out = [], there = (x) => r.at[c.at.get(x)] < Infinity; let last = it ? id : null, more = false;
    (function go(id, top) {
      if (!top && told.has(id)) return; if (out.length > 30) { more = true; return; } told.add(id); const t = sp.thing(id), name = sp.nameOf(id), short = last === id ? null : name;
      if (V.gone.has(id)) {
        const w = whole(S, V.q.of), of = whole(S, t.whole), some = plural(t.name); if (V.q.how !== 'left' || !w || belongs(S, t, V.q.of)) { out.push([name, some ? ' are lost.' : ' is lost.']); return; }
        out.push(of.sort === 'office' ? [name, some ? ' belong to ' : ' belongs to ', { n: of.name }, ' and not to ', { n: w.name }, '.'] : [name, me && me !== 'you' ? '' : some ? ' are your own and' : ' is your own and', some ? ' do not belong to ' : ' does not belong to ', { n: w.name }, '.']); return;
      }
      const ways = t.ways.filter((w) => w.needs.length && !w.failed), failed = t.ways.filter((w) => w.failed);
      if (!ways.length) { const f = failed.at(-1); out.push(f ? [name, ` was tried on ${date(f.failed.on)} and it did not work${f.failed.why ? ': ' + f.failed.why.replace(/[.\s]+$/, '') : ''}.`] : ['Nobody has said how one gets to ', name, '.']); last = null; return; }
      /* on each way only what is not there; a way that lacks more than another one adds nothing */
      const lack = ways.filter((w) => !(w.needs.includes(OFFICE) && !there(OFFICE) && ways.some((o) => !o.needs.includes(OFFICE)))).map((w) => ({ w, not: [...new Set(w.needs)].filter((x) => !there(x)) })), least = lack.filter((a, i) => a.w.of || !lack.some((b, j) => j !== i && !b.w.of && b.not.every((x) => a.not.includes(x)) && (b.not.length < a.not.length || j < i)));
      const cards = least.filter((a) => a.w.of), rest = least.filter((a) => !a.w.of), one = (a) => a.not.length === 1 && sp.person(a.not[0]), alone = rest.filter(one).map((a) => a.not[0]), others = rest.filter((a) => !one(a)).map((a) => a.not), needs = plural(t.name) ? ' need ' : ' needs ';
      if (alone.length) { out.push(['only ', ...sp.who(alone), ' ', ...sp.does(t, alone, short), '.']); if (others.length) out.push(['otherwise one needs ', ...or(others.map((o) => sp.who(o))), '.']); }
      else if (others.length) out.push([...(top && !short ? [them(t) ? 'they need ' : 'it needs '] : [name, needs]), ...or(others.map((o) => sp.who(o))), '.']);
      for (const a of cards) { const n = a.w.needs.length - a.not.length; out.push([name, plural(t.name) ? ' are' : ' is', ` held in cards. ${a.w.of} of `, ...sp.who(a.w.needs), ` have to come together, and ${['none of them is', 'only one of them is'][n] || `only ${n} of them are`} there.`]); }
      const next = others.flat().filter((x) => sp.thing(x)); last = !cards.length && others.length === 1 && others[0].length === 1 ? next[0] || null : null;
      for (const x of next) { go(x); last = null; }
    })(id, true); if (more) out.push(['it goes on like this, over more steps than are told here.']);
    return out.map(cap);
  }

  /* Every way that is open: who alone, who with what, and after how long. "Tomas or Idris has it." "Or Nora, in The house."
     bare: as it stands after a colon, without a capital. only: the number of the one way that is meant; then no other is told. */
  function doors(V, id, me, bare, only = null) {
    const { S, r, c } = V, sp = speaker(S, me), t = sp.thing(id), at = (x) => r.at[c.at.get(x)], open = t.ways.filter((w) => w.needs.length && !w.failed && [...new Set(w.needs)].filter((x) => at(x) < Infinity).length >= (w.of || new Set(w.needs).size)), out = [], meant = only === null ? null : t.ways[only];
    const late = (w) => { const all = [...new Set(w.needs)].map(at).sort((a, b) => a - b), d = all[(w.of || all.length) - 1] + w.days; return d ? ', ' + after(d) : ''; }, solo = (w) => w.needs.length === 1 && sp.person(w.needs[0]) && !late(w), alone = [...new Set(open.filter(solo).map((w) => w.needs[0]))];
    if (V.opened.includes(c.at.get(id))) return [[bare ? 'as if it were put right.' : 'As if it were put right.']];
    if (alone.length && (!meant || solo(meant))) out.push([...sp.who(alone, 'or'), ' ', ...sp.does(t, alone.slice(-1), null), '.']);
    for (const w of open) {
      if (solo(w) || (meant && w !== meant)) continue; const people = w.needs.filter(sp.person), things = w.needs.filter(sp.thing), so = late(w); let says;
      if (w.of) says = [`it is in cards. Any ${w.of} of `, ...sp.who(w.needs), ' bring it back together', so];
      else if (w.needs[0] === ANY && w.needs.length === 1) says = ['anyone who is there ', ...sp.does(t, [ANY], null), so];
      else if (w.needs[0] === OFFICE && w.needs.length === 1) says = ['with the papers that offices give after a death', so];
      else says = [...(people.length ? [...sp.who(people), people.length > 1 ? ' together' : things.length ? '' : ' alone', things.length ? ', ' : ''] : []), ...(things.length ? sp.means(things) : []), so].filter((x) => x !== '');
      out.push([...(out.length ? ['or '] : []), ...says, '.']);
    }
    return bare ? out : out.map(cap);
  }
  /* The same in one line: "you, in The house, or Noor, in The house." */
  const inOne = (l) => l.flatMap((s, i) => (i < l.length - 1 ? [...s.slice(0, -1), ', '] : s));
  /* How one gets to it at the soonest: every step in order, each with who does it or with what. */
  function route(V, id, me) {
    const { S, c, r } = V, out = [], done = new Set();
    (function go(x) {
      if (x < c.first || done.has(x)) return; done.add(x); const w = r.by[x]; if (w < 0) return; const W = c.ways[w]; r.got[w].slice().sort((a, b) => W.needs.indexOf(a) - W.needs.indexOf(b)).forEach(go);
      const t = S.things[x - c.first]; out.push({ id: t.id, way: W.way, name: t.name, note: t.note, says: doors(V, t.id, me, true, W.way)[0] || [] });
    })(c.at.get(id));
    return out;
  }

  /* ---- one evening to try it --------------------------------------------------------------------------------------------------------------------------- */

  /* Which three things should the others try to reach? The three whose quickest ways together go over most of what was never tried
     (or not for a year). No three is left out: they are gone through from the longest ways on, and only those are not looked at
     that could not be better any more. */
  function evening(V, today, take = 3) {
    const { S, c, r } = V, fresh = (w) => { const t = S.things[c.ways[w].of - c.first], d = t.ways[c.ways[w].way].tried; return d && dayOf(today) - dayOf(d) < 365; }, cand = V.need.filter((n) => r.at[n.x] < Infinity).map((n) => { const set = new Set(); (function go(x) { const w = r.by[x]; if (x < c.first || w < 0 || set.has(w)) return; set.add(w); r.got[w].forEach(go); })(n.x); return { id: n.id, due: n.due, ways: [...set].filter((w) => !fresh(w)) }; }).filter((n) => n.ways.length);
    const all = new Set(cand.flatMap((n) => n.ways)), bit = new Map([...all].map((w, i) => [w, 1n << BigInt(i)])), mask = cand.map((n) => n.ways.reduce((m, w) => m | bit.get(w), 0n)), count = (m) => { let n = 0; for (; m; m &= m - 1n) n++; return n; }; let best = null;
    const soon = (i) => Math.min(999, cand[i].due), pool = cand.map((_, i) => i).sort((a, b) => cand[b].ways.length - cand[a].ways.length || soon(a) - soon(b)), most = Math.min(take, pool.length), first = pool.map(() => 0); for (let i = pool.length - 1, m = 999; i >= 0; i--) first[i] = m = Math.min(m, soon(pool[i]));
    (function pick(from, set, m, n, rank) {
      const left = most - set.length; if (!left) { if (!best || n > best.n || (n === best.n && rank < best.rank)) best = { set, n, rank }; return; }
      for (let i = from; i <= pool.length - left; i++) { if (best) { let could = n; for (let j = 0; j < left; j++) could += cand[pool[i + j]].ways.length; if (could < best.n || (could === best.n && rank + left * first[i] >= best.rank)) return; } const m2 = m | mask[pool[i]]; pick(i + 1, [...set, pool[i]], m2, count(m2), rank + soon(pool[i])); }
    })(0, [], 0n, 0, 0);
    return { things: best && cand.length ? best.set.map((i) => cand[i].id).sort((a, b) => WHEN.indexOf(S.things.find((t) => t.id === a).due) - WHEN.indexOf(S.things.find((t) => t.id === b).due)) : [], covers: best ? best.n : 0, of: all.size };
  }
  /* What came of it is kept, whatever happens later. A way that did not work no longer counts until it is put right. */
  function tried(S, V, id, on, { worked, at, missing: lacks }) {
    const steps = route(V, id), t = S.things.find((x) => x.id === id);
    if (worked) for (const s of steps) { const w = S.things.find((x) => x.id === s.id).ways[s.way]; w.tried = on; }
    else { const s = steps.find((x) => x.id === at) || steps.at(-1); if (s) { const w = S.things.find((x) => x.id === s.id).ways[s.way]; w.failed = { on, why: lacks || '' }; } }
    S.tries.push({ on, id, name: t.name, worked: !!worked, at: worked ? '' : (S.things.find((x) => x.id === at) || t).name, missing: worked ? '' : lacks || '' });
  }

  /* ---- days ------------------------------------------------------------------------------------------------------------------------------------------------ */

  const dayOf = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return null; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCDate() === +m[3] && d.getUTCMonth() === +m[2] - 1 ? Math.round(d / 86400000) : null; };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], date = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : ''; };

  /* After how many months something has probably changed. Telephones, passwords and contracts change soonest. */
  const LASTS = { device: 12, code: 12, account: 12, contract: 12, person: 12, being: 12, duty: 12, plant: 12, other: 24, key: 24, place: 24, paper: 24, record: 36 };
  const stale = (S, today) => { const t = dayOf(today), old = (x, kind) => { const d = dayOf(x.seen); return d === null ? null : { id: x.id, name: x.name, kind, days: t - d, over: t - d - LASTS[kind] * 30.4 }; }; return [...S.people.filter((p) => p.id !== 'me').map((p) => old(p, 'person')), ...S.things.filter((x) => !x.done && x.runs !== 'ends').map((x) => old(x, x.kind))].filter((x) => x && x.over > 0).sort((a, b) => rank(a.kind) - rank(b.kind) || b.days - a.days); }, rank = (k) => Object.keys(LASTS).indexOf(k);

  /* ---- what runs on --------------------------------------------------------------------------------------------------------------------------------------------- */

  const TIMES = { month: 12, quarter: 4, year: 1 };
  /* Whole cents in a year, so that nothing is lost by dividing. */
  const costs = (S, of) => { const l = S.things.filter((t) => t.runs === 'on' && t.cost > 0 && !t.done && (!of || inside(S, t.whole, of))); return { things: l.map((t) => t.id), year: l.reduce((s, t) => s + t.cost * TIMES[t.per], 0) }; };
  const sum = (c, unit) => { const n = (c % 100 ? (c / 100).toFixed(2) : String(Math.round(c / 100))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return unit && !/^[A-Za-z]/.test(unit) ? unit + n : n + (unit ? ' ' + unit : ''); };
  /* A whole is over when everything in it that still runs or still needs someone has stopped. */
  const dueOf = (t) => t.due || (t.runs === 'on' && t.cost > 0 ? 'wait' : '');
  const closing = (S, of) => { const l = S.things.filter((t) => t.runs !== 'ends' && dueOf(t) && (!of || inside(S, t.whole, of))); return { all: l.length, over: l.filter((t) => t.done).length, left: l.filter((t) => !t.done).map((t) => t.id) }; };

  /* ---- the booklet ------------------------------------------------------------------------------------------------------------------------------------------------- */

  const TITLES = { day: 'On the first day', week: 'In the first week', months: 'In the first months', wait: 'This can wait' }, TELL = { day: 'on the first day', week: 'in the first week', months: 'in the first months' };
  /* The last day on which something was written or confirmed. Of later days nothing is known, so the booklet carries this one. */
  const asOf = (S) => [S.made, S.looked, ...S.people.map((p) => p.seen), ...S.things.map((t) => t.seen)].filter(Boolean).sort().at(-1) || '';
  /* The pages of an office are read by people who have nothing to do with the home. So whoever has to do only with the rest is left out of them. */
  function strangers(S, of) {
    const w = whole(S, of); if (!w || w.sort !== 'office') return []; const touches = (p, t) => t.ways.some((y) => y.needs.includes(p.id)), leads = (p, inner) => S.wholes.some((x) => x.lead === p.id && inside(S, x.id, of) === inner);
    return S.people.slice(1).filter((p) => !leads(p, true) && !S.things.some((t) => inside(S, t.whole, of) && touches(p, t)) && (leads(p, false) || S.things.some((t) => touches(p, t))));
  }
  /* Everything in the order in which others need it. of: only this whole. all: what is over already is shown in its place, else it is named at the end. Gives { title, by, on, parts: [{ title, says, items }] }. */
  function booklet(S, today, of = null, all = false) {
    const w = whole(S, of); if (!w) of = null; const office = w ? w.sort === 'office' : S.wholes.every((x) => x.sort === 'office'), me = S.people[0].name || 'the writer', q = { out: ['me'], how: office ? 'left' : 'ill', of }, V = view(S, q), D = office ? null : view(S, { out: ['me'], how: 'died', of }), sp = speaker(S, me), parts = [], live = S.things.filter((t) => (!of || inside(S, t.whole, of)) && (all || !t.done)), normal = V.all().at, c0 = (id) => V.c.at.get(id);
    /* each thing with all its open ways and, when the way is longer than one step, with the steps before it; what is shut says why, one level deep: the rest stands under what one needs to get in */
    const item = (t) => {
      const shut = V.is(t.id) === 'out', steps = shut ? [] : route(V, t.id, me).slice(0, -1), death = D && D.is(t.id) !== 'out' && (shut || V.is(t.id) === 'late') && D.day(t.id) !== V.day(t.id) ? after(D.day(t.id)) : null;
      const w1 = shut ? why(V, t.id, me, new Set(S.things.filter((x) => x !== t).map((x) => x.id)), true) : [];
      return { id: t.id, name: t.name, kind: t.kind, done: t.done, todo: t.todo, note: t.note, whole: S.wholes.length > 1 && !of && whole(S, t.whole) ? whole(S, t.whole).name : '', cost: t.cost ? sum(t.cost, S.unit) + ' a ' + t.per : '', open: shut ? [] : doors(V, t.id, me), steps, shut: !shut ? null : w1.length === 1 && w1[0][0] === 'Only ' ? w1 : [['Nobody gets to ', them(t) ? 'them' : 'it', ...(normal[c0(t.id)] < Infinity ? [' without ', sp.nameOf('me')] : []), '.'], ...w1], death: death && [`After a death ${plural(t.name) ? 'they open' : 'it opens'} ${death}, with the papers that offices then give.`] };
    };
    const away = strangers(S, of), people = S.people.slice(1).filter((p) => !away.includes(p)); if (people.length) parts.push({ title: 'The people', people: people.map((p) => ({ name: p.name, is: p.is, phone: p.phone, tell: p.tell ? 'Tell them ' + TELL[p.tell] + '.' : '', first: p.tell ? WHEN.indexOf(p.tell) : 9 })).sort((a, b) => a.first - b.first) });
    for (const d of WHEN) { const l = live.filter((t) => dueOf(t) === d && t.runs !== 'ends'); if (l.length) parts.push({ title: TITLES[d], due: d, items: l.map(item) }); }
    /* what stops without the writer, what goes on by itself, and what that costs until someone ends it */
    const c = costs(S, of), some = (f) => live.filter((t) => f(t) && t.runs !== 'ends' && dueOf(t) && !t.done).map((t) => sp.nameOf(t.id)), alive = (t) => ['being', 'plant'].includes(t.kind), said = (l, one, more) => l.length && [l.length > 1 ? more : one, ...and(l), '.'], need = some(alive), stops = some((t) => !alive(t) && t.runs === 'stops'), goes = some((t) => !alive(t) && t.runs === 'on');
    if (need.length || stops.length || goes.length) parts.push({ title: 'What stops and what runs on', lines: [said(need, 'This one needs someone, whatever else happens: ', 'These need someone, whatever else happens: '), said(stops, 'This stops until someone goes on with it: ', 'These stop until someone goes on with them: '), said(goes, 'This runs on by itself: ', 'These run on by themselves: ')].filter(Boolean), sum: c.things.length ? `What runs on costs ${sum(c.year, S.unit)} a year in all, until someone ends it.` : '', costs: c.things.map((id) => { const t = S.things.find((x) => x.id === id); return [t.name, sum(t.cost, S.unit) + ' a ' + t.per]; }) });
    const means = live.filter((t) => !dueOf(t) && t.runs !== 'ends' && t.kind !== 'record'); if (means.length) parts.push({ title: 'What one needs to get in', says: ['Who has the keys, who knows the codes, where the papers are. The codes themselves do not stand here.'], means: means.map((t) => ({ ...item(t), steps: [] })) });
    const lead = S.wholes.filter((x) => x.lead && (!of || inside(S, x.id, of))); if (lead.length) parts.push({ title: 'Who decides in doubt', lines: lead.map((x) => ['For ', { n: x.name }, ': ', sp.nameOf(x.lead), '.']) });
    const rec = live.filter((t) => t.kind === 'record' && !t.due && t.runs !== 'ends'), ends = live.filter((t) => t.runs === 'ends');
    if (rec.length) parts.push({ title: 'Only a record', says: ['These show or tell something of the person. They are not the person, and nothing has to be done with them.'], items: rec.map(item) });
    const done = all ? [] : S.things.filter((t) => t.done && (!of || inside(S, t.whole, of))); if (done.length) parts.push({ title: 'This is over', says: ['Its box was ticked: someone has taken it over, or it has ended.'], lines: done.map((t) => [{ n: t.name }, `, since ${date(t.done)}.`]) });
    if (ends.length) parts.push({ title: 'This has ended', says: ['Nobody has to go on with it.'], lines: ends.map((t) => [{ n: t.name }, t.note ? ': ' + t.note.replace(/[.\s]+$/, '') + '.' : '.']) });
    parts.push({ title: 'When it is over', says: [`${of ? w.name : S.wholes.length > 1 ? 'All of this' : S.wholes[0].name} is closed when every box here is ticked and nothing runs on any more. A pause is not an end.`] });
    return { title: office ? 'For those who come after me' : 'When I cannot be asked', by: S.people[0].name, of: w ? w.name : '', on: date(asOf(S) || today), parts };
  }
  /* The short one, for a wallet or a notice board: whom to call, first those who have to be told on the first day, and who or what needs
     someone today. It has to fit on one page; what has no room is counted. A stranger may read it: no way in stands on it, and what is
     said of a person is left out when it speaks of a key. of: only this whole, as in the booklet. */
  function card(S, of = null) {
    const away = strangers(S, of), call = S.people.slice(1).filter((p) => !away.includes(p) && p.phone && p.tell !== 'months' && p.tell !== 'week').sort((a, b) => (b.tell === 'day') - (a.tell === 'day')), today = ['being', 'duty'].flatMap((k) => S.things.filter((t) => t.kind === k && t.due === 'day' && t.runs !== 'ends' && !t.done && (!of || inside(S, t.whole, of)))), keeper = S.people.find((p) => p.id === S.keeper);
    return { by: S.people[0].name, call: call.slice(0, 5).map((p) => ({ name: p.name, is: /\bkeys?\b|schlüssel|\bclés?\b|\bllaves?\b|\bchiavi?e?\b|\bchaves?\b|sleutel|चाबी|钥匙|鍵/iu.test(p.is) ? '' : p.is, phone: p.phone })), moreCall: Math.max(0, call.length - 5), today: today.slice(0, 6).map((t) => t.name), moreToday: Math.max(0, today.length - 6), keeper: keeper ? keeper.name : '' };
  }

  /* ---- a file of one's own ----------------------------------------------------------------------------------------------------------------------------------------------- */

  const LINE = '==== From here on for the page only. Please change nothing below this line. ====', wrap = (s, w = 78, pad = '', next = pad) => { const out = []; let l = ''; for (const x of s.split(/\s+/)) { if (l && (l + ' ' + x).length > w - pad.length) { out.push((out.length ? next : pad) + l); l = x; } else l = l ? l + ' ' + x : x; } if (l) out.push((out.length ? next : pad) + l); return out.join('\n'); };
  /* The upper part can be read by anyone with any program, in twenty years as well. The lower part is for the page. */
  function write(S, today) {
    const { state } = tidy(S), b = booklet(state, today), o = ['EPIMYSTIC REMAIN', '', b.title, b.by, `This is how it was on ${b.on}.`], put = (s) => o.push(wrap(s, 78, '    '));
    for (const p of b.parts) {
      o.push('', '', p.title.toUpperCase(), ''); if (p.says) o.push(wrap(p.says.join(' ')), ''); if (p.sum) { for (const l of p.lines) o.push(wrap(text(l))); o.push('', wrap(p.sum)); } for (const x of p.people || []) o.push(wrap([x.name + (x.is ? ', ' + x.is : ''), x.phone && 'Telephone ' + x.phone, x.tell].filter(Boolean).join('. ').replace(/\.?$/, '.'))); for (const [a, c] of p.costs || []) o.push(`${a}: ${c}`); for (const l of (p.sum ? [] : p.lines) || []) o.push(wrap(text(l)));
      for (const x of p.items || []) { o.push(`[ ] ${x.name}${x.whole ? ' (' + x.whole + ')' : ''}`); if (x.todo) put(x.todo); if (x.note) put(x.note); if (x.open.length) put(x.open.map(text).join(' ')); for (const s of x.steps) o.push(wrap(`${s.name}: ${text(s.says)}${s.note ? ' ' + s.note : ''}`, 78, '    - ', '      ')); if (x.shut) put(x.shut.map(text).join(' ')); if (x.death) put(text(x.death)); o.push(''); }
      for (const x of p.means || []) o.push(wrap([x.name + (x.whole ? ' (' + x.whole + ')' : '') + ':', x.todo, x.note, ...x.open.map(text), ...(x.shut || []).map(text)].filter(Boolean).join(' '), 78, '', '    '));
    }
    return [...o, '', wrap('What is changed in this upper part stays in this file. The page Remain reads only what stands below the line.'), '', LINE, JSON.stringify(state), ''].join('\r\n').replace(/\r?\n/g, '\r\n');
  }
  function read(file) {
    const at = String(file).indexOf(LINE); if (at < 0) throw new Error('This is not a file of Remain, or its lower part is missing.'); let x; try { x = JSON.parse(String(file).slice(at + LINE.length).trim()); } catch { throw new Error('The lower part of this file is damaged, so the page cannot open it. The upper part can still be read.'); }
    if (!x || typeof x !== 'object' || !Array.isArray(x.things) || !Array.isArray(x.people)) throw new Error('The lower part of this file is damaged, so the page cannot open it. The upper part can still be read.');
    if (x.v > 1) throw new Error('This file was made by a later Remain. Here a part of it would be lost, so it is not opened. The upper part can still be read.'); return tidy(x);
  }

  /* ---- the only door out ------------------------------------------------------------------------------------------------------------------------------------------------------- */

  const LONG = { name: 80, is: 60, phone: 60, todo: 400, note: 600, why: 200 };
  const empty = (today = '') => ({ v: 1, people: [{ id: 'me', name: '', is: '', phone: '', tell: '', seen: today }], wholes: [{ id: 'w1', name: 'Home', in: null, lead: null, sort: 'home' }], things: [], tries: [], unit: '', keeper: '', made: today, looked: today, prints: {}, saved: '', lent: false, rev: 0, last: '', step: {} });
  const asked = new Map(), guarded = (s, about) => { const k = JSON.stringify([s, about]); if (!asked.has(k)) { if (asked.size > 3000) asked.clear(); asked.set(k, !!Guard.secret(s, about)); } return asked.get(k); };
  /* Builds a whole and clean state from anything: what is damaged is mended or left out, and no text passes that looks like a
     secret. Whatever is written to the device, to a file or to paper is made here. left: where something was left out. */
  function tidy(x) {
    const left = [], S = empty(), obj = (o) => (o && typeof o === 'object' ? o : {}), arr = (a) => (Array.isArray(a) ? a.filter((y) => y && typeof y === 'object') : []), str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, n) : ''), iso = (d) => (dayOf(d) === null ? '' : d), whole_ = (n, max) => (Number.isFinite(+n) ? Math.max(0, Math.min(max, Math.round(+n))) : 0), one = (v, of, d) => (of.includes(v) ? v : d);
    /* the whole text is looked at first and shortened afterwards: half a secret is still one. Half a sign is none: with it nothing could be saved. */
    const unbroken = (s) => s.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
    const clean = (v, field, about, where) => {
      const s = str(v, 5000).trim(), max = LONG[field] || 80, at = where || about.name || ''; if (!s) return ''; if (guarded(s, { field, ...about }) || guarded(s.slice(0, max), { field, ...about })) { left.push({ where: at, field }); return ''; }
      if (s.length > max || (typeof v === 'string' && v.length > 5000)) left.push({ where: at, field, cut: true }); return unbroken(s.slice(0, max)).trim();
    };
    x = obj(x); const used = new Set([ANY, OFFICE]), id = (v) => { let s = typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !used.has(v) ? v : ''; for (let i = 1; !s; i++) if (!used.has('n' + i)) s = 'n' + i; used.add(s); return s; };
    const people = arr(x.people), me = people.find((p) => p.id === 'me') || {}; used.add('me'); S.people = [{ id: 'me', name: clean(me.name, 'name', {}, 'your name'), is: '', phone: clean(me.phone, 'phone', {}, 'your telephone number'), tell: '', seen: iso(me.seen), rev: whole_(me.rev, 1e9) }, ...people.filter((p) => p !== me).map((p) => { const name = clean(p.name, 'name', {}, 'a name') || 'Someone'; return { id: id(p.id), name, is: clean(p.is, 'is', { name }), phone: clean(p.phone, 'phone', { name }), tell: one(p.tell, ['day', 'week', 'months'], ''), seen: iso(p.seen), rev: whole_(p.rev, 1e9) }; })];
    const wholes = arr(x.wholes); if (wholes.length) S.wholes = wholes.map((w) => ({ id: id(w.id), name: clean(w.name, 'name', {}, 'a name') || 'Home', in: w.in || null, lead: S.people.some((p) => p.id === w.lead) ? w.lead : null, sort: one(w.sort, ['home', 'office'], 'home'), rev: whole_(w.rev, 1e9) })); else used.add('w1');
    for (const w of S.wholes) if (!S.wholes.some((y) => y.id === w.in) || w.in === w.id) w.in = null; for (const w of S.wholes) { const seen = new Set(); for (let y = w; y; y = whole(S, y.in)) { if (seen.has(y.id)) { y.in = null; break; } seen.add(y.id); } }
    S.things = arr(x.things).map((t) => {
      const kind = Object.prototype.hasOwnProperty.call(KINDS, t.kind) ? t.kind : 'other', name = clean(t.name, 'name', { kind }, KINDS[kind].one) || KINDS[kind].one, about = { kind, name }; let todo = clean(t.todo, 'todo', about), note = clean(t.note, 'note', about);
      if (todo && note && guarded(todo + '\n' + note, { field: 'note', ...about })) { left.push({ where: name, field: 'note' }); note = ''; }      // one half here and one half there
      return { id: id(t.id), name, kind, whole: S.wholes.some((w) => w.id === t.whole) ? t.whole : S.wholes[0].id, runs: one(t.runs, ['on', 'stops', 'ends'], 'stops'), todo, due: one(t.due, WHEN, ''), cost: whole_(t.cost, 1e11), per: one(t.per, ['month', 'quarter', 'year'], 'month'), note, fixed: t.fixed === true, step: /^[a-z]{1,12}$/.test(t.step) ? t.step : '', made: /^[a-z]{1,14}(?:-in)?$/.test(t.made) ? t.made : '', seen: iso(t.seen), done: iso(t.done), said: t.said === true, rev: whole_(t.rev, 1e9),
        ways: arr(t.ways).map((w) => ({ needs: Array.isArray(w.needs) ? [...new Set(w.needs.filter((n) => typeof n === 'string'))].filter((n, _, all) => w.of || all.length === 1 || n !== ANY) : [], of: whole_(w.of, 30), days: whole_(w.days, 3650), tried: iso(w.tried), failed: w.failed && iso(w.failed.on) ? { on: w.failed.on, why: clean(w.failed.why, 'why', about) } : null })) };
    });
    const known = new Set([ANY, OFFICE, ...S.people.map((p) => p.id), ...S.things.map((t) => t.id)]); for (const t of S.things) t.ways = t.ways.filter((w) => w.needs.length && w.needs.every((n) => known.has(n) && n !== t.id)).map((w) => ({ ...w, of: w.of && w.of < w.needs.length ? w.of : 0 }));
    S.tries = arr(x.tries).map((t) => ({ on: iso(t.on), id: known.has(t.id) ? t.id : '', name: clean(t.name, 'name', {}, 'what was tried'), worked: t.worked === true, at: clean(t.at, 'name', {}, 'what was tried'), missing: clean(t.missing, 'why', {}, 'what was tried') })).filter((t) => t.on);
    S.unit = str(x.unit, 6).trim().replace(/\d/g, ''); { const k = S.people.slice(1).find((p) => p.id === x.keeper) || S.people.slice(1).find((p) => p.name === x.keeper); S.keeper = k ? k.id : ''; } S.made = iso(x.made); S.looked = iso(x.looked); S.saved = iso(x.saved);
    /* the last booklet of each whole, and of everything (*). Before there was only one for all. */
    for (const [k, p] of Object.entries({ ...(x.printed ? { [ANY]: { on: x.printed, rev: x.printedRev } } : {}), ...obj(x.prints) })) if ((k === ANY || S.wholes.some((w) => w.id === k)) && iso(obj(p).on)) S.prints[k] = { on: p.on, rev: whole_(p.rev, 1e9), gone: (Array.isArray(p.gone) ? p.gone : []).slice(-40).map((g) => clean(g, 'name', {}, 'what was taken off the list')).filter(Boolean) }; S.lent = x.lent === true; S.rev = whole_(x.rev, 1e9); S.last = one(x.last, ['write', 'without', 'evening', 'others'], ''); const st = obj(x.step); for (const w of S.wholes) if (Number.isFinite(st[w.id])) S.step[w.id] = whole_(st[w.id], 99);
    return { state: S, left };
  }

  /* Takes a person or a thing away, and with it every way that went over it. Gives the names of what lost a way. What was taken away
     and what lost a way has changed since the last booklet, and that is remembered. */
  function remove(S, id) {
    const hit = [], x = [...S.people, ...S.things].find((y) => y.id === id); S.rev++; if (x) for (const k in S.prints) if (k === ANY || !x.kind || inside(S, x.whole, k)) S.prints[k].gone.push(x.name); for (const t of S.things) { const before = t.ways.length; t.ways = t.ways.filter((w) => { if (!w.needs.includes(id)) return true; if (!w.of) return false; w.needs = w.needs.filter((n) => n !== id); return w.needs.length >= w.of; }); for (const w of t.ways) if (w.of >= w.needs.length) w.of = 0; if (t.ways.length < before) { hit.push(t.name); t.rev = S.rev; } }
    S.things = S.things.filter((t) => t.id !== id); if (id !== 'me') S.people = S.people.filter((p) => p.id !== id); for (const w of S.wholes) if (w.lead === id) { w.lead = null; w.rev = S.rev; } if (S.keeper === id) S.keeper = ''; return hit;
  }
  /* Brings back what was taken away, with the ways that went over it, and leaves alone what was written since. old: how it was before. */
  function bringBack(S, old, id) {
    const list = ['people', 'things', 'wholes'].find((k) => old[k].some((y) => y.id === id)); if (!list) return; const at = old[list].findIndex((y) => y.id === id), x = structuredClone(old[list][at]); let now = id; while ([...S.people, ...S.things, ...S.wholes].some((y) => y.id === now)) now += 'x'; x.id = now; S[list].splice(Math.min(at, S[list].length), 0, x); x.rev = ++S.rev;
    const again = (n) => (n === id ? now : n); for (const t of old.things) { const y = S.things.find((z) => z.id === t.id); if (!y || t.id === id) continue; for (const w of t.ways) if (w.needs.includes(id)) { const rest = w.needs.filter((n) => n !== id).join(), cut = w.of && y.ways.find((v) => v.needs.join() === rest), back = { ...structuredClone(w), needs: w.needs.map(again) }; if (cut) Object.assign(cut, back); else y.ways.push(back); y.rev = S.rev; } }
    for (const w of old.wholes) { const y = S.wholes.find((z) => z.id === w.id); if (y && w.lead === id && !y.lead) y.lead = now; if (y && w.in === id && !y.in) y.in = now; } if (old.keeper === id && !S.keeper) S.keeper = now; for (const k in S.prints) { const g = S.prints[k].gone.lastIndexOf(x.name); if (g >= 0) S.prints[k].gone.splice(g, 1); }
  }
  /* What has changed in these pages since they were last on paper: in a booklet of this whole, or in one of everything. null when they never were. */
  function since(S, of = null) {
    const p = [S.prints[ANY], of && S.prints[of]].filter(Boolean).sort((a, b) => b.rev - a.rev)[0]; if (!p) return null; const away = strangers(S, of), here = (id) => !of || inside(S, id, of);
    return { on: p.on, changed: [...[...S.people.filter((x) => !away.includes(x)), ...S.things.filter((t) => here(t.whole)), ...S.wholes.filter((w) => here(w.id))].filter((x) => x.rev > p.rev).map((x) => (x.id === 'me' ? 'your name' : x.name)), ...p.gone.map((x) => x + ' (no longer in the list)')] };
  }

  return { ANY, OFFICE, DUE, WHEN, KINDS, TIMES, LONG, compile, reach, view, missing, groups, repairs, hangs, without, loops, speaker, text, and, up: cap, plural, days, after, why, doors, inOne, route, evening, tried, dayOf, date, stale, costs, sum, closing, asOf, booklet, card, write, read, tidy, empty, remove, bringBack, since, strangers, them, whole, inside, belongs };
});
