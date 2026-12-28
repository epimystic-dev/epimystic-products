/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Shows that a seed which was changed is not opened.
 *
 *   node seed/tests/changed.js
 *
 * It changes seeds in 3,796 ways and tries to unfold each one:
 *   1. the head byte of a larger seed: each of its bits, and every other level written in;
 *   2. the same seed: every bit of its first 12 and last 8 bytes, and of five bytes between;
 *   3. a small formed seed: every bit of every byte;
 *   4. a held seed: every bit of every byte;
 *   5. a small seed formed at each level, 1 to 9: every bit of the head byte;
 *   6. changes of more than one bit: the count of bytes written the long way, bytes added,
 *      bytes cut, the seed twice over, the check bytes of another seed.
 * A changed seed that opens is named, with whether it gave out the right data, and the run fails.
 *
 * Everything happens in memory; no file is written. It takes a few minutes at most.
 */
const { condense, unfold } = require('../seed.js');

// the same generators as roundtrip.js, so that every run tests the same bytes
function noise(n, seed) {
  const out = new Uint8Array(n);
  let x = (seed * 2654435761) >>> 0 || 1;
  for (let i = 0; i < n; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; out[i] = x & 255; }
  return out;
}
function text(n) {
  const words = ['reference', 'is', 'one', 'preference', 'without', 'delivery', 'the', 'gardener', 'gardening', 'gardened', 'lecture', 'greenhouse', 'not', 'invitation', 'and', 'breakfast', 'returns'];
  let s = '', x = 7;
  while (s.length < n) { x = (x * 1103515245 + 12345) >>> 0; s += words[(x >>> 16) % words.length] + ((x >>> 8) % 11 === 0 ? '.\n' : ' '); }
  return new Uint8Array(Buffer.from(s.slice(0, n)));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

let tried = 0, refused = 0;
const opened = [];
function attempt(label, bytes, data) {
  tried++;
  try {
    const out = unfold(bytes);
    opened.push(label + (same(out, data) ? '  (it gave out the right data)' : '  (it gave out WRONG data)'));
  } catch (e) { refused++; }
}
function part(name, fn) {
  const t0 = Date.now(), a = tried, r = refused;
  fn();
  console.log(`${name}: ${tried - a} changes, ${refused - r} refused, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
function everyBit(tag, seed, data, places) {
  for (const at of places) for (let bit = 0; bit < 8; bit++) {
    const t = Uint8Array.from(seed); t[at] ^= 1 << bit;
    attempt(`${tag}: byte ${at}, bit ${bit}, of ${seed.length}`, t, data);
  }
}
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
function countEnd(seed) { let p = 3; while (seed[p] >= 128) p++; return p; }   // where the last byte of the count stands
function longCount(seed, groups) {        // the same count of bytes, with empty groups added at its end
  const last = countEnd(seed), t = new Uint8Array(seed.length + groups);
  t.set(seed.subarray(0, last));
  t[last] = seed[last] | 128;
  for (let i = 1; i < groups; i++) t[last + i] = 128;
  t.set(seed.subarray(last + 1), last + groups + 1);
  return t;
}

const dL = text(30000), sL = condense(dL);             // a larger formed seed
const dS = text(300), sS = condense(dS);               // a small formed seed
const dH = noise(300, 5), sH = condense(dH);           // a held seed
console.log(`larger seed ${dL.length} -> ${sL.length} bytes; small seed ${dS.length} -> ${sS.length} bytes; held seed ${dH.length} -> ${sH.length} bytes`);
if (!same(unfold(sL), dL) || !same(unfold(sS), dS) || !same(unfold(sH), dH)) throw new Error('An unchanged seed did not unfold to its data.');
if ((sL[2] & 15) === 0 || (sS[2] & 15) === 0 || (sH[2] & 15) !== 0) throw new Error('The three seeds are not of the kinds this check expects.');

part('1. the head byte of the larger seed', () => {
  everyBit('larger', sL, dL, [2]);
  for (let level = 0; level < 16; level++) {
    if (level === (sL[2] & 15)) continue;
    const t = Uint8Array.from(sL); t[2] = (t[2] & 0xF0) | level;
    attempt(`larger: level ${level} written in`, t, dL);
  }
});
part('2. the larger seed, its ends and five bytes between', () => {
  const places = [...range(0, 2), ...range(3, 12), ...range(sL.length - 8, sL.length)];
  for (let at = 262; at < sL.length - 8; at += 499) places.push(at);
  everyBit('larger', sL, dL, places);
});
part('3. the small formed seed, every bit', () => everyBit('small', sS, dS, range(0, sS.length)));
part('4. the held seed, every bit', () => everyBit('held', sH, dH, range(0, sH.length)));
part('5. the head byte at every level', () => {
  for (let level = 1; level <= 9; level++) everyBit('level ' + level, condense(dS, { level }), dS, [2]);
});
part('6. changes of more than one bit', () => {
  for (const [tag, s, d] of [['larger', sL, dL], ['small', sS, dS], ['held', sH, dH]]) {
    attempt(`${tag}: count written with one empty group added`, longCount(s, 1), d);
    attempt(`${tag}: count written with two empty groups added`, longCount(s, 2), d);
    for (let k = 1; k <= 4; k++) { const t = new Uint8Array(s.length + k); t.set(s); attempt(`${tag}: ${k} empty byte(s) added at the end`, t, d); }
    { const t = new Uint8Array(s.length + 1); t.set(s, 1); attempt(`${tag}: an empty byte added at the front`, t, d); }
    for (let k = 1; k <= 8; k++) attempt(`${tag}: ${k} byte(s) cut from the end`, s.subarray(0, s.length - k), d);
    attempt(`${tag}: its first byte cut`, s.subarray(1), d);
    { const t = new Uint8Array(s.length * 2); t.set(s); t.set(s, s.length); attempt(`${tag}: the seed twice over`, t, d); }
  }
  { const t = Uint8Array.from(sS); t.set(sL.subarray(sL.length - 4), t.length - 4); attempt('small: the check bytes of another seed', t, dS); }
  { const t = Uint8Array.from(sH); t.set(sS.subarray(sS.length - 4), t.length - 4); attempt('held: the check bytes of another seed', t, dH); }
});

console.log(`\n${tried} changed seeds, ${refused} refused, ${opened.length} opened`);
if (opened.length) { for (const o of opened) console.log('OPENED: ' + o); process.exitCode = 1; }
