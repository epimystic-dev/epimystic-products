/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Makes the white paper of Epimystic Seed in the house look.
 *
 *   node seed/product/whitepaper.js
 *
 * The figures in the tables and drawings are not typed by hand. Measured sizes and times are read from seed/results, the
 * published figures from seed/results/published-2026-11-25.md, the speed table and the test counts from seed/README.md,
 * and the memory from seed.js itself. Where a sentence depends on them, the program checks it and stops if it no longer
 * holds. What was found on the way, such as the first lead of 16.4%, stands in no result file and is typed.
 *
 * It writes product/whitepaper.html and prints it to "Epimystic Seed - White Paper.pdf" with Chrome or Edge. Before
 * printing it asks the browser whether every page holds its text, and stops if one does not.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { NOTE } = require('../../studio/build.mjs');
const { signed } = require('../../studio/browser.mjs');

const HERE = __dirname;
const ROOT = path.join(HERE, '..');
const RESULTS = path.join(ROOT, 'results');
const Seed = require(path.join(ROOT, 'seed.js'));
const read = (f) => JSON.parse(fs.readFileSync(path.join(RESULTS, f), 'utf8'));
const must = (ok, what) => { if (!ok) throw new Error('The figures no longer match the words: ' + what + '. Rewrite that passage in whitepaper.js.'); };

const DATE = '28 December 2026';                         // the day this edition was written
const MACHINE = 'a processor of 2022, 16 GB of memory, Windows 11';   // the computer the results were made on (they do not record it)
const TOOLS = { gzip: 'zlib 1.3', bzip2: '1.0.8', zstd: '1.5.7', brotli: '1.2', xz: '5.8.2', sevenZip: '26.00' };

const NAMES = { '7z ppmd': '7-Zip PPMd', '7z lzma2': '7-Zip LZMA2', 'xz -9e': 'xz', 'brotli 11': 'Brotli', 'zstd 22': 'Zstandard', 'bzip2 -9': 'bzip2', 'gzip -9': 'gzip' };
const mb = (bytes, d = 1) => (bytes / 1e6).toFixed(d);
const num = (v) => Math.round(v).toLocaleString('en-US');
const n0 = (s) => Number(String(s).replace(/,/g, ''));
const day = (iso) => { const d = new Date(iso); return d.getUTCDate() + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };

/* ==========================================================================
 * The figures
 * ======================================================================== */

/* one set of files: Seed's total, each other's total, and Seed against each file's own best of the others */
function gather(seedFile, othersFile) {
  const S = read(seedFile), O = read(othersFile);
  const seedBy = {}; for (const r of S.rows) seedBy[r.file] = r;
  let size = 0, seed = 0, best = 0, wins = 0, ties = 0, exact = 0;
  const tot = {}; const per = [];
  for (const r of O.rows) {
    const s = seedBy[r.file];
    let b = Infinity, who = '';
    for (const n of Object.keys(r.others)) { tot[n] = (tot[n] || 0) + r.others[n]; if (r.others[n] < b) { b = r.others[n]; who = n; } }
    size += r.size; seed += s.seed; best += b;
    if (s.seed < b) wins++;
    if (s.seed === b) ties++;
    if (s.ok) exact++;
    per.push({ file: r.file, size: r.size, seed: s.seed, held: s.held, best: b, who: NAMES[who] || who, lead: (1 - s.seed / b) * 100, tc: s.tc, tu: s.tu });
  }
  const others = Object.keys(tot).map((n) => ({ name: NAMES[n] || n, bytes: tot[n] })).sort((a, b) => a.bytes - b.bytes);
  return { level: S.level, node: S.node, when: S.when, files: O.rows.length, size, seed, best, wins, ties, exact, others, per, lead: (1 - seed / best) * 100 };
}
const silesia = gather('silesia-seed.json', 'silesia-others.json');
const enwik = gather('enwik8-seed-level7.json', 'enwik8-others.json');
const enwik9 = read('enwik8-seed-level9.json').rows[0];
const corpus = gather('corpus-seed.json', 'corpus-others.json');
const extremes = gather('extremes-seed.json', 'extremes-others.json');
const sets = [silesia, enwik, corpus, extremes];
const allFiles = sets.reduce((a, s) => a + s.files, 0);
const allExact = sets.reduce((a, s) => a + s.exact, 0);
must(allExact === allFiles && enwik9.ok, 'every measured file unfolded exactly');
must(sets.every((s) => s.ties === 0), 'no file came out the same size as the best of the others');
must(sets.every((s) => s.level === 7 && day(s.when) === day(corpus.when)), 'all four sets were measured at level 7 on one day');
must(silesia.wins === silesia.files && enwik.wins === 1, 'Seed is smaller on every Silesia file and on enwik8');
const MEASURED = day(corpus.when);
const NODE = corpus.node.replace(/^v/, '').split('.').slice(0, 2).join('.');
const of = (set, name) => { const p = set.per.find((x) => x.file === name); if (!p) throw new Error('No result for ' + name); return p; };
const range = (v) => { const s = v.slice().sort((a, b) => a - b); return [s[0], s[s.length - 1]]; };

/* the mixed files, by kind */
const span = (names) => { const [lo, hi] = range(names.map((n) => of(corpus, n).lead)).map(Math.round); return lo === hi ? lo + '%' : lo + ' to ' + hi + '%'; };
const KINDS = [
  ['system log', span(['log_setupapi.log'])],
  ['picture, as a bitmap', span(['image_photo.bmp'])],
  ['JSON', span(['json_tokenizer.json'])],
  ['database', span(['db_sqlite2m.db', 'db_sqlite8m.db'])],
  ['program code', span(['code_js2m.js', 'code_tool.js'])],
  ['program files', span(['bin_kernel32.dll', 'bin_python315.dll', 'bin_sqlite3.dll'])],
  ['text', span(['text_long.txt', 'text_part1.txt', 'text_part2.txt'])],
  ['sound', span(['audio_ring05.wav'])],
];
const ordinary = corpus.per.filter((p) => p.size > 100000 && !/synth|pdf|jpg/.test(p.file));
must(ordinary.every((p) => p.seed < p.best), 'Seed is smaller on every ordinary mixed file over 100 KB');
const ordLead = range(ordinary.map((p) => p.lead)).map(Math.round);
const silLead = range(silesia.per.map((p) => p.lead)).map(Math.round);
const enLead7 = (1 - enwik.seed / enwik.best) * 100, enLead9 = (1 - enwik9.seed / enwik.best) * 100;

/* the files where another made the smaller form: the words below name them one by one */
const lost = [...corpus.per, ...extremes.per].filter((p) => p.seed >= p.best);
const tiny = corpus.per.filter((p) => p.seed >= p.best && p.size < 4096);
const tinyGap = range(tiny.map((p) => p.seed - p.best)), tinyPct = range(tiny.map((p) => (1 - p.best / p.seed) * 100)).map(Math.round);
const pdf = of(corpus, 'doc_text.pdf'), noise = of(corpus, 'synth_random1m.bin'), rep = of(corpus, 'synth_repeat1m.bin'), zeros1 = of(corpus, 'synth_zeros1m.bin');
const noise4 = of(extremes, 'noise4m_four_times.bin'), zeros16 = of(extremes, 'zeros_16m.bin'), text4 = of(extremes, 'text_four_times.txt');
const over = (p) => (p.seed / p.best - 1) * 100;
must(lost.length === 8 && lost.every((p) => p.who === 'Brotli'), 'eight files were lost, all to Brotli');
must(tiny.length === 3 && lost.map((p) => p.file).sort().join() === [...tiny.map((p) => p.file), 'doc_text.pdf', 'synth_random1m.bin', 'synth_repeat1m.bin', 'noise4m_four_times.bin', 'zeros_16m.bin'].sort().join(), 'the eight lost files are the ones named');
must(noise.held && over(pdf) < 0.05 && over(rep) < 0.5 && over(noise4) < 0.5 && text4.seed < text4.best, 'the small losses are as small as said');
must(corpus.files - corpus.wins === 6 && extremes.files - extremes.wins === 2, 'six mixed files and two harder cases were lost');

/* published figures, as read from the two public pages */
function tablesOf(text) {
  const out = []; let cur = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('|')) { cur = null; continue; }
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (!cur) out.push(cur = []);
    cur.push(cells);
  }
  return out;
}
const pubText = fs.readFileSync(path.join(RESULTS, 'published-2026-11-25.md'), 'utf8');
const PUB = tablesOf(pubText);
const pubRow = (t, start) => { const r = PUB[t].find((c) => c[0].startsWith(start)); if (!r) throw new Error('Published row not found: ' + start); return r; };
const pe = (start, name) => { const r = pubRow(0, start); return { name, bytes: n0(r[1]), secs: n0(r[2]) * 100e6 / 1e9, gb: n0(r[3]) / 1000, pub: true }; };
const ps = (start, name) => ({ name, bytes: n0(pubRow(1, start)[1]), pub: true });
const E = {
  cmix: pe('cmix v21', 'cmix v21'), nncp: pe('nncp v3.2', 'nncp v3.2'), paq8px: pe('paq8px_v206', 'paq8px v206'), hp12: pe('paq8hp12any', 'paq8hp12any'),
  zpaq: pe('zpaq 6.42', 'zpaq'), lpaq9m: pe('drt + lpaq9m', 'lpaq9m, after a dictionary step'), mcm: pe('mcm 0.83', 'mcm 0.83'), paq8l: pe('paq8l', 'paq8l'),
  ppmonstr: pe('ppmonstr J', 'ppmonstr J'), lpaq1: pe('lpaq1', 'lpaq1'), paq9a: pe('paq9a', 'paq9a'),
};
const SIL = {
  paq8px: ps('paq8px_v217', 'paq8px v217'), cmix: ps('precomp v0.4.7 -cn, then cmix', 'cmix v21, after precomp'), paq8pxd: ps('paq8pxd_v58', 'paq8pxd v58'), paq8l: ps('paq8l', 'paq8l'),
  zpaqP: ps('precomp v0.4.4 -cn, then zpaq', 'zpaq, after precomp'), fp8: ps('fp8', 'fp8'), zpaq: ps('zpaq 6.21', 'zpaq'), mcm: ps('mcm 0.82', 'mcm 0.82'), lpaq9m: ps('lpaq9m', 'lpaq9m'), lpaq1: ps('lpaq1', 'lpaq1'),
};
const mS = pubText.match(/listed (\d+) rows that day[^.]*\. (\d+) of those rows had a total below ([\d,]+)/);
const mE = pubText.match(/gave an enwik8 size for (\d+) programs that day\. (\d+) of them were below ([\d,]+)/);
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const mL7 = readme.match(/(\d+) are smaller than Seed at level 9 and (\d+) are smaller than Seed at level 7/);
must(mS && mE && mL7 && n0(mS[3]) === silesia.seed && n0(mE[3]) === enwik9.seed && mL7[1] === mE[2], 'the counts of published results below Seed were taken for these same sizes');
const cmixLead = (1 - E.cmix.bytes / enwik9.seed) * 100, pxLead = (1 - E.paq8px.bytes / enwik9.seed) * 100, pxSil = (1 - SIL.paq8px.bytes / silesia.seed) * 100;
must(cmixLead > 20 && cmixLead < 30 && pxSil > 20 && pxSil < 30, 'cmix and paq8px are about a quarter smaller');
must(E.mcm.bytes < enwik9.seed && E.mcm.secs < 60 && E.lpaq9m.bytes < enwik9.seed && E.lpaq9m.secs < 100 && E.zpaq.bytes < enwik9.seed && Math.abs(E.zpaq.secs / enwik.per[0].tc - 1) < 0.15,
  'mcm and lpaq9m are smaller and much faster, and zpaq is smaller in about the same time');

/* Silesia file by file, in thousands of bytes with the last three digits cut off, as the public page gives them */
const SILFILES = PUB[2][0].slice(1);
const silPub = (start) => pubRow(2, start).slice(1).map(n0);
const silPer = SILFILES.map((f, i) => {
  const p = of(silesia, f);
  return { file: f, seed: Math.floor(p.seed / 1000), px: silPub('paq8px')[i], cmix: silPub('precomp, then cmix')[i], paq8l: silPub('paq8l')[i], zpaq: silPub('zpaq')[i], lpaq1: silPub('lpaq1')[i], best: Math.floor(p.best / 1000) };
});
const wide = silPer.filter((r) => ['mozilla', 'ooffice', 'samba'].includes(r.file)), narrow = silPer.filter((r) => !wide.includes(r));
const behind = (r) => (r.seed / r.px - 1) * 100;
const nearFar = narrow.slice().sort((a, b) => behind(a) - behind(b));
must(wide.every((r) => r.px / r.seed > 0.5 && r.px / r.seed < 0.667) && narrow.every((r) => r.px / r.seed > 0.667), 'on mozilla, ooffice and samba paq8px makes half to two thirds of what Seed makes, and more than that on the rest');
must(nearFar.slice(0, 2).map((r) => r.file).sort().join() === 'sao,x-ray' && nearFar.slice(-2).map((r) => r.file).sort().join() === 'nci,webster', 'closest on the x-ray and the star catalogue, furthest on the chemical database and the dictionary');
const narrowRange = range(narrow.map(behind)).map(Math.round);

/* time: the speed table of the README, and the two long runs */
const TIMES = tablesOf(readme.slice(readme.indexOf('## Costs'), readme.indexOf('**Memory.**')))[0].slice(1)
  .map((c) => ({ name: c[0].replace(/\*/g, ''), make: c[1].replace(/\*| MB a second/g, ''), open: c[2].replace(/\*| MB a second/g, '') }));
const mid = (s) => { const v = s.split(' to ').map(Number); return (v[0] + v[v.length - 1]) / 2; };
const tSeed = TIMES.find((t) => t.name === 'Seed'), tBrotli = TIMES.find((t) => /Brotli/.test(t.name)), tXz = TIMES.find((t) => /xz/.test(t.name));
must(TIMES.length === 5 && tSeed && tBrotli && tXz, 'the speed table of the README has Seed and four others');
const slowerMake = (t) => mid(t.make) / mid(tSeed.make), slowerOpen = TIMES.filter((t) => t !== tSeed).map((t) => mid(t.open) / mid(tSeed.open));
must(Math.round(slowerMake(tBrotli)) === 5 && Math.abs(slowerMake(tXz) - 25) < 3 && Math.min(...slowerOpen) > 300 && Math.max(...slowerOpen) < 5000, 'five times Brotli, twenty-five times xz, hundreds to thousands of times to open');
must(Math.abs(mid(tSeed.make) - 0.13) < 0.011 && Math.abs(mid(tSeed.open) - 0.13) < 0.011, 'about 0.13 MB a second each way');
const mins = (s) => (s / 60).toFixed(1);
const e7 = enwik.per[0];

/* memory: what the model takes, from the program itself */
const MIB = 1048576, room = (n, level) => Math.round(Seed.room(n, level) / MIB);
const ROOM = [1, 3, 5, 7, 8, 9].map((L) => ({ L, a: room(1e5, L), b: room(1e6, L), c: room(1e7, L), max: room(2e9, L) }));
const room7 = room(2e9, 7), room9 = room(2e9, 9);
must(room(1e8, 7) === room7 && room(1e8, 9) === room9, 'the 100 MB text already takes the most room its level allows');
const lvl = (1 - enwik9.seed / enwik.seed) * 100;

/* the counts of the two tests, from the README */
const mT = readme.match(/`tests\/roundtrip\.js` \| (\d+) checks/), mC = readme.match(/changes seeds in ([\d,]+) ways/);
must(mT && mC, 'the README gives the counts of the two tests');
const CHECKS = mT[1], CHANGES = mC[1];

/* ==========================================================================
 * Drawings. All in one manner: thin lines, short strokes, one dot.
 * ======================================================================== */

/* the interval: each row keeps one part of the row above */
function whole() {
  const W = 400, keep = [[0.03, 0.86], [0.05, 0.90], [0.60, 0.18], [0.06, 0.88], [0.04, 0.92]];
  const said = ['as expected', 'as expected', 'a surprise', 'as expected', 'as expected'];
  let a = 0, b = W, y = 8, out = `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="k"/>`;
  out += `<text x="${W + 14}" y="${y + 3.5}">the whole</text>`;
  for (let i = 0; i < keep.length; i++) {
    const len = b - a, na = a + len * keep[i][0], nb = na + len * keep[i][1];
    y += 16;
    out += `<line x1="${a.toFixed(1)}" y1="${y}" x2="${b.toFixed(1)}" y2="${y}" class="f"/><line x1="${na.toFixed(1)}" y1="${y}" x2="${nb.toFixed(1)}" y2="${y}" class="k"/>`;
    out += `<text x="${W + 14}" y="${y + 3.5}">${said[i]}</text>`;
    a = na; b = nb;
  }
  y += 16;
  out += `<circle cx="${((a + b) / 2).toFixed(1)}" cy="${y}" r="3.4"/><text x="${W + 14}" y="${y + 3.5}" class="ink">the seed</text>`;
  return `<svg class="fig" viewBox="0 0 ${W + 110} ${y + 10}" width="${W + 110}" height="${y + 10}" aria-hidden="true">${out}</svg>`;
}

/* one bit: many expectations become one */
function moment() {
  const W = 266, T = W + 14, groups = [7, 7, 4, 2, 3, 4], gap = 9;
  const step = (W - gap * (groups.length - 1)) / (27 - 1);
  let out = '', y = 14, x = 0;
  out += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="f"/>`;
  groups.forEach((g, gi) => { for (let i = 0; i < g; i++) { out += `<line x1="${x.toFixed(1)}" y1="${y - 9}" x2="${x.toFixed(1)}" y2="${y}" class="${gi === 5 ? 'k' : 's'}"/>`; x += step; } x += gap; });
  out += `<text x="${T}" y="${y - 1}">27 expectations: 23 contexts, 4 repeats</text>`;
  const c = W / 2;
  y += 23; out += `<line x1="${c - 84}" y1="${y}" x2="${c + 84}" y2="${y}" class="f"/>`;
  for (let i = 0; i < 5; i++) out += `<line x1="${c - 84 + i * 42}" y1="${y - 9}" x2="${c - 84 + i * 42}" y2="${y}" class="k"/>`;
  out += `<text x="${T}" y="${y - 1}">5 mixers, each joining all 27</text>`;
  y += 23; out += `<line x1="${c - 16}" y1="${y}" x2="${c + 16}" y2="${y}" class="f"/><line x1="${c}" y1="${y - 9}" x2="${c}" y2="${y}" class="k"/>`;
  out += `<text x="${T}" y="${y - 1}">the last mixer, joining the 5</text>`;
  y += 14; out += `<line x1="${c - 30}" y1="${y}" x2="${c + 30}" y2="${y}" class="f"/>`;
  for (let i = 0; i < 4; i++) out += `<line x1="${c - 21 + i * 14}" y1="${y}" x2="${c - 21 + i * 14}" y2="${y + 9}" class="s"/>`;
  out += `<text x="${T}" y="${y + 8}">4 correctors, looking at the result</text>`;
  y += 27; out += `<circle cx="${c}" cy="${y}" r="3.4"/><text x="${T}" y="${y + 3.5}" class="ink">one expectation</text>`;
  return `<svg class="fig" viewBox="0 0 514 ${y + 10}" width="514" height="${y + 10}" aria-hidden="true">${out}</svg>`;
}

/* the record: a tall stroke is a 1, a short one a 0 */
function record() {
  const rows = [
    [[1, 0, 1, 1, 0, 1], 'the last one to six bits, exactly as they came'],
    [new Array(24).fill(1), 'the same bit without a break: only the count is kept, 7 to 70'],
    [[1, 1, 1, 1, 1, 0], 'one bit that breaks the row: back to the last six'],
  ];
  let out = '', y = 14;
  for (const [marks, said] of rows) {
    out += `<line x1="0" y1="${y}" x2="${(marks.length - 1) * 7}" y2="${y}" class="f"/>`;
    marks.forEach((m, i) => { out += `<line x1="${i * 7}" y1="${y - (m ? 10 : 4)}" x2="${i * 7}" y2="${y}" class="k"/>`; });
    out += `<text x="184" y="${y - 1}">${said}</text>`;
    y += 20;
  }
  return `<svg class="fig" viewBox="0 0 514 ${y - 8}" width="514" height="${y - 8}" aria-hidden="true">${out}</svg>`;
}

/* the form of a seed: five parts in one line */
function form() {
  const parts = [['mark', '2 bytes', 52], ['head', '1', 34], ['count', '1 to 5', 56], ['body', 'the place in the interval, or the file itself', 310], ['check', '4', 60]];
  let out = '', x = 0; const y = 24;
  for (const [name, size, w] of parts) {
    out += `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" class="${name === 'body' ? 'b' : 'k'}"/><line x1="${x}" y1="${y - 5}" x2="${x}" y2="${y + 5}" class="k"/>`;
    out += `<text x="${x + w / 2}" y="${y - 12}" text-anchor="middle" class="ink">${name}</text><text x="${x + w / 2}" y="${y + 17}" text-anchor="middle">${size}</text>`;
    x += w;
  }
  out += `<line x1="${x}" y1="${y - 5}" x2="${x}" y2="${y + 5}" class="k"/>`;
  return `<svg class="fig" viewBox="-1 0 ${x + 2} ${y + 24}" width="${x + 2}" height="${y + 24}" aria-hidden="true">${out}</svg>`;
}

/* sizes as lines: the shorter the better */
function chart(title, note, rows, opts) {
  const o = opts || {}, max = Math.max(...rows.map((r) => r.bytes));
  return `<div class="chart${o.wide ? ' wide' : ''}">
        <p class="lab">${title}</p>
        ${rows.map((r) => `<div class="bar${r.seed ? ' seed' : ''}${r.pub ? ' pub' : ''}"><span class="n">${r.name}</span><span class="track"><i style="width:${(100 * r.bytes / max).toFixed(2)}%"></i></span><span class="v">${mb(r.bytes, o.digits || 1)}</span></div>`).join('\n        ')}
        ${note ? `<p class="cap">${note}</p>` : ''}
      </div>`;
}
const setRows = (set) => [{ name: 'Seed', bytes: set.seed, seed: true }, ...set.others];

/* The house look draws its grain with a filter. Printed, a filter is turned into one large picture per page, so the
 * same grain is made here once as a small tile and laid under every page. */
function grainTile() {
  const zlib = require('zlib');
  const N = 440, raw = Buffer.alloc(N * (1 + N * 2));
  let x = 0x5EED5EED;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let r = 0, p = 0; r < N; r++) {
    raw[p++] = 0;
    for (let c = 0; c < N; c++) {
      const n = (rnd() + rnd() + rnd()) / 3;
      const a = Math.round((0.5 * n - 0.14) * 255);
      raw[p++] = 20; raw[p++] = a < 0 ? 0 : a > 255 ? 255 : a;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(N, 0); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 4;   // 8 bits, grey with alpha
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  return 'url("data:image/png;base64,' + png.toString('base64') + '")';
}
const GRAIN = grainTile();

/* ==========================================================================
 * The pages
 * ======================================================================== */
const pages = [];
const head = (no, short, big, lead) => `<div class="row sec first">
      <p class="lab"><b class="no">${no}</b>${short}</p>
      <div class="t"><p class="big">${big}</p>${lead ? `<p class="soft lead">${lead}</p>` : ''}</div>
    </div>`;
const more = (no, short, beside) => `<div class="row first${beside ? '' : ' more'}">
      <p class="lab"><b class="no">${no}</b>${short}<span class="cont">continued</span></p>
      ${beside ? `<div>${beside}</div>` : '<span></span>'}
    </div>`;
const last = (label, big, under) => `<div class="row one">
      <p class="lab" style="padding-top:.95em">${label}</p>
      <div class="t"><p class="big">${big}<span class="dot"></span></p>${under ? `<p class="soft lead">${under}</p>` : ''}</div>
    </div>`;
const sec = (label, inner, cls) => `<div class="row sec${cls ? ' ' + cls : ''}">
      <p class="lab">${label}</p>
      <div class="t">${inner}</div>
    </div>`;
const dl = (pairs, cls) => `<div class="dl${cls ? ' ' + cls : ''}">${pairs.map(([a, b]) => `<span class="a">${a}</span><span class="b">${b}</span>`).join('\n        ')}</div>`;
const list = (items) => `<ul class="plain">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

/* ---- 1 ---- */
pages.push({ no: 1, toc: 'Summary', html: `
    ${head(1, 'Summary', 'Seed makes a file smaller and gives it back exactly.')}
    ${sec('', `
        <p>The small form is called a seed. To condense is to make a seed from a file. To unfold is to make the file again from its seed, byte for byte. Nothing is left out, and nothing is rounded.</p>
        <p>It works by expecting. A model goes through the file once, bit by bit. Before each bit it says what it expects, out of everything the file has shown it so far, and only the difference between that and what came is written. To unfold, the same model begins again from nothing, and the seed tells it at every bit what came.</p>
        <p>It brings nothing along: no dictionary, no pointers back into the file, no knowledge of any kind of file. It was worked out from Epimystic&rsquo;s own principles. What its program shares with others stands in section 12.</p>`)}
    ${sec('Measured', `
        ${dl([
    [`Silesia benchmark<br><span class="soft">${silesia.files} files, ${mb(silesia.size)} MB</span>`, `Seed ${mb(silesia.seed)} MB. The best of the others, ${silesia.others[0].name}, ${mb(silesia.others[0].bytes)}&nbsp;MB. Seed was the smaller on all ${silesia.files} files.`],
    [`Text benchmark, enwik8<br><span class="soft">${mb(enwik.size, 0)} MB</span>`, `Seed ${mb(enwik.seed)} MB at its usual setting and ${mb(enwik9.seed)} MB at its largest. ${enwik.others[0].name} ${mb(enwik.others[0].bytes)} MB.`],
    [`Mixed files<br><span class="soft">${corpus.files} files, ${mb(corpus.size)} MB</span>`, `Seed ${mb(corpus.seed)} MB. ${corpus.others[0].name} ${mb(corpus.others[0].bytes)} MB. Seed was the smaller on ${corpus.wins} files and the larger on ${corpus.files - corpus.wins}.`],
    [`Every file`, `Each seed was unfolded and compared with its file: ${allExact} of ${allFiles} exact.`],
  ], 'm')}
        <p class="small">The others are gzip, bzip2, Zstandard, Brotli, xz and 7-Zip, each credited with the best of several of its strongest settings for every file. One computer, ${MEASURED}. MB is a million bytes.</p>`)}
    ${sec('The price', `
        <p>Time and memory. About ${mid(tSeed.make).toFixed(2)} MB a second on one core, each way: the compressors in everyday use open a file hundreds to thousands of times faster. Up to ${room7} MB of memory at the usual setting.</p>`)}
    ${sec('What it is not', `
        ${dl([
    ['the smallest there is', `The research compressors cmix and paq8px make the two benchmarks about a quarter smaller than Seed does, by their published results.`],
    ['a new kind of program', `Expecting what comes and writing only the difference is known to the field as context mixing. Section 12 says what was known and what is Seed&rsquo;s own.`],
    ['protection', `A seed is not secret, and its check bytes guard against accident, not against intent.`],
    ['examined', `No one outside Epimystic has yet checked the program, its tests or these figures.`],
  ], 'm')}`)}` });

/* ---- 2 ---- */
pages.push({ no: 2, toc: 'What can and cannot be done', html: `
    ${head(2, 'The limit', 'No method makes every file smaller.')}
    ${sec('Counted', `
        <p>There are more files of any one length than there are shorter files. So whatever makes some files shorter must leave others no shorter than they were. A file that has no pattern, such as noise, cannot be made shorter by anyone.</p>
        <p>Seed therefore makes no claim for all files. It holds such a file as it is, and says so.</p>`)}
    ${sec('What can be done', `
        <p>The files people keep are not made by chance. Words return, columns line up, a row resembles the row above it. A compressor is a way of expecting such patterns, and how well it expects decides how much it writes.</p>
        <p>The measure is exact. A bit that was expected with the likelihood p costs log<sub>2</sub>(1/p) bits to write. One that was expected at 99 in 100 costs about a seventieth of a bit. One that was expected at 1 in 100 costs nearly seven bits. The length of the small form is the sum of what every bit has cost, so all the work lies in the expecting.</p>`)}
    ${sec('Two ways', `
        <p>Most compressors in everyday use work by copying. They keep a window of what has passed and write, in effect, &ldquo;the same forty bytes as three thousand bytes back&rdquo;. gzip, Zstandard, Brotli, xz and 7-Zip&rsquo;s LZMA2 work this way.</p>
        <p>The other way keeps no window. It expects each next piece from what it has learned so far and writes only the difference. Seed is of this second kind, and section 3 says why it could not be of the first.</p>`)}
    ${sec('What Seed undertakes', `
        ${dl([
    ['1', 'Every file comes back exactly, or nothing is given out.'],
    ['2', 'A seed is never more than 12 bytes longer than its file.'],
    ['3', 'The figures in sections 9 to 11 of this paper, and nothing beyond them.'],
  ], 'n')}`)}
    ${last('', 'all the work lies in the expecting')}` });

/* ---- 3 ---- */
pages.push({ no: 3, toc: 'The principles', html: `
    ${head(3, 'Principles', 'What Seed does follows from Epimystic&rsquo;s own principles.')}
    ${sec('', `
        <p>Seed was not adapted from another compressor. The principles decide what is done, in what order, with what, and why. Arithmetic, sizes and rates do not follow from them. Section 12 says how those were settled.</p>`)}
    ${sec('The principle<span class="then">and what follows in Seed</span>', `
        ${dl([
    ['nothing is lost', 'Every file comes back exactly. Seed has no setting that leaves out or rounds anything.'],
    ['nothing outside is needed', 'No dictionary, no knowledge of kinds of file, no header read. A 0 and a 1 begin as equally likely, and the model learns only from the file in hand.'],
    ['learning is not storing', 'Nothing is copied from what has passed, and no seed points back to an earlier place. This one principle decides the kind of program: it shuts out all that keep a window to copy from.'],
    ['what is learned is expected', 'Only the difference between what was expected and what came is written.'],
    ['the smallest question comes first', 'The model works one bit at a time. A byte is eight bits, each expected after those before it.'],
    ['one number for all of it', 'A seed is a single place in one interval. The narrower that has become, the longer the seed.'],
    ['likeness counts, not nearness', 'Places in a file are related by what stands before them, never by how far apart they are. No distance or position is ever written into a seed.'],
    ['neighbours count where there are rows', 'The length of a row and the size of a cell are measured in the file itself.'],
    ['going back is a new step', 'To unfold, the same model goes forward once more. Unfolding costs what condensing cost.'],
    ['an end has to be checked', 'Every seed ends in four check bytes. If they do not agree, nothing is given out.'],
    ['what has no pattern cannot be made less', 'Such a file is held as it is.'],
    ['a tool says itself where it ends', 'A seed that is not whole is refused, and this paper gives the losses with the wins.'],
  ], 'p')}`)}
    ${sec('What they cost', `
        <p>Three of these have a measured price. Bringing nothing along loses to a built-in dictionary on files of a few kilobytes. Knowing no kind of file leaves the gap to the research compressors widest on programs and archives. Going forward only makes opening as slow as making.</p>`)}` });

/* ---- 4 ---- */
pages.push({ no: 4, toc: 'What happens at one bit', html: `
    ${head(4, 'One bit', 'For every bit, the same seven steps.')}
    ${sec('', `
        <p>The model is everything that expects. For each bit of the file it does the same seven things in the same order, and nothing is ever added to them. What one bit leaves behind is part of what the next one is expected from, up to the last bit of the file.</p>`)}
    ${sec('The steps', `
        ${dl([
    ['1 &nbsp;what has passed', 'At hand are the last sixteen bytes, the run of bytes that is growing, and those bits of the coming byte that are already known.'],
    ['2 &nbsp;contexts', 'Contexts are made from them: 23 ways to look at what stands before the bit.'],
    ['3 &nbsp;neighbours', 'Where the file has rows, three of the 23 are made of the bytes above and beside the coming one.'],
    ['4 &nbsp;memory', 'Each context looks up its record and what such a record means, and gets one expectation from it. Each repeat that knows the last bytes again gives one more.'],
    ['5 &nbsp;mixing', 'Up to twenty-seven expectations stand at once. A mixer makes one out of them and trusts each as far as it has earned in this kind of situation. Five mixers do this, and each tells the situations apart in its own way.'],
    ['6 &nbsp;mixing again', 'A last mixer makes one expectation out of the five.'],
    ['7 &nbsp;correcting', 'Four correctors look only at this result, never at a part of it. They know from experience how often a 1 really came when the mixers said this much. They have no expectation of their own.'],
  ], 's')}
        <p class="small" style="margin-top:9px">The correctors were also tried in front of the last mixer. Behind it they made the smaller seeds.</p>`)}
    ${sec('Many into one', `
        ${moment()}`)}
    ${sec('Then the bit comes', `
        <p>Everything that expected is now corrected by the difference. Each record takes in the bit. What such a record means moves toward it. Each weight changes by the gap between what its mixer expected and what came. A repeat that expected otherwise ends. The correctors follow. Then it is the turn of the next bit.</p>`)}` });

/* ---- 5 ---- */
pages.push({ no: 5, toc: 'What the model is made of', html: `
    ${head(5, 'Made of', 'What the model is made of.')}
    ${sec('The record', `
        <p>A record is one byte of memory for one situation. It says which bits came there the last times, and not what that means. At first it is empty. After that it holds either the last bits exactly, or how many times the same bit has come without a break.</p>
        ${record()}
        <p>So what is always the same costs almost nothing to keep, and a single surprise is never averaged away.</p>`)}
    ${sec('What a record means', `
        <p>This is learned by use. Each context has a table of its own that says, for every possible record, how likely a 1 is after it in this file. The table begins with simple counting, so that a record of mostly ones expects a one. Every use corrects it toward what came.</p>
        <p>After n uses, the next correction is 1/(n + 1.5) of the difference: large at first, small later. The count stops at 255, so that no meaning grows too stiff to move.</p>`)}
    ${sec('Runs', `
        <p>The kind of a byte is its first two bits. A run is an unbroken row of bytes of one kind. In a text the runs turn out to be the words and what lies between them, and in a table its fields. Nothing in Seed knows what a word, a number or a field is.</p>`)}
    ${sec('The 23 contexts', `
        ${dl([
    ['lengths &nbsp;<span class="soft">7</span>', 'the last 0, 1, 2, 3, 4, 5 and 8 bytes'],
    ['in part &nbsp;<span class="soft">7</span>', 'some of the last four bytes and not the others: the 2nd, the 3rd or the 4th back alone; the 2nd and 3rd; the 1st and 3rd; the 1st and 4th; the 3rd and 4th'],
    ['runs &nbsp;<span class="soft">4</span>', 'the run that is growing: alone, with the one before it, with the two before it, and with the second before it only'],
    ['what followed &nbsp;<span class="soft">2</span>', 'the two bytes that came the last two times after this byte, and after this pair of bytes'],
    ['neighbours &nbsp;<span class="soft">3</span>', 'the bytes above, above and one cell back, and one cell back; the one above with the one above that; and the continued value: what stands here if this row goes on just as the row above did'],
  ], 's')}
        <p class="small" style="margin-top:9px">Besides the three plainest, 29 contexts were tried, and the 20 that were worth their time were kept.</p>`)}
    ${sec('The table', `
        <p>All records stand in one table, of 4 MB to 1 GB according to the level and the length of the file. A context finds its records by what it is: its content is turned into a number, and that number is the place. Where in the file it stood plays no part. Three neighbouring places are tried, and if none of them belongs to this context, the one that has seen the least gives way.</p>`)}` });

pages.push({ no: 5, html: `
    ${more(5, 'Made of')}
    ${sec('Repeats', `
        <p>There are four. When the last 6, 16, 32 or 64 bytes have stood before, the byte that followed them then is expected again, all eight bits at once. The longer this goes well, the more it is believed, and how much more is itself learned. One wrong byte ends it.</p>
        <p>Of a stretch that stood before, a repeat keeps only the one byte that followed, a check number, and how often it was right. When its room is full, the one of four neighbouring entries that was right least often gives way.</p>
        <p>Measuring settled the four lengths. A short stretch comes back soon but is often followed by something else, and a long one is hardly ever wrong but takes long to come back. An early version had only the 6 and the 16, and made a text repeated four times over a third larger than Brotli made it. With one rule corrected and the 32 and the 64 added, Seed makes it ${text4.lead.toFixed(1)}% smaller.</p>`)}
    ${sec('Rows and cells', `
        <p>The last 131,072 bytes are kept as they came. Every 4,096 bytes the model asks after how many bytes the same pairs come back most often. A distance of 9 or more that wins twice in a row is taken as the length of a row. A strong distance of 2 to 8 is taken as the size of one cell. No header is read. In the test photograph this finds the row of 3,072 bytes and the cell of 3 from the bytes alone. The model only looks at neighbours in this piece of the file. Nothing is ever copied out of it.</p>`)}
    ${sec('Mixers', `
        <p>Each of the five is given 28 numbers: one from each context, one from each repeat, and one that never changes. Such a number is an expectation, written as the logarithm of its odds. The mixer joins them by its weights, and keeps a set of weights for each situation it can be in:</p>
        ${dl([
    ['first', 'the bits of this byte so far'],
    ['second', 'the byte before, and how many bits of this one have come'],
    ['third', 'the state of the longest repeat that expects something, and how far this byte has come'],
    ['fourth', 'the kinds of the two bytes before, and how many bits of this one have come'],
    ['fifth', 'the second byte before'],
  ], 'o')}
        <p style="margin-top:9px">The last mixer joins the five in the same way, by the bits of this byte so far. No expectation is picked out while the rest is thrown away. After the bit has come, each weight moves in proportion to its number and to the gap.</p>`)}
    ${sec('Correctors', `
        <p>Each of the four keeps, for every situation it knows, a curve of 25 points: when the mixers said this much, how often was it so? Their situations are the bits of this byte so far; these and the byte before; these and the three bytes before; and the state of the longest repeat that expects something. What counts in the end is the mean of their four answers, held to 21 bits.</p>`)}` });

/* ---- 6 ---- */
pages.push({ no: 6, toc: 'One place in one interval', html: `
    ${head(6, 'One interval', 'A seed is one place in one interval.')}
    ${sec('Narrowing', `
        <p>The interval is a range of whole numbers, 32 bits wide. For each bit it is divided into two parts, as large as the two answers were expected. The part of the answer that came is kept, and is divided again for the next bit.</p>
        ${whole()}
        <p>A bit that was expected keeps nearly all of the interval. One that surprises keeps a small part of it. The narrower the interval has become in the end, the longer the seed.</p>
        <p>Whenever both ends of the range agree in their leading byte, that byte is settled: it is written into the seed, and the range is widened again by as much. At the end one last byte names a point inside the range that remains.</p>`)}
    ${sec('Odds', `
        <p>The model writes an expectation in two ways. As a likelihood it is a whole number out of 65,536. For mixing it is the logarithm of the odds, how likely a 1 is against how likely a 0, in steps of 1/256. When two signs each say nine to one, their odds multiply, so the logarithms can be added and weighed against one another. Likelihoods cannot.</p>`)}
    ${sec('Unfolding', `
        <p>Nothing is run backwards. The same model begins again from the same start and goes forward. At each bit it has the expectation that the first one had, and the seed says which of the two parts came. The model that unfolds does exactly the work of the first, so unfolding takes the same memory and about the same time.</p>`)}
    ${sec('The same on every computer', `
        <p>Both sides must arrive at the same expectation, down to the last digit, at every bit of the file, or the seed would not open. So the arithmetic uses whole numbers and exact operations only, and its tables are worked out from whole numbers when the program starts.</p>
        <p>It was written to give the same result on any computer. It has been tried on one.</p>`)}
    <div class="row one"><span></span><p class="big">one place stands for the whole file<span class="dot"></span></p></div>` });

/* ---- 7 ---- */
pages.push({ no: 7, toc: 'The form of a seed', html: `
    ${head(7, 'The form', 'Five parts, and nothing else.')}
    ${sec('', `
        ${form()}
        ${dl([
    ['mark', 'Two bytes, <span class="mono">53 D1</span>. What does not begin with them is not a seed.'],
    ['head', 'One byte. Its upper half names the form, the rule by which the seed was made: now 1. A seed of another form is not opened. Its lower half names the level, 1 to 9, or 0 for a file held as it is.'],
    ['count', 'How many bytes the file has: seven bits to a byte, lowest first, written in the one shortest way.'],
    ['body', 'The place in the interval; or the file itself, when it is held as it is.'],
    ['check', 'Four bytes, made from the data, its length and the head.'],
  ], 'c')}`)}
    ${sec('Held as it is', `
        <p>If the seed would not come out shorter than the file, the file goes into it as it is and the level is written as 0. No seed is more than 12 bytes longer than its file. Measured: ${mb(zeros1.size, 2)} MB of zeros made a seed of ${zeros1.seed} bytes, and as much noise a seed ${noise.seed - noise.size} bytes longer.</p>`)}
    ${sec('What is refused', `
        <p>A seed is opened only if all of the following hold. Otherwise nothing is given out.</p>
        ${list([
    'It begins with the mark and names this form.',
    'Its count is written in the one way.',
    'A file held as it is has exactly the length in the count, and no other seed counts more than its body could stand for.',
    'Its body ends exactly on the byte with which it ended when it was made. A seed read past its end is refused there, before the rest of what it claims is worked through.',
    'The check bytes made from what came out are those in the seed.',
  ])}`)}
    ${sec('Tried', `
        <p>One test makes ${CHECKS} checks: that what is condensed unfolds exactly, that a seed is never more than a few bytes longer than its data, and that a changed seed is refused. Another changes seeds in ${CHANGES} ways and tries to open each: every bit of two small seeds, the head at every level, both ends of a larger seed, the count rewritten, bytes added or cut, the check bytes of another seed. None opened.</p>
        <p>That testing found two faults on 27 November 2026, mended the same day without changing how a seed is made. A count written the long way still opened, giving out the right data. And a seed whose changed count claimed far more than it held was read to the end of that claim before it was refused.</p>`)}
    ${sec('What the check is not', `
        <p>Four bytes show that a seed is whole and was not changed by accident. They are no seal: a person who means to deceive can make a seed whose check bytes agree. A seed is not secret either. Seed has no protection of that kind.</p>`)}` });

/* ---- 8 ---- */
pages.push({ no: 8, toc: 'How it was measured', html: `
    ${head(8, 'Method', 'Each of the others at its best, file by file.')}
    ${sec('Computer', `
        <p>One laptop with ${MACHINE} and Node.js ${NODE}. All runs on ${MEASURED}.</p>`)}
    ${sec('Files', `
        ${dl([
    [`Silesia corpus<br><span class="soft">${silesia.files} files, ${mb(silesia.size)} MB</span>`, 'A public benchmark: novels, a dictionary, databases, medical images, program files, archives.'],
    [`enwik8<br><span class="soft">1 file, ${mb(enwik.size, 0)} MB</span>`, 'A public benchmark: the first 100,000,000 bytes of an English Wikipedia dump.'],
    [`mixed files<br><span class="soft">${corpus.files} files, ${mb(corpus.size)} MB</span>`, 'From the computer at hand: three long English texts (two of them are parts of the first), program code, JSON, a system log, program files, parts of a database, a sound, a photograph as a bitmap, a JPEG, a PDF, four files under 4 KB, and three made-up extremes (zeros, noise, a block of noise ten times).'],
    [`harder cases<br><span class="soft">${extremes.files} files, ${mb(extremes.size)} MB</span>`, '16 MB of zeros; 4 MB of noise four times over; a 1.5 MB text four times over. Where everything is the same, or comes back after a long distance, compressors that copy are at their best.'],
  ], 'm')}`)}
    ${sec('The others', `
        ${dl([
    [`gzip <span class="soft">${TOOLS.gzip}</span>`, 'level 9'],
    [`bzip2 <span class="soft">${TOOLS.bzip2}</span>`, 'level 9'],
    [`Zstandard <span class="soft">${TOOLS.zstd}</span>`, 'level 22, also with a 128 MB long-distance window'],
    [`Brotli <span class="soft">${TOOLS.brotli}</span>`, 'quality 11, with a 16 MB and with a 128 MB window'],
    [`xz <span class="soft">${TOOLS.xz}</span>`, 'preset 9e, with and without its x86 filter'],
    [`7-Zip LZMA2 <span class="soft">${TOOLS.sevenZip}</span>`, 'ultra, 256 MB dictionary, with and without the x86 filter'],
    [`7-Zip PPMd <span class="soft">${TOOLS.sevenZip}</span>`, '1 GB of memory, at orders 6, 8, 12, 16, 24 and 32'],
  ], 'm tight')}
        <p class="small" style="margin-top:9px">No one setting of these tools is best for every file. Each was credited with whichever of its settings came out smallest for that file.</p>`)}
    ${sec('Seed', `
        <p>Level 7, its usual setting, except where level 9 is named. One seed for each file. Every seed was unfolded and the result compared with the original, byte for byte: ${allExact} of ${allFiles} exact.</p>`)}
    ${sec('A correction on the way', `
        <p>The first runs gave 7-Zip&rsquo;s PPMd only one of its orders. That undersold it by up to 17% on some files and overstated Seed&rsquo;s lead: on the mixed files the lead over each file&rsquo;s best fell from 16.4% to ${corpus.lead.toFixed(1)}% once every tool was given its best. Only the corrected runs are reported.</p>`)}
    ${sec('What this does not show', `
        <p>One computer. Files chosen by Epimystic from what was at hand. No video, no large archives, no scientific data. The sizes and rates inside Seed were settled on the mixed files, so the two public benchmarks say more about it than these do. No one else has repeated any of it.</p>`)}` });

/* ---- 9 ---- */
pages.push({ no: 9, toc: 'Against the compressors in everyday use', html: `
    ${head(9, 'Everyday', 'Smaller than the compressors in everyday use, on ordinary files of some size.',
    'Sizes are in MB, a million bytes. Shorter is better.')}
    <div class="row three">
      <span></span>
      <div>
        ${chart(`Silesia benchmark &nbsp;&middot;&nbsp; ${silesia.files} files &nbsp;&middot;&nbsp; ${mb(silesia.size)} MB`, `Seed ${silesia.lead.toFixed(0)}% smaller than the best of the others taken file by file; by ${silLead[0]}% to ${silLead[1]}% on the single files.`, setRows(silesia))}
        ${chart(`Text benchmark, enwik8 &nbsp;&middot;&nbsp; ${mb(enwik.size)} MB`, `Seed ${enLead7.toFixed(0)}% smaller than the best of the others at level 7, and ${enLead9.toFixed(0)}% smaller at level 9 (${mb(enwik9.seed)} MB).`, setRows(enwik))}
        ${chart(`Mixed files &nbsp;&middot;&nbsp; ${corpus.files} files &nbsp;&middot;&nbsp; ${mb(corpus.size)} MB`, `Seed ${corpus.lead.toFixed(0)}% smaller than the best of the others taken file by file. On the ${ordinary.length} files over 100 KB that are neither made up nor compressed inside already, smaller on every one, by ${ordLead[0]}% to ${ordLead[1]}%.`, setRows(corpus))}
      </div>
    </div>
    ${sec('By kind of file<span class="then">against the smallest any of the others made of it</span>', `
        <div class="kinds">
          ${KINDS.map(([k, v]) => `<div><span>${k}</span><b>${v} smaller</b></div>`).join('\n          ')}
        </div>`)}
    ${sec('Where another was smaller', `
        <p>On ${lost.length} of the ${allFiles} files, and each time it was ${lost[0].who}.</p>
        ${dl([
    ['three texts under 4 KB', `by ${tinyGap[0]} to ${tinyGap[1]} bytes, ${tinyPct[0]}% to ${tinyPct[1]}%`],
    ['a PDF', `by ${pdf.seed - pdf.best} bytes`],
    ['1 MB of noise', `held as it is, ${noise.seed - noise.size} bytes over; Brotli, ${noise.best - noise.size} over`],
    ['noise that comes back', `a block ten times, by ${over(rep).toFixed(2)}%; 4 MB four times, by ${over(noise4).toFixed(2)}%`],
    ['16 MB of zeros', `${zeros16.seed} bytes against ${zeros16.best}`],
  ], 'm tight')}
        <p class="small" style="margin-top:7px">Brotli carries a dictionary of common words, and Seed brings nothing along. A PDF is already compressed inside. Nothing shortens noise, and Seed pays a little while it learns that a first passage has no pattern, where a compressor that copies does not.</p>`)}` });

/* ---- 10 ---- */
const enRows = [E.cmix, E.nncp, E.paq8px, E.hp12, E.zpaq, E.lpaq9m, E.mcm, E.paq8l, E.ppmonstr, E.lpaq1, E.paq9a,
  { name: 'Seed, level 9', bytes: enwik9.seed, seed: true }, { name: 'Seed, level 7', bytes: enwik.seed, seed: true }, ...enwik.others].sort((a, b) => a.bytes - b.bytes);
const silRows = [SIL.paq8px, SIL.cmix, SIL.paq8pxd, SIL.paq8l, SIL.zpaqP, SIL.fp8, SIL.zpaq, SIL.mcm, SIL.lpaq9m, SIL.lpaq1,
  { name: 'Seed, level 7', bytes: silesia.seed, seed: true }, ...silesia.others].sort((a, b) => a.bytes - b.bytes);
const hours = (s) => Math.round(s / 3600);
pages.push({ no: 10, toc: 'Against the research compressors', html: `
    ${head(10, 'Research', 'Behind the strongest research compressors.',
    'By their published results, which were not reproduced here.')}
    ${sec('Published figures', `
        <p>They were read on ${MEASURED} from the two public pages that keep these benchmarks, both at mattmahoney.net: the Large Text Compression Benchmark and the Silesia Open Source Compression Benchmark. They come from other people&rsquo;s computers, years and program versions. In the two drawings an open mark is a published figure and a filled mark was measured here.</p>`)}
    <div class="row">
      <span></span>
      <div>
        ${chart(`Text benchmark, enwik8 &nbsp;&middot;&nbsp; ${mb(enwik.size)} MB`, '', enRows, { wide: true, digits: 2 })}
      </div>
    </div>
    ${sec('Where Seed stands', `
        <p>The public page gives an enwik8 size for ${mE[1]} programs. ${mE[2]} of them are smaller than Seed&rsquo;s at level 9, and ${mL7[2]} smaller than Seed&rsquo;s at level 7. cmix makes this file ${cmixLead.toFixed(0)}% smaller than Seed does at level 9, and paq8px ${pxLead.toFixed(0)}% smaller.</p>`)}
    ${sec('Time and memory', `
        <p>As that page gives them for their authors&rsquo; computers, cmix took about ${hours(E.cmix.secs)} hours and ${E.cmix.gb.toFixed(0)}&nbsp;GB for this file, and paq8px about ${hours(E.paq8px.secs)} hours and ${E.paq8px.gb.toFixed(0)}&nbsp;GB. Seed took ${mins(enwik9.tc)} minutes and about ${(room9 * MIB / 1e9).toFixed(0)} GB at level 9, and ${mins(e7.tc)} minutes and ${(room7 * MIB / 1e9).toFixed(1)} GB at level 7.</p>
        <p>But the same page lists programs that are both smaller and much faster than Seed on this file: mcm, in under a minute, and lpaq9m after a dictionary step, in about a minute and a half. zpaq is smaller in about the same time as Seed.</p>`)}
    ${last('Said plainly', 'near the front of the field, and not at it', 'After the PAQ8 line and cmix on both benchmarks, and after several others on text.')}` });

pages.push({ no: 10, html: `
    ${more(10, 'Research', chart(`Silesia benchmark &nbsp;&middot;&nbsp; ${silesia.files} files, each on its own &nbsp;&middot;&nbsp; ${mb(silesia.size)} MB`, '', silRows, { wide: true, digits: 2 }))}
    ${sec('Where Seed stands', `
        <p>The public page lists ${mS[1]} results for these files. ${mS[2]} are smaller than Seed&rsquo;s, and all ${mS[2]} belong to the PAQ8 line of programs, to cmix, or to zpaq when a preparing step (precomp) is run before it. The total of paq8px is ${pxSil.toFixed(0)}% smaller than Seed&rsquo;s.</p>`)}
    ${sec('File by file', `
        <table class="t num">
          <tr><th>thousands of bytes</th><th class="r">Seed</th><th class="r">paq8px</th><th class="r">cmix, after precomp</th><th class="r">paq8l</th><th class="r">zpaq</th><th class="r">lpaq1</th><th class="r">best everyday</th></tr>
          ${silPer.map((r) => `<tr><td class="k">${r.file}</td><td class="r k">${num(r.seed)}</td><td class="r">${num(r.px)}</td><td class="r">${num(r.cmix)}</td><td class="r">${num(r.paq8l)}</td><td class="r">${num(r.zpaq)}</td><td class="r">${num(r.lpaq1)}</td><td class="r">${num(r.best)}</td></tr>`).join('\n          ')}
        </table>
        <p class="cap">Seed and the best of the everyday compressors were measured here. The other five columns are published figures.</p>`)}
    ${sec('Where the gap is widest', `
        <p>On the program files and the mixed archives (mozilla, ooffice, samba), where paq8px makes half to two thirds of what Seed makes. Those programs carry models for particular kinds of content: machine code, pictures, compressed streams inside an archive. Seed, by the second principle of section 3, carries none.</p>
        <p>On the other nine files Seed&rsquo;s result is ${narrowRange[0]}% to ${narrowRange[1]}% larger than that of paq8px: closest on the x-ray and the star catalogue, furthest on the chemical database and the dictionary.</p>`)}` });

/* ---- 11 ---- */
pages.push({ no: 11, toc: 'What it costs', html: `
    ${head(11, 'Cost', 'The price is time and memory.')}
    ${sec('Time', `
        <table class="t num">
          <tr><th>MB a second, one core</th><th class="r">making the small form</th><th class="r">opening it again</th></tr>
          ${TIMES.map((t) => `<tr><td class="k${t === tSeed ? ' ink' : ''}">${t.name}</td><td class="r${t === tSeed ? ' k' : ''}">${t.make}</td><td class="r${t === tSeed ? ' k' : ''}">${t.open}</td></tr>`).join('\n          ')}
        </table>
        <p class="cap">Measured here on a 1.5 MB text and a 1.7 MB program file.</p>
        <p>Seed takes about five times as long as Brotli to make the small form, and about twenty-five times as long as xz. To open it again it takes several hundred to several thousand times as long as any of them. A 10 MB file takes over a minute each way. The 100 MB text took ${mins(e7.tc)} minutes to condense at level 7 and ${mins(e7.tu)} to unfold, with other work running beside it.</p>`)}
    ${sec('Why', `
        <p>This follows from the design and cannot be tuned away. Every bit is weighed by the whole model: 27 expectations, six mixers and four correctors, eight times for every byte. And unfolding does the same work once more.</p>`)}
    ${sec('Memory', `
        <table class="t num">
          <tr><th>level</th><th class="r">100 KB file</th><th class="r">1 MB file</th><th class="r">10 MB file</th><th class="r">the most it takes</th></tr>
          ${ROOM.map((r) => `<tr><td class="k${r.L === 7 ? ' ink' : ''}">${r.L}${r.L === 7 ? ' &nbsp;<span class="soft">usual</span>' : ''}</td><td class="r">${num(r.a)} MB</td><td class="r">${num(r.b)} MB</td><td class="r">${num(r.c)} MB</td><td class="r${r.L === 7 ? ' k' : ''}">${num(r.max)} MB</td></tr>`).join('\n          ')}
        </table>
        <p class="cap">The memory the model takes, counted in units of 1,048,576 bytes. Unfolding needs exactly what condensing took. The file itself is held in memory as well.</p>
        <p>The level sets how much memory the model may take, and the seed remembers it. A lower level makes larger seeds of large files and is otherwise the same: on enwik8, level 9 made a seed ${lvl.toFixed(1)}% smaller than level 7.</p>`)}
    ${last('Where it fits', 'for what is kept long and opened seldom', 'Archives, records, logs, backups. For anything that must be opened often or quickly, an ordinary compressor is the better tool.')}` });

/* ---- 12 ---- */
pages.push({ no: 12, toc: 'What was known, and what is Seed\u2019s own', html: `
    ${head(12, 'Known and own', 'The kind is known. The build is its own.')}
    ${sec('Said plainly', `
        <p>Many expectations, joined by learned weights and corrected by the difference, with the result written by narrowing one interval: the field calls this context mixing with arithmetic coding. It has been developed in public since about 2002, most visibly in the PAQ programs by Matt Mahoney and others. An expert who reads Seed&rsquo;s program would recognise it at once. The likeness is complete and is not hidden.</p>`)}
    ${sec('In Seed<span class="then">and in the field</span>', `
        ${dl([
    ['one narrowing interval', 'arithmetic coding'],
    ['writing only the difference', 'predictive coding'],
    ['the record', 'a bit history'],
    ['what a record means', 'an adaptive state map'],
    ['contexts in part', 'sparse contexts'],
    ['what followed before', 'an indirect model'],
    ['repeats', 'a match model'],
    ['the continued value', 'a predictor long used in lossless image coding'],
    ['mixers', 'gated mixing of predictions in the logistic domain'],
    ['correctors', 'secondary estimation'],
  ], 'm tight')}`)}
    ${sec('Seed&rsquo;s own', `
        ${list([
    'The record: six bits exactly, then a counted row. It was taken from no table.',
    'Nothing is copied out of what has passed, and no seed holds a pointer. A repeat keeps only the one byte that followed.',
    'Runs by kind, without any knowledge of text.',
    'Rows and cells found in the file itself, with no header read.',
    'No built-in knowledge of any kind of file.',
    'The exact set of contexts, situations and rates, and the form of a seed.',
  ])}`)}
    ${sec('Not its own', `
        <p>No file was taken from another compressor. But parts of the arithmetic have the usual forms of that family and were written from knowing them: the range with two bounds, the rule by which a meaning moves less the more it was used (same steps as in PAQ9A), the weighted joining corrected by the gap, correctors read between two points, the tables of what followed before, and a check mark with three neighbouring places. The PAQ programs are under the GNU General Public License. What spreads contexts over the table is prospector32 by Chris Wellons, public domain.</p>`)}
    ${sec('Settled by measuring', `
        <p>The principles give no numbers. What a record holds, the 23 contexts, the five mixers and four correctors with their situations, the four lengths of repeat, every rate, and the memory of each level were chosen by measuring on the mixed files.</p>`)}
    ${sec('What that means', `
        <p>Seed belongs to the strongest kind of compressor that is known, without the models of file types and the dictionaries that the strongest of that kind carry. The gap of section 10 is the measured cost of that.</p>`)}` });

/* ---- 13 ---- */
pages.push({ no: 13, toc: 'Limits, standing and use', html: `
    ${head(13, 'Limits and use', 'What to know before using it.')}
    ${sec('Limits', `
        ${dl([
    ['slow', 'And equally slow both ways. Section 11.'],
    ['small files', 'Under a few kilobytes of text, Brotli is smaller.'],
    ['compressed data', 'JPEG, PDF, video and zip gain little or nothing.'],
    ['one file', 'Seed does not gather folders. Put several files into one uncompressed archive first if they must travel together.'],
    ['in memory', 'The whole file is held in memory, with the memory of the model on top. Files up to 100 MB were tried. Nothing above 2 GB can work.'],
    ['form 1', 'A seed of form 1 is opened by the program of form 1. If the model is ever changed, the form number is raised. Keep the program with whatever is kept as a seed.'],
    ['one computer', `Tried on Node.js ${NODE.split('.')[0]} on Windows only.`],
    ['no protection', 'A seed is neither secret nor sealed. Section 7.'],
  ], 'c')}`)}
    ${sec('Standing', `
        <p>Form 1, ${DATE}. ${CHECKS} checks pass. ${CHANGES} changed seeds are refused. ${allExact} of ${allFiles} measured files unfold exactly.</p>
        <p>These are Epimystic&rsquo;s own tests. No one outside has examined the program, the tests or the figures.</p>`)}
    ${sec('Use', `
        <p>Seed is one program file. It needs Node.js and nothing else. In the folder that holds it, type:</p>
        <p class="code">node seed.js condense report.pdf<br>node seed.js unfold report.pdf.seed<br>node seed.js check report.pdf.seed</p>
        <p>To condense takes a level, <span class="mono">--level 1</span> to <span class="mono">9</span>, and uses 7 unless told otherwise. To check is to unfold in memory only and say whether the seed is whole. Neither condensing nor unfolding replaces a file that is already there, and neither removes the file it was given.</p>
        <p>From a program:</p>
        <p class="code">const { condense, unfold } = require('./seed.js');<br>const seed = condense(bytes, { level: 7 });<br>const same = unfold(seed);</p>`)}
    ${sec('To measure again', `
        <p class="code">node tests/roundtrip.js<br>node tests/changed.js<br>node tests/measure.js a-folder-of-files</p>
        <p>The first two take a few minutes at most. The third runs Seed and every compressor installed on the computer over a folder, each of the others at its best of several settings.</p>`)}` });

/* ---- appendix ---- */
const KIND = {
  'audio_ring05.wav': 'sound, WAV', 'bin_kernel32.dll': 'program file', 'bin_python315.dll': 'program file', 'bin_sqlite3.dll': 'program file',
  'code_js2m.js': 'program code', 'code_tool.js': 'program code', 'db_sqlite2m.db': 'part of a database', 'db_sqlite8m.db': 'part of a database',
  'doc_text.pdf': 'PDF', 'image_img0.jpg': 'JPEG', 'image_photo.bmp': 'photograph, bitmap', 'json_tokenizer.json': 'JSON', 'log_setupapi.log': 'system log',
  'small_300bytes.txt': 'small text', 'small_hosts.txt': 'small text', 'small_module.js': 'small program code', 'small_package.json': 'small JSON',
  'synth_random1m.bin': 'noise', 'synth_repeat1m.bin': 'a block of noise, ten times', 'synth_zeros1m.bin': 'zeros',
  'text_long.txt': 'text', 'text_part1.txt': 'text', 'text_part2.txt': 'text',
  'zeros_16m.bin': 'zeros', 'noise4m_four_times.bin': '4 MB of noise, four times', 'text_four_times.txt': 'a 1.5 MB text, four times',
  dickens: 'dickens &nbsp;<span class="soft">English novels</span>', mozilla: 'mozilla &nbsp;<span class="soft">programs, tar</span>', mr: 'mr &nbsp;<span class="soft">medical image</span>',
  nci: 'nci &nbsp;<span class="soft">chemical database</span>', ooffice: 'ooffice &nbsp;<span class="soft">program file</span>', osdb: 'osdb &nbsp;<span class="soft">database</span>',
  reymont: 'reymont &nbsp;<span class="soft">Polish text, PDF</span>', samba: 'samba &nbsp;<span class="soft">source and graphics, tar</span>', sao: 'sao &nbsp;<span class="soft">star catalogue</span>',
  webster: 'webster &nbsp;<span class="soft">dictionary, HTML</span>', 'x-ray': 'x-ray &nbsp;<span class="soft">medical image</span>', xml: 'xml',
  enwik8: 'enwik8, level 7',
};
const against = (p) => {
  const d = p.seed - p.best, pct = (p.seed / p.best - 1) * 100;
  const sign = d < 0 ? '&minus;' : '+';
  return Math.abs(pct) < 1 || Math.abs(d) < 100 ? `${sign}${num(Math.abs(d))} bytes` : `${sign}${Math.abs(pct).toFixed(1)}%`;
};
const fileRow = (p, label) => {
  const k = label || KIND[p.file];
  if (!k) throw new Error('No description for ' + p.file);
  return `<tr><td class="k">${k}</td><td class="r">${num(p.size)}</td><td class="r k">${num(p.seed)}${p.held ? '&nbsp;*' : ''}</td><td class="r">${num(p.best)}</td><td>${p.who}</td><td class="r${p.seed < p.best ? '' : ' k'}">${against(p)}</td></tr>`;
};
const group = (name, set, extra) => `<tr class="g"><td colspan="6">${name}</td></tr>
          ${set.per.map((p) => fileRow(p)).join('\n          ')}${extra || ''}`;
const e9row = fileRow({ file: 'enwik8', size: enwik9.size, seed: enwik9.seed, held: enwik9.held, best: enwik.per[0].best, who: enwik.per[0].who }, 'enwik8, level 9');
pages.push({ toc: 'Every file measured', html: `
    <div class="row sec first">
      <p class="lab"><b class="no">A</b>Every file</p>
      <div class="t"><p class="big">Every file measured.</p><p class="soft lead">Sizes in bytes. A minus means that the seed is the smaller. Level 7, unless level 9 is named.</p></div>
    </div>
    <table class="t num all">
      <tr><th>file</th><th class="r">bytes</th><th class="r">Seed</th><th class="r" colspan="2">smallest of the others</th><th class="r">Seed against it</th></tr>
      ${group('Silesia corpus', silesia)}
      ${group('Text benchmark', enwik, '\n          ' + e9row)}
      ${group('Mixed files', corpus)}
      ${group('Harder cases', extremes)}
    </table>
    <p class="cap">* held as it is: no shorter form was found. Every seed in this table was unfolded and compared with its file, and every one came back exact.</p>` });

/* ---- words ---- */
pages.push({ toc: 'Words used', html: `
    <div class="row sec first">
      <p class="lab"><b class="no">B</b>Words</p>
      <div class="t"><p class="big">Words used in this paper.</p></div>
    </div>
    ${sec('', `
        ${dl([
    ['seed', 'the small form of a file'],
    ['condense, unfold', 'to make a seed from a file; to make the file again from its seed'],
    ['model', 'everything in the program that learns from the file and expects something of it'],
    ['expectation', 'how likely the model takes a 1 to be as the next bit'],
    ['context', 'what stands before the next bit, looked at in one certain way'],
    ['record', 'one byte of memory: which bits came the last times in one situation'],
    ['meaning', 'how likely a 1 has turned out to be after such a record, learned by use'],
    ['odds', 'how likely a 1 is against how likely a 0 is, for example nine to one'],
    ['run', 'an unbroken row of bytes of one kind'],
    ['repeat', 'a stretch that stood before and comes again; the byte that followed it is expected'],
    ['row, cell', 'the length after which a file resembles itself, and the size of one value in it'],
    ['mixer', 'what makes one expectation out of many'],
    ['weight', 'how far a mixer trusts one of the expectations it is given'],
    ['corrector', 'what knows how often it really was so when the mixers said this much'],
    ['interval', 'the range of numbers that is narrowed bit by bit; one place in it is the seed'],
    ['check bytes', 'four bytes at the end that show that a seed is whole'],
    ['form, level', 'the rule by which a seed was made; how much memory the model may take'],
    ['held as it is', 'a file placed in its seed unchanged, because no shorter form was found'],
  ], 'c')}`)}
    <div class="row one" style="margin-bottom:9mm">
      <p class="lab" style="padding-top:.95em">In one line</p>
      <p class="big">Seed keeps only what the file<br>did not let it expect<span class="dot"></span></p>
    </div>
    <p class="legal">Epimystic Seed&trade; is a trade mark claimed by Epimystic. The program is open source under the Apache License 2.0: github.com/epimystic-dev/epimystic-products. The figures are Epimystic&rsquo;s own, measured on one computer, except those marked as published. No one else has checked them.</p>` });

/* ==========================================================================
 * The whole paper
 * ======================================================================== */
const TOTAL = pages.length + 1;
const top = `<header class="top"><b>EPIMYSTIC</b><span>epimystic seed&trade; &nbsp;&middot;&nbsp; white paper</span></header>`;
const foot = (n) => `<footer class="foot"><b>EPIMYSTIC</b><span>epimystic.com</span><span class="pn">${n} / ${TOTAL}</span></footer>`;
const toc = pages.map((p, i) => p.toc ? `<div><span class="n">${p.no || ''}</span><span>${p.toc}</span><span class="p">${i + 2}</span></div>` : '').join('');

const html = `<!doctype html>
${NOTE('Seed')}
<html lang="en">
<head>
<meta charset="utf-8">
<title>Epimystic Seed: white paper</title>
<meta name="author" content="Epimystic">
<style>
  @font-face { font-family:Inter; src:url("../../studio/inter.woff2") format("woff2"); font-weight:100 900; font-style:normal; }
  @page { size:A4; margin:0; }
  :root { --field:#ffffff; --ink:#141412; --soft:#6e6a61; --rule:#b9b6ad; --big:23px; --gut:36mm; }
  * { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  html, body { margin:0; padding:0; background:var(--field); }
  body { color:var(--ink); font:400 12.4px/1.56 Inter, system-ui, sans-serif; -webkit-font-smoothing:antialiased; }
  .pn, .toc .p, .bar .v, .kinds b, table.num .r { font-variant-numeric:tabular-nums; }   /* only where figures stand in a column: elsewhere they push hyphens apart */
  .page { position:relative; width:210mm; height:297mm; padding:17mm 19mm 15mm; overflow:hidden; break-after:page; page-break-after:always; display:flex; flex-direction:column; }
  .page:last-of-type { break-after:auto; page-break-after:auto; }
  /* the background is one continuous field, never blank: a fine grain runs under everything */
  .page::before { content:""; position:absolute; inset:0; pointer-events:none; opacity:.5; background-image:${GRAIN}; background-size:220px 220px; }
  .page > * { position:relative; }
  .dot { display:inline-block; border-radius:50%; background:var(--ink); flex:none; }
  .top, .foot { display:flex; justify-content:space-between; align-items:center; font-size:11px; letter-spacing:.02em; color:var(--soft); }
  .top b, .foot b { font-weight:500; letter-spacing:.34em; color:var(--ink); }
  .foot { margin-top:auto; }
  .foot .pn { letter-spacing:.08em; }
  main { flex:1; display:flex; flex-direction:column; }
  .row { display:grid; grid-template-columns:var(--gut) minmax(0, 1fr); }
  .lab { margin:0; font-size:9.2px; font-weight:400; line-height:1.55; letter-spacing:.28em; text-transform:uppercase; color:var(--soft); }
  .row > .lab { padding-top:.5em; padding-right:5mm; }
  .lab .no { display:block; font-size:10.4px; font-weight:500; letter-spacing:.1em; color:var(--ink); margin-bottom:1px; }
  .lab .cont, .lab .then { display:block; text-transform:none; letter-spacing:.02em; font-size:10.4px; margin-top:2px; }
  .t p { margin:0 0 .72em; }
  .t > :last-child { margin-bottom:0; }
  .big { margin:0; font-size:var(--big); line-height:1.27; letter-spacing:-.012em; }
  .big .dot { width:7px; height:7px; margin-left:6px; }
  .soft { color:var(--soft); }
  .t p.lead { margin-top:7px; }
  .small, .t p.small { font-size:11.2px; line-height:1.55; color:var(--soft); }
  ul.plain { margin:0 0 .72em; padding:0; list-style:none; color:var(--soft); }
  ul.plain li { padding:1.6px 0 1.6px 12px; position:relative; }
  ul.plain li::before { content:""; position:absolute; left:0; top:.78em; width:5px; height:1px; background:var(--rule); }
  sup.tm { font-size:.36em; vertical-align:top; position:relative; top:.5em; margin-left:.06em; letter-spacing:0; }
  sub { font-size:.72em; line-height:0; }
  .mono, .code { font-family:Inter, sans-serif; font-weight:500; letter-spacing:0; }
  .t p.code { margin:4px 0 9px; font-size:11.4px; line-height:1.7; color:var(--ink); }

  /* cover */
  .cover .head { margin-top:66mm; align-items:center; }
  .cover .head .dot { width:18px; height:18px; }
  .cover h1 { margin:0; font-size:60px; font-weight:400; line-height:1; letter-spacing:-.035em; white-space:nowrap; }
  .cover .deck { grid-column:2; margin:26px 0 0; font-size:27px; line-height:1.25; letter-spacing:-.012em; color:var(--soft); }
  .cover .sub { grid-column:2; margin:10px 0 0; font-size:14.4px; line-height:1.5; color:var(--soft); max-width:118mm; }
  .cover .when { grid-column:2; margin:20px 0 0; font-size:11px; letter-spacing:.02em; color:var(--soft); }
  .cover .says { margin-top:auto; margin-bottom:14mm; }
  .toc { column-count:2; column-gap:11mm; font-size:11.8px; color:var(--soft); }
  .toc div { display:flex; gap:7px; padding:2.4px 0; break-inside:avoid; }
  .toc .n { flex:none; width:17px; color:var(--ink); }
  .toc .p { margin-left:auto; padding-left:8px; }

  /* text pages */
  .sec { margin:0 0 5.6mm; }
  .first { margin-top:10mm; margin-bottom:5.6mm; }
  .more { margin-bottom:3mm; }
  .dl { display:grid; column-gap:6mm; row-gap:5.4px; }
  .t .dl + p { margin-top:8px; }
  .dl.o { grid-template-columns:minmax(0, 12%) minmax(0, 1fr); }
  .dl .a { color:var(--ink); }
  .dl .b { color:var(--soft); }
  .dl.m { grid-template-columns:minmax(0, 31%) minmax(0, 1fr); }
  .dl.p { grid-template-columns:minmax(0, 37%) minmax(0, 1fr); row-gap:6.4px; }
  .dl.s { grid-template-columns:minmax(0, 27%) minmax(0, 1fr); }
  .dl.c { grid-template-columns:minmax(0, 22%) minmax(0, 1fr); }
  .dl.n { grid-template-columns:5mm minmax(0, 1fr); column-gap:2mm; }
  .dl.tight { row-gap:3px; }
  .one { margin-top:auto; margin-bottom:10mm; }
  .legal { margin:0 0 5mm; font-size:10.4px; line-height:1.55; color:var(--soft); }

  /* drawings */
  .fig { display:block; margin:2mm 0 3.2mm; overflow:visible; }
  .fig line.k { stroke:var(--ink); stroke-width:1.2; }
  .fig line.b { stroke:var(--ink); stroke-width:2.2; }
  .fig line.s { stroke:var(--soft); stroke-width:1; }
  .fig line.f { stroke:var(--rule); stroke-width:.7; }
  .fig circle { fill:var(--ink); }
  .fig text { font:400 9.6px Inter, sans-serif; letter-spacing:.02em; fill:var(--soft); }
  .fig text.ink { fill:var(--ink); }

  /* sizes as lines */
  .chart { margin:0 0 5mm; }
  .chart .lab { margin-bottom:5px; }
  .bar { display:flex; align-items:center; height:13.2px; color:var(--soft); font-size:11.6px; }
  .three .bar { height:12.6px; }
  .three .chart { margin-bottom:4mm; }
  .bar .n { flex:none; width:31mm; }
  .wide .bar .n { width:54mm; }
  .bar .track { flex:1; position:relative; height:1px; }
  .bar .track i { position:absolute; left:0; top:0; height:1px; background:var(--soft); }
  .bar .track i::after { content:""; position:absolute; right:-2.5px; top:-2px; width:5px; height:5px; border-radius:50%; background:var(--soft); }
  .bar.pub .track i::after { top:-2.5px; right:-3px; background:var(--field); border:1px solid var(--soft); }
  .bar .v { flex:none; width:14mm; text-align:right; }
  .bar.seed { color:var(--ink); font-weight:500; }
  .bar.seed .track i { height:2px; top:-.5px; background:var(--ink); }
  .bar.seed .track i::after { right:-4px; top:-3px; width:8px; height:8px; background:var(--ink); }
  .cap, .t p.cap { margin:5px 0 .9em; font-size:10.8px; line-height:1.5; color:var(--soft); }
  .kinds { display:grid; grid-template-columns:1fr 1fr; column-gap:12mm; row-gap:2px; font-size:11.8px; }
  .kinds div { display:flex; justify-content:space-between; color:var(--soft); }
  .kinds div b { font-weight:400; color:var(--ink); }

  /* tables: no boxes, one hairline under the head */
  table.t { width:100%; border-collapse:collapse; font-size:11.4px; line-height:1.4; margin:0 0 2px; }
  table.t th { font-weight:400; font-size:8.8px; letter-spacing:.2em; text-transform:uppercase; color:var(--soft); text-align:left; vertical-align:bottom; padding:0 10px 5px 0; border-bottom:.6px solid var(--rule); }
  table.t td { padding:2.6px 10px 2.6px 0; vertical-align:top; color:var(--soft); }
  table.t tr:nth-child(2) td { padding-top:5px; }
  table.t td.k { color:var(--ink); }
  table.t td.ink { font-weight:500; }
  table.t .r { text-align:right; padding-right:0; padding-left:10px; }
  table.all { font-size:10.5px; line-height:1.32; }
  table.all td { padding-top:1.1px; padding-bottom:1.1px; }
  table.all tr.g td { padding-top:8px; padding-bottom:2px; font-size:8.8px; letter-spacing:.24em; text-transform:uppercase; color:var(--soft); }
  table.all td:nth-child(5) { padding-left:8px; width:26mm; }
</style>
</head>
<body>

<section class="page cover">
  ${top}
  <main>
    <div class="row head">
      <span class="dot"></span>
      <h1>Epimystic Seed<sup class="tm">&trade;</sup></h1>
      <p class="deck">White paper</p>
      <p class="sub">What it is, what it is made of, the form of a seed, and what was measured.</p>
      <p class="when">Epimystic &nbsp;&middot;&nbsp; form 1 &nbsp;&middot;&nbsp; ${DATE}</p>
    </div>
    <div class="row says">
      <p class="lab">In this paper</p>
      <div class="toc">${toc}</div>
    </div>
  </main>
  ${foot(1)}
</section>
${pages.map((p, i) => `
<section class="page">
  ${top}
  <main>${p.html}
  </main>
  ${foot(i + 2)}
</section>`).join('\n')}

<script>
/* says, for each page, how far its foot stands past where it belongs (0 when the page holds its text),
   how much room is left above the foot, and whether anything is wider than the page */
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
  var out = [];
  document.querySelectorAll('.page').forEach(function (pg, i) {
    var main = pg.querySelector('main'), foot = pg.querySelector('.foot');
    var limit = pg.getBoundingClientRect().bottom - parseFloat(getComputedStyle(pg).paddingBottom);
    var last = main.lastElementChild.getBoundingClientRect();
    out.push((i + 1) + ':' + Math.round(foot.getBoundingClientRect().bottom - limit) + ':' + Math.round(foot.getBoundingClientRect().top - last.bottom) + ':' + (pg.scrollWidth > pg.clientWidth + 1 ? 'wide' : 'ok'));
  });
  var m = document.createElement('meta'); m.name = 'fit'; m.content = out.join(' ');
  document.head.appendChild(m);
});
</script>
</body>
</html>
`;

/* nothing in the paper may claim what was not measured */
const said = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
const banned = said.match(/more efficient than any|better than any|completely new|unbreakable|\bsecure\b/i);
if (banned) throw new Error('The paper says "' + banned[0] + '", which it must not.');

const htmlPath = path.join(HERE, 'whitepaper.html');
fs.writeFileSync(htmlPath, html);
const words = said.replace(/&[a-z]+;/g, ' ').split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
if (!browser) { console.log('whitepaper.html written. No Chrome or Edge found to print it: open it and print to PDF, A4, no margins, background graphics on.'); process.exit(0); }
const url = 'file:///' + htmlPath.replace(/\\/g, '/');
const profile = path.join(os.tmpdir(), 'seed-whitepaper-' + process.pid);
const common = ['--headless=new', '--disable-gpu', '--user-data-dir=' + profile, '--virtual-time-budget=5000'];

/* does every page hold its text? */
const dom = execFileSync(browser, [...common, '--dump-dom', url], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const fit = (dom.match(/<meta name="fit" content="([^"]*)"/) || [])[1];
if (!fit) throw new Error('The browser did not say whether the pages hold their text.');
const fits = fit.split(' ').map((s) => { const [n, over, left, w] = s.split(':'); return { n: +n, over: +over, left: +left, wide: w === 'wide' }; });
console.log('page: room left above the foot, in px\n' + fits.map((f) => `  ${String(f.n).padStart(2)}: ${String(f.left).padStart(4)}${f.over > 0 ? '   OVER by ' + f.over : ''}${f.wide ? '   TOO WIDE' : ''}`).join('\n'));
const bad = fits.filter((f) => f.over > 0 || f.wide);
if (bad.length && !process.argv.includes('--anyway')) throw new Error('Page ' + bad.map((f) => f.n).join(', ') + ' does not hold its text. Nothing was printed (add --anyway to print and look).');

const out = path.join(ROOT, 'Epimystic Seed - White Paper.pdf');
execFileSync(browser, [...common, '--no-pdf-header-footer', '--print-to-pdf=' + out, url], { stdio: 'ignore' });
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 }); } catch (e) { /* the browser still holds it */ }
fs.writeFileSync(out, signed(fs.readFileSync(out)));       // the paper names its maker, not the browser that printed it
const printed = (fs.readFileSync(out, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
console.log(`${out}\n${fs.statSync(out).size} bytes, ${printed} pages (${TOTAL} meant), about ${words} words`);
if (printed !== TOTAL) throw new Error('The PDF has ' + printed + ' pages and ' + TOTAL + ' were meant.');
