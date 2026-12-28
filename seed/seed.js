/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Epimystic Seed makes a file smaller and gives it back exactly.
 *
 * The small form is called a seed. To condense is to make a seed from a file. To unfold is to make the file again
 * from its seed, byte for byte.
 *
 * How it works. A model goes through the file once, bit by bit. Before each bit it says how likely a 1 is, out of
 * everything the file has shown it so far. This is its expectation. Then the bit comes. A bit that was expected costs
 * almost nothing to write, and one that surprises costs more. After every bit all that had an expectation is
 * corrected by what came. To unfold, the same model begins again from the same empty start. It expects the same as
 * before, the seed tells it which bit came, and so it learns the same as before. Nothing is run backwards, and nothing
 * in a seed points back to an earlier place in the file.
 *
 * The parts, in the order in which they stand below:
 *
 *   the numbers     SHARE and STRAIN, two ways to write an expectation down, in whole numbers only
 *   the record      one byte of memory for one situation: which bits came there the last times
 *   the model       23 contexts. A context is what stands before the bit, looked at in one certain way, for example
 *                   the last three bytes. Each finds its record and gets one expectation from it.
 *                   4 repeats. When the last 6, 16, 32 or 64 bytes have stood before, what followed then is expected.
 *                   5 mixers. Each makes one expectation out of these 27 and trusts those more that were right in
 *                   situations of this kind. One last mixer joins the five.
 *                   4 correctors. They know how often it really was so when the last mixer said this much.
 *   the interval    turns bits and expectations into the bytes of a seed (arithmetic coding)
 *   the seed        mark, head, count, body and four check bytes. condense, describe and unfold write and read it
 *   the commands
 *
 * This way to compress was known before: it is called context mixing. DESIGN.md says why each part is as it is, what
 * was simply chosen, and what others did before.
 *
 * THE LIMIT. No program can make every file smaller, because there are more files of any length than there are
 * shorter ones. A file without any pattern is held in its seed as it is, and the seed is then a few bytes longer
 * than the file.
 */

const FORM = 1;      // changes whenever the model changes. A seed of another form is not opened.

/* ==========================================================================
 * The numbers. An expectation is written in two ways, and two tables lead from one to the other. They are worked out
 * here in whole numbers only, so that every computer makes the same tables. If two computers differed in a single
 * place, one could not unfold what the other has condensed.
 *
 * share  : how likely a 1 is, as a part of 65536. 32768 says that 0 and 1 are equally likely.
 * strain : the logarithm of the odds (how likely a 1 is against how likely a 0 is) in steps of 1/256, from -3071 to
 *          3071. Here 0 says that both are equally likely. Strains can be weighed and added, shares cannot.
 * ======================================================================== */
const ST_MAX = 3071;
const SHARE = new Uint16Array(6144);       // strain + 3072 -> share
const STRAIN = new Int16Array(65536);      // share -> strain
(function () {
  const S = 1n << 96n;
  let term = S, e1 = 0n;                   // e^(1/256), summed up from its series
  for (let k = 1n; term > 0n; k++) { e1 += term; term = term / (256n * k); }
  let pw = S;
  SHARE[3072] = 32768;
  for (let d = 1; d <= ST_MAX; d++) {
    pw = (pw * e1) >> 96n;
    const den = S + pw;
    let s = Number(((pw << 16n) + den / 2n) / den);
    if (s > 65535) s = 65535;
    SHARE[3072 + d] = s;
    SHARE[3072 - d] = 65536 - s < 1 ? 1 : 65536 - s;
  }
  SHARE[0] = SHARE[1];
  /* and the way back: the strain of a share is the smallest one whose share is not below it */
  for (let share = 0, d = -ST_MAX; share < 65536; share++) {
    while (d < ST_MAX && SHARE[d + 3072] < share) d++;
    STRAIN[share] = d;
  }
})();

/* ==========================================================================
 * The record: one byte that says which bits came the last times in one situation. It does not say what this means for
 * the next bit. That is learned apart from it (MAP, further down).
 *
 *   0          nothing has come here yet
 *   1..126     the last 1 to 6 bits, exactly as they came
 *   127..254   the same bit without a break, and how many times: 7 to 70
 *
 * One bit that breaks such a row turns the record back into the last six bits.
 * ======================================================================== */
const NEXT = new Uint8Array(512);          // NEXT[record * 2 + bit]: the record after this bit
const EVID = new Uint8Array(256);          // how many bits a record tells of
const READ = new Uint32Array(256);         // how likely a 1 is if one simply counts the bits in the record, as a part of 2^22
(function () {
  const PL = 6, RUN0 = 127, RUNMAX = 70;
  const pat = (L, b) => (1 << L) - 1 + b;
  const run = (n, r) => RUN0 + (n - PL - 1) * 2 + r;
  NEXT[0] = pat(1, 0); NEXT[1] = pat(1, 1);
  READ[0] = 1 << 21;
  for (let L = 1; L <= PL; L++) {
    for (let b = 0; b < (1 << L); b++) {
      const id = pat(L, b);
      let ones = 0;
      for (let k = 0; k < L; k++) ones += (b >> k) & 1;
      EVID[id] = L;
      READ[id] = Math.floor(((2 * ones + 1) * 4194304) / (2 * L + 2));
      for (let y = 0; y < 2; y++) {
        let nx;
        if (L < PL) nx = pat(L + 1, (b << 1) | y);
        else if ((b === 0 && y === 0) || (b === 63 && y === 1)) nx = run(PL + 1, y);
        else nx = pat(PL, ((b << 1) | y) & 63);
        NEXT[id * 2 + y] = nx;
      }
    }
  }
  for (let n = PL + 1; n <= RUNMAX; n++) {
    for (let r = 0; r < 2; r++) {
      const id = run(n, r);
      EVID[id] = n;
      const s = Math.floor(((2 * n + 1) * 4194304) / (2 * n + 2));
      READ[id] = r ? s : 4194304 - s;
      NEXT[id * 2 + r] = run(n < RUNMAX ? n + 1 : n, r);
      NEXT[id * 2 + (1 - r)] = pat(PL, r ? 62 : 1);
    }
  }
  for (let i = 0; i < 256; i++) if (READ[i] > 4194303) READ[i] = 4194303;
})();

// How far a learned share moves toward the bit that came: far at first, less with every use.
const DT = new Int32Array(1024);
for (let i = 0; i < 1024; i++) DT[i] = Math.floor(16384 / (i + i + 3));

// How long a repeat has gone on without a mistake -> one of a few classes of length.
const BAND = new Uint8Array(65536);
(function () {
  let band = 0, edge = 0, step = 1, half = 0;
  for (let len = 0; len < 65536; len++) {
    if (len > edge) {
      band++;
      if (edge >= 4) { if (half) step *= 2; half ^= 1; }
      edge += step;
    }
    BAND[len] = band;
  }
})();
const NBAND = BAND[65535] + 1;

// Multipliers that spread contexts evenly over a table: odd numbers with mixed bits. They mean nothing. These five are
// known from MurmurHash3 and xxHash, and spread() is prospector32 by Chris Wellons (hash-prospector, public domain).
const KA = 0x9E3779B1 | 0, KB = 0x85EBCA6B | 0, KC = 0xC2B2AE35 | 0, KD = 0x27D4EB2F | 0, KE = 0x165667B1 | 0;
function spread(a) {
  a = Math.imul(a ^ (a >>> 15), 0x2C1B3C6D);
  a = Math.imul(a ^ (a >>> 12), 0x297A2D39);
  return (a ^ (a >>> 15)) | 0;
}

/* ==========================================================================
 * The model: everything that expects. p() says how likely it is that the next bit is a 1, update(bit) tells it what
 * came. Condensing and unfolding both use exactly this.
 *   total : how many bytes the file has (the seed says it, so both sides know it)
 *   level : how much memory the model may take, 1 to 9
 * ======================================================================== */
const NS = 23;       // contexts: what stands before the bit, looked at in 23 ways
const NE = 4;        // repeats: long stretches that have stood before
const NI = 28;       // what each mixer is given: 23 contexts, 4 repeats, 1 constant
const NC = 5;        // mixers
const NA = 4;        // correctors

function makeModel(total, level) {
  /* One large table holds the records of all contexts. What a context is decides where its records stand: its content
   * is turned into a number, and that number is the place. Where in the file it stood plays no part. */
  let tb = 22;
  const capBits = 21 + level;
  while (tb < capBits && Math.pow(2, tb) < total * 64) tb++;
  if (tb > capBits) tb = capBits;
  const HB = Math.pow(2, tb);
  const OFF2 = HB, OFF1 = OFF2 + 65536 * 17 * 16, OFF0 = OFF1 + 65536;
  const T = new Uint8Array(OFF0 + 256);
  const HSH = 36 - tb;

  const hs = new Int32Array(NS);           // each context at this byte, turned into a number
  const base = new Int32Array(NS);         // where its records stand in the table
  const ix = new Int32Array(NS);           // where its record for the coming bit stands
  const rc = new Uint8Array(NS);           // that record
  const st = new Int32Array(NI);           // what the mixers are given, as strains

  // What a record means. Each context has its own table for this. It begins with simple counting (READ) and is
  // corrected by every bit that comes.
  const MAP = new Uint32Array(NS * 256);
  for (let i = 0; i < NS; i++) for (let r = 0; r < 256; r++) MAP[(i << 8) | r] = (READ[r] << 10) >>> 0;

  // Which two bytes came the last two times after this byte, and after this pair of bytes. Two contexts are made of it.
  const IND1 = new Uint16Array(256), IND2 = new Uint16Array(65536);

  // Repeats. When the last 6, 16, 32 or 64 bytes have stood before, the byte that followed them then is expected
  // again. The longer this goes well, the more it is believed. For a stretch that stood, only three things are kept:
  // a check number, how often it was right, and the one byte that followed. Neither the stretch nor its place is kept.
  let lb = 16;
  const lcap = 17 + level;
  while (lb < lcap && Math.pow(2, lb) < total) lb++;
  const LSH = 32 - lb;
  const LT = [], ML = [];
  for (let g = 0; g < NE; g++) {
    LT.push(new Uint32Array(Math.pow(2, lb)));
    const m = new Uint32Array(NBAND * 4);
    m.fill(g === 0 ? ((3 << 20) << 10) >>> 0 : ((7 << 19) << 10) >>> 0);   // believed at first: 3 times in 4 after 6 bytes, 7 times in 8 after more
    ML.push(m);
  }
  const gli = new Int32Array(NE), glk = new Int32Array(NE), gpred = new Int32Array(NE).fill(-1), glen = new Int32Array(NE);
  const gconf = new Int32Array(NE), gmx = new Int32Array(NE).fill(-1), geb = new Int32Array(NE), gh = new Int32Array(NE);
  let r32 = 0, r64 = 0, out32 = 1, out64 = 1;   // the last 32 and the last 64 bytes, each turned into one number that is kept up to date
  for (let j = 0; j < 64; j++) { if (j < 32) { r32 = (r32 + out32) | 0; out32 = Math.imul(out32, KD); } r64 = (r64 + out64) | 0; out64 = Math.imul(out64, KD); }

  // The five mixers. A mixer has one row of weights for every situation it can be in: how far to trust each of the 28
  // things it is given. SETS says how many situations each one knows. Then the last mixer, which joins the five.
  const SETS = [256, 2048, (NE * NBAND * 2 + 2) * 4, 128, 256];
  const W = [];
  for (let k = 0; k < NC; k++) { const w = new Int32Array(SETS[k] * NI); w.fill(10485); W.push(w); }
  const wo = new Int32Array(NC);
  const sk = new Int32Array(NC + 1);
  const pk = new Int32Array(NC);
  const W2 = new Int32Array(256 * (NC + 1));
  for (let i = 0; i < W2.length; i++) W2[i] = (i % (NC + 1)) < NC ? 13107 : 0;
  let wo2 = 0, sf = 0, pf = 32768;

  // The four correctors. When the last mixer said this much, how often was it really a 1? For every situation it
  // knows, a corrector keeps a curve of 25 points that answers this. It has no expectation of its own.
  const ASZ = [256, 65536, 65536, NE * NBAND * 2 + 2];
  const A = [];
  for (let a = 0; a < NA; a++) {
    const t = new Float64Array(ASZ[a] * 25);
    for (let j = 0; j < 25; j++) {
      const d = (j - 12) * 256;
      const v = SHARE[(d > ST_MAX ? ST_MAX : d < -ST_MAX ? -ST_MAX : d) + 3072] * 65536;
      for (let c = 0; c < ASZ[a]; c++) t[c * 25 + j] = v;
    }
    A.push(t);
  }
  const ai = new Int32Array(NA);

  // What has just passed.
  let c0 = 1, nd = 1, bpos = 0;            // the byte that is coming: its bits so far, those of its half, and how many have come
  let c4 = 0, c8 = 0, c12 = 0, c16 = 0;    // the sixteen bytes before it
  let kind = -1, eh = 0, e1 = 0, e2 = 0;   // runs, which are bytes of one kind in a row: the kind, the run that grows, the two before it

  // The file as rows and cells. Tables and pictures have rows of one length, and cells of one size in them.
  const HM = 131071;
  const H = new Uint8Array(HM + 1);        // the last 131072 bytes, as they came
  const LP = new Int32Array(65536).fill(-1);   // where each pair of bytes stood last
  const CNT = new Uint16Array(65536);          // how often a pair came back after so many bytes
  let pos = 0, width = 0, depth = 1, wCand = 0, wStreak = 0, wMiss = 0;

  function measureBody() {                 // every 4096 bytes: after how many bytes do the same pairs come back most often?
    let bd = 0, bc = 0, sd = 0, sc = 0;
    for (let x = 9; x < 65536; x++) if (CNT[x] > bc) { bc = CNT[x]; bd = x; }
    for (let x = 2; x <= 8; x++) if (CNT[x] > sc) { sc = CNT[x]; sd = x; }
    const held = width ? CNT[width] : 0;
    CNT.fill(0);
    depth = sc >= 512 ? sd : 1;
    if (bc >= 32 && bd === wCand) wStreak++; else { wCand = bd; wStreak = bc >= 32 ? 1 : 0; }
    if (wStreak >= 2) { width = wCand; wMiss = 0; }
    else if (width) { if (held * 4 < bc || held < 8) { if (++wMiss >= 4) width = 0; } else wMiss = 0; }
  }

  function place(LT, h, chk) {             // where a repeat is kept: one of four neighbouring places
    const g = (h >>> LSH) & ~3;
    if ((LT[g] >>> 16) === chk) return g;
    if ((LT[g + 1] >>> 16) === chk) return g + 1;
    if ((LT[g + 2] >>> 16) === chk) return g + 2;
    if ((LT[g + 3] >>> 16) === chk) return g + 3;
    // it is new: an empty place takes it, or else the one of the four that was right least often gives way
    let v = g + ((h >>> 3) & 3), best = (LT[v] >>> 8) & 255;
    for (let k = 0; k < 4 && best > 0; k++) { const c = (LT[g + k] >>> 8) & 255; if (c < best) { best = c; v = g + k; } }
    return v;
  }

  function find(h) {                       // where the records of a context stand in the table
    const chk = h & 255;
    const i = (h >>> HSH) << 4;
    if (T[i] === chk) return i;
    const j = i ^ 16;
    if (T[j] === chk) return j;
    const k = i ^ 32;
    if (T[k] === chk) return k;
    // none of the three belongs to this context: the one that has seen least gives way
    let v = i, e = EVID[T[i + 1]];
    const ej = EVID[T[j + 1]];
    if (ej < e) { v = j; e = ej; }
    if (EVID[T[k + 1]] < e) v = k;
    T.fill(0, v, v + 16);
    T[v] = chk;
    return v;
  }

  function settle() {                      // find the record of each context for the coming bit
    ix[0] = OFF0 + c0;
    ix[1] = OFF1 + ((c4 & 255) << 8) + c0;
    for (let i = 2; i < NS; i++) ix[i] = base[i] + nd;
  }

  function elementEdge() {                 // a whole byte has come
    const c = c0 & 255;

    // repeats: was it the byte that followed the last time?
    for (let g = 0; g < NE; g++) {
      const t = LT[g], e = t[gli[g]];
      let conf = 1;                        // it has stood once; 0 would mean an empty place
      if ((e >>> 16) === glk[g] && (e & 255) === c) { conf = (e >>> 8) & 255; if (conf < 255) conf++; }
      t[gli[g]] = ((glk[g] << 16) | (conf << 8) | c) >>> 0;
      if (gpred[g] === c) { if (glen[g] < 65535) glen[g]++; } else glen[g] = 0;
    }

    // rows and cells: how many bytes ago did this pair of bytes stand last?
    H[pos & HM] = c;
    const pr = ((c4 & 255) << 8) | c, back = pos - LP[pr];
    if (LP[pr] >= 0 && back < 65536 && CNT[back] < 65535) CNT[back]++;
    LP[pr] = pos;
    pos++;
    r32 = (Math.imul(r32, KD) + c + 1 - Math.imul(H[(pos - 33) & HM] + 1, out32)) | 0;
    r64 = (Math.imul(r64, KD) + c + 1 - Math.imul(H[(pos - 65) & HM] + 1, out64)) | 0;
    if ((pos & 4095) === 0) measureBody();

    // this byte has followed the one before it, and the pair before it
    IND1[c4 & 255] = (IND1[c4 & 255] << 8) | c;
    IND2[c4 & 0xffff] = (IND2[c4 & 0xffff] << 8) | c;

    // the bytes that have passed move on by one
    c16 = (c16 << 8) | (c12 >>> 24);
    c12 = (c12 << 8) | (c8 >>> 24);
    c8 = (c8 << 8) | (c4 >>> 24);
    c4 = (c4 << 8) | c;
    const k = c >> 6;                      // its kind: the first two bits of the byte
    if (k === kind) eh = Math.imul(eh ^ (c + 1), KD) + c;
    else { e2 = e1; e1 = eh; kind = k; eh = Math.imul(c + 1, KD) + 77; }

    // The contexts (0, 1 and 2 need no search: no byte, the last one, the last two). First the last 3, 4, 5 and 8 bytes.
    const a4 = Math.imul(c4, KA);
    hs[3] = spread(Math.imul(c4 & 0xffffff, KA) + 3);
    hs[4] = spread(a4 + 4);
    hs[5] = spread((a4 ^ Math.imul(c8 & 0xff, KB)) + 5);
    hs[6] = spread((a4 ^ Math.imul(c8, KB)) + 8);
    // only some of the last four bytes, counted backwards from here
    hs[7] = spread(Math.imul(c4 & 0xffff00, KC) + 9);            // 2nd and 3rd
    hs[8] = spread(Math.imul(c4 & 0xff00ff, KC) + 10);           // 1st and 3rd
    hs[9] = spread(Math.imul(c4 & 0xff0000ff | 0, KC) + 11);     // 1st and 4th
    hs[10] = spread(Math.imul(c4 & 0xff00, KC) + 14);            // 2nd
    hs[11] = spread(Math.imul(c4 & 0xff0000, KC) + 15);          // 3rd
    hs[12] = spread(Math.imul(c4 & 0xff000000 | 0, KC) + 16);    // 4th
    hs[13] = spread(Math.imul(c4 & 0xffff0000 | 0, KC) + 17);    // 3rd and 4th
    // the run that grows: alone, with the one before it, with the two before it, with the second before it only
    const ee = Math.imul(eh, KE);
    hs[14] = spread(ee + 12);
    hs[15] = spread((ee ^ Math.imul(e1, KB)) + 20);
    hs[16] = spread((ee ^ Math.imul(e1, KB) ^ Math.imul(e2, KC)) + 13);
    hs[17] = spread((ee ^ Math.imul(e2, KC)) + 21);
    // what followed this byte, and this pair, the last two times
    hs[18] = spread(Math.imul((IND1[c] << 8) | c, KD) + 23);
    hs[19] = spread((Math.imul(IND2[c4 & 0xffff], KD) ^ Math.imul(c4 & 0xffff, KB)) + 24);
    // the neighbours of the coming byte, if the file has rows
    let N = 0, NW = 0, NN = 0, Wn = 0;
    const wv = width ? 1 : 0;
    if (wv) {
      N = H[(pos - width) & HM];           // above
      NW = H[(pos - width - depth) & HM];  // above, one cell back
      NN = H[(pos - 2 * width) & HM];      // two above
      Wn = H[(pos - depth) & HM];          // one cell back
    }
    hs[20] = spread(Math.imul((N << 16) | (NW << 8) | Wn | (wv << 24), KD) + 32);
    hs[21] = spread(Math.imul((N << 8) | NN | (wv << 16), KD) + 34);
    let g = N + Wn - NW;                   // the byte it would be if this row went on just as the row above did
    if (g < 0) g = 0; else if (g > 255) g = 255;
    hs[22] = spread(Math.imul((g << 8) | ((N + Wn) >> 1) | (wv << 16), KD) + 35);

    base[2] = OFF2 + (c4 & 0xffff) * 272;
    for (let i = 3; i < NS; i++) base[i] = find(hs[i]);

    // repeats: have the last bytes stood before?
    gh[0] = spread((a4 ^ Math.imul(c8 & 0xffff, KB)) + 99);                                      // the last 6
    gh[1] = spread((a4 ^ Math.imul(c8, KB) ^ Math.imul(c12, KC) ^ Math.imul(c16, KE)) + 98);     // the last 16
    gh[2] = spread(r32 + 97);                                                                    // the last 32
    gh[3] = spread(r64 + 96);                                                                    // the last 64
    for (let g = 0; g < NE; g++) {
      const h = gh[g], chk = (h ^ (h >>> 11)) & 0xffff, at = place(LT[g], h, chk), e = LT[g][at];
      glk[g] = chk; gli[g] = at;
      if ((e >>> 16) === chk && (e & 0xff00) !== 0) { gpred[g] = e & 255; const cf = ((e >>> 8) & 255) - 1; gconf[g] = cf > 3 ? 3 : cf; }
      else { gpred[g] = -1; glen[g] = 0; gconf[g] = 0; }
    }

    c0 = 1; nd = 1; bpos = 0;
  }

  function halfEdge() {                    // half of the byte has come: the second half has records of its own
    base[2] = OFF2 + ((c4 & 0xffff) * 17 + 1 + (c0 & 15)) * 16;
    const x = Math.imul(c0, KB);
    for (let i = 3; i < NS; i++) base[i] = find(spread(hs[i] + x));
    nd = 1;
  }

  // the start: nothing has come yet, and every record says that 0 and 1 are equally likely
  base[2] = OFF2;
  for (let i = 3; i < NS; i++) { hs[i] = spread(i); base[i] = find(hs[i]); }
  settle();

  /* How likely is it that the next bit is a 1? The answer is a whole number from 1 to 2097151, as a part of 2^21. */
  function p() {
    // each context: its record, and what such a record means
    for (let i = 0; i < NS; i++) {
      const r = T[ix[i]];
      rc[i] = r;
      st[i] = STRAIN[MAP[(i << 8) | r] >>> 16];
    }
    // each repeat: the next bit of the byte that followed the last time, if the bits so far agree with it
    let ls = 0;                            // the longest repeat that expects something: which one, how long it has gone on, and which bit
    for (let g = 0; g < NE; g++) {
      const pr = gpred[g];
      if (pr >= 0 && ((pr | 256) >>> (8 - bpos)) === c0) {
        const eb = (pr >>> (7 - bpos)) & 1, band = BAND[glen[g]], m = band * 4 + gconf[g];
        geb[g] = eb; gmx[g] = m;
        const s = STRAIN[ML[g][m] >>> 16];
        st[23 + g] = eb ? s : -s;
        ls = 1 + (g * NBAND + band) * 2 + eb;
      } else { gmx[g] = -1; st[23 + g] = 0; }
    }
    st[27] = 256;

    // five mixers: each makes one expectation out of all of them, with the weights of the situation it is in
    const c1 = c4 & 255;
    wo[0] = c0 * NI;                                                    // the bits of this byte so far
    wo[1] = ((bpos << 8) | c1) * NI;                                    // the byte before, and how many bits of this one have come
    wo[2] = (ls * 4 + (bpos >> 1)) * NI;                                // the longest repeat, and how far this byte has come
    wo[3] = ((((c1 >> 6) << 2 | ((c4 >>> 14) & 3)) << 3) | bpos) * NI;  // the kinds of the two bytes before, and how many bits of this one have come
    wo[4] = ((c4 >>> 8) & 255) * NI;                                    // the second byte before
    for (let k = 0; k < NC; k++) {
      const w = W[k], o = wo[k];
      let s = 0;
      for (let i = 0; i < NI; i++) s += (w[o + i] * st[i]) >> 5;
      s >>= 11;
      if (s > ST_MAX) s = ST_MAX; else if (s < -ST_MAX) s = -ST_MAX;
      sk[k] = s;
      pk[k] = SHARE[s + 3072];
    }
    // the last mixer: one expectation out of the five
    sk[NC] = 256;
    wo2 = c0 * (NC + 1);
    let s = 0;
    for (let k = 0; k <= NC; k++) s += (W2[wo2 + k] * sk[k]) >> 5;
    s >>= 11;
    if (s > ST_MAX) s = ST_MAX; else if (s < -ST_MAX) s = -ST_MAX;
    sf = s; pf = SHARE[s + 3072];

    // four correctors: each looks up what such an expectation was worth so far. The mean of the four is the answer
    const at = sf + 3072, lo = at >> 8, wt = at & 255;
    ai[0] = c0 * 25 + lo;
    ai[1] = ((c1 << 8) | c0) * 25 + lo;
    ai[2] = (spread(Math.imul(c4 & 0xffffff, KA) + c0) >>> 16) * 25 + lo;
    ai[3] = ls * 25 + lo;
    let sum = 0;
    for (let a = 0; a < NA; a++) {
      const t = A[a], j = ai[a];
      sum += t[j] * (256 - wt) + t[j + 1] * wt;
      if (wt > 127) ai[a] = j + 1;
    }
    let q = Math.floor(sum / 2097152);
    if (q < 1) q = 1; else if (q > 2097151) q = 2097151;
    return q;
  }

  /* The bit that came. The gap between it and the expectation corrects everything that had one. */
  function update(y) {
    // the mixers: whatever pointed the right way gets more weight, whatever pointed the wrong way gets less
    let e = (((y << 16) - pf) * 24) >> 8;
    if (e > 10 || e < -10) {
      for (let k = 0; k <= NC; k++) {
        let w = W2[wo2 + k] + ((sk[k] * e + 32768) >> 16);
        if (w > 524287) w = 524287; else if (w < -524287) w = -524287;
        W2[wo2 + k] = w;
      }
    }
    for (let k = 0; k < NC; k++) {
      e = (y << 16) - pk[k];
      if (e < 11 && e > -11) continue;     // so small a gap moves nothing
      const w = W[k], o = wo[k];
      for (let i = 0; i < NI; i++) {
        let v = w[o + i] + ((st[i] * e + 32768) >> 16);
        if (v > 524287) v = 524287; else if (v < -524287) v = -524287;
        w[o + i] = v;
      }
    }
    // the contexts: what such a record means is corrected, and the record itself takes in the bit
    const y22 = y << 22;
    for (let i = 0; i < NS; i++) {
      const r = rc[i], m = (i << 8) | r, t = MAP[m], n = t & 1023;
      MAP[m] = (t + (Math.imul((y22 - (t >>> 10)) >> 3, DT[n]) & 0xfffffc00) + (n < 255 ? 1 : 0)) >>> 0;
      T[ix[i]] = NEXT[(r << 1) | y];
    }
    // the repeats: how far each may be believed is corrected, and one that was wrong is silent until the next byte
    for (let g = 0; g < NE; g++) {
      const m = gmx[g];
      if (m < 0) continue;
      const ml = ML[g], t = ml[m], n = t & 1023, hit = (y === geb[g]) ? 4194304 : 0;
      ml[m] = (t + (Math.imul((hit - (t >>> 10)) >> 3, DT[n]) & 0xfffffc00) + (n < 1023 ? 1 : 0)) >>> 0;
      if (y !== geb[g]) gpred[g] = -1;
    }
    // the correctors: the point of the curve that was used moves toward the bit
    const target = y ? 4294967295 : 0;
    for (let a = 0; a < NA; a++) { const t = A[a], j = ai[a]; t[j] += Math.trunc((target - t[j]) * 0.015625); }

    // on to the next bit
    c0 = (c0 << 1) | y; nd = (nd << 1) | y; bpos++;
    if (bpos === 8) elementEdge();
    else if (bpos === 4) halfEdge();
    settle();
  }

  return { p, update };
}

/* How much memory the model takes for a file of this length at this level, in bytes. */
function room(total, level) {
  let tb = 22; const capBits = 21 + level;
  while (tb < capBits && Math.pow(2, tb) < total * 64) tb++;
  let lb = 16; const lcap = 17 + level;
  while (lb < lcap && Math.pow(2, lb) < total) lb++;
  return Math.pow(2, tb) + 65536 * 17 * 16 + 65536 + 256 + NE * 4 * Math.pow(2, lb) + (256 + 65536 * 2 + NE * NBAND * 2 + 2) * 25 * 8 + 1500000;
}

/* ==========================================================================
 * The interval, and the seed. All numbers from x1 to x2 are divided into two parts, one for a 1 and one for a 0, each
 * as large as the bit was expected. The part of the bit that came is kept, and is divided again for the next bit. A bit
 * that was expected keeps nearly everything and costs almost nothing. A surprise keeps little and costs more. When
 * both ends begin with the same byte, that byte is settled: it is written into the seed, and the interval is made wide
 * again. At the end one byte names a place inside what is left. This is arithmetic coding.
 * ======================================================================== */
function checkBytes(data, head) {          // the four check bytes: made from all the data, its length and the head
  let h = (0x5EED5EED ^ Math.imul(head + 1, KB)) | 0;
  for (let i = 0; i < data.length; i++) { h = Math.imul(h ^ data[i], KA); h = (h << 13) | (h >>> 19); }
  return spread(h ^ data.length) >>> 0;
}

const NOT_WHOLE = 'The seed is not whole: it was changed, cut, or put together from something else. Nothing is given out.';

function condense(data, options) {
  const level = Math.max(1, Math.min(9, (options && options.level) || 7));
  const n = data.length;
  const out = new Uint8Array(n + 32);
  let pos = 0;
  out[pos++] = 0x53; out[pos++] = 0xD1;                 // the mark of a seed
  const head = pos++;
  for (let v = n; ;) {                                  // how many bytes the file has, seven bits in each byte
    if (v >= 128) { out[pos++] = (v % 128) | 128; v = Math.floor(v / 128); } else { out[pos++] = v; break; }
  }
  const start = pos;
  let formed = n > 0;
  if (formed) {
    const model = makeModel(n, level);
    const p = model.p, update = model.update;
    const stop = n + 16;                                // a seed that would become longer than the file is given up
    let x1 = 0, x2 = 4294967295;
    outer:
    for (let i = 0; i < n; i++) {
      const c = data[i];
      for (let b = 7; b >= 0; b--) {
        const y = (c >>> b) & 1;
        const xm = x1 + Math.floor((x2 - x1) * p() / 2097152);
        if (y) x2 = xm; else x1 = xm + 1;
        update(y);
        while (((x1 ^ x2) & 0xff000000) === 0) {
          if (pos >= stop) { formed = false; break outer; }
          out[pos++] = x2 >>> 24;
          x1 = (x1 << 8) >>> 0;
          x2 = ((x2 << 8) | 255) >>> 0;
        }
      }
    }
    if (formed) {
      out[pos++] = (x1 % 16777216 === 0) ? (x1 >>> 24) : ((x1 >>> 24) + 1);
      if (pos - start >= n) formed = false;
    }
  }
  if (!formed) {                                        // no shorter form was found: the file is held as it is
    pos = start;
    out.set(data, pos); pos += n;
  }
  out[head] = (FORM << 4) | (formed ? level : 0);
  const cl = checkBytes(data, out[head]);
  out[pos++] = cl >>> 24; out[pos++] = (cl >>> 16) & 255; out[pos++] = (cl >>> 8) & 255; out[pos++] = cl & 255;
  return out.subarray(0, pos);
}

/* What the front of a seed says, without unfolding it. */
function describe(seed) {
  if (seed.length < 8 || seed[0] !== 0x53 || seed[1] !== 0xD1) throw new Error('This is not a seed.');
  const form = seed[2] >> 4, level = seed[2] & 15;
  let pos = 3, n = 0, mul = 1;
  for (;;) {
    if (pos >= seed.length) throw new Error('The seed is cut short.');
    const b = seed[pos++];
    n += (b & 127) * mul;
    if (b < 128) {                                       // the count may be written in one way only: no empty group at its end
      if (b === 0 && mul > 1) throw new Error(NOT_WHOLE);
      break;
    }
    mul *= 128;
    if (mul > 2 ** 49) throw new Error('The seed is damaged.');
  }
  if (seed.length - 4 < pos) throw new Error('The seed is cut short.');
  return { form, level, held: level === 0, length: n, start: pos, end: seed.length - 4 };
}

function unfold(seed) {
  const d = describe(seed);
  if (d.form !== FORM) throw new Error('This seed was formed under another rule (form ' + d.form + '). It is not opened.');
  const n = d.length, end = d.end;
  let pos = d.start;
  // a file that is held as it is has exactly this length; any other seed can only stand for so many bytes
  if (d.held ? end - pos !== n : n > (end - pos + 4) * 1500000) throw new Error(NOT_WHOLE);
  const out = new Uint8Array(n);
  if (d.held) {
    out.set(seed.subarray(pos, end));
  } else if (n > 0) {
    const model = makeModel(n, d.level);
    const p = model.p, update = model.update;
    let x1 = 0, x2 = 4294967295, x = 0;
    const stop = end + 3;                               // a whole seed is read exactly up to here, never further
    for (let i = 0; i < 4; i++) { x = x * 256 + (pos < end ? seed[pos] : 0); pos++; }
    for (let i = 0; i < n; i++) {
      let c = 0;
      for (let b = 0; b < 8; b++) {
        const xm = x1 + Math.floor((x2 - x1) * p() / 2097152);
        const y = x <= xm ? 1 : 0;
        if (y) x2 = xm; else x1 = xm + 1;
        update(y);
        while (((x1 ^ x2) & 0xff000000) === 0) {
          x1 = (x1 << 8) >>> 0;
          x2 = ((x2 << 8) | 255) >>> 0;
          x = ((x << 8) | (pos < end ? seed[pos] : 0)) >>> 0;
          pos++;
          if (pos > stop) throw new Error(NOT_WHOLE);  // read past its own end: it cannot be whole
        }
        c = (c << 1) | y;
      }
      out[i] = c;
    }
    // the seed must end exactly where and how it ended when it was made
    const last = (x1 % 16777216 === 0) ? (x1 >>> 24) : ((x1 >>> 24) + 1);
    if (pos - 3 !== end || seed[end - 1] !== last) throw new Error(NOT_WHOLE);
  } else throw new Error(NOT_WHOLE);
  const cl = checkBytes(out, seed[2]);
  const want = ((seed[end] << 24) | (seed[end + 1] << 16) | (seed[end + 2] << 8) | seed[end + 3]) >>> 0;
  if (cl !== want) throw new Error(NOT_WHOLE);
  return out;
}

module.exports = { condense, unfold, describe, room, FORM };

/* ========================================================================== */
if (require.main === module) {
  const fs = require('fs');
  const args = process.argv.slice(2);
  const usage = 'Seed, form ' + FORM + '\n' +
    '  node seed.js condense <file> [seed file] [--level 1..9]   make a seed of a file\n' +
    '  node seed.js unfold   <seed file> [file] [--over]         make the file again from its seed\n' +
    '  node seed.js check    <seed file>                         unfold in memory only, and say whether the seed is whole\n' +
    'Level sets how much memory the model may take (7 unless said otherwise). The seed remembers its level.\n';
  /* What is dropped on one of the two .bat files. Windows puts a name with an & but without a space in no quote marks, and the
   * command window cuts it there. The whole line, which the .bat file hands on, still has it. */
  if (args[0] === '--dropped-on') {
    const path = require('path'), bat = args[1], line = process.env.SEED_LINE || '';
    let i = line.toLowerCase().indexOf(path.join(__dirname, bat).toLowerCase()), names = [];
    if (i >= 0) {
      let t = line.slice(i + path.join(__dirname, bat).length).replace(/^"/, '');
      if ((t.match(/"/g) || []).length % 2) t = t.replace(/"\s*$/, '');
      names = [...t.matchAll(/"([^"]*)"|([^\s"]+)/g)].map((m) => m[1] || m[2]).filter(Boolean);
    }
    const whole = names.length && names.every((n) => path.isAbsolute(n) && fs.existsSync(n)) ? names : args.slice(2);
    if (!whole.length) {
      console.log(bat === 'UNFOLD.bat' ? 'Drag a .seed file onto UNFOLD.bat to make the file again.\nThe file is written beside the seed, without the .seed ending.\nIf a file of that name is already there, nothing is written.' : 'Drag a file onto CONDENSE.bat to make its seed.\nThe seed is written beside the file, with .seed added to its name.');
      process.exit(0);
    }
    if (whole.length > 1) console.log('One file at a time. This is the first one: ' + whole[0]);
    args.splice(0, args.length, bat === 'UNFOLD.bat' ? 'unfold' : 'condense', whole[0]);
  }
  let level = 7;
  const li = args.indexOf('--level');
  if (li >= 0) { level = parseInt(args[li + 1], 10) || 7; args.splice(li, 2); }
  const oi = args.indexOf('--over');
  const over = oi >= 0;
  if (over) args.splice(oi, 1);
  const act = args[0], src = args[1];
  if (!['condense', 'unfold', 'check'].includes(act) || !src) { process.stdout.write(usage); process.exit(act ? 1 : 0); }
  const t0 = Date.now();
  const secs = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';
  try {
    if (act === 'condense') {
      const dst = args[2] || src + '.seed';
      if (fs.existsSync(dst) && !over) throw new Error('Not written: ' + dst + ' already exists (add --over to replace it).');
      const data = fs.readFileSync(src);
      const seed = condense(data, { level });
      fs.writeFileSync(dst, seed);
      const pct = data.length ? (100 * seed.length / data.length).toFixed(2) + '% of its size' : 'empty';
      console.log(`${data.length} -> ${seed.length} bytes (${pct}) in ${secs()}` + ((seed[2] & 15) === 0 ? '\nHeld as it is: this data admitted no shorter form.' : '') + '\n' + dst);
    } else if (act === 'unfold') {
      const dst = args[2] || (src.endsWith('.seed') ? src.slice(0, -5) : src + '.out');
      if (fs.existsSync(dst) && !over) throw new Error('Not written: ' + dst + ' already exists (add --over to replace it).');
      const out = unfold(fs.readFileSync(src));
      fs.writeFileSync(dst, out);
      console.log(`${out.length} bytes in ${secs()}, the check bytes agree\n${dst}`);
    } else {
      const seed = fs.readFileSync(src);
      const d = describe(seed);
      const out = unfold(seed);
      console.log(`form ${d.form}, ${d.held ? 'held as it is' : 'level ' + d.level}, ${seed.length} -> ${out.length} bytes in ${secs()}, the check bytes agree`);
    }
  } catch (e) {
    console.error(e.message || String(e));
    process.exit(1);
  }
}
