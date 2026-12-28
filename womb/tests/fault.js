/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of test.js: a file system that fails when it is told to. */
'use strict';
/*
 * fault(n, kind, f) runs f. Every call in it that changes something on the disk is counted, and at the n-th
 *   cut      the power goes off before it. From then on nothing works any more, and what was written but not yet pressed to the disk is lost:
 *            there are only zeros in its place, as on a real drive
 *   half     the power goes off while this file is half written
 *   kill     the program is killed, really
 *   full     the drive is full: from here on nothing can be written, but still be renamed or removed
 *   EIO ...  only this one call fails, with this code; n may then be a list of calls
 * n may also be a function of the name of the call and what it is given, which says when it is time.
 * It gives { value or error, off: whether the power went off, hit: the name of the n-th call, or null if there were fewer }.
 */
const fs = require('fs'), memory = require('./memory.js'), WRITES = ['renameSync', 'mkdirSync', 'rmdirSync', 'copyFileSync', 'openSync', 'writeFileSync', 'fsyncSync', 'rmSync', 'chmodSync'], ROOM = ['copyFileSync', 'writeFileSync', 'mkdirSync', 'openSync'];
module.exports = function fault(n, kind, f) {
  const real = Object.fromEntries(Object.keys(fs).filter((k) => /Sync$/.test(k)).map((k) => [k, fs[k]]));      // the real drive, or the one in memory
  let count = 0, off = false, hit = null; const wet = new Set(), name = new Map(), OFF = new Error('the power is off'), no = (code) => Object.assign(new Error(`${code}: made to fail`), { code });
  const dark = (m, a) => {
    off = true; if (kind === 'kill') process.kill(process.pid, 'SIGKILL'); if (kind === 'half' && m === 'copyFileSync') { const b = real.readFileSync(a[0]); real.writeFileSync(a[1], b.subarray(0, b.length >> 1)); wet.add(a[1]); } if (kind === 'half' && m === 'writeFileSync') real.writeFileSync(a[0], a[1].slice(0, a[1].length >> 1));
    for (const p of wet) { try { if (memory.active()) memory.blank(p); else real.writeFileSync(p, Buffer.alloc(real.statSync(p).size)); } catch { /* it was moved or removed */ } } throw OFF; };
  for (const m of Object.keys(real)) if (m !== 'closeSync') fs[m] = (...a) => {
    if (off) throw OFF; if (WRITES.includes(m) && !(m === 'openSync' && (a[1] === undefined || a[1] === 'r' || typeof a[1] === 'number'))) { count++; if (typeof n === 'function' ? !hit && n(m, a) : count === n || n.includes?.(count)) { hit = m; if (['cut', 'half', 'kill'].includes(kind)) dark(m, a); if (kind !== 'full') throw no(kind); } if (kind === 'full' && count >= n && ROOM.includes(m)) throw no('ENOSPC'); }
    const r = real[m](...a); if (m === 'copyFileSync') wet.add(a[1]); if (m === 'openSync') { name.set(r, a[0]); if (a[1] === 'w') wet.add(a[0]); } if (m === 'fsyncSync') wet.delete(name.get(a[0])); if (m === 'renameSync' && wet.delete(a[0])) wet.add(a[1]); return r; };
  try { return { value: f(), off, hit }; } catch (error) { return { error, off, hit }; } finally { Object.assign(fs, real); }
};
