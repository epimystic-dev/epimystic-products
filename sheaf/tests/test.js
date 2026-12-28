/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* What Sheaf must do, tried many times.   node tests/test.js */
const crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const H = require('../source/sheaf.js'), I = H.inside, B = require('./byhand.js');
let good = 0; const bad = [];
const ok = (c, what) => { if (c) good++; else bad.push(what); };
const rnd = (n) => crypto.randomInt(n), pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const show = (c) => c.words.join(' ');
const WORDS = 'river lamp of the quiet stone under seven keys and one door never opened by a single hand'.split(' ');
const KINDS = [
  () => Array.from({ length: 4 + rnd(12) }, () => pick('0123456789')).join(''),
  () => crypto.randomBytes(8 + rnd(48)).toString('hex'),
  () => crypto.randomBytes(8 + rnd(20)).toString('hex').toUpperCase(),
  () => Array.from({ length: 1 + rnd(14) }, () => pick(WORDS)).join(' '),
  () => crypto.randomBytes(6 + rnd(24)).toString('base64').replace(/[+/=]/g, '-'),
  () => Array.from({ length: 1 + rnd(60) }, () => String.fromCharCode(32 + rnd(95))).join(''),
  () => Array.from({ length: 1 + rnd(30) }, () => pick(['अ', 'आ', 'क', 'ಕ', 'த', 'é', 'ß', '漢', '🙂', ' ', 'x'])).join(''),
  () => 'vessel.o.' + crypto.randomBytes(8).toString('hex') + '.' + crypto.randomBytes(56).toString('hex'),
  () => 'a', () => ' ', () => '\n', () => '\ufeffx',
];
const secret = () => pick(KINDS)();

/* the parts */
ok(H.sound(), 'the page would refuse to start');
for (let n = 0; n < 400; n++) { const b = crypto.randomBytes(n < 200 ? n : rnd(3000)); ok(Buffer.from(I.sha256(b)).equals(crypto.createHash('sha256').update(b).digest()), 'sha256 of ' + b.length); }
ok(new Set(I.EXP.slice(0, 4095)).size === 4095, 'the field has 4,095 values besides zero');
{ let all = true; for (let v = 0; v < 4096; v++) if (I.fromWord(I.toWord(v)) !== v) all = false; ok(all, 'every value has its own word'); }
for (let i = 0; i < 3000; i++) { const a = rnd(4096), b = rnd(4096), c = rnd(4096); ok(I.mul(a, b ^ c) === (I.mul(a, b) ^ I.mul(a, c)) && I.mul(a, I.mul(b, c)) === I.mul(I.mul(a, b), c) && (!a || I.mul(a, I.inv(a)) === 1), 'field laws'); }

/* any k of n, in any order, bring it back; k - 1 are refused */
let sets = 0, subsets = 0;
for (let n = 2; n <= 9; n++) for (let k = 2; k <= n; k++) for (let round = 0; round < 6; round++) {
  const s = secret(), cards = H.makeCards(s, k, n, round & 1 ? 'dice 4 2 6 1' : '');
  sets++;
  for (const some of H.choose(cards, k)) { subsets++; const r = H.bringBack(shuffle(some)); ok(r.text === s, `${k} of ${n}`); }
  const few = H.bringBack(shuffle(cards).slice(0, k - 1)); ok(few.problem === 'more' && few.have === k - 1 && few.need === k, 'too few');
  const typed = cards.map((c) => H.readCard(show(c))); ok(typed.every((t, i) => t.card && t.card.number === i + 1 && !t.changed.length), 'cards read as written');
  ok(cards.every((c) => c.words.length % 4 === 0 && c.words.length === H.howLong(s)), 'full rows');
}
{ const s = secret(), cards = H.makeCards(s, 16, 31); ok(H.bringBack(shuffle(cards).slice(0, 16)).text === s, '16 of 31'); ok(H.bringBack(cards.slice(0, 15)).problem === 'more', '15 of 31'); }
{ const s = 'long '.repeat(400), cards = H.makeCards(s, 2, 3); ok(H.bringBack([cards[2], cards[1]]).text === s, 'the longest'); }
{ const s = '漢'.repeat(2000), cards = H.makeCards(s, 2, 2); ok(H.bringBack(cards).text === s, 'the longest in another writing'); }
for (const wrong of [() => H.makeCards('', 2, 3), () => H.makeCards('x', 1, 3), () => H.makeCards('x', 4, 3), () => H.makeCards('x', 2, 32), () => H.makeCards('x'.repeat(2001), 2, 3), () => H.makeCards('\ud800', 2, 3)]) { let threw = false; try { wrong(); } catch { threw = true; } ok(threw, 'refuses what cannot be held'); }

/* misread cards */
const other = (v) => { let w; do w = rnd(4096); while (w === v); return w; };
const text = (v) => v.map((x) => (x < 0 ? '?' : I.toWord(x))).join(' ');
const count = { one: 0, two: 0, lost4: 0, mix: 0, missing: 0, twice: 0, swapped: 0 };
for (let round = 0; round < 40; round++) {
  const c = pick(H.makeCards(secret(), 2, 3)), n = c.values.length, same = (t) => t.card && t.card.values.join() === c.values.join();
  for (let p = 0; p < n; p++) { const v = c.values.slice(); v[p] = other(v[p]); const t = H.readCard(text(v)); ok(same(t) && t.changed.join() === '' + p, 'one word wrong'); count.one++; }
  for (let i = 0; i < 60; i++) { const [a, b] = shuffle([...v0(n)]), v = c.values.slice(); v[a] = other(v[a]); v[b] = other(v[b]); ok(same(H.readCard(text(v))), 'two words wrong'); count.two++; }
  for (let i = 0; i < 30; i++) { const v = c.values.slice(); shuffle([...v0(n)]).slice(0, 4).forEach((p) => { v[p] = -1; }); ok(same(H.readCard(text(v))), 'four words unreadable'); count.lost4++; }
  for (let i = 0; i < 30; i++) { const v = c.values.slice(), [a, b, d] = shuffle([...v0(n)]); v[a] = -1; v[b] = -1; v[d] = other(v[d]); ok(same(H.readCard(text(v))), 'two unreadable and one wrong'); count.mix++; }
  for (let p = 0; p < n; p++) { const v = c.values.slice(); v.splice(p, 1); ok(same(H.readCard(text(v))), 'one word left out'); count.missing++; }
  for (let p = 0; p < n; p++) { const v = c.values.slice(); v.splice(p, 0, v[p]); ok(same(H.readCard(text(v))), 'one word written twice'); count.twice++; }
  for (let p = 0; p + 1 < n; p++) { const v = c.values.slice(); [v[p], v[p + 1]] = [v[p + 1], v[p]]; ok(same(H.readCard(text(v))), 'two neighbours exchanged'); count.swapped++; }
}
function* v0(n) { for (let i = 0; i < n; i++) yield i; }

/* too much is wrong: it may be refused, it may never give out something else */
let refused = 0, silent = 0;
for (let i = 0; i < 6000; i++) {
  const s = secret(), cards = H.makeCards(s, 2, 2), v = cards[0].values.slice();
  shuffle([...v0(v.length)]).slice(0, 3 + rnd(5)).forEach((p) => { v[p] = other(v[p]); });
  const t = H.readCard(text(v)); if (!t.card) { refused++; continue; }
  const r = H.bringBack([t.card, cards[1]]); if (r.problem) refused++; else if (r.text !== s) silent++;
}
ok(silent === 0, silent + ' wrong secrets given out');

/* a card that is whole but wrong is named, when there is one card more than needed */
let named = 0;
for (let i = 0; i < 400; i++) {
  const k = 2 + rnd(3), n = k + 1 + rnd(3), s = secret(), cards = H.makeCards(s, k, n), w = rnd(n);
  const v = cards[w].values.slice(0, -4); v[3 + rnd(v.length - 3)] ^= 1 + rnd(4095);
  const liar = H.readCard(text(v.concat(I.mendWords(v)))).card, all = shuffle(cards.map((c, j) => (j === w ? liar : c)));
  const r = H.bringBack(all); if (r.text === s && r.wrong.length === 1 && r.wrong[0].number === w + 1) named++;
  const only = H.bringBack([liar, ...cards.filter((_, j) => j !== w).slice(0, k - 1)]); ok(only.problem === 'does not close', 'a wrong card among the fewest');
}
ok(named === 400, 'a wrong card was named ' + named + ' times of 400');

/* cards of two sets; the same card twice; a lost card made again; one card more */
for (let i = 0; i < 200; i++) {
  const k = 2 + rnd(3), s = secret(), a = H.makeCards(s, k, k + 1), b = H.makeCards(s, k, k + 1);
  ok(H.bringBack([...a.slice(0, k - 1), b[k]]).problem === 'more', 'cards of two sets do not mix');
  ok(H.bringBack([a[0], a[0], ...a.slice(1, k - 1)]).problem === 'more', 'one card twice is one card');
  const some = shuffle(a).slice(0, k), again = H.cardAgain(some, 1 + rnd(k + 1)); ok(again.values.join() === a[again.number - 1].values.join(), 'a lost card again');
  const more = H.cardAgain(some, 20); ok(H.bringBack([more, ...a.slice(0, k - 1)]).text === s, 'one card more');
}

/* a card held by people in its turn, three sets deep, all cards on one table in any order */
let nested = 0;
for (let i = 0; i < 300; i++) {
  const s = secret(), k = 2 + rnd(2), top = H.makeCards(s, k, k + 1), inner = H.makeCards(top[0], 2, 3), deep = H.makeCards(inner[1], 2, 2);
  const table = shuffle([...top.slice(1, k), inner[0], ...deep]).map((c) => H.readCard(show(c)).card);
  const r = H.gather(table); ok(r.texts.length === 1 && r.texts[0] === s && r.opened.length === 3 && !r.open.length, 'three sets deep'); if (r.texts[0] === s) nested++;
  const gone = pick(table), less = H.gather(table.filter((c) => c !== gone)); ok(!less.texts.length && less.open.length >= 1, 'three sets deep, one card less');
  const mixed = H.gather(shuffle([...table, ...H.makeCards('another', 2, 3).slice(1)])); ok(mixed.texts.length === 2 && mixed.texts.includes(s) && mixed.texts.includes('another'), 'two sets on one table');
}

/* people who carry more: the groups named as enough are exactly those that are, by trying every group */
for (let i = 0; i < 400; i++) {
  const w = Array.from({ length: 2 + rnd(5) }, () => 1 + rnd(3)), total = w.reduce((a, b) => a + b), need = 2 + rnd(Math.max(1, Math.min(15, total) - 1)); if (need > total) continue;
  const groups = H.enough(w, need).map((g) => g.reduce((s, j) => s | (1 << j), 0)); let right = true;
  for (let set = 0; set < 1 << w.length; set++) { const has = w.reduce((s, x, j) => (set & (1 << j) ? s + x : s), 0) >= need; if (has !== groups.some((g) => (g & set) === g)) right = false; }
  ok(right, 'which people are enough');
}
/* the end of a set: with that many cards gone no choice of the rest is enough, with one less there still is */
for (let n = 2; n <= 12; n++) for (let k = 2; k <= n; k++) ok(n - H.toEnd(k, n) < k && n - (H.toEnd(k, n) - 1) >= k, 'when a set has ended');

/* ---- what an examiner who had not made it broke, on 23 December 2026. Every one of these once went wrong. ---- */

/* a source of chance that is dead, stuck, or gives the same row each time: every card would be the secret in other words. No card may be made, but cards can still be brought back */
for (const dead of [(a) => a, (a) => a.fill(43981), (a) => { a.forEach((_, i) => { a[i] = i * 40503; }); return a; }, undefined]) {
  const self = { crypto: dead && { getRandomValues: dead } }; vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'source', 'sheaf.js'), 'utf8'), vm.createContext({ self, TextEncoder, TextDecoder }));
  let made = null; try { made = self.Sheaf.makeCards('blue key', 3, 5, 'dice 4 2 6 1'); } catch {} ok(self.Sheaf.sound() && !made, 'no true chance, no cards');
}

/* someone who has once seen the secret makes a card that passes the check with true ones and brings back something else. Exactly enough cards cannot show it; the honest cards must never be accused */
const whole = (v) => v.concat(I.mendWords(v)), typed = (v) => H.readCard(text(v)).card, FORGED = 200; let believed = 0, undecided = 0, cleared = 0;
for (let i = 0; i < FORGED; i++) {
  const k = 2 + rnd(3), s = 'The will is with number ' + (1000 + rnd(9000)), lie = 'The will is with number ' + (1000 + rnd(9000)), cards = H.makeCards(s, k, k + 2), body = I.toBody(s), want = I.toBody(lie), others = Array.from({ length: k - 1 }, (_, j) => j + 2);
  const v = cards[0].values.slice(0, -4), mine = others.reduce((p, x) => I.mul(p, I.div(x, 1 ^ x)), 1); body.forEach((b, w) => { v[3 + w] ^= I.div(b ^ want[w], mine); }); const liar = typed(whole(v));
  if (H.bringBack(shuffle([liar, ...cards.slice(1, k)])).text === lie) believed++;
  if (lie === s || H.bringBack(shuffle([liar, ...cards.slice(1, k + 1)])).problem === 'two answers') undecided++;
  const r = H.bringBack(shuffle([liar, ...cards.slice(1)])); if (r.text === s && (lie === s || r.wrong.map((c) => c.number).join() === '1')) cleared++;
}
ok(believed === FORGED && undecided === FORGED && cleared === FORGED, `a forged card: ${believed} believed among exactly enough, ${undecided} stopped by one card more, ${cleared} named by two more`);

/* two different cards with one number, one of them false: the true one is found, in whatever order they are typed */
for (let i = 0; i < 200; i++) { const s = secret(), k = 2 + rnd(3), cards = H.makeCards(s, k, k), v = cards[0].values.slice(0, -4); v[3 + rnd(v.length - 3)] ^= 1 + rnd(4095); const liar = typed(whole(v)), r = H.bringBack(shuffle([liar, ...cards])); ok(r.text === s && r.wrong.length === 1 && r.wrong[0] === liar && r.twice.join() === '1', 'two cards with one number'); }

/* one false card in a large set, at every place */
for (const [k, n] of [[9, 18], [16, 31]]) { const s = secret(), cards = H.makeCards(s, k, n); for (let p = 0; p < n; p++) { const v = cards[p].values.slice(0, -4); v[4] ^= 99; const r = H.bringBack(cards.map((c, j) => (j === p ? typed(whole(v)) : c))); ok(r.text === s && r.wrong.map((c) => c.number).join() === '' + (p + 1), `one false card of ${n}, ${k} needed`); } }

/* "whole" has to be true. Cards spoiled beyond what can be mended: they are refused, or the page says that nothing is left to check them with */
let whole0 = 0, unsure = 0; const SPOILED = 4000;
for (let i = 0; i < SPOILED; i++) {
  const c = pick(H.makeCards('The blue key is under the third stone. ' + rnd(1e6), 2, 2)), [unknown, wrong, out, twice] = pick([[4, 1, 0, 0], [3, 1, 0, 0], [2, 2, 0, 0], [0, 3, 0, 0], [1, 2, 1, 0], [2, 2, 0, 1], [0, 0, 3, 0], [2, 0, 3, 0], [0, 2, 1, 0], [0, 3, 0, 1]]);
  const v = c.values.slice(), p = shuffle([...v0(v.length)]); p.slice(0, unknown).forEach((q) => { v[q] = -1; }); p.slice(unknown, unknown + wrong).forEach((q) => { v[q] = other(v[q]); }); for (let j = 0; j < out; j++) v.splice(rnd(v.length), 1); for (let j = 0; j < twice; j++) { const q = rnd(v.length); v.splice(q, 0, v[q]); }
  const r = H.readCard(text(v)); if (r.card && r.card.values.join() !== c.values.join()) { if (r.unsure) unsure++; else whole0++; }
}
ok(whole0 <= SPOILED / 1000, `${whole0} spoiled cards were called whole`);
for (let i = 0; i < 100; i++) { const c = H.makeCards(secret(), 2, 2)[0], v = c.values.slice(); shuffle([...v0(v.length)]).slice(0, 4).forEach((p) => { v[p] = -1; }); const r = H.readCard(text(v)); ok(r.unsure && r.card.values.join() === c.values.join(), 'four unreadable words: filled in, and said to be unchecked'); }

/* three misread words can look like one or two others. How often? The mending is a sum, so the mistakes alone can be tried, on a card of zeros */
const looks = {}; for (const [n, tries, least, most] of [[40, 400000, 4, 45], [100, 200000, 25, 110]]) { let hit = 0; const any = (m) => Math.floor(Math.random() * m); for (let i = 0; i < tries; i++) { const c = new Array(n).fill(0); let set = 0; while (set < 3) { const p = any(n); if (!c[p]) { c[p] = 1 + any(4095); set++; } } if (I.mend(c)) hit++; } looks[n] = [hit, tries]; ok(hit >= least && hit <= most, `three misread words of ${n} looked whole ${hit} times`); }

/* a slip in a card of any length, not only in short ones */
{ const c = H.makeCards('The long story of the blue key. '.repeat(40), 2, 2)[1]; for (let i = 0; i < 40; i++) { const p = rnd(c.values.length), v = c.values.slice(); if (i % 2) v.splice(p, 1); else v.splice(p, 0, v[p]); const r = H.readCard(text(v)); ok(c.values.length > 400 && r.card && r.card.values.join() === c.values.join(), 'a slip in a long card'); } }

/* what people type and paste: other keyboards, other words around it, more than one card in one field */
{ const [a, b, c] = H.makeCards('The blue key is under the third stone. 4711', 2, 3), w = a.words, rows = [...v0(w.length / 4)].map((r) => w.slice(4 * r, 4 * r + 4).join(' ')), one = (t, what) => { const r = H.readCard(t); ok(r.card && r.cards.length === 1 && !r.unsure && r.card.values.join() === a.values.join(), what); };
  one(show(a).toUpperCase().replace(/I/g, '\u0130'), 'capital letters of a Turkish keyboard'); one(show(a).replace(/i/g, '\u0131'), 'small letters of a Turkish keyboard'); one(show(a).replace(/[a-z]/g, (q) => String.fromCharCode(q.charCodeAt(0) + 0xfee0)), 'wide letters'); one(w.map((x, i) => (i === 5 || i === 9 ? '\uff1f' : x)).join(' '), 'wide question marks'); one(show(a).replace(/[aiou]/g, (q) => q + '\u0301'), 'letters with accents'); one(w.join('\u200b '), 'signs no one sees');
  one('Hi mum, here is my card: ' + show(a) + ' love, Devi', 'a card in a message'); one(rows.map((r, i) => `[23/12/26, 21:0${i}] Meera: ${r}`).join('\n'), 'a card in many messages'); one('House safe\nCard 1 of 3, kept by Rani\n' + rows.map((r, i) => i + 1 + ' ' + r).join('\n') + '\nAny 2 of the 3 cards of this set bring back what they hold. This card alone tells nothing.', 'a whole sheet copied');
  const two = H.readCard(show(a) + '\n\n' + show(c)); ok(two.cards.map((k) => k.number).join() === '1,3' && H.bringBack(two.cards).text === 'The blue key is under the third stone. 4711', 'two cards in one field are two cards'); const same = H.readCard(show(b) + ' ' + show(b)); ok(same.cards.length === 2 && H.bringBack(same.cards).problem === 'more', 'one card twice in one field'); }
/* so many cards in one field that their words can no longer be told apart by their place: whole they are read, with a word misread nothing false is called whole */
{ const cards = H.makeCards('The long story of the blue key. '.repeat(40), 2, 9), all = cards.flatMap((c) => c.values), r = H.readCard(text(all)), v = all.slice(); v[77] = other(v[77]); const q = H.readCard(text(v)); ok(all.length > 4095 && r.cards.length === 9 && H.bringBack(r.cards.slice(3, 5)).problem === undefined, 'nine long cards in one field'); ok(!q.cards || q.cards.every((k) => cards.some((c) => c.values.join() === k.values.join())), 'nine long cards, one word misread'); }
{ let made = null; try { made = H.cardAgain(H.makeCards('a', 2, 3), 1.5); } catch {} ok(!made, 'there is no card 1.5'); }

/* a set that passes the check, but whose text is broken: refused, and nothing stops */
{ const bits = '0000' + '1'.padStart(13, '0') + '11111111', body = Array.from({ length: 5 }, (_, i) => parseInt(bits.padEnd(60, '0').slice(12 * i, 12 * i + 12), 2)), h = crypto.createHash('sha256').update(Buffer.concat([Buffer.from('sheaf-1'), ...body.map((v) => Buffer.from([v >> 8, v & 255]))])).digest(), all = body.concat([0, 1, 2, 3].map((i) => (h[2 * i] * 256 + h[2 * i + 1]) % 4096));
  let r = null; try { r = H.gather([1, 2].map((x) => typed(whole([544 + x, 7, 9, ...all.map((v, i) => v ^ I.mul(i + 11, x))])))); } catch {} ok(r && !r.texts.length, 'a broken text inside a set that passes the check'); }

/* people without whom it cannot be brought back, by trying every group of the others */
for (let i = 0; i < 400; i++) { const w = Array.from({ length: 2 + rnd(5) }, () => 1 + rnd(4)), total = w.reduce((a, b) => a + b), need = 2 + rnd(Math.min(16, total) - 1), must = w.map((_, i) => i).filter((p) => { for (let set = 0; set < 1 << w.length; set++) if (!(set & (1 << p)) && w.reduce((s, x, j) => (set & (1 << j) ? s + x : s), 0) >= need) return false; return true; }); ok(H.cannotMiss(w, need).join() === must.join(), 'who cannot be missed'); }

/* the printed method alone, done by hand, brings back the same cards; and its two examples show every wrong reading that no check would notice */
let hand = 0; const HAND = 300, METHOD = B.method(H.EXAMPLE), KINDS_PRINTED = B.part(METHOD, 'Kinds')[2], kindsMet = new Set();
for (let i = 0; i < HAND; i++) {
  const s = i < 16 ? ['कथा', '4711', '12-07 #4', 'e07a', 'BEEF', "ravi's desk", 'k7.m_2x', 'XK3-9QT', 'Rt7 kQ', 'pA$~\n', '0', '000', 'Z', '-', "''", 'A'][i] : secret(), k = 2 + rnd(4), top = H.makeCards(s, k, k + rnd(3)), use = shuffle(top).slice(0, k); kindsMet.add(I.toBody(s)[0] >> 8);
  const deep = i % 3 ? [] : H.makeCards(use.pop(), 2, 3).slice(1), deeper = i % 6 ? [] : H.makeCards(deep.pop(), 3, 3); let r; try { r = B.byHand(shuffle([...use, ...deep, ...deeper]).map((c) => c.words), KINDS_PRINTED); } catch (e) { r = e.message; }
  if (r === s) hand++; else bad.push('by hand: ' + JSON.stringify(r) + ' for ' + JSON.stringify(s));
}
ok(kindsMet.size === 10, 'every kind of writing was met by hand');
{ const E = H.EXAMPLE, rows = E.cards.map((c) => c.split(' ').map(B.number)), cards = rows.map((c) => c.slice(0, -4)), v = B.values(cards), r = B.read(v.slice(0, -4), KINDS_PRINTED), two = B.read(E.second.values, KINDS_PRINTED), words = B.part(METHOD, 'Examples')[1];
  ok(rows.every((c) => !B.zeros(c).some(Boolean)) && B.factors(cards).join() === '2088,2089' && v.join() === E.values.join() && B.check(v) && r.text === E.holds && r.number === E.number && r.bits === 37 && r.kind === 7 && r.count === 7, 'the first printed example');
  ok(two.text === E.second.holds && two.bits === 72 && two.kind === 8 && two.count === 12 && !/1/.test(r.rest + two.rest), 'the second printed example'); ok(['2088 and 2089', '37 bits', '72 bits', 'the count is 12', E.number, E.holds, E.second.holds].every((x) => words.includes(x)), 'the numbers beside the examples');
  for (const [name, slip] of Object.entries({ 'one bit too many': { bits: 1 }, 'one bit too few': { bits: -1 }, 'zeros in front dropped': { front: true }, 'the number ends at its last 1': { end: true }, 'bits counted by a rounded logarithm': { log: true }, 'a number type that rounds': { float: true }, 'a number type of 64 bits': { short: true }, 'signs counted from 1': { signs: (q) => q && '\u0000' + q }, 'hyphen before space': { signs: (q) => q && q.replace(' -', '- ') } })) ok(B.read(v.slice(0, -4), KINDS_PRINTED, slip).text !== E.holds || B.read(E.second.values, KINDS_PRINTED, slip).text !== E.second.holds, 'no example shows: ' + name);
  const ascii = [...B.part(METHOD, 'Kinds')[1].matchAll(/(new line|space|#|apostrophe|comma|hyphen|full stop|slash|colon|underscore) (?:is sign )?(\d+)/g)]; ok(ascii.length === 10 && ascii.every(([, n, c]) => B.NAMED[n].charCodeAt(0) === Number(c)), 'the ASCII numbers printed'); ok(B.times(2, 2048) === 83 && B.over(1, 2) === 2089, 'the products printed'); }

/* the second program, written apart from the first, reads the same cards */
let second = 0; const both = 300;
{
  const jobs = Array.from({ length: both }, (_, i) => {
    const k = 2 + rnd(3), n = k + rnd(3), s = secret(), set = shuffle(H.makeCards(s, k, n)).slice(0, k);
    return { s, cards: shuffle(i % 3 ? set : [...set.slice(1), ...H.makeCards(set[0], 2, 3).slice(1)]).map(show) };
  });
  /* and it stops with a sentence, not with a fault: a word that is none, a card that does not fit the others */
  const [a, b, c] = H.makeCards('blue key', 2, 3), v = c.values.slice(0, -4); v[4] ^= 7; jobs.push({ stop: 'Row 1, word 2', cards: [show(a).replace(/^(\w+) \w+/, '$1 kimx'), show(b)] }, { stop: 'Not all of these cards fit', cards: [show(a), show(b), text(whole(v))] }, { stop: 'only 3 words', cards: ['kimu bado sovi'] });
  const code = 'import sys, json\nsys.path.insert(0, sys.argv[1])\nimport restore\ndef one(job):\n    try: return restore.restore([restore.read(c) for c in job["cards"]])\n    except SystemExit as e: return "stop: " + str(e)\nprint(json.dumps([one(j) for j in json.load(sys.stdin)]))';
  const out = JSON.parse(execFileSync('python', ['-B', '-X', 'utf8', '-c', code, path.join(__dirname, '..')], { input: JSON.stringify(jobs), encoding: 'utf8' }));
  for (const j of jobs.splice(both)) ok(out[jobs.length + ['Row', 'Not', 'onl'].indexOf(j.stop.slice(0, 3))].startsWith('stop: ') && out[jobs.length + ['Row', 'Not', 'onl'].indexOf(j.stop.slice(0, 3))].includes(j.stop), 'restore.py: ' + j.stop);
  jobs.forEach((j, i) => { if (out[i] === j.s) second++; else bad.push('restore.py gave ' + JSON.stringify(out[i]) + ' for ' + JSON.stringify(j.s)); });
}

console.log(`${sets} sets of cards, ${subsets} ways of choosing enough of them: all brought the secret back`);
console.log(`misread cards mended: ${count.one} with one wrong word, ${count.two} with two, ${count.swapped} with two exchanged, ${count.lost4} with four unreadable, ${count.mix} with two unreadable and one wrong, ${count.missing} with a word left out, ${count.twice} with a word written twice`);
console.log(`cards with 3 to 7 wrong words: 6000 tries, ${refused} refused, ${silent} gave out a wrong secret`);
console.log(`three sets deep: ${nested} of 300 brought back. A false card named: ${named} of 400. restore.py, written apart, read the same cards: ${second} of ${both}`);
console.log(`a card forged by someone who had seen the secret, ${FORGED} times: with one card more nothing was given out ${undecided} times, with two more it was named ${cleared} times`);
console.log(`cards spoiled beyond mending: ${SPOILED}, called whole all the same: ${whole0}, filled in and said to be unchecked: ${unsure}`);
console.log(`three misread words that look like a whole card: ${Object.entries(looks).map(([n, [h, t]]) => `${h} of ${t.toLocaleString('en')} with ${n} words`).join(', ')}`);
console.log(`the printed method alone, done by hand: ${hand} of ${HAND} sets brought back`);
/* the numbers of the last good run; README and paper take theirs from here */
if (!bad.length) { const dir = path.join(__dirname, '..', 'results'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'test.json'), JSON.stringify({ checks: good, sets, subsets, mended: count, refused, nested, named, second, both, forged: FORGED, undecided, cleared, spoiled: SPOILED, wronglyWhole: whole0, unsure, looksWhole: looks, byHand: hand, byHandOf: HAND }, null, 1)); }
console.log(bad.length ? `\n${bad.length} FAILED, for example: ${bad.slice(0, 5).join('; ')}` : `\n${good} checks, all held`);
process.exitCode = bad.length ? 1 : 0;
