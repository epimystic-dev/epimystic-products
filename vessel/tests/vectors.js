/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Prints what the browser cipher makes of fixed inputs, for
   tests/test_formation.py to compare with the Python cipher. */
'use strict';
const path = require('path');
const F = require(path.join(__dirname, '..', 'web', 'formation.js'));

const fill = (n, seed) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + seed * 101 + (i >> 3)) & 255);
const key = fill(56, 1), moment = fill(28, 2);
const out = {};

for (const n of [0, 1, 27, 28, 29, 55, 56, 57, 200, 1000]) {
  const data = fill(n, 3);
  out['form' + n] = F.hex(F.form(data));
  out['derive' + n] = F.hex(F.derive(key, data));
  const sealed = F.sealAt(key, 'scope/' + n, data, moment);
  out['seal' + n] = F.hex(sealed);
  const back = F.unseal(key, 'scope/' + n, sealed);
  if (F.hex(back) !== F.hex(data)) throw new Error('did not read back at ' + n);
}
out.form_long = F.hex(F.form('vessel', 100));

// many cases of every shape; one digest of all of them (the digest is only a test tool)
const digest = require('crypto').createHash('sha256');
for (let i = 0; i < 400; i++) {
  const k = fill(56, i + 10), m = fill(28, i + 11), scope = fill((i * 7) % 61, i + 12), words = fill((i * 13) % 301, i + 13);
  digest.update(F.sealAt(k, scope, words, m));
  digest.update(F.derive(k, scope, 1 + (i % 120)));
  digest.update(F.form(words, 1 + (i % 120)));
}
// the bare cells, those that say how far to turn forced to their edges
for (let i = 0; i < 300; i++) {
  const s = new Uint32Array(new Uint8Array(fill(84, i + 20)).buffer);
  if (i % 3 === 0) for (let k = 14; k < 21; k++) s[k] &= ~31;          // every turn nought
  if (i % 3 === 1) for (let k = 14; k < 21; k++) s[k] |= 31;           // every turn thirty-one
  F.mix(s, 1 + (i % 21));
  digest.update(new Uint8Array(s.buffer));
}
out.many = digest.digest('hex');

// speed, for the size limit on files
const big = fill(4 << 20, 4);
const t0 = Date.now();
const sealedBig = F.sealAt(key, 'speed', big, moment);
const t1 = Date.now();
F.unseal(key, 'speed', sealedBig);
const t2 = Date.now();
out.speed = { seal_mb_s: +(4 / ((t1 - t0) / 1000)).toFixed(1), unseal_mb_s: +(4 / ((t2 - t1) / 1000)).toFixed(1) };

process.stdout.write(JSON.stringify(out));
