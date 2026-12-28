/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * What protecting, healing and laying into places have in common: the disk, the crew, a way to say how far the work is, and
 * the shared memory divided for a job.
 */
const os = require('os'), path = require('path'), { Loom, WIDTH } = require('./field.js'), { Crew, MARK } = require('./crew.js'), { Disk, fault, safe, key, sleep, HEALING, NEW } = require('./files.js'), { Diary } = require('./diary.js');

const END = '.mend', PART = '.place', up = (n, step) => Math.ceil(n / step) * step;
const number = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };

class Work {
  constructor({ fs, data = null, room = 300e6, threads = 0, slow = false, now = () => Date.now(), tell = () => {} } = {}) {
    this.disk = new Disk(fs); this.diary = new Diary(this.disk, data); this.crew = new Crew({ threads, slow });
    this.asked = room; this.settle();
    this.now = now; this.tell = tell; this.far = null; this.mine = null; this.slow = new Map();
  }
  end() { this.disk.shut(); this.crew.end(); }
  /* One act after the other, also when Mend is open twice, or when the system's own scheduler lets it look while someone heals. Two that
     write the same healed file at once would spoil it. What is done within an act belongs to it. */
  alone(act) {
    if (this.mine || !this.diary.file) return act(); let free = null;
    for (let i = 0; !free; i++) { try { free = this.disk.grip(this.diary.file + '.busy'); } catch { free = () => {}; } if (!free) { if (i > 7) throw fault('TWICE', '', 'Mend is at work in another window. Wait until it has ended there, and begin again.'); sleep(250); } }      // where nothing can be written, there is no list to share either
    this.mine = free; try { return act(); } finally { this.mine = null; free(); }
  }
  /* Bytes of memory for the boards. A large file does not need more, only more goes over it. By itself Mend takes a third of what is free, within limits. */
  settle() { this.diary.load(); this.room = this.asked === 'free' ? Math.min(900e6, Math.max(200e6, os.freemem() / 3)) : this.asked; }

  /* How far it is: `done` of `all` bytes. tell may throw to stop the work. Then nothing half done stays. */
  begin(doing, all, done = 0) { this.far = { doing, all: Math.max(1, all), done }; this.tell(Math.min(1, done / this.far.all), doing); }
  went(bytes) { const f = this.far; if (f) { f.done += bytes; this.tell(Math.min(1, f.done / f.all), f.doing); } }
  busy(bytes) { if (bytes > 6e6) this.crew.wake(); }                    // for less, threads take longer to wake than to work

  /* What lies at a path: a file, or a folder with all that is in it. aside: what is left out, because Mend itself has laid it there. */
  thing(p) {
    p = path.resolve(p); const s = this.disk.there(p), name = path.basename(p), aside = []; let t;
    if (!s) throw fault('NONE', p, `There is nothing at ${p}.`); if (s.isSymbolicLink()) throw fault('LINK', p, `${name} is only a link. Choose what it points to.`);
    if (s.isFile()) t = { kind: 'file', name, root: path.dirname(p), files: [{ path: name, size: s.size, time: this.disk.time(s) }], folders: [], links: [] };
    else if (path.dirname(p) === p) throw fault('DRIVE', p, 'A whole drive cannot be taken. Choose a folder on it.');
    else t = { kind: 'folder', name, root: p, ...this.disk.walk(p, (x) => { if (this.half(x) || this.diary.asKept(x)) aside.push(x); return this.ours(x); }) };
    const odd = [name, ...t.files.map((f) => f.path), ...t.folders].find((x) => !safe(x)); if (odd) throw fault('NAME', p, `${odd} has a name that this system cannot use. Give it another one.`);
    for (const f of t.files) f.from = path.join(t.root, ...f.path.split('/'));
    t.aside = aside; t.bytes = t.files.reduce((n, f) => n + f.size, 0); return t;
  }
  /* what Mend itself has laid there for a while, and its own list: that changes with every look */
  half(p) { return p.endsWith(HEALING) || p.endsWith(NEW); }
  ours(p) { return this.half(p) || this.diary.asKept(p) || (!!this.diary.file && key(p).startsWith(key(this.diary.file))); }
  /* A file that is written to while it is read would be protected as something it never was. */
  still(t) { for (const f of t.files) { const s = this.disk.there(f.from); if (!s || s.size !== f.size || this.disk.time(s) !== f.time) throw fault('BUSY', f.path, `${f.path} was changed while it was read. Try again when nothing writes to it.`); } }

  /* The shared memory for a job: the tables of the factors, a corner for everyone, and some boards of M strips. A block that is
     higher than there is room for is done in several strips, one after the other, each of them over the whole file. */
  desk({ M, K, B }, boards, more = 0) {
    const points = (Math.ceil(K / M) + 1) * M, own = { at: points * 128, size: up(Loom.own(M), 64) }, first = own.at + own.size * this.crew.size;
    const tall = this.room / boards / M, unit = tall >= WIDTH ? WIDTH : 32, H = tall >= B ? B : Math.max(32, Math.floor(tall / unit) * unit), end = first + boards * M * H;
    const L = this.crew.room(end + more); L.factors(M, points);
    return { L, points, own, H, board: Array.from({ length: boards }, (_, i) => first + i * M * H), more: end, view: (at, n) => L.bytes.subarray(at, at + n) };
  }

  /* The files of a row end somewhere between its blocks. This gives, for each stretch of the row, what the one hand that takes their
     SHA-256 has to do: [where, how much, where the digest goes if the file ends here]. To be asked for one stretch after the other. */
  scribe(row) {
    let next = 0;
    return (from, to, at, out) => {
      const l = [];
      for (; next < row.files.length; next++) { const f = row.files[next], end = f.at + f.size, a = Math.max(from, f.at); if (a === to && end > to) break; l.push([at + a - from, Math.min(end, to) - a, end <= to ? out + 32 * next : null]); if (end > to) break; }
      return l;
    };
  }

  /* Reads all blocks of a row in their order and takes their marks. With absent[j] = 1 block j cannot be there and is passed over.
     Then what the disk does not give is no reason to stop: it is named in `unread`. Only when the folder of `home` is gone as well, it is
     not the file that is damaged but the disk that was taken away. */
  sweep(row, { K, B }, { lines = null, absent = null, home = null } = {}) {
    const n = Math.max(1, Math.min(K, Math.floor((4 << 20) / B))), F = row.files.length, out = 2 * n * B, sums = out + K * MARK, L = this.crew.room(sums + F * 32), unread = new Map();
    for (let j = 0, side = 0; j < K; j += n, side ^= 1) {
      const many = Math.min(n, K - j), at = side * n * B;
      try { if (absent && absent.subarray(j, j + many).includes(1)) throw null; row.read(j * B, L.bytes.subarray(at, at + many * B)); }
      catch (e) {
        if (!absent) throw e; if (e) this.stillThere(home);
        for (let i = 0; i < many; i++) { const one = L.bytes.subarray(at + i * B, at + (i + 1) * B); if (absent[j + i]) one.fill(0); else try { row.read((j + i) * B, one); } catch (x) { one.fill(0); unread.set(j + i, x); } }
      }
      this.crew.finish(); this.crew.start([['marks', { at, step: B, size: B, many, out: out + j * MARK }]], { at: 0, size: 0 }, lines ? lines(j * B, Math.min(row.size, (j + many) * B), at, sums) : []);
      this.went(many * B * (lines ? .5 : 1));
    }
    this.crew.finish(); return { marks: Buffer.from(L.bytes.subarray(out, sums)), digests: Buffer.from(L.bytes.subarray(sums, sums + F * 32)), unread };
  }

  stillThere(p) { const e = p && this.disk.away(p); if (e) throw e; }

  /* reads back what was just written */
  again(h, into, at) { for (let n = 0, g; n < into.length; n += g) if (!(g = this.disk.fs.readSync(h, into, n, into.length - n, at + n))) throw fault('WRITE', '', 'What was written does not come back from the disk. This disk should not be trusted.'); }
}

module.exports = { Work, END, PART, up, number };
