/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * How fast is it?  Every number is the best of all runs so far and is kept in results/speed.json, because other work on the same
 * computer only ever makes a run slower. When the program has changed, that file is deleted first.
 *
 *   node tests/measure.mjs sums         the arithmetic alone, in memory: one thread and four, WebAssembly and JavaScript, and the
 *                                       plain way, each block of the companion out of each block of the file
 *   node tests/measure.mjs files        making, looking and healing on a real disk, at several strengths
 *   node tests/measure.mjs places       laying into places and gathering
 *   node tests/measure.mjs large X:\    one file of 2.5 GB in a folder of its own on that disk. It is removed at once
 *   node tests/measure.mjs show
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), { Mend } = need('../lib/mend.js'), { Loom, WIDTH } = need('../lib/field.js'), { Crew } = need('../lib/crew.js'), C = need('../lib/companion.js'), HERE = path.dirname(fileURLToPath(import.meta.url)), FILE = path.join(HERE, '..', 'results', 'speed.json');
const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return { note: 'Best of several runs on one computer with 8 cores, which was busy with other work all the time. MB/s are millions of bytes of the protected file in a second.', runs: 0, best: {} }; } }, all = read();
const best = (key, bytes, ms, more = {}) => { const x = bytes / 1e3 / ms, v = x < 10 ? +x.toFixed(1) : Math.round(x), old = all.best[key]; if (!old || old.speed < v) all.best[key] = { speed: v, ...more }; console.log(`${key.padEnd(58)} ${String(v).padStart(6)} MB/s   best ${all.best[key].speed}`); };
const save = () => { all.runs++; fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(all, null, 1)); }, time = (f) => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6; }, of = (bytes) => ({ kind: 'file', name: 'x', bytes, files: [{ path: 'x', size: bytes, time: 0 }], folders: [] });
const STRENGTHS = [.05, .1, .25, .5, 1], what = process.argv[2] || 'show';
/* damage as a disk does it: the date stays */
const hurt = (p, f) => { const s = fs.statSync(p), h = fs.openSync(p, 'r+'); f(h); fs.closeSync(h); fs.utimesSync(p, s.atime, s.mtime); };

if (what === 'sums') {
  const BYTES = 48e6;
  for (const [threads, slow] of [[0, false], [3, false], [0, true]]) {
    const crew = new Crew({ threads, slow }); crew.wake();
    for (const s of slow ? [.1] : STRENGTHS) {
      const q = C.plan(of(256e6), s, ''), M = q.M, H = Math.max(2048, Math.min(q.B, Math.floor(BYTES / M / 2048) * 2048)), points = 2 * M, own = { at: points * 128, size: Loom.own(M) }, sum = own.at + own.size * crew.size, one = sum + M * H, L = crew.room(one + M * H); L.factors(M, points); for (let i = 0; i < M * H; i += 65536) crypto.randomFillSync(L.B, one + i, Math.min(65536, M * H - i));
      const shape = { rows: M, height: H, points }; let fold = Infinity, unfold = Infinity; for (let r = 0; r < (slow ? 2 : 5); r++) { fold = Math.min(fold, time(() => crew.run([['fold', { ...shape, from: one, to: sum, number: M }]], own))); unfold = Math.min(unfold, time(() => crew.run([['unfold', { ...shape, from: sum, to: one, number: 0 }]], own))); }
      /* the whole file is folded once, and one companion unfolded at the end */
      best(`arithmetic, ${100 * s}%, ${threads ? threads + 1 : 1} thread${threads ? 's' : ''}${slow ? ', JavaScript' : ''}`, M * H, fold + unfold * M / q.K, { leaves: M });
      if (!slow && !threads) { const w = 4096, rows = Math.min(8, M), n = Math.min(M, 256); L.table(own.at, 12345); const f = L.f.into, ms = Math.min(...Array.from({ length: 4 }, () => time(() => { for (let o = 0; o < H; o += w) for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) f(sum + j * H + o, one + i * H + o, own.at, Math.min(w, H - o), 0, 0); }))); best(`the plain way, ${100 * s}%, 1 thread`, n * H, ms * M / rows, { leaves: M }); }
    }
    crew.end();
  }
  save();
}
if (what === 'files' || what === 'places') {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'mend-speed-')), p = path.join(top, 'x.bin'), N = 96e6, b = Buffer.alloc(N); for (let i = 0; i < N; i += 1 << 20) crypto.randomFillSync(b, i, Math.min(1 << 20, N - i)); fs.writeFileSync(p, b);
  try {
    for (const threads of [4]) {
      const M = new Mend({ threads, room: 160e6 }), t = `, ${threads} threads`;
      if (what === 'files') for (const s of STRENGTHS) {
        best('for comparison: the system copies the file', N, time(() => fs.copyFileSync(p, p + '.copy'))); fs.rmSync(p + '.copy'); best('for comparison: SHA-256 of the file, 1 thread', N, time(() => M.disk.digest(p))); fs.rmSync(p + '.mend', { force: true });
        const r = (() => { let r; best(`making, ${100 * s}%${t}`, N, time(() => { r = M.protect(p, { strength: s }); }), { leaves: r.leaves, block: r.block, size: r.size, of: N, places: r.places }); return r; })(); for (let i = 0; i < 2; i++) best(`looking${t}`, N, time(() => M.look(p)));
        /* one bit in each of so many blocks, spread over the whole file: one single stretch would be healed up to a third faster */
        const lost = Math.min(r.places, r.blocks), apart = Math.max(1, Math.floor(r.blocks / lost)); hurt(p, (h) => { for (let j = 0; j < lost; j++) { const at = j * apart * r.block + 7; fs.writeSync(h, Buffer.from([b[at] ^ 1]), 0, 1, at); } }); let g; best(`healing as much as it bears, ${100 * s}%${t}`, N, time(() => { g = M.heal(p); }), { lost }); M.release(p); if (!g.healed.length || crypto.hash('sha256', fs.readFileSync(p)) !== crypto.hash('sha256', b)) throw new Error('It was not healed as it was.');
        hurt(p, (h) => fs.writeSync(h, Buffer.from([b[4e7] ^ 1]), 0, 1, 4e7)); best(`healing one bit${t}`, N, time(() => M.heal(p))); M.release(p);
      } else { let r, g; best(`laying into 5 places, 3 needed${t}`, N, time(() => { r = M.spread(p); })); fs.rmSync(r.pieces[0]); fs.rmSync(r.pieces[2]); best(`gathering from 3 places${t}`, N, time(() => { g = M.gather(r.folder, { to: path.join(top, 'back') }); })); if (crypto.hash('sha256', fs.readFileSync(g.path)) !== crypto.hash('sha256', b)) throw new Error('It did not come back as it was.'); }
      M.end();
    }
    save();
  } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
if (what === 'large') {
  const root = process.argv[3]; if (!root) throw new Error('On which disk?'); const top = fs.mkdtempSync(path.join(path.resolve(root), 'mend-large-')), p = path.join(top, 'large.bin'), N = 2.5e9, piece = Buffer.alloc(16e6), sum = crypto.createHash('sha256'), s = (ms) => +(ms / 1000).toFixed(1);
  try {
    const h = fs.openSync(p, 'w'); for (let at = 0; at < N; at += piece.length) { for (let i = 0; i < piece.length; i += 1 << 20) crypto.randomFillSync(piece, i, Math.min(1 << 20, piece.length - i)); const n = Math.min(piece.length, N - at); sum.update(piece.subarray(0, n)); fs.writeSync(h, piece, 0, n, at); } fs.closeSync(h); const was = sum.digest('hex');
    const M = new Mend({ threads: 4, room: 256e6 }), l = { bytes: N, threads: 4 }; let r; l.making = s(time(() => { r = M.protect(p); })); l.companion = r.size; l.places = r.places; l.piece = r.piece; l.looking = s(time(() => { if (!M.look(p).sound) throw new Error('not whole'); })); const lost = Math.floor(r.piece * .9); hurt(p, (h) => { for (let at = 0; at < lost; at += piece.length) fs.writeSync(h, piece, 0, Math.min(piece.length, lost - at), 1e9 + at); }); l.lost = lost;
    l.healing = s(time(() => M.heal(p))); M.release(p); if (M.disk.digest(p).toString('hex') !== was) throw new Error('It was not healed as it was.'); l.memory = Math.round(process.resourceUsage().maxRSS / 1024); M.end(); console.log(l); if (!all.large || l.making + l.looking + l.healing < all.large.making + all.large.looking + all.large.healing) all.large = l; save();
  } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
if (what === 'show') { for (const [k, v] of Object.entries(all.best)) console.log(`${k.padEnd(58)} ${String(v.speed).padStart(6)} MB/s`); console.log(all.large || ''); }
