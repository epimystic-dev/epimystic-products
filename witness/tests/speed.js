/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of the paper and no test: how long things take, each several times with the best one named.   node tests/speed.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), D = require('../lib/desk.js'), C = D.C, I = C.inside, top = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-speed-')), now = () => Number(process.hrtime.bigint()) / 1e6;
const best = async (n, f) => { let b = Infinity; for (let i = 0; i < n; i++) { const t = now(); await f(i); b = Math.min(b, now() - t); } return b; };
const large = (n) => { const b = [C.utf8(C.FIRST + '\n')]; let before = I.NOTHING; for (let i = 1; i <= n; i++) { const w = C.utf8(`\n${i}  note  ${C.stamp()}\n   | entry number ${i}, with a few words in it\n   chance: kimuba dosovi lirana pukado famiru\n`); before = I.link(before, w); b.push(w, C.utf8(`closed ${C.hex(before)}\n`)); } return Buffer.concat(b.map((x) => Buffer.from(x))); };
(async () => {
  console.log(`one try for the eight words: ${((await best(9, (i) => I.slow(C.sha(Uint8Array.of(i)), I.ROUNDS))) / 1000).toFixed(2)} seconds (best of 9)`);
  for (const n of [1000, 10000]) { const b = large(n), f = path.join(top, n + '.txt'); fs.writeFileSync(f, b); const check = await best(5, () => { if (!C.read(new Uint8Array(b)).whole) throw new Error('broken'); }), add = await best(5, () => D.write(f, 'note', C.say('one more'))); console.log(`a record of ${n.toLocaleString('en')} entries (${(b.length / 1e6).toFixed(1)} MB): checked in ${(check / 1000).toFixed(2)} seconds, one more entry written and pressed to the disk in ${(add / 1000).toFixed(2)} seconds (best of 5)`); }
  const f = path.join(top, 'act.txt'); D.write(f, 'begun', C.say('speed')); const command = [process.execPath, '-e', '0'], alone = await best(7, () => D.inside.run(D.inside.plan(command, top), top, { quiet: true })), act = await best(7, () => D.act(f, { words: 'nothing', checks: [['exit', '0']], command, folder: top, quiet: true })); console.log(`an act around a command that does nothing takes ${((act - alone) / 1000).toFixed(2)} seconds more than the command alone (best of 7 each)`);
  fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
})();
