/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Everything that touches a disk. Nothing here overwrites a file that a person made: what is new is written beside it
 * under another name, pressed to the disk, read again, and only then does it take its place.
 *
 * All functions of the file system come from one object, so that the tests can put a disk of their own in its place: one in
 * memory, that breaks where they want it to.
 */
const path = require('path'), { createHash } = require('crypto'), { crc32, CRC, sha, MARK } = require('./crew.js');

const WIN = process.platform === 'win32', key = (p) => (WIN ? p.toLowerCase() : p);
const SYSTEM = new Set(['thumbs.db', 'desktop.ini', '.ds_store']);     // the system writes these by itself, again and again
const SECTOR = 4096, sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/* The day and the hour as they are where this happens, and their distance to the common time: 2026-03-01T09:30:00+01:00. So a companion
   that is healed in another country still says the same day. */
const iso = (ms) => { const off = -new Date(ms).getTimezoneOffset(), two = (n) => String(Math.abs(Math.trunc(n))).padStart(2, '0'); return `${new Date(ms + off * 60000).toISOString().slice(0, 19)}${off < 0 ? '-' : '+'}${two(off / 60)}:${two(off % 60)}`; }, day = (ms) => iso(ms).slice(0, 10);

/* ---- names ----
   What is not finished yet lies beside its place under a working name. No name can be longer than 255 signs. One that would be is cut,
   and a part of its SHA-256 keeps it apart from others. */
const HEALING = '.healing-by-mend', NEW = '.new-by-mend', LONGEST = 255, long = (s) => (WIN ? s.length : Buffer.byteLength(s));
const cut = (s, room) => { let t = ''; for (const c of s) { if (long(t + c) > room) break; t += c; } return t; };
const beside = (p, end) => { const { dir, base } = path.parse(p); return path.join(dir, long(base + end) <= LONGEST ? base + end : `${cut(base, LONGEST - 9 - long(end))}~${sha(Buffer.from(key(base))).toString('hex', 0, 4)}${end}`); };

class Told extends Error {}                                            // an error in our own words
const fault = (code, file, words) => Object.assign(new Told(words), { code, file });
const HELD = new Set(['EBUSY', 'EPERM', 'EACCES']);                    // another program holds it, or one has no right to it. That says nothing about what is in it

class Disk {
  constructor(fs = require('fs')) { this.fs = fs; this.open = new Map(); this.views = []; this.patience = 15; }
  there(p) { try { return this.fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } }
  isFile(p) { const s = this.there(p); return !!s && s.isFile(); }
  isFolder(p) { const s = this.there(p); return !!s && s.isDirectory(); }
  leads(p) { try { return this.fs.statSync(p).isDirectory(); } catch { return false; } }      // a folder, or a link to one
  time(s) { return Math.round(s.mtimeMs); }
  /* What a file looks like from outside, and whether it still looks so. Someone who has saved it since has changed that. Null: nothing is
     there. But that is only known while its folder can be seen: on a drive that is away for a moment nothing seems to be there either. */
  face(p) { const s = this.there(p); return s && { size: s.size, time: this.time(s) }; }
  as(p, was) { const seen = was || this.alive(path.dirname(p)), s = this.there(p); return was ? !!s && s.isFile() && s.size === was.size && this.time(s) === was.time : seen && !s; }
  away(p) { return this.alive(path.dirname(p)) ? null : fault('AWAY', p, `${path.dirname(p)} is not there any more. Its disk may have been taken out. Connect it and look again. This says nothing about the files on it.`); }
  taken(p) { return this.away(p) || fault('TAKEN', p, `Meanwhile something else was laid at ${p}. It was left there.`); }

  /* All files and folders within a folder, in one fixed order. Links are named and not followed: what they point to lies elsewhere. What
     someone takes away in the meantime is no reason to stop, as long as the folder is there in which it lay. */
  walk(root, skip = () => false) {
    const files = [], folders = [], links = [];
    const go = (rel) => { for (const e of this.fs.readdirSync(path.join(root, rel), { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name, p = path.join(root, r); if (SYSTEM.has(e.name.toLowerCase()) || skip(p)) continue; try { if (e.isSymbolicLink()) links.push(r); else if (e.isDirectory()) { go(r); folders.push(r); } else if (e.isFile()) { const s = this.fs.lstatSync(p); files.push({ path: r, size: s.size, time: this.time(s) }); } } catch (x) { if (x.code !== 'ENOENT' || !this.there(path.dirname(p))) throw x; } } };
    go(''); const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0); return { files: files.sort((a, b) => order(a.path, b.path)), folders: folders.sort(order), links };
  }

  /* ---- reading ----
     The system remembers what was read or written a moment ago, and answers from its memory. Mend wants to know what the disk holds,
     and asks past that memory. Then whole sectors have to be read, into a place that begins at one. So each open file has a window of
     its own that moves along with the reading. Where the system does not allow this, it is asked as usual. A few files stay open,
     because healing reads from many places in turn. */
  handle(p) {
    let h = this.open.get(p); if (h) this.open.delete(p); else { if (this.open.size > 7) this.drop(this.open.keys().next().value); h = this.begin(p); }
    this.open.set(p, h); return h;
  }
  begin(p) {
    const c = this.fs.constants || {}; if (c.O_DIRECT) try { return { h: this.fs.openSync(p, c.O_RDONLY | c.O_DIRECT), view: this.views.pop() || Buffer.from(new WebAssembly.Memory({ initial: 32, maximum: 32 }).buffer), from: 0, to: 0 }; } catch (e) { if (!['EINVAL', 'ENOTSUP', 'ENOSYS'].includes(e.code)) throw e; }
    return { h: this.fs.openSync(p, 'r'), view: null };
  }
  drop(p) { const h = this.open.get(p); if (!h) return; this.open.delete(p); if (h.view) this.views.push(h.view); try { this.fs.closeSync(h.h); } catch { /* it is gone */ } }
  shut() { for (const p of [...this.open.keys()]) this.drop(p); }
  /* Fills `into` from the place `at`, or says which file could not give it. */
  read(p, into, at) {
    let got = 0; try {
      const w = this.handle(p);
      while (got < into.length) {
        const x = at + got; let n; if (!w.view) { n = this.fs.readSync(w.h, into, got, into.length - got, x); if (!n) break; got += n; continue; }
        if (x < w.from || x >= w.to) {                                   // reading that goes on, even with small gaps, gets a full window; any other only what it needs
          const base = x - (x % SECTOR), on = base >= w.from && base - w.to <= w.view.length / 2, need = Math.min(w.view.length, Math.ceil((x - base + into.length - got) / SECTOR) * SECTOR), look = (n) => { w.from = w.to = base; w.to += this.fs.readSync(w.h, w.view, 0, n, base); };
          try { look(on ? w.view.length : need); } catch (e) { if (!on) throw e; look(need); }                                                  // a bad place further on must not hide what is good here
          if (w.to <= x) break;
        }
        n = Math.min(w.to - x, into.length - got); w.view.copy(into, got, x - w.from, x - w.from + n); got += n;
      }
    } catch (e) {
      if (e.code === 'EINVAL' && this.open.get(p)?.view) { this.drop(p); this.open.set(p, { h: this.fs.openSync(p, 'r'), view: null }); return this.read(p, into, at); }      // this drive let itself be asked, and then refused
      e.file = p; throw e;
    }
    if (got < into.length) throw fault('SHORT', p, `${p} ends too early.`);
  }
  size(p) { return this.fs.statSync(p).size; }
  /* the SHA-256 of a whole file */
  digest(p, tell = () => {}) { const hash = createHash('sha256'), size = this.size(p), b = Buffer.allocUnsafe(Math.min(1 << 22, size)); try { for (let at = 0, n; at < size; at += n) { n = Math.min(b.length, size - at); const v = b.subarray(0, n); this.read(p, v, at); hash.update(v); tell(n); } } finally { this.drop(p); } return hash.digest(); }

  /* ---- writing ---- */
  create(p) { return this.fs.openSync(p, 'w+'); }
  /* Gives an open file its date while it is still being written. The system leaves it so through all that is written here, also when the program
     ends in the middle, and changes it as soon as someone else writes in the file. So one can see later whose it is. */
  date(h, ms) { const t = new Date(ms); try { this.fs.futimesSync(h, t, t); } catch { /* then it counts as someone's, and stays */ } }
  write(h, from, at) { for (let n = 0; n < from.length;) n += this.fs.writeSync(h, from, n, from.length - n, at + n); }
  press(h) { this.fs.fsyncSync(h); }                                    // onto the disk itself, not only into its memory
  close(h) { this.fs.closeSync(h); }
  /* Windows lets no one rename a file for a moment while a virus scanner looks at it. That passes. And it lets nothing take the place of
     a file that can only be read, as each one from a disc is. So it may be written for that moment, and whoever asked closes it again.
     But a renaming replaces whatever is there, without a word. So it has to be said what may be replaced, `was`, and nothing else is; without
     it the place has to be empty. That is asked right before each try, because someone may save while we wait. */
  move(a, b, was = null) {
    const t = was && this.as(b, was) && this.there(b), shut = !!t && !(t.mode & 0o200); if (shut) this.fs.chmodSync(b, 0o666);
    for (let i = 0; ; i++) { try { if (!this.as(b, was)) throw this.taken(b); return this.fs.renameSync(a, b); } catch (e) { if (i > 7 || !HELD.has(e.code) || !this.there(a)) { if (shut && this.as(b, was)) this.fs.chmodSync(b, 0o444); throw e; } sleep(this.patience * 2 ** i); } }
  }
  remove(p) { try { this.fs.unlinkSync(p); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
  /* Takes away what was only begun. What cannot go now stays, and the next look names it. It must not hide why the work has ended. */
  clear(l) { for (const p of l) try { this.remove(p); } catch { /* it stays */ } }
  /* Makes a folder, and those above it that are missing. Gives the new ones, so that they can go again when nothing comes of the work. */
  makeFolder(p) { const l = []; for (let d = path.resolve(p); !this.there(d) && !l.includes(d); d = path.dirname(d)) l.unshift(d); if (l.length) this.fs.mkdirSync(p, { recursive: true }); else if (!this.leads(p)) throw Object.assign(new Error('something else is there'), { code: 'EEXIST', path: p }); return l; }
  unmake(folders) { for (const d of folders.reverse()) try { this.fs.rmdirSync(d); } catch { /* something else is in it by now */ } }
  alive(p) { try { return !!this.fs.lstatSync(p); } catch { return false; } }
  /* Is there room for so many bytes in this folder? Null when the system does not say. */
  free(folder) { try { const v = this.fs.statfsSync(folder); return v.bavail * v.bsize; } catch { return null; } }
  needs(folder, bytes) { const f = this.free(folder); if (f !== null && f < bytes) throw fault('ROOM', folder, `There is not enough room in ${folder}. ${amount(bytes)} are needed, and ${amount(f, true)} are free.`); }

  /* A free name beside p for what is put aside: picture (damaged 2026-12-24).jpg. taken: names that are given away already. */
  aside(p, word, taken = new Set()) {
    let { dir, name, ext } = path.parse(p); if (long(ext) > 40) { name += ext; ext = ''; }
    for (let i = 1; ; i++) { const end = ` (${word}${i > 1 ? ', ' + i : ''})${ext}`, q = path.join(dir, cut(name, LONGEST - long(end)) + end); if (!taken.has(key(q)) && !this.there(q)) { taken.add(key(q)); return q; } }
  }
  /* A working name for what is to become p. What lies there from attempts that were cut off stays: a person may have gone on working in it.
     Gives the name, and all that stays there. own: says of a file whether nobody has, so that its name can be taken again. */
  nest(p, own = () => false) { const left = []; let q = beside(p, HEALING); for (let i = 2, s; (s = this.there(q)) && !own(q, s); i++) { left.push(q); q = beside(`${p} ${i}`, HEALING); } return [q, left]; }
  /* The new file takes the place of the old one, and the old one is kept beside it under the name `kept`. Where the disk can do it, the
     place is never empty, not even for a moment. If another program holds it, or if it is not what it `was`, everything is as before. Only
     a disk without second names that refuses the way back as well can leave the place empty. Then that is said, and where the old one is. */
  replace(p, fresh, kept, was) {
    const t = this.there(p), shut = !!t && !(t.mode & 0o200), close = (...l) => { if (shut) for (const x of l) if (this.there(x)) this.fs.chmodSync(x, 0o444); }; if (!this.as(p, was) || this.there(kept)) throw this.taken(p);
    let linked = false; try { this.fs.linkSync(p, kept); linked = true; } catch { /* this disk knows no second names */ } if (!linked) this.move(p, kept);
    try { if (!linked && !this.as(kept, was)) throw this.taken(p); this.move(fresh, p, linked ? was : null); } catch (e) { if (linked) this.clear([kept]); else if (!this.there(p)) try { this.move(kept, p); } catch { throw fault('ASIDE', p, `${path.basename(p)} is not in its place now, because the disk did not let Mend finish. What was there lies beside it as ${path.basename(kept)}. Begin again.`); } if (this.as(p, was)) close(p); throw e; } close(p, kept);
  }

  /* Takes a file for this program alone, or gives null when another has it. The system lets go of it when a program ends, however it ends. */
  grip(p) {
    if (this.fs !== require('fs')) return () => {}; this.makeFolder(path.dirname(p));
    if (WIN) { try { const h = this.fs.openSync(p, this.fs.constants.O_RDWR | this.fs.constants.O_CREAT | 0x10000000); return () => this.fs.closeSync(h); } catch (e) { if (e.code === 'EBUSY') return null; throw e; } }      // the last number asks Windows to share it with no one
    for (;;) { try { this.fs.writeFileSync(p, String(process.pid), { flag: 'wx' }); return () => this.remove(p); } catch (e) { if (e.code !== 'EEXIST') throw e; try { process.kill(+this.fs.readFileSync(p, 'utf8'), 0); return null; } catch (x) { if (x.code === 'EPERM') return null; this.remove(p); } } }
  }
}

/* The contents of many files, one after the other in their order, as one row of bytes. Behind the end lie zeros. */
class Row {
  constructor(disk, files) { this.disk = disk; this.files = files; let at = 0; for (const f of files) { f.at = at; at += f.size; } this.size = at; }
  /* the files that have a part between two places: [file, where in the file, how much] */
  *parts(from, to) { const f = this.files; let a = 0, b = f.length; while (a < b) { const m = (a + b) >> 1; if (f[m].at + f[m].size > from) b = m; else a = m + 1; } for (; a < f.length && f[a].at < to; a++) if (f[a].size) { const start = Math.max(from, f[a].at); yield [f[a], start - f[a].at, Math.min(to, f[a].at + f[a].size) - start]; } }
  read(from, into) { let at = 0; for (const [f, start, n] of this.parts(from, from + into.length)) { if (!f.from) throw fault('GONE', f.path, `${f.path} is not there.`); this.disk.read(f.from, into.subarray(at, at + n), start); at += n; } into.fill(0, at); }
}

/* Whole blocks that lie elsewhere: when a piece was lost, doubled or put in, everything behind it has moved. A window as long
   as a block goes over the file byte by byte and carries its CRC-32 along. Only where that is one we look for, the whole mark is
   compared. gaps: the places that are not yet explained. Gives [number of the block, where it lies]. tell hears how much was read. */
function* seek(disk, file, gaps, marks, wanted, B, tell = () => {}) {
  if (!wanted.length) return;
  const far = (v, n) => { while (n--) v = (v >>> 8) ^ CRC[v & 255]; return v >>> 0; };                             // what is left of v when n more zeros have passed
  const start = (far(0xFFFFFFFF, B) ^ 0xFFFFFFFF) >>> 0, out = new Uint32Array(256); for (let b = 1; b < 256; b <<= 1) { const v = far(CRC[b], B); for (let i = 0; i < b; i++) out[b + i] = out[i] ^ v; }      // what a byte leaves behind that goes out of the window
  const by = new Map(), seen = new Uint8Array(65536); for (const j of wanted) { const c = (marks.readUInt32LE(j * MARK) ^ start) >>> 0; if (by.has(c)) by.get(c).push(j); else by.set(c, [j]); seen[c & 65535] = 1; }
  const size = disk.size(file), b = Buffer.allocUnsafe(B + Math.max(B, 1 << 20)), window = new Uint32Array(1);
  for (const [from, to] of gaps) {
    if (to - from < B && to < size) continue; let base = from, have = 0, p = 0; const end = to >= size ? to + B - 1 : to;                          // the last block of a row is filled up with zeros
    const fill = () => { b.copyWithin(0, p, have); have -= p; base += p; p = 0; const n = Math.min(b.length - have, end - base - have), real = Math.max(0, Math.min(n, size - base - have)); if (real) disk.read(file, b.subarray(have, have + real), base + have); b.fill(0, have + real, have + n); have += n; tell(real); };
    const look = () => { window[0] = crc32(b.subarray(p, p + B)) ^ start; }; fill(); if (have < B) continue; look();
    for (;;) {
      const r = window[0], left = seen[r & 65535] && by.get(r);
      if (left) {
        const h = sha(b.subarray(p, p + B)), hit = left.filter((j) => h.compare(marks, j * MARK + 4, (j + 1) * MARK, 0, MARK - 4) === 0);
        if (hit.length) { for (const j of hit) yield [j, base + p]; const rest = left.filter((j) => !hit.includes(j)); if (rest.length) by.set(r, rest); else by.delete(r); if (!by.size) return; p += B; if (have - p < B) fill(); if (have - p < B) break; look(); continue; }      // whole: the next one probably lies right behind it
      }
      if (p + B >= have) { fill(); if (p + B >= have) break; }
      p = roll(b, p, have - B, B, out, seen, window);
    }
  }
}
/* Moves the window on until its CRC could be one we look for, or the bytes end. */
function roll(b, p, end, B, out, seen, window) { let r = window[0]; while (p < end) { r = (r >>> 8) ^ CRC[(r ^ b[p + B]) & 255] ^ out[b[p]]; p++; if (seen[r & 65535]) break; } window[0] = r; return p; }

/* What the system says when something does not work, in plain words. */
function plain(e) {
  const own = (x) => [HEALING, NEW].some((y) => String(x).endsWith(y)); let f = e && (e.file || e.path || e.dest); if (f && own(f) && e.dest && !own(e.dest)) f = e.dest;      // it is the one in the place that cannot be replaced, not our own
  const name = f ? path.basename(String(f)) : 'A file', mine = own(name), say = { ENOSPC: 'The disk is full. What was begun was taken away again.', EROFS: 'This disk can only be read.', EIO: `The disk can no longer read ${name}. Only what can be read can be protected. Another copy may help.`, EBUSY: `${name} is held by another program. Close it and try again.` };
  say.EPERM = say.EACCES = mine ? `Mend cannot write in ${path.dirname(String(f))}. You may have no right to, or this disk can only be read.` : `${name} is held by another program, or you have no right to read or change it.`;
  say.EEXIST = say.ENOTDIR = `Something else stands where ${name} belongs. Move it away and try again.`;
  say.ENOENT = `${name} is not there any more. Look what became of it, and try again.`;
  if (e && say[e.code] && !(e instanceof Told)) e.message = say[e.code]; return e;
}

/* A path from a companion or a piece may come from anywhere. It must stay within its folder. */
function safe(p) { return typeof p === 'string' && p.length > 0 && !p.includes('\0') && p.split('/').every((x) => x && x !== '.' && x !== '..' && !(WIN && (/[<>:"|?*\\\x00-\x1f]/.test(x) || /[. ]$/.test(x)))); }

/* A size as one says it. down: never more than it is, for what is promised. */
function amount(n, down = false) { if (n < 1000) return `${n} byte${n === 1 ? '' : 's'}`; const f = down ? Math.floor : Math.round, short = (v) => (v < 10 ? f(v * 10) / 10 : f(v)), units = ['KB', 'MB', 'GB', 'TB']; let v = n / 1000, i = 0; while (short(v) >= 1000 && i < 3) { v /= 1000; i++; } return `${short(v)} ${units[i]}`; }

module.exports = { Disk, Row, seek, plain, safe, key, sleep, amount, fault, iso, day, beside, cut, LONGEST, HEALING, NEW, HELD };
