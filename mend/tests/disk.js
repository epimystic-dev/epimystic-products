/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * A disk in memory, for the tests. It has the functions of Node's own file system that Mend uses, and it can be broken:
 *
 *   bad      places that can no longer be read:  disk.bad.set(path, [[from, to], ...])
 *   cutAt    after so many changes the power goes off. What was not pressed to the disk (fsync) is then lost
 *   room     so many bytes fit on it
 *   links    whether it knows second names for a file, as NTFS does and a memory stick does not
 *   leave    [drive, n]: after n more readings this drive is taken out, and nothing on it answers any more
 *   straight whether it can be read past the memory of the system. Then only whole sectors are given. 'refuses': it says yes and then gives nothing
 *
 * As on Windows, no name is longer than 255 signs, nothing takes the place of a file that can only be read, and each drive is a disk of its own.
 */
const path = require('path'); const K = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
const no = (code, p) => Object.assign(new Error(`${code}: ${p}`), { code, path: p });
const OFF = Symbol('the power went off');

class Disk {
  constructor() { this.at = new Map(); this.names = new Map(); this.open = new Map(); this.next = 3; this.bad = new Map(); this.links = true; this.straight = true; this.room = Infinity; this.steps = 0; this.cutAt = 0; this.off = false; this.clock = Date.UTC(2026, 11, 23); this.dev = 77; this.held = new Set(); this.leave = null; }
  get constants() { return this.straight ? { O_RDONLY: 0, O_DIRECT: 1 << 14 } : {}; }
  step() { if (this.off) throw OFF; if (this.cutAt && ++this.steps === this.cutAt) { this.powerOff(); throw OFF; } }
  powerOff() { this.off = true; for (const n of new Set(this.at.values())) if (n.file && n.dirty) { n.data = n.safe ? Buffer.from(n.safe) : Buffer.alloc(Math.floor(n.size / 2)); n.size = n.data.length; n.dirty = false; } this.open.clear(); }
  powerOn() { this.off = false; this.cutAt = 0; this.steps = 0; }
  /* is the drive still there? */
  drive(p, read = false) { const l = this.leave; if (l && K(String(p)).startsWith(l[0].toLowerCase()) && (l[1] <= 0 || (read && --l[1] < 0))) { l[1] = 0; throw no(read ? 'EIO' : 'ENOENT', p); } }
  node(p) { this.drive(p); if (K(p) === K(path.parse(path.resolve(p)).root)) return { folder: true, mode: 0o40777, time: this.clock }; const n = this.at.get(K(p)); if (!n) throw no('ENOENT', p); return n; }
  parent(p) { if (path.basename(p).length > 255) throw no('ENOENT', p); const d = path.dirname(path.resolve(p)); if (K(d) !== K(path.parse(d).root) && !(this.at.get(K(d)) || {}).folder) throw no('ENOENT', p); }
  stat(n, p) { return { size: n.file ? n.size : 0, mtimeMs: n.time, ctimeMs: n.time, mode: n.mode, dev: this.dev + K(p).charCodeAt(0), isFile: () => !!n.file, isDirectory: () => !!n.folder, isSymbolicLink: () => !!n.link }; }
  set(p, n) { this.at.set(K(p), n); this.names.set(K(p), path.resolve(p)); }
  used() { let s = 0; for (const n of new Set(this.at.values())) s += n.size || 0; return s; }

  lstatSync(p) { if (this.off) throw OFF; return this.stat(this.node(p), p); }
  statSync(p) { return this.lstatSync(p); }
  readdirSync(p, o) { if (this.off) throw OFF; const n = this.node(p); if (!n.folder) throw no('ENOTDIR', p); const d = K(p) + path.sep, l = []; for (const [k, x] of this.at) if (k.startsWith(d) && !k.slice(d.length).includes(path.sep)) { const name = path.basename(this.names.get(k)); l.push(o ? { name, isFile: () => !!x.file, isDirectory: () => !!x.folder, isSymbolicLink: () => !!x.link } : name); } return l; }
  openSync(p, how = 'r') {
    if (this.off) throw OFF; this.drive(p); const straight = typeof how === 'number'; if (straight) how = 'r'; let n = this.at.get(K(p)); if (how[0] !== 'r' && n && !(n.mode & 0o200)) throw no('EPERM', p); if (this.held.has(K(p))) throw no('EBUSY', p); if (n && n.folder) throw no('EISDIR', p);
    if (how[0] === 'r') { if (!n) throw no('ENOENT', p); } else { this.step(); this.parent(p); if (!n) this.set(p, n = { file: true, data: Buffer.alloc(0), size: 0, mode: 0o100666, time: this.clock, dirty: true }); else { n.size = 0; n.data = Buffer.alloc(0); n.dirty = true; } }
    const h = this.next++; this.open.set(h, { n, p, straight, write: how !== 'r' }); return h;
  }
  h(h) { if (this.off) throw OFF; const o = this.open.get(h); if (!o) throw no('EBADF', String(h)); return o; }
  closeSync(h) { this.h(h); this.open.delete(h); }
  readSync(h, into, at, n, pos) { const { n: f, p, straight } = this.h(h); this.drive(p, true); if (straight && (this.straight === 'refuses' || pos % 512 || n % 512)) throw no('EINVAL', p); const end = Math.min(f.size, pos + n); if (end <= pos) return 0; for (const [a, b] of this.bad.get(K(p)) || []) if (a < end && b > pos) throw no('EIO', p); return f.data.copy(into, at, pos, end); }
  writeSync(h, from, at, n, pos) { const { n: f, write, p } = this.h(h); if (!write) throw no('EPERM', p); this.step(); const end = pos + n; if (this.used() + Math.max(0, end - f.size) > this.room) throw no('ENOSPC', p); if (end > f.data.length) { const d = Buffer.alloc(Math.max(end, f.data.length * 2)); f.data.copy(d, 0, 0, f.size); f.data = d; } from.copy(f.data, pos, at, at + n); f.size = Math.max(f.size, end); f.dirty = true; f.time = this.clock; return n; }
  fsyncSync(h) { const { n: f } = this.h(h); this.step(); f.safe = Buffer.from(f.data.subarray(0, f.size)); f.dirty = false; }
  ftruncateSync(h, n) { const { n: f } = this.h(h); this.step(); const d = Buffer.alloc(n); f.data.copy(d, 0, 0, Math.min(f.size, n)); f.data = d; f.size = n; f.dirty = true; }
  renameSync(a, b) { this.step(); const n = this.node(a); if (this.held.has(K(a)) || this.held.has(K(b))) throw no('EBUSY', a); this.parent(b); const t = this.at.get(K(b)); if (t && (t.folder || !(t.mode & 0o200))) throw no('EPERM', b); this.at.delete(K(a)); this.names.delete(K(a)); this.set(b, n); if (n.folder) for (const k of [...this.at.keys()]) if (k.startsWith(K(a) + path.sep)) { const x = this.at.get(k), old = this.names.get(k); this.at.delete(k); this.names.delete(k); this.set(path.resolve(b) + old.slice(path.resolve(a).length), x); } }
  linkSync(a, b) { if (!this.links) throw no('EPERM', b); this.step(); const n = this.node(a); if (this.at.has(K(b))) throw no('EEXIST', b); this.parent(b); this.set(b, n); }
  unlinkSync(p) { this.step(); const n = this.node(p); if (n.folder) throw no('EPERM', p); this.at.delete(K(p)); this.names.delete(K(p)); }
  rmSync(p) { this.step(); this.lose(p); }
  rmdirSync(p) { this.step(); const n = this.node(p); if (!n.folder) throw no('ENOTDIR', p); if (this.readdirSync(p).length) throw no('ENOTEMPTY', p); this.at.delete(K(p)); this.names.delete(K(p)); }
  mkdirSync(p, o) { const l = []; for (let d = path.resolve(p); K(d) !== K(path.parse(d).root); d = path.dirname(d)) { const n = this.at.get(K(d)); if (n && !n.folder) throw no('EEXIST', p); if (n) break; l.unshift(d); if (!o) break; } if (!l.length && !o) throw no('EEXIST', p); for (const d of l) { this.step(); this.set(d, { folder: true, mode: 0o40777, time: this.clock }); } }
  statfsSync() { return { bsize: 1, bavail: this.room === Infinity ? 1e15 : this.room - this.used() }; }
  utimesSync(p, a, m) { this.step(); this.node(p).time = +m; }
  chmodSync(p, m) { this.step(); const n = this.node(p); n.mode = (n.mode & ~0o777) | m; }
  readFileSync(p, as) { const n = this.node(p); if (n.folder) throw no('EISDIR', p); const b = Buffer.from(n.data.subarray(0, n.size)); return as ? b.toString(as) : b; }

  /* for the tests themselves */
  copy() { const d = new Disk(), twin = new Map(); for (const [k, n] of this.at) { if (!twin.has(n)) twin.set(n, { ...n, data: n.data && Buffer.from(n.data.subarray(0, n.size)), safe: n.safe && Buffer.from(n.safe) }); d.at.set(k, twin.get(n)); d.names.set(k, this.names.get(k)); } Object.assign(d, { links: this.links, straight: this.straight, room: this.room, clock: this.clock, dev: this.dev }); for (const [k, v] of this.bad) d.bad.set(k, v); return d; }
  put(p, data, time = this.clock) { this.mkdirSync(path.dirname(p), { recursive: true }); const b = Buffer.from(data); this.set(p, { file: true, data: b, size: b.length, safe: Buffer.from(b), mode: 0o100666, time }); }
  get(p) { const n = this.at.get(K(p)); return n && n.file ? Buffer.from(n.data.subarray(0, n.size)) : null; }
  /* damage: the content changes, and nothing tells of it */
  hurt(p, f) { const n = this.node(p), b = f(Buffer.from(n.data.subarray(0, n.size))) || null; if (!b) throw new Error('no bytes'); n.data = Buffer.from(b); n.size = b.length; n.safe = Buffer.from(b); }
  lose(p) { for (const k of [...this.at.keys()]) if (k === K(p) || k.startsWith(K(p) + path.sep)) { this.at.delete(k); this.names.delete(k); } }
  /* all files and folders with their contents, to compare */
  print(root) { const d = K(root); return [...this.at].filter(([k]) => k === d || k.startsWith(d + path.sep)).map(([k, n]) => this.names.get(k).slice(path.resolve(root).length) + (n.folder ? '/' : ' ' + n.size + ' ' + require('crypto').createHash('sha256').update(n.data.subarray(0, n.size)).digest('hex'))).sort().join('\n'); }
}
module.exports = { Disk, OFF, K };
