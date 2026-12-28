/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict'; // part of test.js: a program for a deed to run
/* A program for the tests on the real disk. What it does stands in a file, under its number:  prog 7  does what programs.json says for 7. */
const fs = require('fs'), path = require('path'), list = process.env.DEED_PROGRAMS, P = JSON.parse(fs.readFileSync(list, 'utf8'))[+process.argv[2]];
const patient = (f) => { for (let i = 0; ; i++) { try { return f(); } catch (e) { if (i > 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * 2 ** i); } } };
const act = { write: (p, b) => fs.writeFileSync(p, Buffer.from(b, 'base64')), out: (p) => patient(() => (fs.lstatSync(p).isSymbolicLink() ? fs.unlinkSync(p) : fs.rmSync(p, { recursive: true }))), 'out?': (p) => patient(() => fs.rmSync(p, { recursive: true, force: true })), move: (a, b) => patient(() => fs.renameSync(a, b)), folder: (p) => fs.mkdirSync(p) };
const half = P.code ? Math.ceil(P.steps.length / 2) : P.steps.length; if (P.says) console.log(P.says); if (P.send) fs.appendFileSync(path.join(path.dirname(list), 'sent.txt'), process.argv[2] + '\n'); for (const [w, ...x] of P.steps.slice(0, half)) act[w](...x); process.exitCode = P.code;
