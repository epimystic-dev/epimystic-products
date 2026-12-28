/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * What Cease must do, checked in second ways. No real computer is looked at here (that is done in real.mjs).
 *
 *   node tests/test.js                 everything, about a minute
 *   node tests/test.js rates 2000      only the counting, on 2000 made-up computers; the numbers go to results\rates.json
 *
 * The made-up computers that are counted have other numbers (from 100001 on) than those on which the rules were found (1 to 999).
 * Another SEED in the environment makes other ones.
 */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync, spawn } = require('child_process'), W = require('./world.js'), L = require('../lib/look.js'),
  C = require('../lib/cease.js');
const part = process.argv[2] || 'all', COUNT = +process.argv[3] || 0, SEED = 1e6 * (+process.env.SEED || 0); let good = 0;
const N_ = {}, bad = [], ok = (c, what) => { if (c) good++; else bad.push(what); }, low = (s) => String(s).toLowerCase(), said = [], begun = Date.now();

/* ==== 1. the difference between two pictures ================================================================ */

/*
 * Two pictures of one invented computer. Between them things are done to it, one to each thing at most, and every deed is written down.
 * What Cease finds must be exactly this list. Numbers of processes and ports are given anew all the time and must not count.
 */
function twins(seed) {
  const R = W.chance(seed), F = W.F, A = {}, B = {}, truth = [], stampsA = {}, stampsB = {}, missA = [], missB = [];
  for (const s of ['running', 'ports', 'services', 'tasks', 'starts', 'programs', 'path', 'folders', 'pending']) A[s] = [], B[s] = []; let n = 0, pid = 400, day = 1.7e12;
  const u = () => R.of(['a', 'Bee ', 'कथा', '漢', 'ø-', 'x.']) + (++n).toString(36) + 'q', num = () => (pid += 4 * (1 + R(5))),
    did = (what, k, was, now, more = '') => truth.push([what, k, was, now, more].join(' | ')),
    place = () => R.of([F.ProgramFiles, F.ProgramFilesX86, F.LocalApplicationData + '\\Programs', 'C:\\tools', 'D:\\more']) + '\\' + u(), when = () => (day += 6e6 + R(1e6));
  const holders = [];
  for (let i = 0; i < 6 + R(10); i++) {                                                   // programs that run
    const name = u() + '.exe', ver = R.yes(.3) ? `\\app-${1 + R(9)}.${R(20)}.${R(900)}` : '', dir = place(), maker = 'M' + u(), says = 'S' + u(),
      script = R.yes(.3) ? `${dir}\\${u()}.js` : '', row = (d, nm, p) => [p, 4, nm, `${d}\\${nm}`, `"${d}\\${nm}"${script ? ` "${script}" --token t${n}` : ''}`, when()],
      st = (S, d, nm) => { S[`${d}\\${nm}`] = [maker, says, says]; }, a = num(), deed = R(ver ? 8 : 7);
    if (deed !== 6) { A.running.push(row(dir + ver, name, a)); st(stampsA, dir + ver, name); }
    const keep = (d, nm, p) => { B.running.push(row(d, nm, p)); st(stampsB, d, nm); };
    if (deed === 0) did('gone', 'run', name, '');
    else if (deed === 1) { keep(dir + ver, name, num()); did('again', 'run', name, name); } else if (deed === 2) {
      keep(place() + ver, name, R.yes(.5) ? a : num()); did('moved', 'run', name, name, 'moved');
    } else if (deed === 3) {
      const other = u() + '.exe'; keep(dir + ver, other, num()); did('moved', 'run', name, other, 'renamed');
    } else if (deed === 6) {
      keep(dir + ver, name, num()); did('came', 'run', '', name);
    } else if (deed === 7) { keep(`${dir}\\app-${11 + R(9)}.${R(20)}.${R(900)}`, name, num()); did('changed', 'run', name, name, 'at'); } else {
      const r = A.running.at(-1); B.running.push(r); st(stampsB, dir + ver, name); if (R.yes(.3)) keep(dir + ver, name, num()); holders.push([name, a]);
    }
  }
  for (let i = 0; i < 3 + R(6); i++) {                                                    // services
    const name = u() + 'Svc', file = `${place()}\\${u()}.exe`, run = R.yes(.6),
      row = (nm, f, st, on, p) => [nm, nm + ' Service', 16, st, `"${f}" --run`, on ? p : 0, on ? 'Running' : 'Stopped', '', false, false, false, '', false], a = num(), deed = R(8);
    if (deed !== 7) A.services.push(row(name, file, 2, run, a)); const put = (...x) => B.services.push(row(...x));
    if (deed === 0) did('gone', 'service', name, '');
    else if (deed === 1) {
      put(name, file, 2, !run, num()); did('changed', 'service', name, name, 'on');
    } else if (deed === 2) {
      put(name, file, 4, run, a); did('changed', 'service', name, name, 'start');
    } else if (deed === 3) { put(name, `${place()}\\s.exe`, 2, run, a); did('changed', 'service', name, name, 'at'); } else if (deed === 4) {
      const o = u() + 'Svc'; put(o, file, 2, run, num()); did('moved', 'service', name, o, 'renamed');
    } else if (deed === 5) {
      put(name, file, 2, run, num()); if (run) did('again', 'service', name, name);
    } else if (deed === 7) { put(name, file, 2, run, a); did('came', 'service', '', name); } else put(name, file, 2, run, a);
  }
  for (let i = 0; i < 3 + R(6); i++) {                                                    // planned tasks
    const name = '\\' + u() + '\\' + u(), file = `${place()}\\${u()}.exe`,
      xml = (f, t, on) => `<Task><Triggers><${t}><StartBoundary>2026-01-01T03:00:00</StartBoundary></${t}></Triggers><Settings><Enabled>${on}</Enabled></Settings><Actions><Exec><Command>${f}</Command><Arguments>/q --pass x${n}</Arguments></Exec></Actions></Task>`,
      row = (nm, f, t, on) => [nm, on ? 3 : 1, on, when(), when(), xml(f, t, on), ''], deed = R(8);
    if (deed !== 7) A.tasks.push(row(name, file, 'CalendarTrigger', true)); const put = (...x) => B.tasks.push(row(...x));
    if (deed === 0) did('gone', 'task', name, '');
    else if (deed === 1) {
      put(name, file, 'CalendarTrigger', false); did('changed', 'task', name, name, 'enabled');
    } else if (deed === 2) {
      put(name, file, 'LogonTrigger', true); did('changed', 'task', name, name, 'again');
    } else if (deed === 3) { put(name, `${place()}\\t.exe`, 'CalendarTrigger', true); did('changed', 'task', name, name, 'at'); } else if (deed === 4) {
      const o = '\\' + u() + name.slice(name.lastIndexOf('\\')); put(o, file, 'CalendarTrigger', true); did('moved', 'task', name, o, 'moved');
    } else if (deed === 5) {
      const o = name.slice(0, name.lastIndexOf('\\') + 1) + u(); put(o, file, 'CalendarTrigger', true); did('moved', 'task', name, o, 'renamed');
    } else if (deed === 7) { put(name, file, 'CalendarTrigger', true); did('came', 'task', '', name); } else put(name, file, 'TimeTrigger', true);
  }
  for (let i = 0; i < R(4); i++) {                                                        // names that differ only in a long number: they are different things, and the next version is the same one
    const stem = '\\' + u() + 'Task', file = `${place()}\\${u()}.exe`, one = () => stem + R.guid(), a = one(), b = one(), deed = R(4),
      row = (nm) => [nm, 3, true, when(), when(), `<Task><Triggers><LogonTrigger></LogonTrigger></Triggers><Actions><Exec><Command>${file}</Command></Exec></Actions></Task>`, ''];
    A.tasks.push(row(a));
    if (deed === 0) { B.tasks.push(row(b)); did('moved', 'task', a, b, 'renewed'); } else if (deed === 1) {
      A.tasks.push(row(b)); B.tasks.push(row(a)); did('gone', 'task', b, '');
    } else if (deed === 2) { B.tasks.push(row(a), row(b)); did('came', 'task', '', b); } else { A.tasks.push(row(b)); B.tasks.push(row(b), row(a)); }
    const d = `${F.LocalApplicationData}\\${u()}\\app-`, v = () => `${1 + R(9)}.${R(99)}.${1000 + ++n}`, x = d + v(), y = d + v(), what = R(3), fold = (q) => ['local', q, when(), when()],
      fx = fold(x);
    A.folders.push(fx);
    if (what === 0) {
      B.folders.push(fold(y)); did('moved', 'folder', x, y, 'renewed');
    } else if (what === 1) { B.folders.push(fx, fold(y)); did('came', 'folder', '', y); } else B.folders.push(fx);
  }
  for (let i = 0; i < 2 + R(5); i++) {                                                    // what starts with a person
    const name = u(), file = `${place()}\\${u()}.exe`, deed = R(7), row = (w, nm, f, on) => [w, nm, `"${f}" -s`, on]; if (deed !== 6) A.starts.push(row('person|Run', name, file, true));
    const put = (...x) => B.starts.push(row(...x));
    if (deed === 0) did('gone', 'start', name, '');
    else if (deed === 1) {
      put('person|Run', name, file, false); did('changed', 'start', name, name, 'enabled');
    } else if (deed === 2) { put('machine|Run', name, file, true); did('moved', 'start', name, name, 'moved'); } else if (deed === 3) {
      const o = u(); put('person|Run', o, file, true); did('moved', 'start', name, o, 'renamed');
    } else if (deed === 4) {
      put('person|Run', name, `${place()}\\z.exe`, true); did('changed', 'start', name, name, 'at');
    } else if (deed === 6) { put('person|Run', name, file, true); did('came', 'start', '', name); } else put('person|Run', name, file, true);
  }
  for (let i = 0; i < 3 + R(5); i++) {                                                    // installed programs
    const name = 'P' + u(), at = place(), v = () => `${1 + R(9)}.${R(50)}.${R(50)}`, v1 = v(), deed = R(6),
      row = (key, ver, d) => ['machine', key, name, 'Maker ' + name, ver, d, '', '', '', false], key = R.guid();
    if (deed !== 5) A.programs.push(row(key, v1, at));
    if (deed === 0) did('gone', 'program', name, '');
    else if (deed === 1) { B.programs.push(row(key, v1 + '1', at)); did('changed', 'program', name, name, 'version'); } else if (deed === 2) {
      B.programs.push(row(R.guid(), v1 + '2', at)); did('moved', 'program', name, name, 'renewed');
    } else if (deed === 3) {
      B.programs.push(row(key, v1, place())); did('changed', 'program', name, name, 'at');
    } else if (deed === 5) { B.programs.push(row(key, v1, at)); did('came', 'program', '', name); } else B.programs.push(row(key, v1, at));
  }
  if (holders.length > 1) for (let i = 0; i < R(6); i++) {                                 // ports, held by programs to which nothing was done
    const p = 1024 + ++n, h = R.of(holders), o = R.of(holders.filter((x) => x !== h)), deed = R(6), nm = 'tcp ' + p; if (deed !== 5) A.ports.push(['tcp', '127.0.0.1', p, h[1]]);
    if (deed === 0) did('gone', 'port', nm, '');
    else if (deed === 1) {
      B.ports.push(['tcp', '0.0.0.0', p, h[1]]); did('changed', 'port', nm, nm, 'open');
    } else if (deed === 2) {
      B.ports.push(['tcp', '127.0.0.1', p, o[1]]); did('moved', 'port', nm, nm, 'passed on');
    } else if (deed === 5) { B.ports.push(['tcp', '127.0.0.1', p, h[1]]); did('came', 'port', '', nm); } else B.ports.push(['tcp', '127.0.0.1', p, h[1]]);
  }
  /* a number that Windows gave: another one is no change */
  if (holders.length) { A.ports.push(['udp', '0.0.0.0', 50000 + R(5000), holders[0][1]]); B.ports.push(['udp', '0.0.0.0', 50000 + R(5000), holders[0][1]]); }
  for (let i = 0; i < 2 + R(4); i++) {
    const p = place(), deed = R(6); if (deed !== 5) A.path.push(['person', p]); if (deed === 0) did('gone', 'path', p, '');
    else if (deed === 1) { B.path.push(['machine', p]); did('moved', 'path', p, p, 'moved'); } else if (deed === 2) {
      B.path.push(['person', p]); missB.push(p); did('changed', 'path', p, p, 'dead');
    } else if (deed === 5) { B.path.push(['person', p]); did('came', 'path', '', p); } else B.path.push(['person', p]);
  }
  for (let i = 0; i < 3 + R(8); i++) {
    const top = R.of([['program', F.ProgramFiles], ['settings', F.ApplicationData], ['local', F.LocalApplicationData]]), p = `${top[1]}\\${u()}`, t = when(), deed = R(6),
      row = (wh, q, m) => [wh, q, m, when()];
    if (deed !== 5) A.folders.push(row(top[0], p, t)); if (deed === 0) did('gone', 'folder', p, '');
    else if (deed === 1) { const q = `${top[1]}\\${u()}`; B.folders.push(row(top[0], q, t)); did('moved', 'folder', p, q, 'renamed'); } else if (deed === 2) {
      const q = 'C:\\ProgramData' + p.slice(p.lastIndexOf('\\')); B.folders.push(row('data', q, t)); did('moved', 'folder', p, q, 'moved');
    } else if (deed === 5) { B.folders.push(row(top[0], p, t)); did('came', 'folder', '', p); } else B.folders.push(row(top[0], p, t));
  }
  if (R.yes(.3)) {
    const d = `${F.ProgramFiles}\\${u()}`, files = (k) => Array.from({ length: k }, (_, j) => [`\\??\\${d}\\bin\\${j}.dll`, '']), deed = R(4); if (deed !== 3) A.pending.push(...files(2));
    if (deed === 0) did('gone', 'pending', `${d}\\bin`, '');
    else if (deed === 1) {
      B.pending.push(...files(5)); did('changed', 'pending', `${d}\\bin`, `${d}\\bin`, 'n');
    } else if (deed === 3) { B.pending.push(...files(2)); did('came', 'pending', '', `${d}\\bin`); } else B.pending.push(...files(2));
  }
  const raw = (S, st, m, at) => (
    {
      at, took: 1, stamps: st, missing: m, self: [],
      sources: { about: { ms: 1, no: '', rows: [[1.69e12, 'W', '1', false, 1, F]] }, ...Object.fromEntries(Object.entries(S).map(([k, r]) => [k, { ms: 1, no: '', rows: R.mix(r) }])) }
    }
  );
  return [L.shape(raw(A, stampsA, missA, 1.8e12)), L.shape(raw(B, stampsB, missB, 1.8e12 + 1e6)), truth.sort()];
}
const label = (t) => (t.k === 'folder' || t.k === 'pending' ? t.at : t.name),
  tellAll = (d) => [
    ...d.came.map((t) => ['came', t.k, '', label(t), '']), ...d.gone.map((t) => ['gone', t.k, label(t), '', '']), ...d.again.map((x) => ['again', x.now.k, label(x.was), label(x.now), '']),
      ...d.changed.map((x) => ['changed', x.now.k, label(x.was), label(x.now), x.what.join()]), ...d.moved.map((x) => ['moved', x.now.k, label(x.was), label(x.now), x.how])
  ].map((r) => r.join(' | ')).sort();
/* The same by the plain definition, every thing held against every other, without any table. */
function slow(a, b) {
  const same = (x, y) => x.k === y.k && x.id === y.id,
    d = { came: b.things.filter((y) => !a.things.some((x) => same(x, y))), gone: a.things.filter((x) => !b.things.some((y) => same(x, y))), changed: [], moved: [], again: [] };
  for (const was of a.things) for (const now of b.things) if (same(was, now)) {
    const what = []; for (const f of C.TRAITS[now.k]) if (JSON.stringify([was[f] || '']) !== JSON.stringify([now[f] || ''])) what.push(f);
    if (what.length) d.changed.push({ was, now, what });
    else {
      const p = was.k === 'service' ? [was.pid].filter(Boolean) : was.k === 'run' ? was.pids : [], q = now.k === 'service' ? [now.pid].filter(Boolean) : now.k === 'run' ? now.pids : [];
      if (p.length && q.length && p.every((x) => q.every((y) => x !== y))) d.again.push({ was, now });
    }
  }
  for (const turn of [0, 1]) {
    const mark = (t) => (C.MARKS[t.k][turn] ? C.MARKS[t.k][turn](t) : '') || '', pairs = [];
    for (const g of d.gone) {
      if (!mark(g)) continue; const G = d.gone.filter((x) => x.k === g.k && mark(x) === mark(g)), Y = d.came.filter((x) => x.k === g.k && mark(x) === mark(g));
      if (G.length === 1 && Y.length === 1) pairs.push([g, Y[0]]);
    }
    for (const [g, y] of pairs) { d.moved.push({ was: g, now: y, how: '' }); d.gone.splice(d.gone.indexOf(g), 1); d.came.splice(d.came.indexOf(y), 1); }
  }
  return d;
}
/* pictures in which names, places and marks meet each other all the time, so that it is often not clear what became what */
function crowd(seed) {
  const R = W.chance(seed), one = () => {
    const things = new Map();
    for (let i = 0; i < R(26); i++) {
      const k = R.of(Object.keys(C.TRAITS)), id = 'i' + R(5), t = { k, id, name: 'n' + R(3) }; if (R.yes(.8)) t.at = `C:\\f${R(3)}\\n${R(3)}.exe`;
      if (R.yes(.3)) t.uses = [`C:\\u\\s${R(2)}.js`]; if (k === 'run') Object.assign(t, { pids: [4 * R(4) + 4], says: R.yes(.5) ? 's' + R(2) : '', maker: R.yes(.7) ? 'm' + R(2) : '' });
      if (k === 'service' || k === 'driver') Object.assign(t, { on: R.yes(.5), start: R.of(['auto', 'manual']), pid: R(2) * 4 });
      if (k === 'task') Object.assign(t, { enabled: R.yes(.5), again: R.of([['time'], ['signin'], []]) }); if (k === 'start') t.enabled = R.yes(.5);
      if (k === 'port') Object.assign(t, { given: R.yes(.3), open: R.yes(.5), pids: [4] }); if (k === 'program') Object.assign(t, { maker: 'm' + R(2), version: '' + R(2) });
      if (k === 'path') t.dead = R.yes(.3); if (k === 'folder') { t.at = `C:\\f${R(3)}\\g${R(3)}`; t.made = R(4); } if (k === 'pending') t.n = R(3); things.set(k + '|' + id, t);
    }
    return { things: [...things.values()] };
  };
  return [one(), one()];
}
if (part === 'all') {
  let deeds = 0; const N = 2000;
  for (let i = 1; i <= N; i++) {
    const [a, b, truth] = twins(SEED + i), d = C.differ(a, b), f = tellAll(d); deeds += truth.length;
    if (f.join('\n') !== truth.join('\n')) {
      bad.push(`the difference, made-up pair ${i}:\n   too much: ${f.filter((x) => !truth.includes(x)).join('; ')}\n   missing: ${truth.filter((x) => !f.includes(x)).join('; ')}`); break;
    }
    good++; const z = slow(a, b);
    ok(
      tellAll({ ...z, moved: z.moved.map((x) => ({ ...x, how: '' })) }).join('\n') === tellAll({ ...d, moved: d.moved.map((x) => ({ ...x, how: '' })) }).join('\n'),
      'the slow comparison says something else, pair ' + i
    );
    const back = C.differ(b, a);
    ok(
      back.came.length === d.gone.length && back.gone.length === d.came.length && back.moved.length === d.moved.length && back.changed.length === d.changed.length
        && back.again.length === d.again.length,
      'the way back is not the way there turned round, pair ' + i
    );
    ok(!tellAll(C.differ(a, a)).length && !tellAll(C.differ(b, b)).length, 'a picture differs from itself, ' + i);
  }
  const M = 4000;
  for (let i = 1; i <= M; i++) {
    const [a, b] = crowd(SEED + i), one = (d) => tellAll({ ...d, moved: d.moved.map((x) => ({ ...x, how: '' })) }).join('\n');
    ok(one(C.differ(a, b)) === one(slow(a, b)), 'crowded pair ' + i + ':\n' + one(C.differ(a, b)) + '\n--\n' + one(slow(a, b)));
  }
  Object.assign(N_, { pairs: N, deeds, compared: N + M });
  said.push(`the difference: ${N} pairs of pictures with ${deeds} known deeds, each found and nothing else; ${N + M} pairs also against the plain slow comparison`);
}

/* ==== 2. what is left over, and what is left in peace =========================================================== */

/* What a thing of a made-up computer is, by the making of it and not by Cease. */
const truly = (w, x) => {
  const gone = !!x.file && w.missing.some((m) => low(m) === low(x.file));
  switch (x.k) {
    case 'proc': return x.undo ? 'undoing' : 'runs'; case 'port': return 'runs'; case 'pending': return 'undoing'; case 'program': return x.hollow ? 'lies' : 'open';
    case 'service': return x.state === 'Running' ? 'runs' : !gone && (x.start <= 2 || (x.waits && x.start !== 4)) ? 'again' : 'lies';
    case 'task': return x.state !== 1 && x.triggers.length && !gone ? 'again' : 'lies'; case 'start': return x.on && !gone ? 'again' : 'lies'; default: return 'lies';
  }
};
const LIVE = ['runs', 'again', 'open', 'undoing'], SURE = [...LIVE, 'lies'];
function trial(seed, T, note = () => {}) {
  const { w, P, X, R } = W.computer(seed), pic = (id, items) => {
    const keep = w.items; if (items) w.items = items; const p = Object.assign(L.shape(W.rows(w)), { id }); w.items = keep; return p;
  }, others = P.filter((p) => p !== X), mine = w.items.filter((x) => x.owner === X.id), rest = w.items.filter((x) => x.owner !== X.id);
  /* before, some hours in which much changes by itself, and then the program is there */
  w.items = rest; const old = []; for (let i = 0; i < seed % 3; i++) { old.unshift(pic('h' + i)); W.later(w, others, R); } const before = pic('before'); W.later(w, others, R);
  w.items = [...w.items, ...mine];
  const after = pic('after'), byKey = new Map(after.things.map((t) => [C.key(t), t])), from = (t) => W.origin(w, t), belongs = (t) => from(t).some((o) => o.owner === X.id);
  const all = C.differ(before, after), b = C.between(before, after, old), shown = [...b.came, ...b.gone].flatMap((g) => g.things.map((t) => ({ ...t, g }))),
    facts = all.came.length + all.gone.length + all.changed.length + all.moved.length + all.again.length,
    D = (T.noise ||= { facts: 0, aside: 0, came: 0, shown: 0, foreign: 0, grouped: 0, strangers: 0 });
  ok(shown.length + b.left.length === facts, `${seed}: ${facts} changes, but ${shown.length} shown and ${b.left.length} left aside`); D.facts += facts; D.aside += b.left.length;
  const entry = after.things.find((t) => t.k === 'program' && from(t).includes(X.entry)), group = b.came.find((g) => g.ids.includes(C.key(entry)));
  for (const t of all.came) if (belongs(t)) {
    D.came++; if (shown.some((s) => s.key === C.key(t))) D.shown++; else note('hidden', `${seed} ${X.name}: ${t.k} ${t.name}`); if (group && group.ids.includes(C.key(t))) D.grouped++;
  }
  for (const s of shown) {
    const t = byKey.get(s.key);
    if (!t || !belongs(t)) { D.foreign++; note('shown although innocent', `${seed}: ${s.what} ${s.k} ${s.name}`); if (group && group.ids.includes(s.key)) D.strangers++; }
  }
  /* the program is removed, and badly */
  W.remove(w, X, R); w.now += W.HOUR;
  const now = pic('now'), left = X.items.map((x) => [x, truly(w, x)]), living = left.filter(([, s]) => s !== 'lies'), kin = P.filter((p) => p !== X && p.maker === X.maker),
    foreign = (o) => !o.some(
      (x) => x.owner === X.id || (x.owner === 'maker:' + X.maker && x.k === 'folder' && !others.some((p) => p.items.some((q) => low(q.at || '').startsWith(low(x.at) + '\\'))))
    );
  const c = C.choices(X.name, [now]),
    ways = {
      'with an earlier picture': [{ program: entry.id }, [now, after]], 'by its name alone': [c.length && c[0].rank === 0 ? c[0].way : { word: X.name }, [now]],
      'by what came between two pictures': [{ ids: group.ids, name: group.name, from: 'after' }, [now, after, before]], 'by its folder': [{ folder: X.home }, [now]]
    };
  for (const [way, [q, pics]] of Object.entries(ways)) {
    const t = (
      T[way] ||= {
        planted: 0, found: 0, perhaps: 0, stray: 0, strayFound: 0, strayEnd: 0, strayTold: 0, taken: 0, wrong: 0, guess: 0, shared: 0, verdicts: 0, right: 0, careful: 0, falseEnd: 0,
        falseLife: 0
      }
    );
    let a; try { a = C.over(C.scopeOf(q, pics), now, pics.slice(1)); } catch (e) { ok(false, `${seed} ${way}: ${e.stack}`); continue; }
    const at = new Map(), things = new Map(now.things.map((x) => [C.key(x), x]));
    for (const k of [...SURE, 'perhaps', 'stays']) for (const x of a[k]) {
      const o = from(things.get(x.key)); for (const i of o) at.set(i, k);
      if (SURE.includes(k)) {
        t.taken++; if (o.length && foreign(o)) { t.wrong++; note('taken although innocent', `${seed} ${way}, ${X.name} by ${X.maker}: ${k} ${x.k} ${x.name} of ${o[0].owner}. ${x.why}`); }
      }
      if (k === 'perhaps' && foreign(o)) t.guess++;
      if (o.some((i) => i.owner === 'maker:' + X.maker) && kin.length && x.k !== 'folder') {
        t.shared++; ok(k === 'stays', `${seed} ${way}: ${x.name} is also used by ${kin.map((p) => p.name)}, but it stands under ${k}`);
      }
    }
    const touches = (x) => {
      const p = x.k === 'port' ? X.items.find((q) => q.k === 'proc' && q.pid === x.pid) || {} : x;
      return JSON.stringify([p.exe, p.cmd, p.image, p.exec, p.command, p.at, p.icon, p.remove, p.from, p.dll]).toLowerCase().includes(low(JSON.stringify(X.home).slice(1, -1)));
    };
    for (const [x] of living) {
      if (way === 'by its folder' && !touches(x)) continue; const k = at.get(x), hit = LIVE.includes(k); if (x.hard) { t.stray++; if (hit) t.strayFound++; continue; } t.planted++;
      if (hit) t.found++; else if (k === 'perhaps') t.perhaps++;
      if (!hit) note('not found', `${seed} ${way}, ${X.name} by ${X.maker}: ${x.k} ${x.name || x.path || x.port} ${x.image || x.cmd || x.command || (x.exec || []).join(' ')}`);
    }
    /* where something is alive under a name that tells nothing, the verdict is counted apart */
    if (way !== 'by its folder' && living.some(([x]) => x.hard) && a.verdict === 'ended') {
      t.strayEnd++; const x = living.find(([x]) => x.hard)[0]; /* named: as belonging to nobody known, or among what outlives it because its maker has another program here */
      if (
        a.dark.some((d) => d.includes('belong') && d.includes((x.name || x.path).replace(/^\\/, '')))
          || a.stays.some((y) => W.origin(w, now.things.find((t) => C.key(t) === y.key)).includes(x))
      ) t.strayTold++;
      else note('called ended, and the thing is not named', `${seed} ${way}, ${X.name}: ${x.k} ${x.name || x.path}`);
    }
    if (way !== 'by its folder' && !living.some(([x]) => x.hard)) {
      const s = left.map((z) => z[1]), is = s.some((z) => z === 'runs' || z === 'undoing') ? 'partly' : s.some((z) => z === 'again' || z === 'open') ? 'resting' : 'ended'; t.verdicts++;
      if (a.verdict === is) t.right++; else if (a.verdict === 'unknown') t.careful++;
      else if (a.verdict === 'ended') {
        t.falseEnd++; note('called ended although alive', `${seed} ${way}, ${X.name}: ${living.map(([x]) => x.k + ' ' + (x.name || x.path || '')).join(', ')}`);
      } else if (is === 'ended') { t.falseLife++; note('called alive although ended', `${seed} ${way}, ${X.name}`); }
    }
  }
}
const pct = (a, b) => (b ? `${(100 * a / b).toFixed(2)} %` : 'none');
if (part === 'all' || part === 'rates') {
  const T = {}, notes = {}, N = COUNT || (part === 'rates' ? 2000 : 150), first = (part === 'rates' ? 200001 : 100001) + SEED;
  /* the large count takes computers that nobody looked at while the rules were made */
  for (let s = first; s < first + N; s++) trial(s, T, (k, x) => { (notes[k] ||= []).push(x); }); const D = T.noise, W1 = T['with an earlier picture'];
  said.push(`${N} made-up computers. Between two pictures: ${D.facts} changes; ${D.shown} of ${D.came} things that came with the program are shown (${pct(D.shown, D.came)}), ${D.grouped} in its group; ${D.foreign} innocent changes are shown, ${D.aside} are left aside with a reason`);
  for (const [way, t] of Object.entries(T)) if (way !== 'noise') said.push(`   ${way}: ${t.found} of ${t.planted} leftovers found (${pct(t.found, t.planted)}), ${t.strayFound} of ${t.stray} strays without a name (${t.strayEnd} times called ended because of one, ${t.strayTold} times it is named beside the answer); ${t.wrong} of ${t.taken} things taken wrongly${t.verdicts ? `; verdict right ${t.right} of ${t.verdicts}, "not enough to tell" ${t.careful}, called ended although alive ${t.falseEnd}, called alive although ended ${t.falseLife}` : ''}`);
  ok(D.shown / D.came > .985, 'too much of what came is hidden'); ok(D.foreign <= D.facts * .002, 'innocent changes are shown');
  for (const [way, t] of Object.entries(T)) if (way !== 'noise') {
    ok(t.found / t.planted > .97, `${way}: too little is found`); ok(t.wrong <= t.taken * .003, `${way}: innocent things are taken`);
    if (t.verdicts) ok(t.falseEnd <= t.verdicts * .012 && t.right / t.verdicts > .95, `${way}: the verdicts`);
  }
  ok(W1.shared > 0, 'no shared part was met');
  if (part === 'rates') {
    const f = path.join(__dirname, '..', 'results', 'rates.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(
      f,
      JSON.stringify(
        {
          made: new Date().toISOString().slice(0, 10), computers: N, first, seconds: Math.round((Date.now() - begun) / 1000), noise: D,
          ways: Object.fromEntries(Object.entries(T).filter(([k]) => k !== 'noise')),
          examples: Object.fromEntries(Object.entries(notes).map(([k, l]) => [k, { n: l.length, some: l.slice(0, 12) }]))
        },
        null, 1
      )
    );
    for (const [k, l] of Object.entries(notes)) console.log(`${l.length} ${k}, for example\n     ${l.slice(0, 5).join('\n     ')}`);
  }
}

if (part === 'all') {
  /* ==== 2b. well-known programs, with their real names and habits ===================================================== */
  const K = require('./known.js'), T = { programs: K.LIST.length, things: 0, together: 0, planted: 0, earlier: 0, name: 0, wrong: 0, shared: 0 }, missed = []; for (const [name] of K.LIST) {
    const { w, P } = K.computer(), X = P.find((p) => p.name === name), all = w.items, pic = (id, items) => {
      w.items = items; const p = Object.assign(L.shape(W.rows(w)), { id }); w.items = all; return p;
    }, own = (o) => o.some((i) => X.things.includes(i)), after = pic('after', all), before = pic('before', all.filter((i) => !X.things.includes(i))), b = C.between(before, after),
      mine = new Set(after.things.filter((t) => own(W.origin(w, t))).map(C.key));
    /* it arrives: everything of it stands in one group, and nothing else */
    T.things += mine.size; T.together += b.came.length && b.came[0].ids.filter((i) => mine.has(i)).length;
    ok(
      b.came.length === 1 && !b.gone.length && b.came[0].ids.length === mine.size && b.came[0].ids.every((i) => mine.has(i)),
      `${name} arrives, but it is shown as ${JSON.stringify(b.came.map((g) => [g.name, g.ids.length]))} of ${mine.size} things`
    );
    /* only its entry goes, all the rest of it stays */
    const rest = all.filter((i) => i !== X.entry), now = pic('now', rest), entry = after.things.find((t) => t.k === 'program' && W.origin(w, t).includes(X.entry)),
      kin = P.some((p) => p !== X && C.sameMaker(C.makerKey(p.maker), C.makerKey(X.maker))), left = X.things.filter((i) => i !== X.entry);
    for (const [way, q, pics] of [['earlier', { program: entry.id }, [now, after]], ['name', { word: C.title(name) }, [now]]]) {
      const a = C.over(C.scopeOf(q, pics), now, pics.slice(1)), at = new Map();
      {
        const s = left.filter((i) => i.owner === name).map((i) => truly(w, i)),
        is = s.includes('runs') ? 'partly' : s.includes('again') ? 'resting' : 'ended';
        if (is !== a.verdict && !name.startsWith('Java')) bad.push(`${name}, ${way}: called ${a.verdict}, but it is ${is}`); else good++;
      }
      for (const k of [...SURE, 'perhaps', 'stays']) for (const x of a[k]) {
        const o = W.origin(w, now.things.find((t) => C.key(t) === x.key)); for (const i of o) at.set(i, [k, x]);
        if (SURE.includes(k) && o.length && !own(o) && !(x.used || []).length && !o.some((i) => i.owner === 'maker:' + X.maker && i.k === 'folder')) {
          T.wrong++; bad.push(`${name}, ${way}: took ${x.k} ${x.name} of ${o[0].owner}. ${x.why}`);
        }
      }
      for (const i of left) {
        const h = at.get(i);
        if (i.owner.startsWith('maker:') && kin) {
          T.shared++; ok(!h || h[0] === 'stays', `${name}, ${way}: ${i.name || i.path || i.at} is used by others too, but it stands under ${h && h[0]}`); continue;
        }
        if (way === 'earlier') T.planted++;
        const hit = (h && h[0] !== 'perhaps' && !(h[0] === 'stays' && (h[1].used || []).length))
          || (i.k === 'folder' && [...at.keys()].some((j) => j.k === 'folder' && low(i.at).startsWith(low(j.at) + '\\')));
        if (hit) T[way]++; else missed.push(`${name}, ${way}: ${i.name || i.path || i.at || i.text}`);
      }
    } }
  Object.assign(N_, { known: T }); ok(T.earlier / T.planted > .97 && T.name / T.planted > .96, 'too little of the well-known programs is found: ' + missed.join('; '));
  said.push(`${T.programs} well-known programs, each asked for among all the others: ${T.together} of ${T.things} things in the right group when it arrives; ${T.earlier} of ${T.planted} leftovers found with an earlier picture, ${T.name} by the name alone; ${T.wrong} things of others taken; ${T.shared} times a shared part, never called a leftover. Not found: ${missed.join('; ')}`);

  /* ==== 3. the verdict: every case there is ======================================================================= */
  for (let m = 0; m < 512; m++) { const f = ['runs', 'undoing', 'again', 'open', 'perhaps', 'maybe', 'blindNow', 'blind', 'known'], v = Object.fromEntries(f.map((k, i) => [k, k === 'known' ? !!(m >> i & 1) : k.startsWith('blind') ? !!(m >> i & 1) : (m >> i & 1) * (1 + m % 3)])), j = C.judge(v), alive = v.runs + v.undoing > 0, will = v.again + v.open > 0;
    ok((j === 'ended') === (!alive && !will && !v.perhaps && !v.maybe && !v.blindNow && !v.blind && v.known), 'ended, and only then: ' + JSON.stringify(v));
    ok((j === 'partly') === alive, 'what runs, or is being taken apart, is not over'); ok(j !== 'resting' || (will && !alive), 'a pause needs something that will start again');
    ok(!(will && j === 'ended'), 'a pause is not an end'); ok(!((v.blind || v.blindNow) && j === 'ended'), 'what was not seen is not called ended');
    for (const k of ['runs', 'undoing', 'again', 'perhaps']) ok(C.judge({ ...v, [k]: v[k] + 1 }) !== 'ended', 'something more alive never makes an end'); }
  {
    const S = (parts) => C.settle({ title: 't', parts }).head,
    p = (state, text = 'x') => ({ state, text }); ok(
      S([p('ended')]) === 'Ended' && S([p('ended'), p('stays')]) === 'Ended' && S([p('ended'), p('runs')]) === 'Partly ended' && S([p('runs')]) === 'Not ended'
        && S([p('ended'), p('undoing')]) === 'Partly ended' && S([p('ended'), p('rests')]) === 'Only resting' && S([p('ended'), p('unknown')]) === 'Not enough to tell'
        && S([]) === 'Not enough to tell' && S([p('stays')]) === 'Not enough to tell' && S([p('ended'), p('runs', '  ')]) === 'Ended'
        && S([p('ended'), p('nonsense')]) === 'Not enough to tell',
      'the same rule for a record that is written by hand'
    ); ok(C.settle({ title: 7, parts: 'no', at: 'x' }).parts.length === 0, 'a broken record');
  }

  /* two programs in the very same folder: what goes on in it belongs to both, and neither is over */
  { const w = W.windows(W.chance(2)), D = W.F.ProgramFiles + '\\Twin Home', prog = (n) => ({ owner: n, k: 'program', where: 'machine', key: n, name: n, maker: 'Twin Co.', version: '1', at: D, icon: '', remove: '', date: '', part: false }), one = prog('Twin Alpha'); w.items.push(one, prog('Twin Beta'), { owner: 'both', k: 'folder', where: 'program', at: D, made: 1.7e12 }, { owner: 'both', k: 'task', path: '\\Nightly work', state: 3, enabled: true, next: w.now + W.HOUR, ran: 0, triggers: ['TimeTrigger'], exec: [`"${D}\\night.exe"`, ''] }); const before = L.shape(W.rows(w)), entry = before.things.find((t) => t.name === 'Twin Alpha'); w.items = w.items.filter((x) => x !== one); const now = L.shape(W.rows(w)); for (const [q, pics] of [[{ program: entry.id }, [now, before]], [{ word: 'Twin Alpha' }, [now]]]) {
    const a = C.over(C.scopeOf(q, pics), now, pics.slice(1));
    if (q.program) ok(
      a.verdict === 'resting' && a.again[0].used.join() === 'Twin Beta' && a.stays.some((x) => x.k === 'folder' && x.used.join() === 'Twin Beta'),
      'two programs in one folder: ' + a.head + ' ' + a.line
    );
    else ok(a.verdict !== 'ended', 'and by its name: ' + a.head);
  } }

  /* ==== 4. a command line may hold a password; a name may hold a command ============================================ */
  { const secret = ['hunter2', 'abcdef', 'S3cr3t', 'my lawyer'], { w } = W.computer(7); w.items.push({ owner: 'x', k: 'proc', pid: 99992, up: 4, since: 1.7e12, name: 'WINWORD.EXE', exe: 'C:\\Program Files\\Office\\WINWORD.EXE', cmd: '"C:\\Program Files\\Office\\WINWORD.EXE" "C:\\Users\\mira\\Documents\\letter to my lawyer.docx"' }, { owner: 'x', k: 'proc', pid: 99996, up: 4, since: 1.7e12, name: 'bash.exe', exe: 'C:\\Program Files\\Git\\bin\\bash.exe', cmd: `bash.exe -c "export TOKEN=S3cr3t; C:/tools/run.sh --pw=S3cr3t && echo 'S3cr3t'"` }, { owner: 'x', k: 'proc', pid: 100000, up: 4, since: 1.7e12, name: 'curl.exe', exe: 'C:\\tools\\curl.exe', cmd: 'curl -u me:S3cr3t https://example.org/x?key=S3cr3t' }); let n = 0; for (let s = 1; s < 40; s++) {
    const q = W.computer(s).w, text = JSON.stringify(L.shape(W.rows(q))); for (const x of secret) { n++; ok(!text.includes(x), `computer ${s}: "${x}" is in the picture`); }
  } const text = JSON.stringify(L.shape(W.rows(w))); for (const x of secret) ok(!text.includes(x), `"${x}" is in the picture`);
  ok(text.includes('C:\\\\tools\\\\run.sh'), 'but the script is known');
  /* of a file with an unknown ending only its folder and the ending are kept, and of a document not even that */
  const seen = (cmd) => JSON.stringify(L.mentions(cmd, W.F, L.placesOf(W.F)));
  ok(seen('"C:\\Hollin\\a diary.kst" --key abc') === '["C:\\\\Hollin\\\\….kst"]', 'an unknown ending: ' + seen('"C:\\Hollin\\a diary.kst" --key abc'));
  ok(
    seen('"C:\\Users\\mira\\Old Trial\\part\\a diary.kst"') === '["C:\\\\Users\\\\mira\\\\Old Trial\\\\….kst"]'
      && seen('"C:\\Post\\a diary.docx" "C:\\Users\\mira\\Post\\a diary.pdf" "C:\\Users\\mira\\a diary.kst" "D:\\Post\\a diary.kst"') === '[]',
    'in the own folder, and documents'
  );
  }
  { const R = W.chance(4), bits = ['a', 'B', ' ', '-', '.', '&', '|', '^', '<', '>', '%', '"', '$', '`', '\n', '“', '”', '’', '!', '(', ')', 'कथा', '漢', '\\', ';', ',']; let given = 0; for (let i = 0; i < 4000; i++) {
    const n = Array.from({ length: 1 + R(9) }, () => R.of(bits)).join('');
    for (
      const t of [
        { k: 'service', name: n, says: n, start: 'auto', on: true }, { k: 'task', name: '\\' + n, enabled: true, again: ['time'] }, { k: 'run', name: n + '.exe', pids: [77], n: 1 },
        { k: 'start', name: n, who: 'person', how: 'Run', enabled: true }
      ]
    ) {
      const w = C.ways(t);
      for (const c of [w.command, w.see].filter(Boolean)) {
        given++; ok(!/["%$`\n“”’]/.test(n), `a command was given for the name ${JSON.stringify(n)}`);
        for (const l of c.split('\n')) {
          const q = [...l.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('\u0000');
          ok((l.match(/"/g) || []).length % 2 === 0 && q.includes(n), `the command ${l} does not hold the name as one piece`);
          ok(!/[&|<>^;]/.test(l.replace(/"[^"]*"/g, '').replace('| findstr', '')), `in ${l} something stands outside the quotation marks`);
        }
      }
    }
  } N_.commands = given; said.push(`${given} commands for names with dangerous signs: every name stands as one piece in quotation marks, and where that is not safe no command is given`); }

  /* ==== 5. what is damaged, missing, empty or very large =============================================================== */
  { const R = W.chance(11), junk = [null, undefined, '', 0, -1, 'x', [], {}, true, '\u0000', '<Task>', 'C:\\'.repeat(200)]; let n = 0; for (let s = 1; s <= 120; s++) {
    const { w, X } = W.computer(300 + s % 40), r = W.rows(w), names = Object.keys(r.sources).filter((k) => k !== 'about');
    for (let i = 0; i < 1 + R(4); i++) {
      const k = R.of(names.filter((q) => r.sources[q])), rows = r.sources[k].rows; if (R.yes(.3)) r.sources[k] = { ms: 0, no: 'Access is denied', rows: [] };
      else if (R.yes(.2)) delete r.sources[k]; else if (rows.length) { const row = R.of(rows); row[R(row.length)] = R.of(junk); }
    }
    let a;
    try {
      const p = L.shape(r); a = C.over(C.scopeOf({ word: X.name }, [p]), p, []);
      const no = ['running', 'services', 'tasks', 'starts', 'programs', 'folders', 'ports'].some((k) => !r.sources[k] || r.sources[k].no);
      ok(!(no && a.verdict === 'ended'), 'something could not be read, and still it was called ended');
      ok(!no || a.dark.some((d) => d.includes('could not read')), 'what could not be read is said'); n++;
    } catch (e) { bad.push(`damaged rows, ${s}: ${e.stack.slice(0, 300)}`); }
  } N_.damaged = n; said.push(`${n} pictures with damaged or missing rows: none of them broke it, and none was called ended where something could not be read`);
    const E = L.shape({ at: 1, took: 1, sources: {}, stamps: {}, missing: [], self: [] });
    ok(E.things.length === 0 && C.over(C.scopeOf({ word: 'Lumen Sync' }, [E]), E, []).verdict === 'unknown', 'an empty picture');
    for (const x of ['', '  ', 'a', '-', 'update', 'Service', 'the app']) {
      let no = ''; try { C.scopeOf({ word: x }, [E]); } catch (e) { no = e.message; } ok(no.includes('fits too many things'), `"${x}" names nothing`);
    }
    for (const x of ['C:\\', 'C:\\Windows', 'C:\\Program Files', 'C:\\Users\\mira\\AppData\\Local', 'C:\\Program Files\\']) {
      let no = ''; try { C.scopeOf({ folder: x }, [L.shape(W.rows(W.computer(3).w))]); } catch (e) { no = e.message; } ok(no.length > 10, `the folder ${x} is too wide`);
    }
    const big = W.computer(5, 60), t = process.cpuUsage(), p = L.shape(W.rows(big.w)); C.over(C.scopeOf({ word: big.X.name }, [p]), p, [p]); C.between(p, p, []);
    const ms = Math.round(process.cpuUsage(t).user / 1000); ok(p.things.length > 700 && ms < 6000, `a computer with 60 programs took ${ms} ms`); }

  /* ==== 6. the example, played through =================================================================================== */
  (async () => {
    const X = require('../lib/example.js')(), pics = [], snap = async () => {
      const p = L.shape(await X.look(() => {})); p.id = 'p' + pics.length; p.at += pics.length; pics.unshift(p); return p;
    }, ask = () => C.over(C.scopeOf(C.choices('lumen sync', pics)[0].way, pics), pics[0], pics.slice(1)), end = async (k) => { X.end(k); await snap(); return ask(); };
    await snap(); X.install(); await snap(); const b = C.between(pics[1], pics[0]);
    ok(b.came.length === 1 && b.came[0].name === 'Lumen Sync' && b.came[0].things.length === 13 && !b.gone.length, 'the example: what came'); X.remove(); await snap(); let a = ask();
    ok(
      a.head === 'Partly ended' && a.runs.length === 3 && a.runs[0].lead && a.runs[0].k === 'service' && a.runs[0].holds.length === 2 && a.again.length === 1
        && a.stays.some((x) => (x.used || []).includes('Halden Draw')) && !a.lies.some((x) => /Halden/.test(x.name)),
      'the example: partly ended, and the service holds the others'
    );
    a = await end(a.runs.find((x) => x.k === 'run').key); ok(a.runs.length === 3, 'who ends only the program sees it come back'); a = await end('service|lumenhelper');
    ok(a.verdict === 'resting' && a.line.join(' ').includes('03:00'), 'then it only rests until three in the morning'); a = await end(a.again[0].key);
    ok(a.verdict === 'ended' && a.ended.filter((x) => x.active).length === 7 && a.stays.some((x) => x.where === 'documents'), 'and then it has ended: ' + a.line);
    const r = C.settle(C.recordOf(a));
    ok(r.head === 'Ended' && r.parts.some((p) => p.state === 'stays' && p.who === 'perhaps used by Halden Draw') && r.not.includes('Halden Draw'), 'the final record of it');

    /* ==== 7. the command line and the folder data, with a made-up computer in the place of this one ========================= */
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cease-test-')),
      env = { ...process.env, CEASE_DATA: path.join(dir, 'data'), CEASE_MADE_UP: path.join(__dirname, 'stand.js'), CEASE_STAND: path.join(dir, 'deeds.txt') },
      deeds = (t) => fs.writeFileSync(env.CEASE_STAND, t), file = path.join(__dirname, '..', 'cease.js'),
      cmd = (...x) => spawnSync(process.execPath, [file, ...x], { env, encoding: 'utf8', timeout: 120000 });
    deeds('');
    try {
      let q = cmd('picture', 'before'); ok(q.status === 0 && q.stdout.includes('28 things'), 'a picture: ' + q.stdout + q.stderr); deeds('install'); q = cmd('between');
      ok(q.stdout.includes('Came: Lumen Sync, by Halden Works') && q.stdout.includes('TCP port 48213'), 'what came: ' + q.stdout + q.stderr); deeds('install\nremove');
      q = cmd('over', 'lumen sync');
      ok(
        q.status === 1 && q.stdout.includes('Partly ended.') && q.stdout.includes('sc.exe config "LumenHelper" start= disabled') && q.stdout.includes('2.1 GB'),
        'is it over: ' + q.stdout + q.stderr
      );
      deeds('install\nremove\nservice|lumenhelper\ntask|\\lumen sync\\nightly'); q = cmd('over', 'C:\\Program Files\\Lumen Sync');
      ok(q.status === 0 && q.stdout.includes('Ended.'), 'by its folder: ' + q.stdout + q.stderr); q = cmd('record', 'Lumen Sync');
      ok(q.stdout.includes('FINAL RECORD') && q.stdout.includes('Verdict: Ended') && q.stdout.includes('Service Lumen Sync Helper'), 'the record: ' + q.stdout + q.stderr);
      q = cmd('over', 'halden');
      ok(
        q.status === 2 && q.stdout.includes('Halden Draw') && q.stdout.includes('Lumen Sync') && q.stdout.includes('no longer installed'),
        'a word that fits two programs is asked back: ' + q.stdout
      );
      q = cmd('over', 'service'); ok(q.status === 1 && q.stderr.includes('fits too many things'), 'a word that says nothing'); q = cmd('fly'); ok(q.status === 1, 'what it does not know');
      /* a slip stops everything, before anything is done */
      const { understand } = require('../lib/words.js'), said = (...x) => {
        try { return understand(x); } catch (e) { return e.message; }
      }, many_ = fs.readdirSync(path.join(env.CEASE_DATA, 'pictures')).length;
      for (const x of [['--prot', '5'], ['--port'], ['--port', '--quiet'], ['--port='], ['--port', '70000'], ['--port', '-1'], ['--quite'], ['-quiet'], ['--all'], ['list', 'more'], ['list', '--al'], ['between', 'a', 'b', 'c'], ['between', '--All'],
        ['over'], ['over', ' '], ['over', 'X', '--all'], ['over', 'X', '--port', '5'], ['over', '-X'], ['record'], ['picture', 'x', '--quite'], ['Over', 'X'], ['C:\\nowhere\\x'],
          [__dirname, 'more']]) ok(typeof said(...x) === 'string' && said(...x).length > 20, 'it passed over: ' + x.join(' '));
      for (const x of [['picture', 'x', '--quite'], ['over', 'Lumen Sync', '--al'], ['between', '--al'], ['list', '--port']]) {
        q = cmd(...x); ok(q.status === 1 && !q.stdout && q.stderr.trim().length > 20, 'a slip: ' + x.join(' ') + ': ' + q.stdout + q.stderr);
      }
      ok(fs.readdirSync(path.join(env.CEASE_DATA, 'pictures')).length === many_, 'a slip took a picture');
      ok(
        said('over', 'Example', 'Sync').rest.join(' ') === 'Example Sync' && said('over', '--', '-X').rest[0] === '-X' && said('between', '--all').flag.all
          && said('--port=0', '--quiet').port === 0 && said(__dirname + '"').what === __dirname && said().what === '',
        'what is right is understood'
      );
      q = cmd('--help'); ok(q.status === 0 && q.stdout.includes('node cease.js over') && !q.stdout.includes('*'), 'the help: ' + q.stdout);

      /* CEASE.bat: no part of a name is ever run. The names would make a folder called made, or would be cut; a small cease.js writes down what reaches it */
      if (process.platform === 'win32') {
        const home = path.join(dir, 'the (cease) & co'), there = path.join(dir, 'x'), heard = path.join(dir, 'heard.json'), com = process.env.ComSpec, bat = path.join(home, 'CEASE.bat');
        fs.mkdirSync(path.join(home, 'lib'), { recursive: true }); fs.mkdirSync(there);
        fs.copyFileSync(path.join(__dirname, '..', 'CEASE.bat'), bat); fs.copyFileSync(path.join(__dirname, '..', 'lib', 'words.js'), path.join(home, 'lib', 'words.js'));
        fs.writeFileSync(
          path.join(home, 'cease.js'),
          "let r; try { r = require('./lib/words.js').understand(process.argv.slice(2), process.env); } catch (e) { r = { no: e.message }; } require('fs').writeFileSync(process.env.HEARD, JSON.stringify(r));"
        );
        const bare = (line, input) => { fs.rmSync(heard, { force: true }); const r = spawnSync(com, [], { windowsVerbatimArguments: true, argv0: line, env: { ...env, HEARD: heard, CEASE_WORDS: undefined }, cwd: there, encoding: 'utf8', input: input || '', timeout: 60000 });
          let h = null; try { h = JSON.parse(fs.readFileSync(heard, 'utf8')); } catch { /* it was not started */ }
          ok(!fs.readdirSync(there).length && !/not recognized|syntax/i.test(r.stdout + r.stderr), 'a part of a name was run: ' + line + ' ' + (input || '') + r.stdout + r.stderr);
          return h || {}; };
        /* dropped on it, as the Explorer does it: in quotation marks only if there is a space in the name */
        for (
          const n of [
            'a&md,made', 'a&b%TEMP%^c', 'a^b', 'a^^&b', 'a!b!', '!TEMP!', 'a(b)', 'a)&md,made', 'a,b;c=d', '100%', '%TEMP%', "a'b", 'one & md made', 'a (b) & 100% ^ !x!', 'कथा&漢字',
            'कथा & 漢字', 'plain'
          ]
        ) {
          const f = path.join(dir, 'drop', n); fs.mkdirSync(f, { recursive: true }); const h = bare(`"${com}" /c ""${bat}" ${/\s/.test(f) ? `"${f}"` : f}"`);
          ok(h.what === f && h.rest.length === 0, `dropped: ${n}: ${JSON.stringify(h)}`);
        }
        ok(bare(`"${com}" /c ""${bat}" "`).what === '', 'clicked twice'); let h = bare(`"${com}" /c ""${bat}" over "R&D 100% (Tool)^!""`);
        ok(h.rest?.join() === 'R&D 100% (Tool)^!', 'a name in quotation marks: ' + JSON.stringify(h));
        h = bare(`"${com}" /c ""${bat}" over R&md,made"`); ok(/was cut at a sign/.test(h.no), 'a line that was cut: ' + JSON.stringify(h));
        h = bare(`"${com}" /c ""${bat}" "" over X"`); ok(/I do not understand "over"/.test(h.no), 'an empty word in front is not passed over: ' + JSON.stringify(h));
        h = bare(`"${com}" /c ""${bat}" over """`); ok(/Write what should be over/.test(h.no), 'and not behind: ' + JSON.stringify(h));
        /* typed in a command window */
        h = bare(`"${com}" /q /d`, `"${bat}" over R^&md^,made\r\nexit\r\n`); ok(h.what === 'over' && h.rest.join(' ').startsWith('R&md'), 'typed: ' + JSON.stringify(h));
        h = bare(`"${com}" /q /d`, `"${bat}" over "R&D Tool" --al\r\nexit\r\n`); ok(/I do not know --al/.test(h.no), 'typed, with a slip: ' + JSON.stringify(h));
      }
      /* a file that was cut off in the middle, one of rubbish, one that was never finished; and two at once */
      const P = path.join(env.CEASE_DATA, 'pictures'), l = fs.readdirSync(P), one = l.find((f) => JSON.parse(fs.readFileSync(path.join(P, f), 'utf8')).name === 'now');
      fs.writeFileSync(path.join(P, one), fs.readFileSync(path.join(P, one), 'utf8').slice(0, 900)); fs.writeFileSync(path.join(P, 'p-20200101-000000-abcd.json'), 'rubbish');
      fs.writeFileSync(path.join(P, 'p-20200101-000000-abce.json.77.new'), '{'); q = cmd('list');
      ok(
        q.status === 0 && q.stdout.includes('before') && q.stdout.split('\n').filter((x) => x.includes('  p-')).length === l.length - 1,
        'damaged pictures are passed over: ' + q.stdout + q.stderr
      );
      ok(cmd('over', 'Lumen Sync').stdout.includes('Ended.'), 'and the rest still works');
      const two = await Promise.all([1, 2].map((i) => new Promise((r) => { const c = spawn(process.execPath, [file, 'picture', 'twin ' + i], { env, stdio: 'ignore' }); c.on('exit', r); })));
      ok(two.every((x) => x === 0) && cmd('list').stdout.split('twin').length === 3, 'two at once');
    } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

    /* ==== 8. it ends nothing: what the program itself starts ================================================================= */
    const src = ['cease.js', 'lib/look.js', 'lib/cease.js', 'lib/example.js', 'lib/words.js'].map((f) => [f, fs.readFileSync(path.join(__dirname, '..', f), 'utf8')]),
      able = src.flatMap(([f, t]) => [...t.matchAll(/\{([^{}]*)\} = require\('child_process'\)/g)].map((m) => `${f}:${m[1]}`)),
      starts = src.filter(([f]) => f === 'cease.js' || f === 'lib/look.js').flatMap(
        ([f, t]) => [
          ...t.matchAll(/(?:\bspawn|\bexecFile|\blaunch|await run)\(\s*(?:(?:L\.)?SYSTEM \+ )?('[^']*'|\w+)/g)
        ].map((m) => `${f}: ${m[0].includes('SYSTEM') ? 'of Windows, ' : ''}${m[1]}`)
      ).sort();
    ok(
      able.join('; ') === 'cease.js: spawn, execFile ; lib/look.js: spawn ' && src.every(([, t]) => (t.match(/child_process/g) || []).length < 2),
      'only two files can start anything: ' + able.join('; ')
    );
    ok(
      starts.join('; ') === [
        'cease.js: file', 'cease.js: file', "cease.js: of Windows, '..\\\\explorer.exe'", "cease.js: of Windows, 'cmd.exe'", "cease.js: of Windows, 'cmd.exe'",
          "cease.js: of Windows, 'tasklist.exe'",
        "lib/look.js: of Windows, 'WindowsPowerShell\\\\v1.0\\\\powershell.exe'"
      ].join('; '),
      'what it starts: ' + starts.join('; ')
    );
    const kills = src.flatMap(([f, t]) => [...t.matchAll(/process\.kill|\.kill\(|unlink|rmdir|rmSync|fs\.rm\b/g)].map((m) => `${f}: ${m[0]}`));
    ok(
      kills.join('; ') === 'cease.js: rmSync; cease.js: rmSync; lib/look.js: .kill(',
      'what it ends or removes (its own half file, its own pictures, its own look that takes too long): ' + kills.join('; ')
    );
    finish();
  })();
} else finish();
function finish() {
  for (const s of said) console.log(s); console.log(`${Math.round((Date.now() - begun) / 1000)} seconds, ${Math.round(process.cpuUsage().user / 1e6)} of them on the processor`);
  console.log(bad.length ? `${bad.length} FAILED, for example:\n   ${[...new Set(bad)].slice(0, 6).join('\n   ')}` : `${good} checks, all held`); process.exitCode = bad.length ? 1 : 0;
  if (part === 'all' && !bad.length && !process.env.SEED) fs.writeFileSync(
    path.join(__dirname, '..', 'results', 'logic.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), checks: good, ...N_ }, null, 1)
  );
}
