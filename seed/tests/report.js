/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Turns result files written by measure.js into the tables in results/ and in README.md.
 *
 *   node seed/tests/report.js <results json>
 *   node seed/tests/report.js seed/results/silesia-seed.json seed/results/silesia-others.json   (two runs of the same files, joined)
 */
const fs = require('fs');
const path = require('path');
const files = process.argv.slice(2);
if (!files.length) { console.log('node seed/tests/report.js <results json> [second results json for the same files]'); process.exit(0); }

const byName = new Map();
let level = null;
for (const f of files) {
  const R = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of R.rows) {
    const k = path.basename(r.file);
    const row = byName.get(k) || { file: r.file, size: r.size, others: {} };
    if (r.seed != null) { row.seed = r.seed; row.held = r.held; row.ok = r.ok; row.tc = r.tc; row.tu = r.tu; level = R.level; }
    // the others' sizes come from the last file given that has them for this row
    const theirs = Object.keys(r.others || {}).filter((n) => r.others[n] != null);
    if (theirs.length) { row.others = {}; row.how = r.how || {}; for (const n of theirs) row.others[n] = r.others[n]; }
    byName.set(k, row);
  }
}
const rows = [...byName.values()];
const names = [];
for (const r of rows) for (const n of Object.keys(r.others)) if (!names.includes(n)) names.push(n);
const num = (v) => v.toLocaleString('en-US');
const pct = (a, b) => { const d = (a / b - 1) * 100; return (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(Math.abs(d) < 0.95 ? 2 : 1) + '%'; };

console.log('| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |');
console.log('|---|---:|---:|---|---:|---|');
let tSize = 0, tSeed = 0, tBest = 0, wins = 0, losses = 0;
const tot = {};
for (const r of rows) {
  let bn = null, bv = Infinity;
  for (const n of names) if (r.others[n] != null && r.others[n] < bv) { bv = r.others[n]; bn = n; }
  tSize += r.size; tSeed += r.seed || 0; tBest += bv < Infinity ? bv : 0;
  if (r.seed != null && bv < Infinity) { if (r.seed < bv) wins++; else if (r.seed > bv) losses++; }
  for (const n of names) if (n !== 'xz -9e x86') tot[n] = (tot[n] || 0) + (r.others[n] == null ? NaN : r.others[n]);
  const against = bv === Infinity || r.seed == null ? '-' : Math.abs(r.seed - bv) < 100 || r.size < 5000 ? pct(r.seed, bv) + ` (${r.seed - bv > 0 ? '+' : '−'}${Math.abs(r.seed - bv)} bytes)` : pct(r.seed, bv);
  console.log(`| ${path.basename(r.file)} | ${num(r.size)} | ${r.seed == null ? '-' : num(r.seed)}${r.held ? ' (held)' : ''} | ${bn ? bn + ' ' + num(bv) : '-'} | ${against} | ${r.ok === undefined ? 'not run' : r.ok ? 'exact' : 'FAILED'} |`);
}
console.log(`\nSeed smaller than every other on ${wins} of ${rows.length} files, larger on ${losses}.\n`);
console.log('| Compressor and setting | Total bytes for all files | Seed against it |');
console.log('|---|---:|---:|');
console.log(`| **Seed** (level ${level}) | **${num(tSeed)}** | |`);
for (const n of Object.keys(tot).sort((a, b) => tot[a] - tot[b])) if (!Number.isNaN(tot[n])) console.log(`| ${n} | ${num(tot[n])} | ${pct(tSeed, tot[n])} |`);
if (tBest) console.log(`| (each file's own best of the others) | ${num(tBest)} | ${pct(tSeed, tBest)} |`);
console.log(`| (the files themselves) | ${num(tSize)} | ${pct(tSeed, tSize)} |`);
const timed = rows.filter((r) => r.tc);
if (timed.length) {
  let bytes = 0, tc = 0, tu = 0;
  for (const r of timed) { bytes += r.size; tc += r.tc; tu += r.tu || 0; }
  console.log(`\nSeed time, summed over files (several files were running at once, so each was slower than alone): condense ${tc.toFixed(0)} s, unfold ${tu.toFixed(0)} s, for ${num(bytes)} bytes.`);
}
