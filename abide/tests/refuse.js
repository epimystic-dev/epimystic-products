/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* The disk refuses. Each file of a store in its turn cannot be read as long as a work lasts, and the calls to the disk fail one after
   the other, in some rounds only every second or third of them: a write error, a file that is held, a disk that was pulled out. What is
   said to be done must then be done, what is said to have failed must have harmed nothing, and whatever could not be read is named.
                                                                                   node tests/refuse.js     (less than a minute) */
const fs = require('fs'), path = require('path'), { A, ok, from, rnd, pick, SMALL, setKnobs, memory, finish, tree, change, plain, alike, inside, exact, leftovers, sameFile } = require('./made.js');

function refusals(D, end) {
  const CODES = ['EIO', 'EPERM', 'EBUSY', 'ENOENT', 'UNKNOWN', 'ENOSPC'], n = { calls: 0, done: 0, said: 0, named: 0, later: 0, held: 0 }; const L = { keep: 0, 'let go': 0, rest: 0, mend: 0, return: 0 };
  for (let r = 0; Date.now() < end; r++) {
    D.wipe(); setKnobs(SMALL); const base = path.join(D.top, 'f' + r), dir = path.join(base, 'Abide'), F = path.join(base, 'work', 'the folder'), model = []; tree(F); let S = A.open(dir, { make: true });
    for (let i = 0; i < 2 + rnd(3); i++) { if (i) change(F, 1 + rnd(3)); const now = plain(F), k = A.keep(S, F, { word: 'x' }); model.push({ mark: k.moment.mark, state: now }); if (!rnd(4)) A.rest(S); }
    const what = ['keep', 'let go', 'rest', 'keep', 'return', 'mend'][r % 6], go = []; if (what === 'keep') change(F, 2 + rnd(5)); if (what === 'let go') for (let j = 0; j < 1 + rnd(model.length); j++) go.push(model.splice(rnd(model.length), 1)[0]); const now = plain(F), beside = () => fs.readdirSync(path.dirname(F)).filter((x) => x !== 'the folder');
    if (what === 'mend') { const f = pick(fs.readdirSync(path.join(dir, 'pieces')).filter((x) => x.endsWith('.lists') || x.endsWith('.again'))), p = path.join(dir, 'pieces', f), b = fs.readFileSync(p); b[rnd(b.length)] ^= 1 + rnd(255); fs.writeFileSync(p, b); }
    /* sometimes a damaged bundle was laid anew by a keeping before, so that its pieces lie in two places, one of them damaged */
    let hurt = false; if (what === 'let go' && rnd(2)) { const p = path.join(dir, 'pieces', pick(fs.readdirSync(path.join(dir, 'pieces')).filter((x) => x.endsWith('.pieces')))), b = fs.readFileSync(p); hurt = true; b[b.length - 1 - rnd(b.length >> 1)] ^= 1 + rnd(255); fs.writeFileSync(p, b); const k = A.keep(A.open(dir), F, { word: 'x', all: true }); model.push({ mark: k.moment.mark, state: now }); const O = A.open(dir), fine = (m) => { try { return alike(inside(O, [...O.moments.values()].find((x) => x.mark === m.mark)), m.state); } catch { return false; } }; model.splice(0, model.length, ...model.filter(fine)); for (const m of go) m.hurt = !fine(m); }
    D.press(); const start = D.save(), skip = 1 + rnd(3);
    /* first each file of the store in its turn cannot be read as long as the work lasts, then the calls fail, one after the other */
    const files = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) w(path.join(d, e.name)); else files.push(path.join(d, e.name)); })(dir);
    for (let k = -files.length; k < 9000; k += k < 0 ? 1 : skip) {
      D.load(start); const held = k < 0 ? files[-k - 1] : null, code = pick(held ? ['EIO', 'EPERM', 'EBUSY', 'UNKNOWN'] : CODES), many = pick([1, 1, 12, 1e9]); if (!k) k = rnd(skip) + 1; let T = !held || rnd(2) ? A.open(dir) : null; if (held) D.deny.set(held.toLowerCase(), code); else D.fault = { at: k, code, for: many, on: what === 'keep' && rnd(3) ? (p) => p.toLowerCase().startsWith(dir.toLowerCase()) : null }; let out = null, no = null;
      try { T ||= A.open(dir); out = what === 'keep' ? A.keep(T, F, { word: 'new' }) : what === 'let go' ? A.letGo(T, go.map((m) => m.mark)) : what === 'rest' ? A.rest(T) : what === 'mend' ? A.mend(T) : A.giveBack(T, [...T.moments.values()].find((m) => m.mark === model[0].mark)); } catch (e) { no = e; }
      const hit = held ? `reading ${held.slice(dir.length + 1)}` : D.fault.hit; D.fault = null; D.deny.clear(); if (held) n.held++; if (!hit) { ok(!no, `${what} without a fault: ${no?.stack}`); break; } if (!held) { n.calls++; L[what]++; } if (no) n.said++; else n.done++;
      const say = `${what}, call ${k} (${hit.replace(/[0-9a-f]{40}/g, '…')}) fails with ${code}${many > 1 ? ` ${many} times` : ''}, ${no ? `it says: ${no.message}` : 'it says that it is done'}`; ok(!no || (no.message.length > 15 && !/undefined|is not a function|Cannot read/.test(no.message)), say); D.press();
      let U; try { U = A.open(dir); } catch (e) { ok(false, `${say}: the store cannot be opened: ${e.message}`); break; } const have = new Map([...U.moments.values()].map((m) => [m.mark, m])), whole = (m, state) => { try { return alike(inside(U, m), state); } catch { return false; } };
      /* what mending put aside because it could not be read is said, and the next mending finds it again */
      if (what === 'mend' && !model.every((m) => have.has(m.mark) && whole(have.get(m.mark), m.state))) { ok(no || !out.after.whole, `${say}, and does not say that something is missing`); try { A.mend(U); } catch (e) { ok(false, `${say}, and then: ${e.stack}`); break; } have.clear(); for (const m of U.moments.values()) have.set(m.mark, m); n.later++; }
      if (!ok(model.every((m) => have.has(m.mark) && whole(have.get(m.mark), m.state)), `${say}: an earlier moment is not whole`)) break; const other = [...have.values()].filter((m) => !model.some((x) => x.mark === m.mark) && (!hurt || go.some((x) => x.mark === m.mark))); ok(alike(plain(F), now), `${say}: the folder itself was changed`);
      if (what === 'keep') {
        ok(other.length === (out ? 1 : 0) || (no && other.length === 1 && whole(other[0], now)), `${say}: ${other.length} new moments`);
        if (out) { let got = null; try { got = inside(U, other[0]); } catch { /* said below */ } const un = [...out.sum.unread, ...out.sum.vanished]; if (un.length) n.named++; const known = (p) => un.some((u) => p === u || p.startsWith(`${u}/`)); if (!ok(!!got && [...now].every(([p, x]) => known(p) || sameFile(x, got.get(p))) && [...got].every(([p, x]) => now.has(p) && (x !== 'x' || known(p))), `${say}: the new moment is not the folder as it was. Named: ${un}`)) break; }
      } else if (what === 'let go') ok(other.every((m) => { const g = go.find((x) => x.mark === m.mark); return g.hurt || whole(m, g.state); }) && (!out || !other.length), `${say}: what was let go is neither there nor gone`);
      else ok(!other.length, `${say}: a moment nobody kept`);
      if (what === 'return') { const l = beside(); if (out) { const lost = new Set(out.lost.map((x) => x.path)), got = plain(out.to); ok([...model[0].state].every(([p, x]) => [...lost].some((u) => u === '.' || p === u || p.startsWith(`${u}/`)) || sameFile(x, got.get(p), !out.late.includes(p))) && out.closed === !lost.size, `${say}: what came back is not what was kept`); } else ok(l.every((x) => /\.unfinished( \d+)?$/.test(x)), `${say}: ${l} stands there`); continue; }
      /* and afterwards everything goes on as if nothing had been */
      let c; try { A.tidy(U); A.keep(U, F, { word: 'after' }); A.letGo(U, []); c = A.check(U); } catch (e) { ok(false, `${say}, and then it does not go on: ${e.stack}`); break; } const last = A.momentsOf(U, F).at(-1);
      if (!ok(whole(last, now) && (what === 'mend' || hurt || (c.sound && c.whole && exact(dir))) && !leftovers(dir).length, `${say}, and afterwards not everything is in order: ${leftovers(dir)} ${JSON.stringify(c.bad)}`)) break;
    }
  }
  console.log(`refused: ${n.calls} calls to the disk failed, one after the other (${Object.entries(L).map(([w, c]) => `${c} while ${{ keep: 'keeping', 'let go': 'letting go', rest: 'resting', mend: 'mending', return: 'returning' }[w]}`).join(', ')}), and ${n.held} times a file of the store could not be read as long as the work lasted. ${n.done} times it was done all the same, ${n.said} times it was said that it was not, and nothing was harmed. ${n.named} times a file that could not be read was named, ${n.later} times only a second mending found everything`);
}

from(78); refusals(memory(), Date.now() + (+process.env.LIMIT || 50) * 1000); finish();
