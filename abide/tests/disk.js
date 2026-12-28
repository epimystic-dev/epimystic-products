/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict'; /* part of the tests: a disk made of memory, quick, and with a power switch */
/*
 *
 * It keeps apart what was pressed to the disk (fsync) and what was only written. When the power goes off, the program is dead at
 * once: whatever it still tries has no effect. Everything that was only written is then lost, cut short or full of zeros, as it
 * happens on a real disk. Names (made, changed, deleted) stay in the order in which they were made, as journaling disks do it, but
 * the last of them, since anything was pressed, may be lost too. What is put into a folder or taken out of it changes its time.
 * As on Windows, a renaming goes over a file that stands there, also when a folder is renamed, but not over a read-only one.
 *
 *   const D = disk('M:\\');            every path below M:\ now lies in memory, for this whole program
 *   D.at = 7; ...                      the power goes off after the 7th thing that is done to the disk
 *   D.restart(rnd)                     and on again
 *   D.fault = { at: 7, code: 'EIO' }   the 7th call fails with this error; with for: 3 the two after it too, with on: only calls for
 *                                      paths that on(path) says yes to are counted
 */
const fs = require('fs'), path = require('path');
module.exports = function disk(root, off = Symbol('the power went off')) {
  const real = {}, fds = new Map(), low = (n) => n.toLowerCase();
  const D = { off, at: 0, done: 0, dead: false, room: Infinity, clock: Date.now() - 1e9, last: '', deny: new Map(), fault: null };
  const node = (dir) => ({ dir, kids: dir ? new Map() : null, data: dir ? null : Buffer.alloc(0), firm: null, link: null, mode: dir ? 0o40666 : 0o100666, m: (D.clock += 10), c: D.clock }); let top = node(true);
  const err = (code, p) => Object.assign(new Error(`${code}: ${p}`), { code, path: p });
  let past = [];                                                                        // how everything stood after each thing done since something was pressed
  const tick = (what) => { if (!D.at) return; past.push(copy(top)); if (++D.done >= D.at) { D.dead = true; D.last = what; throw off; } }, live = () => { if (D.dead) throw off; };
  const mine = (p) => typeof p === 'string' && low(path.resolve(p)).startsWith(low(root)), parts = (p) => path.resolve(p).slice(root.length).split(/[\\/]/).filter(Boolean);
  const find = (p) => { let n = top; for (const x of parts(p)) { if (!n.dir) return null; const k = n.kids.get(low(x)); if (!k) return null; n = k.node; } return n; };
  const need = (p) => { const n = find(p); if (!n) throw err('ENOENT', p); return n; }, above = (p) => { const l = parts(p), name = l.pop(), d = find(path.join(root, ...l)); if (!d || !d.dir) throw err('ENOENT', p); return [d, name]; };
  const stat = (n) => ({ size: n.data ? n.data.length : 0, mtimeMs: n.m, ctimeMs: n.c, mode: n.mode, dev: 1, ino: 1, isDirectory: () => n.dir && !n.link, isFile: () => !n.dir && !n.link, isSymbolicLink: () => !!n.link });
  const used = () => { let s = 0; (function w(n) { if (n.dir) for (const k of n.kids.values()) w(k.node); else s += n.data.length; })(top); return s; };
  const touch = (n) => { n.m = n.c = D.clock += 10; };
  const F = {
    openSync(p, flags = 'r') { const n = find(p); if (D.deny.has(low(path.resolve(p)))) throw err(D.deny.get(low(path.resolve(p))), p); if (n && n.dir) throw err('EISDIR', p); let x = n; if (flags[0] === 'r') { if (!n) throw err('ENOENT', p); } else { if (n && flags.includes('x')) throw err('EEXIST', p); if (!n) { const [d, name] = above(p); x = node(false); d.kids.set(low(name), { name, node: x }); touch(d); } else { if (!(x.mode & 0o200)) throw err('EPERM', p); x.data = Buffer.alloc(0); touch(x); } } const fd = 1e6 + fds.size + Math.floor(D.clock % 1e5) * 100; let f = fd; while (fds.has(f)) f++; fds.set(f, { n: x, pos: 0, p }); if (flags[0] !== 'r') tick(`made ${p}`); return f; },
    closeSync(fd) { fds.delete(fd); },
    writeSync(fd, b, at = 0, len = b.length - at, pos = null) { const f = fds.get(fd), d = b.subarray(at, at + len), p = pos ?? f.pos; if (used() + d.length > D.room) throw err('ENOSPC', 'write'); f.n.data = Buffer.concat([f.n.data.subarray(0, p), Buffer.alloc(Math.max(0, p - f.n.data.length)), d, f.n.data.subarray(p + d.length)]); f.pos = p + d.length; touch(f.n); tick('wrote'); return d.length; },
    readSync(fd, b, at = 0, len = b.length - at, pos = null) { const f = fds.get(fd), p = pos ?? f.pos, k = f.n.data.copy(b, at, p, Math.min(f.n.data.length, p + len)); if (pos === null) f.pos += k; return k; },
    fstatSync: (fd) => stat(fds.get(fd).n), fsyncSync(fd) { const n = fds.get(fd).n; n.firm = n.data; past = []; tick('pressed'); }, futimesSync(fd, a, m) { const n = fds.get(fd).n; n.m = m * 1000; tick('time set'); },
    readFileSync(p, o) { const n = need(p); if (D.deny.has(low(path.resolve(p)))) throw err(D.deny.get(low(path.resolve(p))), p); if (n.dir) throw err('EISDIR', p); const e = typeof o === 'string' ? o : o?.encoding; return e ? n.data.toString(e) : Buffer.from(n.data); },
    writeFileSync(p, d) { let n = find(p); if (n && n.dir) throw err('EISDIR', p); if (!n) { const [x, name] = above(p); n = node(false); x.kids.set(low(name), { name, node: n }); touch(x); } n.data = Buffer.from(d); n.firm = null; touch(n); tick(`wrote ${p}`); },
    appendFileSync(p, d) { F.writeFileSync(p, Buffer.concat([find(p)?.data || Buffer.alloc(0), Buffer.from(d)])); },
    renameSync(a, b) { const n = need(a), [d, name] = above(a), [e, to] = above(b), was = e.kids.get(low(to)); if (was && was.node !== n && (was.node.dir || !(was.node.mode & 0o200))) throw err('EPERM', b); d.kids.delete(low(name)); e.kids.set(low(to), { name: to, node: n }); touch(d); touch(e); tick(`renamed to ${b}`); },
    unlinkSync(p) { const n = need(p); if (n.dir && !n.link) throw err('EPERM', p); const [d, name] = above(p); d.kids.delete(low(name)); touch(d); tick(`deleted ${p}`); },
    linkSync(a, b) { const n = need(a), [d, name] = above(b); if (d.kids.has(low(name))) throw err('EEXIST', b); d.kids.set(low(name), { name, node: n }); touch(d); tick(`linked ${b}`); },
    symlinkSync(to, p) { const [d, name] = above(p); if (d.kids.has(low(name))) throw err('EEXIST', p); const n = node(false); n.link = to; d.kids.set(low(name), { name, node: n }); touch(d); tick(`link ${p}`); }, readlinkSync: (p) => need(p).link,
    mkdirSync(p, o) { const l = parts(p); let n = top; l.forEach((x, i) => { if (!n.dir) throw err('ENOTDIR', p); const k = n.kids.get(low(x)); if (k) { if (i === l.length - 1 && !o?.recursive) throw err('EEXIST', p); if (!k.node.dir) throw err('EEXIST', p); n = k.node; } else { if (i < l.length - 1 && !o?.recursive) throw err('ENOENT', p); const m = node(true); n.kids.set(low(x), { name: x, node: m }); touch(n); n = m; tick(`made folder ${p}`); } }); },
    rmdirSync(p) { const n = need(p); if (n.kids.size) throw err('ENOTEMPTY', p); const [d, name] = above(p); d.kids.delete(low(name)); touch(d); tick(`deleted folder ${p}`); },
    rmSync(p, o) { const n = find(p); if (!n) { if (o?.force) return; throw err('ENOENT', p); } if (n.dir && !o?.recursive) throw err('ERR_FS_EISDIR', p); const [d, name] = above(p); d.kids.delete(low(name)); touch(d); tick(`deleted ${p}`); },
    readdirSync(p, o) { const n = need(p); if (!n.dir) throw err('ENOTDIR', p); return [...n.kids.values()].map((k) => (o?.withFileTypes ? { name: k.name, isDirectory: () => k.node.dir && !k.node.link, isFile: () => !k.node.dir && !k.node.link, isSymbolicLink: () => !!k.node.link } : k.name)); },
    lstatSync: (p, o) => { const n = find(p); if (!n) { if (o?.throwIfNoEntry === false) return undefined; throw err('ENOENT', p); } return stat(n); }, statSync: (p, o) => F.lstatSync(p, o), existsSync: (p) => !!find(p),
    chmodSync(p, m) { const n = need(p); n.mode = 0o100000 | (m & 0o200 ? 0o666 : 0o444); n.c = D.clock += 10; tick('rights set'); }, utimesSync(p, a, m) { const n = need(p); n.m = m * 1000; n.c = D.clock += 10; tick('time set'); }, statfsSync: () => ({ bavail: 1e9, bsize: 4096 }),
  };
  const fail = (n, p) => { const x = D.fault; if (!x || n === 'closeSync' || n === 'existsSync' || (x.on && !x.on(p || ''))) return; x.seen = (x.seen || 0) + 1; if (x.seen >= x.at && x.seen < x.at + (x.for || 1)) { x.hit = `${n} ${p}`; throw err(x.code, `${n} ${p}`); } };
  for (const [n, f] of Object.entries(F)) { real[n] = fs[n]; fs[n] = (p, ...a) => { if (!(typeof p === 'number' ? p >= 1e6 : mine(n === 'symlinkSync' ? a[0] : p))) return real[n](p, ...a); live(); fail(n, typeof p === 'number' ? fds.get(p)?.p : n === 'symlinkSync' ? a[0] : p); return f(p, ...a); }; }
  /* The power comes back. rnd decides what is left of everything that was never pressed, and how many of the last names. */
  D.restart = (rnd) => { if (past.length) top = past[rnd(past.length)]; past = []; D.dead = false; D.at = 0; D.done = 0; fds.clear(); (function w(n) { if (n.dir) { for (const k of n.kids.values()) w(k.node); return; } if (n.link || n.data === n.firm) return; const d = n.data, k = rnd(5), cutAt = rnd(d.length + 1); n.data = k === 0 ? n.firm || Buffer.alloc(0) : k === 1 ? Buffer.alloc(d.length) : k === 2 ? d.subarray(0, cutAt) : k === 3 ? Buffer.concat([d.subarray(0, cutAt), Buffer.alloc(d.length - cutAt)]) : d; n.firm = n.data; })(top); };
  /* The whole disk is remembered, or put back as it was. */
  const copy = (n) => ({ ...n, kids: n.dir ? new Map([...n.kids].map(([k, v]) => [k, { name: v.name, node: copy(v.node) }])) : null });
  D.save = () => copy(top); D.load = (t) => { top = copy(t); past = []; fds.clear(); D.dead = false; D.at = 0; D.done = 0; D.fault = null; }; D.press = () => { (function w(n) { if (n.dir) for (const k of n.kids.values()) w(k.node); else n.firm = n.data; })(top); };
  D.node = find; D.wipe = () => { top = node(true); past = []; fds.clear(); D.dead = false; D.at = 0; D.done = 0; D.deny.clear(); D.fault = null; D.room = Infinity; }; D.used = used; return D;
};
