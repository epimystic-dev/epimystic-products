/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Sheaf: a secret that no one holds.
 *
 * A secret is turned into cards. Any k of the n cards bring it back; fewer than k tell nothing
 * about it. That is not a matter of computing power: for every possible secret of the same length
 * there are exactly as many ways to have arrived at the cards in hand (tests/secrecy.js counts them).
 *
 * Nothing here is a cipher and nothing is imported. DESIGN.md says which parts are old and known,
 * and which are its own.
 *
 *   field     the 4,096 values of 12 bits, with an addition and a multiplication
 *   word      one value written as four letters: consonant, vowel, consonant, vowel
 *   body      the secret as values, with four values that check it
 *   card      three words that say which card it is, one word for each value of the body,
 *             and four words that mend the card when it is misread
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('crypto').webcrypto);
  else root.Sheaf = make(root.crypto);
})(typeof self !== 'undefined' ? self : this, function (chance) {
  'use strict';

  /* ---- the field ------------------------------------------------------------------------- */

  const SIZE = 4096, ORDER = SIZE - 1, POLY = 0x1053;         // x^12 + x^6 + x^4 + x + 1
  const EXP = new Uint16Array(2 * ORDER), LOG = new Uint16Array(SIZE);
  for (let i = 0, x = 1; i < ORDER; i++) { EXP[i] = EXP[i + ORDER] = x; LOG[x] = i; x <<= 1; if (x & SIZE) x ^= POLY; }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const inv = (a) => { if (!a) throw new Error('nothing divides by zero'); return EXP[ORDER - LOG[a]]; };
  const div = (a, b) => mul(a, inv(b));

  /* ---- SHA-256, written out so that the page needs nothing from the browser ----------------- */

  const primes = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n); return p; })();
  const fraction = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
  const K = primes.map((p) => fraction(Math.cbrt(p))), H0 = primes.slice(0, 8).map((p) => fraction(Math.sqrt(p)));
  function sha256(bytes) {
    const n = bytes.length, total = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(total), w = new Uint32Array(64), h = H0.slice();
    m.set(bytes); m[n] = 0x80;
    const v = new DataView(m.buffer);
    v.setUint32(total - 8, Math.floor(n / 536870912)); v.setUint32(total - 4, (n << 3) >>> 0);
    const r = (x, c) => (x >>> c) | (x << (32 - c));
    for (let at = 0; at < total; at += 64) {
      for (let i = 0; i < 16; i++) w[i] = v.getUint32(at + 4 * i);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) >>> 0;
      }
      let [a, b, c, d, e, f, g, q] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (q + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        q = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      [a, b, c, d, e, f, g, q].forEach((x, i) => { h[i] = (h[i] + x) >>> 0; });
    }
    const out = new Uint8Array(32), o = new DataView(out.buffer);
    h.forEach((x, i) => o.setUint32(4 * i, x));
    return out;
  }

  /* ---- words ----------------------------------------------------------------------------- */

  const CON = 'bdfghjklmnprstvz', VOW = 'aiou';
  const toWord = (v) => CON[v >> 8] + VOW[(v >> 6) & 3] + CON[(v >> 2) & 15] + VOW[v & 3];
  function fromWord(w) {                                                // -1 when it is no word of ours
    if (w.length !== 4) return -1;
    const a = CON.indexOf(w[0]), b = VOW.indexOf(w[1]), c = CON.indexOf(w[2]), d = VOW.indexOf(w[3]);
    return a < 0 || b < 0 || c < 0 || d < 0 ? -1 : (a << 8) | (b << 6) | (c << 2) | d;
  }
  /* Reads what a person typed: numbers of rows and signs are passed over, letters run together are
     cut into fours, and a word that cannot be read ("?", "ki?o", "qxle") is kept as unknown.
     Letters of other keyboards (wide ones, ones with an accent, the Turkish i) are taken for the plain ones. */
  function readWords(text) {
    const out = [], plain = String(text).normalize('NFKD').replace(/[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]/g, '').toLowerCase().replace(/\u0131/g, 'i');
    for (const t of plain.split(/[^a-z?]+/)) {
      if (!t) continue;
      if (t.length > 4 && t.length % 4 === 0 && !t.includes('?')) for (let i = 0; i < t.length; i += 4) out.push(fromWord(t.slice(i, i + 4)));
      else out.push(/^\?+$/.test(t) ? -1 : fromWord(t));
    }
    return out;
  }

  /* ---- the four words that mend a card ------------------------------------------------------
     A card is a polynomial that is zero at EXP[0..3]. When it is not, the four values it has there (its troubles)
     tell what is wrong. A word that cannot be read uses up one of the four, a wrong word two: where it stands, and
     what it was. Only what is left over checks the result. So with four unreadable words nothing checks the others,
     and whoever reads the card has to be told that. */

  const MEND = 4, LEAST = 13, DOUBT = 1 / 1000;                          // words on the shortest card; above this doubt a mended card is not simply called whole
  const GEN = (() => {                                                 // (x - e0)(x - e1)(x - e2)(x - e3), highest first
    let g = [1];
    for (let i = 0; i < MEND; i++) { const n = g.concat(0); for (let j = 0; j < g.length; j++) n[j + 1] ^= mul(g[j], EXP[i]); g = n; }
    return g;
  })();
  function mendWords(values) {
    const rest = new Array(MEND).fill(0);
    for (const v of values) {
      const lead = v ^ rest.shift(); rest.push(0);
      if (lead) for (let j = 0; j < MEND; j++) rest[j] ^= mul(GEN[j + 1], lead);
    }
    return rest;
  }
  const seen = (v) => (v < 0 ? 0 : v), none = (S) => S.every((x) => !x);
  function troubles(c) {                                               // four zeros when the card is whole
    return Array.from({ length: MEND }, (_, i) => c.reduce((s, v) => mul(s, EXP[i]) ^ seen(v), 0));
  }
  /* Which places explain the troubles S of a card of n words?  known: the places that cannot be read. Each of them is
     taken out of the four in turn. If nothing is left, they explain it all. Else what is left must point to one word
     more or, when all four are still there, to two. most: how many further words may be wrong. */
  function explain(S, known, n, most) {
    let T = S; for (const p of known) { const x = EXP[(n - 1 - p) % ORDER]; T = T.slice(1).map((t, i) => t ^ mul(x, T[i])); }
    if (none(T)) return known;
    if (most && T.length > 1 && T[0] && T[1]) {
      const x = div(T[1], T[0]), p = n - 1 - LOG[x];
      if (p >= 0 && !known.includes(p) && T.every((t, i) => !i || t === mul(x, T[i - 1]))) return known.concat(p);
    }
    return most > 1 && T.length === MEND ? twoWrong(S, n) : null;
  }
  /* Solves for the values at the places in question. The places are known; this is plain elimination. */
  function solve(c, places, S) {
    const n = c.length, m = places.length;
    const A = Array.from({ length: MEND }, (_, i) => places.map((p) => EXP[(i * (n - 1 - p)) % ORDER]).concat(S[i]));
    for (let col = 0, row = 0; col < m; col++, row++) {
      const piv = A.findIndex((r, i) => i >= row && r[col]);
      if (piv < 0) return null;
      [A[row], A[piv]] = [A[piv], A[row]];
      const f = inv(A[row][col]);
      A[row] = A[row].map((x) => mul(x, f));
      for (let i = 0; i < MEND; i++) if (i !== row && A[i][col]) { const g = A[i][col]; A[i] = A[i].map((x, j) => x ^ mul(g, A[row][j])); }
    }
    if (A.slice(m).some((r) => r[m])) return null;                      // the rest must agree as well
    const out = c.slice();
    places.forEach((p, i) => { out[p] ^= A[i][m]; });
    return out;
  }
  /* c: values, -1 for unknown. Gives { values, changed: [places], doubt } or null. doubt: how many cards one would expect to
     be explained like this by accident, when tries different explanations are looked at. */
  function mend(c, S = troubles(c), most = 2, tries = 1) {
    const lost = []; c.forEach((v, i) => { if (v < 0) lost.push(i); });
    const places = lost.length <= MEND && explain(S, lost, c.length, most); if (!places) return null;
    const values = solve(c.map(seen), places, S), wrong = places.length - lost.length;
    return values && { values, changed: places.slice().sort((a, b) => a - b), doubt: (tries * c.length ** wrong) / (wrong || 1) / SIZE ** (MEND - lost.length - wrong) };
  }
  /* Two wrong words: their places are the two zeros of a small polynomial made from the four troubles. */
  function twoWrong(S, n) {
    const det = mul(S[1], S[1]) ^ mul(S[0], S[2]);
    if (!det) return null;
    const s1 = div(mul(S[0], S[3]) ^ mul(S[1], S[2]), det), s2 = div(mul(S[1], S[3]) ^ mul(S[2], S[2]), det);
    const at = [];
    for (let p = 0; p < n; p++) { const x = EXP[(n - 1 - p) % ORDER]; if (!(mul(x, x) ^ mul(s1, x) ^ s2)) at.push(p); }
    return at.length === 2 ? at : null;
  }
  /* A word left out, or one written twice, moves every later word, so each place is tried. The sums before and after
     every place are kept; so a long card is looked through as quickly as a short one. */
  function slips(v) {
    const n = v.length, lost = [], found = new Map(), before = [[0, 0, 0, 0]], after = []; after[n] = before[0];
    v.forEach((x, i) => { if (x < 0) lost.push(i); before.push(before[i].map((s, j) => mul(s, EXP[j]) ^ seen(x))); });
    for (let i = n - 1; i >= 0; i--) after[i] = after[i + 1].map((s, j) => s ^ mul(seen(v[i]), EXP[(j * (n - 1 - i)) % ORDER]));
    for (const [kind, gone] of [['missing', 0], ['extra', 1]]) {
      const N = n + 1 - 2 * gone; if (N % 4 || N < LEAST || lost.length > MEND) continue;      // a card is always full rows of four
      for (let i = 0; i <= n - gone; i++) {
        const S = before[i].map((s, j) => mul(s, EXP[(j * (N - i)) % ORDER]) ^ after[i + gone][j]);
        const known = lost.filter((p) => !gone || p !== i).map((p) => (p < i ? p : p + 1 - 2 * gone)).concat(gone ? [] : i);
        if (!explain(S, known, N, 1)) continue;
        const r = mend(v.slice(0, i).concat(gone ? [] : -1, v.slice(i + gone)), S, 1, n);
        if (!r || r.doubt > DOUBT || !right(card(r.values))) continue;
        const id = r.values.join(), old = found.get(id); if (!old || r.changed.length < old.changed.length) found.set(id, { ...r, slip: { kind, place: i } });
      }
    }
    /* the least that explains the trouble; if two cards explain it equally well, neither is believed */
    const [a, b] = [...found.values()].sort((a, b) => a.changed.length - b.changed.length);
    return a && (!b || a.changed.length < b.changed.length) ? a : null;
  }
  /* A card in the middle of other words (a message, a whole sheet copied): what cannot be a word of a card is passed over, and up to
     three words at each end that only look like one. It must be whole as it stands; here nothing is mended. */
  function among(v) {
    const clean = v.filter((x) => x >= 0);
    for (let a = 0; a < 4; a++) for (let z = 0; z < 4; z++) { const c = clean.slice(a, clean.length - z); if (c.length >= LEAST && c.length % 4 === 0 && right(card(c)) && none(troubles(c))) return { values: c, changed: [], doubt: 0 }; }
    return null;
  }
  /* Several whole cards one after the other are zero at EXP[0..3] too. So a row of words that begins with a whole card is more than one. */
  function apart(values) {
    const out = []; let from = 0, S = [0, 0, 0, 0];
    values.forEach((v, i) => { S = S.map((s, j) => mul(s, EXP[j]) ^ v); const c = i + 1 - from; if (c >= LEAST && c % 4 === 0 && none(S)) { const k = card(values.slice(from, i + 1)); if (right(k)) { out.push(k); from = i + 1; } } });
    return out;
  }

  /* ---- the secret as values ---------------------------------------------------------------- */

  /* The kinds of writing. A text is read as one large number whose digits are the signs of the smallest kind that
     has them all, so that the cards get no more words than they must. */
  const DIGIT = '0123456789', UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', LOW = 'abcdefghijklmnopqrstuvwxyz';
  const KINDS = [
    null,                                                              // any writing, as the bytes of UTF-8
    DIGIT,
    DIGIT + ' -./:#',
    DIGIT + 'abcdef',
    DIGIT + 'ABCDEF',
    LOW + " .,-'\n",
    DIGIT + LOW + ' .-_',
    DIGIT + UP + ' -',
    UP + LOW + DIGIT + ' -',
    Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '\n',
  ];
  const CARD = 15;                                                     // not a text: a card of another set, held by further cards
  const baseOf = (kind) => BigInt(KINDS[kind] ? KINDS[kind].length : 256);
  const bitsFor = (kind, count) => (count ? (baseOf(kind) ** BigInt(count) - 1n).toString(2).length : 0);
  const LONGEST = 2000, CLOSE = 4, LONGEST_CARD = 4092;                // characters at most; values that check the secret (48 bits); words on one card
  const TOO_LONG = 'This is too long to be written on cards. Seal it as a file with a password, and hold the password.';
  const utf8 = (s) => new TextEncoder().encode(s);

  function toBody(what) {
    if (typeof what !== 'string') return finish(CARD, what.values.length - MEND, what.values.slice(0, -MEND).map((v) => v.toString(2).padStart(12, '0')).join(''));
    const text = what;
    if (!text.length) throw new Error('There is nothing to hold yet.');
    if (text.length > LONGEST) throw new Error('This is longer than ' + LONGEST + ' characters. Seal it as a file with a password, and hold the password.');
    if (/[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(text)) throw new Error('There is a broken sign in the text.');
    let best = null;
    KINDS.forEach((set, kind) => {
      const values = set ? Array.from(text, (c) => set.indexOf(c)) : Array.from(utf8(text));
      if (values.includes(-1) || values.length > 8191) return;
      const size = bitsFor(kind, values.length);
      if (!best || size < best.size) best = { kind, values, size };
    });
    if (!best) throw new Error(TOO_LONG);
    let number = 0n; for (const v of best.values) number = number * baseOf(best.kind) + BigInt(v);
    return finish(best.kind, best.values.length, number.toString(2).padStart(best.size, '0'));
  }
  function finish(kind, count, content) {
    let bits = kind.toString(2).padStart(4, '0') + count.toString(2).padStart(13, '0') + content;
    let m = Math.ceil(bits.length / 12);
    if (m + CLOSE + 3 + MEND > LONGEST_CARD - 4) throw new Error(TOO_LONG);
    m += (4 - ((m + CLOSE + 3 + MEND) % 4)) % 4;                        // full rows of four words; hides the exact length a little
    bits = bits.padEnd(12 * m, '0');
    const body = Array.from({ length: m }, (_, i) => parseInt(bits.slice(12 * i, 12 * i + 12), 2));
    return body.concat(closure(body));
  }
  /* The four values that check it: the front of a SHA-256 over all the others. */
  function closure(body) {
    const name = utf8('sheaf-1'), b = new Uint8Array(name.length + 2 * body.length); b.set(name);
    body.forEach((v, i) => { b[name.length + 2 * i] = v >> 8; b[name.length + 2 * i + 1] = v & 255; });
    const h = sha256(b);
    return [0, 1, 2, 3].map((i) => ((h[2 * i] << 8) | h[2 * i + 1]) & ORDER);
  }
  /* { text } or { card }, and null when it does not pass the check */
  function fromBody(all) {
    const body = all.slice(0, -CLOSE), end = all.slice(-CLOSE);
    if (body.length < 2 || closure(body).some((v, i) => v !== end[i])) return null;
    const bits = body.map((v) => v.toString(2).padStart(12, '0')).join('');
    const kind = parseInt(bits.slice(0, 4), 2), count = parseInt(bits.slice(4, 17), 2);
    if (kind === CARD && count >= 3 + 2 + CLOSE && 17 + 12 * count <= bits.length) {
      const v = Array.from({ length: count }, (_, i) => parseInt(bits.slice(17 + 12 * i, 29 + 12 * i), 2)), c = card(v.concat(mendWords(v)));
      return right(c) ? { card: c } : null;
    }
    if (kind >= KINDS.length || !count) return null;
    const size = bitsFor(kind, count); if (17 + size > bits.length) return null;
    let number = BigInt('0b' + bits.slice(17, 17 + size)); const values = new Array(count), base = baseOf(kind);
    for (let i = count - 1; i >= 0; i--) { values[i] = Number(number % base); number /= base; }
    try { return { text: KINDS[kind] ? values.map((v) => KINDS[kind][v]).join('') : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(new Uint8Array(values)) }; } catch { return null; }
  }

  /* ---- chance ---------------------------------------------------------------------------- */

  /* A broken source gives nothing, or always the same. Every card would then be the secret itself in other words, and no one would
     see it. So it is asked twice first. That a source is good cannot be seen from what it gives; that it is dead can. */
  function awake() {
    const a = new Uint16Array(16), b = new Uint16Array(16);
    try { chance.getRandomValues(a); chance.getRandomValues(b); } catch { return false; }
    return new Set(a).size > 8 && a.some((v, i) => v !== b[i]);
  }
  /* Values that nothing decides. A person may add chance of their own (keys struck, dice): it is laid
     over the device's, so the result is as unpredictable as the better of the two. */
  function byChance(n, own) {
    const a = new Uint16Array(n);
    for (let i = 0; i < n; i += 32768) chance.getRandomValues(a.subarray(i, Math.min(n, i + 32768)));
    if (own) {
      const seed = sha256(utf8('sheaf-own ' + own));
      for (let block = 0, i = 0; i < n; block++) {
        const b = new Uint8Array(40); b.set(seed); new DataView(b.buffer).setUint32(32, block);
        const h = sha256(b);
        for (let j = 0; j < 32 && i < n; j += 2, i++) a[i] ^= (h[j] << 8) | h[j + 1];
      }
    }
    return Array.from(a, (x) => x & ORDER);
  }

  /* ---- cards ------------------------------------------------------------------------------- */

  const FORM = 1, MOST = 31, MOST_NEEDED = 16;
  /* The value of one word of a card: the secret's value with k-1 chance values above it, taken at the card's number. */
  const at = (secret, above, x, times) => { let y = 0; for (let i = above.length - 1; i >= 0; i--) y = times(y ^ above[i], x); return y ^ secret; };

  /* what: a text, or a card of another set. So a card can be held by people in its turn, as deep as anyone likes. */
  function makeCards(what, need, count, own) {
    if (!(Number.isInteger(need) && Number.isInteger(count) && need >= 2 && need <= MOST_NEEDED && count >= need && count <= MOST)) throw new Error('At least two cards must be needed, and no more than there are.');
    if (!awake()) throw new Error('This device gives no true chance, and without it a single card could tell everything. No card was made. Please use another browser or another device.');
    const body = toBody(what), mark = byChance(2, own && own + ' mark');
    const above = byChance(body.length * (need - 1), own);
    const cards = [];
    for (let x = 1; x <= count; x++) {
      const v = head(need, x, mark).concat(body.map((s, i) => at(s, above.slice(i * (need - 1), (i + 1) * (need - 1)), x, mul)));
      cards.push(card(v.concat(mendWords(v))));
    }
    above.fill(0); body.fill(0);
    return cards;
  }
  const head = (need, x, mark) => [(FORM << 9) | ((need - 1) << 5) | x, mark[0], mark[1]];
  function card(values) {
    const h = values[0];
    return { values, number: h & 31, need: ((h >> 5) & 15) + 1, form: h >> 9, mark: values.slice(1, 3).map(toWord).join(' '), words: values.map(toWord) };
  }
  const right = (c) => c && c.form === FORM && c.number >= 1 && c.need >= 2;

  /* Reads what stands in one field. Gives { card, cards, changed, unsure, slip } or { problem, values }. cards: all that were found, mostly one.
     The surest explanation comes first: a card whole as it stands, one among other words, one with misread words, one with a slip. */
  function readCard(text) {
    const v = readWords(text), n = v.length; if (!n) return { empty: true };
    const one = n <= LONGEST_CARD, asIs = n >= LEAST && n % 4 === 0 && (one || none(troubles(v))) ? mend(v) : null;      // the places in a longer row of words cannot be told apart
    for (const look of [() => asIs && !asIs.changed.length && asIs, () => among(v), () => asIs, () => one && slips(v)]) {
      const r = look(); if (!r || !right(card(r.values))) continue;
      const cards = apart(r.values); if (cards.length) return { card: cards[0], cards, changed: r.changed, unsure: r.doubt > DOUBT, slip: r.slip };
    }
    return { problem: n < LEAST - 1 ? 'short' : 'unreadable', words: n, values: v };
  }

  /* What a set of cards says at another number: 0 is the secret, any other is that card. */
  function across(cards, x) {
    const xs = cards.map((c) => c.number), len = cards[0].values.length - 3 - MEND;
    const share = xs.map((xi, i) => xs.reduce((p, xj, j) => (i === j ? p : mul(p, div(x ^ xj, xi ^ xj))), 1));
    return Array.from({ length: len }, (_, w) => cards.reduce((s, c, i) => s ^ mul(share[i], c.values[3 + w]), 0));
  }
  /* Every way of taking k from a list. Those among the first come first, so that one false card at the front does not stand in all that are tried. */
  function* choose(list, k, end = list.length) {
    if (!k) { yield []; return; }
    for (let i = k - 1; i < end; i++) for (const rest of choose(list, k - 1, i)) yield [...rest, list[i]];
  }

  /* Brings back what one set holds. Gives { text or card, used, wrong } or { problem, ... }.
     A card that is not true does not lie on the curve of the others, and is named when more cards than needed are here. But whoever
     has once seen the secret can make a false card that passes the check with a true one and brings back something else. So as long
     as anything does not fit, every answer the cards can give is looked for, and one is believed only when more
     cards stand behind it than behind any other. Two different curves meet in at most need - 1 cards; that tells when to stop. */
  function bringBack(cards) {
    const all = [...new Map(cards.map((c) => [c.values.join(), c])).values()];
    if (!all.length) return { problem: 'none' };
    const group = [...setsOf(all).values()].sort((a, b) => b.length - a.length)[0], need = group[0].need, numbers = group.map((c) => c.number);
    const out = { need, have: new Set(numbers).size, twice: [...new Set(numbers.filter((x, i) => numbers.indexOf(x) < i))], strangers: all.filter((c) => !group.includes(c)) };
    if (out.have < need) return { ...out, problem: 'more' };
    const answers = []; let tries = 0;
    for (const some of choose(group, need)) {
      if (++tries > 20000) break;
      if (new Set(some.map((c) => c.number)).size < need || answers.some((a) => some.every((c) => a.fit.includes(c)))) continue;
      const held = fromBody(across(some, 0)); if (!held) continue;
      const fit = group.filter((c) => across(some, c.number).every((v, i) => v === c.values[3 + i]));
      answers.push({ held, some, fit, says: held.card ? held.card.values.join() : 'text ' + held.text });
      if (fit.length > need - 1 + group.length - fit.length) break;
    }
    if (!answers.length) return { ...out, problem: 'does not close' };
    const most = Math.max(...answers.map((a) => a.fit.length)), best = answers.filter((a) => a.fit.length === most);
    if (best.some((a) => a.says !== best[0].says)) return { ...out, problem: 'two answers' };
    return { ...out, ...best[0].held, used: best[0].some, wrong: best.length > 1 ? [] : group.filter((c) => !best[0].fit.includes(c)), unclear: best.length > 1 };
  }

  function setsOf(cards) {
    const sets = new Map();
    for (const c of cards) { const id = c.mark + '/' + c.need + '/' + c.values.length; if (!sets.has(id)) sets.set(id, []); if (!sets.get(id).some((d) => d.values.join() === c.values.join())) sets.get(id).push(c); }
    return sets;
  }
  /* All cards on the table at once, of whatever sets. What a set gives may be a card of another set: it is laid with
     the rest and everything is looked at again, until nothing new comes.
     Gives { texts: [...], opened: [...], open: [sets that still lack something] }. */
  function gather(cards) {
    const table = cards.slice(), opened = new Map(), texts = [];
    for (let moved = true; moved;) {
      moved = false;
      for (const [id, group] of setsOf(table)) {
        if (opened.has(id)) continue;
        const r = bringBack(group);
        if (r.problem) continue;
        opened.set(id, { id, mark: group[0].mark, count: group.length, ...r }); moved = true;
        if (r.card) table.push(r.card); else texts.push(r.text);
      }
    }
    const open = [...setsOf(table)].filter(([id]) => !opened.has(id)).map(([id, group]) => ({ id, mark: group[0].mark, cards: group, ...bringBack(group) }));
    return { texts, opened: [...opened.values()], open };
  }
  /* Which people are enough together. weights: how many cards each one keeps. Only the smallest groups are given:
     no one in them could be left out. */
  function enough(weights, need) {
    const n = weights.length, out = [];
    if (n > 12) return null;
    const sum = (set) => weights.reduce((s, w, i) => (set & (1 << i) ? s + w : s), 0);
    for (let set = 1; set < 1 << n; set++) if (sum(set) >= need && weights.every((w, i) => !(set & (1 << i)) || sum(set) - w < need)) out.push(weights.map((_, i) => i).filter((i) => set & (1 << i)));
    return out.sort((a, b) => a.length - b.length);
  }
  /* The people without whom the others are not enough, even all of them together. */
  const cannotMiss = (weights, need) => weights.map((_, i) => i).filter((i) => weights.reduce((s, w) => s + w, 0) - weights[i] < need);
  /* How many cards must be gone for good before no one can ever bring it back. */
  const toEnd = (need, count) => count - need + 1;

  /* The same card again, or one more card of the same set, from enough of the others. No one sees the secret for this. */
  function cardAgain(cards, number) {
    const r = bringBack(cards);
    if (r.problem) throw new Error('These cards do not bring anything back yet.');
    if (!(Number.isInteger(number) && number >= 1 && number <= MOST)) throw new Error('A card has a number from 1 to ' + MOST + '.');
    const c = r.used[0], v = head(c.need, number, c.values.slice(1, 3)).concat(across(r.used, number));
    return card(v.concat(mendWords(v)));
  }

  /* Two cards made by hand, apart from this program, and a second row of values. They are printed with the method, so that whoever has to write a
     program anew can try it on them. The first has a base that is no power of two, the second one that is: a wrong count of bits shows in the one or
     in the other. The page tries itself on them before it does anything: is the arithmetic of this browser what it should be? */
  const EXAMPLE = { cards: ['fami vumo kuka sodi lami liva hoju zolo gozo sogu vuti lima guni tiku zaza pupa', 'famu vumo kuka rula varu data fari ramo sagu sato jogu vino vavo fuli dagu dupi'], values: [1792, 934, 1118, 1994, 3520, 3151, 1274, 2888, 995], number: '41095393975', holds: 'DOOR 47', second: { values: [2048, 1537, 4091, 3943, 3944, 3489, 3938, 1024, 0], holds: 'A-9 z 0bQ xI' } };
  function sound() {
    const hex = Array.from(sha256(utf8('abc')), (b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') return false;
    const { cards, holds, second } = EXAMPLE;
    return bringBack(cards.map((t) => readCard(t).card)).text === holds && fromBody(second.values.concat(closure(second.values))).text === second.holds && new Set(EXP.slice(0, ORDER)).size === ORDER;
  }
  const howLong = (what) => (what ? toBody(what).length + 3 + MEND : 0);             // words on each card

  return { makeCards, readCard, bringBack, gather, cardAgain, enough, cannotMiss, toEnd, howLong, choose, sound, EXAMPLE, MOST, MOST_NEEDED, LONGEST,
    inside: { mul, inv, div, EXP, LOG, SIZE, at, sha256, toWord, fromWord, readWords, mend, mendWords, troubles, toBody, fromBody, across, card, byChance, MEND, CLOSE } };
});
