/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* Do too few cards tell anything?   node tests/secrecy.js
 *
 * Where the cases can be counted, every single one is counted. Where they are too many, it is shown what a card is made of, and that
 * the equations a person with too few cards is left with have exactly one solution for every secret.
 *
 * For a person who holds k-1 cards, and for every secret there could be, it counts how many ways the chance values
 * could have fallen so that exactly those cards came out. If the count is the same for every secret, the cards
 * favour none of them: whoever holds them knows what they knew before. */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const H = require('../source/sheaf.js'), I = H.inside, { times, over } = require('./byhand.js');
let good = true; const numbers = { small: 0 };

/* the real field, two cards needed: one card in hand. 4,096 secrets, 4,096 chance values, every card number */
{
  let cases = 0;
  for (let x = 1; x <= H.MOST; x++) {
    const seen = new Uint8Array(4096 * 4096);
    for (let s = 0; s < 4096; s++) for (let a = 0; a < 4096; a++) { seen[I.at(s, [a], x, I.mul) * 4096 + s]++; cases++; }
    if (!seen.every((c) => c === 1)) good = false;
  }
  numbers.counted = cases; console.log(`2 needed, 1 in hand, the field of the cards: ${cases.toLocaleString('en')} cases. For every word that can stand on a card, each of the 4,096 secrets fits in exactly 1 way: ${good}`);
}

/* the same code over a small field of 16 values, where every case can be counted for more cards */
const E = [], L = []; for (let i = 0, x = 1; i < 15; i++) { E[i] = x; L[x] = i; x <<= 1; if (x & 16) x ^= 19; }
const mul = (a, b) => (a && b ? E[(L[a] + L[b]) % 15] : 0);
for (const need of [2, 3, 4]) {
  const xs = Array.from({ length: need + 2 }, (_, i) => i + 1), chances = 16 ** (need - 1); let cases = 0, same = true;
  for (const held of H.choose(xs, need - 1)) {
    const seen = new Uint32Array(chances * 16);
    for (let s = 0; s < 16; s++) for (let c = 0; c < chances; c++) {
      const above = Array.from({ length: need - 1 }, (_, i) => (c >> (4 * i)) & 15);
      let view = 0; for (const x of held) view = view * 16 + I.at(s, above, x, mul);
      seen[view * 16 + s]++; cases++;
    }
    if (!seen.every((n) => n === 1)) same = false;
  }
  good = good && same; numbers.small += cases;
  console.log(`${need} needed, ${need - 1} in hand, a field of 16: ${cases.toLocaleString('en')} cases, every choice of cards. Each secret fits in exactly 1 way: ${same}`);
}

/* the field of the cards, for every number needed that the page allows (2 to 16). These cases are too many to be counted one by one, so it goes in two steps,
   with a multiplication of its own, bit by bit. First: what is a card made of? sheaf.js is given a source of chance whose every value is known here. */
{
  const given = [], self = { crypto: { getRandomValues: (a) => { for (let i = 0; i < a.length; i++) { a[i] = crypto.randomInt(65536); given.push(a[i] & 4095); } return a; } } };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'source', 'sheaf.js'), 'utf8'), vm.createContext({ self, TextEncoder, TextDecoder })); let cards = 0, fine = true;
  for (let need = 2; need <= 16; need++) for (const text of ['4711', 'The blue key is under the third stone.']) {
    given.length = 0; const count = Math.min(31, need + 5), set = self.Sheaf.makeCards(text, need, count), secret = I.toBody(text), chance = given.slice(32), above = chance.slice(2);      // 32 values only show that the source is alive; 2 are the mark of the set
    if (above.length !== secret.length * (need - 1)) fine = false;
    for (const c of set) { cards++; const x = c.number; if (c.values[1] !== chance[0] || c.values[2] !== chance[1]) fine = false; secret.forEach((s, w) => { let y = s, p = 1; for (let j = 0; j < need - 1; j++) { p = times(p, x); y ^= times(above[w * (need - 1) + j], p); } if (y !== c.values[3 + w]) fine = false; }); }
  }
  good = good && fine; console.log(`2 to 16 needed, the field of the cards: ${cards} cards. Every word is the word of the secret plus chance values of its own, each used once: ${fine}`);
  /* Second: with one card fewer than needed in hand, can the chance values be found for every secret, and in only one way? That is so when these equations can be solved. */
  const solvable = (xs) => { const A = xs.map((x) => { const r = []; let p = 1; for (let j = 0; j < xs.length; j++) { p = times(p, x); r.push(p); } return r; }); for (let c = 0; c < A.length; c++) { const r = A.findIndex((q, i) => i >= c && q[c]); if (r < 0) return false; [A[c], A[r]] = [A[r], A[c]]; for (let i = c + 1; i < A.length; i++) if (A[i][c]) { const f = over(A[i][c], A[c][c]); for (let j = c; j < A.length; j++) A[i][j] ^= times(f, A[c][j]); } } return true; };
  const all = Array.from({ length: H.MOST }, (_, i) => i + 1); let choices = 0, one = true; for (const k of [1, 2, 3]) for (const xs of H.choose(all, k)) { choices++; if (!solvable(xs)) one = false; }
  for (let i = 0; i < 3000; i++) { const xs = all.slice(); for (let j = xs.length - 1; j > 0; j--) { const q = crypto.randomInt(j + 1); [xs[j], xs[q]] = [xs[q], xs[j]]; } choices++; if (!solvable(xs.slice(0, 4 + (i % 12)))) one = false; }
  good = good && one; numbers.cards = cards; numbers.choices = choices; console.log(`2 to 16 needed, one card fewer in hand: ${choices.toLocaleString('en')} choices of cards. Each secret fits in exactly 1 way: ${one}`);
}

/* and the other side: with enough cards only one secret fits */
{
  const need = 3, view = new Map(); let one = true;
  for (let s = 0; s < 16; s++) for (let c = 0; c < 256; c++) { const v = [1, 2, 3].map((x) => I.at(s, [c & 15, c >> 4], x, mul)).join(); if (view.has(v) && view.get(v) !== s) one = false; view.set(v, s); }
  good = good && one; console.log(`3 needed, 3 in hand, a field of 16: only one secret fits: ${one}`);
}

/* what is left: is the chance really laid over every word?  The words of cards of one secret, against even chance */
{
  const n = 4096, hits = new Uint32Array(n); let total = 0;
  for (let i = 0; i < 9000; i++) for (const v of H.makeCards('the same words every time', 3, 4)[i % 4].values.slice(1, -4)) { hits[v]++; total++; }
  const each = total / n, chi = hits.reduce((s, h) => s + (h - each) ** 2 / each, 0), z = (chi - (n - 1)) / Math.sqrt(2 * (n - 1));
  const fine = Math.abs(z) < 5; good = good && fine;
  console.log(`one secret, 9,000 cards, ${total.toLocaleString('en')} words: every word as often as chance gives (${z.toFixed(2)} standard deviations): ${fine}`);
}
if (good) { const dir = path.join(__dirname, '..', 'results'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'secrecy.json'), JSON.stringify(numbers, null, 1)); }
console.log(good ? '\ntoo few cards tell nothing but the length' : '\nNOT AS IT SHOULD BE');
process.exitCode = good ? 0 : 1;
