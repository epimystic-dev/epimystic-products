/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of tests/test.js: the rules of absence once more, by the plain definition. One condition after the other, one row after the other, and the chance as an exact fraction. */
'use strict';
module.exports = (N, start) => {
  let seed = start >>> 0; const rnd = (n) => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n); };
  const known = new Map(), choose = (n, k) => { if (k < 0 || k > n) return 0n; const key = n * 1000 + k; if (!known.has(key)) { let r = 1n; for (let i = 0; i < Math.min(k, n - k); i++) r = r * BigInt(n - i) / BigInt(i + 1); known.set(key, r); } return known.get(key); };
  const over = (n, e, k, a) => { let s = 0n; for (let i = a; i <= Math.min(e, k); i++) s += choose(e, i) * choose(n - e, k - i); return s; };      // of all ways to lay k rows among n, those in which at least a of the e places fall into them
  function columns() { const rows = 12 + rnd(50), cols = 3 + rnd(4); return [rows, cols, Array.from({ length: cols }, () => { const k = rnd(4), few = 2 + rnd(5); return Array.from({ length: rows }, () => (k < 2 ? 'abcdefg'[rnd(few)] + 'x' : k === 2 ? (rnd(14) ? String(1 + rnd(9)) : '99') : `2024-0${1 + rnd(9)}-1${rnd(10)}`)); })]; }
  const written = (T, rows) => [T.map((_, c) => 'col' + c).join(','), ...Array.from({ length: rows }, (_, r) => T.map((k) => k[r]).join(','))].join('\n');
  return {
    /* a table made by chance: holes anywhere, by a rule with a few exceptions, from some row on, or where another column is filled */
    made() { const [rows, cols, T] = columns(); for (let c = 0; c < cols; c++) { const how = rnd(7), b = rnd(cols); if (how === 0) for (let r = 0; r < rows; r++) { if (!rnd(4)) T[c][r] = ''; } else if (how === 1 && b !== c) { const v = T[b][rnd(rows)]; for (let r = 0; r < rows; r++) if (T[b][r] === v ? rnd(12) : !rnd(20)) T[c][r] = ''; } else if (how === 2) { const from = rnd(rows); for (let r = 0; r < rows; r++) if ((r >= from) !== !rnd(15)) T[c][r] = ''; } else if (how === 3 && b !== c) { const v = [...T[b]].sort()[rnd(rows)]; for (let r = 0; r < rows; r++) if (T[b][r] >= v && rnd(15)) T[c][r] = '-'; } else if (how === 4 && b !== c) { for (let r = 0; r < rows; r++) if (T[b][r] !== '' && rnd(15)) T[c][r] = ''; } else if (how === 5 && b !== c) { const some = new Set([...new Set(T[b])].filter(() => rnd(2))); for (let r = 0; r < rows; r++) if (some.has(T[b][r]) && rnd(20)) T[c][r] = ''; } } return written(T, rows); },
    /* and one in which the holes lie anywhere, so that no rule is true */
    chance() { const [rows, cols, T] = columns(); for (let c = 0; c < cols; c++) { const part = rnd(3) * (5 + rnd(40)); for (let r = 0; r < rows; r++) if (rnd(100) < part) T[c][r] = ''; } return written(T, rows); },
    exact(n, e, k, a) { return Number(over(n, e, k, a) * 10n ** 30n / choose(n, k)) / 1e30; },
    compare(A) {
      const T = A.table, R = [...Array(T.rows).keys()], text = (c, r) => T.cols[c].texts[T.cols[c].codes[r]], forms = A.cols.flatMap((c) => c.forms).filter((f) => f.n >= 3), found = []; let tried = 0;
      const rowsOf = (test) => A.cols.map((c) => { const s = new Set(); for (const f of c.forms) if (test(f)) for (const r of f.rows) s.add(r); return s; }), nothing = rowsOf((f) => f.key !== 'zero' && f.key !== 'text' && !f.key.startsWith('is ')), doubted = rowsOf((f) => f.open && f.key.startsWith('is '));
      for (const f of forms) {
        const E = new Set(f.rows), test = (by, op, what, on) => { let k = 0, a = 0; for (const r of R) if (on(r)) { k++; if (E.has(r)) a++; } return { f, by, op, what, a, k, b: k - a, c: E.size - a, where: 10 * (k - a) <= k, only: 10 * (E.size - a) <= E.size }; }, best = (l) => l.reduce((x, y) => (y.b + y.c < x.b + x.c || (y.b + y.c === x.b + x.c && y.a > x.a) ? y : x));
        for (let b = 0; b < T.cols.length; b++) if (b !== f.c) {
          const full = R.filter((r) => !nothing[b].has(r)), sure = full.filter((r) => !doubted[b].has(r)), vals = [...new Set(sure.map((r) => text(b, r)))], often = vals.filter((v) => sure.filter((r) => text(b, r) === v).length >= 3), is = (v) => test(b, 'is', v, (r) => !nothing[b].has(r) && text(b, r) === v);
          tried += often.length * (vals.length > 2 ? 2 : 1); found.push(...often.map(is)); if (vals.length > 2) found.push(...often.map((v) => test(b, 'not', v, (r) => nothing[b].has(r) || text(b, r) !== v)));
          if (vals.length > 2 && vals.length <= 12) { const set = vals.filter((v) => { const x = is(v); return x.k > 1 && x.where; }); if (set.length > 1) found.push({ ...test(b, 'in', set.slice().sort().join('|'), (r) => !nothing[b].has(r) && set.includes(text(b, r))), ways: 2n ** BigInt(vals.length) }); }
          if (nothing[b].size >= 3 && full.length >= 3) { tried += 2; found.push(test(b, 'empty', '', (r) => nothing[b].has(r)), test(b, 'filled', '', (r) => !nothing[b].has(r))); }
          if (['number', 'date'].includes(A.cols[b].type)) { const num = (r) => A.cols[b].num[T.cols[b].codes[r]], line = [...new Set(sure.map(num).filter((x) => !Number.isNaN(x)))].sort((x, y) => x - y), counts = (r) => !nothing[b].has(r) && !doubted[b].has(r); if (line.length >= 5) { tried += 2 * (line.length - 1); found.push(best(line.slice(1).map((v) => test(b, 'from', v, (r) => counts(r) && num(r) >= v))), best(line.slice(0, -1).map((v) => test(b, 'upto', v, (r) => counts(r) && num(r) <= v)))); } }
        }
        if (T.rows >= 10) { tried += 2 * (T.rows - 1); found.push(best(R.slice(1).map((v) => test(-1, 'from', v, (r) => r >= v))), best(R.slice(0, -1).map((v) => test(-1, 'upto', v, (r) => r <= v)))); }
      }
      tried = Math.max(1, tried); const rules = found.filter((x) => x.a >= 3 && x.k < T.rows && x.f.n < T.rows && (x.where || (x.only && x.op !== 'not')) && over(T.rows, x.f.n, x.k, x.a) * BigInt(tried) * (x.ways || 1n) * 100n <= choose(T.rows, x.k));
      const cell = (c, i) => T.cols[c].texts[i], key = (f, r, what) => [f.c, f.key, r.by, r.op, what, r.a, r.b, r.c, r.k, r.where, r.only].join(' '), quick = A.cols.flatMap((c) => c.forms).flatMap((f) => f.rules.map((r) => key(f, r, r.by < 0 ? r.row : r.op === 'from' || r.op === 'upto' ? r.v : r.op === 'in' ? r.values.map((v) => cell(r.by, v)).sort().join('|') : r.values ? cell(r.by, r.values[0]) : ''))).sort(), plain = rules.map((r) => key(r.f, r, r.what)).sort();
      return { rules, tried, different: tried !== A.tried ? `${A.tried} conditions and ${tried}` : quick.join('\n') === plain.join('\n') ? '' : JSON.stringify([quick.filter((x) => !plain.includes(x)).slice(0, 3), plain.filter((x) => !quick.includes(x)).slice(0, 3)]) };
    },
  };
};
