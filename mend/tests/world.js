/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * A small world, part of person.js, faults.js and buttons.js: drives in memory that behave as Windows was seen to behave, tried out call by call
 * on a real disk first.
 *
 *   - a file that any program has open cannot be replaced by a renaming (EPERM), but it can be renamed away and deleted
 *   - a file that one program holds alone cannot be opened, renamed or deleted (EBUSY), but it can get a second name
 *   - a folder that is renamed onto a file takes its place, and the file is gone; onto a folder it cannot go (EPERM)
 *   - a second name is the same file: what is written through one is seen through the other
 *   - a link to a folder is followed on the way to what lies behind it, but asked for itself it is only a link
 *
 * Mend gets the functions of `fs`. Each of its calls passes step(), where a person can act, a call can be refused, or the power goes.
 * The person's own acts go past step(): save (into the same file), edit (as an editor saves: a new one, renamed over it), move, copy, remove.
 */
const path = require('path').win32, { createHash } = require('crypto');
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 24);
const E = (code, call, p, dest) => Object.assign(new Error(`${code}: ${call} '${p}'${dest ? ` -> '${dest}'` : ''}`), { code, syscall: call, path: p, ...(dest ? { dest } : {}) });
class Cut extends Error { constructor() { super('the power went'); this.code = 'CUT'; } }
let NODE = 1;
class File { constructor(data, time, mode = 0o666) { this.id = NODE++; this.data = data; this.time = time; this.mode = mode; this.open = 0; this.lock = false; this.dirty = false; this.bad = null; } }
class Folder { constructor() { this.id = NODE++; this.kids = new Map(); this.shut = false; } }
class Link { constructor(to) { this.link = to; } }

class World {
  constructor({ drives = { C: {}, I: {}, E: {} }, now = () => Date.now(), random = Math.random, direct = false } = {}) {
    this.now = now; this.random = random; this.drives = {}; let dev = 7000; for (const [d, o] of Object.entries(drives)) this.drives[d] = { letter: d, dev: dev++, root: new Folder(), links: true, gone: false, ro: false, room: 1e12, steps: 0, log: [], ...o };
    this.handles = new Map(); this.next = 3; this.calls = 0; this.hook = null; this.dead = false; this.constants = { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 256, ...(direct ? { O_DIRECT: 1 << 25 } : {}) };
  }
  /* ---- finding ----  last: also what a link at the end of the path leads to */
  at(p, last = false) {
    const full = path.resolve(p), letter = full[0].toUpperCase(), drive = this.drives[letter], parts = full.slice(3).split('\\').filter(Boolean); if (!drive || drive.gone) return { full, drive: null };
    let node = drive.root, parent = null, name = '', under = false; for (const [i, x] of parts.entries()) { if (!(node instanceof Folder)) return { full, drive, node: null, parent: null, below: true }; parent = node; name = x; const k = node.kids.get(x.toLowerCase()); node = k ? k[1] : null; if (node instanceof Link && (last || i < parts.length - 1)) return { ...this.at(path.join(node.link, ...parts.slice(i + 1)), last), full }; if (!node && i < parts.length - 1) return { full, drive, node: null, parent: null, below: false }; under = true; }
    return { full, drive, node, parent: under ? parent : null, name, root: !under };
  }
  dir(node) { return node instanceof Folder; }
  stat(node, drive) { if (node instanceof Link) return { size: 0, mtimeMs: 0, mode: 0o120777, dev: drive.dev, isFile: () => false, isDirectory: () => false, isSymbolicLink: () => true }; const f = !(node instanceof Folder); return { size: f ? node.data.length : 0, mtimeMs: f ? node.time : 0, mode: f ? 0o100000 | node.mode : 0o40777, dev: drive.dev, nlink: 1, ino: node.id, isFile: () => f, isDirectory: () => !f, isSymbolicLink: () => false }; }
  used(drive) { const seen = new Set(); let n = 0; const go = (f) => { for (const [, k] of f.kids.values()) if (k instanceof Folder) go(k); else if (k.data && !seen.has(k)) { seen.add(k); n += k.data.length; } }; go(drive.root); return n; }
  stamp(drive, t) { return drive.steps ? Math.ceil(t / drive.steps) * drive.steps : t; }

  /* ---- every call of Mend passes here ---- */
  step(call, p, q) { if (this.dead) throw new Cut(); const i = this.calls++; if (this.hook) this.hook(call, p, q, i); if (this.dead) throw new Cut(); }
  note(drive, undo) { drive.log.push(undo); }
  put(l, node) { const k = l.name.toLowerCase(), old = l.parent.kids.get(k); l.parent.kids.set(k, [l.name, node]); return () => { if (old) l.parent.kids.set(k, old); else l.parent.kids.delete(k); }; }
  take(l) { const k = l.name.toLowerCase(), old = l.parent.kids.get(k); l.parent.kids.delete(k); return () => l.parent.kids.set(k, old); }

  lstatSync(p) { this.step('lstat', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'lstat', p); return this.stat(l.node, l.drive); }
  statSync(p) { this.step('stat', p); const l = this.at(p, true); if (!l.node) throw E('ENOENT', 'stat', p); return this.stat(l.node, l.drive); }
  readdirSync(p, o = {}) { this.step('scandir', p); const l = this.at(p, true); if (!l.node) throw E('ENOENT', 'scandir', p); if (!this.dir(l.node)) throw E('ENOTDIR', 'scandir', p); if (l.node.shut) throw E('EPERM', 'scandir', p); return [...l.node.kids.values()].map(([name, k]) => (o.withFileTypes ? { name, isFile: () => !!k.data, isDirectory: () => this.dir(k), isSymbolicLink: () => !!k.link } : name)); }
  statfsSync(p) { this.step('statfs', p); const l = this.at(p); if (!l.drive) throw E('ENOENT', 'statfs', p); return { bsize: 1, bavail: Math.max(0, l.drive.room - this.used(l.drive)) }; }
  openSync(p, how) {
    this.step(typeof how === 'number' || how === 'r' ? 'open' : how === 'r+' ? 'openrw' : 'create', p); const write = how === 'w+' || how === 'wx' || how === 'r+', l = this.at(p, true); let made = false;
    if (l.drive && write && l.drive.ro) throw E(l.node ? 'EPERM' : 'EROFS', 'open', p);
    if (l.node) { if (this.dir(l.node)) { if (write) throw E('EISDIR', 'open', p); throw E('EISDIR', 'open', p); } if (how === 'wx') throw E('EEXIST', 'open', p); if (l.node.lock) throw E('EBUSY', 'open', p); if (write && !(l.node.mode & 0o200)) throw E('EPERM', 'open', p); if (l.node.deny) throw E('EPERM', 'open', p); }
    else { if (how !== 'w+' && how !== 'wx') throw E('ENOENT', 'open', p); if (!l.parent) throw E('ENOENT', 'open', p); if (l.parent.shut || l.parent.nowrite) throw E('EPERM', 'open', p); if (l.name.length > 255) throw E('ENAMETOOLONG', 'open', p); l.node = new File(Buffer.alloc(0), this.stamp(l.drive, this.now())); this.note(l.drive, this.put(l, l.node)); made = true; }
    if (how === 'w+' && !made) { const f = l.node, was = [f.data, f.time]; this.note(l.drive, () => { [f.data, f.time] = was; f.dirty = false; }); f.data = Buffer.alloc(0); f.time = this.stamp(l.drive, this.now()); f.dirty = true; }
    const h = this.next++; l.node.open++; this.handles.set(h, { f: l.node, write, drive: l.drive, p }); return h;
  }
  h(h, call) { const x = this.handles.get(h); if (!x) throw E('EBADF', call, ''); if (x.drive.gone) throw Object.assign(new Error('EIO: i/o error'), { code: 'EIO', syscall: call }); return x; }
  readSync(h, into, from, length, at) { this.step('read', this.handles.get(h)?.p); const { f } = this.h(h, 'read'); if (f.bad && at < f.bad[1] && at + length > f.bad[0] && at < f.data.length) throw Object.assign(new Error('EIO: i/o error, read'), { code: 'EIO', syscall: 'read' }); const n = Math.max(0, Math.min(length, f.data.length - at)); if (n) f.data.copy(into, from, at, at + n); return n; }
  writeSync(h, b, from, length, at) {
    this.step('write', this.handles.get(h)?.p); const { f, drive, write } = this.h(h, 'write'); if (!write) throw E('EPERM', 'write', ''); const end = at + length; if (end > f.data.length) { if (this.used(drive) + end - f.data.length > drive.room) throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC', syscall: 'write' }); const d = Buffer.alloc(end); f.data.copy(d); f.data = d; } else f.data = Buffer.from(f.data);
    b.copy(f.data, at, from, from + length); if (!this.handles.get(h).dated) f.time = this.stamp(drive, this.now()); f.dirty = true; return length;
  }
  fsyncSync(h) { this.step('fsync', this.handles.get(h)?.p); const { f, drive } = this.h(h, 'fsync'); f.dirty = false; drive.log.length = 0; }
  closeSync(h) { const x = this.handles.get(h); if (x) { this.handles.delete(h); x.f.open--; } this.step('close', x?.p); if (!x) throw E('EBADF', 'close', ''); }
  renameSync(a, b) {
    this.step('rename', a, b); const x = this.at(a), y = this.at(b), no = (c) => E(c, 'rename', a, b); if (!x.node) throw no('ENOENT'); if (!y.drive || !y.parent) throw no('ENOENT'); if (x.drive !== y.drive) throw no('EXDEV'); if (x.drive.ro) throw no('EPERM'); if (x.parent.nowrite || y.parent.nowrite) throw no('EPERM');
    if (!this.dir(x.node) && x.node.lock) throw no('EBUSY'); if (this.dir(x.node) && this.busyIn(x.node)) throw no('EPERM'); if (y.name.length > 255) throw no('ENAMETOOLONG'); if (y.node && y.node !== x.node) { if (this.dir(y.node)) throw no('EPERM'); if (y.node.open || y.node.lock || !(y.node.mode & 0o200)) throw no('EPERM'); }
    const back = this.take(x), forth = this.put(y, x.node); this.note(x.drive, () => { forth(); back(); });
  }
  busyIn(f) { for (const [, k] of f.kids.values()) if (this.dir(k) ? this.busyIn(k) : k.open || k.lock) return true; return false; }
  linkSync(a, b) { this.step('link', a, b); const x = this.at(a), y = this.at(b), no = (c) => E(c, 'link', a, b); if (!x.node) throw no('ENOENT'); if (!y.parent) throw no('ENOENT'); if (this.dir(x.node)) throw no('EPERM'); if (!x.drive.links) throw no('EISDIR'); if (x.drive.ro || y.parent.nowrite) throw no('EPERM'); if (y.node) throw no('EEXIST'); this.note(x.drive, this.put(y, x.node)); }
  unlinkSync(p) { this.step('unlink', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'unlink', p); if (this.dir(l.node)) throw E('EPERM', 'unlink', p); if (l.node.lock) throw E('EBUSY', 'unlink', p); if (l.drive.ro || l.parent.nowrite) throw E('EPERM', 'unlink', p); this.note(l.drive, this.take(l)); }
  mkdirSync(p, o = {}) {
    this.step('mkdir', p); const full = path.resolve(p), parts = full.slice(3).split('\\').filter(Boolean); let d = full.slice(0, 3); const top = this.at(d); if (!top.drive) throw E('ENOENT', 'mkdir', p);
    if (this.at(full).node) { if (o.recursive && this.dir(this.at(full).node)) return undefined; throw E('EEXIST', 'mkdir', p); }
    for (const x of parts) { d = path.join(d, x); const l = this.at(d); if (l.node) { if (!this.dir(l.node)) throw E('ENOTDIR', 'mkdir', p); continue; } if (l.drive.ro || l.parent.nowrite) throw E('EPERM', 'mkdir', p); if (l.name.length > 255) throw E('ENAMETOOLONG', 'mkdir', p); this.note(l.drive, this.put(l, new Folder())); } return full;
  }
  rmdirSync(p) { this.step('rmdir', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'rmdir', p); if (!this.dir(l.node)) throw E('ENOTDIR', 'rmdir', p); if (l.node.kids.size) throw E('ENOTEMPTY', 'rmdir', p); if (l.drive.ro || l.parent.nowrite) throw E('EPERM', 'rmdir', p); this.note(l.drive, this.take(l)); }
  /* a date given to an open file stays through all that is written there, and changes when someone else writes */
  futimesSync(h, a, m) { this.step('futimes', this.handles.get(h)?.p); const x = this.h(h, 'futime'), { f } = x, was = f.time; this.note(x.drive, () => { f.time = was; }); f.time = this.stamp(x.drive, m.getTime()); x.dated = true; }
  utimesSync(p, a, m) { this.step('utimes', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'utime', p); if (l.drive.ro) throw E('EPERM', 'utime', p); const f = l.node, was = f.time; this.note(l.drive, () => { f.time = was; }); f.time = this.stamp(l.drive, m instanceof Date ? m.getTime() : m * 1000); }
  chmodSync(p, mode) { this.step('chmod', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'chmod', p); const f = l.node, was = f.mode; this.note(l.drive, () => { f.mode = was; }); f.mode = mode; }
  readFileSync(p, how) { this.step('readFile', p); const l = this.at(p); if (!l.node) throw E('ENOENT', 'open', p); if (this.dir(l.node)) throw E('EISDIR', 'read', p); if (l.node.lock) throw E('EBUSY', 'open', p); return how ? l.node.data.toString(how) : Buffer.from(l.node.data); }

  /* ---- the power ---- */
  cut() { this.dead = true; }
  /* Everything that ran is gone. Of the names some of the last changes may be lost since something was last pressed to that drive, but in
     their order; and what was written into a file and not pressed may have become anything. */
  restart() {
    this.dead = false; this.hook = null; for (const x of this.handles.values()) x.f.open--; this.handles.clear();
    for (const d of Object.values(this.drives)) { let n = Math.floor(this.random() * (d.log.length + 1)); if (this.random() < .4) n = 0; while (n--) d.log.pop()(); d.log.length = 0; const go = (f) => { for (const [, k] of f.kids.values()) if (this.dir(k)) go(k); else if (k.dirty) { const r = this.random(); if (r < .35) k.data = Buffer.alloc(k.data.length); else if (r < .6) k.data = Buffer.from(k.data.subarray(0, Math.floor(this.random() * k.data.length))); k.dirty = false; } }; go(d.root); }
  }

  /* ---- what the judge sees, and what a person does. None of it passes step() ---- */
  file(p) { const { node } = this.at(p, true); return node && node.data ? node : null; }
  is(p) { return !!this.at(p).node; }
  isDir(p) { const { node } = this.at(p, true); return !!node && this.dir(node); }
  folder(p) { let d = path.resolve(p).slice(0, 3); for (const x of path.resolve(p).slice(3).split('\\').filter(Boolean)) { d = path.join(d, x); const l = this.at(d); if (!l.node) this.put(l, new Folder()); else if (!this.dir(l.node)) return false; } return true; }
  /* into the same file, as many programs save */
  save(p, data, time = this.now()) { this.folder(path.dirname(p)); const l = this.at(p); if (!l.parent || (l.node && (this.dir(l.node) || l.node.lock || !(l.node.mode & 0o200)))) return false; if (l.node) { l.node.data = Buffer.from(data); l.node.time = this.stamp(l.drive, time); l.node.dirty = false; } else this.put(l, new File(Buffer.from(data), this.stamp(l.drive, time))); return true; }
  /* a new file, renamed over the old one, as editors save */
  edit(p, data, time = this.now()) { this.folder(path.dirname(p)); const l = this.at(p); if (!l.parent || (l.node && (this.dir(l.node) || l.node.lock || !(l.node.mode & 0o200)))) return false; this.put(l, new File(Buffer.from(data), this.stamp(l.drive, time))); return true; }
  /* moves a folder to another place, and leaves a link to it */
  leave(p, to) { const l = this.at(p); if (!l.node || !this.dir(l.node) || !l.parent || this.at(to).node) return false; this.folder(path.dirname(to)); this.take(l); this.put(this.at(to), l.node); this.put(this.at(p), new Link(to)); return true; }
  remove(p) { const l = this.at(p); if (!l.node || !l.parent || (!this.dir(l.node) && l.node.lock)) return false; this.take(l); return true; }
  move(a, b) { const x = this.at(a), y = this.at(b); if (!x.node || !x.parent || !y.parent || (y.node && y.node !== x.node) || x.drive !== y.drive || (!this.dir(x.node) && x.node.lock)) return false; this.take(x); this.put(this.at(b), x.node); return true; }
  /* as the explorer copies: with the dates, or without */
  copy(a, b, dated = true) { const x = this.at(a); if (!x.node) return false; if (this.dir(x.node)) { if (this.is(b)) return false; this.folder(b); for (const [name] of x.node.kids.values()) this.copy(path.join(a, name), path.join(b, name), dated); return true; } this.folder(path.dirname(b)); const y = this.at(b); if (!y.parent || (y.node && this.dir(y.node))) return false; const f = new File(Buffer.from(x.node.data), this.stamp(y.drive, dated ? x.node.time : this.now())); f.tag = x.node.tag; this.put(y, f); return true; }
  /* path -> { sha, time, node } of everything on the drives named */
  all(letters = Object.keys(this.drives)) { const m = new Map(); const go = (f, p) => { for (const [name, k] of f.kids.values()) { const q = path.join(p, name); if (k.link) m.set(q, { dir: true, link: k.link }); else if (this.dir(k)) { m.set(q, { dir: true }); go(k, q); } else m.set(q, { sha: sha(k.data), time: k.time, size: k.data.length, node: k }); } }; for (const d of letters) if (!this.drives[d].gone) go(this.drives[d].root, d + ':\\'); return m; }
  clone() { const w = new World({ drives: {}, now: this.now, random: this.random }); w.constants = this.constants; const seen = new Map(), cp = (f) => { if (f.link) return new Link(f.link); if (this.dir(f)) { const n = new Folder(); n.shut = f.shut; n.nowrite = f.nowrite; for (const [k, [name, x]] of f.kids) n.kids.set(k, [name, cp(x)]); return n; } if (seen.has(f)) return seen.get(f); const n = new File(f.data, f.time, f.mode); n.lock = f.lock; n.deny = f.deny; n.bad = f.bad; n.tag = f.tag; seen.set(f, n); return n; }; for (const [d, o] of Object.entries(this.drives)) w.drives[d] = { ...o, root: cp(o.root), log: [] }; return w; }
}
module.exports = { World, Cut, sha, wpath: path };
