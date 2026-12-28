/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* How hard is each of the first hundred worlds? A measurement, part of what the README tells, and no test.   node tests/way.js     Kept in results/way.json

   A player made of a program, who thinks as people mostly do: it believes the simplest law of the dust that fits everything
   seen, lays a row on which this idea and the next simplest one part, and gives the idea up when the world says otherwise.
   Counted are the rows until the idea is right. Three games for each world, the middle one counts. What is simple is judged by
   a rule made for this (look in innate.js); a person may find other laws simple. */
'use strict';
const fs = require('fs'), path = require('path'), I = require('../source/innate.js'), N = I.inside, rows = [], from = Date.now();
for (let n = 1; n <= 100; n++) {
  const w = I.world(n), probe = N.probesOf(w.depth), truth = probe.map(w.holds), games = [];
  for (let game = 0; game < 3; game++) {
    const c = I.luck(`way ${n} ${game}`), p = I.possible(w), row = (most) => Array.from({ length: 1 + c.below(most) }, () => c.pick(w.stones));
    const ideas = Array.from({ length: p.total }, (_, i) => [N.look(p.lawAt(i)) + c.below(1000) / 1001, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);        // equally simple ones in another order for each game
    let at = 0, laid = 0; const lay = (r) => { laid++; p.see(r, w.holds(r)); }, right = (i) => { const f = I.testOf(p.lawAt(i)); return probe.every((r, k) => f(r) === truth[k]); }; lay(row(4));
    for (;;) {
      while (!p.alive[ideas[at]]) at++; if (right(ideas[at])) break; let next = at + 1; while (!p.alive[ideas[next]]) next++;
      const f = I.testOf(p.lawAt(ideas[at])), g = I.testOf(p.lawAt(ideas[next])); let r = null; for (let k = 0; k < 80 && !r; k++) { const x = row(6); if (f(x) !== g(x)) r = x; } lay(r || row(7));
    }
    games.push(laid);
  }
  rows.push(games.sort((a, b) => a - b)[1]);
}
const part = (a, b) => rows.slice(a - 1, b), mid = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], say = (l) => ({ least: Math.min(...l), middle: mid(l), most: Math.max(...l) });
const kept = { rows, parts: { '1 to 5': say(part(1, 5)), '6 to 12': say(part(6, 12)), '13 to 24': say(part(13, 24)), '25 to 50': say(part(25, 50)), '51 to 75': say(part(51, 75)), '76 to 100': say(part(76, 100)) } };
fs.mkdirSync(path.join(__dirname, '..', 'results'), { recursive: true }); fs.writeFileSync(path.join(__dirname, '..', 'results', 'way.json'), JSON.stringify(kept) + '\n');
for (const k in kept.parts) console.log(`worlds ${k.padEnd(9)} ${kept.parts[k].least} to ${kept.parts[k].most} rows, ${kept.parts[k].middle} in the middle`); console.log(rows.join(' ')); console.log(Math.round((Date.now() - from) / 1000) + ' seconds');
