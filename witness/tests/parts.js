/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of the tests: runs the parts of a test file side by side, three at a time, each as a program of its own, and says what they said, in their order */
'use strict';
const { spawn } = require('child_process');
module.exports = async function sideBySide(file, names, most = 3) {
  const left = names.slice(), said = {}, run = (n) => new Promise((done) => { const c = spawn(process.execPath, [file, n], { stdio: ['ignore', 'pipe', 'pipe'] }); let s = ''; for (const k of [c.stdout, c.stderr]) { k.setEncoding('utf8'); k.on('data', (d) => { s += d; }); } c.on('close', (code) => done({ code, s: s.trim() })); });
  await Promise.all(Array.from({ length: most }, async () => { for (let n; (n = left.shift());) said[n] = await run(n); }));
  let good = 0, bad = 0; for (const n of names) { const l = said[n].s.split('\n'), m = /^([\d,]+) checks, all held$/.exec(l.at(-1)); if (said[n].code === 0 && m) { good += +m[1].replace(/,/g, ''); l.pop(); } else bad++; console.log(l.join('\n').trim()); }
  console.log(bad ? `\n${bad} of ${names.length} parts FAILED` : `\n${good.toLocaleString('en')} checks, all held`); process.exitCode = bad ? 1 : 0;
};
