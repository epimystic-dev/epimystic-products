/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* This is part of test.js and secrecy.js, not a test of its own: someone who has only the printed sheet.
 *
 * This file knows nothing of sheaf.js. It takes the method as it is printed below every card (from source/page.js), reads the list of kinds out of
 * that text, and does the rest as the text says: multiplying bit by bit, dividing by trying, one step after the other. If sheaf.js or the printed
 * words are changed so that they no longer agree, the cards do not come back here, and tests/test.js fails. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

/* ---- the printed text ---- */
const page = fs.readFileSync(path.join(__dirname, '..', 'source', 'page.js'), 'utf8').replace(/\r/g, ''), said = /const EX = Sheaf\.EXAMPLE, METHOD = (\[[\s\S]*?\n  \]);/.exec(page)[1];
const method = (EX) => new Function('EX', 'return ' + said)(EX), part = (M, head) => M.find((p) => p[0] === head);
const from = (a, z) => { let s = ''; for (let c = a.charCodeAt(0); c <= z.charCodeAt(0); c++) s += String.fromCharCode(c); return s; };
const NAMED = { space: ' ', hyphen: '-', 'full stop': '.', slash: '/', colon: ':', '#': '#', comma: ',', apostrophe: "'", 'new line': '\n', underscore: '_' };
/* "0 to 9, a to z, space, full stop" becomes the row of signs it names; the base printed beside it must be their number */
function signsOf([kind, base, words]) {
  const n = Number(/^base (\d+)$/.exec(base)?.[1]); if (kind === 0 || kind === 15) return null;
  const s = words.split(', ').map((w) => (/^the 95 signs of ASCII from space to ~$/.test(w) ? from(' ', '~') : /^(.) to (.)$/.test(w) ? from(w[0], w.at(-1)) : NAMED[w.replace(/ last$/, '')] ?? '?!')).join('');
  if (s.includes('?!') || s.length !== n || new Set(s).size !== n) throw new Error(`kind ${kind} is printed with base ${n}, but ${s.length} signs are named`);
  return s;
}

/* ---- the special arithmetic ---- */
const times = (a, b) => { let r = 0; for (let i = 11; i >= 0; i--) { r *= 2; if (r >= 4096) r ^= 4179; if ((b >> i) & 1) r ^= a; } return r; };
const turned = new Map(), over = (a, b) => { if (!turned.has(b)) { let i = 1; while (times(i, b) !== 1) i++; turned.set(b, i); } return times(a, turned.get(b)); };
const number = (w) => 'bdfghjklmnprstvz'.indexOf(w[0]) * 256 + 'aiou'.indexOf(w[1]) * 64 + 'bdfghjklmnprstvz'.indexOf(w[2]) * 4 + 'aiou'.indexOf(w[3]);
const zeros = (values) => [1, 2, 4, 8].map((x) => values.reduce((s, v) => times(s, x) ^ v, 0));                // of a card without a misread word

/* the values of one set, from exactly as many cards as are needed. A card is a row of numbers, here without its last four. */
const needed = (c) => Math.floor((c[0] - 512) / 32) + 1, own = (c) => (c[0] - 512) % 32;
const factors = (cards) => cards.map((c) => cards.reduce((p, o) => (o === c ? p : times(p, over(own(o), own(c) ^ own(o)))), 1));
const values = (cards) => { const f = factors(cards); return cards[0].slice(3).map((_, w) => cards.reduce((s, c, i) => s ^ times(c[3 + w], f[i]), 0)); };
function check(v) { const h = crypto.createHash('sha256').update(Buffer.concat([Buffer.from('sheaf-1'), ...v.slice(0, -4).map((x) => Buffer.from([x >> 8, x & 255]))])).digest(); return v.slice(-4).every((x, i) => x === (h[2 * i] * 256 + h[2 * i + 1]) % 4096); }
/* slip: a wrong reading of the text, to see whether the printed examples show it */
function read(v, kinds, slip = {}) {
  const row = v.map((x) => x.toString(2).padStart(12, '0')).join(''), kind = parseInt(row.slice(0, 4), 2), count = parseInt(row.slice(4, 17), 2), entry = kinds.find((k) => k[0] === kind);
  if (kind === 15) return { card: Array.from({ length: count }, (_, i) => parseInt(row.slice(17 + 12 * i, 29 + 12 * i), 2)) };
  const base = BigInt(entry[1].slice(5)), signs = slip.signs ? slip.signs(signsOf(entry)) : signsOf(entry), bits = slip.end ? row.lastIndexOf('1') - 16 : slip.log ? Math.floor(Math.log2(Number(base ** BigInt(count) - 1n))) + 1 : (base ** BigInt(count) - 1n).toString(2).length + (slip.bits || 0);
  let n = BigInt('0b' + row.slice(17, 17 + bits)); if (slip.float) n = BigInt(Number(n)); if (slip.short) n = BigInt.asUintN(64, n);
  const digits = []; for (let i = 0; i < count && (n || !slip.front); i++) { digits.unshift(Number(n % base)); n /= base; }
  return { kind, count, bits, number: BigInt('0b' + row.slice(17, 17 + bits)).toString(), rest: row.slice(17 + bits), text: signs ? digits.map((d) => signs[d]).join('') : Buffer.from(digits).toString('utf8') };
}
/* cards of one or more sets, as rows of words: what do they hold? A card that comes out of a set is laid with the others. */
function byHand(cards, kinds) {
  const table = cards.map((c) => c.map(number)); for (const c of table) if (zeros(c).some(Boolean)) throw new Error('a word is misread'); for (const [i, c] of table.entries()) table[i] = c.slice(0, -4);
  const done = new Set(); for (;;) {
    const set = table.map((c) => table.filter((o) => o[1] === c[1] && o[2] === c[2])).find((s) => s.length >= needed(s[0]) && !done.has(s[0][1] + ' ' + s[0][2])); if (!set) return null;
    done.add(set[0][1] + ' ' + set[0][2]); const v = values(set.slice(0, needed(set[0]))); if (!check(v)) throw new Error('the last four values do not agree');
    const r = read(v.slice(0, -4), kinds); if (r.card) table.push(r.card); else return r.text;
  }
}
module.exports = { method, part, signsOf, byHand, read, values, factors, check, number, zeros, times, over, NAMED };
