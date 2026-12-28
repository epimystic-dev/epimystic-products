/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Novel: shows where a text says something new.
 *
 * What is new in a text is not a rare word. It is that words stand together which did not stand together before. So every
 * sentence is taken as a web of relations: every two of its words that stand near each other, in their order. Then what was
 * read before is searched for places that already held a real part of this web. What no earlier place held is new.
 *
 *   word       the smallest part. In writings without spaces (Chinese, Japanese, Thai) each sign counts as a word
 *   relation   two words of one sentence that stand near each other, in this order. Words that stand everywhere count little;
 *              all others count the same, however rare they are
 *   place      an earlier sentence, or two that follow each other, which holds at least a fifth of the relations
 *   new        the share of the relations of a sentence that no place holds
 *   marked     in a sentence that was said before in part: every word that does not stand in the place it leads to as it stands
 *              here, and every place where words were left out. No difference, however small, stands unmarked
 *   gone       the sentences of an earlier text that this one says no more
 *   foreseen   beside it, the plain measure: how well could each word have been foreseen from the three before it, by
 *              someone who knows nothing but what was read so far?
 *   repeated   every passage that stands word for word earlier, of any length, found with a sorted list of all endings
 *
 * Nothing is known in advance: no list of words, no grammar, no trained model. Everything is counted from the text itself and
 * from the earlier texts someone lays beside it. What comes later never changes how much of a sentence before it is new; only
 * where sentences end and which lines are headings is judged from the whole.
 *
 * Nothing is imported. It was worked out from Epimystic's own principles. tests/test.js checks the central claims in a
 * second, plainer way. In the page this same file runs once more as a worker, so that the page stays free (see the end).
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Novel = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---- words --------------------------------------------------------------------------------- */

  const SIGN = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}';
  const LETTER = `(?:(?![${SIGN}])[\\p{L}\\p{M}\\p{N}\\u00ad\\u200c\\u200d])`;
  /* Signs that say something count as words too, for a grade A+ is not A-, and >= 500 is not <= 500. Passed over are only stops,
     commas, colons, question and exclamation marks, quotation marks, brackets, hyphens and dashes. */
  const ANY = '[\\p{L}\\p{M}\\p{N})]', GAP = '[ \\t\\u00a0]?', LINE = `(?:${GAP}|[ \\t]*\\n[ \\t>]*)`, OPEN = '(?!<[^\\s<>]+>|>(?<=<[^\\s<>]+>))', TELLS = [      // OPEN: < and > that only enclose a word are brackets
    '(?![<>=+|~\\u2500-\\u259f])[\\p{Sm}\\p{Sc}\\p{So}](?:[\\ufe0e\\ufe0f\\u{1f3fb}-\\u{1f3ff}]|\\u200d\\p{So})*', '[%\\uff05\\u2030\\u2031\\u00a7]',      // money, arithmetic, arrows, ticks, pictures such as a thumb; percent
    `(?:(?<=${ANY}${GAP})|(?<=${ANY}${LINE})(?![<>]))${OPEN}(?=[-+*/<>=!&|^~]*[<>=&+])[-+*/<>=!&|^~]{1,3}(?=${LINE}[-+\\u2212]?[\\p{L}\\p{N}\\p{Sc}(])`,      // between two things: x < y, a + b, a != b, A & B
    `(?<!\\n[ \\t>]*)${OPEN}[<>]=?(?=${GAP}[-+\\u2212]?[\\p{N}\\p{Sc}])`,                       // before a number, but not where > only marks a quoted line
    '(?<=[\\p{L}\\p{N}])\\+{1,2}|(?<=(?<![\\p{L}\\p{N}])\\p{Lu}\\p{L}?)[-\\u2212](?=[\\s.,;:)\\]]|$)',      // A+, C++, A-; but not the hyphen of a longer word that goes on elsewhere
    '(?<![\\p{L}\\p{N}])(?:[-+\\u2212\\u2013](?=\\p{N})|(?<!\\p{N}[ \\u00a0])[-\\u2013](?=[ \\u00a0]\\p{N}))', '\\((?=\\p{Sc}?\\p{N}[\\p{N}.,]*\\))',      // -5 and - 5; (420) is a loss
    `(?<=[\\p{L}\\p{N}]${LINE})/(?=${LINE}[\\p{L}\\p{N}])`, '@(?=[\\p{L}\\p{N}])', '#(?=[\\p{L}\\p{N}])|(?<=\\p{L})#', '(?<=[\\p{L}\\p{N})])\\^(?=[-+]?[\\p{L}\\p{N}(])', `(?<=\\p{N}${LINE})\\*(?=${LINE}\\p{N})`, `(?<!~)~(?=${GAP}\\p{N})`].join('|');      // 1/2, a@b, #3, C#, 10^6, 2 * 3, ~5
  const WORD = new RegExp(`[${SIGN}]\\p{M}*|\\p{N}+(?:[.,:]\\p{N}+)+|${LETTER}+(?:['’]${LETTER}+)*|${TELLS}`, 'gu'), HIDDEN = /[\u00ad\u200b-\u200d\ufe0e\ufe0f]/g, LOOKS = /[\ufb00-\ufdff\ufe70-\ufefc\uff01-\uff5e]+/g;      // letters joined in print, and the wide ones of Japanese fonts, are the same letters
  const plain = (w) => w.toLowerCase().replace(LOOKS, (x) => x.normalize('NFKC')).normalize('NFC').replace(HIDDEN, '').replace(/’/g, "'").replace(/[\u2212\u2013]/g, '-');
  /* Every word with the place where it stands. */
  function words(text, each) { for (const m of text.matchAll(WORD)) { const w = plain(m[0]); if (w) each(w, m.index, m.index + m[0].length); } }
  const wordsOf = (t) => { const l = []; words(t, (w) => l.push(w)); return l; };

  /* promise, promised, promises: the same beginning. This counts only where the rest of a sentence already agrees, and it only
     makes the share that is new smaller: such a word is still shown as different, for without begins like with. A number has no
     other forms: 1000 is not 10000. */
  const lettersOf = (w) => { if (/\p{N}/u.test(w)) return [w]; const d = w.normalize('NFD'); return [...(/^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}']+$/u.test(d) ? d.replace(/\p{M}/gu, '') : w)]; };
  function alike(a, b) { let c = 0; const s = Math.min(a.length, b.length), l = Math.max(a.length, b.length); while (c < s && a[c] === b[c]) c++; return c >= 4 && (c >= .6 * l || (c >= s - 1 && l - s <= 3) || (c === s && l <= 2.5 * s)); }

  /* ---- from a text to its parts ---------------------------------------------------------------- */

  const tidy = (t) => String(t).replace(/^\ufeff/, '').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/\u0000/g, '');
  const ENDS = /([.!?\u2026\u061f\u06d4]+|[\u3002\uff01\uff1f\uff61\u0964\u0965\u104b\u1362]+)(?:["'\u201d\u2019\u00bb\u203a)\]\u300d\u300f\u300b\uff09*_]|[\u201c\u2018\u00ab\u2039](?=\s|$))*/gu;
  const MARK = /^\s*(?:[-*+\u2022\u2013\u2014\u00b7\u2023\u2043\u2219\u25aa\u25ab\u25b8\u25ba\u25cb\u25cf\u25e6\u27a2\u27a4\ue000-\uf8ff]|\(?\p{N}{1,3}[.)]|\(?\p{L}\))\s+/u, FENCE = /^\s*(?:```|~~~)/, QUOTED = /^(?:[ \t]{0,3}>)+[ \t]?/, SOLID = new RegExp(`[${SIGN}]`, 'u');
  const LONGEST = 90;                                                   // words in a sentence; a longer one is cut where it pauses

  /* Gives { text, blocks: [{ a, b, kind: head | text | line | code, level, quoted }], parts: [[a, b, block], ...] }. A part is a
     sentence, or a line where the text is made of lines. Nothing of the text is changed; only the marks of a heading, of a
     quoted line and of program text stand in no block. */
  function cut(raw, short) {
    const text = tidy(raw), blocks = [], parts = [], groups = [], rows = text.split('\n').map((s) => ({ s, q: (QUOTED.exec(s) || [''])[0] })); let at = 0;
    /* > at the beginning marks a line of a letter that is answered. Alone, and before a number, it means larger than. */
    const lines = rows.map(({ s, q }, i) => { if (q && /^\p{N}/u.test(s.slice(q.length)) && ![i - 1, i + 1].some((k) => rows[k] && rows[k].q)) q = ''; const l = { from: at, a: at + q.length, b: at + s.length, s: s.slice(q.length), deep: q.split('>').length - 1, words: /[\p{L}\p{N}]/u.test(s) }; at += s.length + 1; return l; });
    /* The number of a list is no part of what is said. But 15. at the beginning of a line can also be a day: only numbers that go
       up by one from 1 are those of a list. */
    const last = []; for (const l of lines) { const m = MARK.exec(l.s), d = m && /\d+/.exec(m[0]); l.mark = m ? m[0].length : 0; if (d) { const n = +d[0], k = n > 1 ? last.lastIndexOf(n - 1) : last.length; if (k < 0) l.mark = 0; else last[k] = n; } }
    const lastFence = lines.findLastIndex((l) => FENCE.test(l.s)); let open = false; for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; if (FENCE.test(l.s) && (open || i < lastFence)) { open = !open; groups.push([]); continue; } if (open) { groups.push(Object.assign([l], { code: true })); continue; } if (!l.s.trim()) { groups.push([]); continue; }
      const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l.s); if (m && m[2]) { groups.push([l], []); groups[groups.length - 2].head = [l.a + l.s.indexOf(m[2], m[1].length), m[2].length, m[1].length]; continue; }
      if (!groups.length || (i && l.deep !== lines[i - 1].deep)) groups.push([]); groups[groups.length - 1].push(l);
    }
    const full = brokenAt(groups); short ||= shortForms(text); const block = (a, b, kind, level = 0, quoted = 0) => blocks.push({ a, b, kind, level, quoted }) - 1, head = (a, b, level) => parts.push([a, b, block(a, b, 'head', level)]);
    for (const g of groups) {
      if (!g.length) continue; if (g.head) { head(g.head[0], g.head[0] + g.head[1], g.head[2]); continue; } if (g.code) { const [l] = g, k = block(l.from, l.b, 'code'); if (l.words) parts.push([l.from, l.b, k]); continue; }
      if (g.length === 2 && g[0].words && /^\s*(=+|-{3,})\s*$/.test(g[1].s)) { head(g[0].a, g[0].b, g[1].s.includes('=') ? 1 : 2); continue; }
      /* entries that all begin with # or a number stay apart, also after a full line */
      const begins = new Set(g.filter((x, k) => k && !full(g[k - 1], x)).map(sign)), runs = []; g.forEach((x, k) => { if (k && full(g[k - 1], x) && (!x.mark || chance(g, k)) && !(sign(x) && begins.has(sign(x)))) { const r = runs[runs.length - 1]; r.b = x.b; r.many++; } else runs.push({ a: x.a, b: x.b, mark: x.mark, many: 1 }); });
      for (const { a, b, mark, many } of runs) { const k = block(a, b, runs.length > 1 && (many === 1 || mark) ? 'line' : 'text', 0, g[0].deep); sentences(text, a + (mark < b - a ? mark : 0), b, short, (x, y) => parts.push([x, y, k])); }
    }
    if (!blocks.some((b) => b.kind === 'head')) guess(text, blocks);
    return { text, blocks, parts };
  }
  /* Were lines only broken because the page was full? Then one width explains the breaks: each line fits into it, and with the
     first word of the next it would not have. Such lines go on in the middle of a sentence, and now and then a sentence ends in the
     middle of one. The lines of a song do not, or they end where the voice pauses; those of a log or a table begin with a figure
     or a capital. Gives the test for two lines that follow. */
  function brokenAt(groups) {
    const all = [], ends = [], next = (y) => { const t = y.s.trimStart(); return SOLID.test(t[0]) ? 4 : /^\S*/.exec(t)[0].length; }, size = (x) => x.s.trimEnd().length; let solid = 0;
    for (const g of groups) if (!g.code && !g.head) for (let k = 0; k + 1 < g.length; k++) {
      const x = g[k], y = g[k + 1], n = size(x); if (n > 200 || y.mark) continue; if (SOLID.test(y.s.trimStart()[0])) solid++; ends.push([n * .94, 1], [(n + 1 + next(y)) * 1.06, -1]);      // a little play, for letters of different widths
      all.push({ n, to: (n + 1 + next(y)) * 1.06, on: /^\s*["'\u201c\u201e(]*[\p{Ll}\p{Lo}]/u.test(y.s), rests: /[.,;:!?\u2026\u2013\u2014\u3001\u3002\uff0c\uff1b\uff1a\uff01\uff1f\u0964\u0965\u061f\u060c\u06d4]["'\u201d\u2019\u00bb)\]]*\s*$/.test(x.s), within: /[.!?\u2026\u0964\u061f\u06d4]["'\u201d\u2019\u00bb)\]]*\s+\S|[\u3002\uff01\uff1f]./.test(x.s) });
    }
    ends.sort((x, y) => x[0] - y[0] || x[1] - y[1]); let now = 0, most = 0, width = 0; ends.forEach(([w, d], i) => { now += d; if (now > most) { most = now; width = (w + ends[i + 1][0]) / 2; } });
    const long = all.filter((x) => x.n > .6 * width), part = (f) => long.filter(f).length / long.length;
    return width > (solid > all.length / 2 ? 14 : 40) && part((x) => x.n * .94 <= width && x.to > width) > .6 && part((x) => x.on) > .35 && part((x) => x.rests) <= .5 && (long.length < 4 || part((x) => x.within) > .07) ? (x, y) => (size(x) + 1 + next(y)) * 1.06 > width : () => false;
  }
  /* A dash or an (a) that only happens to stand at the beginning of a broken line and is no list: the only one there, after a line that goes on. */
  const sign = (x) => { const c = x.s.trimStart()[0]; return /[\p{L}"'\u201c\u201e(]/u.test(c) ? '' : /\p{N}/u.test(c) ? '0' : c; }, chance = (g, k) => [/^\s*[-\u2013\u2014]\s/, /^\s*\(?\p{L}\)\s/u].some((m) => m.test(g[k].s) && g.filter((x) => m.test(x.s)).length === 1) && !/[.:;,!?]\s*$/.test(g[k - 1].s);
  /* Words as they are read: where a line ended or a quoted one began, there is only a space. */
  const flat = (t) => t.replace(/\s*\n(?:[^\S\n]*>)*\s*/g, (g, i) => (SOLID.test(t[i - 1] || '') && SOLID.test(t[i + g.length] || '') ? '' : ' '));
  /* The words from a to b in pieces: ['', words], ['new', words] for what is marked, ['cut'] where something was left out. at: rows as marks() gives them. */
  function pieces(text, a, b, at) { const out = [], put = (kind, x, y) => { if (y > x) out.push([kind, flat(text.slice(x, y))]); }; for (let q = 0; q < at.length; q += 2) { put('', a, at[q]); if (at[q] === at[q + 1]) out.push(['cut']); else put('new', at[q], at[q + 1]); a = at[q + 1]; } put('', a, b); return out; }
  /* A text without marked headings: a heading is a short line that stands alone, ends without a stop and has more under it.
     A line such as Monthly rent: 420 is none, for it says something. */
  function guess(text, blocks) {
    const can = [], alone = (a, b) => /\n\s*\n/.test(text.slice(a, b));
    for (let i = 0; i + 1 < blocks.length; i++) {
      const x = blocks[i], y = blocks[i + 1], s = text.slice(x.a, x.b).trim(); if (x.kind !== 'text' || s.length > 90 || s.includes('\n') || /[.!?,;:\u2026\u3002\uff01\uff1f\u0964\u0965]["'\u201d\u201c)\]]*$/.test(s) || /^[-*\u2022"'\u201c\u201e\u00ab]|:.*\p{N}/u.test(s) || !alone(x.b, y.a) || (i && !alone(blocks[i - 1].b, x.a))) continue;
      const n = wordsOf(s).length, k = wordsOf(text.slice(y.a, Math.min(y.b, y.a + 400))).length; if (n && n <= (n === s.length ? 24 : 12) && k > 1.5 * n && /[.!?\u2026\u3002\uff01\uff1f\u0964\u061f]/.test(text.slice(y.a, y.b))) can.push(x);
    }
    if (can.length > Math.max(1, blocks.length / 2)) return;
    for (const x of can) { x.kind = 'head'; const m = /^\s*(\p{N}+(?:\.\p{N}+)*)\.?\s/u.exec(text.slice(x.a, x.b)); x.level = m ? m[1].split('.').length : 1; }
  }
  /* A short form such as Dr. or approx. does not end a sentence. No list of them is brought along: it is a short word that
     never stands in this text without its point, and that goes on with a small letter or a number at least once, or that
     cannot be spoken because it has no vowel. */
  function shortForms(text) {
    const seen = new Map(), dandas = (text.match(/[\u0964\u0965]/g) || []).length > (text.match(/\.\s/g) || []).length;
    for (const m of text.matchAll(/(?<![\p{L}\p{M}\p{N}.])(\p{L}[\p{L}\p{M}]{0,5})(?![\p{L}\p{M}])(\.)?/gu)) { const x = seen.get(m[1]) || { with: 0, without: 0, on: 0 }; if (m[2]) { x.with++; if (/^(?:[ \u00a0]+[\p{Ll}\p{N}]|[,;)])/u.test(text.substr(m.index + m[0].length, 4))) x.on++; } else x.without++; seen.set(m[1], x); }
    return (w) => { if (dandas || /^[\p{Lu}\p{Ll}]$/u.test(w) || /^\p{L}{1,4}(?:\.\p{L}{1,4})+$/u.test(w) || /^\p{N}{1,2}$/u.test(w)) return true; const x = seen.get(w); return !!x && !x.without && (x.on > 0 || (/^\p{Lu}\p{Ll}{1,2}$/u.test(w) && !/[aeiouy]/i.test(w.normalize('NFD'))) || (x.with > 1 && /^\p{Lo}\p{M}*$/u.test(w))); };
  }
  const LEAD = /^(?:\s*\n(?:[^\S\n]*>)+)?\s*/;                             // what lies between two words where a line ends, quoted or not
  function sentences(text, a, b, short, each) {
    const s = text.slice(a, b); let from = 0; ENDS.lastIndex = 0;
    const put = (to) => { let x = from, y = to; x += LEAD.exec(s.slice(x, y))[0].length; while (y > x && /\s/.test(s[y - 1])) y--; if (/[\p{L}\p{N}\p{So}\p{Sc}]/u.test(s.slice(x, y))) each(a + x, a + y); from = to; };
    for (let m; (m = ENDS.exec(s));) {
      const end = m.index + m[0].length; if (end >= s.length) break;
      if (/[.!?\u2026\u061f\u06d4]/.test(m[1])) {
        if (!/\s/.test(s[end])) continue; const next = /\S.?/u.exec(s.slice(end, end + 200).replace(LEAD, '')); if (!next || /^\p{Ll}/u.test(next[0])) continue;
        const before = s.slice(Math.max(from, m.index - 2000), m.index), open = before.lastIndexOf('('); if (open >= 0 && before.indexOf(')', open) < 0 && !m[0].includes(')') && s.slice(end, end + 200).includes(')')) continue;      // in the middle of brackets
        if (m[1] === '.') { const last = /[\p{L}\p{M}\p{N}.]*$/u.exec(before.slice(-24))[0]; if ((last && short(last)) || (before.length < 40 && /^\P{L}*[\p{L}\p{M}]{1,4}$/u.test(before))) continue; }
      } put(end);
    } put(s.length);
  }

  /* ---- word for word: the sorted list of all endings ------------------------------------------------ */

  /* All endings of a row of whole numbers, sorted (induced sorting: Nong, Zhang and Chan, 2009). The row ends with a 0 that
     stands nowhere else; K is one more than its largest number. */
  function endings(s, K) {
    const n = s.length, sa = new Int32Array(n), small = new Uint8Array(n), size = new Int32Array(K), edge = new Int32Array(K); small[n - 1] = 1;
    for (let i = n - 2; i >= 0; i--) small[i] = s[i] < s[i + 1] || (s[i] === s[i + 1] && small[i + 1]) ? 1 : 0; for (let i = 0; i < n; i++) size[s[i]]++;
    const heads = () => { for (let c = 0, x = 0; c < K; c++) { edge[c] = x; x += size[c]; } }, tails = () => { for (let c = 0, x = 0; c < K; c++) { x += size[c]; edge[c] = x - 1; } }, low = (i) => i > 0 && small[i] === 1 && small[i - 1] === 0;
    const spread = (list) => {
      sa.fill(-1); tails(); for (let i = list.length - 1; i >= 0; i--) sa[edge[s[list[i]]]--] = list[i];
      heads(); for (let i = 0; i < n; i++) { const j = sa[i] - 1; if (j >= 0 && !small[j]) sa[edge[s[j]]++] = j; }
      tails(); for (let i = n - 1; i >= 0; i--) { const j = sa[i] - 1; if (j >= 0 && small[j]) sa[edge[s[j]]--] = j; }
    };
    const same = (a, b) => { for (let d = 0; ; d++) { if (s[a + d] !== s[b + d] || small[a + d] !== small[b + d]) return false; if (d && (low(a + d) || low(b + d))) return low(a + d) && low(b + d); } };
    let m = 0; for (let i = 1; i < n; i++) if (low(i)) m++; const lows = new Int32Array(m); m = 0; for (let i = 1; i < n; i++) if (low(i)) lows[m++] = i;
    spread(lows); const name = new Int32Array(n); let names = 0, last = -1; for (let i = 0; i < n; i++) if (low(sa[i])) { if (last >= 0 && !same(last, sa[i])) names++; name[sa[i]] = names; last = sa[i]; }
    const order = new Int32Array(m); if (names + 1 < m) { const inner = endings(lows.map((i) => name[i]), names + 1); for (let i = 0; i < m; i++) order[i] = lows[inner[i]]; } else for (let i = 0; i < m; i++) order[name[lows[i]]] = lows[i];
    spread(order); return sa;
  }

  /* For every word of the row: how many words from here on stand like this earlier as well, and where they stood first. */
  function repeats(row, K) {
    const n = row.length, sa = endings(row, K), rank = new Int32Array(n), lcp = new Int32Array(n + 1), len = new Int32Array(n), first = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) rank[sa[i]] = i;
    for (let i = 0, h = 0; i < n; i++) { if (!rank[i]) { h = 0; continue; } const j = sa[rank[i] - 1]; while (row[i + h] === row[j + h]) h++; lcp[rank[i]] = h; if (h) h--; }
    /* the longest earlier match of every place, in one walk over the sorted list (Crochemore and Ilie, 2008) */
    const c = lcp.slice(), stack = new Int32Array(n + 1); let top = 0; stack[top++] = 0;
    for (let i = 1; i <= n; i++) { const p = i < n ? sa[i] : -1; while (top) { const t = stack[top - 1], q = sa[t]; if (p < q) { len[q] = Math.max(c[t], c[i]); c[i] = Math.min(c[t], c[i]); } else if (c[i] <= c[t]) len[q] = c[t]; else break; top--; } stack[top++] = i; }
    /* where it stood first: endings that share enough words are joined, the longest first; each group knows its earliest member */
    const up = new Int32Array(n), early = sa.slice(), find = (x) => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; }; for (let i = 0; i < n; i++) up[i] = i;
    const down = (v) => { let max = 0; for (let i = 0; i < n; i++) if (v[i] > max) max = v[i]; const at = new Int32Array(max + 2); for (let i = 0; i < n; i++) at[max - v[i] + 1]++; for (let i = 0; i <= max; i++) at[i + 1] += at[i]; const o = new Int32Array(n); for (let i = 0; i < n; i++) o[at[max - v[i]]++] = i; return o; };
    const edges = down(lcp), want = down(len); let e = 0;
    for (const i of want) { if (!len[i]) break; while (e < n && lcp[edges[e]] >= len[i]) { const a = find(edges[e] - 1), b = find(edges[e]); up[b] = a; if (early[b] < early[a]) early[a] = early[b]; e++; } first[i] = early[find(rank[i])]; }
    /* every place where these words stand */
    const places = (i, l) => { let a = rank[i], b = a; while (a > 0 && lcp[a] >= l) a--; while (b + 1 < n && lcp[b + 1] >= l) b++; return sa.slice(a, b + 1).sort(); };
    return { len, first, places };
  }

  /* ---- pairs of numbers with a number for each -------------------------------------------------------- */

  class Pairs {
    constructor(most) { let c = 1024; while (c < most * 1.7) c *= 2; this.mask = c - 1; this.a = new Int32Array(c).fill(-1); this.b = new Int32Array(c); this.v = new Int32Array(c); }
    at(a, b) { let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b); h = (h ^ (h >>> 15)) & this.mask; while (this.a[h] !== -1 && (this.a[h] !== a || this.b[h] !== b)) h = (h + 1) & this.mask; return h; }
    get(a, b) { const h = this.at(a, b); return this.a[h] === -1 ? -1 : this.v[h]; }
    set(a, b, v) { const h = this.at(a, b); this.a[h] = a; this.b[h] = b; this.v[h] = v; }
  }

  /* ---- the plain measure: how well could each word have been foreseen? ---------------------------------- */

  /* What followed three, two, one and no words before, counted from what was read so far and nothing else (Witten and Bell,
     1991). A word that never stood here has to be spelled, letter by letter. Gives for each word the bits it costs: 1 means
     it could be foreseen one time in two, 10 one time in a thousand. */
  function foreseen(row, names, tell = () => {}) {
    const n = row.length, V = names.length, P = new Pairs(3 * n), most = V + 3 * n + 1, times = new Int32Array(most), after = new Int32Array(most), kinds = new Int32Array(most), bits = new Float32Array(n); let next = V, read = 0, known = 0;
    /* To spell a word: after each letter it goes on five times in six; a letter as often as it stood so far, and with a small
       chance one of a hundred that never did. */
    const seen = new Map(); let signs = 0; const spell = (w) => { let b = Math.log2(6); for (const c of names[w]) b += Math.log2(6 / 5) + Math.log2((signs + 15) / (seen.get(c) || .15)); return b; }, learn = (w) => { for (const c of names[w]) { seen.set(c, (seen.get(c) || 0) + 1); signs++; } };
    let g1 = -1, g2 = -1, g3 = -1; const use = new Int32Array(3), id = new Int32Array(3);
    for (let i = 0; i < n; i++) {
      const w = row[i]; if (w < 0) { g1 = g2 = g3 = -1; continue; } if (!(i & 65535)) tell(i / n);
      let p = times[w] ? times[w] / (read + known) : 2 ** -spell(w) * (known + 1) / (read + known + 1); use[0] = g1; use[1] = g2; use[2] = g3;
      for (let k = 0; k < 3; k++) { const c = use[k]; id[k] = -1; if (c < 0) continue; id[k] = P.get(c, w); if (after[c]) p = ((id[k] < 0 ? 0 : times[id[k]]) + kinds[c] * p) / (after[c] + kinds[c]); }
      bits[i] = -Math.log2(p);
      for (let k = 0; k < 3; k++) { const c = use[k]; if (c < 0) continue; if (id[k] < 0) { id[k] = next++; P.set(c, w, id[k]); kinds[c]++; } times[id[k]]++; after[c]++; }
      if (!times[w]) { known++; learn(w); } times[w]++; read++; g3 = id[1]; g2 = id[0]; g1 = w;
    } return bits;
  }

  /* ---- new relations -------------------------------------------------------------------------------------- */

  const NEAR = 14;                                                      // so many words apart, and no further, two words are related
  const EDGE = .5;                                                      // the beginning and the end of a sentence count as half a word each: so it is seen when something was cut off there
  const PART = .2, MORE = .08;                                          // a place counts when it holds this share of the relations; a further place when it adds this much
  const TURNED = .3, FORM = .8, ACROSS = .5;                            // what is left of a relation in the other order; of a word in another form; between two sentences
  const MANY = 3000;                                                    // of a word that stands in more sentences than this only the first and the last are gone through: log files and tables would take for ever
  const TRIED = 100, ENOUGH = 32, PLACES = 4;                           // earlier places looked at, those that share most; after so many only such as could hold more than the best so far; and places a sentence can be put together from

  class Web {
    /* row: the words of everything, as numbers. from, to: where each sentence begins and ends in it. names: the words themselves.
       Here every sentence is kept with a mark before its first and after its last word. where: from here back to the row given. */
    constructor(row, from, to, names) {
      const N = this.N = from.length, V = this.V = names.length; let q = 0; for (let s = 0; s < N; s++) q += to[s] - from[s] + 2; this.row = new Int32Array(q); this.where = new Int32Array(q).fill(-1); this.from = new Int32Array(N); this.to = new Int32Array(N); this.follows = new Uint8Array(N); q = 0;
      for (let s = 0; s < N; s++) { this.from[s] = q; this.row[q++] = V; for (let i = from[s]; i < to[s]; i++) { this.where[q] = i; this.row[q++] = row[i]; } this.row[q++] = V + 1; this.to[s] = q; this.follows[s] = s + 1 < N && to[s] === from[s + 1] ? 1 : 0; }
      this.spelled = new Array(V); this.key = new Int32Array(V + 2); const keys = new Map(); for (let w = 0; w < V; w++) { const l = lettersOf(names[w]), k = l.slice(0, 4).join(''); this.spelled[w] = l; let i = keys.get(k); if (i === undefined) keys.set(k, i = keys.size); this.key[w] = i; } const K = this.K = keys.size; this.key[V] = K; this.key[V + 1] = K + 1;
      this.keys = Int32Array.from(this.row, (w) => this.key[w]); this.mark = new Int32Array(K + 2).fill(-1); this.slot = new Int32Array(K + 2); this.start = new Int32Array(K + 1); this.stamp = 0;
      for (let s = 0; s < N; s++, this.stamp++) for (let i = this.from[s] + 1; i < this.to[s] - 1; i++) { const k = this.keys[i]; if (this.mark[k] !== this.stamp) { this.mark[k] = this.stamp; this.start[k + 1]++; } } for (let k = 0; k < K; k++) this.start[k + 1] += this.start[k];
      this.list = new Int32Array(this.start[K]); this.fill = this.start.slice(0, K); this.stood = new Int32Array(V); this.once = new Int32Array(V).fill(-1); this.read = 0; this.heavy = new Float32Array(q); this.acc = new Float32Array(N); this.touched = new Int32Array(N); this.whole = new Map(); this.spot = new Int16Array(K + 2).fill(-1);
      const M = this.M = LONGEST + 4; this.best = new Float32Array(M * 2 * M); this.way = new Uint8Array(M * 2 * M); this.r = new Float64Array(M); this.sum = new Float64Array(M + 1); this.rel = new Float64Array(M * NEAR); this.cover = new Float64Array(M * NEAR); this.mine = new Int16Array(2 * M); this.next = new Int16Array(M); this.has = new Uint8Array(M); this.steps = new Int32Array(256); this.pool = []; this.lent = 0; this.shared = new Int16Array(M); this.w = new Int32Array(M); this.g = new Float32Array(M);
    }
    /* How much a word counts now: all the same, but the less the more of the sentences read so far have it. A rare word gets nothing extra. */
    weight(w) { if (w >= this.V) return EDGE; const n = this.read + 5; return Math.max(.08, Math.min(1, 2 * Math.log(n / (this.stood[w] + .5)) / Math.log(n))); }
    hash(a, b) { let h = b - a; for (let i = a; i < b; i++) h = (Math.imul(h, 0x01000193) ^ this.row[i]) >>> 0; return h; }
    same(s, t) { const a = this.from[s], b = this.from[t], n = this.to[s] - a; if (this.to[t] - b !== n) return false; for (let i = 0; i < n; i++) if (this.row[a + i] !== this.row[b + i]) return false; return true; }
    twins(s) { return (this.whole.get(this.hash(this.from[s], this.to[s])) || []).filter((t) => this.same(s, t)); }
    /* Sentence s has been read: from now on it is an earlier place. */
    keep(s) {
      const a = this.from[s], b = this.to[s]; this.stamp++; for (let i = a; i < b; i++) this.heavy[i] = this.weight(this.row[i]); for (let i = a + 1; i < b - 1; i++) { const w = this.row[i], k = this.keys[i]; if (this.once[w] !== s) { this.once[w] = s; this.stood[w]++; } if (this.mark[k] !== this.stamp) { this.mark[k] = this.stamp; this.list[this.fill[k]++] = s; } }
      const h = this.hash(a, b), l = this.whole.get(h); if (l) l.push(s); else this.whole.set(h, [s]); this.read++;
    }
    /* The first sentence from `low` on that is word for word this one. */
    twin(s, low) { const l = this.whole.get(this.hash(this.from[s], this.to[s])); if (!l) return -1; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] < low) a = m + 1; else b = m; } for (; a < l.length && l[a] < s; a++) if (this.same(s, l[a])) return l[a]; return -1; }
    reach(a, b, s) { const l = this.list; while (a < b) { const m = (a + b) >> 1; if (l[m] < s) a = m + 1; else b = m; } return a; }
    /* Words that stand nowhere yet, laid before the measure as if they came next. */
    ask(words, low = 0, high = this.N) { const { w, g } = this, n = words.length + 2; w[0] = this.V; w[n - 1] = this.V + 1; for (let i = 1; i < n - 1; i++) w[i] = words[i - 1]; for (let i = 0; i < n; i++) g[i] = this.weight(w[i]); return this.look(w, g, n, low, high); }

    /* Which earlier places hold these words? w: the words, with the marks before and after them, g: how much each counts. Looks at
       the sentences from `low` up to `high`. Gives { fresh, held, places }: fresh is the share of the relations that no place
       holds, held the largest share that one place holds alone. */
    look(w, g, n, low, high) {
      const { r, rel, sum, acc, touched, start, fill, list, key, mark, slot } = this; let R = 0; r.fill(0, 0, n); sum[0] = 0; for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + g[i];
      /* The web of the sentence. Two words are the closer the less weighty words stand between them. */
      for (let i = 0; i < n; i++) for (let d = 1; d <= NEAR && i + d < n; d++) { const x = i || i + d < n - 1 ? g[i] * g[i + d] / (1 + sum[i + d] - sum[i + 1]) : 0; rel[i * NEAR + d - 1] = x; r[i] += x; r[i + d] += x; R += x; } if (!R) return { fresh: 1, held: 0, places: [] };
      /* A place can hold no more than half the sum over the words it shares. Beginning and end are shared by every place; what
         relates to them counts for the word at the other side. The rarest words are looked up first; as soon as those that are
         left could no longer bring a new place over the threshold, nothing is missed by stopping. */
      const ks = [], share = []; this.stamp++; for (let i = 1; i < n - 1; i++) { const k = key[w[i]], x = r[i] + (i <= NEAR ? rel[i - 1] : 0) + (n - 1 - i <= NEAR ? rel[i * NEAR + n - 2 - i] : 0); if (mark[k] !== this.stamp) { mark[k] = this.stamp; slot[k] = ks.length; ks.push(k); share.push(x); } else share[slot[k]] += x; }
      const lo = ks.map((k) => (low ? this.reach(start[k], fill[k], low) : start[k])), hi = ks.map((k, i) => (fill[k] > lo[i] && list[fill[k] - 1] >= high ? this.reach(lo[i], fill[k], high) : fill[k]));
      const order = ks.map((_, i) => i).sort((a, b) => hi[a] - lo[a] - hi[b] + lo[b] || a - b); let rest = 1, many = 0;
      for (const o of order) { if (rest < PART) break; const x = share[o] / (2 * R), e = hi[o], skip = e - lo[o] > MANY ? lo[o] + MANY / 2 : -1; for (let i = lo[o]; i < e; i++) { if (i === skip) i = e - MANY / 2; const p = list[i]; if (!acc[p]) touched[many++] = p; acc[p] += x; } rest -= x; }
      /* the places that share most, found by counting them in 256 steps from the top down */
      const steps = this.steps.fill(0), top = []; for (let i = 0; i < many; i++) { const x = acc[touched[i]]; if (x + rest >= PART) steps[x >= 1 ? 255 : x * 255 | 0]++; } let floor = 255; for (let n = steps[255]; floor > 0 && n < TRIED;) n += steps[--floor];
      for (let i = 0; i < many; i++) { const p = touched[i], x = acc[p]; if (x + rest >= PART && (x >= 1 ? 255 : x * 255 | 0) >= floor) top.push(p); } top.sort((p, q) => acc[q] - acc[p] || p - q); if (top.length > TRIED) top.length = TRIED;
      const can = [], next = this.next, spot = this.spot; let held = 0; for (let i = n - 1; i >= 0; i--) { const k = key[w[i]]; next[i] = spot[k]; spot[k] = i; }
      const nearer = (p, two) => { const most = this.might(n, p, two); if (most < PART * R || (this.lent > ENOUGH && most <= held * R)) return; const c = this.hold(w, g, n, p, two, R); if (c.held >= PART && (!two || c.held > held + .05)) can.push(c); if (c.held > held) held = c.held; };
      this.lent = 0; for (const p of top) { if (acc[p] + rest <= held && held > 1 - MORE) break; nearer(p, 0); }
      /* two sentences that follow each other can hold together what neither holds alone */
      if (held < .8) for (const p of top.slice(0, 6)) for (const q of [p, p - 1]) if (q >= low && q + 1 < high && acc[q] > .1 && acc[q + 1] > .1 && acc[q] + acc[q + 1] > held + .1 && this.follows[q] && this.to[q + 1] - this.from[q] <= 2 * LONGEST && !can.some((c) => c.s === q && c.two)) nearer(q, 1);
      for (let i = 0; i < many; i++) acc[touched[i]] = 0; for (let i = 0; i < n; i++) spot[key[w[i]]] = -1;
      /* one place after the other, always the one that holds most of what is still open; of equal ones the first */
      const cover = this.cover; cover.fill(0, 0, n * NEAR); const places = []; let open = 1;
      while (can.length && places.length < PLACES) { let b = -1, most = 0; can.forEach((c, i) => { c.more = places.length ? this.gain(c, n, R) : c.held; if (c.more > most + 1e-9 || (c.more > most - 1e-9 && b >= 0 && c.s < can[b].s)) { most = c.more; b = i; } }); if (b < 0 || most < (places.length ? MORE : PART)) break; const c = can.splice(b, 1)[0]; places.push({ s: c.s, two: c.two, held: c.held, at: c.at.slice(0, n), as: c.as.slice(0, n) }); open -= most; this.lay(c, n); }
      if (open < 1e-6) open = 0; return { fresh: Math.fround(places.length > 1 ? Math.max(open, 2 * SAME) : open), held: places.length ? places[0].held : 0, places };      // what had to be put together is never word for word; rounded as it is kept, so that a border falls the same way everywhere
    }

    /* The most a place could hold, seen from the words it shares alone, whatever their order. Spares most places a closer look. */
    might(n, s, two) {
      const { keys, spot, next, has, rel, shared } = this, cut = this.to[s], b = this.to[s + two]; has.fill(0, 0, n); for (let j = this.from[s]; j < b; j++) for (let i = spot[keys[j]]; i >= 0; i = next[i]) has[i] |= j < cut ? 1 : 2;
      let x = 0, m = 0; for (let i = 0; i < n; i++) if (has[i]) { for (let q = m - 1; q >= 0 && i - shared[q] <= NEAR; q--) { const h = shared[q]; x += rel[h * NEAR + i - h - 1] * (has[h] & has[i] ? 1 : ACROSS); } shared[m++] = i; } return x;
    }
    /* Lays the words beside an earlier sentence (or two): first what stands there in the same order, then what has moved.
       at: where each word stands there, or -1. as: 1 the same, 2 in another form, 3 moved. there: the weight of all words before
       each place of the earlier sentence, also of those that are not shared; these count as they did when they were read. */
    hold(w, g, n, s, two, R) {
      const { row, best, way, mine, M } = this, p0 = this.from[s], m = this.to[s + two] - p0, C = m + 1, c = this.pool[this.lent] ||= { at: new Int16Array(M), as: new Uint8Array(M), there: new Float64Array(2 * M + 1) }, { at, as, there } = c; this.lent++; at.fill(-1, 0, n); as.fill(0, 0, n); let a = 0, zi = n, zj = m;
      while (a < n && a < m && w[a] === row[p0 + a]) { at[a] = a; as[a] = 1; a++; } while (zi > a && zj > a && w[zi - 1] === row[p0 + zj - 1]) { zi--; zj--; at[zi] = zj; as[zi] = 1; }
      if (zi > a && zj > a) {
        for (let j = a; j <= zj; j++) best[a * C + j] = 0; for (let i = a + 1; i <= zi; i++) { best[i * C + a] = 0; const x = w[i - 1], gx = g[i - 1], kx = this.key[x]; for (let j = a + 1; j <= zj; j++) { const y = row[p0 + j - 1]; let v = best[(i - 1) * C + j], d = 1; const l = best[i * C + j - 1]; if (l > v) { v = l; d = 2; } if (x === y) { const z = best[(i - 1) * C + j - 1] + gx; if (z >= v) { v = z; d = 3; } } else if (kx === this.keys[p0 + j - 1] && alike(this.spelled[x], this.spelled[y])) { const z = best[(i - 1) * C + j - 1] + gx * FORM; if (z > v) { v = z; d = 4; } } best[i * C + j] = v; way[i * C + j] = d; } }
        for (let i = zi, j = zj; i > a && j > a;) { const d = way[i * C + j]; if (d === 1) i--; else if (d === 2) j--; else { i--; j--; at[i] = j; as[i] = d === 3 ? 1 : 2; } }
      }
      mine.fill(-1, 0, m); for (let i = 0; i < n; i++) if (at[i] >= 0) mine[at[i]] = i;
      /* what is left over on both sides: the same word somewhere else in the sentence */
      for (let i = a; i < zi; i++) if (at[i] < 0) { let b = -1; for (let j = a; j < zj; j++) if (mine[j] < 0 && row[p0 + j] === w[i] && (b < 0 || Math.abs(j - i) < Math.abs(b - i))) b = j; if (b >= 0) { at[i] = b; as[i] = 3; mine[b] = i; } }
      /* a small word beside a part that has moved goes with it, if it stood beside it there too and is alone where it was found: the railing, not the and railing */
      for (const d of [-1, 1]) for (let q = 1; q < n - 1; q++) { const i = d < 0 ? n - 1 - q : q; if (as[i] !== 3) continue; const x = i + d, y = at[i] + d; if (x < 1 || x > n - 2 || y < 1 || as[x] !== 1 || mine[y] >= 0 || row[p0 + y] !== w[x] || at[x + d] === at[x] + d) continue; mine[at[x]] = -1; at[x] = y; as[x] = 3; mine[y] = x; }
      there[0] = 0; for (let j = 0; j < m; j++) there[j + 1] = there[j] + (mine[j] >= 0 ? g[mine[j]] : this.heavy[p0 + j]);
      c.s = s; c.two = two; c.edge = two ? this.to[s] - p0 : m; c.more = 0; let total = 0; for (let i = 0; i < n; i++) if (at[i] >= 0) for (let d = 1; d <= NEAR && i + d < n; d++) if (at[i + d] >= 0) total += this.rel[i * NEAR + d - 1] * this.kept(c, i, i + d); c.held = total / R; return c;
    }
    /* How much of the relation between two shared words was there before: all of it if they stood in this order and as near. */
    kept(c, i, k) {
      const a = c.at[i], b = c.at[k], here = 1 + this.sum[k] - this.sum[i + 1], there = 1 + (b < a ? c.there[a] - c.there[b + 1] : c.there[b] - c.there[a + 1]);
      return (c.as[i] === 2 ? FORM : 1) * (c.as[k] === 2 ? FORM : 1) * (b < a ? TURNED : 1) * ((a < c.edge) === (b < c.edge) ? 1 : ACROSS) * (there <= here + 1e-6 ? 1 : here / there);
    }
    gain(c, n, R) { let x = 0; for (let i = 0; i < n; i++) if (c.at[i] >= 0) for (let d = 1; d <= NEAR && i + d < n; d++) if (c.at[i + d] >= 0) { const q = i * NEAR + d - 1, y = this.kept(c, i, i + d) - this.cover[q]; if (y > 0) x += this.rel[q] * y; } return x / R; }
    lay(c, n) { for (let i = 0; i < n; i++) if (c.at[i] >= 0) for (let d = 1; d <= NEAR && i + d < n; d++) if (c.at[i + d] >= 0) { const q = i * NEAR + d - 1, y = this.kept(c, i, i + d); if (y > this.cover[q]) this.cover[q] = y; } }
  }

  /* ---- everything together -------------------------------------------------------------------------------- */

  const SAME = 1e-4, NEARLY = .4, NEW = .7;                             // up to here: word for word; nearly the same; partly new; above: new. tests/measure.mjs shows what the last border costs

  /* Reads the earlier texts and then the text, once, from the beginning to the end. Gives what the page shows:
       text, blocks, chapters, passages    the text and its parts
       a, b, block, count                  for each sentence where it stands, in which block, how many words
       fresh, place, two, held, bits       for each sentence what is new in it, for three scopes: 0 everything read before,
                                           1 this text alone, 2 its own chapter alone
                                           other: the same words, but other capitals or marks
       newAt, newFrom                      what is marked in it, see marks()
     and functions that look closer: explain, rows, gone, turned, check, quote. */
  function read({ text, name = '', earlier = [] }, tell = () => {}) {
    const all = [...earlier, { name, text }], X = all.length, short = shortForms(all.map((x) => tidy(x.text)).join('\n\n')), T = all.map((x) => cut(x.text, short)), main = T[X - 1]; tell(.04);      // what is a short form is judged once for all texts, so that the same sentence ends at the same place in each
    const known = new Map(), ids = new Map(), names = [], id = (raw) => { let i = known.get(raw); if (i === undefined) { const w = plain(raw); i = ids.get(w); if (i === undefined) { i = w ? names.push(w) - 1 : -1; ids.set(w, i); } known.set(raw, i); } return i; };
    const row = [], wa = [], wb = [], from = [], to = [], sa = [], sb = [], sx = [], sk = []; let breaks = 0; const wall = () => { if (row.length && row[row.length - 1] >= 0) { row.push(-(++breaks)); wa.push(0); wb.push(0); } };      // no row of words runs over a heading or from one text into the next
    /* A word that was broken at the end of a line is put together again, if it stands whole somewhere in these texts. */
    const whole = T.some((t) => /[\p{L}\p{M}][-\u2010\u00ad]\n/u.test(t.text)) ? new Set() : null; if (whole) for (const t of T) words(t.text, (w) => whole.add(w)); const broken = (t, i, z) => { const g = t.text.slice(wb[i], z); return (g[0] === '\n' ? t.text[wb[i] - 1] === '\u00ad' : /^[-\u2010]\n/.test(g)) && !g.replace(/^.?/, '').replace(LEAD, ''); };
    T.forEach((t, x) => {
      for (const [a, b, k] of t.parts) {
        const head = t.blocks[k].kind === 'head'; if (head) wall(); const part = t.text.slice(a, b), first = row.length; for (const m of part.matchAll(WORD)) { const w = id(m[0]), z = a + m.index, i = row.length - 1; if (w < 0) continue; if (whole && i >= first && broken(t, i, z) && whole.has(names[row[i]] + names[w])) { row[i] = id(names[row[i]] + names[w]); wb[i] = z + m[0].length; continue; } row.push(w); wa.push(z); wb.push(z + m[0].length); } if (row.length === first) continue;
        /* too long for one sentence: cut where it pauses */
        const cuts = [first]; for (let c = first; row.length - c > LONGEST;) { let e = c + LONGEST; for (let i = c + LONGEST; i > c + LONGEST / 3; i--) { const g = t.text.slice(wb[i - 1], wa[i]); if (/[;:,\u2013\u2014\u3001\uff0c\uff1b]/.test(g) || (/[ \u00a0\u3000]/.test(g.replace(/\n[\s>]*/g, '')) && SOLID.test(t.text[wa[i]]) && SOLID.test(t.text[wb[i - 1] - 1]))) { e = i; break; } } cuts.push(e); c = e; } cuts.push(row.length);
        for (let i = 0; i + 1 < cuts.length; i++) { from.push(cuts[i]); to.push(cuts[i + 1]); sa.push(i ? wa[cuts[i]] : a); sb.push(i + 2 < cuts.length ? wa[cuts[i + 1]] - /(?:\s*\n[\s>]*|\s*)$/.exec(t.text.slice(wb[cuts[i + 1] - 1], wa[cuts[i + 1]]))[0].length : b); sx.push(x); sk.push(k); }
        if (head) wall();
      } wall();
    }); if (!row.length) { row.push(-(++breaks)); wa.push(0); wb.push(0); }
    const n = row.length, N = from.length, S0 = Math.max(0, sx.indexOf(X - 1)), S = sx[N - 1] === X - 1 ? N - S0 : 0, W = Int32Array.from(row); tell(.12);
    const sorted = new Int32Array(n + 1); for (let i = 0; i < n; i++) sorted[i] = row[i] < 0 ? -row[i] : row[i] + breaks + 1; const R = repeats(sorted, names.length + breaks + 1); tell(.3);
    const bits = foreseen(W, names, (x) => tell(.3 + .12 * x)); tell(.42);

    const chapters = chaptersOf(main, S0, S, sk), inChapter = new Int32Array(S); chapters.forEach((c, k) => { for (let i = c.from; i < c.to; i++) inChapter[i] = k; });
    const web = new Web(W, from, to, names), wd = new Int32Array(LONGEST + 4), g = new Float32Array(LONGEST + 4), scopes = X > 1 || chapters.length > 1 ? 3 : 1;
    const fresh = [], place = [], two = [], held = [], other = []; for (let k = 0; k < 3; k++) { other.push(k < scopes ? new Uint8Array(S) : other[0]); fresh.push(k < scopes ? new Float32Array(S) : fresh[0]); place.push(k < scopes ? new Int32Array(S).fill(-1) : place[0]); two.push(k < scopes ? new Uint8Array(S) : two[0]); held.push(k < scopes ? new Float32Array(S) : held[0]); }
    const narrow = new Map(), newAt = [[], [], []], newFrom = [0, 1, 2].map(() => new Int32Array(S + 1));      // in sentences partly said before
    const load = (s, weigh) => { const a = web.from[s], m = web.to[s] - a; for (let i = 0; i < m; i++) { wd[i] = web.row[a + i]; g[i] = weigh ? web.weight(wd[i]) : web.heavy[a + i]; } return m; };
    /* What is marked in a sentence that was said before in part: rows [from, to) of its text. Every word is marked that does not
       stand in the place it leads to as it stands here: another one, one that was added, that has another form, that has moved, or
       that comes from some other place. from = to marks where words were left out and nothing has come for them. So the words
       that are not marked stand there too, in this order, and nothing that went goes unseen. */
    const marks = (p, s, m) => {
      const n = web.to[p.s + p.two] - web.from[p.s], used = new Uint8Array(n), dot = new Uint8Array(m), out = [], A = from[s] - 1; for (let j = 0; j < m; j++) if (p.at[j] >= 0) used[p.at[j]] = 1;
      for (let j = 1, i = 0; j < m; j++) { if (p.at[j] < 0 || p.as[j] === 3) continue; let gone = false, came = false; for (let q = p.at[i] + 1; q < p.at[j]; q++) if (!used[q] && web.where[web.from[p.s] + q] >= 0) gone = true; for (let q = i + 1; q < j; q++) if (p.at[q] < 0) came = true; if (gone && !came) dot[i + 1] = 1; i = j; }
      for (let j = 1, on = false; j < m; j++) { if (dot[j]) { const x = j < m - 1 ? wa[A + j] : sb[s]; out.push(x, x); on = false; } if (j === m - 1) break; if (p.as[j] === 1) on = false; else if (on) out[out.length - 1] = wb[A + j]; else { out.push(wa[A + j], wb[A + j]); on = true; } }
      return out;
    };
    /* Do two sentences of the same words differ in capitals or in marks? Other forms of quotation marks are no difference, and neither are hyphens, for a line may end at one. */
    const face = (s) => flat(T[sx[s]].text.slice(sa[s], sb[s])).normalize('NFC').replace(LOOKS, (x) => x.normalize('NFKC')).replace(/[\u201c-\u201f\u00ab\u00bb]/g, '"').replace(/[\u2018-\u201b\u2039\u203a]/g, "'").replace(/[-\u00ad\u2010-\u2015\u2212\s]+/g, '');
    const see = (s, m, low) => { const t = web.twin(s, low); if (t >= 0) return { fresh: 0, held: 1, places: [{ s: t, two: 0 }] }; return web.look(wd, g, m, low, s); };
    /* Whoever lays an earlier text beside this one wants to see what became of its sentences. So where a place there holds nearly
       as much as one in this text, the way leads there. Else a change that was made in several like sentences would be marked in
       the first of them only: the next ones would lead to that one. How much is new stays as it was. */
    const lead = (r, m) => { const a = r.places[0]; if (S0 && a && a.s >= S0 && r.fresh > SAME) { const b = web.look(wd, g, m, 0, S0).places[0]; if (b && b.held >= Math.min(1 - NEARLY, .8 * a.held)) r.places = [b, ...r.places.filter((p) => p.s !== b.s)].slice(0, PLACES); } return r; };
    for (let s = 0; s < N; s++) {
      if (s >= S0) {
        const i = s - S0, m = load(s, true), lows = [0, S0, S0 + (chapters.length > 1 ? chapters[inChapter[i]].from : 0)]; let r = null;
        const all = []; for (let k = 0; k < scopes; k++) { if (!r || r.places.some((p) => p.s < lows[k])) { r = see(s, m, lows[k]); r.low = lows[k]; } all.push(r); }
        for (let k = scopes - 2; k >= 0; k--) if (all[k + 1].fresh < all[k].fresh) { all[k] = all[k + 1]; narrow.set(i * 3 + k, all[k].low); }      // what is held in the narrower scope is held in the wider one
        all[0] = lead({ ...all[0] }, m);
        for (let k = 0; k < scopes; k++) { r = all[k]; fresh[k][i] = r.fresh; held[k][i] = r.held; if (r.places.length) { place[k][i] = r.places[0].s; two[k][i] = r.places[0].two; if (r.fresh <= SAME) other[k][i] = face(s) === face(r.places[0].s) ? 0 : 1; } const l = newAt[k]; newFrom[k][i] = l.length; if (r.fresh > SAME && r.fresh < NEW && r.places.length) l.push(...marks(r.places[0], s, m)); newFrom[k][i + 1] = l.length; }
      } web.keep(s); if (!(s & 511)) tell(.42 + .56 * s / N);
    }
    const perSentence = new Float32Array(S), count = new Int32Array(S); for (let i = 0; i < S; i++) { const a = from[S0 + i], b = to[S0 + i]; let x = 0; for (let j = a; j < b; j++) x += bits[j]; count[i] = b - a; perSentence[i] = x / (b - a); }

    /* Where a sentence stands: { text, i, a, b, name }. */
    const quote = (s) => ({ s, x: sx[s], mine: sx[s] === X - 1, i: s - S0, name: all[sx[s]].name || '', words: flat(T[sx[s]].text.slice(sa[s], sb[s])), chapter: sx[s] === X - 1 && chapters.length > 1 ? inChapter[s - S0] : -1 });
    /* One sentence looked at closely: which of its words come from where, and what is different this time. */
    function explain(i, k = 0) {
      const s = S0 + i, m = load(s, false), low = narrow.get(i * 3 + k) ?? [0, S0, S0 + (chapters.length > 1 ? chapters[inChapter[i]].from : 0)][k], twin = web.twin(s, low), r = web.look(wd, g, m, low, s), A = from[s] - 1, t = main.text; if (!k && twin < 0) lead(r, m); if (twin >= 0) { r.fresh = 0; r.places = [{ s: twin, two: 0, held: 1, at: Int16Array.from({ length: m }, (_, j) => j), as: new Uint8Array(m).fill(1) }]; }
      const mark = new Int8Array(m).fill(-1); r.places.forEach((p, q) => { for (let j = 0; j < m; j++) if (p.at[j] >= 0 && mark[j] < 0) mark[j] = q; });
      const seen = (w, upto) => { for (let j = 0; j < upto; j++) if (W[j] === w) return true; return false; };
      const places = r.places.map((p) => { const B = web.from[p.s], e = web.to[p.s + p.two], other = T[sx[p.s]].text, say = ([x, y], own) => { let a = -1, b = -1; for (let j = x; j < y; j++) { const q = own ? A + j : web.where[B + j]; if (own ? j > 0 && j < m - 1 : q >= 0) { if (a < 0) a = q; b = q; } } return a < 0 ? '' : flat((own ? t : other).slice(wa[a], wb[b])); }; return { ...quote(p.s), two: p.two, words: flat(other.slice(sa[p.s], sb[p.s + p.two])), held: p.held, changes: changes(m, e - B, p.at, p.as).map((c) => ({ kind: c.kind, now: say(c.here, true), was: say(c.there, false) })).filter((c) => c.now || c.was).map((c) => (c.kind !== 'exchanged' ? c : { ...c, kind: !c.was ? 'added' : !c.now ? 'left' : c.kind })) }; });
      const others = r.fresh <= SAME ? web.twins(s).filter((o) => o !== s && o !== (r.places[0] || {}).s) : [];
      return { i, fresh: fresh[k][i], again: r.fresh, held: r.held, bits: perSentence[i], places, many: others.length, others: others.slice(0, 40).map((o) => ({ s: o, mine: o >= S0, i: o - S0, x: sx[o] })), words: Array.from({ length: m - 2 }, (_, j) => ({ a: wa[A + j + 1], b: wb[A + j + 1], from: mark[j + 1], stays: !!r.places[0] && r.places[0].as[j + 1] === 1, first: !seen(wd[j + 1], from[s]), bits: bits[A + j + 1] })) };
    }
    /* All rows of at least so many words that stood before, word for word, the longest first. at: where, as [first word, last word).
       In a narrower scope only what stands twice within it counts: this text, or one chapter, is then sorted for itself. */
    function rows(least = 6, most = 400, k = 0) {
      const M = to[N - 1] || 0, M0 = S ? from[S0] : 0, list = [], tx = (i) => { let a = 0, b = N - 1; while (a < b) { const q = (a + b + 1) >> 1; if (from[q] <= i) a = q; else b = q - 1; } return a; };
      for (const [a, b] of !S ? [] : k === 0 || scopes === 1 ? [[0, M]] : k === 1 ? [[M0, M]] : chapters.map((c) => [from[S0 + c.from], to[S0 + c.to - 1]])) {
        let E = R; if (a || b < M) { const ids = new Map([[0, 0]]), own = Int32Array.from(sorted.subarray(a, b + 1), (w, i) => { if (i === b - a) return 0; let x = ids.get(w); if (x === undefined) ids.set(w, x = ids.size); return x; }); E = repeats(own, ids.size); }
        const by = new Map(); for (let i = Math.max(a, M0); i < b; i++) { const l = E.len[i - a]; if (l < least || (i > a && i > M0 && E.len[i - a - 1] === l + 1)) continue; const q = E.first[i - a] + ':' + l; if (!by.has(q)) { by.set(q, 1); list.push({ first: a + E.first[i - a], n: l, a, E }); } }
      }
      list.sort((x, y) => y.n - x.n || x.first - y.first);
      return { many: list.length, list: list.slice(0, most).map((o) => { const at = [...o.E.places(o.first - o.a, o.n)].map((i) => i + o.a), s = tx(o.first), text = T[sx[s]].text; return { n: o.n, words: flat(text.slice(wa[o.first], wb[o.first + o.n - 1])), at: at.slice(0, 60).map((i) => { const q = tx(i); return { s: q, mine: q >= S0, i: q - S0, x: sx[q], a: wa[i], b: wb[i + o.n - 1] }; }), times: at.length }; }) };
    }
    /* What do the earlier texts say that this one says no more? Each of their sentences that stands nowhere here word for word,
       and to which no sentence here leads that would show what became of it. The same look, the other way round: marked is what
       stands in no place here. Gives them one by one, and nothing for the others, so that a long search can be interrupted. */
    function* gone() {
      const led = new Uint8Array(S0 + 1), lead = (p) => { const f = web.twin(p, 0); led[f < 0 ? p : f] = 1; }; for (let i = 0; i < S; i++) { const p = place[0][i]; if (p >= 0 && p < S0 && fresh[0][i] < NEW) { lead(p); if (two[0][i]) lead(p + 1); } }      // of equal ones the first stands for all
      for (let s = 0; s < S0; s++) {
        if (led[s] || web.twin(s, 0) >= 0 || web.twins(s).at(-1) >= S0) { yield null; continue; } const m = load(s, false), r = web.look(wd, g, m, S0, N), t = T[sx[s]], near = r.places[0], part = near && r.fresh < NEW;
        yield { ...quote(s), head: t.blocks[sk[s]].kind === 'head', fresh: r.fresh, near: part ? near.s - S0 : -1, pieces: pieces(t.text, sa[s], sb[s], part ? marks(near, s, m) : []) };
      }
    }
    /* Which sentences stood in the one earlier text too, but in another order? The longest row is found that goes on in both; the
       few that do not belong to it have changed their places. Whoever moves a sentence behind another one can turn both around. */
    function turned() {
      const light = [], at = [], who = [], back = [], ends = [], stays = new Set(); if (X !== 2) return light;
      for (let i = 0; i < S; i++) {
        const s = S0 + i, same = fresh[0][i] <= SAME, all = same ? web.whole.get(web.hash(web.from[s], web.to[s])) : [place[0][i]]; if (fresh[0][i] >= NEW || all.length > 60) continue; const l = (same ? web.twins(s) : all).filter((t) => t >= 0 && t < S0); if (!l.length) continue; light.push(i);
        for (const p of l.reverse()) { let a = 0, b = ends.length; while (a < b) { const q = (a + b) >> 1; if (at[ends[q]] < p) a = q + 1; else b = q; } at.push(p); who.push(i); back.push(a ? ends[a - 1] : -1); ends[a] = at.length - 1; }
      } for (let k = ends.length ? ends[ends.length - 1] : -1; k >= 0; k = back[k]) stays.add(who[k]); return light.filter((i) => !stays.has(i));
    }
    /* How well does it see in this very text? Sentences of the text are said again with some of their words exchanged for other
       words of the text, and others are made up of its words by chance. Is each of them taken for what it is? */
    function check(many = 100) {
      let z = 20261223; const chance = (q) => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) % q; }; const can = []; for (let i = 0; i < S; i++) if (count[i] >= 6 && fresh[0][i] >= NEW) can.push(S0 + i); if (can.length < 10) return null;
      const want = Math.min(many, can.length), pick = []; while (pick.length < want) pick.push(can.splice(chance(can.length), 1)[0]); const any = () => { let w; do w = W[from[S0] + chance(to[N - 1] - from[S0])]; while (w < 0); return w; }, own = (s) => W.slice(from[s], to[s]);
      const again = [0, 10, 20, 30].map((q) => { let right = 0; for (const s of pick) { const l = own(s), swap = new Set(), k = q ? Math.max(1, Math.round(l.length * q / 100)) : 0; while (swap.size < k) swap.add(chance(l.length)); for (const i of swap) { let w, t = 0; do w = any(); while (w === l[i] && ++t < 9); l[i] = w; } if (web.ask(l).fresh < NEW) right++; } return { exchanged: q, right }; });
      let made = 0; for (const s of pick) if (web.ask(own(s).map(any)).fresh >= NEW) made++; return { of: pick.length, again, made };
    }
    tell(1);
    return { text: main.text, blocks: main.blocks, chapters, passages: passagesOf(main, S, S0, sk, count, chapters), S, S0, a: Int32Array.from(sa.slice(S0)), b: Int32Array.from(sb.slice(S0)), block: Int32Array.from(sk.slice(S0)), count, fresh, place, two, held, other, bits: perSentence, newAt: [0, 1, 2].map((k) => Int32Array.from(newAt[k < scopes ? k : 0])), newFrom: [0, 1, 2].map((k) => newFrom[k < scopes ? k : 0]), words: S ? to[N - 1] - from[S0] : 0,
      earlier: earlier.map((x, k) => { const f = sx.indexOf(k), l = sx.lastIndexOf(k); return { name: x.name, from: f, to: l + 1, words: f < 0 ? 0 : to[l] - from[f] }; }), explain, rows, gone, turned, check, quote, inner: { row: W, from, to, names, R, bits, web } };
  }

  /* A chapter begins with a heading of the highest rank that stands more than once. */
  function chaptersOf(t, S0, S, sk) {
    const at = []; for (let i = 0; i < S; i++) { const b = t.blocks[sk[S0 + i]]; if (b.kind === 'head' && (!i || sk[S0 + i - 1] !== sk[S0 + i])) at.push({ i, level: b.level, name: t.text.slice(b.a, b.b).replace(/\s+/g, ' ').trim() }); }
    const levels = [...new Set(at.map((x) => x.level))].sort((a, b) => a - b), rank = levels.find((l) => at.filter((x) => x.level <= l).length > 1); if (rank === undefined) return [{ name: at.length ? at[0].name : '', from: 0, to: S, level: 0 }];
    const heads = at.filter((x) => x.level <= rank), out = []; if (heads[0].i > 0) out.push({ name: '', from: 0, level: rank }); heads.forEach((h, k) => { if (k && h.i - heads[k - 1].i === 1 && heads[k - 1].level < h.level) { out[out.length - 1] = { name: h.name, from: out[out.length - 1].from, level: h.level }; return; } out.push({ name: h.name, from: h.i, level: h.level }); });      // a title followed at once by its first chapter is one beginning
    out.forEach((c, k) => { c.to = k + 1 < out.length ? out[k + 1].from : S; }); return out;
  }
  /* A passage is a paragraph; short ones are taken together and long ones divided, so that it has some 40 to 160 words. */
  function passagesOf(t, S, S0, sk, count, chapters) {
    const starts = new Set(chapters.map((c) => c.from)), out = []; let from = 0, words = 0; const close = (to) => { if (to > from) out.push({ from, to }); from = to; words = 0; };
    for (let i = 0; i < S; i++) { const b = t.blocks[sk[S0 + i]], fresh = i && sk[S0 + i] !== sk[S0 + i - 1]; if (i && (starts.has(i) || (fresh && (b.kind === 'head' || words >= 40)) || (words + count[i] > 160 && words >= 60))) close(i); words += count[i]; } close(S); return out;
  }

  /* What is different between a sentence and the place it is laid beside. here, there: rows of words as [first, last). */
  function changes(n, m, at, as) {
    const out = [], used = new Uint8Array(m), pairs = [[-1, -1]]; for (let i = 0; i < n; i++) if (at[i] >= 0) used[at[i]] = 1; for (let i = 0; i < n; i++) if (at[i] >= 0 && as[i] !== 3) pairs.push([i, at[i]]); pairs.push([n, m]);
    const runs = (a, b, free) => { const l = []; for (let i = a; i < b; i++) if (free(i)) { if (l.length && l[l.length - 1][1] === i) l[l.length - 1][1]++; else l.push([i, i + 1]); } return l; };
    for (let k = 0; k + 1 < pairs.length; k++) { const [i0, j0] = pairs[k], [i1, j1] = pairs[k + 1]; if (i0 >= 0 && as[i0] === 2) out.push({ kind: 'form', here: [i0, i0 + 1], there: [j0, j0 + 1] }); const h = runs(i0 + 1, i1, (i) => at[i] < 0), t = runs(j0 + 1, j1, (j) => !used[j]); while (h.length || t.length) { const x = h.shift(), y = t.shift(); out.push({ kind: x && y ? 'exchanged' : x ? 'added' : 'left', here: x || [0, 0], there: y || [0, 0] }); } }
    for (let i = 0; i < n; i++) if (at[i] >= 0 && as[i] === 3) { let e = i + 1; while (e < n && as[e] === 3 && at[e] === at[e - 1] + 1) e++; out.push({ kind: 'moved', here: [i, e], there: [at[i], at[i] + e - i] }); i = e - 1; } return out;
  }

  /* ---- what is left when everything already said is taken out ----------------------------------------------- */

  /* r: what read() gave (its plain values are enough). most: sentences with less new than this are left out. Gives, in the
     order of the text, { s } for a sentence that stays, { head } for a heading over something that stays, and
     { gap: [from, to], place } for sentences that were left out; with { under } when these are all that stood under a heading. */
  function left(r, { scope = 0, most = SAME } = {}) {
    const out = [], fresh = r.fresh[scope], head = (i) => r.blocks[r.block[i]].kind === 'head', stays = (i) => fresh[i] > most;
    for (let i = 0; i < r.S; i++) {
      if (head(i)) {
        const level = r.blocks[r.block[i]].level; let j = i + 1, any = false, some = false; for (; j < r.S && !(head(j) && r.blocks[r.block[j]].level <= level); j++) if (!head(j)) { some = true; if (stays(j)) { any = true; break; } }
        if (any || (!some && stays(i))) out.push({ head: i }); else { let k = i; while (k < j - 1 && head(k)) k++; out.push({ gap: [i, j], place: r.place[scope][k], under: i, changed: r.earlier.length > 0 && fresh[i] > SAME }); i = j - 1; }
      } else if (stays(i)) out.push({ s: i }); else { const l = out[out.length - 1]; if (l && l.gap && l.under === undefined) l.gap[1]++; else out.push({ gap: [i, i + 1], place: r.place[scope][i] }); }
    } return out;
  }
  /* The number or dash of a list that stands before a sentence, if it is the first of its line. */
  const markOf = (r, i) => { const b = r.blocks[r.block[i]]; return r.a[i] > b.a && b.kind !== 'head' && MARK.test(r.text.slice(b.a, r.a[i])) ? r.text.slice(b.a, r.a[i]).trim() + ' ' : ''; };
  /* The same as plain text, to be saved. */
  function leftText(r, items, { title = '', where = () => '', nearly = false } = {}) {
    const say = (i) => flat(r.text.slice(r.a[i], r.b[i])), many = ([a, b]) => { let k = 0; for (let i = a; i < b; i++) if (r.blocks[r.block[i]].kind !== 'head') k++; return k; }, listed = new Set(), said = (k) => (k === 1 ? 'one sentence' : k + ' sentences'); let out = title ? title + '\n\n' : '', block = -1, open = false;
    for (const x of items) {
      if (x.head !== undefined) { out += (open ? '\n\n' : '') + '#'.repeat(r.blocks[r.block[x.head]].level || 1) + ' ' + say(x.head) + '\n\n'; open = false; block = -1; continue; }
      if (x.gap) { const k = many(x.gap), at = where(x); if (!k && x.under === undefined) continue; if (x.under !== undefined) { out += (open ? '\n\n' : '') + `[${nearly ? 'Only what was said before, or nearly so,' : 'Nothing new'} under \u201c${say(x.under)}\u201d${x.changed ? ', a heading that is new or changed' : ''}${k ? `: ${said(k)} left out${at ? ', ' + at : ''}` : ''}]\n\n`; open = false; block = -1; continue; } out += (open ? ' ' : '') + `[${said(k)} left out${at ? ', ' + at : ''}]`; open = true; continue; }
      const b = r.block[x.s]; if (open) out += block >= 0 && b !== block ? (r.blocks[b].kind === 'line' || r.blocks[b].kind === 'code' ? '\n' : '\n\n') : ' '; if (!listed.has(b)) { listed.add(b); out += markOf(r, first(r, x.s)); } out += say(x.s); open = true; block = b;
    } return out.trim() + '\n';
  }
  const first = (r, i) => { while (i && r.block[i - 1] === r.block[i]) i--; return i; };

  /* ---- how much new a part brings, and where a text stands still ---------------------------------------------- */

  /* The share that is new in the sentences from a up to b, each weighed by its words; headings are not counted. */
  function share(r, a, b, scope = 0) { let x = 0, n = 0; for (let i = a; i < b; i++) if (r.blocks[r.block[i]].kind !== 'head') { x += r.fresh[scope][i] * r.count[i]; n += r.count[i]; } return n ? x / n : null; }
  /* The longest stretch of sentences that were all said before, word for word or nearly, and the first one after it. One that
     is partly new does not break the stretch. */
  function still(r, scope = 0) {
    const f = r.fresh[scope], s = []; for (let i = 0; i < r.S; i++) if (r.blocks[r.block[i]].kind !== 'head') s.push(i); let best = null;
    for (let i = 0; i < s.length; i++) {
      if (f[s[i]] >= NEARLY) continue; let last = i, words = r.count[s[i]], j = i + 1; for (let w = words; j < s.length; j++) { w += r.count[s[j]]; if (f[s[j]] < NEARLY) { last = j; words = w; } else if (f[s[j]] >= NEW || j - last > 1) break; }
      if (last > i && (!best || words > best.words)) best = { from: s[i], to: s[last] + 1, many: last - i + 1, words, moves: last + 1 < s.length ? s[last + 1] : -1 }; i = last;
    } return best;
  }
  /* Do the sentences of a passage stand together as before? Of all neighbours in it, the share that did not stand next to
     each other in an earlier place. Sentences said before can still be put together anew. */
  function joined(r, a, b, scope = 0) { let n = 0, x = 0; for (let i = a; i + 1 < b; i++) { if (r.blocks[r.block[i]].kind === 'head' || r.blocks[r.block[i + 1]].kind === 'head') continue; n++; const p = r.place[scope][i], q = r.place[scope][i + 1]; if (r.fresh[scope][i] >= NEARLY || r.fresh[scope][i + 1] >= NEARLY || q - p < 0 || q - p > 2) x++; } return n ? x / n : null; }

  /* ---- files ------------------------------------------------------------------------------------------------ */

  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', lsquo: '\u2018', rsquo: '\u2019', sbquo: '\u201a', ldquo: '\u201c', rdquo: '\u201d', bdquo: '\u201e', laquo: '\u00ab', raquo: '\u00bb', shy: '', zwnj: '\u200c', zwj: '\u200d', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', middot: '\u00b7', bull: '\u2022', deg: '\u00b0', euro: '\u20ac', pound: '\u00a3', sect: '\u00a7', para: '\u00b6', times: '\u00d7', szlig: '\u00df', aelig: '\u00e6', AElig: '\u00c6', oslash: '\u00f8', Oslash: '\u00d8', oelig: '\u0153', minus: '\u2212', plusmn: '\u00b1', divide: '\u00f7', le: '\u2264', ge: '\u2265', ne: '\u2260', asymp: '\u2248', larr: '\u2190', rarr: '\u2192', frac12: '\u00bd', frac14: '\u00bc', frac34: '\u00be', sup1: '\u00b9', sup2: '\u00b2', sup3: '\u00b3', permil: '\u2030', micro: '\u00b5', yen: '\u00a5', cent: '\u00a2', iexcl: '\u00a1', iquest: '\u00bf', ordf: '\u00aa', ordm: '\u00ba', prime: '\u2032', Prime: '\u2033', lsaquo: '\u2039', rsaquo: '\u203a', eth: '\u00f0', thorn: '\u00fe' };
  const OVER = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327', ring: '\u030a', caron: '\u030c' };
  const signs = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => { if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; } const o = /^([a-z])(acute|grave|circ|uml|tilde|cedil|ring|caron)$/i.exec(e); return o ? (o[1] + OVER[o[2].toLowerCase()]).normalize('NFC') : NAMED[e] ?? m; });
  const bare = (t) => t.replace(/<[^>]*>/g, ''), neat = (t) => t.replace(/[ \t\u00a0]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  /* A web page as plain text, its headings marked with # signs. */
  function web(h) {
    const kept = []; h = h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|head|template|svg|noscript|nav|iframe|object)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/gi, (_, t) => `<p>\u0001${kept.push(signs(bare(t.replace(/<br\b[^>]*>/gi, '\n')))) - 1}\u0001<p>`);
    h = h.replace(/\s+/g, ' ').replace(/<h([1-6])\b[^>]*>(.*?)<\/h\1\s*>/gi, (_, n, t) => `\n\n${'#'.repeat(+n)} ${bare(t.replace(/<(?:br|p|div)\b[^>]*>/gi, ' ')).trim()}\n\n`).replace(/<br\b[^>]*>/gi, '\n').replace(/<\/t[dh]\s*>/gi, '\t').replace(/<\/?tr\b[^>]*>/gi, '\n').replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/?(?:p|div|section|article|header|footer|main|aside|blockquote|table|ul|ol|dl|dd|dt|figure|figcaption|address|form|fieldset|details|summary|hr|body)\b[^>]*>/gi, '\n\n');
    return neat(signs(bare(h))).replace(/\n*\u0001(\d+)\u0001\n*/g, (_, i) => '\n\n```\n' + kept[i].replace(/^\n+|\s+$/g, '') + '\n```\n\n').trim();
  }
  /* The running text of a Word file. Headings are known by the rank their style has. What was struck out while changes were
     tracked is left out. */
  function word(x, styles) {
    const style = new Map(); for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) { const o = /<w:outlineLvl\s+w:val="(\d)"/.exec(m[2]), h = /<w:name\s+w:val="heading (\d)"/i.exec(m[2]), t = /<w:name\s+w:val="title"/i.test(m[2]), on = /<w:basedOn\s+w:val="([^"]+)"/.exec(m[2]); style.set(m[1], { rank: h ? +h[1] : o && +o[1] < 9 ? +o[1] + 1 : t ? 1 : 0, on: on && on[1] }); }
    const rank = (id) => { for (let i = 0; i < 9 && id; i++) { const s = style.get(id); if (!s) break; if (s.rank) return s.rank; id = s.on; } return 0; };
    x = x.replace(/<w:(del|moveFrom)\b[\s\S]*?<\/w:\1>/g, '').replace(/<w:instrText\b[\s\S]*?<\/w:instrText>/g, '').replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, '').replace(/<\/w:tc>/g, '\u0002').replace(/<\/w:tr>/g, '\u0003').replace(/[\r\n]+/g, ' ');
    let out = ''; for (const p of x.split('</w:p>')) { const id = /<w:pStyle\s+w:val="([^"]+)"/.exec(p), own = /<w:outlineLvl\s+w:val="(\d)"/.exec(p), r = Math.min(6, own && +own[1] < 9 ? +own[1] + 1 : id ? rank(id[1]) : 0), t = signs(bare(p.slice(Math.max(0, p.lastIndexOf('<w:p>'), p.lastIndexOf('<w:p '))).replace(/<w:tab\b[^>]*\/?>/g, '\t').replace(/<w:(?:br|cr)\b[^>]*\/?>/g, '\n'))); out += bare(p.slice(0, Math.max(0, p.lastIndexOf('<w:p>'), p.lastIndexOf('<w:p ')))).trim() + (r && t.trim() ? '#'.repeat(r) + ' ' + t.replace(/\s+/g, ' ').trim() : (/<w:numPr\b/.test(p) && t.trim() ? '- ' : '') + t) + '\n\n'; }
    return neat(out.replace(/\s*\u0002\s*/g, '\t').replace(/[\t ]*\u0003\s*/g, '\n'));
  }
  /* Bytes to letters: UTF-8 if they are that, also when a few of them are damaged; UTF-16, with its mark or without; what a web
     page says of itself; otherwise the old Western table. Nothing is misread in silence: `tell` is told where this is a guess.
     Where most letters outside the plain ones stand three and more in a row, as in Greek or Russian, the table is not the
     Western one, and they are refused. Single ones, as in Polish or Turkish, cannot be told from Western ones. */
  function letters(b, tell = () => {}) {
    const as = (name, how) => new TextDecoder(name, how).decode(b); if (b[0] === 0xff && b[1] === 0xfe) return as('utf-16le'); if (b[0] === 0xfe && b[1] === 0xff) return as('utf-16be');
    const zero = [0, 0], n = Math.min(b.length, 4096); for (let i = 0; i < n; i++) if (!b[i]) zero[i & 1]++; if (zero[0] + zero[1] > n * .02) { if (!zero[0]) return as('utf-16le'); if (!zero[1]) return as('utf-16be'); throw new Error('This is not a text.'); }
    try { return as('utf-8', { fatal: true }); } catch { /* then something else, or damaged */ }
    const t = as('utf-8'), bad = t.split('\ufffd').length - 1; if ((t.match(/[^\u0000-\u007f]/g) || []).length > 5 * bad) { tell(`${bad === 1 ? 'One letter of it is' : bad + ' letters of it are'} damaged and ${bad === 1 ? 'stands' : 'stand'} here as \ufffd.`); return t; }
    const says = /<(?:meta|\?xml)\b[^>]*?(?:charset|encoding)\s*=\s*["']?\s*([\w-]+)/i.exec(String.fromCharCode(...b.subarray(0, 2048))); if (says) try { return as(says[1]); } catch { /* a table nobody knows */ }
    let far = 0, run = 0, long = 0; for (const x of b) if (x > 127) { far++; run++; if (run === 3) long += 3; else if (run > 3) long++; } else run = 0; if (long > far / 2) throw new Error('Its letters are written in an old way that this page does not know. Open it in the program it was made with and save it as UTF-8.');
    tell('It is written in an old way. Should letters in it look wrong, save it as UTF-8 and open it again.'); return as('windows-1252');
  }
  /* The parts of a packed file whose names are wanted. */
  async function unpack(b, want) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = new Map(), low = Math.max(0, b.length - 65558); let e = b.length - 22; while (e >= low && v.getUint32(e, true) !== 0x06054b50) e--; if (e < low) throw new Error('This file is damaged: its end is missing.');
    let at = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true), room = 3e8;
    while (n-- > 0 && at + 46 <= b.length && v.getUint32(at, true) === 0x02014b50) {
      const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nl = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true), name = letters(b.subarray(at + 46, at + 46 + nl)); at += 46 + nl + v.getUint16(at + 30, true) + v.getUint16(at + 32, true); if (!want.test(name) || start + 30 > b.length) continue;
      const s = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), body = b.subarray(s, s + size); if (how === 0) { out.set(name, body); continue; } if (how !== 8) throw new Error('This file is packed in a way this page does not know.');
      const parts = [], r = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (;;) { const { done, value } = await r.read().catch(() => { throw new Error('This file is damaged and cannot be unpacked.'); }); if (done) break; if ((room -= value.length) < 0) throw new Error('This file unpacks to more than the page can hold.'); parts.push(value); }
      const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let q = 0; for (const p of parts) { all.set(p, q); q += p.length; } out.set(name, all);
    } return out;
  }
  const MOST = 5e6;                                                     // letters of all texts together; more would need more memory than a page can count on
  /* A file as text: .txt, .md, .html, .docx. Says why, when it cannot be read, and tells what a person should know of how it was read. */
  async function open(name, bytes, tell) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), begins = String.fromCharCode(...b.subarray(0, 5)); let t;
    if (begins.startsWith('PK')) { const p = await unpack(b, /^word\/(document|styles)\.xml$/); if (!p.has('word/document.xml')) throw new Error('This is a packed file, but not a Word file (.docx).'); t = word(letters(p.get('word/document.xml')), p.has('word/styles.xml') ? letters(p.get('word/styles.xml')) : ''); }
    else if (begins === '%PDF-') throw new Error('This page cannot read PDF. Open the file, mark its text, copy it and paste it here.');
    else if (begins === '{\\rtf' || b[0] === 0xd0 && b[1] === 0xcf) throw new Error('This page cannot read this kind of file. Open it in the program it was made with and save it as .docx or .txt.');
    else { t = letters(b, tell); if (/\.x?html?$/i.test(name) || /^\s*(?:<!doctype html|<html)/i.test(t)) t = web(t); }
    if (!/[\p{L}\p{N}]/u.test(t)) throw new Error('There are no words in it.'); return tidy(t);
  }

  /* ---- examples ------------------------------------------------------------------------------------------------- */

  /* Made up to show what the page does. No bridge, library or workshop like these is meant. */
  const EXAMPLES = [
    { name: 'A report that says some things twice', text: `# The footbridge

## What we were asked

The council asked us whether the footbridge over the mill stream should be repaired or taken away. We walked over it in every kind of weather and spoke with forty people who use it. Most of them cross it twice a day, to school, to work or to the baker. Nobody could remember who had built it. The bridge is old and has to be cared for.

## What we found

The boards are sound, but the iron below them has begun to rust. One needs no ladder to see it. Two of the four posts stand in soft ground. The railing is loose on the side of the mill, where children lean on it to look at the fish. A repair would take three weeks and cost as much as one winter of salting the roads. The bridge is old and has to be cared for.

## What people told us

The council asked us whether the footbridge over the mill stream should be repaired or taken away. We spoke with forty people who use it, and walked over it in every kind of weather. Most of them cross it twice a day, to work, to school or to the market. The boards are sound, but the iron below them has commenced to rust. Two of the four posts stand in very soft ground. On the side of the mill the railing is loose. A repair would take three weeks and cost as much as one winter of salting the roads. The bridge is old and has to be cared for.

## What nobody had told us

Then a girl of nine asked why the bridge stands exactly here and not further down, where the stream is narrow. We had no answer. In the papers of the mill we found one. A ferryman once had his hut at this bend, and whoever wanted to cross had to wait for him. While they waited they talked, traded onions and arranged marriages. When he died, his neighbours laid the first planks at the place where they were used to meeting.

So the bridge did not bring the two sides together. They had met long before, and the bridge followed them. The bridge needs the people. Whoever takes it away saves some iron and loses the only place where the upper and the lower village still have to say good morning.

## What we propose

A repair would take three weeks and cost as much as one winter of salting the roads. We propose to begin before the first frost. The two posts in soft ground should stand on stone. Where the hut of the ferryman stood we would put a bench, so that somebody can wait there again. The bridge is old and has to be cared for.` },
    { name: 'This year’s report, held against last year’s', text: `# The library in the old bakery, 2026

The library in the old bakery was open on 214 days this year. 1,310 people came, a third of them children. We lent 4,870 books and lost eleven.

The oven is still the warmest place in the house, and most visitors sit there first. Thanks to the baker’s family the rent has not changed. The roof was repaired in spring.

Our reading group met every second Tuesday. In autumn the group did something it had never done: it read a book aloud to the end, without stopping, in one night and one morning. Forty people came for an hour and stayed for six. Since then the oldest members and the pupils of the evening school lend each other books that the library does not own.

Next year we want to buy a second lamp for the reading corner. We thank everyone who gave time, money or books.`, earlier: [{ name: 'Report of 2025', text: `# The library in the old bakery, 2025

The library in the old bakery was open on 198 days this year. 1,120 people came, a third of them children. We lent 4,310 books and lost seven.

The oven is still the warmest place in the house, and most visitors sit there first. Thanks to the baker’s family the rent has not changed. The roof leaks above the shelf with the maps.

Our reading group met every second Tuesday. In autumn it read three novels and quarrelled about the last one.

Next year we want to repair the roof. We thank everyone who gave time, money or books.` }] },
    { name: 'A contract in its second version', text: `# Lease of a workshop

1. The owner lets the workshop in the back yard to the tenant for two years.
2. The rent is 420 a month. It is paid by the fifth day of each month.
3. The tenant may use the machines that belong to the workshop. The tenant returns them in the state in which they were found.
4. The owner sees to the roof, the pipes and the wiring. Small repairs up to 80 are paid by the tenant.
5. The tenant may not work with open fire.
6. The tenant may let the workshop to others.
7. Either side may end this lease with 30 days’ notice.
8. If the yard is dug up for more than a week, no rent is owed for that time.
9. Changes to this lease are made in writing.`, earlier: [{ name: 'First version', text: `# Lease of a workshop

1. The owner lets the workshop in the back yard to the tenant for two years.
2. The rent is 420 a month. It is paid by the fifth day of each month.
3. The tenant may use the machines that belong to the workshop. The tenant returns them in the state in which they were found.
4. The owner sees to the roof, the pipes and the wiring. Small repairs up to 50 are paid by the tenant.
5. The tenant may work with open fire.
6. The tenant may let the workshop to others if the owner agrees.
7. Either side may end this lease with 90 days’ notice.
8. Changes to this lease are made in writing.` }] },
    { name: 'A song with a refrain', text: `# The night train

The night train hums past the sleeping mill,
it carries the letters, it carries the bread.
A lamp in the signal house burns on the hill
for someone who has not yet gone to bed.

Roll on, roll on, and wake me at the sea,
roll on, roll on, there is somebody waiting for me.

The driver counts bridges, the stoker counts stars,
a child counts the poles till the numbers run out.
Between the third and the second of the cars
an old man is learning what knitting is about.

Roll on, roll on, and wake me at the sea,
roll on, roll on, there is somebody waiting for me.

At dawn there is salt on the window, and light.
The letters are cold and the bread is still warm.
The one I had dreamed of all through the night
is holding my own umbrella against the storm.

Roll on, roll on, you have brought me to the sea,
roll on, roll on, there is nobody waiting but me.` },
  ];

  /* ---- as a worker -------------------------------------------------------------------------------------------- */

  /* The page starts this same text a second time as a worker. All counting happens there, and the page stays free. */
  if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    let r = null; const DO = {
      open: async ({ name, bytes }) => { let note = ''; return { text: await open(name, bytes, (n) => { note = n; }), note }; }, explain: ({ i, k }) => r.explain(i, k), rows: ({ least, k }) => r.rows(least, 400, k), check: () => r.check(), quote: ({ list }) => list.map((s) => r.quote(s)),
      read: (w, tell) => { r = null; r = read(w, tell); const { explain, rows, gone, turned, check, quote, inner, ...plainly } = r; void [explain, rows, gone, turned, check, quote, inner]; return plainly; },
      gone: async () => { const mine = r, list = []; let t = performance.now(); for (const x of mine.gone()) { if (x) list.push(x); if (performance.now() - t > 40) { await new Promise((ok) => setTimeout(ok)); if (r !== mine) break; t = performance.now(); } } return { list, turned: mine.turned() }; },      // with pauses, so that other questions are answered meanwhile
    };
    self.onmessage = async ({ data: { id, what, given } }) => { try { self.postMessage({ id, ok: await DO[what](given || {}, (share) => self.postMessage({ id, share })) }); } catch (e) { self.postMessage({ id, no: e.message }); } };
  }

  return { EXAMPLES, MOST, read, open, web, word, left, leftText, markOf: (r, i) => markOf(r, first(r, i)), share, still, joined, cut, flat, pieces, words, wordsOf, alike: (a, b) => alike(lettersOf(a), lettersOf(b)), endings, repeats, foreseen, changes, Web, SAME, NEARLY, NEW, LONGEST, PART, NEAR };
});
