/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* The power goes off after every single thing that is done to the disk: while keeping, letting go, resting, mending, returning.
   Whatever was not pressed to the disk is then lost, cut short or full of zeros, and so may be the last names. After that every
   finished moment must be whole, what was being done is done or was never begun, and what was said to be kept is there.
                                                                                   node tests/power.js     (less than a minute) */
const fs = require('fs'), path = require('path'), { A, ok, from, rnd, pick, SMALL, setKnobs, memory, finish, tree, change, plain, alike, inside, exact, leftovers } = require('./made.js');

/* ==== the power goes off ================================================================================================ */
function powerPart(D, end) {
  let cuts = 0, was = 0, is = 0, work = { keep: 0, 'let go': 0, rest: 0, mend: 0, return: 0 }; const where = new Set();
  for (let r = 0; Date.now() < end; r++) {
    D.wipe(); setKnobs(SMALL); const base = path.join(D.top, 'p' + r), dir = path.join(base, 'Abide'), F = path.join(base, 'work', 'the folder'), model = []; tree(F); let S = A.open(dir, { make: true });
    for (let i = 0; i < 2 + rnd(4); i++) { if (i) change(F, 1 + rnd(3)); const now = plain(F), k = A.keep(S, F, { word: 'x' }); model.push({ mark: k.moment.mark, state: now }); if (!rnd(4)) A.rest(S); }
    const what = ['keep', 'let go', 'rest', 'keep', 'let go', 'return', 'mend'][r % 7]; let go = []; if (what === 'keep') change(F, 2 + rnd(5)); if (what === 'let go') for (let j = 0; j < 1 + rnd(model.length); j++) go.push(model.splice(rnd(model.length), 1)[0]); const now = plain(F);
    if (what === 'mend') { const f = pick(fs.readdirSync(path.join(dir, 'pieces')).filter((x) => x.endsWith('.lists') || x.endsWith('.again'))), p = path.join(dir, 'pieces', f), b = fs.readFileSync(p); b[rnd(b.length)] ^= 1 + rnd(255); fs.writeFileSync(p, b); }
    D.press(); const start = D.save(), act = (T) => (what === 'keep' ? A.keep(T, F, { word: 'new' }) : what === 'let go' ? A.letGo(T, go.map((m) => m.mark)) : what === 'rest' ? A.rest(T) : what === 'mend' ? A.mend(T) : A.giveBack(T, [...T.moments.values()].find((m) => m.mark === model[0].mark)));
    const verify = (say) => {
      let T; try { T = A.open(dir); } catch (e) { return ok(false, `${say}: the store cannot be opened: ${e.message}`); } const have = new Map([...T.moments.values()].map((m) => [m.mark, m]));
      for (const m of model) if (!ok(have.has(m.mark) && (() => { try { return alike(inside(T, have.get(m.mark)), m.state); } catch { return false; } })(), `${say}: a finished moment is not whole`)) return false;
      const other = [...have.values()].filter((m) => !model.some((x) => x.mark === m.mark)); if (what === 'keep') { if (!ok(other.length <= 1 && other.every((m) => alike(inside(T, m), now)), `${say}: a half moment`)) return false; if (other.length) is++; else was++; }
      else if (what === 'let go') { if (!ok(other.every((m) => alike(inside(T, m), go.find((x) => x.mark === m.mark).state)), `${say}: a moment that was being let go is neither there nor gone`)) return false; if (other.length === go.length) was++; else is++; } else if (!ok(!other.length, `${say}: a moment nobody kept`)) return false; return T;
    };
    for (let k = 1; k < 3000; k++) {
      D.load(start); D.at = k; let done = false, said = null; try { said = act(A.open(dir)); done = true; } catch (e) { if (e !== D.off) { ok(false, `${what} ended with an error of its own: ${e.stack}`); break; } } D.at = 0;
      if (done) { D.restart(rnd); const T = verify(`${what}, finished`); if (T && what === 'keep') ok([...T.moments.values()].some((m) => m.mark === said.moment.mark), 'what was said to be kept is there, even if the power goes off right after'); if (T && what !== 'return') { A.tidy(T); const c = A.check(T); ok(exact(dir) && !leftovers(dir).length && c.sound && c.whole, `${what}, finished: nothing superfluous, nothing missing: ${JSON.stringify(c.bad)}`); } break; }
      cuts++; work[what]++; where.add(`${what} ${D.last.replace(/[0-9a-f]{40}|\d{4}-\d\d-\d\d \d\d\.\d\d| \d{4} |[a-z]:.*[\\/]/gi, '')}`); D.restart(rnd); const T = verify(`${what}, power off after step ${k} (${D.last})`); if (!T) break;
      if (what === 'return') { const parent = path.dirname(F), names = fs.readdirSync(parent).filter((n) => n !== 'the folder'); ok(names.every((n) => /\.unfinished( \d+)?$/.test(n) || alike(plain(path.join(parent, n)), model[0].state)) && alike(plain(F), now), 'a cut off return is called unfinished, and nothing else was touched'); continue; }
      /* and it goes on from there: tidied up, or simply done again, sometimes cut off once more */
      if (k % 5 === 0) { D.at = 1 + rnd(12); try { A.tidy(A.open(dir)); D.at = 0; } catch (e) { if (e !== D.off) ok(false, `tidying up: ${e.stack}`); D.restart(rnd); if (!verify(`${what}, cut off again while tidying up`)) break; } }
      if (k % 2) { try { A.tidy(T); } catch (e) { ok(false, `tidying up: ${e.stack}`); break; } if (!verify(`${what}, tidied up`)) break; if (what !== 'mend') { const c = A.check(T); ok(exact(dir) && !leftovers(dir).length && c.sound && c.whole, `${what}, tidied up after step ${k}: ${leftovers(dir)} ${JSON.stringify(c.bad)}`); } }
      else if (what === 'keep') { const before = [...T.moments.values()].length; try { A.keep(T, F, { word: 'new' }); } catch (e) { ok(false, `keeping again: ${e.stack}`); break; } const L = A.momentsOf(T, F); ok(L.length > before && alike(inside(T, L.at(-1)), now) && model.every((m) => alike(inside(T, L.find((x) => x.mark === m.mark)), m.state)) && exact(dir) && !leftovers(dir).length, `kept again after step ${k}`); }
    }
  }
  console.log(`power: it went off ${cuts} times, once after every single thing done to the disk (${Object.entries(work).map(([n, c]) => `${c} while ${{ keep: 'keeping', 'let go': 'letting go', rest: 'resting', mend: 'mending', return: 'returning' }[n]}`).join(', ')}). Every finished moment was whole each time; what was being done was ${was} times not begun and ${is} times finished, never between. ${where.size} kinds of places`);
}

from(77); powerPart(memory(), Date.now() + (+process.env.LIMIT || 50) * 1000); finish();
