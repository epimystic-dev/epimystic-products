/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Witness: what was expected, what was done, what came back. Give its eight words away, and nothing up to there can be changed in silence.
 *
 * A record is one text file. Each entry ends with a line "closed" and a mark. The mark is made from the text of the entry
 * and from the mark before it. So every entry carries all that came before it, and a change anywhere opens the chain there.
 *
 *   entry    an empty line, a line "number  kind  time", then lines of its own, each after three spaces
 *   mark     SHA-256 of that text together with the mark before it
 *   tree     the marks taken together two by two, up to one. It lets a single entry be shown without the others
 *   head     the top of the tree with the number of entries, spoken as eight words
 *   proof    one entry, the mark before it, and the few marks that lead from it to the head
 *
 * What the chain cannot do: whoever holds the file can write all of it anew and close it again. Only words that were given
 * away before that can show it. README.md describes the form so that another program can be written from it; check.py is one.
 *
 * This file touches no files and no page. The page and the program both stand on it. Nothing is imported.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('crypto').webcrypto);
  else root.Witness = make(root.crypto);
})(typeof self !== 'undefined' ? self : this, function (native) {
  'use strict';

  const FIRST = 'EPIMYSTIC WITNESS 1', ONE = FIRST + ', ONE ENTRY', CLOSED = 'closed ', MESSAGE = /EPIMYSTIC +WITNESS +1, +ONE +ENTRY/;      // the last one also when blanks were added on the way
  const KINDS = ['begun', 'note', 'file', 'expected', 'came back', 'claim', 'given', 'looked over', 'ended'];
  const AS = 'as expected', NOT = 'not as expected', OPEN = 'not enough to tell';
  const CHECKS = ['exit', 'text', 'no text', 'file', 'same', 'gone'];               // what can be expected so that a program can tell
  const FOLDER = 'a folder';                                                           // stands for the mark of a folder, which has none

  /* ---- bytes and words ---------------------------------------------------------------------------- */

  const utf8 = (s) => new TextEncoder().encode(s), text = (b) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(b);
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16));
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
  function join(...parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  const two = (n) => String(n).padStart(2, '0');
  const many = (n, one, more) => (n === 1 ? 'one ' + one : `${n.toLocaleString('en')} ${more || one + 's'}`);
  const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);

  /* ---- SHA-256, written out so that the page needs nothing from the browser ------------------------ */

  const primes = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n); return p; })();
  const fraction = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  const K = Int32Array.from(primes, (p) => fraction(Math.cbrt(p))), H0 = Int32Array.from(primes.slice(0, 8), (p) => fraction(Math.sqrt(p)));
  const W = new Int32Array(64), turn = (x, n) => (x >>> n) | (x << (32 - n));
  /* one step over the sixteen numbers that lie in W */
  function press(h) {
    for (let i = 16; i < 64; i++) {
      const x = W[i - 15], y = W[i - 2];
      W[i] = (turn(x, 7) ^ turn(x, 18) ^ (x >>> 3)) + W[i - 7] + (turn(y, 17) ^ turn(y, 19) ^ (y >>> 10)) + W[i - 16];
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], q = h[7];
    for (let i = 0; i < 64; i++) {
      const t = (q + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const u = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      q = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
  }
  const load = (b, at) => { for (let i = 0; i < 16; i++, at += 4) W[i] = (b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]; };
  const flat = (h) => { const b = new Uint8Array(32), v = new DataView(b.buffer); h.forEach((x, i) => v.setInt32(4 * i, x)); return b; };
  /* A file may be larger than the memory, so it is taken in pieces: new Sha().add(piece).add(piece).end() */
  class Sha {
    constructor() { this.h = H0.slice(); this.rest = new Uint8Array(64); this.n = 0; this.size = 0; }
    add(b) {
      let at = 0; this.size += b.length;
      if (this.n) {
        at = Math.min(64 - this.n, b.length); this.rest.set(b.subarray(0, at), this.n); this.n += at;
        if (this.n < 64) return this;
        load(this.rest, 0); press(this.h);
      }
      for (; at + 64 <= b.length; at += 64) { load(b, at); press(this.h); }
      this.rest.set(b.subarray(at)); this.n = b.length - at; return this;
    }
    end() {
      const size = this.size, pad = new Uint8Array((this.n < 56 ? 64 : 128) - this.n), v = new DataView(pad.buffer);
      pad[0] = 128; v.setUint32(pad.length - 8, Math.floor(size / 536870912)); v.setUint32(pad.length - 4, (size * 8) >>> 0);
      this.add(pad); return flat(this.h);
    }
  }
  function sha(...parts) { const s = new Sha(); for (const p of parts) s.add(p); return s.end(); }

  /* ---- marks and their tree -------------------------------------------------------------------------
     A mark begins with a 0, two tops taken together with a 1, a head with a 2: so none can be passed off as another. */

  const ZERO = Uint8Array.of(0), PAIR = Uint8Array.of(1), WHOLE = Uint8Array.of(2), NOTHING = new Uint8Array(32);
  const link = (before, words) => sha(ZERO, before, words);
  const half = (n) => { let k = 1; while (2 * k < n) k *= 2; return k; };             // the greatest power of two that is smaller than n
  const top = (m, from = 0, n = m.length) => (n === 1 ? m[from] : sha(PAIR, top(m, from, half(n)), top(m, from + half(n), n - half(n))));
  /* what stands beside the way from mark i up to the top, the lowest first */
  function way(m, i, from = 0, n = m.length) {
    if (n === 1) return [];
    const k = half(n);
    return i < k ? [...way(m, i, from, k), top(m, from + k, n - k)] : [...way(m, i - k, from + k, n - k), top(m, from, k)];
  }
  /* and up that way again, from the mark alone. Null when the way is longer or shorter than it must be */
  function climb(mark, i, n, beside) {
    if (n === 1) return beside.length ? null : mark;
    if (!beside.length || i < 0 || i >= n) return null;
    const k = half(n), last = beside[beside.length - 1], rest = beside.slice(0, -1), up = i < k ? climb(mark, i, k, rest) : climb(mark, i - k, n - k, rest);
    return up && (i < k ? sha(PAIR, up, last) : sha(PAIR, last, up));
  }
  function eight(n) { const b = new Uint8Array(8), v = new DataView(b.buffer); v.setUint32(0, Math.floor(n / 4294967296)); v.setUint32(4, n >>> 0); return b; }
  const headOf = (t, n) => sha(WHOLE, eight(n), t), head = (marks, n = marks.length) => headOf(top(marks, 0, n), n);

  /* ---- the eight words --------------------------------------------------------------------------------
     A head is spoken as eight words of three syllables: 144 bits. Whoever keeps a record could try, before giving words away,
     to make two records with the same words. By the law of birthdays that takes about 2^72 tries and not 2^144. So every try
     is made slow, by a million rounds. README.md gives the reckoning. The letters and their order are those of the proquint
     (Daniel S. Wilkerson, 2009). A word here is a proquint with one more vowel at its end. */

  const CON = 'bdfghjklmnprstvz', VOW = 'aiou', WORD = /^(?:[bdfghjklmnprstvz][aiou]){3}$/, ROUNDS = 1 << 20, SALT = utf8('Epimystic Witness 1');
  function speak(b) {                                                                  // six bits are one syllable
    let bits = 0, n = 0, s = '';
    for (const x of b) for (bits = (bits << 8) | x, n += 8; n >= 6; bits &= (1 << n) - 1) { n -= 6; const v = bits >> n; s += CON[v >> 2] + VOW[v & 3]; }
    return s.match(/.{6}/g);
  }
  async function slow(h, rounds) {
    if (native && native.subtle) try {
      const k = await native.subtle.importKey('raw', h, 'PBKDF2', false, ['deriveBits']);
      return new Uint8Array(await native.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: SALT, iterations: rounds }, k, 144));
    } catch { /* some browsers offer it only at certain addresses. Then it is done by hand */ }
    return byHand(h, rounds);
  }
  /* PBKDF2 with HMAC-SHA-256, the same as above. It rests now and then, so that the page stays awake. */
  async function byHand(h, rounds) {
    const pad = (x) => { const b = new Uint8Array(64).fill(x); h.forEach((v, i) => { b[i] ^= v; }); return b; }, inside = pad(0x36), outside = pad(0x5c);
    const begun = (b) => { const s = H0.slice(); load(b, 0); press(s); return s; }, I = begun(inside), O = begun(outside), s = new Int32Array(8);
    const v = new DataView(sha(outside, sha(inside, SALT, Uint8Array.of(0, 0, 0, 1))).buffer), u = Int32Array.from({ length: 8 }, (_, i) => v.getInt32(4 * i)), out = u.slice();
    const once = (from) => { W.set(u); W[8] = -2147483648; W.fill(0, 9, 15); W[15] = 768; s.set(from); press(s); u.set(s); };
    for (let r = 1; r < rounds; r++) {
      once(I); once(O); for (let i = 0; i < 8; i++) out[i] ^= u[i];
      if (r % 65536 === 0) await new Promise((ok) => setTimeout(ok));
    }
    return flat(out).slice(0, 18);
  }
  const spoken = new Map();                                                            // what was made slowly once is kept
  function wordsOf(h, rounds = ROUNDS) {
    const id = hex(h) + rounds; if (spoken.size > 5000) spoken.clear();
    if (!spoken.has(id)) spoken.set(id, slow(h, rounds).then(speak));
    return spoken.get(id);
  }

  /* Reads words as someone typed or pasted them: "17 kimuba dosovi ...", with capitals, points, line ends, or cut in other places.
     Gives { words, count } (count 0 when no number was said) or { problem, have }. */
  function readWords(s) {
    s = String(s).toLowerCase(); const number = /(?:^|[^\w])(\d{1,9})(?!\w)/.exec(s), count = number ? +number[1] : 0, all = s.match(/[a-z]+/g) || [];
    let best = [], now = []; for (const w of all) { now = WORD.test(w) ? [...now, w] : []; if (now.length > best.length) best = now; }
    if (best.length === 8) return { words: best, count };
    const cut = all.join('').match(/.{1,6}/g) || []; if (cut.length === 8 && cut.every((w) => WORD.test(w))) return { words: cut, count };
    if (!all.length) return { problem: 'none', have: 0 };
    if (all.length === 8) return { problem: 'unreadable', have: 8, which: all.map((w, i) => (WORD.test(w) ? 0 : i + 1)).filter(Boolean) };
    return { problem: 'count', have: best.length > 8 ? best.length : all.length };
  }
  const unlike = (a, b) => a.map((w, i) => (w === b[i] ? 0 : i + 1)).filter(Boolean);
  /* One word misheard, two or three with a few wrong letters, or the right words in another order (read down instead of across) are most likely a slip. It is said where
     to look again, and not let pass. README.md reckons what someone could gain by it. */
  function near(a, b) {
    const d = unlike(a, b), slips = (most) => d.every((n) => [...a[n - 1]].filter((c, k) => c !== b[n - 1][k]).length <= most);
    return d.length === 1 || (d.length === 2 && slips(2)) || (d.length === 3 && slips(1)) || a.slice().sort().join() === b.slice().sort().join();
  }

  /* ---- writing ---------------------------------------------------------------------------------------- */

  function stamp(t = new Date()) {
    const z = -t.getTimezoneOffset(), a = Math.abs(z);
    return `${String(t.getFullYear()).padStart(4, '0')}-${two(t.getMonth() + 1)}-${two(t.getDate())} ${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())} ${z < 0 ? '-' : '+'}${two(Math.floor(a / 60))}:${two(a % 60)}`;
  }
  /* Every sign that some editor takes for the end of a line becomes one, so that no text can look like an entry of its own.
     Other control signs become a box. */
  const clean = (s) => String(s).replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n').replace(/[\0-\x08\x0e-\x1f\x7f-\x9f]/g, '\ufffd').replace(/[ \t]+$/gm, '');
  /* the lines of a text. | stands before the words of a person, > before what a program said */
  const say = (s, sign = '|') => clean(s).replace(/^\n+|\n+$/g, '').split('\n').map((l) => (l ? `${sign} ${l}` : sign));
  const field = (name, value) => { const v = clean(value).replace(/\s*\n\s*/g, ' ').trim(); return v ? `${name}: ${v}` : `${name}:`; };
  /* a file may be called almost anything. Signs that would break or turn a line become a box */
  const nameSafe = (s) => String(s).replace(/[\0-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, '\ufffd');
  /* for a terminal, which would obey control signs in a record that someone else wrote */
  const plain = (s) => String(s).replace(/[\0-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '\ufffd');
  const entry = (number, kind, lines, time) => `\n${number}  ${kind}  ${stamp(time)}\n${lines.map((l) => `   ${l}\n`).join('')}`;
  const bytes = (n) => `${n.toLocaleString('en')} ${n === 1 ? 'byte' : 'bytes'}`, named = (name, size, mark) => `${nameSafe(name)}, ${bytes(size)}, mark ${mark}`;

  /* Five words of chance stand at the end of every entry. They say nothing. Without them, whoever is shown one entry alone could guess the one
     beside it, make its mark, and see whether the guess was right. */
  function chance() { const b = new Uint8Array(12); native.getRandomValues(b); return speak(b).slice(0, 5).join(' '); }
  /* One more entry at the end of a record, or the first of a new one. Gives the new bytes of the whole file. */
  function add(r, kind, lines, time, grain = chance()) {
    if (!KINDS.includes(kind)) throw new Error('There is no such kind of entry: ' + kind);
    if (r && !r.first) throw new Error('This is not a record of Witness.');
    if (r && r.tail.length) throw new Error('After the last closed entry stands text that was never closed. Take it out of the file first. It can be put in again as a note.');
    const n = r ? r.entries.length + 1 : 1, last = n > 1 ? r.entries[n - 2] : null;
    if (last && !last.mark) throw new Error('The closing line of the last entry is damaged. Nothing can be closed to it.');
    const words = utf8(entry(n, kind, grain ? [...lines, field('chance', grain)] : lines, time)), mark = link(last ? last.mark : NOTHING, words);
    return { bytes: join(r ? r.bytes : utf8(FIRST + '\n'), words, utf8(CLOSED + hex(mark) + '\n')), number: n, mark };
  }
  function begin(title, time, grain) { if (!clean(title).trim()) throw new Error('What is the record about?'); return add(null, 'begun', say(title), time, grain); }

  /* ---- reading ------------------------------------------------------------------------------------------ */

  const HEADLINE = /^([1-9]\d{0,8})  ([a-z]+(?: [a-z]+)?)  ((\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d) ([+-]\d\d):(\d\d))$/;
  const LINE = /^ {3}(?:([|>+~!-])(?: (.*))?|([a-z][a-z ]*):(?: (.*))?)$/, NAMED = /^(.+), ([\d,]+) bytes?, mark ([0-9a-f]{64})$/;
  const unname = (s) => { const m = NAMED.exec(s || ''); return m ? { name: m[1], size: +m[2].replace(/,/g, ''), mark: m[3] } : { name: s || '' }; };
  /* a time as it stands in an entry, or NaN when there is no such time */
  function timeOf(h) {
    const [y, mo, d, hh, mi, s, z, zm] = h.slice(4).map(Number), days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return mo < 1 || mo > 12 || d < 1 || d > days || hh > 23 || mi > 59 || s > 59 || Math.abs(z) > 14 || zm > 59 ? NaN : Date.parse(`${h[3].slice(0, 10)}T${h[3].slice(11, 19)}${h[3].slice(20)}`);
  }
  /* What each kind of entry may hold: fields that stand once, fields that may stand again, the names under which a person's words stand, and signs; at last
     what must be there. by and chance may stand in all of them. What does not fit is shown as it stands and never put in order: something could be hidden by that. */
  const SHAPE = {
    begun: [[], [], [''], '', ['']], note: [['corrects'], [], [''], '', ['']], ended: [[], [], [''], '', []], claim: [['rests on'], [], [''], '', ['', 'rests on']], given: [['words', 'to'], [], ['to'], '', ['words', 'to']],
    file: [['name', 'size', 'mark', 'place', 'entries', 'head'], [], [''], '', ['name', 'size', 'mark']],
    expected: [['do', 'run', 'in', 'expect', 'exit'], ['text', 'no text', 'file', 'same', 'gone'], ['do', 'expect'], '', ['expect']],
    'came back': [['for', 'exit', 'took', 'output', 'still open', 'kept', 'files', 'files not named here', 'not looked into', 'compared by', 'result'], ['yes', 'no', 'open', 'file'], [''], '>+~-', ['for', 'compared by']],
    'looked over': [['record', 'entries', 'head', 'mark', 'links', 'words given', 'found'], [], [], '!', ['record', 'entries', 'mark', 'links', 'words given', 'found']],
  };
  /* A value that a reader is not shown, or that the program goes by, has a form of its own. Else something could be hidden in it. All others are free, and they are shown. */
  const MARK = /^[0-9a-f]{64}$/, COUNT = /^\d{1,9}$/, VALUE = {
    chance: (v) => v.split(' ').length === 5 && v.split(' ').every((w) => WORD.test(w)), result: (v) => [AS, NOT, OPEN].includes(v), 'compared by': (v) => v === 'Witness' || v === 'a person', place: (v) => v === 'not known',
    for: /^(nothing|\d{1,9})$/, corrects: COUNT, 'rests on': /^(nothing|\d{1,9}(, ?\d{1,9})*)$/, exit: /^-?\d{1,10}$/, size: /^[\d,]{1,20} bytes?$/, mark: MARK, head: MARK, entries: COUNT, found: COUNT, 'files not named here': COUNT, took: /^\d{1,9}\.\d seconds$/, output: /^(nothing|[\d,]{1,20} bytes?, mark [0-9a-f]{64})$/,
  }, formed = (n, v) => !Object.hasOwn(VALUE, n) || (VALUE[n].test ? VALUE[n].test(v) : VALUE[n](v));
  function shaped(e, said) {
    if (!Object.hasOwn(SHAPE, e.kind)) return false;
    const [once, again, under, signs, must] = SHAPE[e.kind], seen = new Set();
    for (const [n, v] of e.fields) {
      if (again.includes(n)) continue;
      if (seen.has(n) || !(once.includes(n) || n === 'by' || n === 'chance') || (v && ['do', 'expect', 'to'].includes(n)) || !formed(n, v)) return false;
      seen.add(n);
    }
    return must.every((n) => (under.includes(n) ? said : seen).has(n)) && [...said.keys()].every((n) => under.includes(n)) && e.files.every((f) => signs.includes(f[0])) && (!e.out.length || signs.includes('>')) && (!e.found.length || signs.includes('!'));
  }
  /* What an entry says. The first sign of a line tells whose words it holds: | a person's, > a program's, + ~ - a file that
     formed, changed or ended, ! something found. All else is "name: value". */
  function parse(words) {
    const l = words.split('\n'), h = HEADLINE.exec(l[1] || ''), said = new Map(), e = { number: 0, kind: '', stamp: '', time: NaN, fields: [], out: [], files: [], found: [] };
    if (h) Object.assign(e, { number: +h[1], kind: h[2], stamp: h[3], time: timeOf(h) });
    let form = !!h && l[0] === '' && l.length > 2 && l[l.length - 1] === '', under = '';
    for (const x of l.slice(2, -1)) {
      const m = LINE.exec(x); if (!m) { form = false; continue; }
      const v = m[2] || m[4] || '';
      if (m[3]) { e.fields.push([m[3], v]); under = v ? '' : m[3]; }
      else if (m[1] === '|') { if (!said.has(under)) said.set(under, []); said.get(under).push(v); }
      else if (m[1] === '>') e.out.push(v); else if (m[1] === '!') e.found.push(v); else e.files.push([m[1], v]);
    }
    e.form = form && shaped(e, said);
    e.all = (n) => e.fields.filter((f) => f[0] === n).map((f) => f[1]); e.get = (n) => e.all(n)[0]; e.said = (n = '') => (said.get(n) || []).join('\n');
    e.numbers = (n) => (e.get(n) || '').split(',').filter((x) => /^\s*\d{1,9}\s*$/.test(x)).map(Number);
    return e;
  }

  /* some programs write every sign as two bytes, one way or the other, and put two more before them */
  const wide = (b) => (b[0] === 255 && b[1] === 254 ? 'utf-16le' : b[0] === 254 && b[1] === 255 ? 'utf-16be' : ''), decode = (b) => (wide(b) ? new TextDecoder(wide(b)).decode(b) : text(b).replace(/^\ufeff/, ''));
  /* What a file is: 'record', 'message' (one entry shown alone) or ''. The first line decides. A message may stand inside a record, and then it is
     only something that someone wrote there. So a file with a message in it that begins like a record, or has closing lines, is a record, however damaged. */
  function kindOf(b) {
    const s = decode(b), first = (/\S.*/.exec(s) || [''])[0].trim(); if (/^[>|\s]*EPIMYSTIC +WITNESS +1$/.test(first)) return 'record';
    if (isProof(s)) return (/^\W*epimystic\W+witness/i.test(first) && !isProof(first)) || /^[ \t>|]*closed[ \t:]+[0-9a-f]{8}/im.test(outside(s)) ? 'record' : 'message';
    return /^closed [0-9a-f]{64}\s*$/im.test(s) && /^\d+ +[a-z ]+ +\d{4}-\d\d-\d\d /m.test(s) ? 'record' : '';                              // its first line was changed
  }
  /* What stands before and after the message in a text. It goes from its first line to the last "beside". When it has no such end, everything after its beginning counts too. */
  function outside(s) {
    const at = s.search(MESSAGE), from = s.lastIndexOf('\n', at) + 1, l = s.slice(from).split('\n'), i = l.findIndex((x) => /^\W*before +[0-9a-f]/.test(x)); let k = i + 1;
    if (i >= 0) while (k < l.length && /^\W*(?:(?:beside +)?[0-9a-f]*\s*)$/.test(l[k])) k++; return s.slice(0, from) + '\n' + l.slice(i < 0 ? 1 : k).join('\n');
  }
  /* Cuts a file into its entries: after every line that begins with "closed ". Nothing in the file is left over: the first line must
     be exact, the text of each entry is in its mark, the closing line must be exact, and after the last one there must be nothing. */
  function read(b) {
    const nl = b.indexOf(10), r = { bytes: b, entries: [], tail: b, first: nl >= 0 && text(b.subarray(0, nl + 1)) === FIRST + '\n' }, C = utf8(CLOSED);
    if (nl < 0) return check(r);
    let from = nl + 1, at = from;
    while (at < b.length) {
      const nl = b.indexOf(10, at), end = nl < 0 ? b.length : nl + 1;
      if (C.every((c, i) => b[at + i] === c)) {
        const m = /^closed ([0-9a-f]{64})\n$/.exec(text(b.subarray(at, end))), words = b.subarray(from, at), t = text(words);
        r.entries.push({ at: r.entries.length + 1, words, text: t, is: parse(t), mark: m && unhex(m[1]), end }); from = end;
      }
      at = end;
    }
    r.tail = b.subarray(from); return check(r);
  }

  /* Is every entry closed to the one before it?  The marks show where it is not. They do not always show what happened there. Only what is
     certain has a name of its own:
       holds        it is closed to the one before it
       twice        it is another entry once more (to: which)
       elsewhere    it is closed to another entry than the one before it (to: which, 0 is the beginning)
       missing      it is closed to nothing that is here, and the numbers before it are gone
       open         it is not closed to the one before it, and more cannot be said
     true is the mark that counts for what follows. After an open entry this can be the one written in its closing line or the one made from its text, and that again
     from the one or the other before it. All of these are kept, few as they are, until an entry fits to one of them. Then it is known which one counts: sure, and
     line when it is not the one in the closing line. That line was changed then; or the text was, by someone who closed everything after it anew. The marks do not
     tell which, and so it is not said. */
  function check(r) {
    const e = r.entries, often = new Map(); let ways = [{ mark: NOTHING }], last = 0, tries = 40000;      // tries: at most so many marks are made to find where an entry belongs
    for (const x of e) often.set(x.is.number, (often.get(x.is.number) || 0) + 1);
    const all = [...often.keys()].sort((a, b) => a - b), between = (a, b) => { let lo = 0, hi = all.length; while (lo < hi) { const k = (lo + hi) >> 1; if (all[k] > a) hi = k; else lo = k + 1; } return all[lo] < b; };      // does a number between these two stand anywhere?
    let marked = null; const alike = (x, fine) => {                                      // another entry with the same mark and the same text
      if (!x.mark) return null; if (!marked) { marked = new Map(); for (const y of e) if (y.mark) { const m = hex(y.mark); if (marked.has(m)) marked.get(m).push(y); else marked.set(m, [y]); } }
      return marked.get(hex(x.mark)).find((y) => y !== x && fine(y) && same(y.words, x.words));
    };
    e.forEach((x, i) => {
      const made = ways.map((w) => link(w.mark, x.words)), hit = made.findIndex((m) => same(m, x.mark));
      x.true = x.mark || made[0]; x.last = last; x.sure = x.line = false;
      const twice = often.get(x.is.number) > 1, place = `${x.is.number} (at place ${x.at})`;
      x.name = !x.is.number ? `(at place ${x.at})` : twice && x.is.number !== x.at ? place : String(x.is.number); x.full = x.is.number && twice ? place : x.name;      // name: as it stands in a look. full: for whoever reads about both
      if (hit >= 0) { x.state = 'holds'; for (let w = ways[hit]; w && w.x; w = w.back) { w.x.true = w.mark; w.x.sure = true; w.x.line = !!w.back; } }
      else {
        const twin = alike(x, (y) => y.at < x.at), first = same(link(NOTHING, x.words), x.mark); let k = -1;
        if (!twin && !first && x.mark && tries > e.length) { tries -= e.length; k = e.findIndex((y, j) => j !== i && y.mark && same(link(y.mark, x.words), x.mark)); }
        if (twin) { x.state = 'twice'; x.to = twin.at; } else if (first || k >= 0) { x.state = 'elsewhere'; x.to = k + 1; } else x.state = 'open';
      }
      ways = [...(x.mark ? [{ mark: x.mark, x }] : []), ...(x.state === 'open' ? made.map((mark, j) => ({ mark, x, back: ways[j] })) : [])].slice(0, 8);
      last = x.is.number || last + 1;
    });
    e.forEach((x, i) => { const next = e[i + 1]; if (x.state === 'open' && x.mark && !x.line && x.is.number > x.last + 1 && !between(x.last, x.is.number) && (!next || next.is.number === x.is.number + 1)) x.state = 'missing'; });
    /* of two that are the same, the one that is closed to the entry before it is the true one, wherever the other stands */
    for (const x of e) if (!['holds', 'twice'].includes(x.state)) { const y = alike(x, (y) => y.state === 'holds'); if (y) { x.state = 'twice'; x.to = y.at; } }
    r.breaks = e.filter((x) => x.state !== 'holds'); r.whole = r.first && !r.tail.length && !r.breaks.length; r.title = e.length ? e[0].is.said().split('\n')[0] : ''; return r;
  }
  const marks = (r) => r.entries.map((x) => x.true);
  /* When entries were put in or changed places: the ways in which they are closed to one another from the beginning on, the longest first. There is
     more than one when two entries are closed to the same one. The record alone cannot tell then which of them stood there first. */
  function chains(r) {
    const E = r.entries, is = (...s) => r.breaks.some((x) => s.includes(x.state)); if (!is('elsewhere', 'twice') || is('missing')) return [];
    /* 0 is the beginning, -1 is not known. An entry that opens stays at its place when the next one still goes with it */
    const original = (n) => (n > 0 && E[n - 1].state === 'twice' ? E[n - 1].to : n), place = (n) => (n && E[n - 1].state === 'twice' ? place(n - 1) : n);
    const before = (x) => (x.state === 'elsewhere' ? original(x.to) : x.state === 'holds' ? original(x.at - 1) : x.sure ? place(x.at - 1) : -1);
    const once = E.filter((x) => x.state !== 'twice'), inner = new Set(once.map(before)), out = [];
    for (const x of once) if (!inner.has(x.at)) {
      const way = []; let n = x.at; while (n > 0 && way.length <= E.length) { way.push(E[n - 1]); n = before(E[n - 1]); }
      if (n === 0) out.push(way.reverse()); if (out.length > 50) return [];
    }
    return out.sort((a, b) => b.length - a.length).slice(0, 6);
  }
  /* Some programs change the ends of all lines (git on Windows does), put three bytes before the first, or write every sign as two bytes; mails quote and wrap.
     Then nothing holds, although no word was touched. Gives the file with that put right, or null when it helps nothing. */
  function mendLines(r) {
    if (r.whole) return null;
    let b = r.bytes; if (wide(b)) b = utf8(decode(b)); else if (b[0] === 239 && b[1] === 187 && b[2] === 191) b = b.subarray(3);
    const out = new Uint8Array(b.length + 1); let n = 0;
    for (let i = 0; i < b.length; i++) if (b[i] !== 13) out[n++] = b[i]; else if (b[i + 1] !== 10) out[n++] = 10;
    while (n > 1 && out[n - 1] === 10 && out[n - 2] === 10) n--;
    if (n && out[n - 1] !== 10) out[n++] = 10;
    /* it is right when more entries hold than before, and not when there are only fewer pieces */
    const hold = (x) => x.entries.length - x.breaks.length, better = (x, y) => x.first && !x.tail.length && x.entries.length > 0 && (y.first && !y.tail.length ? hold(x) > hold(y) : hold(x) >= hold(y));
    let m = read(out.slice(0, n)); const s = text(m.bytes);
    if (!m.whole) for (const joined of [false, true]) { const u = unbend(s, { record: true, joined }), x = u === s ? m : read(utf8(u)); if (x !== m && better(x, m)) m = x; }
    return better(m, r) ? m : null;
  }

  /* ---- where given words belong ---------------------------------------------------------------------------- */

  /* Finds the moment of a record that these words hold. said: from readWords. Gives { at, extra, moved, changed: [{ x, what: 'text' | 'line' }] },
     or { near, wrong, words }, or { at: 0, missing, part }.
     A broken record is also tried as it may have stood before: without what was put in, in the order in which the entries are closed, in the order of
     their numbers, and with either the text or the closing line of an open entry. That is no guessing, because only the true arrangement of the true
     marks leads to the true words. The place that was said is looked at first. All others follow from the end, first as the entries stand and then in the other
     orders. When a number was said and that would take very long, the other orders are left out; part says so. */
  async function place(r, said, { rounds, tell = () => {} } = {}) {
    const E = r.entries, N = E.length, ways = [], way = (l, m) => { if (!ways.some((w) => w.m.length === m.length && w.m.every((x, i) => same(x, m[i])))) ways.push({ l, m }); }; let close = null;
    const put = (l) => {
      const doubt = l.filter((x) => x.state === 'open' && x.mark).slice(0, 3);
      for (let k = 0; k < 1 << doubt.length; k++) {
        /* an open entry counts by its text or by its closing line; first as a later entry has it, then the other way. All others count as they are closed */
        const flip = (x) => { const i = doubt.indexOf(x); return i >= 0 && !!(k >> i & 1); }, m = [];
        l.forEach((x, i) => m.push(x.line ? (flip(x) ? x.mark : x.true) : !x.mark || flip(x) ? link(i ? m[i - 1] : NOTHING, x.words) : x.mark));
        way(l, m);
      }
      let b = NOTHING; way(l, l.map((x) => (b = link(b, x.words))));                     // as if only closing lines were changed, however many
    };
    if (N) put(E); if (N && r.breaks.length) { chains(r).forEach(put); byNumber(E).forEach(put); }
    const most = Math.max(0, ...ways.map((w) => w.m.length)), look = async (n, tried = ways) => {
      for (const { l, m } of tried) if (n <= m.length) {
        const words = await wordsOf(head(m, n), rounds), wrong = unlike(said.words, words), used = l.slice(0, n);
        if (!wrong.length) {
          const on = new Set(l), last = Math.max(...used.map((x) => x.at)), fits = (x, i) => same(link(i ? m[i - 1] : NOTHING, x.words), x.mark);
          return { at: n, extra: E.filter((x) => !on.has(x) && x.at <= last), moved: used.some((x, i) => x !== E[i]), changed: used.map((x, i) => (fits(x, i) ? null : { x, what: same(m[i], x.mark) ? 'text' : 'line' })).filter(Boolean) };
        }
        if (near(said.words, words)) close = { at: 0, near: n, wrong, words, order: wrong.length > 2 && wrong.some((k) => words.includes(said.words[k - 1])) };
      }
      return null;
    };
    const first = said.count >= 1 && said.count <= most ? said.count : 0, rest = Array.from({ length: most }, (_, i) => most - i).filter((n) => n !== first);
    if (first) { const f = await look(first) || close; if (f) return f; }
    const others = ways.slice(1), part = said.count > 0 && rest.length * others.length > 800, turns = [[ways.slice(0, 1), 1], ...(others.length && !part ? [[others, others.length]] : [])], all = rest.length * turns.reduce((n, t) => n + t[1], 0); let done = 0;
    for (const [tried, weight] of turns) for (let i = 0; i < rest.length; i += 4) { tell(done / all); const four = rest.slice(i, i + 4), f = (await Promise.all(four.map((n) => look(n, tried)))).find(Boolean) || close; if (f) return f; done += four.length * weight; }
    return { at: 0, missing: said.count > N ? said.count - N : 0, part: part && first };
  }
  /* the entries in the order of their numbers. Where two bear the same number, each is tried in its turn */
  function byNumber(E) {
    const at = new Map();
    for (const x of E) { const l = at.get(x.is.number) || [], i = l.findIndex((y) => same(y.true, x.true)); if (i < 0) l.push(x); else if (x.state === 'holds') l[i] = x; at.set(x.is.number, l); }
    let ways = [[]]; for (let n = 1; at.has(n); n++) { ways = ways.flatMap((w) => at.get(n).map((x) => [...w, x])).slice(0, 8); if (n > 3000) return []; }
    return ways.filter((w) => w.length);
  }

  /* ---- one entry shown alone ------------------------------------------------------------------------------- */

  /* i: which entry. n: for the words after how many entries. */
  async function prove(r, i, n = r.entries.length, rounds) {
    const m = marks(r), x = r.entries[i - 1]; if (!x || n < i || n > r.entries.length) throw new Error(`Entry ${i} is not among the first ${n}.`);
    if (r.breaks.some((y) => y.at <= n)) throw new Error('The record is broken there. Nothing can be shown from it.');
    const p = proof(x.text, i, n, await wordsOf(head(m, n), rounds), i > 1 ? m[i - 2] : NOTHING, way(m.slice(0, n), i - 1)); if (!takeProof(p)) throw new Error(`Entry ${i} is not written as Witness writes. It cannot be shown alone.`); return p;
  }
  const proof = (words, i, n, eightWords, before, beside) => `${ONE}\n${words}\nEntry ${i} of ${n}, held in these words:\n${eightWords.join(' ')}\n\nbefore ${hex(before)}\n${beside.map((b) => `beside ${hex(b)}\n`).join('')}`;
  /* Every line of the entry begins with three blanks. So nothing that someone wrote into it can pass for a line of the message, or of the program that shows it. */
  function takeProof(s) {
    const m = /^EPIMYSTIC WITNESS 1, ONE ENTRY\n(\n[1-9]\d{0,8}  [a-z]+(?: [a-z]+)?  \d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d\n(?: {3}[^\n]*\n)*)\nEntry (\d{1,9}) of (\d{1,9}), held in these words:\n([a-z ]+)\n\nbefore ([0-9a-f]{64})\n((?:beside [0-9a-f]{64}\n)*)$/.exec(s);
    return m && { words: m[1], i: +m[2], n: +m[3], eightWords: m[4].split(' '), before: unhex(m[5]), beside: (m[6].match(/[0-9a-f]{64}/g) || []).map(unhex) };
  }
  const isProof = (s) => MESSAGE.test(s);
  /* On its way through mails and messages a text may be quoted, wrapped, or lose blanks. That can be put right without danger, because only the true text leads to the
     true words, or, in a whole record, to the marks that stand in it. blanks: blanks of another kind become plain ones too. joined: where the blanks before the lines are
     gone, no one can see whether "- it hums" is a line of its own or the rest of the one before. Then it is the rest, if the line before it is so long that a mail program
     may have ended it there. record: it is a whole record. Of that nothing is left out, only blanks and empty lines. */
  const STARTS = new RegExp(`^(?:[|>+~!-]|(?:by|chance|${[...new Set(Object.values(SHAPE).flatMap((s) => [...s[0], ...s[1], ...s[2]]))].filter(Boolean).join('|')}):)(?: |$)`);
  function unbend(s, { blanks = true, joined = false, record = false } = {}) {
    s = s.replace(/\r\n?/g, '\n'); if (blanks) s = s.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '');
    const at = s.search(record ? /EPIMYSTIC +WITNESS +1[ \t]*$/m : MESSAGE); if (at < 0 || (record && /[^\s>|]/.test(s.slice(0, at)))) return s;
    const start = s.lastIndexOf('\n', at) + 1, first = s.slice(start, at), quote = first.trimEnd(), out = [], last = () => out[out.length - 1] || ''; let part = 0, long = 0, m;
    const lines = s.slice(start).split('\n').map((l) => (!l.startsWith(quote || first) ? l : quote ? l.slice(quote.length).replace(/^ /, '') : l.slice(first.length)).trimEnd());
    const inset = lines.some((l) => /^ {3,}(?:[|>+~!-]|[a-z][a-z ]*:)/.test(l));                // the blanks are still there. Then a line without them is the rest of the one before it
    for (const l of lines) {
      const t = l.trim().replace(/[ \t]+/g, ' '), rest = () => out.push(`${out.pop()} ${l.trim()}`); if (!t) continue;
      if (!part) {
        if (!out.length) out.push(record ? FIRST : ONE);
        else if ((m = /^(\d{1,9}) ([a-z]+(?: [a-z]+)?) (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d)$/.exec(t))) { out.push('', `${m[1]}  ${m[2]}  ${m[3]}`); part = 1; } else if (record) out.push(l); else rest();
      } else if (part === 1) {
        if (record && (m = /^closed ?([0-9a-f]{64})$/.exec(t))) { out.push(CLOSED + m[1]); part = 0; }
        else if (!record && /^Entry \d+ of \d+, held in these words:$/.test(t) && !/^ {3}/.test(l)) { out.push('', t); part = 2; }
        else if (inset ? /^ {3}/.test(l) : STARTS.test(t) && !(joined && long + 1 + t.split(' ')[0].length > 67 && !/^chance: [a-z]{6}\b/.test(t))) out.push('   ' + l.trimStart()); else rest();
      } else if ((m = /^(before|beside) ?([0-9a-f]{64})$/.exec(t))) out.push(...(m[1] === 'before' ? [''] : []), `${m[1]} ${m[2]}`);
      else if (/^be(fore|side)( [0-9a-f]*)?$/.test(t)) out.push(...(t[2] === 'f' ? [''] : []), t.padEnd(7));
      else if (/^be(fore|side) /.test(last()) && last().length < 71 && /^[0-9a-f]+$/.test(t)) out.push(out.pop() + t);
      else if (t.split(' ').every((w) => WORD.test(w))) { if (/^Entry /.test(last())) out.push(t); else rest(); } else break;      // what follows is a greeting
      long = l.length;
    }
    return out.join('\n') + '\n';
  }
  const bare = (s) => s.replace(/[\s>|\u200b]+/g, '');
  /* Gives { holds: true, i, n, words, entry, mended, alone (there is no other text around it) } or { holds: false, problem }. It says that the text, the marks and the words in the message
     agree with one another. Whether it is true is another question: for that the words must be the ones that were given by another way. */
  async function checkProof(s, rounds) {
    let problem = null; const tried = new Set();
    for (const [t, mended] of [[s, false], ...[[false, false], [true, false], [false, true], [true, true]].map(([blanks, joined]) => [unbend(s, { blanks, joined }), true])]) {
      if (tried.has(t)) continue; tried.add(t); const p = takeProof(t); if (!p || proof(p.words, p.i, p.n, p.eightWords, p.before, p.beside) !== t) { problem ||= { problem: 'form' }; continue; }
      const is = parse(p.words), mark = link(p.before, utf8(p.words)), right = p.i >= 1 && is.number === p.i && (p.i > 1 || same(p.before, NOTHING)), up = right ? climb(mark, p.i - 1, p.n, p.beside) : null;
      if (!up) { problem = { problem: 'way', i: p.i, n: p.n }; continue; }
      const words = await wordsOf(headOf(up, p.n), rounds); if (unlike(words, p.eightWords).length) { problem = { problem: 'words', i: p.i, n: p.n }; continue; }
      return { holds: true, i: p.i, n: p.n, words, entry: is, text: p.words, mark, beside: p.beside.length, mended, alone: bare(s) === bare(t) };
    }
    return { holds: false, ...problem };
  }

  /* ---- what was expected against what came back ------------------------------------------------------------------- */

  /* every sentence that can answer an expectation, and what it is worth. The second look asks for the same sentences */
  const SAYS = {
    text: (v) => ({ has: ['yes', `the output holds "${v}"`], not: ['no', `the output does not hold "${v}"`], open: ['open', `the output was still open. So far it does not hold "${v}"`] }),
    'no text': (v) => ({ has: ['no', `the output holds "${v}"`], not: ['yes', `the output does not hold "${v}"`], open: ['open', `the output was still open. So far it does not hold "${v}"`] }),
    file: (v) => ({ none: ['no', `${v} is not there`], formed: ['yes', `${v} has formed`], anew: ['yes', `${v} was written anew`], again: ['yes', `${v} has a new time, and what stands in it is the same as before`], still: ['open', `${v} is there, but it was there before and nothing has touched it`], folder: ['open', `${v} is a folder that was there before`], unread: ['open', `${v} could not be read`] }),
    same: (v) => ({ none: ['no', `${v} is not there any more`], same: ['yes', `${v} is as it was`], other: ['no', `${v} has changed`], folder: ['open', `${v} is a folder, and only a file can be held against what it was`], unread: ['open', `${v} could not be read`] }),
    gone: (v) => ({ still: ['no', `${v} is still there`], gone: ['yes', `${v} is gone`], never: ['open', `${v} is not there, but it was not there before either`], unread: ['open', `${v} could not be read`] }),
  };
  const exitSays = (v, exit) => [+v === +exit ? 'yes' : 'no', `it ended with ${exit}${+v === +exit ? '' : ' and not with ' + v}`], FAILED = (exit) => `it ended with ${exit} and so says itself that it failed`;
  const WORDS_ONLY = 'what was expected stands in words only. It ended with 0 and so says that it went well, but that is its own word';
  /* checks: [[what, value]], what from CHECKS. seen: { exit, ended (in words, when it did not end by itself), open (the output was still open), has(text),
     file(name) -> { was, is, touched } or { unread } }, was and is: the mark of the file before and after. Each answer is ['yes' | 'no' | 'open', sentence].
     An exit of 0 is the program's own word about itself. It counts only for someone who had said before that he expects it. */
  function answers(checks, seen) {
    const out = [];
    if (seen.ended) out.push(['no', seen.ended]); else if (seen.exit !== 0 && !checks.some((c) => c[0] === 'exit')) out.push(['no', FAILED(seen.exit)]);
    for (const [what, v] of checks) {
      if (what === 'exit') { if (!seen.ended) out.push(exitSays(v, seen.exit)); continue; }
      const s = SAYS[what](v), f = /text$/.test(what) ? null : seen.file(v); let k;
      if (!f) k = seen.has(v) ? 'has' : seen.open ? 'open' : 'not'; else if (f.unread) k = 'unread';
      else if (what === 'file') k = !f.is ? 'none' : !f.was ? 'formed' : f.is === FOLDER ? 'folder' : f.is !== f.was ? 'anew' : f.touched ? 'again' : 'still';
      else if (what === 'same') k = !f.is ? 'none' : f.is === FOLDER ? 'folder' : f.is === f.was ? 'same' : 'other';
      else k = f.is ? 'still' : f.was ? 'gone' : 'never';
      out.push(s[k]);
    }
    return out.length ? out : [['open', WORDS_ONLY]];
  }
  const resultOf = (a) => (a.some((x) => x[0] === 'no') ? NOT : a.length && a.every((x) => x[0] === 'yes') ? AS : OPEN);
  /* what can be said of a file that is also named among those that formed (+), changed (~) or ended (-). Only its time may have changed; then it is still as it was */
  const FITS = [['has formed', '+'], ['was written anew', '~'], ['has a new time, and what stands in it is the same as before', '~'], ['is as it was', '~'], ['has changed', '~'], ['is still there', '+~'], ['is gone', '-'], ['is not there', '-'], ['is not there any more', '-']];
  /* Does the result of the program follow from what it says, and does it answer exactly what was asked? ex: the expectation, e: what came back. Null when all is well. */
  function doubt(ex, e) {
    const a = e.fields.filter((f) => ['yes', 'no', 'open'].includes(f[0])), result = e.get('result'), exit = e.get('exit'), left = a.slice(), take = (f) => { const i = left.findIndex(f); return i >= 0 && left.splice(i, 1).length > 0; };
    if (resultOf(a) !== result) return `it says ${result}, and its own lines say ${resultOf(a)}`;
    const no = e.get('output') === 'nothing' && a.find((x) => x[1].startsWith('the output holds "')); if (no) return `it says that ${no[1]}, and that there was no output`;
    if (!ex) return null; const short = (n) => n.replace(/\\/g, '/').replace(/^(\.\/)+/, ''), signs = new Map(e.files.map(([sign, v]) => { const u = unname(v); return [short(u.name.replace(/, [\d,]+ bytes?$/, '')), [sign, u.mark]]; }));
    for (const [w, v] of ex.fields) if (/^(file|same|gone)$/.test(w)) {
      const u = w === 'same' ? unname(v) : { name: v }, [sign, mark] = signs.get(short(u.name)) || []; if (!sign) continue;
      for (const [end, can] of FITS) { const s = `${u.name} ${end}`; if (a.some((x) => x[1] === s) && (!can.includes(sign) || (end === 'is as it was' && mark && mark !== u.mark))) return `it says that ${s}, and names the same file as ${{ '+': 'formed', '~': 'changed', '-': 'ended' }[sign]}`; }
    }
    const asked = ex.fields.filter((f) => CHECKS.includes(f[0])).map(([w, v]) => [w, w === 'same' ? unname(v).name : v]), ended = take(([k, s]) => k === 'no' && /^(it (was (stopped|ended)|could not be started)|Ctrl\+C was pressed)/.test(s));
    while (take(([k, s]) => k === 'no' && s.startsWith(CHANGED))); if (!ended && exit !== '0' && !asked.some((c) => c[0] === 'exit') && !take(([k, s]) => k === 'no' && s === FAILED(exit))) return `it does not say that the command ended with ${exit}`;
    for (const [w, v] of asked) { const can = w === 'exit' ? [exitSays(v, exit)] : Object.values(SAYS[w](v)); if (!take(([k, s]) => can.some((c) => c[0] === k && c[1] === s)) && !(w === 'exit' && ended)) return `it does not answer whether ${w === 'exit' ? 'it ended with ' + v : `"${v}" came as expected`}`; }
    if (!asked.length) take(([k, s]) => k === 'open' && s === WORDS_ONLY); return left.length ? `it answers what was not asked: ${left[0][1]}` : null;
  }
  const CHANGED = 'while it ran, the record was changed';

  /* ---- a second look goes through all of it ---------------------------------------------------------------------- */

  function span(ms) { const s = Math.round(ms / 1000), [size, name] = [[86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']].find((u) => s >= u[0]) || [1, 'second']; return many(Math.round(s / size), name); }
  const GONE = 'Something was taken out there, or a number was changed, or it was put in later. Its own text cannot be checked';
  /* what the marks show at an open place, as the end of a sentence that begins with "entry 7: ". Every cause that is possible is named, and none is said to be the one */
  function why(x, r, by = 'name') {
    if (x.state === 'twice') return `it is entry ${r.entries[x.to - 1][by]} once more`;
    if (x.state === 'elsewhere') return x.to ? `it is closed to entry ${r.entries[x.to - 1][by]} and not to the one before it` : 'it is closed as the first entry of a record, and it does not stand first';
    if (x.state === 'missing') { const n = x.is.number - x.last - 1; return `it ${x.last ? 'comes after entry ' + x.last : 'stands first'}. By the numbers, ${n === 1 ? 'one entry is' : n.toLocaleString('en') + ' entries are'} missing before it. ${GONE}`; }
    return x.at === 1 ? FIRST_OPEN : LATER_OPEN;
  }
  /* signs that a person does not see and that can make a text look like another one. The two that join or part letters belong to many writings */
  const UNSEEN = /(?![\n\t\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}\p{Co}\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/u;
  const filesOf = (e) => (e.kind === 'file' ? [{ name: e.get('name') || '', mark: e.get('mark'), size: +(e.get('size') || '').replace(/\D/g, ''), entries: +e.get('entries') || 0, head: e.get('head'), lost: e.get('place') === 'not known' }] : e.kind === 'came back' ? [...e.all('file'), ...e.all('kept')].map(unname) : []).filter((f) => f.mark);

  /* what each kind of entry is asked. c: what is known so far; say(what, passing) */
  const ASK = {
    begun(x, e, c, say) { if (x.at > 1) say('a beginning in the middle of a record'); },
    expected(x, e, c) { c.waits.set(x.at, 0); },
    'came back'(x, e, c, say) {
      const n = e.numbers('for')[0], ex = n < x.at && c.kind(n) === 'expected' ? c.E[n - 1].is : null, result = e.get('result'), byHand = e.get('compared by') !== 'Witness', lines = e.fields.some((f) => /^(yes|no|open|exit)$/.test(f[0]));
      if (!n) say('an act, and nothing was expected before it'); else if (!ex) say(`it answers entry ${n}, and no expectation stands there`);
      else if (c.waits.get(n)) say(`a second answer to entry ${n}`); else c.waits.set(n, x.at);
      if (![AS, NOT, OPEN].includes(result)) return say('it does not say whether it came as expected');
      c.acts[result]++; const d = byHand && !lines ? null : doubt(ex, e); if (d) say(d);
      if (byHand && result === AS && !e.all('file').length) say('someone says that it came as expected, and gives nothing that another could look at');
    },
    claim(x, e, c, say) {
      const on = e.numbers('rests on'); if (!on.length) say('a claim that rests on nothing');
      for (const n of on) {
        const k = n < x.at ? c.kind(n) : '', result = k === 'came back' ? c.E[n - 1].is.get('result') : '';
        if (!k) say(`it rests on entry ${n}, which does not stand before it`);
        else if (k === 'came back' && result !== AS) say(`it rests on entry ${n}, which ${result === NOT ? 'did not come back as expected' : 'was not enough to tell'}`);
        else if (!['came back', 'file', 'looked over'].includes(k)) say(`it rests on entry ${n}, which shows nothing by itself`);
      }
    },
    async given(x, e, c, say) {
      const w = readWords(e.get('words') || ''), right = !w.problem && w.count && w.count < x.at && !unlike(w.words, await wordsOf(head(c.m, w.count), c.know.rounds)).length;
      if (right) c.held = Math.max(c.held, w.count); else say('the words in it are not the words of this record');
    },
    async 'looked over'(x, e, c, say) { if (c.know.inner && c.deep < 40) for (const f of await lookAgain(e, c.know.inner(e.get('record')), c.know, c.deep + 1)) say(f.what, f.passing); },
    ended(x, e, c) { c.ended ||= x.at; },
  };
  /* everything that can be said of files, and of records that are named in a record. A record may have come from another computer, so no one is told that a file is gone */
  const AWAY = 'is not at its place here', FILE = ['has changed since', 'has changed since, or another file of the same name was looked at', AWAY, 'was not looked at'], RECORD = ['was not looked at', AWAY, 'is not the one that stood here', 'is broken'], LOOK = ['is not there, so the look cannot be repeated', 'is not the one that was looked over'];
  /* What earlier versions said in other words. Their looks are held against the words of today */
  const FIRST_OPEN = 'its text or its closing line was changed, it was put in later, or something before it was taken out', LATER_OPEN = 'it is not closed to the one before it. One of the two was changed or put in later, or something between them was taken out';
  const FORMER = [['is not there any more', AWAY], ['its text or its closing line was changed, or something before it was taken out', LATER_OPEN], [FIRST_OPEN, LATER_OPEN], [/By the numbers, (?:one entry was|([\d,]+) entries were) taken out before it, so its own text cannot be checked/, (_, n) => `By the numbers, ${n ? n + ' entries are' : 'one entry is'} missing before it. ${GONE}`]], today = (s) => FORMER.reduce((t, [a, b]) => t.replace(a, b), s);
  /* do the files named in an entry still stand as they stood? A file that is named again further on is looked at there */
  function askFiles(x, c, say) {
    for (const f of filesOf(x.is)) {
      if (c.latest.get(f.name) !== x.at) continue;
      if (f.head && c.know.inner) {                                                     // a record within a record. It may have grown, but what stood must stand
        const b = c.know.inner(f.name), i = b && read(b), m = i && marks(i);
        if (!b) say(`the record ${f.name} ${f.lost ? RECORD[0] : AWAY}`, true); else if (m.length < f.entries || hex(head(m, f.entries)) !== f.head) say(`the record ${f.name} is not the one that stood here`, true); else if (!i.whole) say(`the record ${f.name} is broken`, true);
      } else if (c.know.stands) {
        const s = c.know.stands(f.name, f.mark, f.size), t = s === 'changed' ? (c.know.handed ? FILE[1] : FILE[0]) : s === 'gone' && !f.lost ? FILE[2] : FILE[3];
        if (s !== 'stands') say(`${f.name} ${f.lost && s === 'changed' && !c.know.handed ? 'was not looked at' : t}`, true);          // another one may only bear the same name
      }
    }
  }
  /* know: { now, stands(name, mark, size) -> 'stands' | 'changed' | 'gone' | 'unknown', inner(name) -> the bytes of a record or null,
     handed (someone gave these files to be looked at), rounds }; all may be missing.
     Gives { found: [{ at, name, what, passing }], held, ended, acts }. passing: it is about files, and those can be otherwise at another time.
     held: up to where words were given away, by its own account. */
  async function lookOver(r, know = {}, deep = 0) {
    const E = r.entries, found = [], now = know.now ?? Date.now(), put = (x) => (what, passing = false) => { found.push({ at: x ? x.at : 0, name: x ? x.name : '', what, passing }); };
    const c = { E, know, deep, m: marks(r), kind: (n) => (E[n - 1] ? E[n - 1].is.kind : ''), waits: new Map(), latest: new Map(), acts: { [AS]: 0, [NOT]: 0, [OPEN]: 0, waiting: 0 }, held: 0, ended: 0 }; let last = -Infinity, late = false;
    if (!r.first) put()('the first line is not the first line of a record'); if (r.tail.length) put()('after the last closed entry stands text that was never closed');
    for (const x of E) for (const f of filesOf(x.is)) c.latest.set(f.name, x.at);
    for (const x of E) {
      const e = x.is, say = put(x); if (x.state !== 'holds') say(why(x, r));
      if (!e.form) say('it is not written as Witness writes'); else if (x.state === 'holds' && e.number !== x.last + 1) say(`it bears the number ${e.number} and comes after number ${x.last}`);
      if (e.stamp && e.time !== e.time) say('it bears a time that does not exist'); if (e.time < last - 999) say(`the clock went back by ${span(last - e.time)}`); if (e.time > now + 60000) say('it bears a time that had not come yet'); if (e.time) last = e.time;
      if (c.ended && !late && e.kind !== 'given') { late = true; say('it was written after the record had ended'); } if (UNSEEN.test(x.text)) say('it holds signs that cannot be seen');
      if (e.get('corrects') !== undefined && !(e.numbers('corrects')[0] < x.at)) say(`it corrects entry ${e.get('corrects')}, which does not stand before it`);
      if (Object.hasOwn(ASK, e.kind)) await ASK[e.kind](x, e, c, say);
      askFiles(x, c, say);
    }
    for (const [n, by] of c.waits) if (!by) { c.acts.waiting++; put(E[n - 1])('nothing has come back for it yet'); }
    found.sort((a, b) => a.at - b.at); return { found, held: c.held, ended: c.ended, acts: c.acts, entries: E.length };
  }
  const sentence = (f) => (f.at ? `entry ${f.name}: ` : '') + f.what, THEN = 'at that time, ';

  /* The findings of a look, as an entry of a record of their own. That record can be looked over in its turn. */
  const heldSays = (n) => (n ? `after entry ${n}` : 'none'), linksSay = (r) => (r.breaks.length ? `${r.breaks.length} do not hold` : 'all hold');
  function lookLines(name, r, res) {
    const m = marks(r); return [field('record', nameSafe(name)), field('entries', String(r.entries.length)), ...(m.length ? [field('head', hex(head(m)))] : []), field('mark', hex(sha(r.bytes))),
      field('links', linksSay(r)), field('words given', heldSays(res.held)), field('found', String(res.found.length)), ...res.found.map((f) => `! ${f.passing ? THEN : ''}${sentence(f)}`)];
  }
  /* Looks over a look: is the record it names still the one it saw, and does a new look at the same entries find the same? What a look says about
     files can have been so at that time and cannot be found again; it must at least be a sentence that a look says.
     e: the entry of the look. b: the bytes of the record it names, or null. */
  async function lookAgain(e, b, know = {}, deep = 0) {
    const n = +e.get('entries'), name = e.get('record'), lost = (what) => [{ what: `the record ${name} ${what}`, passing: true }]; if (!b) return lost(LOOK[0]);
    const done = know.done ||= new Map(), id = hex(sha(b, utf8(JSON.stringify([e.stamp, e.fields, e.found])))); if (!done.has(id)) done.set(id, await again(e, b, know, deep, n, lost)); return done.get(id);      // each look is repeated once, however often it is named. Else a small record could keep this going for ever
  }
  async function again(e, b, know, deep, n, lost) {
    const all = read(b), m = marks(all), exact = hex(sha(b)) === e.get('mark'); if (!exact && !(n && m.length >= n && e.get('head') === hex(head(m, n)))) return lost(LOOK[1]);
    const r = exact ? all : read(b.subarray(0, all.entries[n - 1].end)), res = await lookOver(r, { ...know, now: e.time }, deep), out = [], isThen = (s) => s.startsWith(THEN);
    const then = e.found.filter((s) => !isThen(s)), now = res.found.filter((f) => !f.passing).map(sentence), named = new Set(then.map(today)), seen = new Set(now.map(today));
    for (const s of now) if (!named.has(today(s))) out.push(`it does not name what a new look finds: ${s}`); for (const s of then) if (!seen.has(today(s))) out.push(`it names what a new look does not find: ${s}`);
    const could = new Set(r.entries.flatMap((x) => [...filesOf(x.is).flatMap((f) => [...FILE.map((w) => `${f.name} ${w}`), ...(f.head ? RECORD.map((w) => `the record ${f.name} ${w}`) : [])]), ...(x.is.kind === 'looked over' ? LOOK.map((w) => `the record ${x.is.get('record')} ${w}`) : [])].map((s) => `${THEN}entry ${x.name}: ${s}`)));
    for (const s of e.found.filter(isThen)) if (!could.has(today(s))) out.push(`it says of that time what no look says: ${s.slice(THEN.length)}`);
    if (e.found.length !== +e.get('found')) out.push(`it says that it found ${e.get('found')}, and names ${e.found.length}`);
    if (e.get('links') !== linksSay(r)) out.push(`it says of the links: ${e.get('links')}. That is not so`); if (e.get('words given') !== heldSays(res.held)) out.push(`it says of the words given away: ${e.get('words given')}. That is not so`);
    return out.map((what) => ({ what, passing: false }));
  }

  /* ---- what is said about a record ----------------------------------------------------------------------------------- */

  const Big = (s) => s.replace(/^./, (c) => c.toUpperCase());
  function those(l) {
    const n = l.map((x) => x.full), row = l.every((x, i) => !i || x.at === l[i - 1].at + 1);
    return l.length === 1 ? `entry ${n[0]}` : l.length < 6 ? `entries ${list(n)}` : row ? `entries ${n[0]} to ${n[n.length - 1]}` : `entries ${n.slice(0, 4).join(', ')} and ${many(l.length - 4, 'other')}`;
  }
  /* When entries were doubled, moved or put in, this says it in a few sentences and names no one as the intruder: that the marks do not show. told: the open places that are explained by it. */
  function knots(r) {
    const E = r.entries, ways = chains(r), t = [], told = new Set(), copies = new Map(); if (!ways.length) return { t, told };
    const origin = (x) => (x.state === 'twice' ? origin(E[x.to - 1]) : x); for (const x of r.breaks) if (x.state === 'twice') copies.set(origin(x), [...(copies.get(origin(x)) || []), x]);
    for (const [x, l] of [...copies].slice(0, 4)) { t.push(`Entry ${x.is.number || x.full} stands here ${l.length === 1 ? 'twice' : l.length + 1 + ' times'}.`); l.forEach((y) => told.add(y)); }
    /* a chain divides only where both sides are really closed to the same entry. An open entry may stand at its place, but the marks do not show it */
    const [a, ...more] = ways, closed = (x) => x.state === 'holds' || x.state === 'elsewhere', part = (b) => { let p = 0; while (p < b.length && a[p] === b[p]) p++; return p; }, forks = more.filter((b) => closed(a[part(b)]) && closed(b[part(b)])).slice(0, 4);
    const on = new Set(a), here = E.filter((x) => on.has(x)), off = a.filter((x, i) => x !== here[i]), fine = a.every(closed);
    for (const b of forks) { const p = part(b); t.push(p ? `After entry ${a[p - 1].full} the chain divides: ${those(a.slice(p))} and ${those(b.slice(p))} both go on from there.` : `The chain begins twice: with ${those(a)} and with ${those(b)}.`); }
    if (forks.length) t.push(`${forks.length === 1 ? 'Only' : 'Each time only'} one of the two can have stood there first. Words that were given away earlier can tell which.`);
    if (off.length) t.push(`${off.length === 2 ? `Entries ${list(off.map((x) => x.full))} have changed places.` : `The order was changed between entries ${off[0].full} and ${off[off.length - 1].full}.`}${fine ? ' In the order in which they are closed to one another they hold.' : ''}`);
    /* what is closed to nothing here stands between the others, and is named one by one */
    const rest = E.filter((x) => !on.has(x) && x.state !== 'twice' && !forks.some((b) => b.includes(x))), alone = !off.length && !forks.length && !copies.size && fine && rest.length > 0 && rest.length < a.length && (rest.length < 6 || rest.every((x, i) => !i || x.at === rest[i - 1].at + 1)); if (alone) t.push(`Without ${those(rest)} all others are closed to one another.`);
    for (const x of [a, ...forks].flat()) if (x.state === 'elsewhere' && (alone || !rest.includes(E[x.at - 2]))) told.add(x);
    return { t, told };
  }
  /* Whoever reads that something was changed looks for someone to blame. This is said with it, every time */
  const WHO = 'The marks do not show who did this, or whether anyone meant to. A slip in an editor, a mail program, or two copies put together can do it too. Look for another copy of the file.';
  function verdict(r) {
    const n = r.entries.length, N = n.toLocaleString('en'), all = n === 1 ? 'The one entry is closed.' : `All ${N} entries are closed, each to the one before it.`; if (!r.first && !n) return { good: false, title: 'This is not a record of Witness.', text: `A record begins with the line ${FIRST}.` };
    if (r.whole && !n) return { good: true, title: 'There is no entry in this record yet.', text: '' };
    const odd = r.whole && r.entries.find((x) => x.is.number !== x.at || x.text[0] !== '\n');
    if (odd) return { good: false, title: `${n === 1 ? 'The one entry is' : `All ${N} entries are`} closed, but the numbers do not run on.`, text: `At place ${odd.at.toLocaleString('en')} stands ${odd.is.number && odd.is.number !== odd.at ? `number ${odd.is.number}` : 'an entry without a number'}. Witness gives every entry the number of its place. Whoever closed this record did otherwise, or took something out and closed the rest anew.` };
    if (r.whole) return { good: true, title: all, text: 'Nothing was changed, taken out, put in or exchanged, unless someone wrote everything from that place on anew. The file alone cannot show that. It also cannot show whether entries are missing at its end. Words that were given away earlier can.' };
    const { t, told } = knots(r), more = r.breaks.filter((x) => !told.has(x)), holds = n - r.breaks.length; if (!r.first) t.unshift('The first line of the file was changed. It belongs to no entry.');
    if (n > 2 && more.length === n) t.push('No entry is closed to the one before it any more. A program that changes blanks or signs everywhere, as mail programs do, has this effect.');
    else { for (const x of more.slice(0, 12)) t.push(`Entry ${x.full}: ${why(x, r, 'full')}.`); if (more.length > 12) t.push(`And ${more.length - 12} more.`); }
    if (r.tail.length) t.push('After the last closed entry stands text that was never closed.'); if (!r.breaks.length && n) t.push(all); else if (!told.size && holds) t.push(holds === 1 ? 'The other one is closed.' : `The other ${holds.toLocaleString('en')} are closed.`);
    return { good: false, who: WHO, title: r.breaks.length === 1 ? `It opens at entry ${r.breaks[0].full}.` : r.breaks.length ? `It opens at ${r.breaks.length} places.` : r.tail.length ? 'It opens after the last entry.' : 'It opens at the first line.', text: t.join(' ') };
  }
  /* What typed words say about a record. f: from place(). own: the entry of this very record from which the words were taken, if they were. Such words show nothing by themselves */
  function verdictWords(r, f, own) {
    const n = r.entries.length, N = (x) => x.toLocaleString('en'), one = (l) => l.length === 1;
    if (f.order) return { good: false, at: 0, title: 'These are the right words in another order.', text: `After entry ${N(f.near)} they are: ${f.words.join(' ')}. Read them again, row by row from left to right. If your paper really has another order, your words do not hold this record.` };
    if (f.near) return { good: false, at: 0, title: `Look at word ${list(f.wrong.map(String))} again.`, text: `All others are the words after entry ${N(f.near)}. There ${one(f.wrong) ? 'it is' : 'they are'} ${list(f.wrong.map((i) => f.words[i - 1]))}. If your paper really says otherwise, your words do not hold this record.` };
    if (f.at) {
      const upTo = f.at === 1 ? 'the first entry' : `entries 1 to ${N(f.at)}`, rest = n - f.extra.length - f.at, of = (what) => f.changed.filter((c) => c.what === what).map((c) => c.x), words1 = of('text'), lines = of('line'), first = r.first ? '' : ' The first line of the file was changed. It belongs to no entry.';
      const was = [words1.length ? `${those(words1)} ${one(words1) ? 'was' : 'were'} changed after they were given` : '', lines.length ? `only the closing ${one(lines) ? 'line' : 'lines'} of ${those(lines)} ${one(lines) ? 'was' : 'were'} changed` : ''].filter(Boolean).join(', and ');
      if (f.moved) return { good: false, at: f.at, title: f.extra.length ? `The words fit without ${f.extra.length < 6 ? those(f.extra) : N(f.extra.length) + ' of the entries'}.` : 'The words fit when the entries are put back in their order.', text: `Put together as they were, the first ${f.at === 1 ? 'is the one' : N(f.at) + ' are the ones'} for which these words were given.${f.extra.length ? ` ${Big(those(f.extra))} did not stand there then.` : ''}${was ? ` ${Big(was)}.` : ''}${first}` };
      if (was) return { good: false, at: f.at, title: `These words hold ${upTo}, and ${was}.`, text: `${f.at > f.changed.length ? 'All others up to there stand exactly as they stood then.' : ''}${first}`.trim() };
      return { good: r.first, at: f.at, title: `These words hold ${upTo}.`, text: `${own ? `You took them from entry ${own} of this record. That alone shows nothing: whoever writes a record anew writes these words anew too. Ask the one who was given them.` : 'Up to there every entry stands exactly as it stood when the words were given away.'}${rest > 0 ? ` These words do not reach the ${rest === 1 ? 'entry' : N(rest) + ' entries'} after that, and they cannot show whether more are missing at the end.` : ''}${first}` };
    }
    if (r.breaks.length) return { good: false, at: 0, title: 'These words hold no moment of the record as it is now.', text: `It is broken, as said above. The words were tried with the entries that are here, ${f.part === 0 ? 'as they stand' : `${f.part ? `${N(f.part)} of them ` : ''}in every order that their marks and numbers suggest${f.part ? ' and all others as they stand' : ''}`}, and do not come out. Something that they need may be missing or changed, or they were given for another record, or several of them were misheard.` };
    if (f.missing) return { good: false, at: 0, title: `${f.missing === 1 ? 'One entry is' : N(f.missing) + ' entries are'} missing at the end, or this is another record.`, text: `By the number before them, the words were given for ${N(n + f.missing)} entries. This record has ${N(n)}, and the words hold no moment of it. Look at the number and at each word again before you blame the record.` };
    return { good: false, at: 0, title: 'These words hold no moment of this record.', text: 'Either several of them were misheard, or they were given for another record, or something was changed and everything after it was written anew, or entries are missing at the end. The record alone cannot tell which.' };
  }

  /* a file of which only the ends of lines or the first bytes are otherwise (see mendLines), and a single entry that does not hold */
  const STORED = 'Line ends, blanks or the first bytes of this file were changed, as editors, git and mail programs do it.';
  const notShown = (k) => (k.problem === 'form' ? { title: 'This is not a whole message of Witness.', text: 'Copy all of it, from its first line to the last.' } : { title: 'This does not hold.', text: 'The entry, the marks and the words in it do not belong together. Something in it was changed, by someone or only on its way. Ask for it once more, as a file.' });

  /* The page asks this first: does this browser calculate as it should? */
  const sound = () => hex(sha(utf8('abc'))) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' && speak(new Uint8Array(18)).join('') === 'ba'.repeat(24);

  return { add, begin, read, kindOf, decode, parse, say, field, named, unname, nameSafe, plain, bytes, stamp, marks, head, wordsOf, readWords, place, prove, isProof, checkProof, mendLines, chains, lookOver, lookLines, lookAgain, sentence, answers, resultOf, verdict, verdictWords, notShown, why, sound, list, many, span, those,
    Sha, sha, hex, unhex, utf8, text, KINDS, CHECKS, AS, NOT, OPEN, FIRST, FOLDER, CHANGED, STORED,
    inside: { link, top, way, climb, headOf, speak, slow, byHand, near, unlike, proof, takeProof, unbend, NOTHING, ROUNDS, clean } };
});
