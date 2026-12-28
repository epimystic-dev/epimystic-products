/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The arithmetic of Mend.
 *
 * A file is cut into K blocks, and beside it lie the M blocks of its companion. A block is a row of numbers of 16 bits.
 * The blocks of the companion have the numbers 0 to M-1, the blocks of the file M to M+K-1, and the companion is made so
 * that at every place of the rows
 *
 *        the sum of  value(n) * n^t  over all blocks n  is zero,      for t = 0, 1, 2 ... M-1
 *
 * That is all of it: M sums that close. Each of them can give back one missing value. So any M missing blocks come back
 * from the others, wherever they lie, and one more than M does not. The numbers are the 65,536 values of a field: a sum is
 * an exclusive or, and a product is that of polynomials whose coefficients are bits.
 *
 * Done as it is written, every value of the file would be multiplied M times. The same companion comes out much sooner:
 *
 *   fold      M neighbouring values lie on one curve of degree below M. This finds the curve, in log2(M) rounds instead
 *             of M, much as the fast Fourier transform does it for waves. The curves of all groups are added up
 *   unfold    the way back: the values of a curve at M neighbouring numbers. The companion is the sum of all curves, seen
 *             at the numbers 0 to M-1
 *
 * DESIGN.md names who found this. tests/test.js checks it against the sums above, value by value.
 *
 * In memory 32 bytes hold 16 numbers: first their 16 low bytes, then their 16 high bytes. So a machine that turns over 16
 * bytes at once can multiply 16 numbers at once. The part that does it is written below as what a WebAssembly module is, a
 * row of bytes. Where it cannot run, the same is done in JavaScript, ten times slower.
 */
const POLY = 0x1100B, ORDER = 65535;                                 // x^16 + x^12 + x^3 + x + 1; every value but 0 is a power of 2
const EXP = new Uint16Array(2 * ORDER + 1), LOG = new Uint16Array(65536);
for (let i = 0, x = 1; i < ORDER; i++) { EXP[i] = EXP[i + ORDER] = x; LOG[x] = i; x <<= 1; if (x & 65536) x ^= POLY; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const div = (a, b) => { if (!b) throw new Error('nothing divides by zero'); return a ? EXP[LOG[a] + ORDER - LOG[b]] : 0; };

/* s(j, x) is the product of (x + a) over all a below 2^j. It adds up: s(j, x+y) = s(j, x) + s(j, y). So its values at the
   single bits are enough to know it everywhere. */
const BIT = [Array.from({ length: 16 }, (_, b) => 1 << b)];
for (let j = 0; j < 16; j++) BIT.push(BIT[j].map((v) => mul(v, v ^ BIT[j][j])));
const s = (j, x) => { let r = 0; for (let b = 0; x; b++, x >>= 1) if (x & 1) r ^= BIT[j][b]; return r; };
const turn = (j, x) => div(s(j, x), BIT[j][j]);                      // the factor of round j at number x
const LOW = [1]; for (let j = 0; j < 16; j++) LOW.push(mul(LOW[j], BIT[j][j]));      // the product of all a from 1 to 2^j - 1

/* ---- the module, byte by byte ---------------------------------------------------------------------- */

const u = (n) => { const o = []; do { o.push((n & 127) | (n > 127 ? 128 : 0)); n >>>= 7; } while (n); return o; };
const signed = (n) => { const o = []; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && b < 64) || (n === -1 && b > 63)) return [...o, b]; o.push(b | 128); } };
const list = (items) => [...u(items.length), ...items.flat()], part = (id, items) => { const b = list(items); return [id, ...u(b.length), ...b]; }, name = (t) => list([...t].map((c) => [c.charCodeAt(0)]));
const get = (i) => [0x20, i], set = (i) => [0x21, i], keep = (i) => [0x22, i], num = (n) => [0x41, ...signed(n)];
const PLUS = [0x6a], MINUS = [0x6b], TIMES = [0x6c], LEFT = [0x74], RIGHT = [0x76], LESS = [0x49], NONE = [0x45], loop = (...b) => [0x03, 0x40, ...b.flat(), 0x0b], again = [0x0d, 0], leave = (...b) => [0x02, 0x40, ...b.flat(), 0x0b], call = (f) => [0x10, f];
const load = (o) => [0xfd, 0x00, 4, ...u(o)], store = (o) => [0xfd, 0x0b, 4, ...u(o)], AND = [0xfd, 0x4e], XOR = [0xfd, 0x51], SHIFT = [0xfd, 0x8d, 0x01], FIFTEEN = [0xfd, 0x0c, ...Array(16).fill(15)];
const I32 = 0x7f, V128 = 0x7b;

/* relaxed: the newer form of the instruction that looks up 16 bytes at once. It does the same here and is quicker. */
function build(relaxed) {
  const LOOK = relaxed ? [0xfd, 0x80, 0x02] : [0xfd, 0x0e];
  const fn = (numbers, vectors, ...code) => { const b = [...list([...(numbers ? [[...u(numbers), I32]] : []), ...(vectors ? [[...u(vectors), V128]] : [])]), ...code.flat(), 0x0b]; return [...u(b.length), ...b]; };
  /* multiplying: each number is taken apart into four pieces of 4 bits, and each piece looks up its product in a table of 16 */
  const x = 0, y = 1, t = 2, n = 3, F = 6, T = (i) => 7 + i, xl = 15, xh = 16, yl = 17, yh = 18, a = 19, b = 20, c = 21, d = 22;
  const tables = [...FIFTEEN, ...set(F), ...Array.from({ length: 8 }, (_, i) => [...get(t), ...load(16 * i), ...set(T(i))]).flat()];
  const halves = (v, lo, hi) => [...get(v), ...get(F), ...AND, ...set(lo), ...get(v), ...num(4), ...SHIFT, ...get(F), ...AND, ...set(hi)], pieces = (l, h) => [...halves(l, a, b), ...halves(h, c, d)];
  const look = (k, p) => [...get(T(k)), ...get(p), ...LOOK], product = (k) => [...look(k, a), ...look(k + 1, b), ...XOR, ...look(k + 2, c), ...XOR, ...look(k + 3, d), ...XOR];
  const read = (p, l, h) => [...get(p), ...load(0), ...set(l), ...get(p), ...load(16), ...set(h)], write = (p, l, h) => [...get(p), ...get(l), ...store(0), ...get(p), ...get(h), ...store(16)];
  const onto = (v, w) => [...get(v), ...get(w), ...XOR, ...set(v)], plusProduct = [...get(xl), ...product(0), ...XOR, ...set(xl), ...get(xh), ...product(4), ...XOR, ...set(xh)];
  const on = (p) => [...get(p), ...num(32), ...PLUS, ...set(p)], more = [...on(x), ...on(y), ...get(n), ...num(32), ...MINUS, ...keep(n), ...again];
  const times = (...body) => fn(0, 17, tables, loop(...body, more));

  const FUNCTIONS = {
    /* one step of fold:    y += x, then x += t*y        and of unfold:    x += t*y, then y += x */
    ifly: times(read(x, xl, xh), read(y, yl, yh), onto(yl, xl), onto(yh, xh), write(y, yl, yh), pieces(yl, yh), plusProduct, write(x, xl, xh)),
    fly: times(read(x, xl, xh), read(y, yl, yh), pieces(yl, yh), plusProduct, write(x, xl, xh), onto(yl, xl), onto(yh, xh), write(y, yl, yh)),
    into: times(read(x, xl, xh), read(y, yl, yh), pieces(yl, yh), plusProduct, write(x, xl, xh)),                                     // x += t*y
    climb: times(read(x, xl, xh), pieces(xl, xh), read(y, xl, xh), plusProduct, write(x, xl, xh)),                                    // x = t*x + y
    times: times(read(y, yl, yh), pieces(yl, yh), get(x), product(0), store(0), get(x), product(4), store(16)),                       // x = t*y
    /* all rounds of a small group of 2^r strips of w bytes that lie one after the other: (at, w, r, first round, number, points) */
    up: rounds(true), down: rounds(false),
    /* strips from one stride to another: (to, step, from, step, how many, w) */
    move: strips((to, from) => [...get(to), ...get(from), ...load(0), ...store(0), ...get(to), ...get(from), ...load(16), ...store(16)]),
    add: strips((to, from) => [...get(to), ...get(to), ...load(0), ...get(from), ...load(0), ...XOR, ...store(0), ...get(to), ...get(to), ...load(16), ...get(from), ...load(16), ...XOR, ...store(16)]),
  };
  function rounds(up) {
    const at = 0, w = 1, r = 2, j = 3, number = 4, points = 5, far = 6, g = 7, end = 8, first = 9;
    const where = [...get(points), ...get(points), ...get(j), ...RIGHT, ...MINUS, ...get(number), ...get(g), ...get(first), ...LEFT, ...PLUS, ...get(j), ...num(1), ...PLUS, ...RIGHT, ...PLUS, ...num(7), ...LEFT];      // the table of this factor
    const group = [...get(at), ...get(g), ...get(w), ...TIMES, ...PLUS, ...get(at), ...get(g), ...get(far), ...PLUS, ...get(w), ...TIMES, ...PLUS, ...where, ...get(far), ...get(w), ...TIMES, ...num(0), ...num(0), ...call(up ? 0 : 1)];
    const groups = [...num(0), ...set(g), ...loop(group, get(g), get(far), num(1), LEFT, PLUS, keep(g), get(end), LESS, again)];
    return fn(4, 0, leave(get(r), NONE, again, get(j), set(first), num(1), get(r), LEFT, set(end), up
      ? [...num(1), ...set(far), ...loop(groups, get(j), num(1), PLUS, set(j), get(far), num(1), LEFT, keep(far), get(end), LESS, again)]
      : [...get(end), ...num(1), ...RIGHT, ...set(far), ...get(j), ...get(r), ...PLUS, ...num(1), ...MINUS, ...set(j), ...loop(groups, get(j), num(1), MINUS, set(j), get(far), num(1), RIGHT, keep(far), again)]));
  }
  function strips(one) {
    const to = 0, toStep = 1, from = 2, fromStep = 3, many = 4, w = 5, p = 6, q = 7, left = 8;
    return fn(3, 0, leave(get(many), NONE, again, loop(get(to), set(p), get(from), set(q), get(w), set(left), loop(one(p, q), on(p), on(q), get(left), num(32), MINUS, keep(left), again), get(to), get(toStep), PLUS, set(to), get(from), get(fromStep), PLUS, set(from), get(many), num(1), MINUS, keep(many), again)));
  }
  const names = Object.keys(FUNCTIONS);
  return { names, bytes: new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...part(1, [[0x60, ...list(Array(6).fill([I32])), 0]]),                                                    // every function takes six numbers and gives none
    ...part(2, [[...name('of'), ...name('memory'), 2, 3, ...u(1), ...u(65536)]]),                              // the memory is shared by all threads
    ...part(3, names.map(() => [0])), ...part(7, names.map((k, i) => [...name(k), 0, i])), ...part(10, Object.values(FUNCTIONS))]) };
}
const MODULE = (() => { for (const r of [true, false]) { try { const m = build(r); if (WebAssembly.validate(m.bytes)) return { module: new WebAssembly.Module(m.bytes), kind: r ? 'wasm, relaxed' : 'wasm' }; } catch { /* the next one, then */ } } return null; })();

/* The same functions without WebAssembly, for a machine that has none, and for the tests. */
function plain(B) {
  const each = (f) => (x, y, t, n) => { for (let o = 0; o < n; o += 32) for (let j = 0; j < 16; j++) f(x + o + j, y + o + j, t); };
  const val = (p) => B[p] | (B[p + 16] << 8), put = (p, v) => { B[p] = v; B[p + 16] = v >> 8; };
  const times = (t, v) => (B[t + (v & 15)] ^ B[t + 16 + ((v >> 4) & 15)] ^ B[t + 32 + ((v >> 8) & 15)] ^ B[t + 48 + (v >> 12)]) | ((B[t + 64 + (v & 15)] ^ B[t + 80 + ((v >> 4) & 15)] ^ B[t + 96 + ((v >> 8) & 15)] ^ B[t + 112 + (v >> 12)]) << 8);
  const f = {
    ifly: each((x, y, t) => { const v = val(y) ^ val(x); put(y, v); put(x, val(x) ^ times(t, v)); }), fly: each((x, y, t) => { const v = val(x) ^ times(t, val(y)); put(x, v); put(y, val(y) ^ v); }),
    into: each((x, y, t) => put(x, val(x) ^ times(t, val(y)))), climb: each((x, y, t) => put(x, times(t, val(x)) ^ val(y))), times: each((x, y, t) => put(x, times(t, val(y)))),
    move: (to, ts, from, fs, many, w) => { for (let i = 0; i < many; i++) B.copyWithin(to + i * ts, from + i * fs, from + i * fs + w); }, add: (to, ts, from, fs, many, w) => { for (let i = 0; i < many; i++) for (let k = 0; k < w; k++) B[to + i * ts + k] ^= B[from + i * fs + k]; },
  };
  const rounds = (step, order) => (at, w, r, j, number, points) => { for (const i of order(r)) { const far = 1 << i, k = j + i; for (let g = 0; g < 1 << r; g += 2 * far) step(at + g * w, at + (g + far) * w, 128 * (points - (points >>> k) + ((number + (g << j)) >>> (k + 1))), far * w); } };
  f.up = rounds(f.ifly, (r) => Array.from({ length: r }, (_, i) => i)); f.down = rounds(f.fly, (r) => Array.from({ length: r }, (_, i) => r - 1 - i)); return f;
}

/* ---- the loom: all of it over one shared memory ------------------------------------------------------ */

const WIDTH = 2048;                                                  // so many bytes of every block are worked on at a time; the strips of one group then stay in the near cache
class Loom {
  constructor(memory, slow = false) { this.memory = memory; this.B = new Uint8Array(memory.buffer); this.f = MODULE && !slow ? new WebAssembly.Instance(MODULE.module, { of: { memory } }).exports : plain(this.B); this.kind = MODULE && !slow ? MODULE.kind : 'javascript'; }
  /* the products of w with 0 to 15, each shifted by 0, 4, 8 and 12 bits: first their low bytes, then the high ones */
  table(at, w) { const B = this.B; for (let k = 0; k < 4; k++, at += 16) { B[at] = B[at + 64] = 0; for (let b = 1; b < 16; b <<= 1) { for (let i = 0; i < b; i++) { B[at + b + i] = B[at + i] ^ w; B[at + 64 + b + i] = B[at + 64 + i] ^ (w >> 8); } w <<= 1; if (w & 65536) w ^= POLY; } } }
  /* the tables for all rounds and all numbers below `points`, at the beginning of the memory: 128 bytes for each number */
  factors(rows, points) { for (let j = 0, at = 0; rows >> (j + 1); j++) for (let g = 0; g < points; g += 2 << j, at += 128) this.table(at, turn(j, g)); }
  /* job: { rows: M, height: bytes of a block that are here, points, from, to, number }. `o` is where in the blocks this strip begins, `own` is memory of this
     thread alone. here: only so many rows are there, the others are zero. first: nothing is in `to` yet to which the curve would have to be added. */
  fold({ rows, height, points, from, to, number, here = rows, first = false }, o, own) {
    const f = this.f, w = Math.min(WIDTH, height - o), m = Math.log2(rows), low = m >> 1, a = 1 << low, b = rows / a, Y = own + rows * w;
    for (let g = 0; g < rows; g += a) { const n = Math.max(0, Math.min(a, here - g)), X = own + g * w; f.move(X, w, from + g * height + o, height, n, w); if (n < a) this.B.fill(0, X + n * w, X + a * w); if (n) f.up(X, w, low, 0, number + g, points); }
    for (let i = 0; i < a; i++) { f.move(Y, w, own + i * w, a * w, b, w); f.up(Y, w, m - low, low, number, points); (first ? f.move : f.add)(to + i * height + o, a * height, Y, w, b, w); }
  }
  unfold({ rows, height, points, from, to, number }, o, own) {
    const f = this.f, w = Math.min(WIDTH, height - o), m = Math.log2(rows), low = m >> 1, a = 1 << low, b = rows / a, Y = own + rows * w;
    for (let i = 0; i < a; i++) { f.move(Y, w, from + i * height + o, a * height, b, w); f.down(Y, w, m - low, low, number, points); f.move(own + i * w, a * w, Y, w, b, w); }
    for (let g = 0; g < rows; g += a) { f.down(own + g * w, w, low, 0, number + g, points); f.move(to + g * height + o, height, own + g * w, w, a, w); }
  }
  static own(rows) { return rows * WIDTH + Math.ceil(Math.sqrt(2 * rows)) * WIDTH + 128; }      // what one thread needs for these two
}

/* What healing multiplies with. missing: the numbers of all missing blocks. With L(x) the product of (x + e) over them:
   what is lacking in the companion's sums, times L, is one curve; its value at a missing number, times the second factor, is the lost value. */
function weights(missing, rows) {
  const lost = Uint16Array.from(missing), m = Math.log2(rows), of = (x) => { let l = 0; for (let i = 0; i < lost.length; i++) if (lost[i] !== x) l += LOG[lost[i] ^ x]; return EXP[l % ORDER]; }, gone = new Set(missing), first = new Uint16Array(rows), last = new Map();
  for (let j = 0; j < rows; j++) if (!gone.has(j)) first[j] = of(j);
  for (const e of missing) if (e >= rows) last.set(e, div(LOW[m], mul(of(e), s(m, e))));
  return { first, last };
}

/* Places. k parts d0 ... d(k-1) are laid into any number of places, the place x (from 1) getting  d0 + d1*x + d2*x^2 + ...
   Any k places give the parts back. This finds the factors: part t = sum of  factor[t][i] * place(xs[i]). */
function back(xs) {
  const k = xs.length; let W = [1]; for (const x of xs) { const n = [...W, 0]; for (let i = 0; i < W.length; i++) n[i + 1] ^= mul(W[i], x); W = n; }      // the product of (z + x), highest power first
  const out = Array.from({ length: k }, () => new Uint16Array(k));
  xs.forEach((x, i) => { let q = 0, under = 1; for (const o of xs) if (o !== x) under = mul(under, x ^ o); for (let p = 0; p < k; p++) { q = mul(q, x) ^ W[p]; out[k - 1 - p][i] = div(q, under); } });
  return out;
}

module.exports = { Loom, WIDTH, weights, back, mul, div, turn, s, EXP, LOG, LOW, kind: MODULE ? MODULE.kind : 'javascript' };
