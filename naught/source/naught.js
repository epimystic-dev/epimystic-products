/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Naught: an empty cell is not always nothing.
 *
 * In every table there are places where no value stands: empty cells, zeros, dashes, "n/a", 999, 1900-01-01. They look
 * alike and mean different things:
 *
 *   cannot be here    the question does not arise in this row
 *   not yet           it has not come, and it still can
 *   not recorded      it is there, and nobody looked or wrote it down
 *   really nothing    someone looked, and it is zero
 *   cancelled out     there was something on both sides, and together it is zero
 *   has ended         it was here, and it is over
 *   unsure            nobody has said
 *
 * This file does four things:
 *
 *   1 reading      CSV, a paste or .xlsx becomes columns in which every different text is kept once
 *   2 finding      which places hold nothing, also in disguise, and in which rows they lie together
 *   3 counting     what count, sum, mean and middle are under what has been said about these places
 *   4 giving back  the same cells, and beside every column with nothings one that names them
 *
 * What is found in 2 is a question and never an answer. It changes no figure until a person has said what it is. Until
 * then the place is unsure, and the figures say how much hangs on it. The limits in 3 are exact: the smallest and the
 * largest figure that any way of filling the unknown places could give. tests/test.js fills them in every possible way.
 *
 * Nothing is imported, nothing is sent. It was worked out from Epimystic's own principles.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Naught = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const fail = (say) => { const e = new Error(say); e.plain = true; throw e; };              // a fault that is told to a person as it stands
  const BLANK = /^[\s\u00ad\u180e\u200b-\u200f\u2060\ufeff]*$/;                                // an eye sees nothing there
  const blank = (s) => s === '' || BLANK.test(s), greatest = (l, from = -Infinity) => l.reduce((a, b) => (b > a ? b : a), from);      // Math.max(...l) breaks when l is long

  /* ==== 1 reading ================================================================================================ */

  /* ---- from bytes to letters ---- */

  /* A mark at the beginning says how the letters are written. Without one, UTF-8 is recognised by itself, because other
     writings almost never happen to be valid UTF-8. What is left is one of the old writings with 256 signs; which one, the
     bytes do not tell, so "sure" is false and the page asks. */
  function decode(bytes, as) {
    const starts = (...m) => m.every((x, i) => bytes[i] === x); let enc = as || (starts(0xEF, 0xBB, 0xBF) ? 'utf-8' : starts(0xFF, 0xFE) ? 'utf-16le' : starts(0xFE, 0xFF) ? 'utf-16be' : '');
    if (!enc) {                                                       // two bytes for each letter and no mark: in every text many of the second ones are 0
      const n = Math.min(bytes.length & ~1, 4000); let first = 0, second = 0; for (let i = 0; i < n; i += 2) { if (!bytes[i]) first++; if (!bytes[i + 1]) second++; }
      if (n > 3 && second > n / 16 && !first) enc = 'utf-16le'; else if (n > 3 && first > n / 16 && !second) enc = 'utf-16be';
    }
    if (enc) return { text: new TextDecoder(enc).decode(bytes), encoding: enc, sure: true, lost: 0 };
    const text = new TextDecoder().decode(bytes); if (!text.includes('\ufffd')) return { text, encoding: 'utf-8', sure: true, lost: 0 };
    const lost = text.match(/\ufffd/g).length, good = text.match(/[^\x00-\x7f]/g).length - lost;
    if (lost * 20 <= good) return { text, encoding: 'utf-8', sure: true, lost };             // a few broken letters in a text that is otherwise whole
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252', sure: false, lost: 0 };
  }

  /* ---- from letters to cells ---- */

  /* Goes through the text once and hands over the cells of each line. A quotation mark counts as one only where a cell
     begins, and it is closed only where a cell can end. Any other mark is a letter: 5" pipe stays 5" pipe. In a file that
     never closes a mark, that mark was a letter too, and the cell is read again without it.
     Two mistakes are common. In "He said "hi", ok" the inner marks are not doubled; in "Smith" & Co something follows after
     the closing one. Which it is, the line shows: mostly only one reading gives it as many cells as the others have (w). */
  function scan(text, { sep, quote = '"', back = false, w = 0 }, each, most = Infinity) {
    const n = text.length, S = sep.charCodeAt(0), Q = quote ? quote.charCodeAt(0) : -1; let i = 0, lines = 0, odd = 0, inner = 0, reach = Infinity, cells = [];
    const ends = (k) => { let m = k; while (text.charCodeAt(m) === 32) m++; const c = m < n ? text.charCodeAt(m) : 10; return c === S || c === 10 || c === 13 ? m : -1; }, stop = (k) => { while (k < n) { const c = text.charCodeAt(k); if (c === S || c === 10 || c === 13) break; k++; } return k; };
    const rest = (k) => {                                                                     // how many cells follow in this line from here on
      let m = 0; for (;;) { m++; let j = k, e = -1; while (text.charCodeAt(j) === 32) j++; if (text.charCodeAt(j) === Q) for (let q = text.indexOf(quote, j + 1), t = 0; q >= 0 && q - j < 5000 && t < 50; t++) { if (text.charCodeAt(q + 1) === Q) { q = text.indexOf(quote, q + 2); continue; } e = ends(q + 1); if (e >= 0) break; q = text.indexOf(quote, q + 1); } if (e < 0) e = stop(k); if (e >= n || text.charCodeAt(e) !== S) return m; k = e + 1; }
    };
    const count = (e) => cells.length + 1 + (text.charCodeAt(e) === S ? rest(e + 1) : 0);     // the cells of this line, if the present one ends at e
    const later = (k) => { let q = k, e = -1; do q = text.indexOf(quote, q + 1); while (q >= 0 && q - k < 5000 && (e = ends(q + 1)) < 0); return q >= 0 ? e : -1; };      // where it would end with a later mark
    const follows = (k) => { const a = stop(k + 1), b = later(k), one = w && count(a) === w, two = w && b >= 0 && count(b) === w; return one !== two ? one : b < 0 || /[\r\n]/.test(text.slice(k, b)); };                 // does it go on after its closing mark at k?
    const slashes = (k, from) => { let s = 0; while (k - 1 - s >= from && text.charCodeAt(k - 1 - s) === 92) s++; return s; };
    while (i < n && lines < most) {
      let e = -1, cell = '';
      if (Q >= 0) {
        let j = i; while (text.charCodeAt(j) === 32) j++;                                     // a space before the mark does not belong to the cell
        if (text.charCodeAt(j) === Q) {
          let k = j + 1, twice = false, loose = 0, letter = false; const alone = () => /[\r\n]/.test(text.slice(j, k)) && (!w || count(stop(i)) === w);      // the next marks stand in other lines, and this line is whole without them: then its mark was a letter
          for (;;) {
            k = text.indexOf(quote, k); if (k < 0 || k - j > reach) { k = -1; break; }
            if (back && slashes(k, j + 1) % 2) { twice = true; k++; continue; }
            if (text.charCodeAt(k + 1) === Q) { twice = true; k += 2; continue; }
            const m = ends(k + 1); if ((m < 0 || loose) && alone()) { letter = true; break; }
            if (m >= 0) { let b; if (!(w && loose % 2 && count(m) !== w && (b = later(k)) >= 0 && count(b) === w)) { e = m; break; } }      // "He said "hi", ok": the second of a pair inside is not the end
            else if (!back && follows(k)) { odd++; e = stop(k + 1); break; }
            odd++; loose++; k++;
          }
          if (letter) odd++; else if (k < 0) { odd++; reach = 5000; }                         // looked to the end once; from now on only a little way
          else if (ends(k + 1) < 0) cell = text.slice(i, e);                                  // "Smith" & Co stays as it is written
          else { cell = text.slice(j + 1, k); if (twice || (back && cell.includes('\\'))) cell = back ? cell.replace(quote === '"' ? /\\(["\\])|"(")/g : /\\(['\\])|'(')/g, '$1$2') : cell.split(quote + quote).join(quote); }
        }
      }
      if (e < 0) { for (e = i; e < n; e++) { const c = text.charCodeAt(e); if (c === S || c === 10 || c === 13) break; } cell = text.slice(i, e); if (Q >= 0 && cell.includes(quote)) inner++; }
      cells.push(cell);
      if (e < n && text.charCodeAt(e) === S) { i = e + 1; if (i < n) continue; cells.push(''); } else i = e + (text.charCodeAt(e) === 13 && text.charCodeAt(e + 1) === 10 ? 2 : 1);
      each(cells, ++lines); cells = [];
    }
    return { lines, odd, inner };                                                              // inner: marks inside a cell that does not begin with one
  }

  /* What separates the cells, and how are they quoted? Every way is tried on the first lines. The right one gives nearly
     all lines the same number of cells and leaves no mark in the middle of a word. Lines of one cell above a table are its
     title. */
  const SEPARATORS = ['\t', ';', '|', ','];
  function guess(text, only = SEPARATORS) {
    const spaced = (sep, t) => (t.split(sep + ' ').length - 1) * 2 > t.split(sep).length - 1, number = (l) => numberOf(l, ',') || numberOf(l, '.');
    /* Is it one column after all? A list of remarks has commas with a space after them, and in some lines none. A column of
       figures has a mark in them: 1,5. */
    const alone = (sep, from, W) => {
      if (from === W.length || ((sep === ',' || sep === ';') && W.includes(1) && spaced(sep, head))) return true; if (sep !== ',') return false;
      const L = head.split(/\r\n|\r|\n/).filter((l) => !blank(l)).slice(0, 400), below = L.slice(from || 1), n = below.filter(number).length; return (from > 0 || L[0].includes(', ')) && n > 0 && n >= .7 * below.length && !(from && below[0].includes(',') && !number(below[0]));
    };
    const cut = text.length > 200000 ? Math.max(text.lastIndexOf('\n', 200000), text.lastIndexOf('\r', 200000)) : -1, head = cut > 0 ? text.slice(0, cut) : text.slice(0, 1000000), tries = [];
    for (const sep of only) if (head.includes(sep)) {
      const ways = [['"', false]]; if (head.includes('\\"')) ways.push(['"', true]); if (head.includes('"')) ways.push(['', false]);
      if (new RegExp(`(?:^|[\\r\\n${sep}]) *'`).test(head)) { ways.push(["'", false]); if (head.includes("\\'")) ways.push(["'", true]); }
      let clean = false;
      for (const [quote, back] of ways) {
        if (clean && (!quote || (back && quote === '"'))) continue;                            // the marks are in order, so what stands between them is one cell
        const W = [], wide = new Map(), within = (x, q) => x.length > 1 && x[0] === q && x.endsWith(q); let from = 0, w = 0, most = 0, fit = 0, cells = 0, bound = 0, torn = 0, held = 0;
        const { odd: strange, inner } = scan(head, { sep, quote, back }, (c) => { if (c.length === 1 && blank(c[0])) return; W.push(c.length); for (const x of c) if (x) { cells++; if (quote === '"' && within(x, "'")) bound++; if (!quote && x.includes('"')) { if (within(x, '"')) held++; else if (x.split('"').length % 2 === 0) torn++; } } }, 400);
        while (W[from] === 1) from++; const under = from && W.length > from + 1 && W.slice(from).every((k) => k > 1), of = under ? W.slice(from) : W, first = of[0], all = of.length; for (const k of of) wide.set(k, (wide.get(k) || 0) + 1);
        for (const [k, m] of wide) if ((k > 1 || from) && (m > most || (m === most && k > w))) { w = k; most = m; } for (const [k, m] of wide) fit += m * (k === w ? 1 : k > 1 && k <= Math.max(w, first) ? .8 : k === 1 && !from ? .4 : 0);
        const odd = strange + torn, one = w < 2 || (from && !under && fit < .6 * all) || alone(sep, from, W); if (!odd && quote === '"') clean = true;
        /* against a way of reading: marks out of place, words torn at a mark, whole cells that still stand in "marks" or 'marks' */
        tries.push({ sep, quote, back, w, first, odd, score: one ? 0 : fit / all + (first === w ? .2 : 0) - .2 * Math.min(1, odd / all) - .04 * Math.min(1, inner / all) - (bound * 2 > cells || held ? .1 : 0) - (under ? .05 * Math.min(4, from) : 0) + (sep === '\t' ? .1 : 0) });      // nobody writes a tab into a title or a decimal
      }
    }
    const best = Math.max(0, ...tries.map((t) => t.score)), near = tries.filter((t) => t.score > 0 && t.score > best - .03); if (!near.length) return null;
    const plain = (t) => (t.quote === '"' ? 0 : t.quote ? 1 : 2) + (t.back ? .5 : 0), one = near.sort((a, b) => a.odd - b.odd || plain(a) - plain(b) || SEPARATORS.indexOf(a.sep) - SEPARATORS.indexOf(b.sep))[0];      // a tab in every line says more than a comma in every line
    /* 1,5;2,7 can be cut at the commas as well. Where nearly all of them stand between figures, they are decimal marks. */
    const other = near.find((t) => t.sep !== ',' && t.quote === one.quote && t.back === one.back); if (one.sep === ',' && other) { const all = head.split(',').length - 1, between = (head.match(/\d,(?=\d)/g) || []).length; if (between > .9 * all) return other; }
    return one;
  }

  /* Which line holds the names of the columns? The first one that is nearly as full as the fullest, if it holds words. What
     stands above it is a title. If it holds figures like the lines below it, there are no names, unless something shows that
     it is not one of them: a word above figures, or years and days above what is none (Country, 2023). Some programs leave the
     name of the first column out. Then the line with the names has a gap and stands above the first full one, in one piece
     with it. Other lines with gaps in the same piece are rows and no title. */
  function heading(lines) {
    const mine = lines.findIndex(([c]) => c.some((x, i) => i && !blank(c[i - 1]) && x === c[i - 1] + ': kind')); if (mine >= 0) return [mine, mine];      // a table that was given back here
    const full = lines.map(([c]) => c.reduce((n, x) => n + !blank(x), 0)), most = greatest(full), h = full.findIndex((n) => n >= Math.max(most > 1 ? 2 : 1, .7 * most)); if (h < 0) return [-1, 0];
    const figure = (x) => numberOf(x) || (dateOf(x) !== null ? { v: NaN } : null), cells = lines[h][0], own = cells.map((x) => (blank(x) ? null : figure(x))), figures = own.filter(Boolean), under = cells.map((_, c) => lines.slice(h + 1, h + 31).map(([l]) => l[c]).filter((x) => x !== undefined && !blank(x)).map(figure)), some = under.map((l) => l.filter(Boolean));
    const step = figures.length > 1 ? figures[1].v - figures[0].v : 0, run = step > 0 && (step === 1 || figures.length > 2) && figures.every((f, i) => f.v % 1 === 0 && (!i || f.v - figures[i - 1].v === step)) && figures.length < most;    // 1, 2, 3 are names
    const what = (f) => (f.v !== f.v ? 'day' : f.v % 1 === 0 && f.v >= 1950 && f.v <= 2050 ? 'year' : ''), order = figures.map((f, i) => Math.sign(f.v - (i ? figures[i - 1].v : NaN))).slice(1), other = figures.length < most && order.every((x) => x === order[0] || x !== x) && own.every((f, c) => !f || (what(f) && some[c].filter((x) => what(x) === what(f)).length * 2 < some[c].length) || !some[c].length);
    const word = own.some((f, c) => !f && !blank(cells[c]) && !signOf(cells[c]) && some[c].length && some[c].length >= .8 * under[c].length), data = own.some((f, c) => f && some[c].length) && !run && !other && !word;
    let top = h; while (top && lines[top - 1][1] === lines[top][1] - 1 && lines[top - 1][0].length > 1 && Math.abs(lines[top - 1][0].length - cells.length) < 2) top--;
    const names = (i) => { const up = lines[i][0], n = full[i]; return up.every((x) => blank(x) || !figure(x)) && (data ? (n > 1 && n * 2 >= most) || (blank(up[0]) && n === up.length - 1) : !figures.length && !word && n * 2 > most); };
    for (let i = top; i < h; i++) if (names(i)) return [i, i]; return data ? [-1, top] : [h, h];
  }

  /* Takes line after line and lays every cell into its column. A column keeps each different text once and for every row only
     its number. Text 0 is always the empty one, so what a short line lacks is empty by itself. */
  const letter = (c) => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
  function collector({ head = null, name = '', without = null } = {}) {
    let early = [], room = 1024, n = 0, wide = 0, names = [], at = 0, title = 0, seen = 0, held = [], no = new Int32Array(room); const cols = [], note = { short: 0, long: [], blank: 0 };
    const reach = (c) => { while (cols.length < c) cols.push({ at: new Map([['', 0]]), texts: [''], codes: new Int32Array(room) }); };
    function row(cells, line) {
      if (n === room) { room *= 2; const more = (a) => { const b = new Int32Array(room); b.set(a); return b; }; no = more(no); for (const k of cols) k.codes = more(k.codes); }
      reach(cells.length);
      no[n] = line; if (cells.length < wide) note.short++; else if (cells.length > wide && cells.slice(wide).some((x) => !blank(x))) note.long.push(line);
      for (let c = 0; c < cells.length; c++) { const x = cells[c]; if (x === '') continue; const k = cols[c]; let i = k.at.get(x); if (i === undefined) { i = k.texts.length; k.at.set(x, i); k.texts.push(x); } k.codes[n] = i; }
      n++;
    }
    function add(cells, line) {                                                                // a line in which nothing stands is no row, unless the table is one column
      if (without && line >= without) return; if (wide === 1) while (++seen < line) held.push(seen); seen = line;
      if (cells.every(blank)) { if (wide === 1) held.push(line); else note.blank++; return; }
      for (const l of held) row([''], l); held = []; row(cells, line);
    }
    function settle() {
      const lines = early; early = null; if (!lines.length) return; let h, from;
      if (head === null) [h, from] = heading(lines); else { h = head ? lines.findIndex(([, l]) => l === head) : -1; from = Math.max(0, h); }
      names = h < 0 ? [] : lines[h][0]; at = h < 0 ? 0 : lines[h][1]; title = lines.slice(0, from).filter(([c]) => !c.every(blank)).length;
      seen = h < 0 ? lines[from][1] - 1 : at; const last = (c) => { let k = c.length; while (k > 1 && blank(c[k - 1])) k--; return k; }; wide = h < 0 ? greatest(lines.map(([c]) => last(c))) : last(names); reach(wide);      // a column that has a name is there, even if no row reaches it
      for (const [c, l] of lines.slice(h < 0 ? from : h + 1)) add(c, l);
    }
    return {
      row(cells, line) { if (!early) return add(cells, line); early.push([cells, line]); if (early.length >= 200 && (!head || line >= head)) settle(); },
      done() {
        if (early) settle(); if (!n) fail(at ? 'There are names of columns and nothing below them. A table needs at least one row.' : 'There is no table in it.');
        const out = [], used = new Set(); cols.forEach((k, c) => {
          const many = new Int32Array(k.texts.length); for (let i = 0; i < n; i++) many[k.codes[i]]++; const own = (names[c] || '').replace(/\s+/g, ' ').trim(), some = k.texts.some((x, i) => many[i] && !blank(x)); if (!own && !some) return;
          const first = own || 'Column ' + letter(c); let as = first, u = 1; while (used.has(as)) as = `${first} (${++u})`; used.add(as); out.push({ name: as, at: c, texts: k.texts, codes: k.codes.subarray(0, n), many });
        });
        return { name, rows: n, no: no.subarray(0, n), head: at, title, cols: out, note };
      },
    };
  }

  /* A text with separators. Whole lines that stand in quotation marks (a CSV that was written into a CSV) are freed first, if
     what comes out is a table from its first line on. Otherwise it is one column of texts. */
  function fromText(text, { name = '', head = null, sep = null, without = null } = {}) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); if (blank(text)) fail('There is nothing in it.');
    const told = /^sep=(.)(?:\r\n|\r|\n)/i.exec(text); if (told) text = text.slice(told[0].length);      // a line for spreadsheets, which do not show it either
    const one = sep || (told && told[1]); let how = one ? guess(text, [one]) || { sep: one, quote: '"', back: false } : guess(text);
    if (!one && text.trimStart()[0] === '"') {
      const lines = []; let whole = 0; const { odd } = scan(text, { sep: '\u0001' }, (c) => { if (SEPARATORS.some((x) => c[0].includes(x))) whole++; lines.push(c[0]); });
      if (whole > .9 * lines.length && odd < .02 * lines.length && (text.match(/^ *"/gm) || []).length > .9 * lines.length) { const t = lines.join('\n'), g = guess(t); if (g && g.score > .9 && g.first === g.w && lines.length > 2 && (t.split(g.sep + ' ').length - 1) * 2 < t.split(g.sep).length - 1) { text = t; how = g; } }
    }
    how = how || { sep: '\t', quote: '"', back: false }; const all = collector({ head, name, without }); const { odd } = scan(text, how, (c, l) => all.row(c, l));
    const t = all.done(); t.sep = t.cols.length === 1 ? '' : how.sep; t.note.odd = odd; return t;
  }

  /* ---- .xlsx: a zip with a few XML files in it ---- */

  function unzip(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = bytes.length, broken = () => fail('This file is damaged: the list of its parts is missing. Perhaps it was not copied to the end.');
    let e = n - 22; while (e >= 0 && e > n - 65600 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) broken();
    let count = v.getUint16(e + 10, true), at = v.getUint32(e + 16, true); const big = (p) => Number(v.getBigUint64(p, true)), parts = new Map();
    if ((count === 0xFFFF || at === 0xFFFFFFFF) && e >= 20 && v.getUint32(e - 20, true) === 0x07064b50) { const z = big(e - 12); count = big(z + 32); at = big(z + 48); }
    for (let i = 0; i < count; i++) {
      if (at + 46 > n || v.getUint32(at, true) !== 0x02014b50) broken();
      const u2 = (p) => v.getUint16(at + p, true), u4 = (p) => v.getUint32(at + p, true), nl = u2(28), xl = u2(30), full = u4(24); let size = u4(20), off = u4(42);
      for (let x = at + 46 + nl, end = x + xl; x + 4 <= end; x += 4 + v.getUint16(x + 2, true)) if (v.getUint16(x, true) === 1) { let p = x + 4; if (full === 0xFFFFFFFF) p += 8; if (size === 0xFFFFFFFF) { size = big(p); p += 8; } if (off === 0xFFFFFFFF) off = big(p); }
      parts.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nl)).replace(/\\/g, '/').replace(/^\//, '').toLowerCase(), { how: u2(10), locked: u2(8) & 1, size, off }); at += 46 + nl + xl + u2(32);
    }
    async function* pieces(name) {
      const p = parts.get(name.toLowerCase()); if (!p) return; if (p.locked) fail('This file is locked with a password. Save it without one and try again.');
      if (p.off + 30 > n) broken(); const from = p.off + 30 + v.getUint16(p.off + 26, true) + v.getUint16(p.off + 28, true), raw = bytes.subarray(from, from + p.size);
      if (p.how === 0) { for (let i = 0; i < raw.length; i += 262144) yield raw.subarray(i, i + 262144); return; } if (p.how !== 8) fail('This file is packed in a way that is not known here. Save it once more with a spreadsheet program.');
      if (typeof DecompressionStream === 'undefined') fail('This browser is too old to unpack .xlsx. Save the table as CSV, or use a newer browser.');
      const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (;;) { const { done, value } = await r.read(); if (done) return; yield value; }
    }
    const text = async (name) => { const all = []; let size = 0; for await (const x of pieces(name)) { all.push(x); size += x.length; } const b = new Uint8Array(size); let i = 0; for (const x of all) { b.set(x, i); i += x.length; } return bare(decode(b).text); };
    return { names: [...parts.keys()], has: (name) => parts.has(name.toLowerCase()), pieces, text };
  }

  /* As much of XML as such files use: elements, their attributes, and the signs for signs. A name may have a prefix. */
  const SIGNS_XML = new Map([['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"]]), attrs = {};
  const bare = (s) => (s.includes('<!') ? s.replace(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, x) => (x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')) : s);      // remarks are no cells, and CDATA is text as it stands
  const unxml = (s) => (s.includes('&') ? s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, h, d, w) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : SIGNS_XML.get(w) ?? all)) : s).replace(/\r\n?/g, '\n');
  const attr = (a, k) => { const m = (attrs[k] ||= new RegExp(`(?:^|\\s)${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)).exec(a); return m ? unxml(m[1] ?? m[2]) : undefined; };
  const element = (k) => new RegExp(`<(?:\\w+:)?${k}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${k}>)`, 'g'), T = element('t'), V = /<(?:\w+:)?v\b[^>]*?(?:\/>|>([^<]*)<)/, tags = (s, k) => [...s.matchAll(new RegExp(`<(?:\\w+:)?${k}\\b([^>]*)>`, 'g'))].map((m) => m[1]);
  const words = (s) => { let out = ''; for (const m of s.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(T)) out += m[2] || ''; return unxml(out).replace(/_x([0-9a-f]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\r\n?/g, '\n'); };   // the reading aids of Japanese (rPh) are no text of the cell

  /* A date is a number of days in such a file, and only its format says that it is a date. */
  function formatOf(id, code) {
    if (code === undefined) return id === 9 || id === 10 ? 'percent' : (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 54) || id === 57 || id === 58 ? 'date' : (id >= 18 && id <= 21) || (id >= 32 && id <= 35) || (id >= 45 && id <= 47) || id === 55 || id === 56 ? (id === 46 ? 'span' : 'time') : '';
    if (/\[(?:h+|m+|s+)\]/i.test(code)) return 'span'; const c = code.replace(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]|am\/pm|a\/p/gi, '').split(';')[0]; if (/general/i.test(c)) return '';
    return /[yd]/i.test(c) || (/m/i.test(c) && !/[hs]/i.test(c)) ? 'date' : /[hs]/i.test(c) ? 'time' : c.includes('%') ? 'percent' : /^0{2,}$/.test(c) ? c : '';      // 00000: a postal code
  }
  const iso = (day) => new Date(day * 864e5).toISOString().slice(0, 10), two = (x) => String(x).padStart(2, '0');
  function shown(raw, format, since1904) {
    const x = Number(raw); if (raw.trim() === '' || Number.isNaN(x)) return raw; const round = (y) => { const z = Number(y.toPrecision(15)); return Math.abs(z) < 1e15 ? String(z) : z.toExponential(); };        // 0.30000000000000004 is what the file says and 0.3 what everyone sees
    if (format === 'percent') return round(x * 100) + '%'; if (!format || x < 0) return round(x); if (format[0] === '0') return x % 1 ? round(x) : round(x).padStart(format.length, '0');
    let day = Math.floor(x), s = Math.round((x - day) * 86400); if (s === 86400) { day++; s = 0; } const clock = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}` + (s % 60 ? ':' + two(s % 60) : '');
    if (format === 'span' || (format === 'time' && day < 367)) return day ? `${day * 24 + Math.floor(s / 3600)}:${clock.slice(3)}` : clock; if (day > 2958465) return round(x);
    /* the calendar of 1900 begins with a day 0 and has a 29 February that never was */
    const date = since1904 ? iso(day - 24107) : day === 0 ? '1900-01-00' : day === 60 ? '1900-02-29' : iso(day - (day < 60 ? 25568 : 25569)); return s ? date + ' ' + clock : date;
  }

  async function fromXlsx(bytes, { sheet = null, head = null, name = '', without = null } = {}) {
    const z = unzip(bytes), main = z.has('_rels/.rels') && tags(await z.text('_rels/.rels'), 'Relationship').find((a) => /\/officeDocument$/.test(attr(a, 'Type') || '')), told = main ? (attr(main, 'Target') || '').replace(/^\.?\//, '').toLowerCase() : '', book = z.has(told) && /\.xml$/.test(told) ? told : z.names.find((x) => /(^|\/)workbook\.xml$/.test(x));
    if (!book) fail(z.names.includes('content.xml') ? 'This is an OpenDocument table. Save it as .xlsx or as CSV and try again.' : z.names.some((x) => /workbook\.bin$/.test(x)) ? 'This is a binary workbook (.xlsb). Save it as .xlsx and try again.' : 'There is no workbook in this file.');
    const dir = book.replace(/[^/]*$/, ''), B = await z.text(book), links = new Map(), since1904 = /<(?:\w+:)?workbookPr\b[^>]*\bdate1904\s*=\s*["'](?:1|true)["']/.test(B);
    for (const a of tags(await z.text(`${dir}_rels/${book.slice(dir.length)}.rels`), 'Relationship')) { const to = attr(a, 'Target') || ''; links.set(attr(a, 'Id'), { type: attr(a, 'Type') || '', to: to.startsWith('/') ? to.slice(1) : (dir + to).replace(/[^/]+\/\.\.\//g, '').replace(/\.\//g, '') }); }
    const sheets = tags(B, 'sheet').map((a) => ({ name: attr(a, 'name') || '', hidden: /hidden/i.test(attr(a, 'state') || ''), part: links.get(attr(a, '\\w+:id'))?.to })).filter((s) => s.part && z.has(s.part) && !/chartsheet|dialogsheet|macrosheet/i.test(s.part)); if (!sheets.length) fail('There is no sheet with cells in this file.');
    const by = (kind) => [...links.values()].find((l) => l.type.endsWith('/' + kind))?.to, S = by('sharedStrings'), F = by('styles'), strings = [], formats = [];
    if (S) for (const m of (await z.text(S)).matchAll(element('si'))) strings.push(words(m[2] || ''));
    if (F) { const s = await z.text(F), own = new Map(tags(s, 'numFmt').map((a) => [+attr(a, 'numFmtId'), attr(a, 'formatCode') || ''])), x = /<(?:\w+:)?cellXfs\b[\s\S]*?<\/(?:\w+:)?cellXfs>/.exec(s); if (x) for (const a of tags(x[0], 'xf')) { const id = +(attr(a, 'numFmtId') || 0); formats.push(formatOf(id, own.get(id))); } }

    async function one(s) {
      const all = collector({ head, name, without }), ROW = element('row'), CELL = element('c'), read = new TextDecoder(), HID = /\shidden\s*=\s*["'](?:1|true)/; let rest = '', line = 0, some = 0, formulas = 0, hidden = 0, columns = []; const pointed = new Set();
      const rows = (xml) => { for (const m of xml.matchAll(ROW)) {
        line = +(attr(m[1], 'r') || line + 1); if (!m[2]) continue; const cells = []; let c = -1;
        for (const k of m[2].matchAll(CELL)) {
          const ref = /(?:^|\s)r\s*=\s*["']([A-Z]+)/.exec(k[1]); if (ref) { c = 0; for (const l of ref[1]) c = c * 26 + l.charCodeAt(0) - 64; c--; } else c++; const body = k[2]; if (!body) continue;
          const type = attr(k[1], 't'), v = V.exec(body), raw = v ? v[1] ?? '' : undefined; let x;      // <v/> is an empty result, no <v> at all is no result
          if (type === 'inlineStr') x = words(body); else if (raw === undefined) { if (!/<(?:\w+:)?f\b/.test(body)) continue; x = '=' + unxml((element('f').exec(body) || [])[2] || ''); formulas++; }     // a formula nobody has calculated yet is not an empty cell
          else x = type === 's' ? strings[+raw] ?? '' : type === 'b' ? (raw.trim() === '1' ? 'TRUE' : 'FALSE') : type === 'str' || type === 'e' ? words(`<t>${raw}</t>`) : type === 'd' ? raw.replace(/T00:00:00(?:\.0+)?Z?$/, '').replace('T', ' ') : shown(raw, formats[+(attr(k[1], 's') || 0)], since1904); if (!type && x.includes('.')) pointed.add(c);
          while (cells.length < c) cells.push(''); cells[c] = x;
        }
        if (cells.length) { all.row(cells, line); some++; if (HID.test(m[1]) && !cells.every(blank)) hidden++; }
      } };
      for await (const p of z.pieces(s.part)) { rest = bare(rest + read.decode(p, { stream: true })); if (!line) columns = tags(rest, 'col').filter((a) => HID.test(a)); const half = rest.indexOf('<!'); let cut = half < 0 ? rest.length : half; do cut = rest.lastIndexOf('row>', cut - 1); while (cut > 0 && !/<\/(?:\w+:)?$/.test(rest.slice(Math.max(0, cut - 20), cut))); if (cut > 0) { rows(rest.slice(0, cut + 4)); rest = rest.slice(cut + 4); } }
      rest = bare(rest + read.decode()); rows(rest); if (!some) return null; const t = all.done(), place = (s) => { let c = 0; for (const l of s) c = c * 26 + l.charCodeAt(0) - 64; return c - 1; }; for (const k of t.cols) k.point = pointed.has(k.at); Object.assign(t.note, { formulas, hidden, merged: 0, joined: [], short: 0, blank: t.no[t.rows - 1] - (t.head || t.no[0] - 1) - t.rows }); t.note.columns = t.cols.filter((k) => columns.some((a) => k.at >= attr(a, 'min') - 1 && k.at < attr(a, 'max'))).length;
      /* joined cells: the value stands in the first and holds for all places it spans, a number only for the rows below it */
      for (const a of tags(rest, 'mergeCell')) {
        const m = /^\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(attr(a, 'ref') || ''), i = m ? t.no.indexOf(+m[2]) : -1, from = m && t.cols.find((x) => x.at === place(m[1])); if (i < 0 || !from || !from.codes[i]) continue; const text = from.texts[from.codes[i]], number = numberOf(text);
        for (const k of t.cols) if (k === from || (!number && k.at > from.at && k.at <= place(m[3]))) for (let j = i; j < t.rows && t.no[j] <= +m[4]; j++) if (!k.codes[j]) { let x = k.texts.indexOf(text); if (x < 0) { x = k.texts.push(text) - 1; k.many = Int32Array.from([...k.many, 0]); } k.codes[j] = x; k.many[0]--; k.many[x]++; t.note.merged++; if (number && !t.note.joined.includes(k.name)) t.note.joined.push(k.name); }
      }
      return t;
    }
    const order = sheet !== null ? [sheet] : [...sheets.keys()].sort((a, b) => sheets[a].hidden - sheets[b].hidden || a - b); let fault = null;
    for (const i of order) { try { const t = await one(sheets[i]); if (t) return Object.assign(t, { sheets: sheets.map((s) => s.name), sheet: i, sep: '' }); } catch (e) { if (!e.plain) throw e; fault = fault || e; } }
    throw fault || Object.assign(new Error('There is no table in this file.'), { plain: true });
  }

  /* Whatever was dropped. What a file is, its first bytes say, not its name. */
  async function open(bytes, { name = '', encoding = null, head = null, sheet = null, without = null, sep = null } = {}) {
    const is = (...m) => m.every((x, i) => bytes[i] === x); if (!bytes.length) fail('This file is empty.');
    if (is(0x50, 0x4B, 3, 4) || is(0x50, 0x4B, 5, 6)) { try { return await fromXlsx(bytes, { sheet, head, name, without }); } catch (e) { if (e.plain) throw e; fail('This file is damaged and cannot be unpacked. Save it once more with the program it comes from.'); } }
    if (is(0xD0, 0xCF, 0x11, 0xE0)) fail('This is an old .xls file, or an .xlsx that is locked with a password. Save it as .xlsx without a password, or as CSV.');
    if (is(0x25, 0x50, 0x44, 0x46)) fail('This is a PDF. A table has to come as CSV or .xlsx.');
    const d = decode(bytes, encoding); if (/^\s*<(?:!doctype|html|table|\?xml)/i.test(d.text)) fail('This is a web page or an XML file, whatever its name says. Open it with a spreadsheet program and save it as .xlsx or CSV.');
    if (/[\0-\x08]/.test(d.text.slice(0, 4000).replace(/\u0001/g, ''))) fail('This is no table. It can read CSV, TSV and .xlsx.');
    return Object.assign(fromText(d.text, { name, head, without, sep }), { encoding: d.encoding, sure: d.sure, lost: d.lost });
  }

  /* ==== 2 finding ================================================================================================ */

  /* ---- numbers and dates as people write them ---- */

  /* Figures of other writings become 0 to 9. Each block of them begins with its zero. */
  const ZEROS = [0x660, 0x6F0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66, 0xE50, 0xED0, 0xF20, 0x1040, 0x17E0, 0xFF10];
  const western = (s) => (/^[\x00-\x7f\u00a0-\u024f\u2000-\u20cf]*$/.test(s) ? s : s.replace(/\p{Nd}/gu, (x) => { const c = x.codePointAt(0), z = ZEROS.find((b) => c >= b && c < b + 10); return z ? String(c - z) : x; }).replace(/\u066b/g, '.').replace(/\u066c/g, ','));
  const MONEY = '(?:\\p{Sc}|rs\\.?|inr|eur|usd|gbp|chf|jpy|cny|sek|nok|dkk|kr\\.?|pln|zł|czk|kč|huf|ft|ron|lei|tl|rub|руб\\.?|uah|грн\\.?|r\\$|us\\$|aud|cad|sgd|hkd|aed|zar)', BEFORE = new RegExp(`^${MONEY}\\s*(?=[-\\u2212\\u2013+(.,\\d])`, 'iu'), AFTER = new RegExp(`(?<=[\\d.,)-])\\s*(?:${MONEY}|%|/[-=])$`, 'iu');
  /* { v: the number, m: its figures with the sign and without a mark, k: how many of them stand behind the mark } or null.
     1.234 can be two numbers. "mark" says which sign is the decimal mark in this table; where the shape allows only one
     reading, that one is taken, whatever the mark is. A number with zeros in front (007) is a name and not a number. */
  function numberOf(s, mark = '.') {
    if (/^-?[1-9]\d{0,14}$/.test(s) || s === '0') return { v: +s, m: s, k: 0 }; if (s.length > 40) return null;
    const fast = (mark === ',' ? /^(-?[1-9]\d{0,11}),(\d{1,3})$/ : /^(-?[1-9]\d{0,11})\.(\d{1,3})$/).exec(s); if (fast) return { v: +(fast[1] + '.' + fast[2]), m: fast[1] + fast[2], k: fast[2].length };
    let t = western(s).trim(); if (!/\d/.test(t)) return null; let minus = false;
    if (/^\(.+\)$/.test(t)) { minus = true; t = t.slice(1, -1).trim(); }                      // a loss, as bookkeepers write it
    if (!/^\d/.test(t)) t = t.replace(BEFORE, ''); const sign = /^([-\u2212\u2013+])\s?/.exec(t); if (sign) { if (minus) return null; minus = sign[1] !== '+'; t = t.slice(sign[0].length).replace(BEFORE, ''); }
    if (!/\d$/.test(t)) t = t.replace(AFTER, ''); if (!sign && !minus && /\d-$/.test(t)) { minus = true; t = t.slice(0, -1); }
    let e = 0; const x = /^(\d+(?:[.,]\d+)?)e([-+]?\d{1,3})$/i.exec(t); if (x) { t = x[1].replace(',', '.'); e = +x[2]; } else if (/^\d{1,3}(?:[\s'\u2019]\d{3})+(?:[.,]\d*)?$/.test(t)) t = t.replace(/[\s'\u2019]/g, '');
    if (!/^[\d.,]+$/.test(t)) return null; if (sign && sign[1] === '+' && /^\d{7,}$/.test(t)) return null;      // +49301234567 rings somewhere
    const d = mark === ',' && !x ? ',' : '.', g = d === ',' ? '.' : ','; let a = '', b = '';
    const cut = (sep) => { const p = t.split(sep); return p.length === 2 && /^\d*$/.test(p[0]) && /^\d*$/.test(p[1]) && p[0] + p[1] ? p : null; }, grouped = (q, by) => (by === ',' ? /^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/ : /^(?:\d{1,3}(?:\.\d{3})+|\d{1,2}(?:\.\d{2})+\.\d{3})$/).test(q) && !/^0/.test(q);
    if (/^\d+$/.test(t)) a = t; else {
      const p = t.split(d), q = t.split(g); let r;
      if (grouped(t, g)) a = t.split(g).join('');                                             // 1,234,567 and, as in India, 12,34,567
      else if (p.length === 2 && grouped(p[0], g) && /^\d*$/.test(p[1])) { a = p[0].split(g).join(''); b = p[1]; }
      else if ((r = cut(d))) [a, b] = r;
      else if (q.length === 2 && grouped(q[0], d) && /^\d*$/.test(q[1])) { a = q[0].split(d).join(''); b = q[1]; }
      else if (p.length > 2 && !x && grouped(t, d)) a = t.split(d).join('');
      else if ((r = cut(g))) [a, b] = r; else return null;
    }
    if (/^0\d/.test(a) && !b) return null; let m = (a + b).replace(/^0+(?=\d)/, ''), k = b.length; if (e) { k -= e; if (k < 0) { if (k < -30) return null; m += '0'.repeat(-k); k = 0; } if (k > 30) return null; }
    if (m.length > 15 && !b && !e) return null; if (minus && !/^0*$/.test(m)) m = '-' + m; const v = Number(`${m}e${-k}`); return Number.isFinite(v) ? { v, m, k } : null;                                                        // more than 15 figures are a name as well
  }
  /* What the figures of a column show as a whole, before one of them is read.
     mark: point or comma? What can be read in only one way decides: 1.234.567 and 24 864,226 as well as 12.5. A number of a
     workbook has a point.
     open: 1.234 can be two numbers. This one stands in the column, and nothing there proves how to read it. guess: beside 12
     and 870, and with no 1200 among them, its point parts the thousands.
     as: they are no amounts but months (03.2024), times of the day (08.30), or names: 01067 beside 10115, or more than 15 figures. */
  const FIGURES = /^[^\d.,]*((?:\d[\d.,\s'\u2019]*)?\d|[.,]\d+)\D*$/, DIGITS = /^\s*\d+\s*$/;
  function shape(K) {
    if (K.shape) return K.shape; let point = 0, comma = 0, open = '', both = 0, small = 0, large = 0, dotted = 0, month = 0, clock = 0, early = 0, whole = 0, long = 0, wide = 0; const lens = new Map(), names = new Map(), add = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
    for (let i = 0; i < K.texts.length; i++) {
      const s = K.texts[i], n = K.many[i], m = n && s.length < 40 && /\d/.test(s) && FIGURES.exec(western(s)); if (!m) continue; const t = m[1], x = /[.,]/.exec(t);
      if (!x) { if (DIGITS.test(s)) { const d = s.trim(); whole += n; add(lens, d.length, n); if (d.length > 9) wide += n; if (d.length > 15) long += n; if (d.length > 15 || /^0\d*[1-9]/.test(d)) add(names, d.length, n); } if (/^\d+$/.test(t)) { if (t.length > 3) large++; else small++; } continue; }
      if (/\d\.\d/.test(t)) { const d = s.trim(); dotted += n; if (/^(?:0?[1-9]|1[0-2])\.(?:19|20)\d\d$/.test(d)) month += n; if (/^(?:[01]?\d|2[0-3])\.[0-5]\d$/.test(d)) { clock += n; if (d[0] === '0') early += n; } }
      const p = t.split(x[0]), last = Math.max(t.lastIndexOf('.'), t.lastIndexOf(',')), sign = t[last]; let is = '';
      if (sign !== x[0]) is = t.split(sign).length === 2 ? sign : ''; else if (p.length > 2) is = /^\d{1,3}(?:[.,]\d{3})+$|^\d{1,2}(?:,\d{2})+,\d{3}$/.test(t) ? (sign === '.' ? ',' : '.') : ''; else if (p[1].length !== 3 || !/^[1-9]\d{0,2}$/.test(p[0])) is = sign; else { both++; open = open || s; }
      if (is === '.') point++; else if (is) comma++;
    }
    const mark = K.point ? '.' : comma > point ? ',' : point > comma ? '.' : '', guess = both > 2 && small > 2 && !large ? (/[.,]/.exec(open)[0] === '.' ? ',' : '.') : '', [len] = [...names].sort((a, b) => b[1] - a[1])[0] || [0];
    return (K.shape = { mark, open: mark ? '' : open, guess, as: dotted > 2 && month === dotted ? 'month' : dotted > 2 && clock === dotted && early ? 'clock' : len && (LABEL.test(K.name) || lens.get(len) >= .9 * whole || (long && wide >= .9 * whole)) ? 'code' : '' });
  }
  const markOf = (texts) => shape({ name: '', texts, many: texts.map(() => 1) }).mark;

  /* Days since 1 January 1970, with the time as a part of the day. A date that is none (0000-00-00) gives NEVER, because
     programs write it for "no date". null: this is no date. */
  const NEVER = -1e6, MONTHS = new Map(); ['jan january januar janvier enero janeiro gennaio januari ene gen', 'feb february februar février fevrier febrero fevereiro febbraio februari fév fev', 'mar march märz maerz mars marzo março marco maart mär mrz mrt', 'apr april avril abril aprile avr abr', 'may mai mayo maio maggio mei maj mag', 'jun june juni juin junio junho giugno giu', 'jul july juli juillet julio julho luglio lug juil', 'aug august août aout agosto augustus ago', 'sep sept september septembre septiembre setembro settembre set', 'oct october oktober octobre octubre outubro ottobre okt out ott', 'nov november novembre noviembre novembro', 'dec december dezember décembre decembre diciembre dezembro dicembre dez déc dic'].forEach((l, i) => l.split(' ').forEach((w) => MONTHS.set(w, i + 1)));
  const dayNo = (y, m, d) => { const a = new Date(0); a.setUTCFullYear(y, m - 1, d); return a.getUTCMonth() === m - 1 && a.getUTCDate() === d ? Math.round(a / 864e5) : null; };
  function dateOf(s, order = 'dm') {
    if (s.length < 6 || s.length > 40) return null; const t = western(s).trim(); if (!/\d/.test(t)) return null; let m, y, mo, d, h = 0, mi = 0, sec = 0;
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\s*(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?\s*(?:z|utc|[-+]\d{2}:?\d{2})?)?$/i.exec(t))) { [y, mo, d] = [+m[1], +m[2], +m[3]]; [h, mi, sec] = [+(m[4] || 0), +(m[5] || 0), +(m[6] || 0)]; }
    else if ((m = /^(\d{1,2})([-/. ])\s?(\d{1,2})\2\s?(\d{4}|\d{2})(?:,?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(am|pm)?)?$/i.exec(t))) { [d, mo] = order === 'md' ? [+m[3], +m[1]] : [+m[1], +m[3]]; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; y = +m[4]; if (m[4].length === 2) y += y < 40 ? 2000 : 1900; [h, mi, sec] = [+(m[5] || 0) % (m[8] ? 12 : 24) + (/pm/i.test(m[8] || '') ? 12 : 0), +(m[6] || 0), +(m[7] || 0)]; }
    else if ((m = /^(\d{1,2})[\s.-]*(\p{L}{3,})\.?[\s,.-]*(\d{4}|\d{2})$/u.exec(t)) || (m = /^(\p{L}{3,})\.?\s+(\d{1,2}),?\s+(\d{4})$/u.exec(t))) { const w = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]], w1 = w[1].toLowerCase(); mo = MONTHS.get(w1); if (!mo) return null; d = +w[0]; y = +m[3]; if (m[3].length === 2) y += y < 40 ? 2000 : 1900; }
    else if ((m = /^(\d{1,2})[-/.]((?:19|20)\d\d)$/.exec(t)) || (m = /^((?:19|20)\d\d)[-/.](\d{1,2})$/.exec(t))) { [mo, y] = m[1].length < 3 ? [+m[1], +m[2]] : [+m[2], +m[1]]; d = 1; if (!mo) return null; }
    else return null;
    if (!mo && !d) return NEVER; if (y === 1900 && mo === 1 && d === 0) return NEVER; const day = dayNo(y, mo, d); return day === null || h > 24 || mi > 59 ? null : day + (h * 3600 + mi * 60 + sec) / 86400;
  }
  const packed = (v) => { if (!(v >= 1e7 && v < 1e8) || v % 1) return null; const y = Math.floor(v / 1e4), m = Math.floor(v / 100) % 100, d = v % 100; return (y >= 1800 && y <= 2200) || y >= 2900 ? dayNo(y, m, d) : null; };     // 20240315

  /* ---- what people and programs write when they have nothing ---- */

  /* The words in each group say the same. Some say it plainly: "unknown" is not recorded, "not applicable" cannot be here.
     Others can mean several things, and then the page says so. Written small, without the last dot. */
  const SAID = {
    cannot: 'not applicable|does not apply|doesn\'t apply|inapplicable|nicht zutreffend|trifft nicht zu|nicht anwendbar|entfällt|entfaellt|n.z|sans objet|non applicable|s.o|s/o|no aplica|no procede|no aplicable|não se aplica|nao se aplica|não aplicável|nao aplicavel|non applicabile|non pertinente|niet van toepassing|n.v.t|nvt|ej tillämpligt|ej aktuellt|ikke relevant|ikke aktuelt|ei koske|nie dotyczy|netýká se|nevztahuje se|netýka sa|nem alkalmazható|nem értelmezhető|nu se aplică|nu se aplica|uygulanamaz|geçerli değil|nije primjenjivo|nije primenljivo|δεν ισχύει|не применимо|неприменимо|не относится|не застосовується|не стосується|неприложимо|लागू नहीं|लागू नाही|প্রযোজ্য নয়|பொருந்தாது|వర్తించదు|ಅನ್ವಯಿಸುವುದಿಲ್ಲ|ബാധകമല്ല|لاگو نہیں|لا ينطبق|غير قابل للتطبيق|לא רלוונטי|לא ישים|不适用|不適用|該当なし|該当せず|対象外|해당 없음|해당없음|ไม่เกี่ยวข้อง|không áp dụng|tidak berlaku',
    unknown: '?|unknown|unk|unkn|not known|not recorded|not stated|not specified|unspecified|not given|not provided|not reported|not available|unavailable|no data|no answer|no response|no info|no information|don\'t know|dont know|do not know|dk|undisclosed|not disclosed|not measured|not asked|not collected|not entered|unbekannt|keine angabe|keine angaben|ohne angabe|ohne angaben|k.a|k.a.|nicht bekannt|nicht angegeben|nicht erfasst|nicht erhoben|nicht gemessen|keine daten|keine antwort|weiß nicht|weiss nicht|nicht verfügbar|inconnu|inconnue|non renseigné|non renseignée|non renseigne|non disponible|non précisé|non communiqué|non connu|pas de réponse|ne sait pas|nsp|n.c|desconocido|desconocida|sin datos|sin dato|s/d|no disponible|no consta|no informado|no sabe|ns/nc|ns/nr|n/c|no contesta|no especificado|desconhecido|desconhecida|não informado|nao informado|não disponível|nao disponivel|sem dados|sem informação|sem informacao|não sabe|sconosciuto|sconosciuta|non disponibile|non noto|non nota|dato mancante|non specificato|non rilevato|non pervenuto|nessuna risposta|onbekend|niet bekend|geen gegevens|niet ingevuld|geen antwoord|niet beschikbaar|okänd|okänt|uppgift saknas|ej angivet|vet ej|ej svar|ukendt|ikke oplyst|ved ikke|ukjent|ikke oppgitt|vet ikke|ikke besvart|tuntematon|ei tietoa|ei tiedossa|ei vastausta|nieznany|nieznana|nieznane|brak danych|brak informacji|nie wiadomo|nie podano|b.d|neznámý|neznámá|neznámé|neuvedeno|není k dispozici|neznámy|neznáme|neuvedené|ismeretlen|nincs adat|nem ismert|necunoscut|necunoscută|lipsă date|nespecificat|bilinmiyor|bilinmeyen|belirtilmemiş|veri yok|nepoznato|nema podataka|άγνωστο|άγνωστος|άγνωστη|δεν αναφέρεται|μη διαθέσιμο|неизвестно|неизвестен|неизвестна|не известно|не указано|не указан|не указана|нет данных|н/д|невідомо|не вказано|немає даних|няма данни|अज्ञात|पता नहीं|मालूम नहीं|जानकारी नहीं|उपलब्ध नहीं|माहित नाही|माहिती नाही|অজানা|জানা নেই|தெரியவில்லை|தெரியாது|తెలియదు|ಗೊತ್ತಿಲ್ಲ|ತಿಳಿದಿಲ್ಲ|അറിയില്ല|ખબર નથી|અજ્ઞાત|ਪਤਾ ਨਹੀਂ|نامعلوم|معلوم نہیں|غير معروف|غير متوفر|غير محدد|نامشخص|ناشناخته|לא ידוע|לא זמין|לא צוין|未知|不详|不詳|不明|缺失|未填|未填写|无数据|無資料|暂缺|未記入|未入力|無回答|未回答|データなし|미상|모름|알 수 없음|무응답|미기재|자료 없음|ไม่ทราบ|ไม่มีข้อมูล|ไม่ระบุ|không rõ|không biết|không có dữ liệu|tidak diketahui|tidak ada data|tidak tahu',
    yet: 'tbd|tba|tbc|t.b.d|t.b.a|t.b.c|pending|to be determined|to be announced|to be confirmed|to be defined|not yet|awaiting|to follow|ongoing|still open|not started|not finished|upcoming|noch offen|offen|ausstehend|steht aus|noch nicht|folgt|noch nicht bekannt|in arbeit|laufend|in bearbeitung|à venir|a venir|en attente|en cours|à déterminer|à définir|à confirmer|pas encore|pendiente|por determinar|por definir|por confirmar|aún no|todavía no|en curso|pendente|a definir|a determinar|a confirmar|ainda não|em andamento|in attesa|da definire|da determinare|da confermare|non ancora|in corso|nog niet|volgt|n.t.b|ntb|lopend|ännu inte|pågår|endnu ikke|afventer|ennå ikke|ei vielä|kesken|w toku|jeszcze nie|do ustalenia|zatím ne|probíhá|függőben|még nem|folyamatban|în curs|în așteptare|încă nu|beklemede|henüz değil|devam ediyor|εκκρεμεί|σε εξέλιξη|в ожидании|ещё нет|еще нет|в процессе|уточняется|ожидается|очікується|ще ні|लंबित|अभी नहीं|நிலுவையில்|పెండింగ్|قيد الانتظار|لم يتم بعد|בהמתנה|טרם נקבע|עדיין לא|待定|待确认|待確認|未定|尚未|进行中|進行中|保留|未完了|調整中|미정|진행 중|진행중|보류|예정|รอดำเนินการ|chưa có|đang chờ|chưa|belum ada|belum|menunggu',
    none: 'none|nil|nothing|zero|keine|keiner|keines|kein|nichts|aucun|aucune|néant|neant|rien|ninguno|ninguna|nada|nenhum|nenhuma|nessuno|nessuna|niente|geen|ingen|inga|inget|intet|ingenting|ei mitään|brak|żaden|żadne|žádný|žádná|žádné|nic|nincs|semmi|niciunul|niciuna|nimic|yok|κανένα|κανένας|καμία|нет|ничего|немає|нічого|कोई नहीं|कुछ नहीं|काही नाही|নেই|কিছু না|இல்லை|లేదు|ಇಲ್ಲ|ഇല്ല|કોઈ નહીં|لا يوجد|لا شيء|אין|ندارد|هیچ|کوئی نہیں|无|無|没有|沒有|なし|無し|없음|ไม่มี|không có|tidak ada|kosong',
    na: 'n/a|na|n.a|n\\a|n/v|n.v|n.d|n/d|nd|n.b|n.k|n/k|n.n|n.r|na/na|nn|暂无',
    code: 'null|nan|nat|\\n|undefined|undef|dbnull|system.dbnull|sysmis|#null|nil value|no value|novalue|none type|nonetype',
    error: '#n/a|#na|#nv|#nd|#n/d|#н/д|#div/0|#div/0!|#value|#value!|#wert!|#wert|#valeur!|#valor!|#valore!|#waarde!|#ref!|#ref|#bezug!|#name?|#name|#nom?|#num!|#num|#zahl!|#nombre!|#null!|#calc!|#spill!|#getting_data|#error|#error!|#err|inf|-inf|+inf|infinity|-infinity|∞|1.#inf|-1.#inf|1.#qnan|-1.#ind|nan(ind)|-nan',
    lack: 'missing|blank|empty|refused|declined|illegible|fehlt|fehlend|leer|manquant|manquante|vide|vacío|falta|ignorado|vazio|mancante|vuoto|ontbreekt|saknas|mangler|puuttuu|отсутствует|空|err|error|fehler|fehlerhaft|invalid|ungültig|erreur',
    test: 'test|testing|test test|testtest|dummy|asdf|asdfasdf|asdfgh|qwerty|qwertz|azerty|foo|foobar|foo bar|abc|xyz|lorem ipsum|bla|blah|bla bla|xx|john doe|jane doe|max mustermann|erika mustermann|mustermann|platzhalter|placeholder|beispiel|muster|sample|example|exemple|ejemplo|esempio|exemplo',
  };
  const tidy = (s) => s.normalize('NFKC').toLowerCase().replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim().replace(/^[([{<"'„“«]+(?=.)|(?<=.)[)\]}>"'“”»]+$/g, '').trim().replace(/\. (?=\p{L}{1,3}(?:\.|$))/gu, '.').replace(/(?<=\p{L})\.$/u, '');
  const WORDS = new Map(); for (const k in SAID) for (const w of SAID[k].split('|')) if (!WORDS.has(tidy(w))) WORDS.set(tidy(w), k);
  const DASHES = /^[-\u2010-\u2015\u2212\u207b\u208b\ufe58\ufe63\uff0d_~\s]+$/, POINTS = /^[-\u2010-\u2015\u2212_~.\u2026\u00b7\u2022?\u00bf\uff1f/\\*#=:;,'"`\u00b4^()[\]{}<>|\s\u3002\uff0c\uff0f\u30fc]+$/;
  const SAME = /^(?:([^\s\d])\1{2,}|0{3,}|(\d)\2{4,}|0?1234567(?:8(?:90?)?)?|9876543(?:210?)?)$/u, TRIED = /^\s*(?:no|none|na|n\/a|test|noemail|nomail|no-?mail|unknown|xxx?|abc|asdf|keine?)@/i;
  /* Which kind of sign is this text? "-" for a line, "." for points, and so on: a text without a letter and without a figure. */
  function signOf(s) {
    if (blank(s)) return 'empty'; if (s.length > 40) return ''; if (/\d/.test(s)) return SAME.test(s.trim()) ? 'same' : s.includes('#') ? WORDS.get(tidy(s)) || '' : TRIED.test(s) ? 'test' : ''; if (DASHES.test(s)) return 'mark -';
    if (POINTS.test(s)) { const c = [...new Set(s.replace(/\s/g, '').replace(/\u2026/g, '.').replace(/[\u00bf\uff1f]/g, '?'))]; return c.length === 1 ? (c[0] === '?' ? 'unknown' : 'mark ' + c[0]) : WORDS.get(tidy(s)) || 'mark ' + c.join(''); }
    return WORDS.get(tidy(s)) || (SAME.test(s.trim()) ? 'same' : TRIED.test(s) ? 'test' : '');
  }

  /* ---- one column ---- */

  /* The kinds, in the order in which the questions are asked: can it be here at all, has it come, did anyone look? */
  const KINDS = ['value', 'cannot', 'yet', 'unknown', 'zero', 'cancelled', 'ended', 'unsure'], NAMES = { value: 'value', cannot: 'cannot be here', yet: 'not yet', unknown: 'not recorded', zero: 'really nothing', cancelled: 'cancelled out', ended: 'has ended', unsure: 'unsure' };

  /* Numbers and dates that people and programs like to put where they have none. 2: hardly ever anything else. 1: sometimes. */
  const EDGES = new Set('2147483647 -2147483648 -2147483647 4294967295 32767 -32768 65535 123 1234 12345 123456 1234567 12345678 123456789 987654321'.split(' '));
  const typical = (m, k, year) => (year && /^(?:1900|1000|1111|9999)$/.test(m) ? 2 : year && /^(?:1800|1901|1970|2099|2100|2999)$/.test(m) ? 1 : k && m.replace('-', '').length - k < 2 ? 0 : /^-?9{2,}$|^-[19]$/.test(m) ? 2 : /^-?(?:7{2,}|8{2,}|9+[78]|(\d)\1{2,})$|^[89]$|^-[2-8]$/.test(m) || EDGES.has(m) ? 1 : 0);
  const DAYS2 = new Set([[1, 1, 1], [1111, 11, 11], [1601, 1, 1], [1753, 1, 1], [1899, 12, 30], [1899, 12, 31], [1900, 1, 1], [1904, 1, 1], [1970, 1, 1], [2099, 1, 1], [2099, 12, 31], [2100, 1, 1], [2100, 12, 31], [2999, 1, 1], [2999, 12, 31], [3000, 1, 1], [9999, 1, 1], [9999, 12, 31]].map((x) => dayNo(...x))), typicalDay = (v) => { if (v === NEVER || DAYS2.has(v)) return 2; if (v % 1) return 0; const x = new Date(v * 864e5), md = x.getUTCMonth() * 100 + x.getUTCDate(); return md === 1 || md === 1131 ? 1 : 0; };

  /* Does a value that looks like a sign also stand out among the others? By its place: far from all of them, alone below
     zero, or behind a gap in a scale. Or by its count: far more often than the values next to it. Only both together, looks
     and standing out, make a suspicion. vals: all different and ascending, many: how often each stands, form: how much each
     looks like a sign, habit: whether others end like it (in a price list 999 is a price). */
  function standsOut(vals, many, form, { step = 1, whole = false, apart = Infinity, habit = () => false, count = true, signs = true } = {}) {
    const d = vals.length, out = new Map(); if (d < 2) return out;
    for (const up of [true, false]) {
      const at = (j) => (up ? d - 1 - j : j), pack = []; while (pack.length < Math.min(6, d - 1) && form(at(pack.length))) pack.push(at(pack.length));
      for (; pack.length; pack.pop()) {                                                       // 97, 98 and 99 may be signs together: the innermost has to stand apart from the rest
        const i = pack[pack.length - 1], e = at(pack.length), edge = vals[e], end = vals[at(d - 1)], gap = Math.abs(vals[i] - edge), wide = Math.abs(edge - end), n = pack.reduce((s, j) => s + many[j], 0), sure = pack.some((j) => form(j) > 1); let how = '';
        const last = [0, 1, 2].map((j) => at(pack.length + j)), scale = whole && d - pack.length > 2 && last.every((x, j) => Math.abs(vals[x] - edge) === j * step) ? Math.min(...last.map((x) => many[x])) : 0;      // 1, 2, 3, 4, 5, each often: a scale
        if (signs && !up && vals[i] < 0 && edge >= 0 && (pack.length === 1 ? sure : vals[pack[0]] <= -7 * step && pack.every((j) => many[j] > 1) && pack.length < 5)) how = 'sign';
        else if ((sure || n > 2 || scale > 2) && gap > 2 * step && (gap >= (habit(i) ? 4 : 1) * wide && (wide > 0 || gap >= Math.abs(edge) / 2) || (sure && gap >= apart && (n > 1 || apart > 100)))) how = 'far';
        else if (scale > 2 && Math.min(many[i], scale) * (gap / step - 1) >= 7 && !habit(i)) how = 'hole';
        if (how) { for (const j of pack) out.set(j, { how, up, edge: e, end: at(d - 1), near: i, with: pack.filter((x) => x !== j), close: Math.abs(vals[j] - edge) < wide / 2 }); break; }
      }
    }
    if (count) for (let i = 0; i < d; i++) if (many[i] > 2 && form(i) && !out.has(i) && !habit(i)) {
      const end = i === d - 1 || !i || out.has(i + 1) || out.has(i - 1) ? 2 : 5; let near = 0; for (const by of [1, -1]) for (let j = i + by, seen = 0; j >= 0 && j < d && seen < end; j += by) if (!out.has(j)) { seen++; near = Math.max(near, many[j]); }
      if (many[i] >= (form(i) > 1 ? 4 : 6) * near && (form(i) > 1 || many[i] > 4)) out.set(i, { how: 'many', n: many[i], near });
    }
    return out;
  }
  /* Zero is a number like any other and mostly means what it says. A measured zero has small values beside it. It is doubted
     when the way from it to the smallest of the others is much longer than the steps between those, or when it stands far
     more often than any small value. */
  function zeroStandsOut(vals, many, z) {
    const d = vals.length; if (z === d - 1) return null; let total = 0, mid = z; for (let i = z + 1; i < d; i++) total += many[i]; for (let s = 0; s < total / 2;) s += many[++mid];
    const low = vals[z + 1], steps = []; for (let i = z + 2; i < d && i < z + 8; i++) steps.push(vals[i] - vals[i - 1]); steps.sort((a, b) => a - b);
    const between = steps.length > 2 ? low / steps[steps.length >> 1] : 0; if (z === 0 && total > 7 && (between >= 6 || (between >= 3 && low >= (vals[mid] - low) / 2))) return { how: 'below', edge: z + 1 };             // 0 among weights from 45 up; but not 0 among 5, 10, 15
    if (d - z > 4 && many[d - 1] > 2 && many[d - 1] >= 3 * Math.max(many[d - 2], many[d - 3])) return null;                                                            // a scale with two ends, 0 and 100 percent: both are often reached
    if (z === 0 && total > 7 && between >= 3 && many[z] > 2) return { how: 'below', edge: z + 1 };
    let near = 0; for (let k = 1; k < 4; k++) near = Math.max(near, many[z + k] || 0, many[z - k] || 0); return many[z] > 4 && many[z] >= 8 * near ? { how: 'many', n: many[z], near } : null;
  }

  const LABEL = /^(?:id|no|nr|num|number|nummer|numero|número|numéro|key|code|kode|codice|código|plz|zip|postcode|postal code|postleitzahl|pin|pincode|pin code|phone|tel|telefon|telephone|mobile|mobil|handy|fax|account|konto|iban|ean|isbn|sku|matrikel|serial|index|#)\.?$|(?:^|[\s_-])(?:id|nr|no|nummer|number|code|plz|zip|postcode|phone|telefon|tel|iban|isbn|key)\.?$|(?:nummer|_id|Id|ID)$/i;

  /* What is in this column, and which of its places hold nothing? Gives its kind (number, date, text), for every different
     text its number, and the forms of nothing in it. A form: which rows, how it looks, what it says by itself, why it is
     suspected. open: a person has to say what it is. */
  function look(t, c, mark, guessed = false, first = '') {
    const K = t.cols[c], D = K.texts.length, N = t.rows, many = K.many, S = shape(K), limits = new Map(), col = { c, name: K.name, type: 'text', flag: false, label: false, year: false, mark: S.mark || (guessed && S.guess) || mark, as: S.as, open: '', num: new Float64Array(D).fill(NaN), forms: [], none: new Uint8Array(D), doubt: new Uint8Array(D) };
    const sign = new Array(D).fill(null), read = new Array(D).fill(null); let nNum = 0, nDay = 0, nOther = 0, dOther = 0, often = 0, nOften = 0, nWeak = 0;
    const WEAK = new Set(['yet', 'none', 'lack', 'test', 'same']), texts = [], amount = S.as !== 'month' && S.as !== 'clock'; for (let i = 0; i < D; i++) if (many[i]) {
      const x = amount && (numberOf(K.texts[i], col.mark) || (S.as === 'code' && DIGITS.test(K.texts[i]) ? { v: +K.texts[i], m: K.texts[i].trim().replace(/^0+(?=\d)/, ''), k: 0 } : null)); if (x) { read[i] = x; nNum += many[i]; continue; }
      const less = amount && /^\s*([<>\u2264\u2265])=?\s*(?=[\d.,])/.exec(K.texts[i]), y = less && numberOf(K.texts[i].slice(less[0].length), col.mark); if (y) { limits.set(i, { less: '<\u2264'.includes(less[1]), x: y }); continue; }
      const s = signOf(K.texts[i]); sign[i] = s; if (s && !WEAK.has(s)) continue; if (s) { nWeak += many[i]; continue; } texts.push(i);
    }
    if (nNum < 3) { texts.push(...limits.keys()); limits.clear(); }                           // under 18, 18 to 30, over 30: these are values
    /* dates: 03/04/2024 is read as day and month, unless another one shows that the month comes first. either: none shows it */
    const day = new Map(); if (texts.length) {
      let order = ''; for (const i of texts) { const m = /^\s*(\d{1,2})([-/.])(\d{1,2})\2/.exec(K.texts[i]); if (m && +m[1] > 12) { order = 'dm'; break; } if (m && +m[3] > 12) order = 'md'; }
      col.either = !order && !first && texts.some((i) => /^\s*\d{1,2}([-/])\d{1,2}\1\d/.test(K.texts[i])); order = order || first; col.sure = !!order; order = order || 'dm'; col.order = order; const some = texts.slice(0, 60).filter((i) => dateOf(K.texts[i], order) !== null).length; if (some > .3 * Math.min(60, texts.length)) for (const i of texts) { const v = dateOf(K.texts[i], order); if (v !== null) { day.set(i, v); nDay += many[i]; } }
    }
    for (const i of texts) if (!day.has(i)) { nOther += many[i]; dOther++; if (many[i] > 2) { often++; nOften += many[i]; } }
    /* a few words that come again and again may be signs. Numbers and dates decide what the column is, if they are the greater part */
    const rare = often < 6 ? nOther - nOften : nOther, main = (n) => n > 0 && n >= 4 * rare && n * 5 >= 3 * (n + nOther + nWeak); let numbers = texts.length || nNum ? [...read.keys()].filter((i) => read[i]) : [];
    if (nNum && nNum > nDay && main(nNum)) {
      col.type = 'number'; const days = numbers.map((i) => packed(read[i].v)); if (numbers.length > 2 && days.filter((x) => x !== null).length > .9 * numbers.length) { col.type = 'date'; numbers.forEach((i, j) => { if (days[j] !== null) day.set(i, days[j]); else if (read[i].v === 0) day.set(i, NEVER); }); numbers = []; }
    } else if (nDay && main(nDay)) col.type = 'date'; else if (!nNum && !nDay && !nOther && !nWeak) col.type = 'none';
    for (const [i, v] of day) if (col.type === 'date') col.num[i] = v; if (col.type === 'number') { col.read = read; for (const i of numbers) col.num[i] = read[i].v; }
    const isValue = (i) => many[i] && !(sign[i] && !WEAK.has(sign[i])), all = [...many.keys()].filter(isValue), nAll = all.reduce((s, i) => s + many[i], 0);

    const add = (key, codes, more) => { const n = codes.reduce((s, i) => s + many[i], 0); if (!n) return; const top = codes.reduce((a, b) => (many[b] > many[a] ? b : a)); col.forms.push({ c, key, codes, n, text: K.texts[top], open: true, kind: 'unsure', hint: null, why: null, ...more }); };
    const group = (test) => [...many.keys()].filter((i) => many[i] && test(i));

    /* what nobody would take for a value, whatever the column */
    const strong = new Map(); for (let i = 0; i < D; i++) if (many[i] && sign[i] && !WEAK.has(sign[i])) { if (!strong.has(sign[i])) strong.set(sign[i], []); strong.get(sign[i]).push(i); }
    if (col.type === 'text') {                                                                // the same sign can be a value in another column: NA among DE and FR is a country, and - beside + is an answer
      const shape = (s) => s.replace(/\p{Lu}/gu, 'A').replace(/\p{Ll}/gu, 'a').replace(/\p{Nd}/gu, '0');
      for (const [k, codes] of strong) { if (k === 'empty') continue; const honest = codes.filter((i) => { const s = K.texts[i].trim(); if (/^mark/.test(k)) return all.some((j) => /^[+\u00b1\s-]*\+[+\u00b1\s()-]*$/.test(K.texts[j])) && /^-+$/.test(s); if (!/^\p{L}{2,3}$/u.test(s)) return false; const like = all.filter((j) => shape(K.texts[j].trim()) === shape(s)).length; return like > 2 && like * 2 >= all.length; }); if (honest.length) strong.set(k, codes.filter((i) => !honest.includes(i))); }
    }
    const SAYS = { unknown: 'unknown', cannot: 'cannot' }; for (const [k, codes] of strong) if (codes.length) { for (const i of codes) col.none[i] = 1; add(k, codes, SAYS[k] ? { open: false, kind: SAYS[k], why: { how: 'said' } } : { why: { how: k === 'empty' ? 'empty' : k === 'na' ? 'twice' : k === 'code' ? 'program' : k === 'error' ? 'failed' : 'mark' } }); }

    const weak = (test) => { const by = new Map(); for (const i of group((j) => sign[j] && WEAK.has(sign[j]) && test(j))) { if (!by.has(sign[i])) by.set(sign[i], []); by.get(sign[i]).push(i); } for (const [k, codes] of by) { for (const i of codes) col.none[i] = 1; add(k, codes, k === 'yet' ? { open: false, kind: 'yet', why: { how: 'said' } } : { hint: k === 'none' ? 'zero' : 'unknown', why: { how: k === 'test' ? 'try' : k } }); } };
    if (col.type === 'number' || col.type === 'date') {
      /* a word where numbers stand: again and again it is a sign, once it is a value nobody can add up. Where the numbers only
         name something, a word names as well. "<0.05" says that something is there, and how much it is at most. */
      weak(() => true); const plainWords = () => { const once = []; for (const i of group((i) => sign[i] === '' && Number.isNaN(col.num[i]))) if (many[i] > 1 && !read[i]) { col.none[i] = 1; add('word ' + tidy(K.texts[i]), [i], { why: { how: 'word' } }); } else once.push(i);
        if (col.type === 'number' && once.length) add('text', once, { open: false, kind: 'unknown', why: { how: 'text' } }); if (col.type === 'number' && limits.size) { for (const i of limits.keys()) col.none[i] = 1; add('limit', [...limits.keys()], { limits, open: false, kind: 'unknown', why: { how: 'limit' } }); } }; if (col.type === 'date') plainWords();

      const same = new Map(); for (let i = 0; i < D; i++) if (many[i] && !Number.isNaN(col.num[i])) { if (!same.has(col.num[i])) same.set(col.num[i], []); same.get(col.num[i]).push(i); }
      const vals = [...same.keys()].sort((a, b) => a - b), codes = vals.map((v) => same.get(v)), count = codes.map((l) => l.reduce((s, i) => s + many[i], 0)), n = count.reduce((s, x) => s + x, 0), told = (i) => (i === undefined ? undefined : K.texts[codes[i][0]]);
      const reason = (w, off = 0) => { const t = (i) => told(i === undefined ? i : i + off); return { ...w, edge: t(w.edge), end: t(w.end), near: typeof w.near === 'number' && w.how !== 'many' ? t(w.near) : w.near, with: (w.with || []).map(t) }; }, find = (out, hint, off = 0) => { for (const [i, w] of out) add('is ' + vals[i + off], codes[i + off], { v: vals[i + off], hint: hint(vals[i + off]), why: reason(w, off) }); };
      if (col.type === 'date') {
        const never = vals.indexOf(NEVER) >= 0, rest = never ? vals.slice(1) : vals, off = never ? 1 : 0; if (never) add('is never', codes[0], { hint: 'unknown', why: { how: 'never' } });
        /* where contracts begin on the first of January, that day is a habit in every year */
        const md = rest.map((v) => new Date(Math.floor(v) * 864e5).getUTCMonth() * 100 + new Date(Math.floor(v) * 864e5).getUTCDate()), habit = (i) => { let like = 0; if (typicalDay(rest[i]) < 2) md.forEach((x, j) => { if (j !== i && x === md[i]) like += count[j + off]; }); return like > 2 && like >= .08 * n; }, now = Date.now() / 864e5; find(standsOut(rest, count.slice(off), (i) => typicalDay(rest[i]), { apart: 365, signs: false, habit }), (v) => (v > now + 3650 ? 'yet' : 'unknown'), off);
      } else {
        const own = codes.map((l) => read[l[0]]), whole = own.every((x) => !x.k), k = greatest(own.map((x) => x.k), 0), step = 10 ** -k; col.flag = whole && vals.length === 2 && vals[0] === 0 && vals[1] === 1;
        const some = (test) => vals.reduce((s, v, i) => s + (test(v) ? count[i] : 0), 0); col.year = whole && some((v) => v >= 1800 && v <= 2100) > .85 * n && vals[vals.length >> 1] >= 1800 && (/year|jahr|ann[eé]e|\ba[nñ]o\b|\bano\b|\banno\b/i.test(K.name) || some((v) => v % 5 === 0) < .6 * n);      // 1850, 1900 and 1950 are rents
        const name = LABEL.test(K.name), alone = vals.length > .95 * n, up = alone && vals.length > 4 && vals.every((v, i) => !i || v - vals[i - 1] === 1), long = own.every((x) => x.m.length === own[0].m.length && x.m.length > 7);
        col.label = S.as === 'code' || whole && !col.flag && !col.year && n > 2 && ((name && (alone || !/^(?:no|nr|num|number|code|key|index)\.?$/i.test(K.name) || vals.length > .5 * n)) || (alone && (up || long))); if (S.as !== 'code' && !name) plainWords(); col.open = guessed && !col.label ? S.open : '';
        const ends = (i) => { const x = own[i], m = x.m.replace('-', ''); return x.k ? m.slice(-x.k) : m.slice(m.length > 2 ? -2 : -1); }, habit = (i) => { const e = ends(i), big = own[i].m.length > 2; let like = 0, all = 0; for (let j = 0; j < vals.length; j++) if (j !== i && !own[j].k === !own[i].k && (own[i].k || own[j].m.length > 2 === big)) { all += count[j]; if (ends(j) === e) like += count[j]; } return like > 2 && like >= (e.length < 2 ? .3 : .08) * all; };
        const z = vals.indexOf(0), out = col.flag ? new Map() : standsOut(vals, count, (i) => (vals[i] ? typical(own[i].m, own[i].k, col.year) : 0), { step, whole, habit, apart: col.year ? 10 : Infinity, count: !col.label }); find(out, () => 'unknown');
        if (col.label && z >= 0 && vals[z + 1] > 1) add('is 0', codes[z], { v: 0, why: { how: 'below', edge: told(z + 1) } }); else if (col.label) { const top = [...count.keys()].sort((a, b) => count[b] - count[a]).slice(0, 2); if (!out.has(top[0]) && count[top[0]] > 2 && count[top[0]] >= 3 * (count[top[1]] || 1)) add('is ' + vals[top[0]], codes[top[0]], { v: vals[top[0]], hint: 'unknown', why: { how: 'repeat', n: count[top[0]], near: count[top[1]] || 0 } }); }
        else if (z >= 0 && !col.flag) { const clean = vals.map((_, i) => i).filter((i) => !out.has(i)), w = zeroStandsOut(clean.map((i) => vals[i]), clean.map((i) => count[i]), clean.indexOf(z)); add('zero', codes[z], w ? { v: 0, why: { ...w, edge: w.edge === undefined ? undefined : told(clean[w.edge]), with: w.edge === undefined ? [] : [...out.keys()].filter((i) => i > z && i < clean[w.edge]).map(told) } } : { v: 0, open: false, kind: 'zero', why: { how: 'zero' } }); }
      }
    } else if (col.type === 'text' && nAll) {
      for (let i = 0; i < D; i++) if (read[i]) sign[i] = signOf(K.texts[i]);
      const most = all.reduce((a, b) => (many[b] > many[a] ? b : a), all[0]), free = all.length > 7 && all.length >= .6 * (nAll - many[most]);
      if (free) {
        weak(() => true); const rest = all.filter((i) => !(sign[i] && WEAK.has(sign[i]))), keys = rest.filter((i) => /@/.test(K.texts[i]) || (K.texts[i].match(/\d/g) || []).length * 2 >= K.texts[i].trim().length).length > .8 * rest.length;
        if (keys && rest.length > 2) { const top = rest.slice().sort((a, b) => many[b] - many[a]); if (many[top[0]] > 3 && many[top[0]] >= 4 * many[top[1]]) { col.none[top[0]] = 1; add('is ' + tidy(K.texts[top[0]]), [top[0]], { hint: 'unknown', why: { how: 'repeat', n: many[top[0]], near: many[top[1]] } }); } }
      } else if (all.length === 1 && col.forms.some((f) => f.key === 'empty')) Object.assign(col.forms.find((f) => f.key === 'empty').why, { how: 'tick', text: K.texts[all[0]] });
    }
    for (const f of col.forms) if (f.open && f.key.startsWith('is ')) for (const i of f.codes) col.doubt[i] = 1;
    /* every form gets its rows */
    const of = new Int16Array(D).fill(-1); col.forms.forEach((f, i) => { for (const x of f.codes) of[x] = i; f.rows = new Int32Array(f.n); }); const at = col.forms.map(() => 0); for (let r = 0; r < N; r++) { const i = of[K.codes[r]]; if (i >= 0) col.forms[i].rows[at[i]++] = r; }
    return col;
  }

  /* ---- rules of absence ---- */

  /* A rule says: this column holds nothing where that other column says so and so. Looked at are, for every form of nothing
     with at least three places and for every other column B:
       B is one value (that stands in at least three rows), or B is any value but this one
       B is one of several values, each of which has nothing with it
       B is empty, B is filled
       B is so much or more, so much or less (numbers, dates, and the order of the rows themselves)
     A value that is itself suspected of being a sign (999) explains nothing.
     Counted is exactly: k rows in which the condition holds, a of them with nothing, and c places with nothing elsewhere.
     It is a rule if at most one in ten goes against it: "where" (k - a of k have something after all) or "only" (c of all
     places lie elsewhere) or both.
     And it has to be more than chance. If the same number of places lay anywhere among the rows, how often would at least a
     of them fall into these k rows? That is counted exactly (the hypergeometric distribution) and taken times the number of
     conditions that were tried; for several values together, also times the number of ways to choose among the values. Only
     if that is below 1 in 100 for the whole table, the rule is told. */
  const LEAST = 3, CHANCE = Math.log(.01);
  let facts = new Float64Array(1);
  const fact = (n) => { if (facts.length <= n) { const more = new Float64Array(Math.max(n + 1, facts.length * 2)); more.set(facts); for (let i = facts.length; i < more.length; i++) more[i] = more[i - 1] + Math.log(i); facts = more; } return facts; };
  function chance(N, e, k, a) {                                       // the logarithm of P(at least a of e places fall into k of N rows)
    if (a * N <= e * k) return 0; const f = fact(N), C = (n, r) => f[n] - f[r] - f[n - r]; let s = 1, t = 1;
    for (let x = a; x < Math.min(e, k); x++) { t *= ((e - x) * (k - x)) / ((x + 1) * (N - e - k + x + 1)); s += t; if (t < 1e-17 * s) break; } return Math.min(0, C(e, a) + C(N - e, k - a) - C(N, k) + Math.log(s));
  }
  /* The conditions a column offers, made ready once. */
  function conditions(A, col) {
    const K = A.table.cols[col.c], many = K.many, values = [], none = col.none; let empty = 0, distinct = 0; for (let i = 0; i < many.length; i++) if (many[i]) { if (none[i]) empty += many[i]; else if (!col.doubt[i]) { distinct++; if (many[i] >= LEAST) values.push(i); } }
    const order = col.type === 'number' || col.type === 'date' ? [...col.num.keys()].filter((i) => many[i] && !none[i] && !col.doubt[i] && !Number.isNaN(col.num[i])).sort((a, b) => col.num[a] - col.num[b]) : [], steps = []; for (const i of order) { const l = steps[steps.length - 1]; if (l && l.v === col.num[i]) { l.codes.push(i); l.n += many[i]; } else steps.push({ v: col.num[i], codes: [i], n: many[i] }); }
    const filled = A.table.rows - empty, holes = empty >= LEAST && filled >= LEAST, step = new Int32Array(many.length).fill(-1), upto = []; if (steps.length >= 5) steps.forEach((s, j) => { for (const i of s.codes) step[i] = j; upto.push(s.n + (upto[j - 1] || 0)); });
    return { values, distinct, empty, filled, holes, step, upto, steps: steps.length >= 5 ? steps : [], tried: values.length * (distinct > 2 ? 2 : 1) + (holes ? 2 : 0) + (steps.length >= 5 ? 2 * (steps.length - 1) : 0) };
  }
  function rulesOf(A, f) {
    const N = A.table.rows, E = f.rows, e = E.length, out = [], at = new Int32Array(e); if (e < LEAST || e === N) return out;
    const judge = (by, op, a, k, more, choices = 0) => { const b = k - a, c = e - a; if (a < LEAST || k >= N) return null; const where = b * 10 <= k, only = c * 10 <= e; if (!where && !(only && op !== 'not')) return null; const p = chance(N, e, k, a) + Math.log(A.tried) + choices * Math.LN2; return p > CHANCE ? null : { by, op, a, b, c, k, where, only, p, ...more }; }, keep = (r) => { if (r) out.push(r); return r; };
    for (const B of A.cols) {
      const K = A.table.cols[B.c], q = A.conditions[B.c], hit = A.count[B.c], some = q.distinct > 2 && q.distinct <= 12; if (B.c === f.c || (!q.tried && !some)) continue; const { step } = q, { none } = B, { codes } = K; let gone = 0, all = 0; for (let i = 0; i < e; i++) { const x = codes[E[i]]; hit[x]++; gone += none[x]; if (step[x] >= 0) at[all++] = step[x]; }
      for (const v of q.values) { keep(judge(B.c, 'is', hit[v], K.many[v], { values: [v] })); if (q.distinct > 2) keep(judge(B.c, 'not', e - hit[v], N - K.many[v], { values: [v] })); }
      if (some) { const set = [...K.many.keys()].filter((v) => K.many[v] > 1 && !B.none[v] && !B.doubt[v] && (K.many[v] - hit[v]) * 10 <= K.many[v]); if (set.length > 1) keep(judge(B.c, 'in', set.reduce((s, v) => s + hit[v], 0), set.reduce((s, v) => s + K.many[v], 0), { values: set }, q.distinct)); }
      if (q.holes) { keep(judge(B.c, 'empty', gone, q.empty)); keep(judge(B.c, 'filled', e - gone, q.filled)); }
      if (q.steps.length) {
        /* only a step that takes in one of the places can be better than the one before it, so with the first and the last step no other needs a look */
        const S = q.steps, last = S.length - 1, l = at.subarray(0, all).sort(), best = [null, null];
        const better = (side, j, a, k) => { const wrong = k - a + (e - a), b = best[side]; if (!b || wrong < b.wrong || (wrong === b.wrong && a > b.a)) best[side] = { wrong, a, k, j }; };
        if (l[0] !== 0) better(0, 0, 0, q.upto[0]); for (let i = 0; i < all; i++) if (l[i] !== l[i + 1] && l[i] < last) better(0, l[i], i + 1, q.upto[l[i]]);
        if (l[all - 1] !== last) better(1, last, 0, S[last].n); for (let i = all - 1; i >= 0; i--) if (l[i] !== l[i - 1] && l[i]) better(1, l[i], all - i, q.upto[last] - q.upto[l[i] - 1]);
        if (best[0]) keep(judge(B.c, 'upto', best[0].a, best[0].k, { values: [S[best[0].j].codes[0]], v: S[best[0].j].v })); if (best[1]) keep(judge(B.c, 'from', best[1].a, best[1].k, { values: [S[best[1].j].codes[0]], v: S[best[1].j].v }));
      }
      for (let i = 0; i < e; i++) hit[K.codes[E[i]]] = 0;
    }
    if (N >= 10) {                                                    // and the order of the rows: from here on, up to here
      const best = [null, null]; for (let j = 0; j < e; j++) for (const [side, a, k] of [[0, j + 1, E[j] + 1], [1, e - j, N - E[j]]]) { if (k >= N) continue; const wrong = k + e - 2 * a, b = best[side]; if (!b || wrong < b.wrong || (wrong === b.wrong && a > b.a)) best[side] = { wrong, a, k, r: E[j] }; }
      if (best[0]) keep(judge(-1, 'upto', best[0].a, best[0].k, { row: best[0].r })); if (best[1]) keep(judge(-1, 'from', best[1].a, best[1].k, { row: best[1].r }));
    }
    return out;
  }
  const nameOf = (r) => (r ? `${r.by} ${r.op} ${r.values} ${r.v} ${r.row}` : '');              // the same condition has the same name
  /* Does the condition of a rule hold in this row? */
  function holds(A, r) {
    if (r.by < 0) return r.op === 'from' ? (i) => i >= r.row : (i) => i <= r.row; const K = A.table.cols[r.by], B = A.cols[r.by], ok = new Uint8Array(K.texts.length);
    for (let i = 0; i < ok.length; i++) ok[i] = r.op === 'is' || r.op === 'in' ? r.values.includes(i) : r.op === 'not' ? !r.values.includes(i) : r.op === 'empty' ? B.none[i] : r.op === 'filled' ? !B.none[i] : B.none[i] || B.doubt[i] ? 0 : r.op === 'from' ? B.num[i] >= r.v : B.num[i] <= r.v; return (i) => ok[K.codes[i]] === 1;
  }
  /* The rows that go against a rule: something stands there although the condition holds. Usually these are the errors. */
  function against(A, r, f) { const on = holds(A, r), E = new Set(f.rows), out = []; for (let i = 0; i < A.table.rows; i++) if (on(i) && !E.has(i)) out.push(i); return out; }

  /* ---- three columns of which one is the difference of the two others ---- */

  /* In a stock, 25 in and 25 out is a zero of another kind than nothing in and nothing out. Whether a column is the difference
     (or the sum) of two others can be counted. Then its zeros tell by themselves which they are. */
  function balances(A) {
    const T = A.table, nums = A.cols.filter((c) => c.type === 'number' && !c.flag && !c.label && !c.year), out = []; if (nums.length < 3 || nums.length > 60) return out;
    const val = new Map(nums.map((c) => { const v = new Float64Array(T.rows), codes = T.cols[c.c].codes; for (let i = 0; i < T.rows; i++) v[i] = c.num[codes[i]]; return [c, v]; }));
    for (const n of nums) { const z = n.forms.find((f) => f.key === 'zero'); if (!z) continue; const x = val.get(n); let best = null;
      for (const a of nums) for (const b of nums) if (a !== n && b !== n && a !== b) for (const op of a.c < b.c ? [-1, 1] : [-1]) {
        const p = val.get(a), q = val.get(b); let fits = 0, real = 0, off = 0; for (let i = 0; i < T.rows; i++) { const u = p[i], w = q[i], y = x[i]; if (u !== u || w !== w || y !== y) continue; if (Math.abs(y - (u + op * w)) <= 1e-9 * Math.max(1, Math.abs(u), Math.abs(w))) { fits++; if (u && w) real++; } else if (++off > 3 && off * 20 > fits) break; }
        if (real >= 5 && off * 20 <= fits && (!best || off < best.off)) best = { a: a.c, b: b.c, op, off, real, fits };
      }
      if (best) out.push({ c: n.c, form: z, ...best, p: val.get(A.cols[best.a]), q: val.get(A.cols[best.b]) });
    }
    /* in - out = net can be read in three ways. The difference is the one that is called so, or the only one below zero, or the one that stands last */
    const NET = /\bnet|netto|balance|differ|\bdiff|saldo|solde|bestand|stock|\brest|remain|left over|profit|result|gewinn|ergebnis|écart|resto|total/i, below = (c) => T.cols[c].texts.some((_, i) => T.cols[c].many[i] && A.cols[c].num[i] < 0);
    return out.filter((x) => { const three = [x.a, x.b, x.c], pick = (test) => { const l = three.filter(test); return l.length === 1 ? l[0] : null; }; return x.c === (pick((c) => NET.test(A.cols[c].name)) ?? pick(below) ?? Math.max(...three)); });
  }

  /* ---- from single places to a few groups ---- */

  /* Words that say of a row that something is not, is still open, or is over. They only make a proposal. */
  const list = (s) => new Set(s.split('|')), NO = list('0|no|n|false|nein|falsch|non|faux|não|nao|falso|nee|nej|nei|ei|nie|ne|nem|nu|hayır|hayir|όχι|нет|ні|не|नहीं|नाही|না|இல்லை|లేదు|ಇಲ್ಲ|ഇല്ല|ના|نہیں|لا|לא|否|没有|沒有|いいえ|아니요|아니오|ไม่|không|tidak|never|niemals|jamais|nunca|none|keine|aucun|ninguno'),
    OPEN = list('open|active|running|ongoing|current|pending|planned|scheduled|in progress|new|started|waiting|draft|on time|employed|enrolled|offen|aktiv|laufend|läuft|geplant|neu|in arbeit|actif|active|en cours|prévu|ouvert|ouverte|abierto|abierta|activo|activa|en curso|pendiente|previsto|aberto|ativo|ativa|em andamento|attivo|attiva|aperto|aperta|in corso|actief|lopend|gepland|pågår|planerad|öppen|åben|åpen|aktywny|aktywna|otwarte|w toku|aktivní|otevřeno|ανοιχτό|ενεργό|открыт|открыто|открыта|активен|активна|активный|в работе|відкрито|активний|चालू|खुला|सक्रिय|जारी|进行中|進行中|开放|在职|有效|未完成|継続中|対応中|在籍|진행중|진행 중|aktif|devam ediyor|açık|đang hoạt động'),
    OVER = list('closed|ended|finished|left|cancelled|canceled|sold|discontinued|expired|terminated|retired|inactive|completed|done|withdrawn|resigned|stopped|gone|geschlossen|beendet|ausgetreten|gekündigt|verkauft|storniert|abgelaufen|inaktiv|eingestellt|fermé|fermée|terminé|terminée|annulé|vendu|vendue|parti|partie|expiré|inactif|cerrado|terminado|cancelado|vendido|baja|inactivo|fechado|encerrado|concluído|inativo|chiuso|terminato|annullato|venduto|cessato|gesloten|beëindigd|verkocht|opgezegd|avslutad|avsluttet|afsluttet|såld|solgt|zamknięte|zakończone|sprzedane|uzavřeno|ukončeno|prodáno|закрыт|закрыто|завершен|завершено|продан|продано|отменен|отменено|बंद|समाप्त|已关闭|已结束|已完成|已售|离职|離職|終了|完了|退職|종료|완료|퇴사|kapalı|bitti|iptal|tutup|selesai');
  const LOST = list('offline|down|broken|failed|failure|fault|error|defect|defective|no signal|disconnected|out of order|defekt|ausgefallen|ausfall|kaputt|gestört|störung|en panne|hors service|hors ligne|panne|averiado|sin señal|fuera de servicio|fora de serviço|guasto|fuori servizio|storing|kapot|trasig|ur funktion|awaria|porucha|неисправен|сбой|ошибка|不在线|故障|离线|オフライン|고장');
  const word = (A, c, i) => (A.cols[c].num[i] === 0 ? '0' : tidy(A.table.cols[c].texts[i]));
  function propose(A, g) {
    const r = g.rule, f = g.parts[0].f, col = A.cols[f.c]; if (r && r.where && r.by >= 0) {
      if (r.op === 'is' || r.op === 'in') { const w = r.values.map((i) => word(A, r.by, i)), said = A.table.cols[r.by].texts[r.values[0]]; if (w.every((x) => NO.has(x))) return { kind: col.type === 'date' ? 'yet' : 'cannot', how: 'no', by: r.by, said }; if (w.every((x) => OPEN.has(x))) return { kind: 'yet', how: 'open', by: r.by, said }; if (w.every((x) => OVER.has(x)) && !(w.includes('left') && A.table.cols[r.by].texts.some((x) => /^right$/i.test(x.trim())))) return { kind: 'ended', how: 'over', by: r.by, said }; if (w.every((x) => LOST.has(x))) return { kind: 'unknown', how: 'lost', by: r.by, said }; return null; }
      if (r.op === 'filled' && r.only) return { kind: 'cannot', how: 'other', by: r.by }; if (r.op === 'from' && A.cols[r.by].type === 'date' && r.k * 2 < A.table.rows) return { kind: 'yet', how: 'late', by: r.by }; if (r.op === 'upto' && A.cols[r.by].type === 'date') return { kind: 'unknown', how: 'early', by: r.by };
    }
    if (r && r.where && r.by < 0 && r.op === 'upto') return { kind: 'unknown', how: 'early', by: -1 }; if (f.hint) return { kind: f.hint, how: f.why.how }; if (g.rest) return { kind: 'unknown', how: 'rest' }; return null;
  }

  /* Whole columns full of empty places become a few questions. The places of one form are first cut by the rules that hold for
     them: the ones a rule explains, and the rest, which is often the interesting part. Then the parts of different columns are
     laid together that lie in the same rows, follow the same rule or are the same sign. */
  function groupsOf(A) {
    const parts = [], EASE = { is: 1, in: .98, filled: .97, empty: .96, not: .95, from: .93, upto: .93 };
    for (const col of A.cols) for (const f of col.forms) {
      f.rules = rulesOf(A, f); const b = A.balances.find((x) => x.form === f); let left = f.rows; const given = A.given[col.c];
      if (given) { const by = new Map(); for (const r of f.rows) { const k = given[r]; if (!by.has(k)) by.set(k, []); by.get(k).push(r); } for (const [k, rows] of by) parts.push({ f, rows: Int32Array.from(rows), rule: null, given: k < 0 ? null : KINDS[k] }); continue; }
      if (b) { const all = { cancelled: [], zero: [], left: [], wrong: [] }; for (const r of f.rows) all[b.p[r] === 0 && b.q[r] === 0 ? 'zero' : !(Math.abs(b.p[r] + b.op * b.q[r]) > 1e-9 * Math.max(1, Math.abs(b.p[r]))) ? (b.p[r] && b.q[r] ? 'cancelled' : 'left') : b.p[r] === b.p[r] && b.q[r] === b.q[r] ? 'wrong' : 'left'].push(r); if (all.wrong.length) parts.push({ f, rows: Int32Array.from(all.wrong), rule: null, wrong: b }); for (const as of ['cancelled', 'zero']) if (all[as].length) parts.push({ f, rows: Int32Array.from(all[as]), rule: null, balance: b, as }); left = Int32Array.from(all.left); }
      else {
        const ease = (r) => (r.a - 2 * r.b) * (r.by < 0 ? .9 : EASE[r.op]), akin = A.balances.filter((x) => [x.a, x.b, x.c].includes(f.c)).flatMap((x) => [x.a, x.b, x.c]), use = f.rules.filter((r) => r.where && !akin.includes(r.by)).sort((x, y) => ease(y) - ease(x) || A.conditions[x.by]?.distinct - A.conditions[y.by]?.distinct || Math.abs(x.by - f.c) - Math.abs(y.by - f.c)); let cuts = 0;
        for (const r of use) { if (cuts === 3 || left.length < LEAST) break; const on = holds(A, r), inside = left.filter(on); if (inside.length < LEAST || (cuts && inside.length * 5 < left.length)) continue; parts.push({ f, rows: inside, rule: r, later: cuts > 0 }); left = left.filter((i) => !on(i)); cuts++; }
        if (left.length) parts.push({ f, rows: left, rule: cuts ? null : f.rules.filter((r) => r.only && !r.where).sort((x, y) => x.k - y.k || EASE[y.op] - EASE[x.op])[0] || null, rest: cuts > 0 }); continue;
      }
      if (left.length) parts.push({ f, rows: left, rule: null });
    }
    const groups = [], place = new Map(), hash = (rows) => { let h = 2166136261; for (const r of rows) h = Math.imul(h ^ r, 16777619) >>> 0; return rows.length + ':' + h; }, ruleKey = (r) => (r && r.where ? `${r.by} ${r.op} ${r.values ? r.values.join(',') : ''} ${r.v ?? r.row ?? ''}` : '');
    for (const p of parts) {
      const at = [`${p.f.key} rows ${hash(p.rows)}`]; if (ruleKey(p.rule)) at.push(`${p.f.key} rule ${ruleKey(p.rule)}`); else if (!p.balance && !p.rest && !/^(?:empty|zero|text|limit)$/.test(p.f.key)) at.push(p.f.key + ' sign');
      const mine = (k) => k + (p.given === undefined ? '' : ' ' + p.given) + (p.as || '') + (p.f.open ? '' : ' said') + (p.later ? ' later' : ''); let g = null; for (const k of at) g = g || place.get(mine(k)); if (!g || p.f.key === 'text' || p.f.key === 'limit' || p.wrong) { g = { parts: [], rule: null }; groups.push(g); } g.parts.push(p); for (const k of at) if (!place.has(mine(k))) place.set(mine(k), g);
    }
    /* many columns with empty places here and there and no rule: one question for all of them, numbers and other columns apart */
    const alone = (number) => groups.filter((g) => { const p = g.parts[0]; return g.parts.length === 1 && p.f.key === 'empty' && !p.rule && !p.rest && p.given === undefined && A.cols[p.f.c].type !== 'none' && p.f.why.how !== 'tick' && (A.cols[p.f.c].type === 'number') === number && p.rows.length < A.table.rows; });
    for (const [l, least] of [[alone(false), 3], [alone(true), 6]]) if (l.length >= least) { l[0].scattered = true; for (const g of l.slice(1)) { l[0].parts.push(...g.parts); groups.splice(groups.indexOf(g), 1); } }
    for (const g of groups) {
      const inside = new Set(g.parts.map((p) => p.f.c)), p = g.parts[0]; g.rest = g.parts.every((x) => x.rest); g.balance = p.balance || null; g.together = g.parts.length > 1 && g.parts.every((x) => hash(x.rows) === hash(p.rows));
      /* a rule for all of them: the one they share, or, if they lie in the same rows, one that comes from outside of them. It is told as a rule only if it
         picks out exactly these places of every column; otherwise it is only said that it holds for them (loose). */
      g.rule = g.scattered || inside.has(p.rule?.by) ? null : g.parts.every((x) => nameOf(x.rule) === nameOf(p.rule)) ? p.rule : null; g.loose = false;
      if (!g.rule && g.together && p.rule) { const all = [...g.parts.map((x) => x.rule), ...g.parts.flatMap((x) => x.f.rules)].filter((r) => r && r.where && !inside.has(r.by) && r.a - 2 * r.b > .5 * p.rows.length), on = all.map((r) => holds(A, r)), fit = on.findIndex((h) => g.parts.every((x) => x.rows.every(h) && x.f.rows.reduce((s, i) => s + h(i), 0) === x.rows.length)), some = fit < 0 ? on.findIndex((h) => p.rows.every(h)) : fit; if (some >= 0) { g.rule = all[some]; g.loose = fit < 0; } }
      g.n = g.parts.reduce((s, x) => s + x.rows.length, 0); g.scattered = !!g.scattered; g.hint = p.as ? null : propose(A, g);
      g.kind = p.given || p.as || (p.f.open || p.wrong ? 'unsure' : p.f.kind); g.from = p.given ? (p.given === 'unsure' ? null : 'given') : g.kind === 'unsure' ? null : 'table'; g.open = g.kind === 'unsure'; g.first = [g.kind, g.from];
    }
    /* first what is open, and there first what the figures hang on */
    const weight = (g) => (g.open ? 1e9 : 0) + (g.parts.some((p) => A.cols[p.f.c].type === 'number' && !A.cols[p.f.c].label) ? 1e8 : 0) + g.n; groups.sort((a, b) => weight(b) - weight(a)); groups.forEach((g, i) => { g.id = i; }); return groups;
  }

  /* A table that was given back by this page names its nothings itself: beside "End date" stands "End date: kind". What stands
     there is taken over, so a finished table can be the beginning of the next. */
  function takeKinds(t) {
    const given = [], cols = [], names = new Map(KINDS.map((k, i) => [NAMES[k], i])); for (const k of t.cols) {
      const m = /^(.+): kind(?: \d+)?$/.exec(k.name), c = m ? cols.findIndex((x) => x.name === m[1]) : -1;
      if (c >= 0 && !given[c] && k.texts.every((x, i) => !k.many[i] || blank(x) || names.has(x.trim()))) { const of = k.texts.map((x) => names.get(x.trim()) ?? -1); given[c] = Int8Array.from(k.codes, (i) => of[i]); } else cols.push(k);
    } return [{ ...t, cols }, given];
  }
  function analyse(table, { mark = null, first = '' } = {}) {
    const [t, given] = takeKinds(table), vote = (k) => { const l = t.cols.map(shape).filter((s) => s.as !== 'month' && s.as !== 'clock').map((s) => s[k]), n = l.filter((m) => m === ',').length - l.filter((m) => m === '.').length; return n > 0 ? ',' : n < 0 ? '.' : ''; }, sure = vote('mark'), told = mark || sure || vote('guess') || (t.sep === ';' ? ',' : '.'), A = { table: t, given, mark: told, cols: t.cols.map((_, c) => look(t, c, told, !mark && !sure, first)), bounds: new Map(), base: [] };
    for (const col of A.cols) if (given[col.c]) { const in1 = new Uint8Array(t.rows); for (const f of col.forms) for (const r of f.rows) in1[r] = 1; const rows = []; given[col.c].forEach((k, r) => { if (k > 0 && !in1[r]) rows.push(r); }); if (rows.length) col.forms.push({ c: col.c, key: 'named', codes: [], n: rows.length, rows: Int32Array.from(rows), text: t.cols[col.c].texts[t.cols[col.c].codes[rows[0]]], open: true, kind: 'unsure', hint: null, why: { how: 'named' } }); }
    A.conditions = A.cols.map((c) => conditions(A, c)); A.count = t.cols.map((k) => new Int32Array(k.texts.length)); const N = t.rows; A.tried = 0;
    for (const col of A.cols) for (const f of col.forms) if (f.n >= LEAST) A.tried += A.conditions.reduce((s, q, b) => s + (b === col.c ? 0 : q.tried), 0) + (N >= 10 ? 2 * (N - 1) : 0); A.tried = Math.max(1, A.tried);
    A.short = shortNames(t.cols.map((k) => k.name)); A.totals = totals(A); A.balances = balances(A); A.groups = groupsOf(A); A.marks = t.cols.map(() => new Uint8Array(N)); A.which = t.cols.map(() => new Int32Array(N)); for (const g of A.groups) mark1(A, g); return A;
  }
  /* Do lines of totals stand at the end, and perhaps a remark below them? kind sum: it says so, or lacks at least half of its
     cells, and one of its numbers is the sum of all numbers above it. Then every sum would be twice as large as it is. parts:
     it is half of that sum, so there are part totals above it. named: it says total or average, and is no sum of what stands
     above. lone: only one cell is filled. Given is the first of these lines, or the one with parts. */
  const RESULT = /^(?:grand |sub|net |overall )?-?(?:total|totals|sum|summe|zwischensumme|gesamt|gesamtsumme|insgesamt|somme|totale|suma|soma|totaal|summa|razem|celkem|összesen|toplam|σύνολο|average|mean|durchschnitt|mittelwert|moyenne|promedio|gemiddelde|średnia|ortalama)(?![\p{L}\d])|\s(?:total|totals|summe|gesamt|average)[:.]?$|^(?:итого|всего|разом|среднее|कुल|योग|औसत|合計|合计|总计|總計|小计|小計|平均|합계|평균)/iu, ALONE = /^\S+(?: total| sum)?\s*[:.]?$/i;
  function totals(A) {
    const T = A.table, nums = A.cols.filter((c) => c.type === 'number' && !c.label); let out = null; for (let r = T.rows - 1; r > 2 && r > T.rows - 7; r--) {
      const full = T.cols.map((k) => k.texts[k.codes[r]]).filter((s) => !blank(s)), said = full.find((s) => s.length < 40 && RESULT.test(s.trim())), few = full.length * 2 <= T.cols.length;
      const times = (k) => nums.filter((c) => { const K = T.cols[c.c], v = c.num[K.codes[r]]; if (!v) return false; let sum = 0, n = 0; for (let i = 0; i < r; i++) { const x = c.num[K.codes[i]]; if (x === x) { sum += x; n++; } } return n > 2 && Math.abs(sum - k * v) <= 1e-9 * Math.max(1, Math.abs(sum)) + .005 * k; }).map((c) => c.c), one = said || few ? times(1) : [], two = said && !one.length ? times(2) : [];
      const kind = one.length ? 'sum' : two.length ? 'parts' : said && said === full[0] && ALONE.test(said.trim()) && !T.cols.some((k) => k.many[k.texts.indexOf(said)] > 1) ? 'named' : full.length === 1 && T.cols.length > 2 && !A.cols.some((c) => c.type !== 'text' && !Number.isNaN(c.num[T.cols[c.c].codes[r]])) ? 'lone' : ''; if (!kind) break; out = { row: r, cols: one.length ? one : two, kind, said: said || full[0], below: T.rows - 1 - r }; if (kind === 'parts') break;
    } return out;
  }
  function mark1(A, g) { const k = KINDS.indexOf(g.kind); for (const p of g.parts) { const m = A.marks[p.f.c], w = A.which[p.f.c]; for (const r of p.rows) { m[r] = k; w[r] = g.id + 1; } } }
  /* What a person says about a group. null takes it back. */
  function answer(A, g, kind) { [g.kind, g.from] = kind === null ? g.first : [kind, 'you']; mark1(A, g); return A; }
  /* One question for several columns may need several answers. */
  function split(A, g) { const own = g.parts.map((p) => { const o = { ...g, parts: [p], rule: (!g.loose && g.rule) || p.rule, rest: !!p.rest, loose: false, together: false, scattered: false, n: p.rows.length }; o.hint = p.as ? null : propose(A, o); return o; }); A.groups.splice(A.groups.indexOf(g), 1, ...own); A.groups.forEach((x, i) => { x.id = i; mark1(A, x); }); return own; }

  /* ==== 3 counting =============================================================================================== */

  /* All numbers of a column are counted in its smallest unit (cents, tenths, ...) as whole numbers, so nothing is lost by
     rounding. A figure is a fraction [a, b] of such units. */
  const tens = [1n], pow = (k) => { while (tens.length <= k) tens.push(tens[tens.length - 1] * 10n); return tens[k]; };
  function baseOf(A, c) {
    if (A.base[c]) return A.base[c]; const col = A.cols[c], K = A.table.cols[c], inForm = new Set(col.forms.flatMap((f) => f.codes)), n = Float64Array.from(K.many), read = col.read; let k = 0;
    for (const f of col.forms) if (f.key === 'named') for (const r of f.rows) n[K.codes[r]]--;
    const is = [...K.many.keys()].filter((i) => K.many[i] && read[i]); for (const i of is) if (read[i].k > k) k = read[i].k; for (const f of col.forms) if (f.limits) for (const { x } of f.limits.values()) if (x.k > k) k = x.k; const unit = (x) => (x.k === k ? BigInt(x.m) : BigInt(x.m) * pow(k - x.k));
    const list = is.filter((i) => !inForm.has(i) && n[i] > 0).map((i) => [unit(read[i]), n[i], read[i].v]); list.sort((a, b) => a[2] - b[2] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const vals = [], cum = [0]; let sum = 0n; for (const [v, m] of list) { if (vals.length && vals[vals.length - 1] === v) cum[cum.length - 1] += m; else { vals.push(v); cum.push(cum[cum.length - 1] + m); } sum += v * BigInt(m); }
    for (const f of col.forms) if (f.v !== undefined) f.unit = unit(read[f.codes[0]]); const named = []; for (const f of col.forms) if (f.key === 'named') for (const r of f.rows) { const x = read[K.codes[r]]; if (x) named.push([unit(x), 1]); }
    return (A.base[c] = { k, vals, cum, n: cum[cum.length - 1], sum, named, unit });
  }
  const baseFrom = (list) => { const l = list.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), vals = [], cum = [0]; let sum = 0n; for (const v of l) { if (vals.length && vals[vals.length - 1] === v) cum[cum.length - 1]++; else { vals.push(v); cum.push(cum[cum.length - 1] + 1); } sum += v; } return { k: 0, vals, cum, n: l.length, sum }; };

  /* The one in the middle: of an even number, half way between the two in the middle. base is long and stays as it is; more
     are a few further values with how often they stand. */
  function middleOf(base, more, m) {
    const list = more.filter((x) => x[1]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), { vals, cum } = base, first = (ok) => { let a = 0, b = vals.length; while (a < b) { const i = (a + b) >> 1; if (ok(i)) b = i; else a = i + 1; } return a; };
    const at = (k) => { let passed = 0; for (const [v, c] of list) { const below = cum[first((i) => vals[i] >= v)]; if (k < below + passed) break; if (k < below + passed + c) return v; passed += c; } return vals[first((i) => cum[i + 1] > k - passed)]; };
    return m % 2 ? [at((m - 1) / 2), 1n] : [at(m / 2 - 1) + at(m / 2), 2n];
  }
  /* The exact limits. base and fixed: what is known. unknown: so many places hold something between lo and hi. between: places
     with bounds of their own. unsure: places that may count or not, and if they count, hold one of the values in "can" or
     anything between lo and hi.
     Why the ends are enough: sum, mean and middle never fall when a value rises, so the greatest is reached with all unknown
     ones at hi. A place that may count or not raises a mean or a middle only if its value lies above it. So the unsure ones
     are taken in one after the other, the greatest first, and the best is kept. The same downwards. null: without lo and hi
     nothing can be said. */
  function limits({ base, fixed = [], unknown = 0, lo = null, hi = null, between = [], unsure = [] }) {
    const n = base.n + fixed.reduce((s, x) => s + x[1], 0) + between.reduce((s, x) => s + x[2], 0), S = base.sum + fixed.reduce((s, [v, c]) => s + v * BigInt(c), 0n), loose = unsure.reduce((s, u) => s + u.n, 0);
    const [low, high] = [false, true].map((up) => {
      const edge = up ? hi : lo, beyond = (a, b) => (up ? a > b : a < b); if (edge === null && unknown + loose) return null;
      const may = unsure.filter((u) => u.n).map((u) => [[...u.can, edge].reduce((a, b) => (beyond(b, a) ? b : a)), u.n]).sort((a, b) => (beyond(a[0], b[0]) ? -1 : a[0] === b[0] ? 0 : 1)), own = between.map(([a, z, c]) => [up ? z : a, c]), list = fixed.concat(own); let s = own.reduce((x, [v, c]) => x + v * BigInt(c), S), m = n + unknown, mean = null, middle = null; if (unknown) { list.push([edge, unknown]); s += edge * BigInt(unknown); }
      const sum = [may.reduce((x, [v, c]) => (beyond(v, 0n) ? x + v * BigInt(c) : x), s), 1n], keep = () => { if (!m) return; const a = [s, BigInt(m)], b = middleOf(base, list, m); if (!mean || beyond(a[0] * mean[1], mean[0] * a[1])) mean = a; if (!middle || beyond(b[0] * middle[1], middle[0] * b[1])) middle = b; };
      keep(); for (const [v, c] of may) { s += v * BigInt(c); m += c; list.push([v, c]); keep(); } return { sum, mean, middle };
    });
    const pair = (k) => (low && high && low[k] && high[k] ? [low[k], high[k]] : null); return { count: [[BigInt(n + unknown), 1n], [BigInt(n + unknown + loose), 1n]], sum: pair('sum'), mean: pair('mean'), middle: pair('middle') };
  }
  /* The figures of one column under what has been said, and what an ordinary spreadsheet says: one that skips what is no number
     (999 is one for it), and one that counts every such place as zero. */
  function figure(A, c) {
    const b = baseOf(A, c), N = A.table.rows, codes = A.table.cols[c].codes, fixed = [], unsure = [], only = [], out = { cannot: 0, yet: 0, ended: 0 }, by = { value: 0, zero: 0, cancelled: 0, unknown: 0, unsure: 0 }; let unknown = 0;
    for (const g of A.groups) for (const p of g.parts) if (p.f.c === c) { const n = p.rows.length, k = g.kind, v = p.f.unit; if (k in out) { out[k] += n; continue; } by[k] += n; if (k === 'zero' || k === 'cancelled') fixed.push([0n, n]); else if (p.f.limits) { const many = new Map(); for (const r of p.rows) many.set(codes[r], (many.get(codes[r]) || 0) + 1); for (const [i, m] of many) { const { less, x } = p.f.limits.get(i); if (k === 'unsure') unsure.push({ n: m, can: [0n, b.unit(x)] }); else only.push([less, b.unit(x), m, i]); } } else if (k === 'unknown' || (k === 'value' && v === undefined)) unknown += n; else if (k === 'value') fixed.push([v, n]); else unsure.push({ n, can: v === undefined ? [0n] : [0n, v] }); }
    const all = [...(b.vals.length ? [b.vals[0], b.vals[b.vals.length - 1]] : []), ...fixed.map((x) => x[0]), ...only.filter((x) => !x[0]).map((x) => x[1])], own = all.length ? [all.reduce((x, y) => (y < x ? y : x)), all.reduce((x, y) => (y > x ? y : x))] : [null, null], set = A.bounds.get(c) || {}, lo = set.lo ?? own[0], hi = set.hi ?? own[1], crossed = lo !== null && hi !== null && lo > hi, least = (x) => [set.lo ?? null, lo !== null && lo < 0n ? lo : null, 0n].find((v) => v !== null && v < x) ?? x, between = only.map(([less, x, n]) => (less ? [least(x), x, n] : [x, hi > x ? hi : x, n]));      // <0.05 is anything from 0 to 0.05
    const sums = (l) => (A.cols[c].year ? { ...l, sum: null } : l);                          // the sum of years says nothing
    const seen = A.cols[c].forms.filter((f) => f.unit !== undefined).map((f) => [f.unit, f.n]).concat(b.named), numbers = b.n + seen.reduce((s, x) => s + x[1], 0);
    return { c, k: b.k, rows: N, known: b.n + fixed.reduce((s, x) => s + x[1], 0), unknown, limited: only.reduce((s, x) => s + x[2], 0), limit: only.length ? { text: A.table.cols[c].texts[only[0][3]], from: between[0][0], to: between[0][1], more: only.length > 1 } : null, over: only.some((x) => !x[0]), unsure: by.unsure, by, out, lo, hi, own, set: (set.lo ?? set.hi ?? null) !== null, crossed, ...sums(limits({ base: b, fixed, unknown, lo: crossed ? hi : lo, hi: crossed ? lo : hi, between, unsure })), sheet: { skip: sums(limits({ base: b, fixed: seen })), zero: sums(limits({ base: b, fixed: [...seen, [0n, N - numbers]] })) } };
  }
  /* Between which bounds may the unknown ones of a column lie? As written; an empty field means: as in the column. Gives back
     what is wrong with it, or nothing. */
  function setBounds(A, c, lo, hi) {
    const b = baseOf(A, c), read = (s, up) => { if (blank(s)) return null; const x = numberOf(s, A.cols[c].mark); if (!x) return undefined; if (x.k <= b.k) return b.unit(x); const v = BigInt(x.m), d = pow(x.k - b.k), q = v / d; return v % d === 0n || up !== v > 0n ? q : up ? q + 1n : q - 1n; }, own = figure(A, c).own, [x, y] = [read(lo, false), read(hi, true)];
    if (x === undefined || y === undefined) return 'This is no number.'; const [p, q] = [x ?? own[0], y ?? own[1]]; if (p !== null && q !== null && p > q) return 'The first one has to be the smaller.'; A.bounds.set(c, { lo: x === own[0] ? null : x, hi: y === own[1] ? null : y }); return '';
  }
  const more = (a, b) => a[0] * b[1] > b[0] * a[1], minus = (a, b) => [a[0] * b[1] - b[0] * a[1], a[1] * b[1]], same = (a, b) => a[0] * b[1] === b[0] * a[1];
  /* How wrong is a figure if the true one lies between these limits? least and most, and on which side. */
  function mistake(s, [a, b]) { if (more(s, b)) return { side: 'high', least: minus(s, b), most: minus(s, a) }; if (more(a, s)) return { side: 'low', least: minus(a, s), most: minus(b, s) }; const [x, y] = [minus(s, a), minus(b, s)]; return { side: same(a, b) ? 'right' : 'inside', least: [0n, 1n], most: more(x, y) ? x : y }; }
  /* A figure in letters. side -1 rounds down and 1 rounds up, so that written limits never promise more than the exact ones. */
  function say([a, b], k, digits, mark = '.', side = 0) {
    const den = b * pow(k), num = a * pow(digits), neg = num < 0n; let q = num / den; const r = num % den; if (r) { const half = (neg ? -r : r) * 2n >= den; if (side < 0 ? neg : side > 0 ? !neg : half) q += neg ? -1n : 1n; }
    const s = (q < 0n ? -q : q).toString().padStart(digits + 1, '0'), whole = digits ? s.slice(0, -digits) : s, part = digits ? s.slice(-digits) : ''; return (q < 0n ? '\u2212' : '') + (whole.length > 4 ? whole.replace(/\B(?=(?:\d{3})+$)/g, '\u202f') : whole) + (part ? mark + part : '');
  }

  /* ==== 4 saying it and giving it back =========================================================================== */

  /* Sentences are lists: plain words, { name } for a column and { said } for what stands in a cell. The page shows them each
     in its own way; plain() makes a line of text. */
  const plain = (p) => [].concat(p).flat(9).map((x) => (typeof x === 'object' ? x.name ?? (/^[-\u2212]?\d[\d.,:/T%-]*$/.test(x.said) ? x.said : `\u201c${x.said}\u201d`) : x)).join(''), listed = (l, last = ' and ') => l.flatMap((x, i) => (i ? [i === l.length - 1 ? last : ', ', x] : [x])), many = (n) => say([BigInt(n), 1n], 0, 0), rowsOf = (n) => (n === 1 ? 'one row' : many(n) + ' rows');
  const short = (s) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > 40 ? t.slice(0, 38) + '\u2026' : t; }, name = (A, c) => ({ name: A.short[c] }), cell = (A, c, i) => ({ said: short(A.table.cols[c].texts[i]) });
  /* A survey asks "How content are you with ... [price]" and "How content are you with ... [speed]". Names that would look alike when they are cut keep their end as well, and if that is not enough, all of it. */
  function shortNames(names) { const cut = (l, f) => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); return l.map((x, i) => (n.get(x) > 1 ? f(names[i]) : x)); }; return cut(cut(names.map(short), (s) => (s.length > 40 ? s.slice(0, 17).replace(/\s\S*$/, '') + ' \u2026 ' + s.slice(-25).replace(/^\S*\s/, '') : s)), (s) => s); }
  function when(A, r) {                                               // "Status is open"
    if (r.by < 0) return r.op === 'from' ? [`the row is ${many(A.table.no[r.row])} or later`] : [`the row is ${many(A.table.no[r.row])} or earlier`]; const B = name(A, r.by), v = () => cell(A, r.by, r.values[0]), date = A.cols[r.by].type === 'date';
    return { is: () => [B, ' is ', v()], in: () => [B, ' is ', ...listed(r.values.slice(0, 5).map((i) => cell(A, r.by, i)), ' or '), r.values.length > 5 ? ' or another of ' + r.values.length : ''], not: () => [B, ' is not ', v()], empty: () => [B, ' is empty'], filled: () => [B, ' is filled'], from: () => [B, ' is ', v(), date ? ' or later' : ' or more'], upto: () => [B, ' is ', v(), date ? ' or earlier' : ' or less'] }[r.op]();
  }
  function unless(A, r) {                                             // and "although Status is not open"
    if (r.by < 0) return ['']; const B = name(A, r.by), v = () => cell(A, r.by, r.values[0]), date = A.cols[r.by].type === 'date'; return [', although ', B, { is: () => [' is not ', v()], in: () => [' is something else'], not: () => [' is ', v()], empty: () => [' is filled'], filled: () => [' is empty'], from: () => [date ? ' is before ' : ' is less than ', v()], upto: () => [date ? ' is after ' : ' is more than ', v()] }[r.op]()];
  }
  const looks = (f) => (f.key === 'empty' ? ['empty'] : f.key === 'zero' ? ['0'] : [{ said: short(f.text) }]);
  /* What was found, without a word about what it means. */
  function statement(A, g) {
    const p = g.parts, f = p[0].f, r = g.rule, is = p.length > 1 ? ' are ' : ' is ', n = p[0].rows.length, even = p.every((x) => x.rows.length === n), some = (l) => (l.length > 9 ? [...l.slice(0, 8).flatMap((x, i) => (i ? [', ', x] : [x])), ` and ${many(l.length - 8)} others`] : listed(l)), names = some(p.map((x) => (even ? name(A, x.f.c) : [name(A, x.f.c), ` (${rowsOf(x.rows.length)})`]))), T = A.table;
    if (f.key === 'named') return [name(A, f.c), ' is called ', NAMES[g.first[0]], ` in ${rowsOf(n)}.`]; if (f.key === 'text' || f.key === 'limit') return [names, f.key === 'text' ? ' holds words instead of a number in ' : ' is known only by a limit in ', rowsOf(n), ': ', ...listed(f.codes.slice(0, 3).map((i) => cell(A, f.c, i)), f.codes.length > 3 ? ', ' : ' and '), f.codes.length > 3 ? ' and others.' : '.'];
    if (p[0].wrong) { const b = p[0].wrong, l = [...p[0].rows].slice(0, 5).map((i) => many(T.no[i])); return [names, ` is 0 in ${rowsOf(n)}, although `, name(A, b.a), b.op < 0 ? ' minus ' : ' and ', name(A, b.b), b.op < 0 ? ' is not: row ' : ' together are not: row ', l.join(', '), n > l.length ? ' and others.' : '.']; }
    if (g.scattered) return ['Here and there a place is empty: ', ...some(p.map((x) => [name(A, x.f.c), ` (${many(x.rows.length)})`])), '.']; if (g.balance) { const both = [name(A, g.balance.a), ' and ', name(A, g.balance.b)]; return p[0].as === 'zero' ? [names, ' is 0 in ', rowsOf(n), ', and ', ...both, ' are 0 there as well.'] : [names, ' is 0 in ', rowsOf(n), ' although something stands in ', ...both, '.']; }
    if (r && r.where && !g.loose) { const all = !g.rest && !p[0].later && p.every((x) => x.f.rules.some((q) => nameOf(q) === nameOf(r) && q.where && q.only && !q.b && !q.c)), there = r.by < 0 ? (r.op === 'from' ? [`from row ${many(T.no[r.row])} on`] : [`up to row ${many(T.no[r.row])}`]) : null; if (p[0].later) return [names, is, ...looks(f), !even ? ' in more rows' : n === 1 ? ' in one more row' : ` in ${many(n)} more rows`, ...(there ? [', ', ...there] : [' where ', ...when(A, r)]), '.']; return [names, is, ...looks(f), ...(there ? [all ? ' exactly ' : ' ', ...there] : [all ? ' exactly where ' : ' where ', ...when(A, r)]), even ? ` (${rowsOf(n)}).` : '.']; }
    if (g.rest) { const w = A.groups.flatMap((x) => x.parts).filter((x) => x.f === f && x.rule && !x.rest); return [names, is, ...looks(f), n === 1 ? ' in one more row' : ` in ${many(n)} more rows`, ...(w.length === 1 ? unless(A, w[0].rule) : []), '.']; }
    if (n === T.rows && even) return [names, is, ...looks(f), ' in every row.'];
    if (g.together) return [names, is, ...looks(f), ' together in ', p.some((x) => x.f.rows.length > n) ? (n === 1 ? 'one more row' : many(n) + ' more rows') : rowsOf(n), ...(r ? [', and in all of them ', ...when(A, r)] : []), '.']; if (p.length > 1) return [...(f.key === 'empty' ? ['There are empty places in '] : [...looks(f), ' stands in ']), ...some(p.map((x) => [name(A, x.f.c), ` (${many(x.rows.length)})`])), '.'];
    return [names, is, ...looks(f), ` in ${rowsOf(n)}`, ...(r ? [r.c ? `, and in ${many(r.a)} of them ` : ', and in all of them ', ...when(A, r)] : []), '.'];
  }
  /* Why it is suspected, or why the table does not say it by itself. */
  function reason(A, g) {
    if (g.balance) { const b = g.balance; return [name(A, b.a), b.op < 0 ? ' minus ' : ' and ', name(A, b.b), b.op < 0 ? ' gives ' : ' together give ', name(A, b.c), b.off ? ` in all but ${b.off === 1 ? 'one row' : b.off + ' rows'}.` : ' in every row.']; }
    const f = g.parts[0].f, w = f.why, s = (x) => ({ said: short(String(x)) }), dates = A.cols[f.c].type === 'date', from = () => [s(w.up ? w.end : w.edge), ' to ', s(w.up ? w.edge : w.end), ...(w.with.length ? [', leaving out ', ...listed(w.with.map(s))] : []), '.'], b = g.parts[0].wrong; if (b) return [name(A, b.a), b.op < 0 ? ' minus ' : ' and ', name(A, b.b), b.op < 0 ? ' gives ' : ' together give ', name(A, b.c), ' in nearly every row. Perhaps this is a mistake.']; switch (w.how) {
      case 'far': return [w.close ? 'It stands apart from the others. They go from ' : 'It lies far from all the others. They go from ', ...from()]; case 'sign': return w.with.length ? ['Below zero there ', w.with.length > 1 ? 'are' : 'is', ' only ', ...listed(w.with.map(s)), ' beside it.'] : ['Nothing else in this column is below zero.']; case 'hole': return ['Nothing comes between ', s(w.edge), ' and ', s(w.near), '. The others go from ', ...from()]; case 'limit': return ['How much it is, was not measured. It counts as anything on that side of the limit.'];
      case 'many': return f.key === 'zero' ? [`Zero stands ${many(w.n)} times. ` + (w.near ? `No small value beside it stands more than ${w.near === 1 ? 'once' : many(w.near) + ' times'}.` : '')] : [`It stands ${many(w.n)} times. The values next to it stand ${w.near ? 'at most ' + (w.near === 1 ? 'once' : many(w.near) + ' times') : 'nowhere'}.`];
      case 'below': return ['Nothing comes between it and ', s(w.edge), ', the next larger value', ...(w.with?.length ? [', leaving out ', ...listed(w.with.map(s))] : []), '.']; case 'twice': return [s(f.text), ' can mean two things: not available, or not applicable.']; case 'program': return ['Programs write this when they have nothing to write.']; case 'failed': return ['This is a calculation that failed.']; case 'mark': return ['The sign does not say why.'];
      case 'word': return [`It is a word in a column of ${dates ? 'dates' : 'numbers'}, and it comes again and again.`]; case 'text': return ['Nobody can add them up. They count as not recorded.']; case 'try': return ['It looks as if someone only tried something out.']; case 'same': return ['It looks like a filler: one sign again and again, or figures in a row.']; case 'lack': return ['The word says that nothing is there. It does not say why.']; case 'none': return ['The word can mean zero, or only that nothing was entered.'];
      case 'repeat': return [`It stands ${many(w.n)} times, and nearly all the others are different.`]; case 'never': return ['No calendar has this day. Programs write it when they have no date.']; case 'said': return ['The table says so itself.']; case 'tick': return ['The column holds only ', s(w.text), ' or nothing. An empty place may simply mean no.']; case 'zero': return ['A zero is taken as it is written, unless you say something else.']; default: return [];
    }
  }
  /* What it could be, and what speaks for it. A proposal, never an answer. */
  function because(A, g) {
    const h = g.hint; if (!h) return []; const B = h.by >= 0 ? name(A, h.by) : null, d = A.cols[g.parts[0].f.c].type === 'date'; switch (h.how) {
      case 'no': return [B, ' says ', { said: h.said }, h.kind === 'yet' ? '. Perhaps it has not come yet.' : '. Then there may be nothing to write.']; case 'open': return [B, ' says ', { said: h.said }, '. Perhaps it has not come yet.']; case 'over': return [B, ' says ', { said: h.said }, '. Perhaps it is over.']; case 'lost': return [B, ' says ', { said: h.said }, '. Perhaps nobody could look then.']; case 'other': return ['Where this is empty, ', B, ' is filled. Perhaps only one of them can be.'];
      case 'late': return ['These are the latest ones. Perhaps it has not come yet.']; case 'early': return ['These are the first ones. Perhaps nobody wrote it down then.']; case 'rest': return ['The rule does not explain these. Perhaps they were forgotten.']; case 'far': case 'sign': case 'hole': case 'many': case 'repeat': case 'never': case 'try': case 'same': case 'lack': return h.kind === 'yet' ? ['Perhaps it stands for a day that has not come.'] : ['Perhaps it stands for something that was not recorded.']; default: return [];
    }
  }
  /* The answers, in the words of the column. */
  function option(A, g, kind) {
    const f = g.parts[0].f, number = A.cols[f.c].type === 'number', several = g.parts.length > 1; return { cannot: ['There can be none here.'], yet: ['It has not come yet.'], unknown: [f.key === 'limit' ? 'It is there, and only its limit is known.' : 'There is one, and it was not recorded.'], zero: [number ? 'Someone looked, and it is zero.' : 'Someone looked, and there is none.'], cancelled: ['There was something on both sides, and together it is zero.'], ended: ['It was here, and it is over.'], value: [...(f.key === 'zero' || several ? [several ? 'These are real values.' : 'It is a real value.'] : [{ said: short(f.text) }, ' is a real value.'])], unsure: ['I do not know.'] }[kind];
  }
  const optionsOf = (A, g) => { const f = g.parts[0].f, number = A.cols[f.c].type === 'number', first = g.hint ? [g.hint.kind] : []; return [...new Set([...first, 'cannot', 'yet', 'unknown', 'zero', ...(number ? ['cancelled'] : []), 'ended', ...(['empty', 'zero', 'text', 'limit'].includes(f.key) ? [] : ['value']), 'unsure'])]; };

  /* How a figure is written: a count is whole, a sum has as many places as the values, a mean at least two. A middle is a value
     of the column or lies half way between two, so one place more is always enough. Where values have more than four places
     (0.333333333333), six figures are shown; limits are rounded outwards all the same. */
  const digits = (F, what, v) => (what === 'count' ? 0 : F.k > 4 ? Math.max(2, Math.min(F.k, 5 - Math.floor(Math.log10(Math.abs(Number(v[0]) / Number(v[1])) / 10 ** F.k || 1)))) : what === 'sum' ? F.k : what === 'middle' ? ((v[0] * (v[1] === 2n ? 1n : 2n)) % 2n ? F.k + 1 : F.k) : F.k < 2 ? (Math.abs(Number(v[0]) / Number(v[1])) / 10 ** F.k >= 1e5 ? F.k : 2) : F.k);
  const told = (A, F, what, v, side = 0) => say(v, what === 'count' ? 0 : F.k, digits(F, what, v), A.mark, side), unit = (A, F, v) => { const s = say([v, 1n], F.k, F.k, A.mark); return s.includes(A.mark) ? s.replace(new RegExp(`\\${A.mark}?0+$`), '') : s; };
  /* The sentences for a report: what is missing and why, and what the figures are. */
  function report(A) {
    const out = [], where = (g) => (g.rule && g.rule.where && g.rule.by >= 0 ? [' (', ...when(A, g.rule), ')'] : []);
    for (const g of A.groups) {
      const f0 = g.parts[0].f, even = g.parts.every((p) => p.rows.length === g.parts[0].rows.length); if (g.kind === 'value' || (f0.key === 'zero' && g.from === 'table' && g.kind === 'zero')) continue;
      for (const ps of even ? [g.parts] : g.parts.map((p) => [p])) {
        const n = ps[0].rows.length, f = ps[0].f, number = ps.every((p) => A.cols[p.f.c].type === 'number'), names = listed(ps.map((p) => name(A, p.f.c))), no = listed(ps.map((p) => ['no ', name(A, p.f.c)])), it = ps.length > 1 ? 'they were' : 'it was', have = n === 1 ? 'one has ' : many(n) + ' have ', as = n === 1 ? 'one' : many(n), sign = ['empty', 'zero', 'named'].includes(f.key) ? [] : [' (', ...looks(f), f.codes.length > 1 && (f.key === 'text' || f.key === 'limit') ? ' and others' : '', ')'], B = g.balance, some = g.kind === 'unknown' && f.key;
        if (some === 'text' || some === 'limit') { out.push(some === 'text' ? [n === 1 ? 'one holds' : many(n) + ' hold', ' words instead of a number for ', names, sign, ', counted as not recorded.'] : [have, 'only a limit for ', names, sign, ', counted as anything on that side of it.']); continue; }
        out.push([...{ cannot: [have, no, sign, ' because there can be none', where(g)], yet: [have, no, ' yet', sign, where(g)], unknown: [have, no, sign, ` because ${it} not recorded`, where(g)], zero: number ? [names, ` ${ps.length > 1 ? 'are' : 'is'} zero in ${as}`, sign] : [have, 'really ', no, sign], cancelled: [names, ` is zero in ${as} because `, ...(B ? [name(A, B.a), ' and ', name(A, B.b)] : ['two things']), ' cancelled each other'], ended: [have, no, ' any more', sign, ` because ${ps.length > 1 ? 'they have' : 'it has'} ended`, where(g)], unsure: sign.length || f.key === 'zero' ? [names, ps.length > 1 ? ' are ' : ' is ', ...looks(f), ` in ${as}, and it is not known what that means`] : [have, no, ', and it is not known why'] }[g.kind], '.']);
      }
    }
    if (out.length) out[0] = [`Of ${many(A.table.rows)} rows, `, ...out[0]];
    for (const col of A.cols) if (col.type === 'number' && !col.label && A.groups.some((g) => (g.open || g.from !== 'table' || g.kind !== 'zero') && g.parts.some((p) => p.f.c === col.c))) {
      const F = figure(A, col.c), C = name(A, col.c), so = F.out.yet ? 'So far the' : 'The'; if (!F.mean) continue; const t = (what, i, side) => told(A, F, what, F[what][i], side);
      out.push(same(...F.mean) ? [`${so} mean of `, C, ` is ${t('mean', 0)}${F.sum ? ` and the sum ${t('sum', 0)}` : ''}, taken over ${t('count', 0)}.`] : [`${so} mean of `, C, ` lies between ${t('mean', 0, -1)} and ${t('mean', 1, 1)}${F.sum ? ` and the sum between ${t('sum', 0, -1)} and ${t('sum', 1, 1)}` : ''}`, F.unknown || F.unsure ? `, if what is not known lies between ${unit(A, F, F.lo)} and ${unit(A, F, F.hi)}` : '', '.']);
    }
    return out.map((x) => { const t = plain(x); return t[0].toUpperCase() + t.slice(1); });
  }

  /* The table as it was, and beside every column with nothings a column that names them. That column has no empty place. */
  function named(A) {
    const T = A.table, out = [], used = new Set(T.cols.map((k) => k.name)); for (const k of T.cols) { const c = T.cols.indexOf(k), col = A.cols[c]; out.push({ name: k.name, col, cell: (r) => k.texts[k.codes[r]] }); if (!col.forms.length) continue; let as = k.name + ': kind', i = 2; while (used.has(as)) as = `${k.name}: kind ${i++}`; used.add(as); out.push({ name: as, col: null, cell: (r) => NAMES[KINDS[A.marks[c][r]]] }); } return { rows: T.rows, cols: out };
  }
  function toText(t, sep = ',') { const others = t.cols.length === 1 ? /[,;|\t]/ : sep === '\t' ? /\t/ : /[;|\t]/, q = (s) => (s.includes(sep) || others.test(s) || s.includes('"') || /[\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s), lines = [t.cols.map((c) => q(c.name)).join(sep)]; for (let r = 0; r < t.rows; r++) lines.push(t.cols.map((c) => q(c.cell(r))).join(sep)); return lines.join('\r\n') + '\r\n'; }
  const separatorFor = (A) => (A.table.sep && A.table.sep !== '\t' ? A.table.sep : A.mark === ',' ? ';' : ',');

  /* The same as a workbook, so that a spreadsheet in another language does not take 12.5 for the 12th of May. Numbers become
     numbers and dates become dates; everything else stays text. */
  let sums = null; const crc = (b, c = 0) => { if (!sums) { sums = new Uint32Array(256); for (let i = 0; i < 256; i++) { let x = i; for (let k = 0; k < 8; k++) x = x & 1 ? 0xEDB88320 ^ (x >>> 1) : x >>> 1; sums[i] = x >>> 0; } } c = ~c; for (let i = 0; i < b.length; i++) c = sums[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  async function zip(parts) {
    const text = new TextEncoder(), out = [], list = []; let at = 0; for (const [n, pieces] of parts) {
      const name = text.encode(n), raw = pieces.map((p) => text.encode(p)), size = raw.reduce((s, p) => s + p.length, 0), sum = raw.reduce((c, p) => crc(p, c), 0), packed = new Uint8Array(await new Response(new Blob(raw).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      const h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)); [[0, 0x04034b50], [14, sum], [18, packed.length], [22, size]].forEach(([p, v]) => h.setUint32(p, v, true)); [[4, 20], [6, 0x800], [8, 8], [12, 33], [26, name.length]].forEach(([p, v]) => h.setUint16(p, v, true)); [[0, 0x02014b50], [16, sum], [20, packed.length], [24, size], [42, at]].forEach(([p, v]) => d.setUint32(p, v, true)); [[4, 20], [6, 20], [8, 0x800], [10, 8], [14, 33], [28, name.length]].forEach(([p, v]) => d.setUint16(p, v, true));
      out.push(new Uint8Array(h.buffer), name, packed); list.push(new Uint8Array(d.buffer), name); at += 30 + name.length + packed.length;
    }
    const size = list.reduce((s, p) => s + p.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, parts.length, true); e.setUint16(10, parts.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Uint8Array(await new Blob([...out, ...list, new Uint8Array(e.buffer)]).arrayBuffer());
  }
  async function toXlsx(t, A) {
    const X = 'http:' + '//schemas.openxmlformats.org/', MAIN = X + 'spreadsheetml/2006/main', OFFICE = X + 'officeDocument/2006/relationships', PACK = X + 'package/2006/', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';      // names of the format, not addresses: nothing is asked for there
    const safe = (s) => s.replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_').replace(/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, (c) => `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r\n?/g, '\n'), inline = (s) => `t="inlineStr"><is><t xml:space="preserve">${safe(s)}</t></is></c>`;
    /* 03/04/2024 stays text unless another date of the column shows whether the day or the month comes first; so do dates with two figures for the year, and times with a zone */
    const certain = (col, s) => /^\s*(?:\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?|\d{1,2}\.\d{1,2}\.\d{4})\s*$/.test(s) || (col.sure && /^\s*\d{1,2}([-/])\d{1,2}\1\d{4}\s*$/.test(s));
    const cellOf = (col, s) => {
      if (s === '') return null; if (s.length > 32767) fail('One of the cells holds more letters than a workbook can take. Save the table as CSV.'); if (col && col.type === 'number' && col.as !== 'code' && /^\s*[-\u2212]?[\d.,]+(?:e[-+]?\d{1,3})?\s*%?\s*$/i.test(s)) { const x = numberOf(s, col.mark), hundredth = s.includes('%'); if (x) { if (hundredth) x.k += 2; const neg = x.m[0] === '-', m = neg ? x.m.slice(1) : x.m, full = m.padStart(x.k + 1, '0'); return `${hundredth ? ' s="3"' : ''}><v>${neg ? '-' : ''}${x.k ? full.slice(0, -x.k) + '.' + full.slice(-x.k) : full}</v></c>`; } }
      if (col && col.type === 'date') { if (s.trim() === '1900-01-00') return ' s="1"><v>0</v></c>'; const d = certain(col, s) ? dateOf(s, col.order) : null, n = d === null || d === NEVER ? 0 : Math.round((d + 25569) * 86400) / 86400; if (n >= 61) return ` s="${n % 1 ? 2 : 1}"><v>${n}</v></c>`; if (n >= 2) return ` s="1"><v>${Math.floor(n) - 1}</v></c>`; if (/^[1-9]\d{0,14}$/.test(s)) return `><v>${s}</v></c>`; } return ' ' + inline(s);
    };
    if (t.rows > 1048575 || t.cols.length > 16384) fail('This table is larger than a workbook can be. Save it as CSV.');
    const rows = [], line = (r, cells) => `<row r="${r}">${cells.map((x, c) => (x === null ? '' : `<c r="${letter(c)}${r}"${x}`)).join('')}</row>`, kept = t.cols.map(() => new Map());
    const wide = (c) => { let w = Math.max(8, c.name.length); for (let r = 0; r < t.rows && r < 500; r++) w = Math.max(w, c.cell(r).length); return Math.min(50, w) + 2; };      // without a width a spreadsheet shows ######## for a date
    let piece = HEAD + `<worksheet xmlns="${MAIN}"><cols>${t.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${wide(c)}" customWidth="1"/>`).join('')}</cols><sheetData>` + line(1, t.cols.map((c) => ' ' + inline(c.name)));
    for (let r = 0; r < t.rows; r++) { piece += line(r + 2, t.cols.map((c, i) => { const s = c.cell(r), k = kept[i]; let x = k.get(s); if (x === undefined) { x = cellOf(c.col, s); if (k.size < 50000) k.set(s, x); } return x; })); if (piece.length > 500000) { rows.push(piece); piece = ''; } } rows.push(piece + '</sheetData></worksheet>');
    return zip([['[Content_Types].xml', [HEAD + `<Types xmlns="${PACK}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`]],
      ['_rels/.rels', [HEAD + `<Relationships xmlns="${PACK}relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`]], ['xl/workbook.xml', [HEAD + `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="Table" sheetId="1" r:id="rId1"/></sheets></workbook>`]],
      ['xl/_rels/workbook.xml.rels', [HEAD + `<Relationships xmlns="${PACK}relationships"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`]],
      ['xl/styles.xml', [HEAD + `<styleSheet xmlns="${MAIN}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`]], ['xl/worksheets/sheet1.xml', rows]]);
  }
  return { KINDS, NAMES, open, fromText, fromXlsx, analyse, answer, split, figure, setBounds, mistake, say, statement, reason, because, option, optionsOf, against, report, named, toText, toXlsx, separatorFor, plain, when, told, unit, many,
    decode, scan, guess, unzip, numberOf, dateOf, markOf, signOf, tidy, blank, standsOut, look, rulesOf, holds, chance, conditions, limits, baseFrom, middleOf, packed, NEVER, WORDS };
});
