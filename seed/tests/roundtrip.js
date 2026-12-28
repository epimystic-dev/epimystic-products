/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Shows that Seed does what it says: whatever is condensed unfolds to exactly the same bytes, a seed is never more
 * than a few bytes longer than its data, and a seed that was changed, cut or made in another form is refused.
 *
 *   node seed/tests/roundtrip.js            the built-in cases
 *   node seed/tests/roundtrip.js <folder>   the built-in cases, then every file in the folder
 *
 * Everything happens in memory; no file is written. It takes a few minutes at most.
 */
const fs = require('fs');
const path = require('path');
const { condense, unfold, FORM } = require('../seed.js');

let passed = 0, failed = 0;
const fails = [];
function check(name, ok, detail) {
  if (ok) passed++; else { failed++; fails.push(name + (detail ? ': ' + detail : '')); }
}
function same(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
// a small generator (xorshift32 by George Marsaglia), so that every run tests the same bytes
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
const OVERHEAD = 16;                      // a seed may exceed its data by no more than this

function roundTrip(name, data, level) {
  let seed, back;
  try { seed = condense(data, { level: level || 7 }); } catch (e) { check(name + ' (condense)', false, String(e.message)); return null; }
  try { back = unfold(seed); } catch (e) { check(name + ' (unfold)', false, String(e.message)); return null; }
  check(name + ': unfolds to exactly the same bytes', same(back, data), `${data.length} bytes in, ${back.length} out`);
  check(name + ': seed is at most a few bytes longer than its data', seed.length <= data.length + OVERHEAD, `${data.length} -> ${seed.length}`);
  return seed;
}

const t0 = Date.now();

// 1. the smallest things
roundTrip('nothing at all', new Uint8Array(0));
for (const v of [0, 1, 65, 127, 128, 255]) roundTrip('one byte (' + v + ')', new Uint8Array([v]));
for (let n = 2; n <= 40; n++) roundTrip('noise of ' + n, noise(n, n));
for (let n = 2; n <= 40; n += 3) roundTrip('text of ' + n, text(n));

// 2. always the same byte, and noise without any pattern
for (const n of [1, 7, 8, 9, 100, 4096, 100000, 1000000]) roundTrip(n + ' zeros', new Uint8Array(n));
roundTrip('100000 of 255', new Uint8Array(100000).fill(255));
roundTrip('alternating', Uint8Array.from({ length: 50000 }, (_, i) => (i & 1) ? 0xAA : 0x55));
roundTrip('every byte in turn', Uint8Array.from({ length: 65536 }, (_, i) => i & 255));
for (const n of [100, 1000, 65537, 300000]) {
  const d = noise(n, n + 1);
  const s = roundTrip('noise of ' + n, d);
  if (s) check('noise of ' + n + ': held as it is', (s[2] & 15) === 0, 'head ' + s[2]);
}

// 3. data with a pattern
roundTrip('text 200000', text(200000));
{
  const block = noise(30000, 99), d = new Uint8Array(300000);
  for (let i = 0; i < 10; i++) d.set(block, i * 30000);
  const s = roundTrip('one block of noise ten times', d);
  if (s) check('one block of noise ten times: the nine returns cost almost nothing', s.length < 31500, 'seed ' + s.length);
}
{
  // rows, each much like the row above it
  const w = 300, rows = 400, d = new Uint8Array(w * rows), base = noise(w, 5);
  for (let r = 0; r < rows; r++) for (let c = 0; c < w; c++) d[r * w + c] = (base[c] + ((r * (c % 7)) >> 2)) & 255;
  roundTrip('rows like the row above', d);
}
{
  const a = text(50000), b = noise(20000, 3), c = new Uint8Array(30000), d = new Uint8Array(100000);
  d.set(a, 0); d.set(b, 50000); d.set(c, 70000);
  roundTrip('text, then noise, then zeros', d);
}

// 4. every level
for (let level = 1; level <= 9; level++) roundTrip('level ' + level, text(20000), level);

// 5. the same thing twice gives the same seed
{
  const d = text(60000);
  check('the same data gives the same seed', same(condense(d), condense(d)));
}

// 6. a seed that was changed, cut, or put together from something else does not open
function refuses(name, bytes) {
  let opened = false;
  try { unfold(bytes); opened = true; } catch (e) { /* refused, as it should be */ }
  check(name + ': refused', !opened);
}
function countEnd(seed) { let p = 3; while (seed[p] >= 128) p++; return p; }   // where the last byte of the count stands
function longCount(seed, groups) {        // the same count of bytes, with empty groups added at its end
  const last = countEnd(seed), t = new Uint8Array(seed.length + groups);
  t.set(seed.subarray(0, last));
  t[last] = seed[last] | 128;
  for (let i = 1; i < groups; i++) t[last + i] = 128;
  t.set(seed.subarray(last + 1), last + groups + 1);
  return t;
}
function withCount(seed, n) {             // the same seed, claiming another count of bytes
  const last = countEnd(seed), c = [];
  for (let v = n; ;) { if (v >= 128) { c.push((v % 128) | 128); v = Math.floor(v / 128); } else { c.push(v); break; } }
  const t = new Uint8Array(3 + c.length + seed.length - last - 1);
  t.set(seed.subarray(0, 3)); t.set(c, 3); t.set(seed.subarray(last + 1), 3 + c.length);
  return t;
}
{
  const d = text(30000), s = condense(d);
  for (const at of [3, 4, 10, s.length >> 1, s.length - 5, s.length - 1]) {
    const t = Uint8Array.from(s); t[at] ^= 0x10;
    refuses('formed seed with one byte changed at ' + at, t);
  }
  refuses('formed seed cut short', s.subarray(0, s.length - 9));
  refuses('formed seed cut to its head', s.subarray(0, 6));
  { const t = Uint8Array.from(s); t[0] = 0x50; refuses('not a seed', t); }
  { const t = Uint8Array.from(s); t[2] = (((FORM + 1) & 15) << 4) | (t[2] & 15); refuses('seed of another form', t); }
  { const t = new Uint8Array(s.length + 3); t.set(s); refuses('formed seed with something added', t); }
  const n = noise(5000, 11), h = condense(n);
  for (const at of [5, 2500, h.length - 1]) { const t = Uint8Array.from(h); t[at] ^= 1; refuses('held seed with one byte changed at ' + at, t); }
  refuses('held seed cut short', h.subarray(0, h.length - 1));
  refuses('empty input', new Uint8Array(0));

  // the head names the level too: data this small unfolds the same under every level, so only the head tells them apart
  for (let level = 0; level < 16; level++) {
    if (level === (s[2] & 15)) continue;
    const t = Uint8Array.from(s); t[2] = (t[2] & 0xF0) | level;
    refuses('formed seed with level ' + level + ' written in', t);
  }
  { const t = Uint8Array.from(h); t[2] |= 7; refuses('held seed with a level written in', t); }

  // the count of bytes may be written in one way only
  refuses('formed seed with its count written the long way', longCount(s, 1));
  refuses('formed seed with its count written the longer way', longCount(s, 2));
  refuses('held seed with its count written the long way', longCount(h, 1));
  refuses('seed of nothing with its count written the long way', longCount(condense(new Uint8Array(0)), 1));

  // a seed that claims far more than it holds is refused where its bytes run out, not after unfolding all it claims
  {
    const d1 = text(30000), s1 = condense(d1, { level: 1 });
    let t1 = Date.now(); unfold(s1);
    const whole = Math.max(Date.now() - t1, 50);
    const far = withCount(s1, d1.length + 60000000);
    t1 = Date.now(); refuses('formed seed whose count claims 60 million bytes more', far);
    const took = Date.now() - t1;
    check('formed seed whose count claims 60 million bytes more: refused where its bytes run out', took < whole * 100,
      `${took} ms, against ${whole} ms to open the whole seed`);
  }
}

// 7. files, if a folder was given
const folder = process.argv[2];
if (folder) {
  for (const name of fs.readdirSync(folder).sort()) {
    const p = path.join(folder, name);
    if (!fs.statSync(p).isFile()) continue;
    const d = fs.readFileSync(p);
    const s = roundTrip('file ' + name, new Uint8Array(d.buffer, d.byteOffset, d.length));
    if (s) process.stdout.write(`  ${name}: ${d.length} -> ${s.length}\n`);
  }
}

console.log(`\n${passed} checks passed, ${failed} failed, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (failed) { for (const f of fails) console.log('FAILED: ' + f); process.exitCode = 1; }
