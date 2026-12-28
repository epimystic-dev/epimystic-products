/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Makes the paper of Seed, five pages in the house look, and the picture in the README.
 *
 *   node seed/product/build.js
 *
 * The sizes and percentages on the page "Measured" and in the picture are read from seed/results, not typed by hand.
 * It writes product/seed.html, prints it to "Seed - Epimystic.pdf" with Chrome or Edge, and draws paper/shot.png.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { NOTE, FONT } = require('../../studio/build.mjs');
const { open, signed } = require('../../studio/browser.mjs');

const HERE = __dirname;
const RESULTS = path.join(HERE, '..', 'results');
const read = (f) => JSON.parse(fs.readFileSync(path.join(RESULTS, f), 'utf8'));

const NAMES = { '7z ppmd': '7-Zip PPMd', '7z lzma2': '7-Zip LZMA2', 'xz -9e': 'xz', 'brotli 11': 'Brotli', 'zstd 22': 'Zstandard', 'bzip2 -9': 'bzip2', 'gzip -9': 'gzip' };
const mb = (bytes) => (bytes / 1e6).toFixed(1);

/* one set of files: Seed's total, each other's total, and Seed against each file's own best of the others */
function gather(seedFile, othersFile) {
  const S = read(seedFile), O = read(othersFile);
  const seedBy = {}; for (const r of S.rows) seedBy[r.file] = r;
  let size = 0, seed = 0, best = 0, wins = 0, exact = 0;
  const tot = {}; const per = [];
  for (const r of O.rows) {
    const s = seedBy[r.file];
    let b = Infinity, who = '';
    for (const n of Object.keys(r.others)) { tot[n] = (tot[n] || 0) + r.others[n]; if (r.others[n] < b) { b = r.others[n]; who = n; } }
    size += r.size; seed += s.seed; best += b;
    if (s.seed < b) wins++;
    if (s.ok) exact++;
    per.push({ file: r.file, size: r.size, seed: s.seed, best: b, who: NAMES[who] || who, lead: (1 - s.seed / b) * 100 });
  }
  const others = Object.keys(tot).map((n) => ({ name: NAMES[n] || n, bytes: tot[n] })).sort((a, b) => a.bytes - b.bytes);
  return { files: O.rows.length, size, seed, best, wins, exact, others, per, lead: (1 - seed / best) * 100 };
}
const silesia = gather('silesia-seed.json', 'silesia-others.json');
const enwik = gather('enwik8-seed-level7.json', 'enwik8-others.json');
const enwik9 = read('enwik8-seed-level9.json').rows[0];
const corpus = gather('corpus-seed.json', 'corpus-others.json');
const extremes = gather('extremes-seed.json', 'extremes-others.json');
const allExact = silesia.exact + enwik.exact + (enwik9.ok ? 0 : -1) + corpus.exact + extremes.exact;   // enwik8 is one file, measured twice
const allFiles = silesia.files + enwik.files + corpus.files + extremes.files;

const lead = (name) => corpus.per.find((p) => p.file === name).lead;
const span = (names) => { const v = names.map(lead).sort((a, b) => a - b); const lo = Math.round(v[0]), hi = Math.round(v[v.length - 1]); return lo === hi ? lo + '%' : lo + ' to ' + hi + '%'; };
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
const ordinaryWins = ordinary.filter((p) => p.seed < p.best).length;

/* The files where another compressor made the smaller form. The last page names them in words, so the words are
 * checked against the results here: if the results change, the build stops until that paragraph is rewritten. */
const lost = corpus.per.filter((p) => p.seed >= p.best);
const tiny = lost.filter((p) => p.size < 4096), rest = lost.filter((p) => p.size >= 4096);
const lostTo = [...new Set(lost.map((p) => p.who))];
const gap = (set) => { const d = set.map((p) => p.seed - p.best).sort((a, b) => a - b); return d[0] + ' to ' + d[d.length - 1]; };
if (lostTo.length !== 1 || tiny.length !== 3 || rest.map((p) => p.file).sort().join() !== 'doc_text.pdf,synth_random1m.bin,synth_repeat1m.bin'
  || Math.max(...rest.map((p) => (p.seed / p.best - 1) * 100)) >= 0.5)
  throw new Error('The results no longer match what the last page says about the exceptions. Rewrite that paragraph in build.js.');

function chart(title, note, set) {
  const rows = [{ name: 'Seed', bytes: set.seed, seed: true }, ...set.others];
  const max = rows[rows.length - 1].bytes;
  return `<div class="chart">
  <p class="lab">${title}</p>
  ${rows.map((r) => `<div class="bar${r.seed ? ' seed' : ''}"><span class="n">${r.name}</span><span class="track"><i style="width:${(100 * r.bytes / max).toFixed(2)}%"></i></span><span class="v">${mb(r.bytes)}</span></div>`).join('\n  ')}
  <p class="cap">${note}</p>
</div>`;
}

/* the interval: each row keeps one part of the row above */
function whole() {
  const W = 430, keep = [[0.03, 0.86], [0.05, 0.90], [0.60, 0.18], [0.06, 0.88], [0.04, 0.92]];
  const said = ['as expected', 'as expected', 'a surprise', 'as expected', 'as expected'];
  let a = 0, b = W, y = 8, out = `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="k"/>`;
  out += `<text x="${W + 14}" y="${y + 3.5}">the whole</text>`;
  for (let i = 0; i < keep.length; i++) {
    const len = b - a, na = a + len * keep[i][0], nb = na + len * keep[i][1];
    y += 17;
    out += `<line x1="${a.toFixed(1)}" y1="${y}" x2="${b.toFixed(1)}" y2="${y}" class="f"/><line x1="${na.toFixed(1)}" y1="${y}" x2="${nb.toFixed(1)}" y2="${y}" class="k"/>`;
    out += `<text x="${W + 14}" y="${y + 3.5}">${said[i]}</text>`;
    a = na; b = nb;
  }
  y += 17;
  out += `<circle cx="${((a + b) / 2).toFixed(1)}" cy="${y}" r="3.6"/><text x="${W + 14}" y="${y + 3.5}" class="ink">the seed</text>`;
  return `<svg class="whole" viewBox="0 0 ${W + 110} ${y + 10}" width="${W + 110}" height="${y + 10}" aria-hidden="true">${out}</svg>`;
}

/* The house look draws its grain with a filter. Printed, a filter is turned into one large picture per page, so the
 * same grain is made here once as a small tile (ink at the same strengths, twice as fine as a screen pixel)
 * and laid under every page. */
function grainTile() {
  const zlib = require('zlib');
  const N = 440, raw = Buffer.alloc(N * (1 + N * 2));
  let x = 0x5EED5EED;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let r = 0, p = 0; r < N; r++) {
    raw[p++] = 0;
    for (let c = 0; c < N; c++) {
      const n = (rnd() + rnd() + rnd()) / 3;
      let a = Math.round((0.5 * n - 0.14) * 255);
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

/* The cover, the header and the last line carry the full name. Inside the text it is called by its short name, Seed. */
const top = `<header class="top"><b>EPIMYSTIC</b><span>epimystic seed&trade;</span></header>`;
const foot = (n) => `<footer class="foot"><b>EPIMYSTIC</b><span>epimystic.com</span><span class="pn">${n} / 5</span></footer>`;

const html = `<!doctype html>
${NOTE('Seed')}
<html lang="en">
<head>
<meta charset="utf-8">
<title>Epimystic Seed</title>
<meta name="author" content="Epimystic">
<style>
  @font-face { font-family:Inter; src:url("../../studio/inter.woff2") format("woff2"); font-weight:100 900; font-style:normal; }
  @page { size:A4; margin:0; }
  :root { --field:#ffffff; --ink:#141412; --soft:#6e6a61; --rule:#b9b6ad; --big:25px; --gut:40mm; }
  * { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  html, body { margin:0; padding:0; background:var(--field); }
  body { color:var(--ink); font:400 13.6px/1.6 Inter, system-ui, sans-serif; -webkit-font-smoothing:antialiased; }
  .pn, .bar .v { font-variant-numeric:tabular-nums; }   /* only where figures stand in a column: elsewhere they push hyphens apart */
  .page { position:relative; width:210mm; height:297mm; padding:17mm 19mm 16mm; overflow:hidden; break-after:page; page-break-after:always; display:flex; flex-direction:column; }
  .page:last-child { break-after:auto; page-break-after:auto; }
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
  .lab { margin:0; font-size:9.6px; font-weight:400; line-height:1.5; letter-spacing:.3em; text-transform:uppercase; color:var(--soft); }
  .row > .lab { padding-top:.42em; padding-right:4mm; }
  .t p { margin:0 0 .85em; }
  .t p:last-child { margin-bottom:0; }
  .big { margin:0; font-size:var(--big); line-height:1.27; letter-spacing:-.012em; }
  .big .dot { width:7px; height:7px; margin-left:6px; }
  .soft { color:var(--soft); }
  ul.plain { margin:0; padding:0; list-style:none; color:var(--soft); }
  ul.plain li { padding:2.5px 0; }
  sup.tm { font-size:.36em; vertical-align:top; position:relative; top:.5em; margin-left:.06em; letter-spacing:0; }

  /* 1 */
  .cover .head { margin-top:74mm; align-items:center; }
  .cover .head .dot { width:18px; height:18px; }
  .cover h1 { margin:0; font-size:60px; font-weight:400; line-height:1; letter-spacing:-.035em; white-space:nowrap; }
  .cover .deck { grid-column:2; margin:26px 0 0; font-size:27px; line-height:1.25; letter-spacing:-.012em; color:var(--soft); }
  .cover .when { grid-column:2; margin:22px 0 0; font-size:11px; letter-spacing:.02em; color:var(--soft); }
  .cover .says { margin-top:auto; margin-bottom:20mm; }
  .cover .says li { padding:4px 0; font-size:14.4px; }

  /* text pages */
  .sec { margin:0 0 9.5mm; }
  .first { margin-top:15mm; }
  .pairs { display:grid; grid-template-columns:minmax(0, 46%) minmax(0, 1fr); column-gap:7mm; row-gap:6.4px; }
  .pairs .a { color:var(--ink); }
  .pairs .b { color:var(--soft); }
  .own { display:grid; grid-template-columns:minmax(0, 29%) minmax(0, 1fr); column-gap:7mm; row-gap:8px; }
  .tight .sec { margin-bottom:6mm; }
  .tight .first { margin-top:9mm; }
  .own .a { color:var(--ink); }
  .own .b { color:var(--soft); }
  .whole { display:block; margin:1mm 0 3.5mm; overflow:visible; }
  .whole line.k { stroke:var(--ink); stroke-width:1.3; }
  .whole line.f { stroke:var(--rule); stroke-width:.7; }
  .whole circle { fill:var(--ink); }
  .whole text { font:400 9.6px Inter, sans-serif; letter-spacing:.02em; fill:var(--soft); }
  .whole text.ink { fill:var(--ink); }
  .one { margin-top:auto; margin-bottom:12mm; }

  /* 4: measured */
  .chart { margin:0 0 5.4mm; }
  .chart .lab { margin-bottom:6px; }
  .bar { display:flex; align-items:center; height:14.3px; color:var(--soft); font-size:12px; }
  .bar .n { flex:none; width:31mm; }
  .bar .track { flex:1; position:relative; height:1px; }
  .bar .track i { position:absolute; left:0; top:0; height:1px; background:var(--soft); }
  .bar .track i::after { content:""; position:absolute; right:-2.5px; top:-2px; width:5px; height:5px; border-radius:50%; background:var(--soft); }
  .bar .v { flex:none; width:13mm; text-align:right; }
  .bar.seed { color:var(--ink); font-weight:500; }
  .bar.seed .track i { height:2px; top:-.5px; background:var(--ink); }
  .bar.seed .track i::after { right:-4px; top:-3px; width:8px; height:8px; background:var(--ink); }
  .cap { margin:5px 0 0; font-size:11.4px; line-height:1.5; color:var(--soft); }
  .kinds { display:grid; grid-template-columns:1fr 1fr; column-gap:12mm; row-gap:2.5px; font-size:12.4px; }
  .kinds div { display:flex; justify-content:space-between; color:var(--soft); }
  .kinds div b { font-weight:400; color:var(--ink); }
  .small { font-size:11.6px; line-height:1.55; color:var(--soft); }

  /* 5 */
  .open .sec { margin-bottom:8.5mm; }
  .code { margin:7px 0 9px; font:500 12.4px/1.7 Inter, sans-serif; letter-spacing:0; color:var(--ink); }
  .legal { margin:0 0 6mm; font-size:10.4px; line-height:1.55; color:var(--soft); }
</style>
</head>
<body>

<section class="page cover">
  ${top}
  <main>
    <div class="row head">
      <span class="dot"></span>
      <h1>Epimystic Seed<sup class="tm">&trade;</sup></h1>
      <p class="deck">Compression that writes only the difference.</p>
      <p class="when">An Epimystic product &nbsp;&middot;&nbsp; December 2026</p>
    </div>
    <div class="row says">
      <span></span>
      <ul class="plain">
        <li>smaller than the compressors in everyday use, on ordinary files</li>
        <li>gives every file back exactly</li>
        <li>carries no dictionary and reads no format</li>
        <li>takes its time</li>
      </ul>
    </div>
  </main>
  ${foot(1)}
</section>

<section class="page">
  ${top}
  <main>
    <div class="row sec first">
      <p class="lab">What it is</p>
      <div class="t">
        <p class="big">Seed makes a file smaller and gives it back exactly.</p>
      </div>
    </div>
    <div class="row sec">
      <span></span>
      <div class="t">
        <p>The small form is called a seed. To condense is to make a seed from a file. To unfold is to make the file again from its seed, byte for byte. Nothing is left out, and nothing is rounded.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">How it works</p>
      <div class="t">
        <p>A model goes through the file once, bit by bit. Before each bit it says what it expects, out of everything the file has shown it so far.</p>
        <p>Only the difference between what it expected and what came is written into the seed. Where the file goes on as expected, almost nothing is written. Where it surprises, more is.</p>
        <p>To unfold, the same model begins again from nothing and goes forward, and the seed tells it at every bit what came. Nothing is run backwards.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">One place</p>
      <div class="t">
        ${whole()}
        <p class="soft">A seed names one place on one line. With every bit a part of what is left is kept: nearly all of it when the bit was expected, a small part when it surprised. The less is left at the end, the longer the seed.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">Without</p>
      <ul class="plain">
        <li>no dictionary</li>
        <li>no copying from what has passed, and no pointers back</li>
        <li>no knowledge of kinds of file, and no header read</li>
        <li>nothing lost</li>
      </ul>
    </div>
    <div class="row one">
      <span></span>
      <p class="big">what was expected need not be written<span class="dot"></span></p>
    </div>
  </main>
  ${foot(2)}
</section>

<section class="page tight">
  ${top}
  <main>
    <div class="row sec first">
      <p class="lab">Where it comes from</p>
      <div class="t">
        <p class="big">Worked out from Epimystic&rsquo;s own principles, all of them together.</p>
      </div>
    </div>
    <div class="row sec">
      <span></span>
      <div class="t">
        <p>Seed was not adapted from another compressor. What it does follows from the principles. Its sizes and rates were settled by measuring. No file of another program is in it.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">The principles</p>
      <div class="pairs">
        <span class="a">learning is not storing</span><span class="b">so Seed never copies from what has passed, and no seed points back</span>
        <span class="a">what is learned is expected</span><span class="b">so only the difference needs writing</span>
        <span class="a">likeness counts, not nearness</span><span class="b">a bit is related to earlier ones by what stands before it, never by distance</span>
        <span class="a">nothing outside is needed</span><span class="b">it begins with no preference and learns only from the file in hand</span>
        <span class="a">nothing is lost</span><span class="b">every file comes back exactly</span>
        <span class="a">going back is a new step</span><span class="b">to unfold, the same model goes forward once more</span>
        <span class="a">an end has to be checked</span><span class="b">a seed that was changed or cut does not open</span>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">What is its own</p>
      <div class="own">
        <span class="a">the record</span><span class="b">For each situation the last six bits that came, exactly, or how long one bit has gone on repeating. What such a record means is learned from the file itself.</span>
        <span class="a">repeats</span><span class="b">When a stretch comes again, the byte that followed it before is expected. Only this one byte is kept, never the stretch itself.</span>
        <span class="a">runs, without a language</span><span class="b">It finds words, numbers and fields by the kind of their bytes. It knows no language and no format.</span>
        <span class="a">rows and cells</span><span class="b">It finds the width of a table or a picture from the bytes alone.</span>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">Said plainly</p>
      <div class="t">
        <p>What is known: expecting what comes and writing only the difference is an established way to compress. Researchers call its strongest form context mixing, and parts of Seed&rsquo;s arithmetic have the usual forms of the PAQ programs by Matt Mahoney and others. What is Seed&rsquo;s own stands above.</p>
      </div>
    </div>
  </main>
  ${foot(3)}
</section>

<section class="page">
  ${top}
  <main>
    <div class="row sec first" style="margin-top:11mm; margin-bottom:6mm">
      <p class="lab">Measured</p>
      <div class="t">
        <p class="big">Smaller than the compressors in everyday use.</p>
        <p class="soft" style="margin-top:8px">On ${silesia.wins === silesia.files ? 'every one' : silesia.wins} of the ${silesia.files} files of the Silesia benchmark, on the ${Math.round(enwik.size / 1e6)} MB text benchmark, and on ${corpus.wins} of ${corpus.files} mixed files. The ${corpus.files - corpus.wins} exceptions are on the last page. Sizes are in MB, a million bytes; shorter is better.</p>
      </div>
    </div>
    <div class="row">
      <span></span>
      <div>
        ${chart(`Silesia benchmark &nbsp;&middot;&nbsp; ${silesia.files} files &nbsp;&middot;&nbsp; ${mb(silesia.size)} MB`, `Seed ${silesia.lead.toFixed(0)}% smaller than the best of the others taken file by file.`, silesia)}
        ${chart(`Text benchmark, enwik8 &nbsp;&middot;&nbsp; ${mb(enwik.size)} MB`, `Seed ${enwik.lead.toFixed(0)}% smaller than the best of the others; ${mb(enwik9.seed)} MB at its largest setting.`, enwik)}
        ${chart(`Mixed files &nbsp;&middot;&nbsp; ${corpus.files} files &nbsp;&middot;&nbsp; ${mb(corpus.size)} MB`, `Seed ${corpus.lead.toFixed(0)}% smaller than the best of the others taken file by file.`, corpus)}
      </div>
    </div>
    <div class="row sec" style="margin-bottom:5mm">
      <p class="lab">By kind of file</p>
      <div>
        <div class="kinds">
          ${KINDS.map(([k, v]) => `<div><span>${k}</span><b>${v} smaller</b></div>`).join('\n          ')}
        </div>
        <p class="cap">How much smaller the seed is than the smallest any of the others made of the same file.</p>
      </div>
    </div>
    <div class="row">
      <p class="lab">How</p>
      <p class="small" style="margin:0">Each of the others was run at several of its strongest settings and credited with its best for every file. Every seed was unfolded and compared with the original: ${allExact} of ${allFiles} files exact. One computer, 25 November 2026.</p>
    </div>
  </main>
  ${foot(4)}
</section>

<section class="page open">
  ${top}
  <main>
    <div class="row sec first">
      <p class="lab">Where it fits</p>
      <div class="t">
        <p class="big">For what is kept long and opened seldom.</p>
        <p class="soft" style="margin-top:8px">Archives, records, logs, backups.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">What it asks</p>
      <div class="t">
        <p>Time: about 0.13 MB a second on one core, each way. Everyday compressors open a file hundreds to thousands of times faster. And memory: up to 556 MB at its usual setting.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">The exceptions</p>
      <div class="t">
        <p>${lostTo[0]} was smaller on ${lost.length} of the ${corpus.files} mixed files: three text files under 4 KB, by ${gap(tiny)} bytes, and a PDF and two files of noise, by under half of one percent.</p>
        <p>Research compressors (cmix, paq8px) are about a quarter smaller on the two benchmarks by their published results, at many times the time and memory. On the text benchmark some are both smaller and faster, mcm for one.</p>
      </div>
    </div>
    <div class="row sec">
      <p class="lab">Limits</p>
      <ul class="plain">
        <li>files that are compressed already, or have no pattern, hardly get smaller</li>
        <li>it takes one file at a time, all of it in memory, and was tried up to 100 MB</li>
        <li>a seed is not secret, and no seal against someone who means to deceive</li>
        <li>it was tried on one computer only, with Node.js 26 on Windows</li>
      </ul>
    </div>
    <div class="row sec">
      <p class="lab">Use</p>
      <div class="t">
        <p>Drag a file onto CONDENSE.bat, or type one line in the folder seed:</p>
        <p class="code">node seed.js condense report.pdf<br>node seed.js unfold report.pdf.seed</p>
        <p class="soft">An ordinary computer and Node.js, nothing else. Keep the program together with your seeds.</p>
      </div>
    </div>
    <div class="row one" style="margin-bottom:9mm">
      <p class="lab" style="padding-top:.95em">In one line</p>
      <p class="big">Seed keeps only what the file did not let it expect<span class="dot"></span></p>
    </div>
    <p class="legal">Epimystic Seed&trade; is a trade mark claimed by Epimystic. The program is open source under the Apache License 2.0: github.com/epimystic-dev/epimystic-products. The figures are Epimystic&rsquo;s own, measured on one computer, except those marked as published. No one else has checked them.</p>
  </main>
  ${foot(5)}
</section>

</body>
</html>
`;

fs.writeFileSync(path.join(HERE, 'seed.html'), html);

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
if (!browser) { console.log('seed.html written. No Chrome or Edge found to print it: open seed.html and print to PDF, A4, no margins, background graphics on.'); process.exit(0); }
const out = path.join(HERE, '..', 'Seed - Epimystic.pdf');
const profile = path.join(require('os').tmpdir(), 'seed-paper-' + process.pid);
execFileSync(browser, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--user-data-dir=' + profile, '--virtual-time-budget=4000',
  '--print-to-pdf=' + out, 'file:///' + path.join(HERE, 'seed.html').replace(/\\/g, '/')], { stdio: 'ignore' });
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 }); } catch (e) { /* the browser still holds it */ }
fs.writeFileSync(out, signed(fs.readFileSync(out)));       // the paper names its maker, not the browser that printed it
const pages = (fs.readFileSync(out, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
console.log(`${out}\n${fs.statSync(out).size} bytes, ${pages} pages`);
console.log(`figures used: silesia ${mb(silesia.seed)} vs ${silesia.others[0].name} ${mb(silesia.others[0].bytes)}; enwik8 ${mb(enwik.seed)} / ${mb(enwik9.seed)}; everyday ${mb(corpus.seed)}; exact ${allExact} of ${allFiles}`);

/* The picture in the README: the same files after each compressor, from the same results */
const picture = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Epimystic Seed</title><style>${FONT()}
  * { box-sizing:border-box; } body { margin:0; padding:44px 52px 42px; width:1000px; background:#efefed; color:#141412; font:400 17px/1.5 Inter, sans-serif; -webkit-font-smoothing:antialiased; }
  p { margin:0; } .big { font-size:30px; line-height:1.25; letter-spacing:-.014em; } .soft { margin:6px 0 28px; color:#65615a; }
  .bar { display:flex; align-items:center; height:34px; color:#65615a; } .n { flex:none; width:176px; } .v { flex:none; width:98px; text-align:right; font-variant-numeric:tabular-nums; }
  .track { flex:1; position:relative; height:1.5px; } .track i { position:absolute; left:0; top:0; height:1.5px; background:#65615a; } .track i::after { content:""; position:absolute; right:-4px; top:-3.5px; width:8px; height:8px; border-radius:50%; background:#65615a; }
  .seed { color:#141412; font-weight:500; font-size:19px; } .seed i { height:3px !important; top:-.75px !important; background:#141412 !important; } .seed i::after { width:16px !important; height:16px !important; right:-8px !important; top:-6.5px !important; background:#141412 !important; }
  .cap { margin-top:24px; font-size:14px; line-height:1.55; color:#65615a; }</style></head><body>
  <p class="big">The same ${silesia.files} files, after each compressor</p><p class="soft">${mb(silesia.size)} MB before. Shorter is better.</p>
  ${[{ name: 'Seed', bytes: silesia.seed, seed: true }, ...silesia.others].map((r) => `<div class="bar${r.seed ? ' seed' : ''}"><span class="n">${r.name}</span><span class="track"><i style="width:${(100 * r.bytes / silesia.others[silesia.others.length - 1].bytes).toFixed(2)}%"></i></span><span class="v">${mb(r.bytes)} MB</span></div>`).join('')}
  <p class="cap">The Silesia corpus, a public test set. Each of the others at its best of several settings for every file. Measured on one computer on 25&nbsp;November&nbsp;2026. Seed needs far more time than any of these seven, and the strongest research compressors, not shown here, make these files smaller still.</p></body></html>`;

(async () => {
  const b = await open();
  try {
    /* does every page hold its text? */
    const q = await b.page('file:///' + path.join(HERE, 'seed.html').replace(/\\/g, '/'), { width: 794, height: 1123 });
    await q.run('document.fonts.ready.then(() => true)');
    const room = await q.run(() => [...document.querySelectorAll('.page')].map((pg) => { const foot = pg.querySelector('.foot').getBoundingClientRect(), limit = pg.getBoundingClientRect().bottom - parseFloat(getComputedStyle(pg).paddingBottom); return foot.bottom > limit + 1 ? Math.round(limit - foot.bottom) : Math.round(foot.top - pg.querySelector('main').lastElementChild.getBoundingClientRect().bottom); }));
    console.log('room left above the foot of each page, in px: ' + room.join(', '));
    if (room.some((v) => v < 0)) { console.error('A page does not hold its text. Say less on it.'); process.exitCode = 1; }
    const shot = path.join(HERE, '..', 'paper', 'shot.png'); fs.mkdirSync(path.dirname(shot), { recursive: true });
    const p = await b.page('data:text/html;charset=utf-8,' + encodeURIComponent(picture), { width: 1000, height: 300, scale: 2 });
    await p.run('document.fonts.ready.then(() => true)'); await p.shot(shot, true); console.log(shot);
  } finally { await b.close(); }
})();
