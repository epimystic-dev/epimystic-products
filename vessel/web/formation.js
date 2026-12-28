/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Formation, the cipher of Vessel, as it runs in the browser.  Written from
   scratch, with nothing loaded from anywhere.  It is the same cipher as
   formation.py, whose first comment tells what each step does and why;
   tests/test_formation.py compares the two.

   21 cells of 32 bits, in three parts of seven: shown, working, held.  Only
   the shown part meets the outside.  A key fills the two hidden parts.

   This cipher is new and has not been examined by anyone outside this
   project.  It must not be described as proven. */
'use strict';

const Formation = (() => {
  const CELLS = 7, WORDS = 21, BLOCK = 28, KEY = 56, ROUNDS = 21;
  const FORM = 1, DERIVE = 2, SEAL = 3;
  const END = 0x80000000, CLOSE = 0x40000000;

  const MARKS = new Uint32Array(ROUNDS);
  for (let r = 0, m = 1; r < ROUNDS; r++) {
    if (r) m = ((((m << 3) | (m >>> 29)) ^ r) + 7) >>> 0;
    MARKS[r] = m;
  }

  /* All rounds, each of the same seven steps.  Meanwhile the 21 cells are kept
     in plain variables (a: shown, b: working, c: held) and every step is
     written out cell by cell, which is several times faster than looping over
     them.  formation.py says the same with loops; the tests compare the two at
     every count of rounds. */
  function mix(s, rounds = ROUNDS) {
    let a0 = s[0] | 0, a1 = s[1] | 0, a2 = s[2] | 0, a3 = s[3] | 0, a4 = s[4] | 0, a5 = s[5] | 0, a6 = s[6] | 0;
    let b0 = s[7] | 0, b1 = s[8] | 0, b2 = s[9] | 0, b3 = s[10] | 0, b4 = s[11] | 0, b5 = s[12] | 0, b6 = s[13] | 0;
    let c0 = s[14] | 0, c1 = s[15] | 0, c2 = s[16] | 0, c3 = s[17] | 0, c4 = s[18] | 0, c5 = s[19] | 0, c6 = s[20] | 0;
    let x, n, whole;
    for (let r = 0; r < rounds; r++) {
      // 1 within: each cell with two turned copies of itself
      a0 ^= ((a0 << 5) | (a0 >>> 27)) ^ ((a0 << 14) | (a0 >>> 18));
      a1 ^= ((a1 << 5) | (a1 >>> 27)) ^ ((a1 << 14) | (a1 >>> 18));
      a2 ^= ((a2 << 5) | (a2 >>> 27)) ^ ((a2 << 14) | (a2 >>> 18));
      a3 ^= ((a3 << 5) | (a3 >>> 27)) ^ ((a3 << 14) | (a3 >>> 18));
      a4 ^= ((a4 << 5) | (a4 >>> 27)) ^ ((a4 << 14) | (a4 >>> 18));
      a5 ^= ((a5 << 5) | (a5 >>> 27)) ^ ((a5 << 14) | (a5 >>> 18));
      a6 ^= ((a6 << 5) | (a6 >>> 27)) ^ ((a6 << 14) | (a6 >>> 18));
      b0 ^= ((b0 << 5) | (b0 >>> 27)) ^ ((b0 << 14) | (b0 >>> 18));
      b1 ^= ((b1 << 5) | (b1 >>> 27)) ^ ((b1 << 14) | (b1 >>> 18));
      b2 ^= ((b2 << 5) | (b2 >>> 27)) ^ ((b2 << 14) | (b2 >>> 18));
      b3 ^= ((b3 << 5) | (b3 >>> 27)) ^ ((b3 << 14) | (b3 >>> 18));
      b4 ^= ((b4 << 5) | (b4 >>> 27)) ^ ((b4 << 14) | (b4 >>> 18));
      b5 ^= ((b5 << 5) | (b5 >>> 27)) ^ ((b5 << 14) | (b5 >>> 18));
      b6 ^= ((b6 << 5) | (b6 >>> 27)) ^ ((b6 << 14) | (b6 >>> 18));
      c0 ^= ((c0 << 5) | (c0 >>> 27)) ^ ((c0 << 14) | (c0 >>> 18));
      c1 ^= ((c1 << 5) | (c1 >>> 27)) ^ ((c1 << 14) | (c1 >>> 18));
      c2 ^= ((c2 << 5) | (c2 >>> 27)) ^ ((c2 << 14) | (c2 >>> 18));
      c3 ^= ((c3 << 5) | (c3 >>> 27)) ^ ((c3 << 14) | (c3 >>> 18));
      c4 ^= ((c4 << 5) | (c4 >>> 27)) ^ ((c4 << 14) | (c4 >>> 18));
      c5 ^= ((c5 << 5) | (c5 >>> 27)) ^ ((c5 << 14) | (c5 >>> 18));
      c6 ^= ((c6 << 5) | (c6 >>> 27)) ^ ((c6 << 14) | (c6 >>> 18));
      // 2 beside: each cell takes up another one of its own part
      if (r & 1) {                              // odd rounds: the third one on
        a0 ^= (a3 << 1) | (a3 >>> 31); a1 ^= (a4 << 1) | (a4 >>> 31); a2 ^= (a5 << 1) | (a5 >>> 31); a3 ^= (a6 << 1) | (a6 >>> 31); a4 ^= (a0 << 1) | (a0 >>> 31); a5 ^= (a1 << 1) | (a1 >>> 31); a6 ^= (a2 << 1) | (a2 >>> 31);
        b0 ^= (b3 << 9) | (b3 >>> 23); b1 ^= (b4 << 9) | (b4 >>> 23); b2 ^= (b5 << 9) | (b5 >>> 23); b3 ^= (b6 << 9) | (b6 >>> 23); b4 ^= (b0 << 9) | (b0 >>> 23); b5 ^= (b1 << 9) | (b1 >>> 23); b6 ^= (b2 << 9) | (b2 >>> 23);
        c0 ^= (c3 << 20) | (c3 >>> 12); c1 ^= (c4 << 20) | (c4 >>> 12); c2 ^= (c5 << 20) | (c5 >>> 12); c3 ^= (c6 << 20) | (c6 >>> 12); c4 ^= (c0 << 20) | (c0 >>> 12); c5 ^= (c1 << 20) | (c1 >>> 12); c6 ^= (c2 << 20) | (c2 >>> 12);
      } else {                              // even rounds: the next one
        a0 ^= (a1 << 1) | (a1 >>> 31); a1 ^= (a2 << 1) | (a2 >>> 31); a2 ^= (a3 << 1) | (a3 >>> 31); a3 ^= (a4 << 1) | (a4 >>> 31); a4 ^= (a5 << 1) | (a5 >>> 31); a5 ^= (a6 << 1) | (a6 >>> 31); a6 ^= (a0 << 1) | (a0 >>> 31);
        b0 ^= (b1 << 9) | (b1 >>> 23); b1 ^= (b2 << 9) | (b2 >>> 23); b2 ^= (b3 << 9) | (b3 >>> 23); b3 ^= (b4 << 9) | (b4 >>> 23); b4 ^= (b5 << 9) | (b5 >>> 23); b5 ^= (b6 << 9) | (b6 >>> 23); b6 ^= (b0 << 9) | (b0 >>> 23);
        c0 ^= (c1 << 20) | (c1 >>> 12); c1 ^= (c2 << 20) | (c2 >>> 12); c2 ^= (c3 << 20) | (c3 >>> 12); c3 ^= (c4 << 20) | (c4 >>> 12); c4 ^= (c5 << 20) | (c5 >>> 12); c5 ^= (c6 << 20) | (c6 >>> 12); c6 ^= (c0 << 20) | (c0 >>> 12);
      }
      // 3 moved: the cells of the hidden parts change places and are turned
      x = b6; b6 = (b5 << 11) | (b5 >>> 21); b5 = (b4 << 11) | (b4 >>> 21); b4 = (b3 << 11) | (b3 >>> 21); b3 = (b2 << 11) | (b2 >>> 21); b2 = (b1 << 11) | (b1 >>> 21); b1 = (b0 << 11) | (b0 >>> 21); b0 = (x << 11) | (x >>> 21);
      x = c0; c0 = (c4 << 23) | (c4 >>> 9); c4 = (c1 << 23) | (c1 >>> 9); c1 = (c5 << 23) | (c5 >>> 9); c5 = (c2 << 23) | (c2 >>> 9); c2 = (c6 << 23) | (c6 >>> 9); c6 = (c3 << 23) | (c3 >>> 9); c3 = (x << 23) | (x >>> 9);
      // 4 joined, then 5 mixed: three cells at a time, one from each part
      b0 ^= a0; c0 ^= b0; a0 ^= c0; c0 ^= MARKS[r]; c0 = (c0 + (a0 ^ b0)) | 0; a0 ^= b0 & c0; b0 ^= a0 | c0;
      b1 ^= a1; c1 ^= b1; a1 ^= c1; c1 = (c1 + (a1 ^ b1)) | 0; a1 ^= b1 & c1; b1 ^= a1 | c1;
      b2 ^= a2; c2 ^= b2; a2 ^= c2; c2 = (c2 + (a2 ^ b2)) | 0; a2 ^= b2 & c2; b2 ^= a2 | c2;
      b3 ^= a3; c3 ^= b3; a3 ^= c3; c3 = (c3 + (a3 ^ b3)) | 0; a3 ^= b3 & c3; b3 ^= a3 | c3;
      b4 ^= a4; c4 ^= b4; a4 ^= c4; c4 = (c4 + (a4 ^ b4)) | 0; a4 ^= b4 & c4; b4 ^= a4 | c4;
      b5 ^= a5; c5 ^= b5; a5 ^= c5; c5 = (c5 + (a5 ^ b5)) | 0; a5 ^= b5 & c5; b5 ^= a5 | c5;
      b6 ^= a6; c6 ^= b6; a6 ^= c6; c6 = (c6 + (a6 ^ b6)) | 0; a6 ^= b6 & c6; b6 ^= a6 | c6;
      // 6 gathered: all 21 cells combined into one, which every hidden cell takes up
      whole = a0 ^ a1 ^ a2 ^ a3 ^ a4 ^ a5 ^ a6 ^ b0 ^ b1 ^ b2 ^ b3 ^ b4 ^ b5 ^ b6 ^ c0 ^ c1 ^ c2 ^ c3 ^ c4 ^ c5 ^ c6;
      b0 ^= (whole << 1) | (whole >>> 31); b1 ^= (whole << 3) | (whole >>> 29); b2 ^= (whole << 5) | (whole >>> 27); b3 ^= (whole << 7) | (whole >>> 25); b4 ^= (whole << 9) | (whole >>> 23); b5 ^= (whole << 11) | (whole >>> 21); b6 ^= (whole << 13) | (whole >>> 19);
      c0 ^= (whole << 16) | (whole >>> 16); c1 ^= (whole << 18) | (whole >>> 14); c2 ^= (whole << 20) | (whole >>> 12); c3 ^= (whole << 22) | (whole >>> 10); c4 ^= (whole << 24) | (whole >>> 8); c5 ^= (whole << 26) | (whole >>> 6); c6 ^= (whole << 28) | (whole >>> 4);
      // 7 turned: each working cell as far as its held cell says; then the parts
      //   change their work: held is shown next, shown works next, working is held next
      n = c0 & 31; x = (b0 << n) | (b0 >>> (32 - n)); b0 = a0; a0 = c0; c0 = x;
      n = c1 & 31; x = (b1 << n) | (b1 >>> (32 - n)); b1 = a1; a1 = c1; c1 = x;
      n = c2 & 31; x = (b2 << n) | (b2 >>> (32 - n)); b2 = a2; a2 = c2; c2 = x;
      n = c3 & 31; x = (b3 << n) | (b3 >>> (32 - n)); b3 = a3; a3 = c3; c3 = x;
      n = c4 & 31; x = (b4 << n) | (b4 >>> (32 - n)); b4 = a4; a4 = c4; c4 = x;
      n = c5 & 31; x = (b5 << n) | (b5 >>> (32 - n)); b5 = a5; a5 = c5; c5 = x;
      n = c6 & 31; x = (b6 << n) | (b6 >>> (32 - n)); b6 = a6; a6 = c6; c6 = x;
    }
    s[0] = a0; s[1] = a1; s[2] = a2; s[3] = a3; s[4] = a4; s[5] = a5; s[6] = a6;
    s[7] = b0; s[8] = b1; s[9] = b2; s[10] = b3; s[11] = b4; s[12] = b5; s[13] = b6;
    s[14] = c0; s[15] = c1; s[16] = c2; s[17] = c3; s[18] = c4; s[19] = c5; s[20] = c6;
  }

  const text = new TextEncoder();
  const bytes = (v) => (typeof v === 'string' ? text.encode(v) : v);

  function cellsInto(s, at, b, from, count) {
    for (let i = 0; i < count; i++, from += 4) {
      s[at + i] ^= (b[from] | (b[from + 1] << 8) | (b[from + 2] << 16) | (b[from + 3] << 24));
    }
  }

  function shown(s, out, at) {
    for (let i = 0; i < CELLS; i++, at += 4) {
      const x = s[i];
      out[at] = x; out[at + 1] = x >>> 8; out[at + 2] = x >>> 16; out[at + 3] = x >>> 24;
    }
  }

  function begin(key, moment) {
    const s = new Uint32Array(WORDS);
    if (moment) {
      if (moment.length !== BLOCK) throw new Error('a moment is 28 bytes');
      cellsInto(s, 0, moment, 0, CELLS);
    }
    if (key) {
      if (key.length !== KEY) throw new Error('a key is 56 bytes');
      cellsInto(s, CELLS, key, 0, 2 * CELLS);
    }
    mix(s);
    if (key) cellsInto(s, CELLS, key, 0, 2 * CELLS);   // the key once more (why: _add_key in formation.py)
    return s;
  }

  function lastBlock(s, data, from) {
    const last = new Uint8Array(BLOCK);
    last.set(data.subarray(from));
    last[data.length - from] = 1;
    cellsInto(s, 0, last, 0, CELLS);
  }

  /* What is being made goes in first, so no two kinds can begin alike. */
  function take(s, kind, given) {
    const data = new Uint8Array(1 + given.length);
    data[0] = kind;
    data.set(given, 1);
    const n = data.length - data.length % BLOCK;
    for (let at = 0; at < n; at += BLOCK) { cellsInto(s, 0, data, at, CELLS); mix(s); }
    lastBlock(s, data, n);
    s[WORDS - 1] ^= END;
    mix(s);
  }

  function give(s, n) {
    const out = new Uint8Array(Math.ceil(n / BLOCK) * BLOCK);
    for (let at = 0; ; ) {
      shown(s, out, at);
      at += BLOCK;
      if (at >= n) break;
      mix(s);
    }
    return out.slice(0, n);
  }

  function close(s, key) {
    cellsInto(s, CELLS, key, 0, 2 * CELLS);
    s[WORDS - 1] ^= CLOSE;
    mix(s);
    const out = new Uint8Array(BLOCK);
    shown(s, out, 0);
    return out;
  }

  /* A mark of data: the same data always gives the same mark, and the mark is
     not meant to be read backwards. */
  function form(data, n = KEY) {
    const s = begin();
    take(s, FORM, bytes(data));
    return give(s, n);
  }

  /* A key made from a key.  Every label gives another one, and none of them is
     meant to lead back to the key it was made from. */
  function derive(key, label, n = KEY) {
    const s = begin(key);
    take(s, DERIVE, bytes(label));
    return give(s, n);
  }

  /* Seal plain under a key, within a scope, at a moment that never repeats.
     Returns moment + sealed form + closure.  It makes its own moment and
     cannot be given one. */
  function seal(key, scope, plain) {
    return sealAt(key, scope, plain, newMoment(key));
  }

  /* For the tests only, which need a chosen moment.  Two sealings at one
     moment under one key show the difference of their words. */
  function sealAt(key, scope, plain, moment) {
    const s = begin(key, moment);
    take(s, SEAL, bytes(scope));
    const out = new Uint8Array(BLOCK + plain.length + BLOCK);
    out.set(moment);
    const n = plain.length - plain.length % BLOCK;
    let at = 0;
    for (; at < n; at += BLOCK) {
      cellsInto(s, 0, plain, at, CELLS);
      shown(s, out, BLOCK + at);
      mix(s);
    }
    const face = new Uint8Array(BLOCK);
    shown(s, face, 0);
    for (let i = n; i < plain.length; i++) out[BLOCK + i] = plain[i] ^ face[i - n];
    lastBlock(s, plain, n);
    out.set(close(s, key), BLOCK + plain.length);
    return out;
  }

  /* Make the same cells again and read; refuse anything that does not close. */
  function unseal(key, scope, sealed) {
    if (sealed.length < 2 * BLOCK) throw new Unclosed('too short to be a sealed form');
    const moment = sealed.subarray(0, BLOCK);
    const body = sealed.subarray(BLOCK, sealed.length - BLOCK);
    const closure = sealed.subarray(sealed.length - BLOCK);
    const s = begin(key, moment);
    take(s, SEAL, bytes(scope));
    const out = new Uint8Array(body.length);
    const n = body.length - body.length % BLOCK;
    let at = 0;
    for (; at < n; at += BLOCK) {
      for (let i = 0, k = at; i < CELLS; i++, k += 4) {
        const c = body[k] | (body[k + 1] << 8) | (body[k + 2] << 16) | (body[k + 3] << 24);
        const p = s[i] ^ c;
        out[k] = p; out[k + 1] = p >>> 8; out[k + 2] = p >>> 16; out[k + 3] = p >>> 24;
        s[i] = c;
      }
      mix(s);
    }
    const face = new Uint8Array(BLOCK);
    shown(s, face, 0);
    for (let i = n; i < body.length; i++) out[i] = body[i] ^ face[i - n];
    lastBlock(s, out, n);
    if (!same(close(s, key), closure)) {
      out.fill(0);
      throw new Unclosed('this form does not close');
    }
    return out;
  }

  /* Compare without stopping at the first difference. */
  function same(a, b) {
    if (a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
    return d === 0;
  }

  class Unclosed extends Error {}

  /* Bytes made by chance.  They are the one thing the cipher does not make
     itself: they come from the device's own unpredictability. */
  function randomBytes(n) {
    const out = new Uint8Array(n);
    globalThis.crypto.getRandomValues(out);
    return out;
  }

  /* A moment must never repeat under one key.  It is taken from the device's
     unpredictability and then bound to the key, the time and a count, so that
     a device whose unpredictability has failed still does not give the same
     moment twice. */
  let sealings = 0;
  function newMoment(key) {
    const raw = randomBytes(BLOCK);
    if (!key) return raw;
    const label = new Uint8Array(8 + BLOCK + 16), view = new DataView(label.buffer);
    label.set(text.encode('moment:'));
    label.set(raw, 8);
    view.setFloat64(36, Date.now(), true);
    view.setUint32(44, sealings++, true);
    view.setUint32(48, (typeof performance === 'undefined' ? 0 : performance.now() * 1000) >>> 0, true);
    return derive(key, label, BLOCK);
  }
  const newKey = () => randomBytes(KEY);

  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  function unhex(h) {
    if (!/^([0-9a-f]{2})*$/.test(h)) throw new Error('not hex');
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(2 * i, 2), 16);
    return out;
  }

  return { BLOCK, KEY, ROUNDS, form, derive, seal, sealAt, unseal, same, Unclosed,
           newMoment, newKey, randomBytes, hex, unhex,
           mix /* for the tests only: fewer rounds than the cipher uses */ };
})();

if (typeof module !== 'undefined') module.exports = Formation;
