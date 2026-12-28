/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';                                                            /* part of page.mjs and test.js */
/*
 * Stands in the place of the real computer, so that the command line and the page can be tested on something that is known.
 * cease.js takes it when CEASE_MADE_UP names it. It is the computer of the example. The file named by CEASE_STAND holds, line by line, what has
 * been done to it so far: install, remove, revive, noise (parts of Windows come and go), or the key of a thing that somebody has ended.
 * Before each look the new lines are done. A file beside it that ends in .hidden lets the second look see a program that the first one missed.
 */
const fs = require('fs'), X = require('../lib/example.js')(); let done = 0, noise = 0;
const L = () => { try { return fs.readFileSync(process.env.CEASE_STAND, 'utf8').split('\n').filter(Boolean); } catch { return []; } };
module.exports = {
  look: async (tell) => { const l = L(); for (; done < l.length; done++) if (l[done] === 'noise') noise++; else if (['install', 'remove', 'revive'].includes(l[done])) X[l[done]](); else X.end(l[done]); const r = await X.look(tell); for (let i = 0; i < noise; i++) r.sources.running.rows.push([90000 + 4 * i, 4, 'dllhost.exe', '', '', Date.now() - 1000]); return r; },
  sizes: (p) => X.sizes(p), second: (names) => (fs.existsSync(process.env.CEASE_STAND + '.hidden') ? names.slice(0, 1) : []),
};
