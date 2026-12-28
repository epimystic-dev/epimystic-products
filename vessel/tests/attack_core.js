/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Attacks on the core of Formation (the 21 cells and the rounds).

   Run:  node vessel/tests/attack_core.js            the full battery (a few minutes)
         node vessel/tests/attack_core.js quick      a shorter pass

   Each attack is run against the core with FEWER rounds than the cipher uses
   (1, 2, 3 ...) and against the full 21.  The point is to find the largest
   number of rounds at which each attack still tells the cells from pure
   chance.  The distance from that number to 21 is the margin.

   What this cannot do: prove that no better attack exists.  Nothing run on
   one machine can. */
'use strict';
const path = require('path');
const F = require(path.join(__dirname, '..', 'web', 'formation.js'));
const { W, BITS, ALARM, fresh, pOfZ, many, pop32, streamTests } = require('./chance.js');

const QUICK = process.argv[2] === 'quick';
const FULL = F.ROUNDS;

/* ---- 1. one bit changed: does every other bit change half the time? ----- */

function avalanche(r, N) {
  const cnt = new Uint32Array(BITS), a = new Uint32Array(W), b = new Uint32Array(W);
  let maxz = 0, flips = 0;
  for (let j = 0; j < BITS; j++) {
    cnt.fill(0);
    for (let n = 0; n < N; n++) {
      fresh(a); b.set(a); b[j >> 5] ^= 1 << (j & 31);
      F.mix(a, r); F.mix(b, r);
      for (let k = 0; k < W; k++) {
        let d = a[k] ^ b[k];
        while (d) { const low = d & -d; cnt[k * 32 + 31 - Math.clz32(low)]++; d ^= low; }
      }
    }
    for (let k = 0; k < BITS; k++) {
      flips += cnt[k];
      const z = Math.abs(cnt[k] - N / 2) / Math.sqrt(N / 4);
      if (z > maxz) maxz = z;
    }
  }
  return { p: many(pOfZ(maxz), BITS * BITS), note: `share changed ${(flips / (BITS * BITS * N)).toFixed(4)}, worst pair ${maxz.toFixed(1)} sd` };
}

/* ---- 2. sums over a cube: are the rounds of low degree? ----------------- */

function cubeSum(r, idx, trials) {
  const d = idx.length, base = new Uint32Array(W), cur = new Uint32Array(W), s = new Uint32Array(W), acc = new Uint32Array(W);
  let ones = 0;
  for (let t = 0; t < trials; t++) {
    fresh(base); cur.set(base); acc.fill(0);
    const top = 2 ** d;
    for (let v = 0; v < top; v++) {
      s.set(cur); F.mix(s, r);
      for (let k = 0; k < W; k++) acc[k] ^= s[k];
      const bit = idx[31 - Math.clz32((v + 1) & -(v + 1))];
      if (bit !== undefined) cur[bit >> 5] ^= 1 << (bit & 31);
    }
    for (let k = 0; k < W; k++) ones += pop32(acc[k]);
  }
  return ones / (BITS * trials);
}

function cubes(r, dims, trials) {
  let worst = 1, note = [];
  for (const d of dims) {
    const shapes = {
      scattered: Array.from(fresh(new Uint32Array(64))).map((x) => x % 224).filter((x, i, all) => all.indexOf(x) === i).slice(0, d),
      'low bits of one cell': Array.from({ length: d }, (_, i) => i),
      'top bits of the cells': Array.from({ length: d }, (_, i) => (i % 7) * 32 + 31 - Math.floor(i / 7)),
    };
    for (const [name, idx] of Object.entries(shapes)) {
      const share = cubeSum(r, idx, trials);
      const z = (share - 0.5) * Math.sqrt(4 * BITS * trials);
      const p = pOfZ(z);
      if (p < worst) worst = p;
      if (p < ALARM) note.push(`${d}-cube, ${name}: ones ${share.toFixed(3)}`);
    }
  }
  return { p: many(worst, dims.length * 3), note: note.join('; ') || `cubes up to ${Math.max(...dims)} bits sum as chance does` };
}

/* ---- 3. does any one bit out follow any one bit in? --------------------- */

function linear(r, N) {
  const words = N >> 5, a = new Uint32Array(W), x = new Uint32Array(W);
  const inB = new Uint32Array(BITS * words), outB = new Uint32Array(BITS * words);
  for (let n = 0; n < N; n++) {
    fresh(a); x.set(a); F.mix(x, r);
    const w = n >> 5, m = 1 << (n & 31);
    for (let k = 0; k < W; k++) {
      let d = a[k];
      while (d) { const low = d & -d; inB[(k * 32 + 31 - Math.clz32(low)) * words + w] |= m; d ^= low; }
      d = x[k];
      while (d) { const low = d & -d; outB[(k * 32 + 31 - Math.clz32(low)) * words + w] |= m; d ^= low; }
    }
  }
  let maxz = 0;
  for (let i = 0; i < BITS; i++) {
    for (let o = 0; o < BITS; o++) {
      let h = 0;
      for (let w = 0, ia = i * words, oa = o * words; w < words; w++) h += pop32(inB[ia + w] ^ outB[oa + w]);
      const z = Math.abs(h - N / 2) / Math.sqrt(N / 4);
      if (z > maxz) maxz = z;
    }
  }
  return { p: many(pOfZ(maxz), BITS * BITS), note: `strongest tie between one bit in and one bit out ${maxz.toFixed(1)} sd` };
}

/* ---- 4. turned in, turned out? ------------------------------------------ */

function rotational(r, N) {
  const a = new Uint32Array(W), b = new Uint32Array(W);
  let worst = 1, note = '';
  for (const k of [1, 2, 7, 8, 16, 31]) {
    let agree = 0;
    for (let n = 0; n < N; n++) {
      fresh(a);
      for (let i = 0; i < W; i++) b[i] = (a[i] << k) | (a[i] >>> (32 - k));
      F.mix(a, r); F.mix(b, r);
      for (let i = 0; i < W; i++) agree += 32 - pop32(((a[i] << k) | (a[i] >>> (32 - k))) ^ b[i]);
    }
    const z = (2 * agree - BITS * N) / Math.sqrt(BITS * N), p = pOfZ(z);
    if (p < worst) { worst = p; note = `turn by ${k}: agreement ${(agree / (BITS * N)).toFixed(4)}`; }
  }
  return { p: many(worst, 6), note };
}

/* ---- 5. do equal cells stay equal cells? -------------------------------- */

function symmetric(r, N) {
  const a = new Uint32Array(W), three = new Uint32Array(3);
  let agree = 0, ones = 0;
  for (let n = 0; n < N; n++) {
    fresh(three);
    for (let i = 0; i < W; i++) a[i] = three[(i / 7) | 0];
    F.mix(a, r);
    for (let p = 0; p < 3; p++) for (let i = 1; i < 7; i++) agree += 32 - pop32(a[p * 7] ^ a[p * 7 + i]);
    for (let i = 0; i < W; i++) ones += pop32(a[i]);
  }
  const zA = (2 * agree - 18 * 32 * N) / Math.sqrt(18 * 32 * N), zO = (2 * ones - BITS * N) / Math.sqrt(BITS * N);
  return { p: many(Math.min(pOfZ(zA), pOfZ(zO)), 2), note: `cells of a part still alike in ${(agree / (18 * 32 * N)).toFixed(4)} of bits` };
}

/* ---- 6. a long stream from the plainest inputs -------------------------- */

function stream(r, megabytes, keyed) {
  const blocks = Math.floor((megabytes << 20) / 84), out = new Uint32Array(blocks * W), s = new Uint32Array(W);
  const key = keyed ? fresh(new Uint32Array(W)) : new Uint32Array(W);
  for (let b = 0; b < blocks; b++) {
    s.set(key); s[0] ^= b; s[1] ^= (b / 4294967296) | 0;
    F.mix(s, r);
    out.set(s, b * W);
  }
  return out;
}

function streams(r, megabytes) {
  const failed = [];
  let worst = 1;
  for (const keyed of [false, true]) {
    const res = streamTests(stream(r, megabytes, keyed));
    for (const [name, p] of Object.entries(res)) {
      if (p < worst) worst = p;
      if (p < ALARM / 20) failed.push(name + (keyed ? '' : ' (cells of zero)'));
    }
  }
  return { p: many(worst, 20), note: failed.length ? 'fails: ' + [...new Set(failed)].join(', ') : `${2 * megabytes} MB, 10 tests twice, all as chance` };
}

/* ---- the run ------------------------------------------------------------ */

const sizes = QUICK
  ? { ava: 512, cube: [8, 12, 16], trials: 2, lin: 4096, rot: 4000, mb: 8, mbFull: 16 }
  : { ava: 4096, cube: [8, 12, 16, 20, 22], trials: 3, lin: 32768, rot: 40000, mb: 64, mbFull: 256 };
const attacks = [
  ['one bit changed', (r) => avalanche(r, sizes.ava)],
  ['sums over cubes', (r) => cubes(r, r === FULL && !QUICK ? [8, 12, 16, 20] : sizes.cube, sizes.trials)],
  ['one bit in, one bit out', (r) => linear(r, sizes.lin)],
  ['turned in, turned out', (r) => rotational(r, sizes.rot)],
  ['equal cells', (r) => symmetric(r, sizes.rot)],
  ['long stream', (r) => streams(r, r === FULL ? sizes.mbFull : sizes.mb)],
];
const rounds = QUICK ? [1, 2, 3, 4, FULL] : [1, 2, 3, 4, 5, 6, 8, FULL];
const lastSeen = {};
const t0 = Date.now();
for (const r of rounds) {
  console.log(`\n${r} round${r > 1 ? 's' : ''}${r === FULL ? ' (the cipher)' : ''}`);
  for (const [name, run] of attacks) {
    const res = run(r), seen = res.p < ALARM;
    if (seen) lastSeen[name] = r;
    console.log(`  ${seen ? 'DETECTED' : 'as chance'}  ${name.padEnd(28)} p=${res.p.toExponential(1)}  ${res.note}`);
  }
}
console.log('\nHow far each attack reached:');
let reach = 0;
for (const [name] of attacks) {
  const r = lastSeen[name] || 0;
  reach = Math.max(reach, r);
  console.log(`  ${name.padEnd(28)} ${r ? `still works at ${r}` : 'never worked'}`);
}
console.log(`\nThe furthest any of these attacks reached is ${reach} round${reach === 1 ? '' : 's'}; the cipher uses ${FULL}.`);
console.log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
if (lastSeen[attacks[0][0]] === FULL || reach === FULL) { console.log('AN ATTACK WORKS AGAINST THE FULL CIPHER.'); process.exit(1); }
