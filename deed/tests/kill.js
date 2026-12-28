/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict'; // part of test.js: kills Deed at a chosen step
/* Loaded before Deed in the tests of the real disk (node -r tests/kill.js deed.js ...). It counts every step that changes the disk and kills this process, as
   hard as Windows can, after the one named in KILL_AT. Deed itself knows nothing of it. */
const fs = require('fs'), at = +process.env.KILL_AT || 0, say = fs.writeSync; let n = 0; delete process.env.KILL_AT;
const end = () => { say(2, 'KILLED'); process.kill(process.pid, 'SIGKILL'); }, step = () => { if (++n === at) end(); };
for (const f of ['renameSync', 'mkdirSync', 'rmdirSync', 'unlinkSync', 'writeSync', 'fsyncSync', 'chmodSync', 'symlinkSync', 'ftruncateSync']) { const was = fs[f]; fs[f] = (...a) => { const r = was.apply(fs, a); step(); return r; }; }
{ const was = fs.openSync; fs.openSync = (p, flags, ...a) => { const r = was.call(fs, p, flags, ...a); if (flags && flags !== 'r' && flags !== 'r+' && typeof flags === 'string') step(); return r; }; }
{ const was = fs.promises.copyFile; fs.promises.copyFile = (...a) => { const p = was.apply(fs.promises, a); if (++n === at) end(); return p; }; }
process.on('exit', () => { if (process.env.KILL_COUNT) fs.appendFileSync(process.env.KILL_COUNT, n + '\n'); });
