/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Measures Seed against the compressors that are installed on this computer, on the same files.
 * Each of the others is given several of its strongest ordinary settings and credited
 * with whichever came out smallest for that file. Nothing is assumed: every number
 * printed is a size that was really made here.
 *
 *   node seed/tests/measure.js <folder or files...> [--level 7] [--no-unfold] [--json out.json] [--jobs n] [--only seed|others]
 *
 * Seed is run both ways (condense, then unfold) and the unfolded bytes are compared
 * with the original; a file whose round trip fails is reported as FAILED.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

function firstExisting(list) { for (const p of list) if (fs.existsSync(p)) return p; return null; }
const TOOLS = {
  xz: firstExisting(['C:/Program Files/Git/mingw64/bin/xz.exe', '/mingw64/bin/xz.exe', '/usr/bin/xz']),
  bzip2: firstExisting(['C:/Program Files/Git/mingw64/bin/bzip2.exe', '/mingw64/bin/bzip2.exe', '/usr/bin/bzip2']),
  sevenZip: firstExisting(['C:/Program Files/7-Zip/7z.exe', '/usr/bin/7z']),
  brotli: firstExisting(['C:/Program Files/Git/mingw64/bin/brotli.exe', '/mingw64/bin/brotli.exe', '/usr/bin/brotli']),
};

function run(exe, args) { return execFileSync(exe, args, { maxBuffer: 2 ** 31 - 1, stdio: ['ignore', 'pipe', 'ignore'] }); }

function sevenZ(file, method) {
  const tmp = path.join(os.tmpdir(), 'seed-measure-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.7z');
  try {
    execFileSync(TOOLS.sevenZip, ['a', '-t7z', '-mx=9', ...method, '-bso0', '-bsp0', tmp, file], { stdio: 'ignore' });
    return fs.statSync(tmp).size;
  } finally { try { fs.unlinkSync(tmp); } catch (e) { /* nothing was written */ } }
}

// The smallest of several attempts, and which attempt it was. No one setting of these tools is
// best for every file (PPMd's best order, for one, runs from 6 to 32), so each tool is given
// several of its strongest ordinary settings and credited with its best for each file.
function best(tries) {
  let b = null;
  for (const [how, fn] of tries) {
    let v = null;
    try { v = fn(); } catch (e) { v = null; }
    if (v != null && (b === null || v < b.size)) b = { size: v, how };
  }
  return b;
}
const zstd = (d, extra) => zlib.zstdCompressSync(d, { params: Object.assign({ [zlib.constants.ZSTD_c_compressionLevel]: 22 }, extra) }).length;
const brotli = (d, extra) => zlib.brotliCompressSync(d, { params: Object.assign({
  [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: d.length }, extra) }).length;

// name -> function(file path, data) -> { size in bytes, how } or null if the tool is not here
const OTHERS = {
  'gzip -9': (f, d) => ({ size: zlib.gzipSync(d, { level: 9 }).length, how: 'level 9' }),
  'bzip2 -9': (f) => TOOLS.bzip2 ? { size: run(TOOLS.bzip2, ['-9', '-c', f]).length, how: '-9' } : null,
  'zstd 22': (f, d) => zlib.zstdCompressSync ? best([
    ['level 22', () => zstd(d, {})],
    ['level 22, 128 MB window, long-distance matching', () => zstd(d, { [zlib.constants.ZSTD_c_windowLog]: 27, [zlib.constants.ZSTD_c_enableLongDistanceMatching]: 1 })],
  ]) : null,
  'brotli 11': (f, d) => best([
    ['quality 11, 16 MB window', () => brotli(d, { [zlib.constants.BROTLI_PARAM_LGWIN]: 24 })],
    // The large window is run as its own program: when Brotli cannot get the memory it wants, it ends
    // the whole process without a word. With a 1 GB window this happened on a computer with 16 GB.
    ['quality 11, large window (128 MB)', () => TOOLS.brotli ? run(TOOLS.brotli, ['-q', '11', '--large_window=27', '-c', f]).length : null],
  ]),
  'xz -9e': (f) => TOOLS.xz ? best([
    ['-9e', () => run(TOOLS.xz, ['-9e', '-T1', '-c', f]).length],
    ['-9e with the x86 filter', () => run(TOOLS.xz, ['--x86', '--lzma2=preset=9e', '-T1', '-c', f]).length],
  ]) : null,
  '7z lzma2': (f) => TOOLS.sevenZip ? best([
    ['ultra, 256 MB dictionary', () => sevenZ(f, ['-m0=lzma2:d=256m:fb=273'])],
    ['ultra, 256 MB dictionary, x86 filter', () => sevenZ(f, ['-m0=BCJ', '-m1=lzma2:d=256m:fb=273'])],
  ]) : null,
  '7z ppmd': (f) => TOOLS.sevenZip ? best([6, 8, 12, 16, 24, 32].map((o) => ['order ' + o + ', 1 GB', () => sevenZ(f, ['-m0=PPMd:mem=1024m:o=' + o])])) : null,
};

if (!isMainThread) {
  const { file, level, doUnfold, seedPath, only } = workerData;
  const S = require(seedPath);
  const d = fs.readFileSync(file);
  const row = { file, size: d.length, others: {}, how: {} };
  if (!only || only === 'seed') {
    let t = Date.now();
    const s = S.condense(d, { level });
    row.seed = s.length; row.tc = (Date.now() - t) / 1000; row.held = (s[2] & 15) === 0;
    if (doUnfold) {
      t = Date.now();
      let ok = false;
      try { ok = Buffer.compare(Buffer.from(S.unfold(s)), d) === 0; } catch (e) { row.error = String(e.message || e); }
      row.tu = (Date.now() - t) / 1000; row.ok = ok;
    }
  }
  if (!only || only === 'others') {
    for (const name of Object.keys(OTHERS)) {
      try { const v = OTHERS[name](file, d); if (v != null) { row.others[name] = v.size; row.how[name] = v.how; } } catch (e) { row.others[name] = null; }
    }
  }
  parentPort.postMessage(row);
} else {
  const args = process.argv.slice(2);
  const take = (flag, def) => { const i = args.indexOf(flag); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
  const level = parseInt(take('--level', '7'), 10);
  const jsonOut = take('--json', null);
  const jobs = parseInt(take('--jobs', String(Math.max(1, Math.min(6, os.cpus().length - 2)))), 10);
  const only = take('--only', null);        // 'seed' or 'others': measure just that side (for large files, to spare memory)
  const noUnfold = args.includes('--no-unfold'); if (noUnfold) args.splice(args.indexOf('--no-unfold'), 1);
  const seedPath = path.join(__dirname, '..', 'seed.js');
  let files = [];
  for (const a of args) {
    if (fs.statSync(a).isDirectory()) for (const n of fs.readdirSync(a).sort()) { const p = path.join(a, n); if (fs.statSync(p).isFile()) files.push(p); }
    else files.push(a);
  }
  if (!files.length) { console.log('node seed/tests/measure.js <folder or files...> [--level 7] [--no-unfold] [--json out.json] [--jobs n] [--only seed|others]'); process.exit(0); }
  const rows = new Array(files.length);
  let next = 0, running = 0, done = 0;
  const startOne = () => {
    if (next >= files.length) return;
    const i = next++; running++;
    const w = new Worker(__filename, { workerData: { file: files[i], level, doUnfold: !noUnfold, seedPath, only } });
    w.on('message', (row) => { rows[i] = row; });
    w.on('error', (e) => { rows[i] = { file: files[i], size: fs.statSync(files[i]).size, error: String(e.message || e), others: {} }; });
    w.on('exit', () => { running--; done++; process.stderr.write(`\r${done}/${files.length} measured`); if (done === files.length) finish(); else startOne(); });
  };
  for (let k = 0; k < jobs; k++) startOne();

  function finish() {
    process.stderr.write('\n');
    const names = Object.keys(OTHERS).filter((n) => rows.some((r) => r.others[n] != null));
    const fmt = (v) => v == null ? '-' : String(v);
    const head = ['file', 'bytes', 'SEED', ...names, 'best other', 'seed vs best', 'round trip', 'c s', 'u s'];
    const table = [head];
    const tot = { size: 0, seed: 0, best: 0 }; const totN = {}; const wins = { seed: 0, other: 0, tie: 0 };
    for (const r of rows) {
      let bestName = null, best = Infinity;
      for (const n of names) if (r.others[n] != null && r.others[n] < best) { best = r.others[n]; bestName = n; }
      const vs = r.seed != null && best < Infinity ? ((r.seed / best - 1) * 100) : null;
      if (vs != null) { if (r.seed < best) wins.seed++; else if (r.seed > best) wins.other++; else wins.tie++; }
      tot.size += r.size; tot.seed += r.seed || 0; tot.best += best < Infinity ? best : 0;
      for (const n of names) if (r.others[n] != null) totN[n] = (totN[n] || 0) + r.others[n]; else totN[n] = NaN;
      table.push([path.basename(r.file), fmt(r.size), fmt(r.seed) + (r.held ? '*' : ''), ...names.map((n) => fmt(r.others[n])),
        bestName ? bestName : '-', vs == null ? '-' : (vs > 0 ? '+' : '') + vs.toFixed(1) + '%',
        r.error ? 'FAILED: ' + r.error : r.ok === undefined ? 'not run' : r.ok ? 'exact' : 'FAILED', r.tc != null ? r.tc.toFixed(1) : '-', r.tu != null ? r.tu.toFixed(1) : '-']);
    }
    table.push(['TOTAL', fmt(tot.size), fmt(tot.seed), ...names.map((n) => Number.isNaN(totN[n]) ? '-' : fmt(totN[n])), 'each file\'s best', tot.best ? ((tot.seed / tot.best - 1) * 100 > 0 ? '+' : '') + ((tot.seed / tot.best - 1) * 100).toFixed(1) + '%' : '-', '', '', '']);
    const widths = head.map((_, c) => Math.max(...table.map((row) => row[c].length)));
    for (const row of table) console.log(row.map((cell, c) => c === 0 || c === head.length - 5 || c === head.length - 3 ? cell.padEnd(widths[c]) : cell.padStart(widths[c])).join('  '));
    console.log(`\nSeed smaller than every other on ${wins.seed} of ${wins.seed + wins.other + wins.tie} files; larger on ${wins.other}.  * = held as it is (no shorter form found).`);
    console.log('"seed vs best" compares Seed with the smallest of the others for that file: negative means Seed is smaller.');
    if (rows.some((r) => r.ok === false || r.error)) { console.log('\nA ROUND TRIP FAILED.'); process.exitCode = 1; }
    if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ level, when: new Date().toISOString(), node: process.version, rows }, null, 1));
  }
}
