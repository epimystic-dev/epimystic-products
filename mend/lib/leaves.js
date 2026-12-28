/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Leaves. A companion and a piece are both a row of leaves, all of the same length, and each leaf can stand for itself: it
 * begins with letters by which it can be found again, carries the SHA-256 of all that follows, and says to what it belongs and
 * which one it is. So a leaf is either whole or it does not count, and it is found even where bytes were lost before it.
 */
const { sha } = require('./crew.js'), { HELD } = require('./files.js'), { up } = require('./work.js');

const HEAD = 96, MOST = 65536, power = (n) => n > 0 && !(n & (n - 1));
const leafSize = (B, S) => { const n = HEAD + B + S; return n >= 65536 ? up(n, 4096) : n; };      // large leaves end where a sector of the disk ends
/* The nine numbers in the head, and whether they can be true. */
const FORMS = {
  companion: { sign: Buffer.from('MENDleaf'), of: ([number, M, K, B, k, S, Q, L, version]) => (version === 1 && power(M) && M + K <= MOST && B && B % 32 === 0 && S % 32 === 0 && k && k <= M && Q <= k * S && L === leafSize(B, S) ? { number, many: M, step: L, M, K, B, k, S, Q, L, P: M - k } : null) },
  piece: { sign: Buffer.from('MENDpart'), of: ([number, R, x, n, k, B, Q, zero, version]) => (version === 1 && !zero && R && R <= 1 << 22 && x && k && k <= n && B && B % 32 === 0 && Q <= R * k * B ? { number, many: R, step: HEAD + B, R, x, n, k, B, Q } : null) },
};
const likeness = (b) => b.toString('latin1', 40, 56) + b.toString('latin1', 60, HEAD);      // what all leaves of one companion, or of one piece, have in common

/* Writes the head of a leaf that lies at `at` in memory. The seal comes last, when everything else is there. */
function begin(b, at, form, id, numbers) { b.fill(0, at, at + HEAD); form.sign.copy(b, at); id.copy(b, at + 40); numbers.forEach((v, f) => b.writeUInt32LE(v, at + 56 + 4 * f)); }
function seal(w, L, own, at, step, many, room) { w.crew.run([['digests', { at: at + 40, step, size: step - 40, many, out: room }]], own); for (let a = 0; a < many; a++) L.B.copyWithin(at + a * step + 8, room + a * 32, room + a * 32 + 32); }

/* The head of a leaf, if one can be at this place of the file. */
function head(disk, p, at, size, form) {
  if (at + HEAD > size) return null; const b = Buffer.alloc(HEAD); disk.read(p, b, at); if (!b.subarray(0, 8).equals(form.sign)) return null;
  const h = form.of(Array.from({ length: 9 }, (_, f) => b.readUInt32LE(56 + 4 * f))); return h && h.number < h.many && at + h.step <= size ? { ...h, at, seal: b.subarray(8, 40), id: b.subarray(40, 56), like: likeness(b) } : null;
}
/* When another program holds the file, or when it is just being renamed, nothing is known of what is in it. That is no damage. */
const known = (e) => { if (e && (HELD.has(e.code) || e.code === 'ENOENT')) throw e; };
const whole = (disk, p, h) => { const b = Buffer.allocUnsafe(h.step - 40); disk.read(p, b, h.at + 40); return sha(b).equals(h.seal); };
/* every place where the letters stand with which a leaf begins */
function* signs(disk, p, from, to, { sign }) {
  const b = Buffer.allocUnsafe(Math.min(1 << 22, Math.max(64, to - from)));
  for (let at = from; at < to; at += b.length - 7) { const v = b.subarray(0, Math.min(b.length, to - at)); try { disk.read(p, v, at); } catch { v.fill(0); } for (let i = v.indexOf(sign); i >= 0; i = v.indexOf(sign, i + 1)) yield at + i; if (at + v.length >= to) return; }
}

/* All leaves of a file that belong together. One whole leaf says how all others are. If the file holds leaves of several kinds, because
   one was once written over another, each kind is given, one after the other. few: no more of them than it takes to read the record. */
function* kinds(w, p, first, form, few = false) {
  const { disk } = w, size = disk.size(p), tried = new Set();
  for (const at of (function* () { yield first; yield* signs(disk, p, 0, size, form); })()) {
    let h = null; try { h = head(disk, p, at, size, form); if (h && (tried.has(h.like) || !whole(disk, p, h))) h = null; } catch (e) { known(e); h = null; }
    if (h) { tried.add(h.like); yield { ...h, path: p, size, ...gather(w, p, first, h, size, form, few) }; }
  }
}
/* First each leaf at its own place; then, in the gaps, those that have moved because something was lost or put in before them. */
function gather(w, p, first, h, size, form, few) {
  const { disk } = w, { many: all, step } = h, n = Math.max(1, Math.min(few ? h.k : all, Math.floor((8 << 20) / step))), seals = n * step, L = w.crew.room(seals + n * 32), found = new Map(), damaged = [], good = [], enough = () => few && found.size >= h.k;
  for (let i = 0; i < all && !enough(); i += n) {
    const many = Math.min(n, all - i), at = first + i * step, there = new Array(many).fill(false), part = (a) => L.bytes.subarray(a * step, (a + 1) * step);
    const get = (a, b) => { if (at + b * step > size) throw null; disk.read(p, L.bytes.subarray(a * step, b * step), at + a * step); };
    try { get(0, many); there.fill(true); } catch { for (let a = 0; a < many; a++) try { get(a, a + 1); there[a] = true; } catch (e) { known(e); part(a).fill(0); } }
    w.crew.run([['digests', { at: 40, step, size: step - 40, many, out: seals }]], { at: 0, size: 0 }); w.went(many * step);
    for (let a = 0; a < many; a++) { const b = part(a); if (there[a] && b.subarray(0, 8).equals(form.sign) && likeness(b) === h.like && b.readUInt32LE(56) === i + a && b.subarray(8, 40).equals(L.bytes.subarray(seals + a * 32, seals + a * 32 + 32))) { found.set(i + a, at + a * step); good.push(at + a * step); } else damaged.push(i + a); }
  }
  let from = 0; if (damaged.length && !enough()) for (const g of [...good, size]) { if (g - from >= step) for (const at of signs(disk, p, from, g, form)) try { const x = head(disk, p, at, size, form); if (x && x.like === h.like && !found.has(x.number) && whole(disk, p, x)) found.set(x.number, at); } catch { /* the disk does not give this one */ } from = g + step; }
  return { found, damaged, extra: size - (first + all * step) };
}

module.exports = { HEAD, MOST, FORMS, leafSize, begin, seal, head, whole, signs, kinds };
