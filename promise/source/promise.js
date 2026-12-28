/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Promise: what have I promised, and can all of it be kept?
 *
 * A person has so many hours on each day and has promised things, each with the hours it still takes and the day by which
 * it is due. From that alone it follows, exactly and without guessing,
 *
 *   whether all of it can be kept, and if not, the first day on which it breaks
 *   the earliest day by which something new can honestly be promised
 *   which single promise would have to move, and to which day, or be released
 *   how much has to be done today at least, and how many days one could rest
 *
 * and for money: what is in hand, what is only promised to me, and on whose promise I lean.
 *
 * What is not done by its day does not vanish. It still takes its hours, and whoever names a new day has to count them.
 *
 * Days are whole numbers (days since 1 January 1970), time is counted in whole minutes, money in whole cents, so that
 * nothing is lost by rounding. tests/test.js counts everything a second time in a quite different way.
 *
 * Nothing is imported. DESIGN.md tells what stands behind it.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Promised = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---- days -------------------------------------------------------------------------------- */

  /* Whoever types 24 12 26 means 2026; the browser hands it over as the year 0026. */
  const dayOf = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return null; const d = new Date(Date.UTC(+m[1] < 100 ? 2000 + +m[1] : +m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(d / 86400000) : null; };
  const isoOf = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
  const weekday = (day) => (((day + 3) % 7) + 7) % 7;                  // 0 is Monday
  const FAR = 366 * 5;                                                 // how far ahead a day is looked for
  const find = (a, b, ok) => { while (a < b) { const m = Math.floor((a + b) / 2); if (ok(m)) b = m; else a = m + 1; } return a; };    // the first that holds, when b does
  const most = (a, b, ok) => { while (a < b) { const m = Math.ceil((a + b) / 2); if (ok(m)) a = m; else b = m - 1; } return a; };     // the last that holds, when a does

  /* ---- what a person writes ------------------------------------------------------------------
     Hours and sums are read only when there is one way to read them. Everything else is null, and the page asks again:
     a wrong number that is taken in silence is worse than a question.                                              */

  const plain = (s) => String(s ?? '').replace(/\s*([¼½¾])/g, (_, c) => ({ '¼': '.25', '½': '.5', '¾': '.75' })[c]).normalize('NFKC').replace(/[\u200e\u200f\u061c]/g, '').replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u2212\u2013]/g, '-')
    .replace(/\p{Nd}/gu, (c) => { let n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c.codePointAt(0) - n - 1))) n++; return n; }).trim();      // १२ and ١٢ are 12
  /* 6, 1.5, 1,5, .5, 2 hrs, 90 min, 1:30, 1 h 30. Not 1.250: that is 1250 for one reader and one and a quarter for the next. */
  function readHours(s) {
    const t = plain(s).toLowerCase(); let m; if (/^[1-9]\d{0,2}[.,]\d{3}\D*$/.test(t)) return null;
    if ((m = /^(\d{1,6}(?:[.,]\d{1,4})?|[.,]\d{1,4})\s*(?:h|hrs?|hours?)?\.?$/.exec(t))) return Math.round(parseFloat(m[1].replace(',', '.')) * 60);
    if ((m = /^(\d{1,6})\s*(?:m|mins?|minutes?)\.?$/.exec(t))) return +m[1];
    if ((m = /^(\d{1,6})\s*(?::\s*([0-5]\d)|(?:h|hrs?|hours?)\s*([0-5]?\d)\s*(?:m|mins?|minutes?)?)\.?$/.exec(t))) return +m[1] * 60 + +(m[2] || m[3]);
    return null;
  }
  /* 1250, 1,250.50, 1.250,50, 1 250, 1,25,000, Rs. 5,000/-, 1250 EUR, in cents. 1.250 is 1250: no one writes a sum with three decimals.
     A word that is not a currency (lakh, k, million) is not left out in silence but refused. */
  const MONEY = new Set(typeof Intl === 'object' && Intl.supportedValuesOf ? Intl.supportedValuesOf('currency') : []), isMoney = (w) => !w || /^[A-Z]{0,3}\p{Sc}$/iu.test(w) || /^(?:rs|kr|fr|euros?|rupees?|dollars?|pounds?)\.?$/i.test(w) || MONEY.has(w.toUpperCase());
  function readSum(s) {
    const m = /^(-?)\s*([^\d\s.,-]+\.?)?\s*(-?)\s*(\d(?:[\d.,'’ ]*\d)?)\s*(?:\/-|[.,]-*)?\s*([^\d\s.,/-]+\.?)?$/u.exec(plain(s)); if (!m || !isMoney(m[2]) || !isMoney(m[5])) return null;
    const parts = /^(\d+(?:([.,'’ ])\d+)*?)(?:([.,])(\d{1,2}))?$/.exec(m[4]); if (!parts) return null;
    const groups = parts[1].split(/[.,'’ ]/), marks = new Set(parts[1].replace(/\d/g, '')); if (groups.length > 1 && (marks.size > 1 || marks.has(parts[3]) || groups.at(-1).length !== 3 || groups[0].length > 3 || groups[0] === '0' || groups.slice(1, -1).some((g) => g.length < 2 || g.length > 3))) return /^0[.,]\d{3}$/.test(m[4]) ? Math.round(+m[4].replace(',', '.') * 100) : null;
    const whole = groups.join(''); return whole.length > 12 ? null : (m[1] || m[3] ? -1 : 1) * (+whole * 100 + +(parts[4] || '').padEnd(2, '0'));
  }

  /* A life that was kept or saved, looked at before it is trusted. It is better to say what is not right with it than to count
     what nobody wrote. What it holds beyond this stays in it. */
  function read(x) {
    const no = (what) => { throw new Error(what); }, is = (v) => v !== null && typeof v === 'object', text = (v, long) => (typeof v === 'string' ? v.trim().slice(0, long) : ''), whole = (v, high) => Number.isInteger(v) && v >= 0 && v <= high, gives = (v) => Number.isFinite(v) && v >= 0 && v <= 24;
    const day = (v) => { const d = dayOf(v); return d === null || Math.abs(d) > 1e5 ? null : isoOf(d); }, rows = (v) => (Array.isArray(v) ? v : []), ids = new Set(), id = (v) => { let t = typeof v === 'string' && v ? v : 'r'; while (ids.has(t)) t += 'r'; ids.add(t); return t; };
    if (!is(x) || x.v !== 1 || !Array.isArray(x.promises)) no('This is not a file of Promise.');
    if (!Array.isArray(x.week) || x.week.length !== 7 || !x.week.every(gives)) no('The hours of the week in it cannot be read.');
    const promises = x.promises.map((p, i) => {
      const what = is(p) ? text(p.what, 120) : ''; if (!what) no(`Promise number ${i + 1} in it has no name.`); if (!['open', 'given', 'kept', 'released', 'broken'].includes(p.state)) no(`What became of “${what}” in it cannot be read.`);
      if (!whole(p.left, 1e7)) no(`The hours of “${what}” in it cannot be read.`); if (!day(p.by)) no(`The day of “${what}” in it cannot be read.`);
      return { ...p, what, id: id(p.id), to: text(p.to, 60), by: day(p.by), from: day(p.from), made: day(p.made), ended: day(p.ended) || (p.state === 'open' ? null : day(p.by)), thought: whole(p.thought, 1e7) ? p.thought : 0, took: whole(p.took, 1e7) ? p.took : null, moved: whole(p.moved, 1e4) ? p.moved : 0, of: typeof p.of === 'string' ? p.of : null };
    }), get = new Map(promises.map((p) => [p.id, p]));
    for (const p of promises) { if (!get.has(p.of)) p.of = null; let o = p, n = 0; while (o && o.of !== p.id && n++ <= promises.length) o = get.get(o.of); if (o) p.of = null; }      // no circle: what is a part of its own part would never be seen
    const money = is(x.money) ? x.money : {}, sums = (k) => rows(money[k]).map((r) => { const what = is(r) ? text(r.what, 60) : ''; if (!is(r) || !whole(r.amount, 1e15) || !r.amount || !day(r.by)) no(`A sum of money in it${what ? ', “' + what + '”,' : ''} cannot be read.`); return { ...r, what, id: id(r.id), by: day(r.by) }; });
    return { ...x, promises, real: x.real === true, today: is(x.today) && day(x.today.day) && gives(x.today.hours) ? { day: day(x.today.day), hours: x.today.hours } : null, days: rows(x.days).map((d) => { if (!is(d) || !gives(d.hours)) no('A day that is different in it cannot be read.'); return { day: day(d.day) || '', hours: d.hours }; }), money: { unit: text(money.unit, 6), hand: text(money.hand, 40), out: sums('out'), come: sums('come') } };
  }

  /* ---- a life with so many hours ---------------------------------------------------------------
     life: { today, week: [minutes on Monday ... Sunday], days: { day: minutes } for days that are different; today is one of them once a part of it is gone }
     work: [{ id, left: minutes still to do, from: first day it can be worked on, by: last day it may be done, of: what it is a part of }]          */

  function can(life, day) {
    if (day < life.today) return 0; const own = life.days && life.days[day]; return Math.max(0, own !== undefined ? own : life.week[weekday(day)] || 0);
  }
  const open = (life, work) => work.filter((w) => w.left > 0).map((w) => ({ ...w, from: Math.max(life.today, w.from ?? life.today) }));

  /* Goes through the days in order and gives each day to what is due first. No other way of dividing the days gets more done
     in time. What is not finished on its last day is late. */
  function lay(life, work) {
    const w = open(life, work).map((x) => ({ ...x, rest: x.left })).sort((a, b) => a.by - b.by || a.from - b.from || (a.id < b.id ? -1 : 1)), days = [], late = []; let todo = 0, first = 0;
    const miss = (x) => { late.push({ id: x.id, minutes: x.rest, by: x.by }); todo -= x.rest; x.rest = 0; }; for (const x of w) { todo += x.rest; if (x.by < x.from) miss(x); }
    for (let d = life.today; todo; d++) {                              // ends with the last work, however far away its day is
      let free = can(life, d); const all = free, done = []; while (!w[first].rest) first++;       // what is finished is not looked at again
      for (let i = first; free && i < w.length; i++) { const x = w[i], m = x.from <= d ? Math.min(free, x.rest) : 0; if (m) { x.rest -= m; free -= m; todo -= m; done.push({ id: x.id, minutes: m }); } }
      days.push({ day: d, can: all, free, done }); for (let i = first; i < w.length && w[i].by <= d; i++) if (w[i].rest) miss(w[i]);
    }
    return { days, late, short: late.reduce((s, x) => s + x.minutes, 0) };
  }
  const keeps = (life, work) => lay(life, work).short === 0;

  /* The first day on which what is due by then cannot all be done, and how many minutes are lacking by then. */
  function breaks(life, work) {
    const w = open(life, work), dues = keeps(life, w) ? [] : [...new Set(w.map((x) => x.by))].sort((a, b) => a - b);
    for (const d of dues) { const s = lay(life, w.filter((x) => x.by <= d)).short; if (s) return { day: d, minutes: s, tangled: tangled(life, w.filter((x) => x.by <= d)) }; }
    return null;
  }
  /* The promises that really stand in each other's way on that day: those within the span of days that is overfull. */
  function tangled(life, w) {
    const by = Math.max(...w.map((x) => x.by)); let best = null;
    for (const from of [...new Set(w.map((x) => x.from))]) { const inside = w.filter((x) => x.from >= from); let room = 0; for (let d = from; d <= by; d++) room += can(life, d); const over = inside.reduce((s, x) => s + x.left, 0) - room; if (over > 0 && (!best || over > best.over || (over === best.over && inside.length < best.inside.length))) best = { over, inside }; }
    return best ? best.inside.map((x) => x.id) : w.map((x) => x.id);
  }

  /* The earliest day by which this much more can be promised without breaking, or breaking further, anything else. */
  function honest(life, work, minutes, from = life.today) {
    const start = Math.max(life.today, from); if (minutes <= 0) return start; const was = lay(life, work).short, ok = (d) => lay(life, [...work, { id: ' new', left: minutes, from: start, by: d }]).short === was;
    /* no day before the plain sum of hours allows it, and once a day is possible every later one is */
    let low = start, sum = 0; for (; low < start + FAR; low++) { sum += can(life, low); if (sum >= minutes) break; } if (sum < minutes) return null;
    let high = low, step = 7; while (!ok(high)) { low = high + 1; high += step; step *= 2; if (high > start + FAR) return ok(start + FAR) ? find(low, start + FAR, ok) : null; } return find(low, high, ok);
  }

  /* The same life with nothing left out: what is past its day, and what cannot be done by its day, is laid into it again, one
     after the other in the order in which they were due, each as early as it can be done without making anything else later.
     Without this, a person with forty hours overdue would be told that something new can be done today.
       again   what is past its day already, with the earliest day for each, all of them together
       now     everything that is not past, and what is past with its new day
       all     and what will be late, done as soon as it can be after its day                                              */
  function plan(life, work) {
    const up = new Map(work.map((x) => [x.id, x.of])), above = (id) => { const out = []; for (let o = up.get(id); o && out.length < 99; o = up.get(o)) out.push(o); return out; };
    const now = work.filter((x) => x.by >= life.today), set = (list, x, id, minutes, parts = []) => { const from = Math.max(x.from ?? 0, x.by + 1, life.today), day = honest(life, list, minutes, from), by = day === null ? null : Math.max(day, ...parts.map((y) => y.by)); if (by !== null) list.push({ ...x, id, left: minutes, from, by }); return by; };
    /* parts first, because a whole is not over before its parts are */
    const again = work.filter((x) => x.by < life.today).sort((a, b) => above(b.id).length - above(a.id).length || a.by - b.by).map((x) => ({ id: x.id, by: set(now, x, x.id, x.left, now.filter((y) => above(y.id).includes(x.id))) }));
    const all = [...now]; for (const x of lay(life, now).late) set(all, now.find((y) => y.id === x.id), x.id + ' late', x.minutes);
    return { again, now, all };
  }

  /* How many more minutes could be promised by that day. */
  function room(life, work, by) {
    const w = open(life, work), was = lay(life, w).short; let least = Infinity, sum = 0; const last = Math.max(by, ...w.map((x) => x.by)); if (was) { let b = 0; for (let d = life.today; d <= by; d++) b += can(life, d); return most(0, b, (m) => lay(life, [...w, { id: ' new', left: m, from: life.today, by }]).short === was); }
    const due = new Map(); for (const x of w) due.set(x.by, (due.get(x.by) || 0) + x.left); for (let d = life.today; d <= last; d++) { sum += can(life, d) - (due.get(d) || 0); if (d >= by) least = Math.min(least, sum); } return Math.max(0, least);
  }

  /* Every span of days, from the beginning of some promise to the day of some promise, with what lies wholly inside it. All of it
     can be kept exactly when no span holds more work than hours. So what mends it is what takes enough out of every overfull one. */
  function overfull(life, w) {
    const sum = [0], last = Math.max(...w.map((x) => x.by)), out = w.filter((x) => x.by < x.from).map((x) => ({ inside: new Set([x]), over: x.left })); for (let d = life.today; d <= last; d++) sum.push(sum.at(-1) + can(life, d));
    for (const a of new Set(w.map((x) => x.from))) for (const b of new Set(w.map((x) => x.by))) if (a <= b) { const inside = w.filter((x) => x.from >= a && x.by <= b), over = inside.reduce((s, x) => s + x.left, 0) - (sum[b - life.today + 1] - sum[a - life.today]); if (over > 0) out.push({ inside: new Set(inside), over }); }
    return out;
  }
  /* What would mend it: every single promise that, moved or released, lets all the rest be kept; if there is none, the fewest
     that together do. Each with the earliest day it could move to, those of one group one after the other. */
  function mends(life, work) {
    const w = open(life, work); if (keeps(life, w)) return { one: [], few: [] };
    const over = overfull(life, w), helps = new Map(w.map((x) => [x, over.map((s) => (s.inside.has(x) ? x.left : 0))])), enough = (set) => over.every((s, i) => set.reduce((m, x) => m + helps.get(x)[i], 0) >= s.over);
    const move = (set) => { const rest = w.filter((x) => !set.includes(x)); return set.map((x) => { const to = honest(life, rest, x.left, x.from); if (to !== null) rest.push({ ...x, by: to }); return { id: x.id, to }; }); };
    const one = w.filter((x) => enough([x])).map((x) => move([x])[0]).sort((a, b) => (a.to ?? 1e9) - (b.to ?? 1e9)); if (one.length) return { one, few: [] };
    const few = []; for (let size = 2; size <= 3 && !few.length; size++) (function pick(from, set) { if (few.length >= 3) return; if (set.length === size) { if (enough(set)) few.push(move(set)); return; } for (let i = from; i < w.length; i++) pick(i + 1, [...set, w[i]]); })(0, []);
    return { one, few };
  }

  /* How much has to be done today at least so that nothing breaks later. 0 means: today may be a day of rest. */
  function today(life, work) {
    const w = open(life, work), was = lay(life, w).short; return find(0, can(life, life.today), (m) => lay({ ...life, days: { ...life.days, [life.today]: m } }, w).short === was);
  }
  /* The same, and one way to divide it. only: there is no other way, each of them needs just that much of today. */
  function least(life, work) {
    const w = open(life, work), minutes = today(life, w), was = lay(life, w).short; if (!minutes) return { minutes, parts: [], only: true };
    const parts = lay({ ...life, days: { ...life.days, [life.today]: minutes } }, w).days[0].done, without = (id) => lay(life, w.map((x) => (x.id === id ? { ...x, from: Math.max(x.from, life.today + 1) } : x))).short - was;
    return { minutes, parts, only: parts.every((x) => without(x.id) === x.minutes) };
  }
  /* How many days, from today on, nothing would have to be done. */
  function rest(life, work) {
    const w = open(life, work); if (!w.length) return Infinity; const was = lay(life, w).short, ok = (n) => { const days = { ...life.days }; for (let i = 0; i < n; i++) days[life.today + i] = 0; return lay({ ...life, days }, w).short === was; };
    return most(0, Math.max(0, Math.max(...w.map((x) => x.by)) - life.today + 1), ok);
  }
  /* Which promise leads now: the one that can wait the least.
     wait: how many days from today it could lie untouched, slack: how many more minutes it could take, before something breaks. */
  function leads(life, work) {
    const w = open(life, work), was = lay(life, w).short, ok = (x, change) => lay(life, w.map((y) => (y === x ? { ...y, ...change } : y))).short === was;
    return w.map((x) => { let sum = 0; for (let d = x.from; d <= x.by; d++) sum += can(life, d); return { id: x.id, from: x.from, by: x.by, slack: most(0, Math.max(0, sum - x.left), (m) => ok(x, { left: x.left + m })), wait: most(0, Math.max(0, x.by - life.today), (n) => ok(x, { from: Math.max(x.from, life.today + n) })) }; })
      .sort((p, q) => p.wait - q.wait || p.by - q.by || p.slack - q.slack);
  }

  /* What one expects and what it then takes: from promises that were kept. */
  function measure(past) {
    const p = past.filter((x) => x.thought > 0 && x.took > 0); if (p.length < 3) return { count: p.length, times: null };
    const thought = p.reduce((s, x) => s + x.thought, 0), took = p.reduce((s, x) => s + x.took, 0); return { count: p.length, times: took / thought };
  }

  /* ---- money ----------------------------------------------------------------------------------
     hand: cents now. out: [{ id, amount, by }] what I have promised. come: [{ id, amount, by, sure }] what is promised to me.
     Only what is in hand is money. The rest is a promise of someone else, and it is asked what depends on it.               */

  function money(day0, hand, out, come) {
    const outs = out.filter((x) => x.amount > 0).map((x) => ({ ...x, by: Math.max(day0, x.by) })).sort((a, b) => a.by - b.by), ins = come.filter((x) => x.amount > 0).map((x) => ({ ...x, by: Math.max(day0, x.by) }));
    const dues = [...new Set(outs.map((x) => x.by))], paid = (d) => outs.reduce((s, x) => (x.by <= d ? s + x.amount : s), 0), came = (d, but, late) => ins.reduce((s, x) => s + ((x === but ? late : x.by) <= d ? x.amount : 0), 0);
    const first = (f) => { for (const d of dues) { const v = f(d); if (v < 0) return { day: d, lacks: -v }; } return null; };
    const alone = first((d) => hand - paid(d)), all = first((d) => hand + came(d) - paid(d));
    /* on whom do I lean: without this one promise of theirs, what could I no longer pay, and how late may it come? */
    const lean = all ? [] : ins.map((x) => { const f = first((d) => hand + came(d, x, Infinity) - paid(d)); return f ? { id: x.id, day: f.day, lacks: f.lacks, latest: f.day, slack: f.day - x.by } : null; }).filter(Boolean).sort((a, b) => a.slack - b.slack);
    const days = [...new Set([day0, ...dues, ...ins.map((x) => x.by)])].sort((a, b) => a - b).map((d) => ({ day: d, sure: hand - paid(d), hoped: hand + came(d) - paid(d) }));
    return { alone, all, lean, days };
  }

  return { dayOf, isoOf, weekday, readHours, readSum, read, can, lay, breaks, honest, plan, room, mends, today, least, rest, leads, keeps, measure, money, FAR };
});
