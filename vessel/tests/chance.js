/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* What chance looks like, and how unlikely a result is: shared by the attack
   batteries.  Nothing here is part of the cipher. */
'use strict';
const crypto = require('crypto');

const W = 21, BITS = 672;
const ALARM = 1e-6;                       // a result this unlikely by chance counts as a detection

const pool = new Uint32Array(1 << 16);
let poolAt = pool.length;
function fresh(a) {
  for (let i = 0; i < a.length; i++) {
    if (poolAt === pool.length) { crypto.randomFillSync(pool); poolAt = 0; }
    a[i] = pool[poolAt++];
  }
  return a;
}

/* erfc(x): how likely a value from a bell curve is to lie more than x * sqrt(2)
   standard deviations from the middle, on either side.  Near the middle it is
   one minus a series.  Further out hardly anything of that one would be left,
   so there a continued fraction is worked out, from its far end. */
function erfc(x) {
  if (x < 0) return 2 - erfc(-x);
  const bell = Math.exp(-x * x) / Math.sqrt(Math.PI);
  if (x < 2) {
    let sum = 0;
    for (let term = x, n = 1; sum + term !== sum; n++) { sum += term; term *= 2 * x * x / (2 * n + 1); }
    return 1 - 2 * bell * sum;
  }
  let rest = 0;
  for (let n = 100; n > 0; n--) rest = n / 2 / (x + rest);
  return bell / (x + rest);
}
const pOfZ = (z) => erfc(Math.abs(z) / Math.SQRT2);                 // two-sided
function pOfChi(x, k) {                                             // two-sided, large k (Wilson and Hilferty, 1931)
  const z = (Math.cbrt(x / k) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k));
  return pOfZ(z);
}
const many = (p, n) => Math.min(1, p * n);                          // the best of n tries
const pop8 = new Uint8Array(256);
for (let i = 1; i < 256; i++) pop8[i] = pop8[i >> 1] + (i & 1);
function pop32(x) {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function rank32(rows, at) {
  const m = rows.slice(at, at + 32);
  let rank = 0;
  for (let bit = 31; bit >= 0 && rank < 32; bit--) {
    let piv = -1;
    for (let i = rank; i < 32; i++) if ((m[i] >>> bit) & 1) { piv = i; break; }
    if (piv < 0) continue;
    const t = m[piv]; m[piv] = m[rank]; m[rank] = t;
    for (let i = 0; i < 32; i++) if (i !== rank && ((m[i] >>> bit) & 1)) m[i] ^= t;
    rank++;
  }
  return rank;
}

function streamTests(u32) {
  const u8 = new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength), nBits = u8.length * 8, out = {};
  // ones and zeros in balance
  let ones = 0;
  const byteCount = new Float64Array(256);
  for (let i = 0; i < u8.length; i++) { ones += pop8[u8[i]]; byteCount[u8[i]]++; }
  out['balance of ones'] = pOfZ((2 * ones - nBits) / Math.sqrt(nBits));
  // every byte value equally common
  let chi = 0, e = u8.length / 256;
  for (let i = 0; i < 256; i++) chi += (byteCount[i] - e) ** 2 / e;
  out['byte values'] = pOfChi(chi, 255);
  // every pair of bytes equally common
  const u16 = new Uint16Array(u32.buffer, u32.byteOffset, u32.byteLength >> 1), pairCount = new Uint32Array(65536);
  for (let i = 0; i < u16.length; i++) pairCount[u16[i]]++;
  chi = 0; e = u16.length / 65536;
  for (let i = 0; i < 65536; i++) chi += (pairCount[i] - e) ** 2 / e;
  out['byte pairs'] = pOfChi(chi, 65535);
  // runs
  let turns = 0;
  for (let i = 0; i < u32.length; i++) {
    const x = u32[i];
    turns += pop32((x ^ (x >>> 1)) & 0x7fffffff);
    if (i + 1 < u32.length) turns += ((x >>> 31) ^ u32[i + 1]) & 1;
  }
  const pi = ones / nBits;
  out['runs'] = erfc(Math.abs(turns + 1 - 2 * nBits * pi * (1 - pi)) / (2 * Math.sqrt(2 * nBits) * pi * (1 - pi)));
  // balance inside every 128 bits
  chi = 0;
  const groups = u32.length >> 2;
  for (let g = 0; g < groups; g++) {
    const c = pop32(u32[4 * g]) + pop32(u32[4 * g + 1]) + pop32(u32[4 * g + 2]) + pop32(u32[4 * g + 3]);
    chi += (c - 64) ** 2 / 32;
  }
  out['balance in small blocks'] = pOfChi(chi, groups);
  // a bit against the bit some distance on
  let worst = 1;
  const lags = [1, 2, 3, 5, 8, 16, 32, 64, 224, 448, 672, 673];
  for (const lag of lags) {
    const q = lag >> 5, rem = lag & 31, n = u32.length - q - 1;
    let agree = 0;
    for (let i = 0; i < n; i++) {
      const far = rem ? (u32[i + q] >>> rem) | (u32[i + q + 1] << (32 - rem)) : u32[i + q];
      agree += 32 - pop32(u32[i] ^ far);
    }
    worst = Math.min(worst, pOfZ((2 * agree - 32 * n) / Math.sqrt(32 * n)));
  }
  out['a bit against a later bit'] = many(worst, lags.length);
  // rank of 32 x 32 squares
  const squares = Math.min(20000, Math.floor(u32.length / 32)), seen = [0, 0, 0];
  for (let i = 0; i < squares; i++) { const rk = rank32(u32, i * 32); seen[rk === 32 ? 0 : rk === 31 ? 1 : 2]++; }
  const expect = [0.2887880951, 0.5775761902, 0.1336357147];
  chi = 0;
  for (let i = 0; i < 3; i++) chi += (seen[i] - expect[i] * squares) ** 2 / (expect[i] * squares);
  out['rank of squares'] = Math.exp(-chi / 2);
  // repeated 32-bit values
  const win = 1 << 18, wins = Math.min(32, Math.floor(u32.length / win));
  let repeats = 0;
  for (let k = 0; k < wins; k++) {
    const part = u32.slice(k * win, (k + 1) * win).sort();
    for (let i = 1; i < win; i++) if (part[i] === part[i - 1]) repeats++;
  }
  const lambda = wins * (win * (win - 1) / 2) / 4294967296;
  out['repeated values'] = wins ? pOfZ((repeats - lambda) / Math.sqrt(lambda)) : 1;
  // every position in the cells in balance, and every position between neighbouring inputs
  const blocks = Math.floor(u32.length / W), posOnes = new Uint32Array(BITS), posDiff = new Uint32Array(BITS);
  for (let b = 0; b < blocks; b++) {
    for (let k = 0; k < W; k++) {
      let d = u32[b * W + k];
      while (d) { const low = d & -d; posOnes[k * 32 + 31 - Math.clz32(low)]++; d ^= low; }
      if (b) {
        d = u32[b * W + k] ^ u32[(b - 1) * W + k];
        while (d) { const low = d & -d; posDiff[k * 32 + 31 - Math.clz32(low)]++; d ^= low; }
      }
    }
  }
  let z1 = 0, z2 = 0;
  for (let k = 0; k < BITS; k++) {
    z1 = Math.max(z1, Math.abs(2 * posOnes[k] - blocks) / Math.sqrt(blocks));
    z2 = Math.max(z2, Math.abs(2 * posDiff[k] - (blocks - 1)) / Math.sqrt(blocks - 1));
  }
  out['each position in balance'] = many(pOfZ(z1), BITS);
  out['neighbouring inputs unrelated'] = many(pOfZ(z2), BITS);
  return out;
}

module.exports = { W, BITS, ALARM, fresh, erfc, pOfZ, pOfChi, many, pop8, pop32, streamTests };
