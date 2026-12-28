/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Moment: each writes alone, all of it opens at the same moment.
 *
 * Several people answer one question. Each answer is sealed where it is written. The sealed forms may
 * go through any chat, in any order; no one can read them and no one can change their own any more.
 * When everyone's sealed form is there, everyone gives out their key, and all of it opens at once.
 *
 *   question   what is asked, of whom, and in which way
 *   seal       an answer closed under a key of its own (it hides the answer and it binds the one who wrote it)
 *   key        what opens it, together with a mark of all seals its owner has seen
 *   chance     made from everyone's keys together, so that no one could steer it. It decides draws,
 *              and the order in which answers are shown, so that no one comes first
 *   device     what one of several devices knows. When it gives out its key, the seals it has before it become
 *              fixed: from then on others may know the keys, and whoever knows a key can write it down again
 *              with any mark beside it. So nothing that comes later may change what this device will open
 *
 * Nothing is imported. DESIGN.md gives the thoughts behind it and says which parts are old and known.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('crypto').webcrypto);
  else root.Moment = make(root.crypto);
})(typeof self !== 'undefined' ? self : this, function (source) {
  'use strict';

  /* ---- bytes ----------------------------------------------------------------------------- */

  const utf8 = (s) => new TextEncoder().encode(s), text8 = (b) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b);
  const join = (...parts) => { const p = parts.map((x) => (typeof x === 'string' ? utf8(x) : x)), out = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of p) { out.set(x, at); at += x.length; } return out; };
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), unhex = (s) => new Uint8Array((s.match(/../g) || []).map((x) => parseInt(x, 16)));
  const pair = (n) => new Uint8Array([n >> 8, n & 255]);

  const primes = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n); return p; })();
  const part = (x) => ((x - Math.floor(x)) * 4294967296) | 0, turn = (x, c) => (x >>> c) | (x << (32 - c));
  const K = Int32Array.from(primes, (p) => part(Math.cbrt(p))), H0 = Int32Array.from(primes.slice(0, 8), (p) => part(Math.sqrt(p))), w = new Int32Array(64);
  function sha256(bytes) {                                                // SHA-256 as it is published, in whole numbers of 32 bits
    const n = bytes.length, total = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(total), h = H0.slice(), v = new DataView(m.buffer);
    m.set(bytes); m[n] = 0x80; v.setUint32(total - 8, Math.floor(n / 536870912)); v.setUint32(total - 4, (n << 3) >>> 0);
    for (let at = 0; at < total; at += 64) {
      for (let i = 0; i < 16; i++) w[i] = v.getInt32(at + 4 * i);
      for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + w[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10)); }
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], q = h[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (q + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        q = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
    }
    const out = new Uint8Array(32), o = new DataView(out.buffer); h.forEach((x, i) => o.setInt32(4 * i, x)); return out;
  }

  /* ---- codes that survive any chat: letters and digits only --------------------------------- */

  const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', WIDE = [0, 2, 3, 5, 6, 7, 9, 10, 11], LARGEST = 1000000;
  /* Eight bytes become eleven signs: one number of 64 bits, held in two halves so that nothing is rounded. */
  function spell(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 8) {
      const size = Math.min(8, bytes.length - i); let hi = 0, lo = 0, s = ''; for (let j = 0; j < size; j++) { hi = (hi % 16777216) * 256 + Math.floor(lo / 16777216); lo = (lo % 16777216) * 256 + bytes[i + j]; }
      for (let j = 0; j < WIDE[size]; j++) { const t = (hi % 62) * 4294967296 + lo; hi = Math.floor(hi / 62); lo = Math.floor(t / 62); s = SIGNS[t % 62] + s; } out += s;
    }
    return out;
  }
  function unspell(s) {
    const out = new Uint8Array(Math.floor(s.length / 11) * 8 + Math.max(0, WIDE.indexOf(s.length % 11))), two = new DataView(new ArrayBuffer(8)); if (s.length % 11 && WIDE.indexOf(s.length % 11) < 1) return null;
    for (let i = 0, at = 0; i < s.length; i += 11) {
      const end = Math.min(i + 11, s.length), size = WIDE.indexOf(end - i); let hi = 0, lo = 0; for (let j = i; j < end; j++) { lo = lo * 62 + SIGNS.indexOf(s[j]); hi = hi * 62 + Math.floor(lo / 4294967296); lo %= 4294967296; }
      if (size > 4 ? hi >= 2 ** (8 * size - 32) : hi || lo >= 2 ** (8 * size)) return null;                                                    // no bytes are written so
      two.setUint32(0, hi); two.setUint32(4, lo); for (let j = 8 - size; j < 8; j++) out[at++] = two.getUint8(j);
    }
    return out;
  }
  /* "moment", the kind, four signs that say how many signs follow, and then four bytes to check it by and the thing itself */
  const check = (kind, bytes) => sha256(join('moment-code' + kind, bytes)).subarray(0, 4);
  function code(kind, bytes) { const s = spell(join(check(kind, bytes), bytes)); let n = s.length, size = ''; for (let i = 0; i < 4; i++) { size = SIGNS[n % 62] + size; n = Math.floor(n / 62); } return 'moment' + kind + size + s; }
  const sizeOf = (s) => { let n = 0; for (const c of s.slice(0, 4)) n = n * 62 + SIGNS.indexOf(c); return n; };
  function uncode(kind, s) { if (s.length !== 4 + sizeOf(s)) return null; const b = unspell(s.slice(4)); if (!b || b.length < 5) return null; const body = b.slice(4); return same(b.subarray(0, 4), check(kind, body)) ? body : null; }

  /* What follows after "momentS", up to the next code. A chat may break it into lines, set signs before them, or cut it into several
     messages with a name and a time between. The code says how long it is, so first all letters and digits are taken as they come,
     and if that does not fit, line by line only what can belong to it. */
  const known = new Map();                                                // the same codes come again and again, and to read one is slow
  function gather(kind, rest) {
    const tight = rest.replace(/[^0-9A-Za-z]+/g, ''), size = 4 + sizeOf(tight); if (tight.length < size || size > LARGEST) return null;
    const first = tight.slice(0, size), old = known.get(kind + first); if (old) return old;
    const body = uncode(kind, first); if (body) { const g = { body, text: first }; if (kind !== 'Q') known.set(kind + first, g); return g; }
    const lines = rest.split(/[\r\n]+/); let s = /^[0-9A-Za-z]*/.exec(lines[0])[0], spent = 0;
    for (const line of lines.slice(1)) {
      const left = size - s.length, runs = line.match(/[0-9A-Za-z]+/g) || [];
      for (const run of runs) if (run.length === left) { if ((spent += size) > 4 * LARGEST) return null; const b = uncode(kind, s + run); if (b) return { body: b, text: s + run }; }      // the end may be as short as a name or a time
      const long = runs.reduce((a, b) => (b.length > a.length ? b : a), ''); if (long.length > 15 && long.length < left) s += long;
    }
    return null;
  }

  /* ---- numbers as people write them --------------------------------------------------------- */

  const plain = (x) => (x + 0).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 15 });
  /* Every way in which it can be read. "1,200" has two, and a wrong guess would be a thousand times off. */
  function readings(typed) {
    const no = (why) => { throw new Error(why || 'That is not a number. Write only the number, in digits.'); };
    const s = String(typed).normalize('NFKC').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\p{Nd}/gu, (c) => { const at = c.codePointAt(0); let zero = at; while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--; return String((at - zero) % 10); }).replace(/\u066b/g, '.').replace(/\u066c/g, ',').replace(/[\u2212\u2013]/g, '-').trim().replace(/^\+\s*/, '').replace(/^-\s+/, '-').replace(/(\d)[\s_'\u2019](?=\d{3}(?!\d))/g, '$1');
    const m = /^(-?)([\d.,]*)$/.exec(s); if (!m || !/\d/.test(s)) no();
    if (s.replace(/\D/g, '').replace(/^0+/, '').length > 15) no('At most 15 digits.');
    const signs = m[2].replace(/\d/g, ''), p = m[2].split(/[.,]/), end = p.at(-1), before = p.slice(0, -1), give = (...all) => all.map((x) => plain(Number(m[1] + x)));
    const groups = (g) => g.length === 1 || (/^\d{1,3}$/.test(g[0]) && g.slice(1, -1).every((x) => /^\d{2,3}$/.test(x)) && /^\d{3}$/.test(g.at(-1)));
    if (!signs) return give(end);
    if (signs.length === 1) return end.length === 3 && /^[1-9]\d{0,2}$/.test(p[0]) ? give(p.join(''), p.join('.')) : give((p[0] || '0') + '.' + (end || '0'));
    if (/^(,+\.|\.+,)$/.test(signs) && groups(before)) return give(before.join('') + '.' + (end || '0'));
    if (/^(,+|\.+)$/.test(signs) && groups(p)) return give(p.join('')); return no();
  }

  /* ---- the question ----------------------------------------------------------------------- */

  const EDITION = 2, KINDS = ['words', 'number', 'choice', 'draw'], MOST = 40, LONGEST = 2000;
  const fresh = (n) => source.getRandomValues(new Uint8Array(n));
  const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b\u202a-\u202e\u2060-\u206f\ufeff]/g;     // signs that do not show, or that turn the writing of others around
  const cut = (s, n) => [...String(s ?? '').replace(UNSEEN, '').trim()].slice(0, n).join('').trim(), clean = (s, n) => cut(String(s ?? '').normalize('NFC').replace(/\s+/g, ' '), n);
  const alike = (p) => p.toLowerCase().replace(/[\u061c\u200c-\u200f]/g, '');
  /* what: { ask, kind, people, options, unit, draw: 'one' | 'order' | 'gift', before, pairs, round } */
  function question(what) {
    const people = (what.people || []).map((p) => clean(p, 40)).filter(Boolean), kind = what.kind || 'words';
    if (!KINDS.includes(kind)) throw new Error('There is no such kind of question.');
    if (people.length < 2) throw new Error('A moment needs at least two people.');
    if (people.length > MOST) throw new Error('At most ' + MOST + ' people.');
    if (new Set(people.map(alike)).size !== people.length) throw new Error('Two people have the same name. Give one of them a second name.');
    const ask = cut(what.ask, 1000); if (!ask) throw new Error('What is asked?');
    const q = { v: EDITION, id: what.id || hex(fresh(8)), ask, kind, people };
    if (kind === 'choice' || (kind === 'draw' && what.draw === 'one' && what.options && what.options.length)) {
      q.options = [...new Set((what.options || []).map((x) => clean(x, LONGEST)).filter(Boolean))]; if (q.options.length < 2) throw new Error('There must be at least two things to choose from.');
    }
    if (kind === 'number' && clean(what.unit, 24)) q.unit = clean(what.unit, 24);
    if (kind === 'draw') q.draw = ['one', 'order', 'gift'].includes(what.draw) ? what.draw : 'one';
    if (what.before) {                                                  // the answers of the moment this one looks back on
      if (kind === 'draw' || !Array.isArray(what.before) || what.before.length !== people.length || what.before.some((a) => a !== opened(q, meant(q, a)))) throw new Error('The earlier answers do not fit.'); q.before = what.before;
    }
    if (what.pairs) {                                                   // who says back whose answer
      if (!q.before || what.pairs.length !== people.length || new Set(what.pairs).size !== people.length || what.pairs.some((p, i) => !Number.isInteger(p) || p < 0 || p >= people.length || p === i)) throw new Error('This is no circle.'); q.pairs = what.pairs;
    }
    if (what.round > 1) q.round = Math.min(999, Math.floor(what.round));
    if (bytesOf(q).length > 0.7 * LARGEST) throw new Error('This is too long.'); return q;
  }
  const bytesOf = (q) => utf8(JSON.stringify(q)), markOf = (q) => sha256(join('moment-question', bytesOf(q)));
  const questionCode = (q) => code('Q', bytesOf(q));
  /* A question from elsewhere is taken only if this page could have made it, sign for sign. */
  const good = (q) => { try { return q.v === EDITION && /^[0-9a-f]{16}$/.test(q.id) && JSON.stringify(question(q)) === JSON.stringify(q); } catch { return false; } };

  /* ---- sealing ----------------------------------------------------------------------------- */

  /* An answer as it is meant: words as they are, a number in plain form, a choice as its place in the list. */
  function meant(q, answer) {
    if (q.kind === 'draw') return '';
    if (q.kind === 'number') {
      if (typeof answer === 'number') { if (!(Math.abs(answer) < 1e15)) throw new Error('That is not a number.'); return plain(answer); }
      const r = readings(answer); if (r.length > 1) throw Object.assign(new Error('This can be read in two ways. Which do you mean?'), { ways: r.map(Number) }); return r[0];
    }
    if (q.kind === 'choice') { const i = Number(answer); if (!Number.isInteger(i) || i < 0 || i >= q.options.length) throw new Error('Choose one of them.'); return String(i); }
    const s = String(answer).trim(); if (!s) throw new Error('Nothing is written yet.'); if (s.length > LONGEST) throw new Error('At most ' + LONGEST + ' characters.'); return s;
  }
  /* The way back. Undefined when a changed program has sealed something that is no answer to this question. */
  function opened(q, text) { try { const a = q.kind === 'number' || q.kind === 'choice' ? Number(text) : text; return meant(q, a) === text ? a : undefined; } catch { return undefined; } }
  const stream = (key, n) => { const out = new Uint8Array(n); for (let i = 0; 32 * i < n; i++) out.set(sha256(join('moment-stream', key, pair(i))).subarray(0, Math.min(32, n - 32 * i)), 32 * i); return out; };
  const over = (a, b) => a.map((x, i) => x ^ b[i]);
  const binding = (mark, who, key, body) => sha256(join('moment-seal', mark, new Uint8Array([who]), key, body));
  /* Gives { code, key }. The key stays with its owner until everyone's seal is there. */
  function seal(q, who, answer) {
    if (!(who >= 0 && who < q.people.length)) throw new Error('Who is answering?');
    const said = utf8(meant(q, answer)), size = Math.max(64, 64 * Math.ceil((said.length + 2) / 64)), body = new Uint8Array(size);   // filled up, so that a seal shows only roughly how much was written
    body.set(pair(said.length)); body.set(said, 2);
    const key = fresh(16), mark = markOf(q);
    return { code: code('S', join(mark.subarray(0, 16), new Uint8Array([who]), binding(mark, who, key, body), over(body, stream(key, size)))), key: hex(key) };
  }
  /* In front of every seal and key stands the first half of the mark of its question; the whole mark is in the binding. */
  function readSeal(b) { return b.length < 49 + 64 || (b.length - 49) % 64 ? null : { mark: hex(b.subarray(0, 16)), who: b[16], bind: b.slice(17, 49), body: b.slice(49), id: hex(sha256(join('moment-id', b))) }; }
  function readKey(b) { return b.length === 65 ? { mark: hex(b.subarray(0, 16)), who: b[16], key: b.slice(17, 33), seen: hex(b.subarray(33)) } : null; }

  /* The mark of all seals together, in the order of the people. Whoever gives out a key says with it which seals they had before them. */
  const seenMark = (mark, seals) => hex(sha256(join('moment-seen', mark, ...seals.map((s) => unhex(s.id)))));
  const keyCode = (q, who, key, seals) => { const mark = markOf(q); return code('K', join(mark.subarray(0, 16), new Uint8Array([who]), unhex(key), unhex(seenMark(mark, seals)))); };

  /* Finds every code in any text, for example in a whole chat copied at once. */
  function read(text) {
    const t = String(text).replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, ''), starts = [...t.matchAll(/moment([QSK])/g)], out = { questions: [], seals: [], keys: [], broken: 0, edition: 0 };
    starts.forEach((m, i) => {
      const rest = t.slice(m.index + 7, starts[i + 1]?.index); if (rest.replace(/[^0-9A-Za-z]+/g, '').length < 20) return;      // only the word, no code
      const g = gather(m[1], rest); let x = null;
      if (g && m[1] === 'Q') { try { const q = JSON.parse(text8(g.body)); if (good(q)) out.questions.push(x = q); else if (q.v > EDITION) x = out.edition = q.v; } catch { /* broken */ } }
      if (g && m[1] === 'S') { x = readSeal(g.body); if (x) out.seals.push({ ...x, code: 'momentS' + g.text }); }
      if (g && m[1] === 'K') { x = readKey(g.body); if (x) out.keys.push({ ...x, code: 'momentK' + g.text }); }
      if (!x) out.broken++;
    });
    return out;
  }

  /* ---- the moment -------------------------------------------------------------------------- */

  /* Everything that has come in, in the order of the chat. Gives where the moment stands:
     'sealing'  some have not sealed;  'opening' all have, some keys are missing;  'open'  everything is there and agrees;
     'broken'   something does not agree. Until it is open no answer is given out, not even one whose key is there.
     own: what this device holds itself, { me, mine: { key, code }, fixed }. */
  function look(q, seals, keys, own = {}) {
    const mark = markOf(q), label = hex(mark.subarray(0, 16)), n = q.people.length, here = (x) => x.mark === label && x.who < n, came = q.people.map(() => []), given = q.people.map(() => []);
    for (const s of seals) if (here(s)) { const c = came[s.who], i = c.findIndex((x) => x.id === s.id); if (i >= 0) c.splice(i, 1); c.push(s); }
    for (const k of keys) if (here(k)) given[k.who].push(k);
    /* which seals count: the fixed ones; else those that the given keys speak of; else the last of each */
    const set = own.fixed ? came.map((c, i) => c.find((s) => s.id === own.fixed[i]) || null) : spokenOf(mark, came, keys.filter(here)) || came.map((c) => c.at(-1) || null);
    const sealed = set.map(Boolean), twice = q.people.map((_, i) => i).filter((i) => came[i].length > 1), late = twice.filter((i) => came[i].at(-1) !== set[i]), trouble = [];
    const base = { sealed, seals: set, twice, late, trouble, other: seals.concat(keys).filter((x) => !here(x)).length, twin: !!(own.mine && set[own.me] && set[own.me].code !== own.mine.code) };
    if (!sealed.every(Boolean)) return { ...base, state: 'sealing', opened: given.map((g) => g.length > 0) };
    const seen = seenMark(mark, set), used = [], fit = [];
    const answers = set.map((s, i) => {
      const tries = i !== own.me ? given[i] : own.mine && own.fixed ? [{ key: unhex(own.mine.key), seen }] : [];     // in one's own name only one's own key counts
      const right = tries.map((k) => ({ ...k, body: over(s.body, stream(k.key, s.body.length)) })).filter((k) => same(binding(mark, i, k.key, k.body), s.bind));
      if (!right.length) { if (tries.length) trouble.push({ what: 'does not open', who: i }); return null; }
      if (right.some((k) => k.seen !== seen)) trouble.push({ what: 'not in step', who: i }); else if (i !== own.me) fit.push(right[0].code);
      const body = right[0].body, size = (body[0] << 8) | body[1]; used[i] = right[0].key; let a; try { a = opened(q, text8(body.slice(2, 2 + size))); } catch { /* no text */ }
      if (a === undefined) trouble.push({ what: 'no answer', who: i }); return a;
    });
    const has = q.people.map((_, i) => !!used[i]);
    if (trouble.length) return { ...base, state: 'broken', opened: has };
    if (!has.every(Boolean)) return { ...base, state: 'opening', opened: has, fit };
    const luck = chanceFrom(mark, used); return { ...base, state: 'open', opened: has, fit, answers, order: luck('order').order(n), ...(q.kind === 'draw' ? { drawn: draw(q, luck) } : {}), luck };
  }
  /* Someone sealed more than once. If a key has been given, its mark tells which seals were before its owner. */
  function spokenOf(mark, came, keys) {
    if (!keys.length || came.some((c) => !c.length) || came.every((c) => c.length === 1) || came.reduce((p, c) => p * c.length, 1) > 4096) return null;
    let sets = [[]]; for (const c of came) sets = sets.flatMap((s) => c.map((x) => [...s, x]));
    const marks = new Map(sets.map((s) => [seenMark(mark, s), s])), k = keys.find((x) => marks.has(x.seen)); return k ? marks.get(k.seen) : null;
  }

  /* Chance from everyone together. As long as one single person's key was not known to the others beforehand,
     no one could know or steer what comes. Each use has a stream of its own, so that all devices get the same from it at any time. */
  function chanceFrom(mark, keys) {
    const root = sha256(join('moment-chance', mark, ...keys));
    const luck = (use) => {
      let block = 0, pool = [];
      const word = () => { if (!pool.length) { const h = new DataView(sha256(join('moment-lot', root, pair(block++), use)).buffer); for (let i = 0; i < 32; i += 4) pool.push(h.getUint32(i)); } return pool.shift(); };
      const below = (n) => { const top = 4294967296 - (4294967296 % n); for (;;) { const w = word(); if (w < top) return w % n; } };
      const order = (n) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = below(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      return { below, order };
    };
    luck.id = (use) => hex(sha256(join('moment-next', root, use)).subarray(0, 8)); return luck;
  }
  const circle = (order) => { const to = []; order.forEach((p, i) => { to[p] = order[(i + 1) % order.length]; }); return to; };       // everyone gives to one and receives from one, never to themselves
  function draw(q, luck) {
    const l = luck('draw'); if (q.draw === 'one') return { one: l.below((q.options || q.people).length) };
    const order = l.order(q.people.length); return q.draw === 'order' ? { order } : { to: circle(order) };
  }

  /* ---- one of several devices ---------------------------------------------------------------- */

  /* It knows { q, me, mine: { key, code }, seals: [codes], keys: [codes], fixed }. */
  const stand = (d) => { const r = read([...d.seals, ...d.keys].join(' ')); return look(d.q, r.seals, r.keys, d); };
  /* Takes in whatever was copied out of a chat, and says what was in it. Of two seals of one person the later one in the chat counts. */
  function take(d, text) {
    const r = read(text), label = hex(markOf(d.q).subarray(0, 16)), mine = d.mine && d.mine.code, had = d.seals.length + d.keys.length, there = (x) => x.mark === label;
    const seals = [...new Set(r.seals.filter(there).map((s) => s.code).reverse())].reverse(), keys = r.keys.filter(there).map((k) => k.code), last = mine && !seals.includes(mine) ? [mine] : [];
    d.seals = [...d.seals.filter((c) => !seals.includes(c) && !last.includes(c)), ...seals, ...last]; d.keys = [...new Set([...d.keys, ...keys])];
    return { fresh: d.seals.length + d.keys.length - had, codes: seals.length + keys.length, other: r.seals.concat(r.keys).filter((x) => !there(x)).length, broken: r.broken, mine: seals.includes(mine), key: r.keys.some((k) => there(k) && d.mine && hex(k.key) === d.mine.key) };
  }
  /* Gives out the key, or null while it must stay here. Giving it fixes the seals. own: what this person has to send. all: with it everything
     that is here and in step, so that whoever copies this one message out of the chat has it all. */
  function give(d) {
    const v = stand(d); if (!d.mine || !v.sealed.every(Boolean)) return null;
    if (!d.fixed) { if (v.twin || v.trouble.length) return null; d.fixed = v.seals.map((s) => s.id); }
    const key = keyCode(d.q, d.me, d.mine.key, v.seals); return { key, own: [d.mine.code, key], all: [...v.seals.map((s) => s.code), ...(v.fit || []), key] };
  }
  /* One device that holds the keys of all goes on without those who have not sealed: what is sealed is sealed anew for the smaller round, unseen. */
  function without(d) {
    const v = stand(d), here = d.q.people.map((_, i) => i).filter((i) => v.sealed[i]), some = (a) => a && here.map((i) => a[i]), q = question({ ...d.q, id: null, people: some(d.q.people), before: some(d.q.before) });
    const all = here.map((i, j) => { const s = v.seals[i], b = over(s.body, stream(unhex(d.held[i]), s.body.length)); return seal(q, j, opened(d.q, text8(b.slice(2, 2 + ((b[0] << 8) | b[1]))))); });
    return { q, seals: all.map((s) => s.code), held: all.map((s) => s.key) };
  }

  /* ---- what numbers say together --------------------------------------------------------------- */

  /* "gather" is given only where two thirds of them stand within a third of the span. Whoever is further from these than they are from
     each other stands apart. Nothing here depends on where zero is, except "wide", which is for amounts and not for degrees or years. */
  function together(values) {
    const v = values.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x), n = v.length, lo = v[0].x, hi = v[n - 1].x, x = (i) => v[i].x;
    const middle = n % 2 ? x((n - 1) / 2) : (x(n / 2 - 1) + x(n / 2)) / 2; let best = null, gather = null;
    if (n >= 4 && hi > lo) for (let size = Math.ceil((2 * n) / 3); size < n; size++) for (let i = 0; i + size <= n; i++) { const w = x(i + size - 1) - x(i); if (3 * w <= (hi - lo) * (1 + 1e-9) && (!best || size > best.size || w < best.w)) best = { i, size, w }; }
    if (best) {
      const from = x(best.i), to = x(best.i + best.size - 1); let gap = 0; for (let i = best.i + 1; i < best.i + best.size; i++) gap = Math.max(gap, x(i) - x(i - 1));
      gather = { from, to, who: v.slice(best.i, best.i + best.size).map((e) => e.i), apart: v.filter((e) => from - e.x > gap || e.x - to > gap).map((e) => e.i) };
    }
    return { lo, hi, middle, gather, wide: !gather && n >= 4 && lo >= 0 && hi - lo > middle, strewn: v.reduce((s, e) => s + Math.abs(e.x - middle), 0) };
  }
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  /* The sentences about them. Each can be counted, and none of them judges. show: writes a number the way it is written here. */
  function tell(q, values, show = plain) {
    const t = together(values), n = values.length, unit = q.unit ? ' ' + q.unit : '', g = t.gather, names = (who) => list(who.map((i) => q.people[i]));
    const out = [t.lo === t.hi ? `${n === 2 ? 'Both' : 'All'} said ${show(t.lo)}${unit}.` : `From ${show(t.lo)} to ${show(t.hi)}${unit}. The middle is ${show(t.middle)}.`];
    if (g) { out.push(g.from === g.to ? `${g.who.length} of ${n} said ${show(g.from)}.` : `${g.who.length} of ${n} lie between ${show(g.from)} and ${show(g.to)}.`); if (g.apart.length) out.push(`${names(g.apart)} ${g.apart.length === 1 ? 'stands' : 'stand'} apart, and may know something the others do not.`); }
    if (t.wide) out.push('They do not gather anywhere. Did all of you understand the question in the same way?');
    if (q.before && values.every((x, i) => x === q.before[i])) out.push('No one has changed their number.');
    else if (q.before) {
      const b = together(q.before), span = t.hi - t.lo - (b.hi - b.lo), strewn = t.strewn - b.strewn;
      out.push(b.lo === b.hi ? `The last time all said ${show(b.lo)}.` : `The last time it was from ${show(b.lo)} to ${show(b.hi)}, and the middle was ${show(b.middle)}.`);
      if (span < 0 && strewn < 0) out.push('You have come closer together.'); if (span > 0 && strewn > 0) out.push('You have moved further apart.');
    }
    return out;
  }

  /* ---- what can follow from an open moment --------------------------------------------------- */

  /* The name of what follows is made from the moment itself. So everyone who takes the same step has the same question before them,
     and it need not be sent. */
  const next = {
    again: (q, m) => question({ ...q, id: m.luck.id('again'), before: m.answers, pairs: null, round: (q.round || 1) + 1 }),
    back: (q, m) => question({ id: m.luck.id('back'), ask: q.ask, kind: 'words', people: q.people, before: m.answers.map((a) => said(q, a)), pairs: circle(m.luck('back').order(q.people.length)) }),
    choose: (q, m, ask) => question({ id: m.luck.id('choose'), ask, kind: 'choice', people: q.people, options: m.order.map((i) => said(q, m.answers[i])) }),
  };
  const said = (q, a) => (q.kind === 'choice' ? q.options[a] : q.kind === 'number' ? plain(a) + (q.unit ? ' ' + q.unit : '') : String(a));

  const sound = () => hex(sha256(utf8('abc'))) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  return { question, questionCode, good, seal, keyCode, read, look, take, give, without, stand, together, tell, list, next, said, meant, sound, MOST, LONGEST, inside: { sha256, spell, unspell, code, uncode, markOf, chanceFrom, draw, circle, hex, unhex, seenMark, bytesOf, opened, readings, plain } };
});
