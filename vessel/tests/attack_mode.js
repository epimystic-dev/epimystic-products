/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Attacks on how Formation is used: form, derive, seal and unseal.

   Run:  node vessel/tests/attack_mode.js

   Unlike attack_core.js these run against the cipher exactly as shipped.
   What this cannot do: prove that no better attack exists. */
'use strict';
const crypto = require('crypto');
const path = require('path');
const F = require(path.join(__dirname, '..', 'web', 'formation.js'));
const { ALARM, pOfZ, many, pop8, streamTests } = require('./chance.js');

let passed = 0, failed = 0;
function check(name, ok, note) {
  if (ok) passed++; else failed++;
  console.log(`  ${ok ? 'holds ' : 'BROKEN'}  ${name}${note ? '  ' + note : ''}`);
}
const rand = (n) => crypto.randomBytes(n);
const bytes = (b) => new Uint8Array(b);
const key = () => bytes(rand(56)), moment = () => bytes(rand(28));
const refused = (k, scope, sealed) => { try { F.unseal(k, scope, sealed); return false; } catch (e) { return e instanceof F.Unclosed; } };
function differ(a, b) { let d = 0; for (let i = 0; i < a.length; i++) d += pop8[a[i] ^ b[i]]; return d; }
function concat(...parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }

/* One bit of an input changed: does the output change by half, for every bit? */
function sensitivity(label, size, make, samples) {
  let worst = 0, total = 0, outBits = 0;
  for (let bit = 0; bit < size; bit++) {
    let d = 0;
    for (let n = 0; n < samples; n++) {
      const [a, b] = make(bit);
      d += differ(a, b); outBits = a.length * 8;
    }
    total += d;
    worst = Math.max(worst, Math.abs(2 * d - outBits * samples) / Math.sqrt(outBits * samples));
  }
  const p = many(pOfZ(worst), size);
  check(label, p > ALARM, `share changed ${(total / (size * samples * outBits)).toFixed(4)}, worst bit ${worst.toFixed(1)} sd`);
}

console.log('one bit changed in what goes in');
const plain = bytes(rand(100));
sensitivity('every bit of the key', 448, (bit) => {
  const k = key(), k2 = k.slice(), m = moment(); k2[bit >> 3] ^= 1 << (bit & 7);
  return [F.sealAt(k, 'scope', plain, m).subarray(28), F.sealAt(k2, 'scope', plain, m).subarray(28)];
}, 24);
sensitivity('every bit of the moment', 224, (bit) => {
  const k = key(), m = moment(), m2 = m.slice(); m2[bit >> 3] ^= 1 << (bit & 7);
  return [F.sealAt(k, 'scope', plain, m).subarray(28), F.sealAt(k, 'scope', plain, m2).subarray(28)];
}, 24);
sensitivity('every bit of the scope', 240, (bit) => {
  const k = key(), m = moment(), s = bytes(rand(30)), s2 = s.slice(); s2[bit >> 3] ^= 1 << (bit & 7);
  return [F.sealAt(k, s, plain, m).subarray(28), F.sealAt(k, s2, plain, m).subarray(28)];
}, 24);
sensitivity('every bit of the label for a key made from a key', 240, (bit) => {
  const k = key(), s = bytes(rand(30)), s2 = s.slice(); s2[bit >> 3] ^= 1 << (bit & 7);
  return [F.derive(k, s), F.derive(k, s2)];
}, 24);
sensitivity('every bit of what a mark is made of', 800, (bit) => {
  const s = bytes(rand(100)), s2 = s.slice(); s2[bit >> 3] ^= 1 << (bit & 7);
  return [F.form(s), F.form(s2)];
}, 12);
sensitivity('one bit of the words changes everything after it', 224, (bit) => {
  const k = key(), m = moment(), p = bytes(rand(140)), p2 = p.slice(); p2[bit >> 3] ^= 1 << (bit & 7);
  return [F.sealAt(k, 's', p, m).subarray(56), F.sealAt(k, 's', p2, m).subarray(56)];
}, 24);

console.log('\nforgery');
{
  let all = 0, ref = 0;
  for (let len = 0; len <= 64; len++) {
    const k = key(), sealed = F.seal(k, 'scope', bytes(rand(len)));
    for (let bit = 0; bit < sealed.length * 8; bit++) {
      const c = sealed.slice(); c[bit >> 3] ^= 1 << (bit & 7);
      all++; if (refused(k, 'scope', c)) ref++;
    }
  }
  check('one bit changed, every position, every length 0 to 64', ref === all, `${ref} of ${all} refused`);
  all = ref = 0;
  for (let len = 0; len <= 90; len++) {
    const k = key(), sealed = F.seal(k, 'scope', bytes(rand(len)));
    for (let cut = 0; cut < sealed.length; cut++) { all++; if (refused(k, 'scope', sealed.subarray(0, cut))) ref++; }
    for (const extra of [1, 27, 28, 29, 56]) {
      all += 2;
      if (refused(k, 'scope', concat(sealed, new Uint8Array(extra)))) ref++;
      if (refused(k, 'scope', concat(sealed.subarray(0, sealed.length - 28), new Uint8Array(extra), sealed.subarray(sealed.length - 28)))) ref++;
    }
  }
  check('cut at any point, or lengthened', ref === all, `${ref} of ${all} refused`);
  all = ref = 0;
  for (let n = 0; n < 400; n++) {
    const k = key(), p1 = bytes(rand(140)), p2 = bytes(rand(140));
    const a = F.seal(k, 'scope', p1), b = F.seal(k, 'scope', p2);
    const blocks = (s) => Array.from({ length: s.length / 28 }, (_, i) => s.subarray(i * 28, i * 28 + 28));
    const A = blocks(a), B = blocks(b);
    const tries = [
      concat(A[0], B[1], ...A.slice(2)),                 // one block from another sealing
      concat(B[0], ...A.slice(1)),                       // another sealing's moment
      concat(...A.slice(0, 6), B[6]),                    // another sealing's closure
      concat(A[0], A[2], A[1], ...A.slice(3)),           // two blocks exchanged
      concat(A[0], A[1], A[1], ...A.slice(2)),           // a block repeated
      concat(A[0], ...A.slice(2)),                       // a block left out
      concat(...A.slice(0, 3), ...B.slice(3)),           // the start of one, the end of the other
    ];
    for (const t of tries) { all++; if (refused(k, 'scope', t)) ref++; }
  }
  check('blocks exchanged, repeated, left out, or taken from another sealing', ref === all, `${ref} of ${all} refused`);
  all = ref = 0;
  for (let n = 0; n < 300; n++) {
    // the same moment used twice by mistake: can the two be spliced into a third?
    const k = key(), m = moment(), p1 = bytes(rand(140)), p2 = p1.slice(); p2[100] ^= 1;
    const a = F.sealAt(k, 'scope', p1, m), b = F.sealAt(k, 'scope', p2, m);
    for (const t of [concat(a.subarray(0, 140), b.subarray(140)), concat(b.subarray(0, 140), a.subarray(140)),
      concat(a.subarray(0, a.length - 28), b.subarray(b.length - 28))]) { all++; if (refused(k, 'scope', t)) ref++; }
  }
  check('two sealings under one repeated moment cannot be joined into a third', ref === all, `${ref} of ${all} refused`);
  all = ref = 0;
  for (let n = 0; n < 2000; n++) {
    const k = key(), sealed = F.seal(k, 'conversation one', plain);
    all += 3;
    if (refused(k, 'conversation two', sealed)) ref++;
    if (refused(key(), 'conversation one', sealed)) ref++;
    if (refused(k, 'conversation one', concat(sealed.subarray(0, sealed.length - 28), bytes(rand(28))))) ref++;
  }
  check('moved to another scope, another key, or given a guessed closure', ref === all, `${ref} of ${all} refused`);
}

console.log('\nkinds and edges never run into each other');
{
  const seen = new Map(); let clash = 0, n = 0;
  const put = (what, out) => { const h = F.hex(out); n++; if (seen.has(h)) { clash++; console.log('      ', what, '=', seen.get(h)); } else seen.set(h, what); };
  const zero = new Uint8Array(56), edges = [];
  for (const len of [0, 1, 2, 26, 27, 28, 29, 55, 56, 57, 83, 84, 85]) {
    edges.push(new Uint8Array(len));
    for (const last of [1, 0x80]) { if (len) { const e = new Uint8Array(len); e[len - 1] = last; edges.push(e); } }
  }
  for (const e of edges) {
    const tag = `${e.length}:${e[e.length - 1] || 0}`;
    put('form ' + tag, F.form(e));
    put('derive ' + tag, F.derive(zero, e));
    put('seal scope ' + tag, F.sealAt(zero, e, new Uint8Array(0), new Uint8Array(28)).subarray(28));
    put('seal words ' + tag, F.sealAt(zero, 'w', e, new Uint8Array(28)).subarray(e.length + 28));
  }
  // the same bytes divided differently between scope and words
  const m0 = new Uint8Array(28), whole = bytes(rand(60));
  const closures = new Set();
  for (let cut = 0; cut <= 60; cut++) closures.add(F.hex(F.sealAt(zero, whole.subarray(0, cut), whole.subarray(cut), m0).subarray(-28)));
  check('form, derive and seal of the same edge inputs all differ', clash === 0, `${n} outputs, ${clash} equal`);
  check('the same bytes split differently between scope and words', closures.size === 61, `${closures.size} of 61 closures differ`);
}

console.log('\na moment used twice by mistake (a known property, measured)');
{
  const k = key(), m = moment(), p1 = bytes(rand(140)), p2 = p1.slice(); p2[40] ^= 0xff;
  const a = F.sealAt(k, 's', p1, m), b = F.sealAt(k, 's', p2, m);
  const firstSame = differ(a.subarray(28, 56), b.subarray(28, 56)) === 0;
  const blockLeaks = differ(a.subarray(56, 84), b.subarray(56, 84)) === 8;
  const later = differ(a.subarray(84), b.subarray(84)) / ((a.length - 84) * 8);
  check('only the first block that differs shows the difference; all after it are unrelated', firstSame && blockLeaks && later > 0.42 && later < 0.58,
    `later blocks differ in ${later.toFixed(3)} of their bits`);
}

console.log('\ncollisions of shortened marks (a real collision would show here first)');
{
  const N = 1 << 20, a = new Uint32Array(N), b = new Uint32Array(N), input = new Uint8Array(8), view = new DataView(input.buffer);
  for (let i = 0; i < N; i++) {
    view.setUint32(0, i, true);
    const out = F.form(input, 28), o = new DataView(out.buffer);
    a[i] = o.getUint32(0, true); b[i] = o.getUint32(20, true);
  }
  const lambda = N * (N - 1) / 2 / 4294967296;
  for (const [name, arr] of [['first 32 bits', a], ['a later 32 bits', b]]) {
    arr.sort(); let c = 0;
    for (let i = 1; i < N; i++) if (arr[i] === arr[i - 1]) c++;
    check(`${name} of a million marks`, pOfZ((c - lambda) / Math.sqrt(lambda)) > 1e-4, `${c} repeats, chance gives about ${lambda.toFixed(0)}`);
  }
}

console.log('\nwhat the cipher gives out, as long streams');
{
  const MB = 16, k = key();
  const run = (name, u8) => {
    const u32 = new Uint32Array(u8.buffer, u8.byteOffset, Math.floor(u8.length / 84) * 21);
    const res = streamTests(u32), bad = Object.entries(res).filter(([, p]) => p < ALARM / 10).map(([n]) => n);
    check(name, bad.length === 0, bad.length ? 'fails: ' + bad.join(', ') : `${(u8.length >> 20)} MB, 10 tests, all as chance`);
  };
  run('the sealing of nothing but zeros', F.sealAt(k, 's', new Uint8Array(MB << 20), moment()).slice(28, 28 + (MB << 20)));
  const count = (make, size) => {
    const n = Math.floor((MB << 20) / size), out = new Uint8Array(n * size), c = new Uint8Array(8), v = new DataView(c.buffer);
    for (let i = 0; i < n; i++) { v.setUint32(0, i, true); out.set(make(c), i * size); }
    return out;
  };
  run('marks of 0, 1, 2, 3 ...', count((c) => F.form(c), 56));
  run('keys made from a key with the labels 0, 1, 2, 3 ...', count((c) => F.derive(k, c), 56));
  const m0 = new Uint8Array(28), none = new Uint8Array(0);
  run('closures of scopes 0, 1, 2, 3 ...', count((c) => F.sealAt(k, c, none, m0).subarray(28), 28));
  run('sealings of one word at moments 0, 1, 2, 3 ...', count((c) => { m0.set(c); return F.sealAt(k, 's', plain.subarray(0, 28), m0).subarray(28); }, 56));
}

console.log('\nmoments');
{
  const k = key(), seen = new Set();
  for (let i = 0; i < 200000; i++) seen.add(F.hex(F.newMoment(k)));
  check('200,000 moments under one key, none repeated', seen.size === 200000);
  const real = globalThis.crypto.getRandomValues;
  globalThis.crypto.getRandomValues = (a) => a.fill(7);          // the device's unpredictability, stuck
  const stuck = new Set();
  for (let i = 0; i < 50000; i++) stuck.add(F.hex(F.seal(k, 's', plain).subarray(0, 28)));
  globalThis.crypto.getRandomValues = real;
  check('with the device\'s unpredictability stuck on one value, 50,000 sealings still never repeat a moment', stuck.size === 50000);
}

console.log('\nrelated keys');
{
  let worst = 0;
  for (let n = 0; n < 4000; n++) {
    const k = key(), kinds = [k.map((x) => x ^ 0xff), k.map((x) => ((x << 1) | (x >> 7)) & 255), k.slice().reverse(), concat(k.subarray(28), k.subarray(0, 28))];
    const base = F.derive(k, 'a');
    for (const k2 of kinds) worst = Math.max(worst, Math.abs(2 * differ(base, F.derive(k2, 'a')) - 448) / Math.sqrt(448));
  }
  check('a key and its complement, turn, reverse, or halves exchanged', many(pOfZ(worst), 16000) > ALARM, `worst ${worst.toFixed(1)} sd over 16000 pairs`);
}

console.log(`\n${passed} hold, ${failed} broken`);
process.exit(failed ? 1 : 0);
