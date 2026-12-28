/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The companion as a file: how large it will be, how it is made, and how it is read again when parts of it are gone. words.js
 * describes it byte by byte.
 */
const path = require('path'), { back, EXP, LOG } = require('./field.js'), { crc32, sha, MARK } = require('./crew.js'), { Row, safe, fault } = require('./files.js'), words = require('./words.js'), { up, number } = require('./work.js');
const { HEAD, MOST, FORMS, leafSize, begin, seal, kinds } = require('./leaves.js');

const SPACE = words.SPACE, FORM = FORMS.companion, FEWEST = 6;       // damaged places that are borne at least
const SHARES = Array.from({ length: 12 }, (_, i) => [1 << i, 3 << i]).flat().sort((a, b) => a - b);      // how many leaves may be needed for the record
const blockSize = (n) => { const b = Math.max(32, up(n, 32)); return b >= 65536 ? up(b, 4096) : b; };      // large blocks end where a sector of the disk ends
const textOf = (t, more) => Buffer.from(JSON.stringify({ mend: 1, kind: t.kind, name: t.name, bytes: t.bytes, ...more, files: t.files.map((f) => [f.path, f.size, f.time]), folders: t.folders }));

/* How a companion would be. More and smaller blocks bear more separate damages. But their marks take room, and the marks have to
   be there several times over. Of all ways that cost little more than the cheapest, the one with the most blocks is taken.
   strength: the share of the file that may be damaged and still comes back, wherever the damage lies. */
function plan(t, strength, made) {
  if (!(strength >= .01 && strength <= 3)) throw fault('STRENGTH', '', 'The strength is a share of the size, from 1% to 300%.');
  const { bytes } = t, F = t.files.length, listed = textOf(t, { made, strength, block: 1e6, heals: 1000 }).length, ways = [];
  const size = (J, M, k, K, B) => { const Q = 4 + J + K * MARK + F * 32, S = up(Q / k, 32), L = leafSize(B, S); return { Q, S, L, size: SPACE + M * L }; };
  for (let M = 8; M <= 4096; M *= 2) {
    let best = null;
    for (const k of SHARES) { const P = M - k, most = Math.min(Math.floor(P / strength), MOST - M); if (P < FEWEST || most < 1) break; const B = blockSize(bytes / most), K = Math.ceil(bytes / B), s = size(listed, M, k, K, B).size; if (!best || s < best.size) best = { M, k, P, K, B, size: s }; }
    if (best) ways.push(best);
  }
  const least = Math.min(...ways.map((w) => w.size)), more = .12 * strength * bytes + Math.min(65536, .1 * bytes) + 4096, w = ways.filter((x) => x.size <= least + more).at(-1);
  const text = textOf(t, { made, strength, block: w.B, heals: w.P }); return { ...w, ...size(text.length, w.M, w.k, w.K, w.B), text, made };
}

/* The sums as they are defined, done one by one at a few places chosen by chance. The fast way has to come to the same. */
class Trial {
  constructor(M, height) { this.spots = Array.from({ length: 3 }, () => 32 * Math.floor((Math.random() * height) / 32) + Math.floor(Math.random() * 16)); this.powers = [0, M - 1, Math.floor(Math.random() * M)]; this.sums = new Array(9).fill(0); }
  add(B, at, height, first, many) {
    for (let i = 0; i < many; i++) for (let a = 0; a < 3; a++) {
      const n = first + i, p = at + i * height + this.spots[a], v = B[p] | (B[p + 16] << 8); if (!v) continue;
      for (let b = 0; b < 3; b++) { const t = this.powers[b]; if (n) this.sums[3 * a + b] ^= EXP[(LOG[v] + LOG[n] * t) % 65535]; else if (!t) this.sums[3 * a + b] ^= v; }
    }
  }
  get closed() { return this.sums.every((s) => s === 0); }
}

/* The blocks of a new companion as they come, strip by strip. When they are few they wait in memory. Otherwise they are written where
   they will stay, and what is read back later has to be the same. */
class Blocks {
  constructor(w, h, { M, B, L }) { this.w = w; this.h = h; this.B = B; this.at = (i) => SPACE + i * L + HEAD; this.b = M * B <= w.room / 3 ? Buffer.allocUnsafe(M * B) : null; this.crcs = new Array(M).fill(0); }
  put(i, from, strip) { if (this.b) strip.copy(this.b, i * this.B + from); else { this.crcs[i] = crc32(strip, this.crcs[i]); this.w.disk.write(this.h, strip, this.at(i) + from); } }
  get(i, into) { if (this.b) this.b.copy(into, 0, i * this.B, (i + 1) * this.B); else { this.w.again(this.h, into, this.at(i)); if (crc32(into) !== this.crcs[i]) throw fault('WRITE', '', 'What was written is not what comes back from the disk. This disk should not be trusted.'); } }
}

/* Reads all files once, or several times when they are large, and writes the companion into the open file h. Marks and sums have to be of
   the same bytes. Where they come from two readings, the second is held against the first: a program that writes and puts the date back,
   or a disk that gives now this and now that, would leave a companion that can never heal. */
function make(w, t, q, h) {
  const { M, K, B } = q, blocks = new Blocks(w, h, q), row = new Row(w.disk, t.files), F = t.files.length, lines = w.scribe(row), once = w.room / 3 / M >= B, seen = new Uint32Array(once ? 0 : K); let marks, digests;
  if (!once) ({ marks, digests } = w.sweep(row, q, { lines }));
  const d = w.desk(q, 3, K * MARK + F * 32), { L, points, own, H, board: [sum, ...two] } = d, seals = d.more + K * MARK, chunks = Math.ceil(K / M);
  if (!K) w.crew.run([], own, lines(0, 0, sum, seals));                  // nothing but empty files
  for (let b = 0; b < B; b += H) {
    const tall = Math.min(H, B - b), shape = { rows: M, height: tall, points }, trial = new Trial(M, tall); if (!K) L.B.fill(0, sum, sum + M * tall);
    for (let c = 0; c < chunks; c++) {
      const at = two[c & 1], here = Math.min(M, K - c * M), first = c * M * B, jobs = [['fold', { ...shape, from: at, to: sum, number: (c + 1) * M, here, first: !c }]];
      if (once) row.read(first, d.view(at, here * B)); else for (let i = 0; i < here; i++) { const n = c * M + i, strip = d.view(at + i * tall, tall); row.read(first + i * B + b, strip); seen[n] = crc32(strip, seen[n]); }      // while the crew works on the group before
      trial.add(L.B, at, tall, (c + 1) * M, here); w.crew.finish(); if (once) jobs.unshift(['marks', { at, step: B, size: B, many: here, out: d.more + c * M * MARK }]);
      w.crew.start(jobs, own, once ? lines(first, Math.min(row.size, first + here * B), at, seals) : []); w.went(here * tall * (once ? 1 : .5));
    }
    w.crew.finish(); w.crew.run([['unfold', { ...shape, from: sum, to: two[0], number: 0 }]], own); trial.add(L.B, two[0], tall, 0, M);
    if (!trial.closed) throw fault('SUM', '', 'The sums do not close. This computer does not calculate as it should. No companion was made.');
    for (let i = 0; i < M; i++) blocks.put(i, b, d.view(two[0] + i * tall, tall));
  }
  if (once) { marks = Buffer.from(d.view(d.more, K * MARK)); digests = Buffer.from(d.view(seals, F * 32)); }
  else for (let j = 0; j < K; j++) if (seen[j] !== marks.readUInt32LE(j * MARK)) { const [[f]] = row.parts(j * B, (j + 1) * B); throw fault('BUSY', f.path, `${f.path} was not the same when it was read a second time. Either a program writes to it, or this disk cannot be trusted. No companion was made.`); }
  w.disk.shut(); w.still(t); const record = Buffer.concat([number(q.text.length), q.text, marks, digests]); finish(w, h, q, record, blocks); return record;
}

/* Writes the leaves, each with its head, its block, its share of the record and its seal; and the words before them. */
function finish(w, h, { M, K, B, k, P, S, L: step }, record, blocks) {
  const n = Math.max(1, Math.min(M, Math.floor((16 << 20) / step))), own = { at: 0, size: 128 }, rec = 128 * w.crew.size, area = rec + k * S, seals = area + n * step, L = w.crew.room(seals + n * 32), id = sha(record).subarray(0, 16);
  L.B.fill(0, rec, area); L.B.set(record, rec);
  for (let i = 0; i < M; i += n) {
    const many = Math.min(n, M - i); L.B.fill(0, area, area + many * step);
    for (let a = 0; a < many; a++) {
      const at = area + a * step; blocks.get(i + a, L.bytes.subarray(at + HEAD, at + HEAD + B)); begin(L.bytes, at, FORM, id, [i + a, M, K, B, k, S, record.length, step, 1]);
    }
    w.crew.run([['curve', { from: rec, size: S, k, to: area + HEAD + B, step, xs: Array.from({ length: many }, (_, a) => i + a + 1), many: 1 }]], own);
    seal(w, L, own, area, step, many, seals);
    w.disk.write(h, L.bytes.subarray(area, area + many * step), SPACE + i * step); w.went(many * B);
  }
  w.disk.write(h, words.companion(JSON.parse(record.toString('utf8', 4, 4 + record.readUInt32LE(0))), { P, B }), 0); w.disk.press(h);
}

/* A companion carries the time of its making as its own. By it one sees later whether a disk has shifted all times. */
const date = (disk, p, { made }) => { const t = new Date(made); try { disk.fs.utimesSync(p, t, t); } catch { /* then its time says nothing */ } };

/* ---- reading it again ------------------------------------------------------------------------------------------ */

/* Finds the leaves, and from their shares the record. few: only what it knows is asked for, and not whether all of it is whole. */
function open(w, p, few = false) {
  let near = null; for (const c of kinds(w, p, SPACE, FORM, few)) { if (c.found.size >= c.k) return record(w, p, c); if (!near || c.found.size > near.found.size) near = c; }
  throw Object.assign(fault('UNREADABLE', p, near ? `The companion can no longer be read. ${near.found.size} of its ${near.M} leaves are whole, and ${near.k} are needed.` : `${path.basename(p)} is not a companion, or nothing in it is whole any more.`), { whole: near ? near.found.size : 0, need: near && near.k, all: near && near.M });
}
function record(w, p, c) {
  const { M, K, B, k, S, Q, found } = c, some = [...found.keys()].slice(0, k), at = 128 * w.crew.size, to = at + k * S, L = w.crew.room(to + k * S), no = () => fault('UNREADABLE', p, 'The record of this companion does not close.');
  some.forEach((i, a) => w.disk.read(p, L.bytes.subarray(at + a * S, at + (a + 1) * S), found.get(i) + HEAD + B));
  const by = back(some.map((i) => i + 1)); w.crew.run([['sum', { size: S, list: by.map((f, t) => [to + t * S, some.map((_, a) => at + a * S), Array.from(f)]) }]], { at: 0, size: 128 });
  const r = Buffer.from(L.bytes.subarray(to, to + Q)); if (!sha(r).subarray(0, 16).equals(c.id)) throw no();
  const { J, text } = read(r, no), marks = 4 + J, digests = marks + K * MARK; if (digests + text.files.length * 32 !== Q || Math.ceil(text.bytes / B) !== K) throw no();
  const front = Buffer.alloc(SPACE); try { w.disk.read(p, front, 0); } catch { front.fill(0); }
  return { ...c, text, record: r, marks: r.subarray(marks, digests), digests: r.subarray(digests), lost: Array.from({ length: M }, (_, i) => i).filter((i) => !found.has(i)), words: front.equals(words.companion(text, c)) };
}
/* The text of a record. It may come from anywhere: no path in it may lead out of its folder. */
function read(r, no) {
  let text, J; try { J = r.readUInt32LE(0); text = JSON.parse(r.toString('utf8', 4, 4 + J)); } catch { throw no(); }
  const n = (x) => Number.isSafeInteger(x) && x >= 0, fine = text && text.mend === 1 && safe(text.name) && typeof text.made === 'string' && Number.isFinite(Date.parse(text.made)) && Array.isArray(text.files) && Array.isArray(text.folders) && text.files.every((f) => safe(f[0]) && n(f[1]) && Number.isFinite(f[2])) && text.folders.every(safe) && text.files.reduce((s, f) => s + f[1], 0) === text.bytes && (text.kind === 'folder' || (text.kind === 'file' && text.files.length === 1));
  if (!fine) throw no(); return { J, text };
}
const spans = (f, B) => (f.size ? Math.floor((f.at + f.size - 1) / B) - Math.floor(f.at / B) + 1 : 0);      // so many blocks are gone when this file is lost

module.exports = { plan, make, finish, date, Blocks, open, read, spans, textOf, blockSize, HEAD, SPACE };
