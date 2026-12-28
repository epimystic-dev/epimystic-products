/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The crew: several threads over one shared memory. The main thread reads and writes the files, one piece after the other,
 * as disks like it. Meanwhile the crew calculates on what was read before.
 *
 * A batch is a list of jobs, and a job has many small parts. Whoever is free takes the next part, until none is left. With
 * no threads the caller does it all, which is quicker for small files.
 */
const { Worker, MessageChannel, receiveMessageOnPort, workerData } = require('worker_threads'), crypto = require('crypto'), zlib = require('zlib');
const { Loom, WIDTH } = require('./field.js');

const sha = crypto.hash ? (b) => crypto.hash('sha256', b, 'buffer') : (b) => crypto.createHash('sha256').update(b).digest();
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
const crc32 = zlib.crc32 || ((b, c = 0) => { c = ~c; for (let i = 0; i < b.length; i++) c = (c >>> 8) ^ CRC[(c ^ b[i]) & 255]; return ~c >>> 0; });
const MARK = 16;                                                     // bytes: the CRC-32 of a block and the first 12 bytes of its SHA-256

const JOBS = {
  fold: { parts: (j) => Math.ceil(j.height / WIDTH), one: (L, j, i, own) => L.fold(j, i * WIDTH, own + 128) },
  unfold: { parts: (j) => Math.ceil(j.height / WIDTH), one: (L, j, i, own) => L.unfold(j, i * WIDTH, own + 128) },
  /* { at, step, size, many, out }: the mark of each block */
  marks: { parts: (j) => j.many, one: (L, j, i) => { const p = j.at + i * j.step, b = L.bytes.subarray(p, p + j.size), o = j.out + i * MARK; L.bytes.writeUInt32LE(crc32(b), o); L.B.set(sha(b).subarray(0, MARK - 4), o + 4); } },
  /* { at, step, size, many, out }: the whole SHA-256 of each */
  digests: { parts: (j) => j.many, one: (L, j, i) => { const p = j.at + i * j.step; L.B.set(sha(L.bytes.subarray(p, p + j.size)), j.out + i * 32); } },
  /* { from, to, height, by: [factor for each row] } */
  scale: { parts: (j) => j.by.length, one: (L, j, i, own) => { const o = i * j.height; if (j.by[i]) { L.table(own, j.by[i]); L.f.times(j.to + o, j.from + o, own, j.height, 0, 0); } else L.B.fill(0, j.to + o, j.to + o + j.height); } },
  /* { from, to, height, rows }: adds one board to another */
  plus: { parts: (j) => j.rows, one: (L, j, i) => { const o = i * j.height; L.f.add(j.to + o, j.height, j.from + o, j.height, 1, j.height); } },
  /* { from, size, k, to, step, xs, many }: groups of k parts; each group is seen from every number in xs:  d0 + d1*x + d2*x^2 + ... */
  curve: { parts: (j) => j.many * j.xs.length, one: (L, j, i, own) => { const n = j.xs.length, g = Math.floor(i / n), to = j.to + i * j.step, d = j.from + g * j.k * j.size; L.table(own, j.xs[i % n]); L.B.copyWithin(to, d + (j.k - 1) * j.size, d + j.k * j.size); for (let t = j.k - 2; t >= 0; t--) L.f.climb(to, d + t * j.size, own, j.size, 0, 0); } },
  /* { size, list: [[to, [from, ...], [factor, ...]], ...] } */
  sum: { parts: (j) => j.list.length, one: (L, j, i, own) => { const [to, from, by] = j.list[i]; L.B.fill(0, to, to + j.size); for (let k = 0; k < from.length; k++) if (by[k]) { L.table(own, by[k]); L.f.into(to, from[k], own, j.size, 0, 0); } } },
};

const TURN = 0, NEXT = 1, DONE = 2, WRONG = 3;
function take(L, { batch, own }, me, state) {
  const ends = []; let all = 0; for (const [what, j] of batch) ends.push(all += JOBS[what].parts(j));
  for (let i; (i = state ? Atomics.add(state, NEXT, 1) : me.next++) < all;) { let b = 0; while (i >= ends[b]) b++; const [what, j] = batch[b]; JOBS[what].one(L, j, i - (b ? ends[b - 1] : 0), own.at + me.number * own.size); }
}
/* The SHA-256 of whole files has to be taken in their order, so one hand does nothing else before it is done.
   scribe: [[at, length, where the digest goes when the file ends here, or null], ...] */
function write(L, me, scribe) { for (const [at, n, out] of scribe) { me.hash ||= crypto.createHash('sha256'); if (n) me.hash.update(L.bytes.subarray(at, at + n)); if (out !== null) { L.B.set(me.hash.digest(), out); me.hash = null; } } }

const loom = (memory, slow) => { const L = new Loom(memory, slow); L.bytes = Buffer.from(memory.buffer); return L; };

class Crew {
  constructor({ threads = 0, slow = false } = {}) { this.threads = threads; this.slow = slow; this.hands = []; this.state = new Int32Array(new SharedArrayBuffer(16)); this.me = { number: 0, next: 0, hash: null }; this.L = null; }
  get size() { return this.threads + 1; }                            // everyone needs a memory of their own as well
  /* a memory of at least so many bytes */
  room(bytes) { if (!this.L || this.L.B.length < bytes) { const pages = Math.ceil(bytes / 65536); if (pages > 32767) throw new Error('This asks for more memory than one program can have here.'); this.L = loom(new WebAssembly.Memory({ initial: pages, maximum: pages, shared: true }), this.slow); this.fresh = true; } return this.L; }
  wake() {
    if (this.hands.length || !this.threads) return; this.state = new Int32Array(new SharedArrayBuffer(16));      // those who were here before have left
    for (let i = 0; i < this.threads; i++) { const { port1, port2 } = new MessageChannel(), w = new Worker(__filename, { workerData: { crew: this.state, port: port2, number: i + 1, slow: this.slow }, transferList: [port2] }); w.unref(); port1.unref(); this.hands.push({ w, port: port1 }); }
    this.fresh = true;
  }
  /* Begins a batch and comes back at once, if there are hands to do it. */
  start(batch, own, scribe = []) {
    if (!this.hands.length) { this.me.next = 0; write(this.L, this.me, scribe); take(this.L, { batch, own }, this.me, null); return; }
    this.now = { batch, own }; Atomics.store(this.state, NEXT, 0); Atomics.store(this.state, DONE, 0);
    this.hands.forEach((h, i) => h.port.postMessage({ batch, own, scribe: i ? [] : scribe, memory: this.fresh ? this.L.memory : null })); this.fresh = false; Atomics.add(this.state, TURN, 1); Atomics.notify(this.state, TURN);
  }
  /* Helps with what is left, and waits for the others. */
  finish() {
    if (!this.now) return; const { state, hands, now } = this; this.now = null; take(this.L, now, this.me, state);
    for (let n; (n = Atomics.load(state, DONE)) < hands.length;) if (Atomics.wait(state, DONE, n, 600000) === 'timed-out') throw new Error('One of the threads does not answer any more.');
    if (Atomics.exchange(state, WRONG, 0)) for (const h of hands) { const m = receiveMessageOnPort(h.port); if (m) throw new Error('One of the threads failed: ' + m.message); }
  }
  run(batch, own, scribe) { this.start(batch, own, scribe); this.finish(); }
  end() { if (this.now) try { this.finish(); } catch { /* it ends anyway */ } for (const h of this.hands) h.port.postMessage(null); Atomics.add(this.state, TURN, 1); Atomics.notify(this.state, TURN); this.hands = []; this.L = null; this.me.hash = null; }
}

if (workerData && workerData.crew) {
  const { crew: state, port, number, slow } = workerData, me = { number, hash: null }; let L = null;
  for (let turn = 0; ; turn++) {
    Atomics.wait(state, TURN, turn); const m = receiveMessageOnPort(port), job = m && m.message; if (!job) break;
    try { if (job.memory) L = loom(job.memory, slow); write(L, me, job.scribe); take(L, job, me, state); } catch (e) { port.postMessage(e.message); Atomics.store(state, WRONG, 1); }
    Atomics.add(state, DONE, 1); Atomics.notify(state, DONE);
  }
  port.close();
}

module.exports = { Crew, sha, crc32, CRC, MARK };
