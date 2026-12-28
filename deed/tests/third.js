/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * A third judge, by the one who examined the mending. The two before it (test.js, second.js) let a person work in the same places between two runs of Deed, after a cut or days later. Here a person
 * does something at any single look and any single step of the disk, while Deed works. Everything they write has a sign of its own. At the end it is looked for: it has to lie at its place, or aside
 * and named with the place where it lies, before anything is deleted. This judge has a disk of memory, plain words for each act and deeds made up by chance of its own; its table of what each act must
 * do was written before the other tests were read.
 *
 *   cases     what this examination found: each of these went wrong once
 *   alone     nobody else is there. Does what was foretold come, and is all as before when it is taken apart?
 *   moments   a person at any step, with cuts, and sometimes a drive is pulled out and comes back
 *   nested    several deeds in the same places, taken apart, closed and cut off in any order, and a person in between
 *
 *   node tests/third.js [part]     TIME is the number of seconds for each of the last three (12), SEED makes other deeds, KEEP=1 writes the numbers to results\\.
 *
 * Not counted as a fault is what README.md names under "What it cannot do": work done where a program works while it works, in the moment in which it begins or fails, or in
 * the first seconds after it was cut off, and a file that arrives in the very instant in which its place is filled.
 */
const path = require('path'), win = path.win32, make = require('../lib/deed.js'), { watch } = require('../lib/watcher.js');
const TIME = (+process.env.TIME || 12) * 1000, SEED = +process.env.SEED || 1, ONLY = process.argv[2], BEGAN = Date.now(), bad = [], numbers = {}; let good = 0;

/* ---- a disk made of memory, as Windows and NTFS behave ----
   Names are kept as written and found without regard to large and small letters. m: last written; c: last written, renamed or given other rights. A copy keeps m, a renaming changes only c. Each drive has
   a journal of its own: after a power cut a beginning of what was done since the last pressing is there, and the rest never was; what was written into a file and not pressed may be there, zeros or
   missing. Before every look and every step "before" is called: there a person can do something. */
const up = (s) => { let o = ''; for (const c of s) { const u = c.toUpperCase(); o += u.length === c.length ? u : c; } return o; };
const inn = (p, q) => up(p) === up(q) || up(p).startsWith(up(q).replace(/\\$/, '') + '\\');
class Off extends Error { constructor() { super('off'); this.off = true; } }
const err = (code, path, dest) => Object.assign(new Error(`${code}: ${path}${dest ? ' -> ' + dest : ''}`), { code, path, ...(dest ? { dest } : {}) });
const luck = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x9e3779b9) >>> 0; let t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; };

class Mem {
  constructor(rnd, drives = 'CD') {
    Object.assign(this, { rnd, now: Date.UTC(2026, 11, 20, 9), id: 1, steps: 0, looks: 0, cutAt: Infinity, onCut: null, before: null, over: [], held: new Set() });
    this.drives = new Map([...drives].map((l) => [l, { l, away: false, room: Infinity, log: [], root: this.born('dir', l + ':\\') }]));
  }
  born(kind, name, more) { return { id: ++this.id, kind, name, m: this.now, c: this.now, b: this.now, mode: 0o666, ...(kind === 'dir' ? { kids: new Map() } : kind === 'file' ? { data: Buffer.alloc(0), dry: null, wet: true } : {}), ...more }; }
  /* follow: also if the last one is a link */
  walk(p, follow = false, deep = 0) {
    if (deep > 12) throw err('ELOOP', p); p = win.resolve(p); const d = this.drives.get(p[0].toUpperCase()); if (!d || d.away) throw err('ENOENT', p);
    let n = d.root, dir = null, at = d.l + ':\\'; const names = p.slice(3).split('\\').filter(Boolean);
    for (let i = 0; i < names.length; i++) {
      if (n.kind === 'link') return this.walk(win.join(n.target, ...names.slice(i)), follow, deep + 1); if (n.kind !== 'dir') throw err('ENOENT', p);
      const k = n.kids.get(up(names[i])); if (!k) { if (i === names.length - 1) return { d, dir: n, name: names[i], n: null, at: win.join(at, names[i]) }; throw err('ENOENT', p); } dir = n; n = k; at = win.join(at, k.name);
    }
    if (follow && n.kind === 'link') return this.walk(n.target, true, deep + 1); return { d, dir, name: names.at(-1), n, at };
  }
  must(p, follow) { const f = this.walk(p, follow); if (!f.n) throw err('ENOENT', p); return f; }
  touch(d, dir) { const m = dir.m, c = dir.c; dir.m = dir.c = this.now; d.log.push(() => { dir.m = m; dir.c = c; }); }
  put(d, dir, n, name) { n.name = name; dir.kids.set(up(name), n); d.log.push(() => dir.kids.delete(up(name))); this.touch(d, dir); }
  take(d, dir, n) { const k = up(n.name); dir.kids.delete(k); d.log.push(() => dir.kids.set(k, n)); this.touch(d, dir); }
  write(d, n, data) { const { m, c, data: was, wet } = n; n.data = data; n.m = n.c = this.now; n.wet = true; d.log.push(() => { n.m = m; n.c = c; n.data = was; n.wet = wet; }); }
  used(n) { return n.kind === 'file' ? n.data.length : n.kids ? [...n.kids.values()].reduce((s, k) => s + this.used(k), 0) : 0; }
  busy(n) { return this.held.has(n.id) || (!!n.kids && [...n.kids.values()].some((k) => this.busy(k))); }
  each(f) { const go = (n, p) => { f(n, p); if (n.kids) for (const k of n.kids.values()) go(k, win.join(p, k.name)); }; for (const d of this.drives.values()) go(d.root, d.l + ':\\'); }
  settle() { for (const d of this.drives.values()) d.log = []; this.each((n) => { if (n.kind === 'file') { n.wet = false; n.dry = n.data; } }); }
  /* the power goes off */
  crash() {
    for (const d of this.drives.values()) { let k = Math.floor(this.rnd() * (d.log.length + 1)); while (k--) d.log.pop()(); d.log = []; }
    /* what was pressed before stays; only what was written after it may be whole, zeros or missing */
    this.each((n) => { if (n.kind !== 'file' || !n.wet) return; const old = n.dry || Buffer.alloc(0), r = this.rnd(); let c = 0; while (c < old.length && c < n.data.length && old[c] === n.data[c]) c++; const k = c + Math.floor(this.rnd() * (n.data.length - c + 1)); if (r < .3) { n.data = Buffer.from(n.data); n.data.fill(0, k); } else if (r < .45) { n.data = Buffer.from(n.data); n.data.fill(0, c); } else if (r < .6) n.data = old; else if (r < .7) n.data = n.data.subarray(0, k); n.wet = false; n.dry = n.data; });
    this.now += 90000;
  }
  /* what one program sees of the disk */
  view(who) {
    const D = this, proc = { who, dead: false }, open = new Map(); let next = 10;
    const look = (what, ...p) => { if (proc.dead) throw new Off(); D.looks++; if (D.before && who !== 'person') { const f = D.before; D.before = null; try { f(proc, what, p); } finally { D.before = D.before || f; } } };
    /* one step is whole or not at all, also in the journal */
    const atom = (f) => { const l = [...D.drives.values()].map((d) => [d, d.log.length]); f(); for (const [d, n] of l) if (d.log.length > n + 1) { const g = d.log.splice(n); d.log.push(() => { while (g.length) g.pop()(); }); } };
    const step = (f, half) => { if (proc.dead) throw new Off(); D.now++; if (who === 'person') return atom(f); D.steps++; if (D.steps !== D.cutAt) return atom(f); const goes = D.onCut(proc) === 'goes on'; atom(!goes && half && D.rnd() < .5 ? half : f); if (!goes) throw new Off(); };
    const stat = (d, n, big) => { const x = { dev: d.l.charCodeAt(0), ino: n.id }; return { ...(big ? { dev: BigInt(x.dev), ino: BigInt(x.ino) } : x), size: n.kind === 'file' ? n.data.length : 0, mtimeMs: n.m, ctimeMs: n.c, birthtimeMs: n.b, mode: n.mode, isDirectory: () => n.kind === 'dir', isFile: () => n.kind === 'file', isSymbolicLink: () => n.kind === 'link' }; };
    const fs = {
      proc,
      lstatSync(p, o) { look('lstat', p); const f = D.must(p); return stat(f.d, f.n, o && o.bigint); }, statSync(p, o) { look('stat', p); const f = D.must(p, true); return stat(f.d, f.n, o && o.bigint); },
      readdirSync(p, o) { look('list', p); const f = D.must(p, true); if (f.n.kind !== 'dir') throw err('ENOTDIR', p); const l = [...f.n.kids.values()].sort((a, b) => (up(a.name) < up(b.name) ? -1 : 1)); return l.map((k) => (o && o.withFileTypes ? { name: k.name, isSymbolicLink: () => k.kind === 'link', isDirectory: () => k.kind === 'dir', isFile: () => k.kind === 'file' } : k.name)); },
      readFileSync(p, enc) { look('read', p); const f = D.must(p, true); if (f.n.kind !== 'file') throw err('EISDIR', p); if (D.held.has(f.n.id)) throw err('EBUSY', p); return enc ? f.n.data.toString(enc) : Buffer.from(f.n.data); },
      readlinkSync(p) { look('readlink', p); const f = D.must(p); if (f.n.kind !== 'link') throw err('EINVAL', p); return f.n.target; }, realpathSync: { native(p) { look('real', p); return D.must(p, true).at; } },
      statfsSync(p) { look('free', p); const f = D.must(p, true); return { bsize: 1, bavail: Math.max(0, f.d.room - D.used(f.d.root)) }; },
      openSync(p, flags) {
        look('open', p, flags); const f = D.walk(p, true), n = f.n; if (n && /x/.test(flags)) throw err('EEXIST', p); if (!n && !/[wa]/.test(flags)) throw err('ENOENT', p); if (n && n.kind === 'dir') throw err('EISDIR', p); if (n && D.held.has(n.id)) throw err('EBUSY', p); if (n && flags !== 'r' && !(n.mode & 0o200)) throw err('EPERM', p); const x = { d: f.d, n, p, at: 0, end: /a/.test(flags) };
        if (!n) step(() => { x.n = D.born('file', f.name); D.put(f.d, f.dir, x.n, f.name); }); else if (/w/.test(flags)) step(() => D.write(f.d, n, Buffer.alloc(0))); open.set(next, x); return next++;
      },
      closeSync(h) { open.delete(h); }, fsyncSync(h) { const x = open.get(h); look('press', x.p); step(() => { x.n.wet = false; x.n.dry = x.n.data; x.d.log = []; }); }, ftruncateSync(h, n) { const x = open.get(h); look('cut', x.p); step(() => D.write(x.d, x.n, Buffer.from(x.n.data.subarray(0, n)))); },
      readSync(h, b, off, len) { const x = open.get(h); look('read', x.p); const n = Math.min(len, x.n.data.length - x.at); x.n.data.copy(b, off, x.at, x.at + n); x.at += n; return n; },
      writeSync(h, what, off = 0) { const x = open.get(h), all = typeof what === 'string' ? Buffer.from(what) : Buffer.from(what.subarray(off)); look('write', x.p); if (D.used(x.d.root) + all.length > x.d.room) throw err('ENOSPC', x.p); const put = (b) => { const o = x.n.data, at = x.end ? o.length : x.at, d = Buffer.alloc(Math.max(o.length, at + b.length)); o.copy(d); b.copy(d, at); D.write(x.d, x.n, d); x.at = at + b.length; }; step(() => put(all), () => put(all.subarray(0, Math.floor(D.rnd() * all.length)))); return all.length; },
      chmodSync(p, mode) { look('chmod', p); const f = D.must(p, true); step(() => { const { mode: was, c } = f.n; f.n.mode = mode; f.n.c = D.now; f.d.log.push(() => { f.n.mode = was; f.n.c = c; }); }); },
      utimesSync(p, a, m) { look('utimes', p); const f = D.must(p, true); step(() => { const { m: was, c } = f.n; f.n.m = m; f.n.c = D.now; f.d.log.push(() => { f.n.m = was; f.n.c = c; }); }); },
      mkdirSync(p, o) { look('mkdir', p); let f; try { f = D.walk(p); } catch (e) { if (e.code !== 'ENOENT' || !o || !o.recursive || win.dirname(p) === p) throw e; const x = D.drives.get(win.resolve(p)[0].toUpperCase()); if (!x || x.away) throw e; fs.mkdirSync(win.dirname(p), o); return fs.mkdirSync(p, o); } if (f.n) { if (o && o.recursive && f.n.kind !== 'file') return; throw err('EEXIST', p); } step(() => D.put(f.d, f.dir, D.born('dir', f.name), f.name)); },
      symlinkSync(target, p) { look('link', p); const f = D.walk(p); if (f.n) throw err('EEXIST', p); step(() => D.put(f.d, f.dir, D.born('link', f.name, { target }), f.name)); },
      unlinkSync(p) { look('unlink', p); const f = D.must(p); if (f.n.kind === 'dir') throw err('EPERM', p); if (D.held.has(f.n.id)) throw err('EBUSY', p); step(() => D.take(f.d, f.dir, f.n)); },
      rmdirSync(p) { look('rmdir', p); const f = D.must(p); if (f.n.kind === 'file') throw err('ENOTDIR', p); if (f.n.kids && f.n.kids.size) throw err('ENOTEMPTY', p); step(() => D.take(f.d, f.dir, f.n)); },
      renameSync(a, b) {
        look('rename', a, b); const f = D.must(a), g = D.walk(b), same = g.n === f.n; if (f.d !== g.d) throw err('EXDEV', a, b); if (D.busy(f.n) || (g.n && !same && (g.n.kind === 'dir' || f.n.kind === 'dir' || D.held.has(g.n.id)))) throw err('EPERM', a, b); if (!same && inn(g.at, f.at)) throw err('EPERM', a, b);
        step(() => { if (g.n && !same) { D.over.push({ who, from: f.at, to: g.at, lost: g.n }); D.take(g.d, g.dir, g.n); } const { c, name } = f.n; D.take(f.d, f.dir, f.n); f.d.log.push(() => { f.n.name = name; f.n.c = c; }); D.put(g.d, g.dir, f.n, win.basename(b)); f.n.c = D.now; });
      },
      promises: { async copyFile(a, b, x) { look('copy', a, b); const f = D.must(a, true), g = D.walk(b); if (f.n.kind !== 'file' || D.held.has(f.n.id)) throw err('EBUSY', a); if (g.n && x) throw err('EEXIST', a, b); if (D.used(g.d.root) + f.n.data.length > g.d.room) throw err('ENOSPC', a, b); const put = (data) => D.put(g.d, g.dir, D.born('file', g.name, { data, m: f.n.m, mode: f.n.mode }), g.name); step(() => put(Buffer.from(f.n.data)), () => put(Buffer.from(f.n.data.subarray(0, Math.floor(D.rnd() * f.n.data.length))))); } },
    };
    return fs;
  }
  /* everything, as a list of lines or as a map: place -> its text, null for a folder, a link as [target]. keep: also what Deed keeps for itself */
  map({ keep = false } = {}) { const out = new Map(), go = (n, p) => { for (const k of n.kids.values()) { const q = win.join(p, k.name); if (!keep && (k.name === '.deed' || up(q) === 'C:\\NOTES')) continue; out.set(q, k.kind === 'dir' ? null : k.kind === 'link' ? [k.target] : k.data.toString('latin1')); if (k.kids) go(k, q); } }; for (const d of this.drives.values()) go(d.root, d.l + ':\\'); return out; }
}
const differs = (a, b) => { const out = []; for (const [p, x] of a) { if (!b.has(p)) out.push('missing ' + p); else if (JSON.stringify(b.get(p)) !== JSON.stringify(x)) out.push(`other ${p}: ${JSON.stringify(b.get(p)).slice(0, 60)} instead of ${JSON.stringify(x).slice(0, 60)}`); } for (const p of b.keys()) if (!a.has(p)) out.push('extra ' + p); return out; };
const q = (t) => `"${t.replace(/"/g, '""')}"`, dir = win.dirname, base = win.basename;


/* ---- the plain definition: a world is a map PLACE IN CAPITALS -> { p, x }, x: text, null for a folder, [target] for a link ---- */
class No extends Error {}
const no = (t) => { throw new No(t); };
class Plain {
  constructor(l = []) { this.m = new Map([...l].map(([p, x]) => [up(p), { p, x }])); }
  copy() { const w = new Plain(); w.m = new Map(this.m); return w; } map() { return new Map([...this.m.values()].map((e) => [e.p, e.x])); }
  kind(p) { if (dir(p) === p) return 'folder'; const e = this.m.get(up(p)); return !e ? null : e.x === null ? 'folder' : Array.isArray(e.x) ? 'link' : 'file'; }
  under(p) { return [...this.m].filter(([k]) => inn(k, p)).map(([, e]) => e); } text(p) { return this.m.get(up(p)).x; }
  real(p) { const e = this.m.get(up(p)); return dir(p) === p ? p : win.join(this.real(dir(p)), e ? base(e.p) : base(p)); }
  drop(p) { for (const e of this.under(p)) this.m.delete(up(e.p)); } set(p, x) { const at = win.join(this.real(dir(p)), base(p)); this.m.set(up(at), { p: at, x }); }
  graft(l, from, to) { const at = win.join(this.real(dir(to)), base(to)); for (const e of l) { const p = at + e.p.slice(from.length); this.m.set(up(p), { p, x: e.x }); } }
  around(p) { if (this.kind(dir(p)) !== 'folder') no('no folder around it'); }
  /* what one act does; gives how it is taken back: a list of places and what lay there */
  act(a) {
    const back = (...l) => l.map((p) => [p, this.under(p)]), undo = (l) => (w) => { for (const [p] of l) w.drop(p); for (const [, e] of l) for (const y of e) w.m.set(up(y.p), y); };
    if (a.kind === 'folder') { let top = null; for (let p = a.p; !this.kind(p); p = dir(p)) top = p; if (!top) { if (this.kind(a.p) !== 'folder') no('a file is there'); return () => {}; } if (this.kind(dir(top)) !== 'folder') no('a file is in the way'); const u = undo(back(top)); const names = a.p.slice(dir(top).length).split('\\').filter(Boolean); let p = dir(top); for (const n of names) { p = win.join(p, n); this.set(p, null); } return u; }
    if (a.kind === 'file') { this.around(a.p); if (this.kind(a.p)) no('something is there'); const u = undo(back(a.p)); this.set(a.p, a.x); return u; }
    if (a.kind === 'copy' || a.kind === 'move') {
      const k = this.kind(a.a); if (!k) no('nothing there'); if (k === 'link') no('a link'); const same = up(a.a) === up(a.b); if (same) { if (a.kind === 'copy' || base(this.real(a.a)) === base(a.b)) no('the same'); const l = this.under(a.a), from = this.real(a.a); this.drop(a.a); this.graft(l, from, a.b); return (w) => { if (!w.kind(a.b)) return; const now = w.under(a.b), at = w.real(a.b); w.drop(a.b); w.graft(now, at, from); }; }
      if (inn(a.a, a.b) || inn(a.b, a.a)) no('one in the other'); this.around(a.b); const t = this.kind(a.b); if (t && !a.over) no('something is there'); if (t === 'link') no('a link'); const l = this.under(a.a), from = this.real(a.a), u = undo(back(a.b)); this.drop(a.b); if (a.kind === 'copy') { this.graft(l, from, a.b); return u; }
      if (up(a.a[0]) !== up(a.b[0])) { const b0 = l.map((e) => e); this.drop(a.a); this.graft(l, from, a.b); return (w) => { u(w); w.drop(from); for (const y of b0) w.m.set(up(y.p), y); }; }                     // to another drive: the old one was kept, and comes back as it was
      this.drop(a.a); this.graft(l, from, a.b); return (w) => { const now = w.under(a.b), at = w.kind(a.b) && w.real(a.b); u(w); if (at) { w.drop(from); w.graft(now, at, from); } };                     // what a program has left in it in the meantime comes along
    }
    if (a.kind === 'remove') { const k = this.kind(a.p); if (!k) no('nothing there'); if (k === 'link') no('a link'); const u = undo(back(a.p)); this.drop(a.p); return u; }
    if (a.kind === 'change') { if (this.kind(a.p) !== 'file') no('no file'); if (a.old === a.neu) no('the same text'); const x = this.text(a.p); if (x.split(a.old).length !== 2) no('not exactly once'); const u = undo(back(a.p)); this.m.set(up(a.p), { p: this.real(a.p), x: x.split(a.old).join(a.neu) }); return u; }
    if (a.kind === 'run') { const l = back(...(a.puts || [])), u = undo(l); this.steps(a.steps); return (w) => { if (a.way === 'put') for (const [p, e] of l.slice().reverse()) { w.drop(p); for (let d = dir(p), up1 = []; ; d = dir(d)) { if (w.kind(d)) { for (const x of up1) w.set(x, null); break; } up1.unshift(d); } for (const y of e) w.m.set(up(y.p), y); } if (a.way === 'run') w.steps(a.undo); void u; }; }
    return () => {};
  }
  steps(l) { for (const [what, p, x] of l) { if (what === 'write') { const k = this.kind(p); if (k === 'file') this.m.set(up(p), { p: this.real(p), x }); else if (!k && this.kind(dir(p)) === 'folder') this.set(p, x); } else if (what === 'mkdir') { if (!this.kind(p) && this.kind(dir(p)) === 'folder') this.set(p, null); } else if (what === 'del') this.drop(p); else if (what === 'wipe') for (const e of [...this.m.values()]) if (up(dir(e.p)) === up(p) && typeof e.x === 'string' && up(e.p).endsWith(up(x))) this.m.delete(up(e.p)); } }
}

/* ---- deeds made up by chance ---- */
const NAMES = ['a', 'B', 'c.txt', 'd.txt', 'e f', '\u00e4', '\u65e5', '{x}', "o'k", '100%', 'm&n', '-q', 'sub', 'one.out', 'two.out'];
function compose(rnd, { most = 6, never = true, wrong = .05, world = null, first = 0, links = true, put = .5, tops = ['C:\\w', 'D:\\w'] } = {}) {
  const pick = (l) => l[Math.floor(rnd() * l.length)], chance = (p) => rnd() < p; let id = first; const word = () => pick(['alpha', 'beta', 'gamma', 'delta']), body = (s) => `${s}${++id}; ${word()} ${word()} end`;
  const w = world ? world.copy() : new Plain(), all = (z = w) => [...z.m.values()].filter((e) => tops.some((t) => inn(e.p, t))), dirs = (z = w) => all(z).filter((e) => e.x === null).map((e) => e.p), files = (z = w) => all(z).filter((e) => typeof e.x === 'string').map((e) => e.p), things = (z = w) => all(z).map((e) => e.p).filter((p) => !tops.some((t) => up(t) === up(p)));
  if (!world) { for (const t of tops) w.m.set(up(t), { p: t, x: null }); w.m.set('C:\\ELSE', { p: 'C:\\else', x: null }); w.set('C:\\else\\far.txt', body('O')); for (let n = 4 + Math.floor(rnd() * 9); n; n--) { const p = win.join(pick(dirs()), pick(NAMES)); if (w.kind(p) || p.split('\\').length > 6) continue; w.set(p, chance(.4) ? null : links && chance(.04) ? ['C:\\else'] : body('O')); } }
  const G = { start: w.copy(), programs: new Map(), files: new Map(), acts: [], text: '' }, busy = [], near = (p) => busy.some((b) => inn(p, b) || inn(b, p));
  const free = () => { for (let i = 0; i < 25; i++) { const p = win.join(pick(dirs()), pick(NAMES)); if (!w.kind(p) && p.split('\\').length < 8) return p; } return win.join(pick(dirs()), 'n' + ++id); }, some = () => (things().length && !chance(wrong) ? pick(things()) : chance(.5) ? free() : win.join(pick(dirs()), pick(NAMES), pick(NAMES)));
  const place = (p) => (/\{x\}/.test(p) ? p.replaceAll('{x}', '{odd}') : p), P = (p) => q(place(p));
  function one(depth) {
    const r = rnd();
    if (r < .1) { const p = chance(.2) ? some() : chance(.4) ? win.join(free(), pick(NAMES), pick(NAMES)) : free(); return { kind: 'folder', p, t: `make folder ${P(p)}` }; }
    if (r < .22) { const p = chance(.92) ? free() : some(), l = body('M'), x = chance(.3) ? l + '\nsecond\n' : l; return { kind: 'file', p, x, t: x.includes('\n') ? `make file ${P(p)} with\n  | ${l}\n  | second` : `make file ${P(p)} with ${q(x)}` }; }
    if (r < .52) { const kind = chance(.45) ? 'copy' : 'move', a = some(), over = chance(.4), b = kind === 'move' && chance(.1) && !a.includes('{') ? win.join(dir(a), base(a) === up(base(a)) ? base(a).toLowerCase() : up(base(a))) : over && chance(.85) ? some() : chance(.94) ? free() : some(); return { kind, a, b, over, t: `${kind} ${P(a)} ${over ? 'over' : 'to'} ${P(b)}` }; }
    if (r < .63) { const p = some(); return { kind: 'remove', p, t: `remove ${P(p)}` }; }
    if (r < .73) { const l = files(), p = l.length && chance(.96) ? pick(l) : some(), ws = w.kind(p) === 'file' ? w.text(p).split(/[ \n]/).filter((z) => /^[a-z]+$/.test(z)) : [], old = ws.length && chance(.95) ? pick(ws) : 'nowhere', neu = 'n' + ++id; return { kind: 'change', p, old, neu, t: `change in ${P(p)} ${q(old)} to ${q(neu)}` }; }
    if (r < .92) {
      const n = ++id, folder = pick(dirs()), way = chance(put) ? 'put' : pick(never ? ['run', 'run', 'none', 'never'] : ['run', 'run', 'none']), a = { kind: 'run', n, folder, way, steps: [], undo: [], puts: [], code: 0 }, l = [`run p${n} in ${P(folder)}`], here = things().filter((p) => inn(p, folder));
      if (way === 'put') for (let k = chance(.3) ? 2 : 1; k; k--) { const p = chance(.7) && things().length ? pick(things()) : free(); if (w.kind(p) === 'link') continue; a.puts.push(p); l.push(`  to undo it put back ${P(p)}`); const kind = w.kind(p), l2 = w.under(p).map((e) => e.p).filter((z) => up(z) !== up(p)); if (!kind) a.steps.push(chance(.5) ? ['write', p, body('P')] : ['mkdir', p], ['write', win.join(p, 'made'), body('P')]); else if (kind === 'file') a.steps.push(chance(.75) ? ['write', p, body('P')] : ['del', p]); else { for (let j = 1 + Math.floor(rnd() * 3); j; j--) { const y = l2.length && chance(.55) ? pick(l2) : win.join(p, pick(NAMES)); a.steps.push(w.kind(y) === 'folder' || (w.kind(y) && chance(.35)) ? ['del', y] : ['write', y, body('P')]); } if (chance(.08)) a.steps.push(['del', p]); } }
      if (way === 'put' && !a.puts.length) return one(depth); if (way === 'put' && chance(.25)) { a.steps.push(['write', win.join(folder, 'side' + n), body('P')]); a.side = true; }
      if (way === 'run') { const made = ['x', 'y'].map((c) => win.join(folder, `${c}${n}.out`)); for (const m of made) a.steps.push(['write', m, body('P')]); if (here.length && chance(.2)) { const p = pick(here); if (w.kind(p) === 'file') { a.steps.push(['write', p, body('P')]); a.undo.push(['write', p, w.text(p)]); } } if (chance(.35)) a.undo.push(['wipe', folder, '.out']); else for (const m of made) a.undo.push(['del', m]); l.push(`  to undo it run u${n}${chance(.5) ? ` in ${P(folder)}` : ''}`); }
      if (way === 'none') { l.push('  there is nothing to undo, because it only looks'); if (chance(.3)) a.steps.push(['write', win.join(folder, 'log' + n), body('P')]); } if (way === 'never') { a.steps.push(['send', n]); l.push('  this cannot be taken back, because everyone has it then'); }
      if (chance(.1)) { a.code = 1; if (chance(.6)) a.steps.splice(Math.floor(rnd() * (a.steps.length + 1))); } a.t = l.join('\n'); G.programs.set('p' + n, { steps: a.steps, code: a.code }); if (way === 'run') G.programs.set('u' + n, { steps: a.undo, code: 0 }); return a;
    }
    if (r < .945) return { kind: 'ask', n: ++id, yes: chance(.93), t: `ask "Is it right ${id}?"` }; if (r < .96) { const e = pick(all()); if (Array.isArray(e.x)) return one(depth); return { kind: 'wait', p: e.p, t: `wait at most 2 seconds until ${e.x === null ? 'folder' : 'file'} ${P(e.p)} is there` }; }
    if (depth < 2) return { kind: 'do', f: `C:\\deeds\\inner ${++id}.deed` }; return one(depth);
  }
  const head = (t) => (t.includes('{odd}') ? t.replace('\n', '\nlet odd be "{x}"\n') : t);
  function row(depth, count) {
    const out = []; for (let i = 0; i < count; i++) {
      const a = one(depth);
      if (a.kind === 'do') {
        const needs = chance(.3) ? pick(all()) : null, l = needs && !Array.isArray(needs.x) ? [`needs ${needs.x === null ? 'folder' : 'file'} ${P(needs.p)}`] : [], given = chance(.4) ? pick(dirs()) : null, own = given && { kind: 'folder', p: win.join(given, 'from inside ' + ++id), t: `make folder "{spot}\\from inside ${id}"` }, l2 = own ? [done(own)] : [], inner = row(depth + 1, 1 + Math.floor(rnd() * 3)); G.files.set(a.f, head(`deed Inner\n${[...l, ...l2, ...inner].map((z) => z.t || z).join('\n')}\n`)); a.t = `do ${q(a.f)}${given ? `\n  let spot be ${P(given)}` : ''}`; out.push(a); continue;
      }
      out.push(done(a));
    } return out;
  }
  /* it happens in the plain world, or it is said why it cannot */
  function done(a) {
      a.unsure = [a.p, a.a, a.b, ...(a.puts || [])].some((p) => p && near(p)); G.acts.push(a); let u = null; const was = w.copy(); if (a.kind === 'ask' && !a.yes) a.no = 'said no'; else { try { u = w.act(a); } catch (e) { if (!(e instanceof No)) throw e; a.no = e.message; w.m = was.m; } } if (a.kind === 'run') { busy.push(a.folder, ...a.puts); if (a.code) a.no = 'the program fails'; } a.back = u;
      if (chance(.18)) { const yes = chance(.95), l = all().filter((e) => !Array.isArray(e.x)), e = pick(l), f = files(); if (yes && f.length && chance(.3)) { const p = pick(f), t = w.text(p).split('\n')[0].split(' ')[0]; a.t += `\n  expect ${q(t)} in ${P(p)}`; a.unsure ||= near(p); } else { const p = yes ? e.p : free(); a.t += yes && chance(.25) ? `\n  expect nothing at ${P(free())}` : `\n  expect ${yes && e.x === null ? 'folder' : 'file'} ${P(p)}`; a.unsure ||= near(p); if (!yes) { if (!a.no) a.no = 'not as expected'; if (a.kind === 'run') a.unsure = true; } } if (a.kind === 'run') busy.push(...[...a.t.matchAll(/expect[^\n]*"((?:[^"]|"")*)"/g)].map((y) => y[1].replaceAll('{odd}', '{x}'))); } return a;
  }
  const l = row(0, 1 + Math.floor(rnd() * most)); G.text = head(`deed Made by chance\n${l.map((a) => a.t).join('\n')}\n`); G.end = w; G.fails = G.acts.findIndex((a) => a.no); G.sends = G.acts.filter((a) => a.way === 'never').map((a) => a.n); G.last = id; return G;
}

/* ---- the stage ---- */
const wipe = (f, p) => { const s = f.lstatSync(p); if (s.isDirectory()) { for (const n of f.readdirSync(p)) wipe(f, win.join(p, n)); f.rmdirSync(p); } else f.unlinkSync(p); };
const write = (f, p, t) => { const h = f.openSync(p, 'w'); f.writeSync(h, t); f.closeSync(h); };
class Stage {
  constructor(G, rnd) {
    this.G = G; this.rnd = rnd; this.mem = new Mem(rnd); this.sent = []; this.watchers = new Map(); this.procs = []; this.starts = []; this.firsts = []; this.ends = []; this.running = null; this.asked = []; this.says = {}; this.ran = []; this.src = { text: G.text, file: 'C:\\deeds\\this.deed' }; const f = this.mem.view('person'); f.mkdirSync('C:\\notes'); f.mkdirSync('C:\\deeds'); f.mkdirSync('C:\\mine');
    for (const [p, x] of G.start.map()) if (x === null) f.mkdirSync(p, { recursive: true }); else if (Array.isArray(x)) f.symlinkSync(x[0], p); else write(f, p, x); for (const [p, t] of G.files) write(f, p, t); this.mem.now += 864e5; this.mem.settle(); this.mem.steps = this.mem.looks = 0;
  }
  answer(x) { this.asked.push(x); if (this.says[x.sort]) return this.says[x.sort](x); if (x.sort === 'ask') { const n = +/right (\d+)/.exec(x.text)?.[1]; return this.G.acts.find((a) => a.kind === 'ask' && a.n === n)?.yes ?? true; } if (x.sort === 'happened') return this.sent.includes(+/p(\d+)/.exec(x.text)[1]); return true; }
  deed() {
    const m = this, D = this.mem, fs = D.view('deed'), hang = new Promise(() => {}); this.proc = fs.proc; const alive = (v) => (fs.proc.dead ? hang : v);
    return (this.D = make({ fs, data: 'C:\\notes', clock: () => D.now, pause: async (ms) => { D.now += ms; }, breathe: async () => {}, hands: {
      lock: async () => () => {}, ask: async (x) => alive(await m.answer(x)), answers: async () => null, wait: async (s) => { const w = m.watchers.get(s.begun); if (!w) return false; await w; return alive(true); },
      run: async (s) => { m.starts.push(m.look); m.firsts.push([s.folder, m.look]); m.running = s.command; await m.start(s); await alive(); try { return JSON.parse(fs.readFileSync(s.ended, 'utf8')); } catch (e) { if (e.off) throw e; return null; } }, ...(this.hands || {}) } }));
  }
  start(spec) {
    const m = this, D = this.mem, f = D.view('watcher'); m.procs.push(f.proc); const w = watch(f, spec, async (s) => {
      const name = s.command.split(' ')[0], P = m.G.programs.get(name); m.ran.push(s.command); if (!P) return { code: 9009 }; let last = D.now; const beat = () => { if (D.now - last > 2000) { last = D.now; const h = f.openSync(s.begun, 'a'); f.writeSync(h, '.'); f.fsyncSync(h); f.closeSync(h); } }; m.works = name; const g = D.view('program'); m.procs.push(g.proc);
      try { for (const [what, p, x] of P.steps) { D.now += Math.floor(m.rnd() * 900); beat(); try { if (what === 'send') m.sent.push(p); else if (what === 'write') write(g, p, x); else if (what === 'mkdir') g.mkdirSync(p); else if (what === 'del') wipe(g, p); else if (what === 'wipe') for (const n of g.readdirSync(p)) if (up(n).endsWith(up(x)) && g.lstatSync(win.join(p, n)).isFile()) g.unlinkSync(win.join(p, n)); } catch (e) { if (e.off || !e.code) throw e; if (e.code === 'ENOSPC') return { code: 1 }; } } } finally { m.works = null; } write(f, s.said, 'said ' + name); return { code: P.code };
    }).then(() => {}, (e) => { if (!e.off && !e.code) throw e; }); this.watchers.set(spec.begun, w); return w;
  }
  /* One thing that a person does with Deed, perhaps cut off after so many steps. how: power, kill (only Deed), all (Deed and the watcher with its program, as when someone signs out) */
  async go(f, cutAt = Infinity, how = 'power') {
    const D = this.mem, was = D.before; let cut; const off = new Promise((r) => { cut = r; }); D.cutAt = D.steps + cutAt; D.onCut = (proc) => { this.proc.dead = true; if (how !== 'kill') for (const p of this.procs) p.dead = true; cut({ cut: true }); return proc.dead ? '' : 'goes on'; };
    const d = this.deed(), r = await Promise.race([off, (async () => { try { return { d: await f(d) }; } catch (e) { return e.off ? new Promise(() => {}) : { error: e }; } })()]); D.cutAt = Infinity; D.onCut = null;
    if (r.cut) { if (how === 'kill') for (const w of this.watchers.values()) await w; else { this.works = null; if (how === 'power') { if (this.person) this.person.after(() => D.crash()); else D.crash(); } else D.now += 1000; } this.watchers.clear(); } D.before = was; return r;
  }
  /* the world of the deeds, without where their texts lie and where the person keeps things */
  world() { return new Map([...this.mem.map()].filter(([p]) => !/^C:\\(deeds|mine)(\\|$)/i.test(p))); }
  /* what is going on at this moment, seen from outside: before it has begun; while a program works, or its end is not yet written down; otherwise the last line of the log */
  state() { const f = this.mem.view('person'); if (this.running) return 'a program works'; try { const n = f.readdirSync('C:\\notes').filter((x) => x !== 'count').at(-1), l = n ? f.readFileSync(`C:\\notes\\${n}\\log.txt`, 'utf8').split('\n').filter(Boolean).at(-1) : null; if (!l) return 'before it has begun'; const r = JSON.parse(l); return r.k + (r.i === undefined ? '' : ' ' + r.i); } catch { return 'before it has begun'; } }
  last() { return this.deed().all().filter((d) => d.phase !== 'new' && !d.never).at(-1); }
  kept() { return this.D.kept(this.D.open(this.last().id)); }
}

/* ---- a person who works in the same places ----
   What they delete or write over themselves they have given up. */
const SIGN = /\b([SOPM]\d+);/g, signs = (t) => (typeof t === 'string' ? [...t.matchAll(SIGN)].map((m) => m[1]) : []);
class Person {
  constructor(m, rnd) { Object.assign(this, { m, rnd, f: m.mem.view('person'), made: new Map(), dropped: new Set(), faded: new Set(), log: [], n: 0 }); }
  pick(l) { return l[Math.floor(this.rnd() * l.length)]; }
  drop(p) { for (const [q, x] of this.m.mem.map({ keep: true })) if (inn(q, p)) for (const s of signs(x)) this.dropped.add(s); }
  /* what they had written and the power cut took, because no editor had pressed it to the disk: that is not Deed's doing */
  after(crash) { const loose = new Set([...this.made.values()].filter((r) => !r.pressed).map((r) => r.s)); for (const [, x] of this.m.mem.map({ keep: true })) { const l = signs(x); if (l.some((t) => loose.has(t))) for (const t of l) this.dropped.add(t); } crash(); }
  /* one thing that people do. focus: the places of the deed; most of the time it is done there. only: these ways */
  act(focus = [], only = null) {
    const { m, f, rnd } = this, w = [...m.world()].filter(([p]) => /^[CD]:\\w/i.test(p)), D = m.mem, near = (p) => focus.some((q) => inn(p, q) || inn(q, p)), some = (l) => { const c = l.filter(near); return this.pick(c.length && rnd() < .8 ? c : l); }, linked = w.filter(([, x]) => Array.isArray(x)).map(([p]) => p), plain = w.filter(([p]) => !linked.some((q) => inn(p, q)));
    const dirs = plain.filter(([, x]) => x === null).map(([p]) => p), files = plain.filter(([, x]) => typeof x === 'string').map(([p]) => p), things = plain.map(([p]) => p).filter((p) => !/^[CD]:\\w$/i.test(p)), is = (p) => w.some(([y]) => up(y) === up(p)); if (!dirs.length) return null;
    const gone = focus.filter((p) => !is(p) && dirs.some((d) => up(d) === up(dir(p)))), fresh = () => { for (let i = 0; i < 9; i++) { const p = gone.length && rnd() < .5 ? this.pick(gone) : win.join(some(dirs), this.pick(['mine.txt', 'a', 'B', 'c.txt', 'own.out', 'sub', 'notes'])); if (!is(p)) return p; } return win.join(some(dirs), 'mine ' + ++this.n); };
    const what = this.pick(only || ['new', 'new', 'edit', 'edit', 'edit', 'saved', 'saved', 'folder', 'delete', 'rename', 'brought', 'replaced']), s = 'S' + ++this.n, text = `${s}; own work`; let at = null; D.now += Math.floor(rnd() * 30);
    try {
      if (what === 'new') { at = fresh(); write(f, at, text); } else if (what === 'folder') { at = fresh(); f.mkdirSync(at); write(f, win.join(at, 'in it.txt'), text); }
      else if (what === 'edit' || what === 'saved') { if (!files.length) return null; at = some(files); const old = f.readFileSync(at, 'utf8'); if (what === 'edit') { const h = f.openSync(at, 'a'); f.writeSync(h, ' ' + text); f.closeSync(h); } else { write(f, at + '.~', old + ' ' + text); f.renameSync(at + '.~', at); D.over.pop(); } }
      else if (what === 'delete') { if (!things.length) return null; at = some(things); this.drop(at); wipe(f, at); this.log.push({ what, at, t: D.now, works: m.works, at1: m.state(), when: this.when }); return what; }
      else if (what === 'replaced') { if (!things.length) return null; at = some(things); this.drop(at); wipe(f, at); if (rnd() < .3) { f.mkdirSync(at); write(f, win.join(at, 'in it.txt'), text); } else write(f, at, text); }
      else if (what === 'rename') { if (!things.length) return null; const from = some(things), to = fresh(); if (from[0] !== to[0] || inn(to, from)) return null; f.renameSync(from, to); for (const [p, x] of m.mem.map()) if (inn(p, to)) for (const t of signs(x)) if (this.made.has(t)) this.made.get(t).at1 = m.state(); this.log.push({ what, at: from, to, t: D.now, works: m.works, at1: m.state(), when: this.when }); return what; }
      else if (what === 'brought') { at = fresh(); const from = 'C:\\mine\\' + s; if (at[0] !== 'C') return null; if (rnd() < .5) { write(f, from, text); f.utimesSync(from, 0, D.now - 3e10); } else { f.mkdirSync(from); write(f, win.join(from, 'old.txt'), text); f.utimesSync(win.join(from, 'old.txt'), 0, D.now - 3e10); } f.renameSync(from, at); }
    } catch (e) { if (!e.code) throw e; return null; }
    const rec = { what, s, at, t: D.now, at1: m.state(), when: this.when, pressed: rnd() < .75 }; if (rec.pressed) { D.each((n) => { if (n.kind === 'file' && signs(n.data.toString('latin1')).includes(s)) { n.wet = false; n.dry = n.data; } }); for (const d of D.drives.values()) d.log = []; } this.made.set(s, rec); this.log.push(rec); return what;
  }
}
const shown = (G) => `${G.text}${[...G.files].map(([f, t]) => `-- ${f}\n${t}`).join('')}${JSON.stringify([...G.programs])}`;

/* ---- what this examination found: each of these went wrong once ---- */
/* what Deed says of a deed: the functions of deed.js itself, without starting it */
function sayings() { const fs = require('fs'), os = require('os'), Module = require('module'), file = path.join(__dirname, '..', 'deed.js'), { argv } = process, was = process.env.DEED_DATA, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deed-third-')); process.env.DEED_DATA = dir; process.argv = argv.slice(0, 2); try { const m = new Module(file, module), t = fs.readFileSync(file, 'utf8'); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file)); m._compile(t.slice(0, t.lastIndexOf('\nif (Object.hasOwn(TAKES')) + '\nmodule.exports = { tidings };\n', file); return m.exports; } finally { process.argv = argv; if (was === undefined) delete process.env.DEED_DATA; else process.env.DEED_DATA = was; fs.rmSync(dir, { recursive: true, force: true }); } }
async function cases() {
  let n1 = 0; const T = sayings(), tidings = (x, m) => T.tidings(x, { there: (p) => there(m, p) }), programs = require('../lib/programs.js'), ok1 = (name, c, more) => { if (c) good++; else bad.push(`cases: ${name}: ${JSON.stringify(more)}`); }, step = async (name, f) => { n1++; try { await f(name); } catch (e) { bad.push(`cases: ${name}: ${e.stack}`); } };
  const lay = (files, programs = {}, says = {}, hands = {}) => { const w = new Plain([['C:\\w', null], ['D:\\w', null], ...files]); const m = new Stage({ start: w, text: '', files: new Map(), programs: new Map(Object.entries(programs).map(([k, v]) => [k, { code: 0, steps: [], ...v }])), acts: [] }, luck(1)); m.hands = hands; m.says = { ask: () => true, ...says }; m.me = m.mem.view('person'); return m; };
  const src = (t) => ({ text: 'deed Case\n' + t, file: 'C:\\deeds\\case.deed' }), text = (m, p) => { try { return m.me.readFileSync(p, 'utf8'); } catch { return null; } }, there = (m, p) => { try { m.me.lstatSync(p); return true; } catch { return false; } };
  const works = async (m, id) => (await m.D.kept(m.D.open(id))).flatMap((k) => k.work), find = (m, t) => [...m.mem.map({ keep: true })].filter(([, x]) => typeof x === 'string' && x.includes(t)).map(([p]) => p).filter((p) => !/\.(json|new)$|log\.txt$/.test(p));
  /* the work with this text: at its place, or aside and named, or not */
  const safe = async (m, id, t) => { const l = find(m, t), w = id ? await works(m, id) : []; return !l.length ? 'LOST' : l.some((p) => !p.includes('\\.deed\\') && !/^C:\\notes/i.test(p)) ? 'at its place' : l.some((p) => w.some((y) => inn(p, y.at))) ? 'aside and named' : 'ASIDE AND NOT NAMED'; };
  await step('a folder that was gone, was made anew by someone, and is taken away by the deed', async (n) => {
    let asked = 0; const m = lay([['C:\\w\\f', null], ['C:\\w\\f\\a.txt', 'old a'], ['C:\\w\\b.txt', 'b']], { p1: { steps: [] } }, { ask: () => { asked++; if (asked === 1) wipe(m.me, 'C:\\w\\f'); if (asked === 2) { m.me.mkdirSync('C:\\w\\f'); write(m.me, 'C:\\w\\f\\own.txt', 'OWN WORK'); } return true; }, strange: () => true });
    const x = await m.deed().carry(src('ask "one?"\nrun p1 in "C:\\w"\n  to undo it put back "C:\\w\\f"\nask "two?"\nremove "C:\\w\\f"')); const w = await works(m, x.id); ok1(n, !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')) && w.some((y) => y.path === 'C:\\w\\f') && x.other.some((y) => y.path === 'C:\\w\\f' && y.how === 'come'), [await safe(m, x.id, 'OWN WORK'), w]);
  });
  await step('work beside an undoing that is run later on the way back', async (n) => {
    const m = lay([['C:\\w\\f', null], ['C:\\w\\g', null]], { p1: { steps: [['write', 'C:\\w\\f\\x.out', 'made']] }, u1: { steps: [['wipe', 'C:\\w\\f', '.out']] }, p2: { steps: [] }, u2: { steps: [] } });
    const D = m.deed(), x = await D.carry(src('run p1 in "C:\\w\\f"\n  to undo it run u1\nrun p2 in "C:\\w\\g"\n  to undo it run u2')); const was = m.start.bind(m); m.start = (s) => { if (s.command === 'u2') { m.mem.now += 6e4; write(m.me, 'C:\\w\\f\\x.out', 'OWN WORK'); } return was(s); };
    const y = await D.back(x.id); ok1(n, !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [y.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  await step('work in what makes way, while the new one is laid ready', async (n) => {
    const m = lay([['C:\\w\\big', null], ['C:\\w\\big\\1.txt', '1'], ['C:\\w\\big\\2.txt', '2'], ['C:\\w\\site', null], ['C:\\w\\site\\page.txt', 'page']]); let did = false;
    const x = await m.deed().carry(src('copy "C:\\w\\big" over "C:\\w\\site"'), { tell: (d) => { if (!did && d.live.n === 2) { did = true; write(m.me, 'C:\\w\\site\\page.txt', 'OWN WORK'); } } }); ok1(n, did && !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [x.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  await step('work in what the deed made, done while it is taken apart', async (n) => {
    const m = lay([['C:\\w\\g', null]], { p2: { steps: [] }, u2: { steps: [] } }), D = m.deed(), x = await D.carry(src('make file "C:\\w\\letter.txt" with "Dear Ada"\nrun p2 in "C:\\w\\g"\n  to undo it run u2')); const was = m.start.bind(m); m.start = (s) => { if (s.command === 'u2') { m.mem.now += 6e4; write(m.me, 'C:\\w\\letter.txt', 'OWN WORK'); } return was(s); };
    const y = await D.back(x.id); ok1(n, !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [y.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  await step('a program that the deed brought and someone changed before its turn', async (n) => {
    const m = lay([['C:\\w\\src', null], ['C:\\w\\src\\build.js', 'the program']], { p1: { steps: [] } }, { ask: () => { write(m.me, 'C:\\w\\dst\\build.js', 'another program'); return true; }, strange: () => false }); const x = await m.deed().carry(src('copy "C:\\w\\src" to "C:\\w\\dst"\nask "?"\nrun p1 build.js in "C:\\w\\dst"\n  there is nothing to undo, because it only looks')); ok1(n, m.asked.some((q) => q.sort === 'strange') && !m.ran.length, [x.phase, m.ran, m.asked.map((q) => q.text)]);
  });
  await step('a file with the name of the program comes to lie in the folder before its turn', async (n) => {
    const which = (command, folder, isFile = (p) => there(m, p)) => { const w = command.split(' ')[0]; for (const e of ['.exe', '.cmd']) if (isFile(folder + '\\' + w + e)) return { path: folder + '\\' + w + e, other: 'C:\\bin\\' + w + '.exe' }; return { path: 'C:\\bin\\' + w + '.exe', other: null }; };
    const m = lay([['C:\\bin', null], ['C:\\bin\\p1.exe', 'the real one'], ['C:\\w\\f', null]], { p1: { steps: [] } }, { ask: () => { write(m.me, 'C:\\w\\f\\p1.cmd', 'of a stranger'); return true; }, strange: () => false }, { which }), D = m.deed(), s = src('ask "?"\nrun p1 x in "C:\\w\\f"\n  there is nothing to undo, because it only looks'), I = await D.see(s); const x = await D.carry(s, { seen: I.seal }); ok1(n, !m.ran.length || m.asked.some((q) => q.sort === 'strange'), [x.phase, x.failed, m.ran, m.asked.map((q) => q.text)]);
  });
  await step('what a program changed: the old one goes when the deed is closed', async (n) => {
    const m = lay([['C:\\w\\next', null], ['C:\\w\\next\\index.txt', 'the old page']], { p1: { steps: [['write', 'C:\\w\\next\\index.txt', 'the new page']] } }), D = m.deed(), x = await D.carry(src('run p1 in "C:\\w"\n  to undo it put back "C:\\w\\next"')), k = await D.kept(D.open(x.id)); ok1(n, k.some((y) => y.sort === 'was' || y.work.length), k.map((y) => [y.sort, y.place]));
  });
  await step('what lies in a thing that is moved back is not kept aside', async (n) => {
    const m = lay([['C:\\w\\a', null], ['C:\\w\\a\\1.txt', '1']], { p1: { steps: [['write', 'C:\\w\\b\\log.txt', 'log'], ['write', 'C:\\w\\b\\x', 'x']] }, u1: { steps: [['del', 'C:\\w\\b\\x']] } }), D = m.deed(), x = await D.carry(src('move "C:\\w\\a" to "C:\\w\\b"\nrun p1 in "C:\\w\\b"\n  to undo it run u1')), y = await D.back(x.id), say = tidings(y, m); ok1(n, !say.some((t) => /log\.txt.*kept aside/.test(t)));
  });
  await step('what the deed\'s own program left is not called the work of someone', async (n) => {
    const m = lay([['C:\\w\\page', null]], { p1: { code: 1, steps: [['write', 'C:\\w\\new\\log.txt', 'log']] } }), D = m.deed(), x = await D.carry(src('make folder "C:\\w\\new"\nrun p1 in "C:\\w\\new"\n  to undo it put back "C:\\w\\page"')); ok1(n, !(await works(m, x.id)).length);
  });
  await step('the program that undoes an act was changed by someone, days later', async (n) => {
    for (const where of ['C:\\w\\tools\\clean.js', 'C:\\w\\f\\clean.js']) { const m = lay([['C:\\w\\f', null], ['C:\\w\\tools', null], [where, 'takes away what p1 made']], { p1: { steps: [['write', 'C:\\w\\f\\x', 'x']] }, u1: { steps: [['del', 'C:\\w\\f\\x']] } }, { strange: () => false }), D = m.deed(), x = await D.carry(src(`run p1 in "C:\\w\\f"\n  to undo it run u1 "${where}"`)); m.mem.now += 1e9; write(m.me, where, 'does something quite different'); const y = await D.back(x.id).catch((e) => ({ phase: e.message })); ok1(n, m.asked.length || !m.ran.some((c) => c.startsWith('u1')), [y.phase, m.ran, m.asked.map((q) => q.text)]); }
  });
  await step('the same after a cut, or while it goes back', async (n) => {
    const m = lay([['C:\\w\\f', null], ['C:\\w\\f\\clean.js', 'takes away what p1 made']], { p1: { steps: [['write', 'C:\\w\\f\\x', 'x']] }, u1: { steps: [['del', 'C:\\w\\f\\x']] } }, { ask: () => { write(m.me, 'C:\\w\\f\\clean.js', 'does something quite different'); return false; }, strange: () => false }), D = m.deed(), x = await D.carry(src('run p1 in "C:\\w\\f"\n  to undo it run u1 "C:\\w\\f\\clean.js"\nask "?"')); ok1(n, m.asked.some((q) => q.sort === 'strange') || !m.ran.some((c) => c.startsWith('u1')), [x.phase, m.ran, m.asked.map((q) => q.text)]);
  });
  await step('the file that runs, when the deed itself takes one away before', async (n) => {
    const fs = require('fs'), os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deed-h3-')); fs.writeFileSync(path.join(dir, 'node.cmd'), '@echo another'); const D = make({ fs, data: path.join(dir, 'notes'), hands: { which: programs.which, ask: () => true } }); const I = await D.see({ text: `deed X\nremove "${dir}\\node.cmd"\nrun node x.js in "${dir}"\n  there is nothing to undo, because it only looks`, file: path.join(dir, 'x.deed') }); fs.rmSync(dir, { recursive: true }); ok1(n, !I.steps[1].notes.some((t) => t.includes('node.cmd')), I.steps[1].notes);
  });
  await step('work beside a program that was cut off, done while the question about earlier work is on the screen', async (n) => {
    const m = lay([['C:\\w\\out', null], ['C:\\w\\out\\page.txt', 'page']], { p1: { steps: [['write', 'C:\\w\\out\\map.txt', 'map'], ['write', 'C:\\w\\out\\map2.txt', 'map']] } }); m.mem.settle();
    let k = 60, r; for (; k < 400; k++) { const x = lay([['C:\\w\\out', null], ['C:\\w\\out\\page.txt', 'page']], { p1: { steps: [['write', 'C:\\w\\out\\map.txt', 'map'], ['write', 'C:\\w\\out\\map2.txt', 'map']] } }); r = await x.go((D) => D.carry(src('run p1 in "C:\\w"\n  to undo it put back "C:\\w\\out"')), k, 'all'); if (r.cut && there(x, 'C:\\w\\out\\map.txt') && x.last()?.at[0].s === 'begun') { x.mem.now += 60000; write(x.me, 'C:\\w\\out\\mine 1.txt', 'FIRST WORK'); x.says.strange = () => { x.mem.now += 60000; write(x.me, 'C:\\w\\out\\mine 2.txt', 'SECOND WORK'); return true; }; const d = x.last(), y = (await x.go((D) => D.back(d.id))).d; ok1(n, !/NOT|LOST/.test(await safe(x, d.id, 'SECOND WORK')), [y.phase, 'first: ' + await safe(x, d.id, 'FIRST WORK'), 'second: ' + await safe(x, d.id, 'SECOND WORK')]); return; } } ok1(n, false, 'never cut there');
  });
  await step('what a program left outside of what is put back is said', async (n) => {
    const m = lay([['C:\\w\\dist', null]], { p1: { steps: [['write', 'C:\\w\\dist\\a', 'a'], ['write', 'C:\\w\\cache.txt', 'left behind']] } }), D = m.deed(), x = await D.carry(src('run p1 in "C:\\w"\n  to undo it put back "C:\\w\\dist"')), y = await D.back(x.id); ok1(n, tidings(y, m).some((t) => t.includes('cache.txt')), [there(m, 'C:\\w\\cache.txt'), tidings(y, m)]);
  });
  await step('a folder of someone where three programs run is not copied three times', async (n) => {
    const m = lay([['C:\\w\\g', null]], { p1: { steps: [] }, p2: { steps: [] }, p3: { steps: [] } }, { ask: () => { m.me.mkdirSync('C:\\w\\g\\new\\photos'); write(m.me, 'C:\\w\\g\\new\\photos\\1.jpg', 'OWN WORK'); return true; } }); const t = (k) => `run p${k} in "C:\\w\\g\\new"\n  there is nothing to undo, because it only looks\n`; const x = await m.deed().carry(src(`make folder "C:\\w\\g\\new"\nask "?"\n${t(1)}${t(2)}${t(3)}`)), l = [...m.mem.map({ keep: true })].filter(([p, y]) => y === 'OWN WORK' && /spared/.test(p)).map(([p]) => p); ok1(n, l.length <= 1, l.length + ' copies');
  });
  await step('work in a place while everything is written down before the first act', async (n) => {
    const m = lay([['C:\\w\\a.txt', 'a'], ['C:\\w\\b.txt', 'b']]); let did = false; m.mem.before = (proc, what, p) => { if (!did && what === 'write' && /count$/.test(p[0])) { did = true; write(m.me, 'C:\\w\\a.txt', 'OWN WORK'); } }; const D = m.deed(), s = src('remove "C:\\w\\a.txt"'), I = await D.see(s), x = await D.carry(s, { seen: I.seal }).catch((e) => ({ id: null, phase: e.message })); m.mem.before = null; ok1(n, did && !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [x.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  await step('what was waited for came from someone, and is taken away with the folder', async (n) => {
    const m = lay([], {}, { ask: () => false }); let did = false; const D = m.deed(), x = await D.carry(src('make folder "C:\\w\\inbox"\nwait at most 60 minutes until file "C:\\w\\inbox\\scan.pdf" is there\nask "Is it readable?"'), { tell: (d) => { if (!did && d.at[1].s === 'begun') { did = true; m.mem.now += 1e6; write(m.me, 'C:\\w\\inbox\\scan.pdf', 'OWN WORK'); } } }), w = await safe(m, x.id, 'OWN WORK'); await D.close(x.id); ok1(n, did && !/NOT|LOST/.test(w), [x.phase, w, tidings(x, m), 'after closing: ' + text(m, 'C:\\w\\inbox\\scan.pdf')]);
  });
  await step('work in a folder of the deed while it waits for something in it', async (n) => {
    const m = lay([], {}, { ask: () => false }); let did = false; const D = m.deed(), x = await D.carry(src('make folder "C:\\w\\inbox"\nmake file "C:\\w\\inbox\\list.txt" with "list"\nwait at most 60 minutes until folder "C:\\w\\inbox" is there\nask "Go on?"'), { tell: (d) => { if (!did && d.at[2].s === 'begun') { did = true; write(m.me, 'C:\\w\\inbox\\list.txt', 'OWN WORK'); } } }), w = await safe(m, x.id, 'OWN WORK'); ok1(n, did && !/NOT|LOST/.test(w), [x.phase, w]);
  });
  await step('what a program left goes back along two moves', async (n) => {
    const m = lay([['D:\\w\\sub', null], ['D:\\w\\sub\\x', 'x']], { p1: { steps: [['write', 'C:\\w\\b\\log', 'log']] } }), D = m.deed(), x = await D.carry(src('move "D:\\w\\sub" to "C:\\w\\a"\nmove "C:\\w\\a" to "C:\\w\\b"\nrun p1 in "C:\\w\\b"\n  there is nothing to undo, because it only looks')), y = await D.back(x.id); ok1(n, y.phase === 'apart' && !(await works(m, x.id)).length, await works(m, x.id));
  });
  await step('a program took two folders around a place away, and the power goes while they are made again', async (n) => {
    let cut = 0, bad = null; for (let k = 40; k < 220 && !bad; k++) { const m = lay([['C:\\w\\t', null], ['C:\\w\\t\\b', null], ['C:\\w\\t\\b\\c.txt', 'c'], ['C:\\w\\z.txt', 'z']], { p1: { steps: [['del', 'C:\\w\\t']] } }, { ask: () => false }); const r = await m.go((D) => D.carry(src('make folder "C:\\w\\new"\nmove "C:\\w\\new" to "C:\\w\\new2"\nrun p1 in "C:\\w"\n  to undo it put back "C:\\w\\t\\b\\c.txt"\nask "?"')), k, 'kill'); if (!r.cut) break; const d = m.last(); if (!d || !m.D.unfinished(d)) continue; cut++; const z1 = await m.go((D) => D.back(d.id)), y = z1.d || { phase: z1.error.message }; const q = m.asked.filter((z) => z.sort === 'strange'); if (q.length || y.phase !== 'apart') bad = [k, y.phase, q.map((z) => z.text)]; } ok1(n, !bad && cut > 20, bad || cut);
  });
  await step('the same, where the folder around is a place of the deed', async (n) => {
    let cut = 0, bad = null; for (let k = 40; k < 260 && !bad; k++) { const m = lay([['C:\\w\\t', null], ['C:\\w\\t\\a', null], ['C:\\w\\t\\a\\b', null], ['C:\\w\\t\\a\\b\\c.txt', 'c']], { p1: { steps: [['del', 'C:\\w\\u\\a']] } }, { ask: () => false }); const r = await m.go((D) => D.carry(src('move "C:\\w\\t" to "C:\\w\\u"\nrun p1 in "C:\\w"\n  to undo it put back "C:\\w\\u\\a\\b\\c.txt"\nask "?"')), k, 'kill'); if (!r.cut) break; const d = m.last(); if (!d || !m.D.unfinished(d)) continue; cut++; const z1 = await m.go((D) => D.back(d.id)), y = z1.d || { phase: z1.error.message }; const q = m.asked.filter((z) => z.sort === 'strange'); if (q.length || y.phase !== 'apart') bad = [k, y.phase, q.map((z) => z.text)]; } ok1(n, !bad && cut > 20, bad || cut);
  });
  await step('what a program left, when the way back was cut off after it', async (n) => {
    let cut = 0, bad = null; for (let k = 60; k < 260 && !bad; k++) { const m = lay([['C:\\w\\page', null]], { p1: { code: 1, steps: [['write', 'C:\\w\\new\\log.txt', 'log']] } }); const r = await m.go((D) => D.carry(src('make folder "C:\\w\\new"\nrun p1 in "C:\\w\\new"\n  to undo it put back "C:\\w\\page"')), k, 'kill'); if (!r.cut) break; const d = m.last(); if (!d || !m.D.unfinished(d)) continue; cut++; await m.go((D) => D.back(d.id)); const q = m.asked.filter((z) => z.sort === 'strange'); if (q.length) bad = [k, q.map((z) => z.text)]; } ok1(n, !bad && cut > 20, bad || cut);
  });
  await step('work done while the way back was stuck, and then the act is said to be undone by hand', async (n) => {
    const m = lay([], { p1: { steps: [['write', 'C:\\w\\new\\x', 'x']] }, u1: { code: 4, steps: [] } }), D = m.deed(), x = await D.carry(src('make folder "C:\\w\\new"\nrun p1 in "C:\\w\\new"\n  to undo it run u1')), y = await D.back(x.id), stuck = y.stuck && y.stuck.why; m.mem.now += 1e8; write(m.me, 'C:\\w\\new\\mine.txt', 'OWN WORK'); const z = await D.back(x.id, { leave: true }); ok1(n, stuck && z.phase === 'apart' && !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [stuck, z.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  /* the same small deed again and again, and each time someone does one thing one look later */
  const each = async (n, make1, doing, at = () => true) => { let tried = 0, bad1 = null; for (let k = 1; k < 1500 && !bad1; k++) { const { m, run } = make1(); let look = 0, did = false, on = false; const go = await run((yes) => { on = yes; }, () => { m.mem.before = () => { if (on && !did && ++look === k) { did = true; if (at(m)) { m.mem.now += 50; doing(m); m.did = true; } } }; }); m.mem.before = null; if (!did) break; if (!m.did) continue; tried++; const s = go.id ? await safe(m, go.id, 'OWN WORK') : there(m, go.at) ? 'at its place' : 'LOST'; if (/NOT|LOST/.test(s)) bad1 = [k, go.phase, s]; } ok1(n, !bad1 && tried > 20, bad1 || tried); };
  await step('a new file in a place that is taken away, at each look from the beginning to the end', async (n) => each(n, () => { const m = lay([['C:\\w\\o', null], ['C:\\w\\o\\a.txt', 'a']], { p1: { steps: [] } }); return { m, run: async (on, set) => { const D = m.deed(), s = src('remove "C:\\w\\o"\nrun p1 in "D:\\w"\n  expect folder "C:\\w"\n  there is nothing to undo, because it only looks'), I = await D.see(s); set(); on(true); return D.carry(s, { seen: I.seal }).catch((e) => ({ phase: e.message, at: 'C:\\w\\o\\mine.txt' })); } }; }, (m) => { if (there(m, 'C:\\w\\o')) write(m.me, 'C:\\w\\o\\mine.txt', 'OWN WORK'); else write(m.me, 'C:\\w\\own.txt', 'OWN WORK'); }));
  await step('a new file beside a program that has ended, at each look on the way back', async (n) => each(n, () => { const m = lay([], { p1: { steps: [['write', 'C:\\w\\new\\log', 'log']] } }); return { m, run: async (on, set) => { const D = m.deed(), x = await D.carry(src('make folder "C:\\w\\new"\nrun p1 in "C:\\w\\new"\n  there is nothing to undo, because it only looks')); m.mem.now += 1e6; set(); on(true); const y = await D.back(x.id).catch(() => D.open(x.id)); return y; } }; }, (m) => write(m.me, there(m, 'C:\\w\\new') ? 'C:\\w\\new\\mine.txt' : 'C:\\w\\own.txt', 'OWN WORK')));
  await step('a change in a thing that is moved and then taken away, at each look', async (n) => each(n, () => { const m = lay([['C:\\w\\a', null], ['C:\\w\\a\\1.txt', 'one']]); return { m, run: async (on, set) => { const D = m.deed(), s = src('move "C:\\w\\a" to "C:\\w\\b"\nremove "C:\\w\\b"'), I = await D.see(s); set(); on(true); return D.carry(s, { seen: I.seal }).catch((e) => ({ phase: e.message, at: 'C:\\w\\a\\1.txt' })); } }; }, (m) => write(m.me, there(m, 'C:\\w\\a') ? 'C:\\w\\a\\1.txt' : there(m, 'C:\\w\\b') ? 'C:\\w\\b\\1.txt' : 'C:\\w\\own.txt', 'OWN WORK')));
  await step('a program that is changed while the copy for putting back is made', async (n) => {
    const m = lay([['C:\\w\\f', null], ['C:\\w\\f\\build.js', 'the program'], ['C:\\w\\big', null], ['C:\\w\\big\\1', '1'], ['C:\\w\\big\\2', '2'], ['C:\\w\\big\\3', '3']], { p1: { steps: [] } }, { strange: () => false }); let did = false; const x = await m.deed().carry(src('run p1 build.js in "C:\\w\\f"\n  to undo it put back "C:\\w\\big"'), { tell: (d) => { if (!did && d.live.n === 2) { did = true; write(m.me, 'C:\\w\\f\\build.js', 'another program'); } } }); ok1(n, did && !m.ran.length && x.phase === 'apart', [did, m.ran, x.phase]);
  });
  await step('a file that is changed while its content is read', async (n) => {
    const m = lay([['C:\\w\\a.txt', 'a long time ago']]), D = m.deed(), x = await D.carry(src('ask "?"')), W = D.world; let did = false; m.mem.before = (proc, what, p) => { if (!did && what === 'open' && /a\.txt$/.test(p[0])) { did = true; m.mem.now += 50; write(m.me, 'C:\\w\\a.txt', 'OWN WORK 123456'); } }; const l = await W.list('C:\\w\\a.txt', { hashed: 1e6 }); m.mem.before = null; const o = await W.differ(new Map([['C:\\W\\A.TXT', { ...l[0], at: 'C:\\w\\a.txt' }]])); ok1(n, did && o.length === 1, o); void x;
  });
  await step('a folder of someone in the way of a move that then does not happen', async (n) => {
    const m = lay([]); let did = false; m.mem.before = (proc) => { if (!did && proc.who === 'deed' && m.state() === 'plan 1') { did = true; write(m.me, 'C:\\w\\x\\too.txt', 'also mine'); m.me.mkdirSync('C:\\w\\y'); write(m.me, 'C:\\w\\y\\mine.txt', 'OWN WORK'); } }; const D = m.deed(), x = await D.carry(src('make folder "C:\\w\\x"\nmove "C:\\w\\x" to "C:\\w\\y"')); m.mem.before = null; const w = (await works(m, x.id)).filter((y) => y.path === 'C:\\w\\x'); ok1(n, did && x.phase === 'apart' && !w.length && text(m, 'C:\\w\\y\\mine.txt') === 'OWN WORK', [did, x.phase, x.failed, w]);
  });
  await step('a program that ended while Deed was away, and someone who changes what it made, at each look when Deed comes back', async (n) => each(n, () => { const m = lay([['C:\\w\\f', null]], { p1: { steps: [['write', 'C:\\w\\f\\x.out', 'made']] }, u1: { steps: [['wipe', 'C:\\w\\f', '.out']] } }); return { m, run: async (on, set) => { const f = m.start.bind(m); let k = 0; m.start = async (s) => { await f(s); if (s.command === 'p1' && !k++) { m.proc.dead = true; m.off(); } }; await Promise.race([new Promise((r) => { m.off = r; }), m.deed().carry(src('run p1 in "C:\\w\\f"\n  to undo it run u1')).catch(() => {})]); m.running = null; m.mem.now += 1e6; const D = m.deed(), d = D.all().find(D.unfinished); set(); on(true); const x = await D.goOn(d.id); on(false); m.running = null; if (x.phase === 'stands') await D.back(d.id).catch(() => {}); return D.open(d.id); } }; }, (m) => write(m.me, 'C:\\w\\f\\x.out', 'OWN WORK')));
  await step('an act that was cut off and agreed to, and a new file in its place at each look', async (n) => each(n, () => { const m = lay([['C:\\w\\a', null], ['C:\\w\\a\\1.txt', 'one']]); return { m, run: async (on, set) => { let d; for (let k = 40; k < 90; k++) { const r = await m.go((D) => D.carry(src('copy "C:\\w\\a" to "C:\\w\\b"')), k, 'kill'); if (!r.cut) break; d = m.last(); if (d && d.phase === 'on' && there(m, 'C:\\w\\b')) break; if (d) { await m.D.back(d.id); await m.D.close(d.id); } d = null; } if (!d) return { phase: 'never cut there', at: '-' }; write(m.me, 'C:\\w\\b\\1.txt', 'one and more'); const D = m.deed(); set(); on(true); const x = await D.goOn(d.id); on(false); if (x.phase === 'stands') await D.back(d.id).catch(() => {}); return D.open(d.id); } }; }, (m) => write(m.me, 'C:\\w\\b\\mine.txt', 'OWN WORK')));
  await step('what made way for a folder of someone is not called theirs', async (n) => {
    const m = lay([['C:\\w\\y', null], ['C:\\w\\y\\old.txt', 'old']], {}, { ask: () => { m.me.mkdirSync('C:\\w\\x'); return true; } }), x = await m.deed().carry(src('ask "?"\nmake folder "C:\\w\\x"\nmove "C:\\w\\x" over "C:\\w\\y"')), w = await works(m, x.id); ok1(n, x.phase === 'stands' && !w.length, [x.phase, w]);
  });
  await step('work deep in a folder that someone brought, of which only a part goes', async (n) => {
    const m = lay([['D:\\w\\o', null]], { p1: { steps: [['mkdir', 'D:\\w\\o\\sub']] }, p2: { steps: [] }, u2: { steps: [] } }), D = m.deed(), x = await D.carry(src('run p1 in "D:\\w"\n  to undo it put back "D:\\w\\o\\sub"\nmove "D:\\w\\o" to "C:\\w\\o2"\nrun p2 in "C:\\w"\n  to undo it run u2')), was = m.start.bind(m); m.start = (s) => { if (s.command === 'u2') { m.me.mkdirSync('D:\\w\\o'); m.me.mkdirSync('D:\\w\\o\\sub'); write(m.me, 'D:\\w\\o\\sub\\mine.txt', 'OWN WORK'); } return was(s); }; const y = await D.back(x.id), stuck = y.stuck && y.stuck.why, z = await D.back(x.id, { leave: true }); ok1(n, stuck && z.phase === 'apart' && !/NOT|LOST/.test(await safe(m, x.id, 'OWN WORK')), [stuck, z.phase, await safe(m, x.id, 'OWN WORK')]);
  });
  await step('a file that someone changes a second time after the question about the first, at each look', async (n) => each(n, () => { let set1, on1; const m = lay([['C:\\w\\a.txt', 'a']], {}, { ask: () => { write(m.me, 'C:\\w\\a.txt', 'first of it'); set1(); on1(true); return true; } }); return { m, run: async (on, set) => { on1 = on; set1 = set; return m.deed().carry(src('ask "?"\nremove "C:\\w\\a.txt"')); } }; }, (m) => write(m.me, there(m, 'C:\\w\\a.txt') ? 'C:\\w\\a.txt' : 'C:\\w\\own.txt', 'OWN WORK')));
  await step('a folder that the program made, into which someone has put something after it was cut off', async (n) => {
    for (let k = 40; k < 300; k++) { const m = lay([['C:\\w\\out', null]], { p1: { steps: [['mkdir', 'C:\\w\\out\\new'], ['write', 'C:\\w\\out\\new\\made', 'made'], ['write', 'C:\\w\\out\\last', 'last']] } }), r = await m.go((D) => D.carry(src('run p1 in "C:\\w"\n  to undo it put back "C:\\w\\out"')), k, 'all'); if (!r.cut) break; const d = m.last(); if (!there(m, 'C:\\w\\out\\last') || d?.at[0].s !== 'begun') continue; m.mem.now += 1e6; write(m.me, 'C:\\w\\out\\new\\mine', 'OWN WORK'); const y = await m.deed().back(d.id), w = await works(m, d.id); return ok1(n, y.phase === 'apart' && w.length === 1 && w[0].path === 'C:\\w\\out\\new\\mine' && text(m, w[0].at) === 'OWN WORK', [m.asked.map((q) => q.text), w]); } ok1(n, false, 'never cut there');
  });
  numbers.thirdCases = n1; console.log(`${n1} single cases: work done while Deed goes back, copies, waits or asks; programs that someone changed in between; what programs leave behind; and what is said of all this`);
}

/* ---- nobody else is there ---- */
/* the world after the acts up to n were done, and then those above "down" taken back, by the plain definition */
function plain(G, n, down) { const w = G.start.copy(), backs = []; for (let i = 0; i <= n; i++) { const a = G.acts[i]; let u = () => {}; if (a.no !== 'said no') try { u = w.act(a); } catch (e) { if (!(e instanceof No)) throw e; } backs.push(u); } for (let i = n; i > down; i--) if (G.acts[i].way !== 'never') backs[i](w); return w.map(); }
async function alone(from, until) {
  let deeds = 0, acts = 0; const say = (s, G, what, more) => { bad.push(`alone, seed ${s}: ${what}\n${more ? JSON.stringify(more, null, 1).slice(0, 2200) : ''}\n${shown(G)}`); };
  for (let s = from; Date.now() < until && !bad.length; s++) {
    const G = compose(luck(s)), m = new Stage(G, luck(s + 5e5)), first = m.mem.map({ keep: true }), start = m.world(), ok = (c, what, more) => { if (c) good++; else say(s, G, what, more); return c; };
    const r0 = await m.go((D) => D.see(m.src)), I = r0.d; if (!ok(I, 'looking at it is an error: ' + r0.error?.stack)) continue; if (!ok(m.mem.steps === 0 && !differs(first, m.mem.map({ keep: true })).length, 'imagining changes something')) continue;
    const odd = /\\else/.test([...m.mem.map()].map(([, x]) => (Array.isArray(x) ? x[0] : '')).join()), a = G.acts[G.fails], steps = I.steps.filter((x) => !x.group), sure = a && !G.acts.slice(0, G.fails + 1).some((x) => x.unsure) && !['the program fails', 'said no'].includes(a.no); if (sure && !odd && !ok(!I.ok && steps.findIndex((x) => x.faults.length) === G.fails, `what cannot be done is not named: act ${G.fails + 1}, ${a.no}`, [I.faults, steps.map((x) => x.faults)])) continue;
    const why = [...I.faults.map((f) => f.say), ...I.steps.flatMap((x) => x.faults)]; if (!a && !I.ok && !ok(why.every((t) => G.acts.some((x) => x.kind === 'run') || t === ''), 'what can be done is refused, though it is unsure', why)) continue; if (!I.ok) continue;
    /* what is foretold as sure is there afterwards, and nothing else */
    const r = await m.go((D) => D.carry(m.src, { seen: I.seal })), d = r.d; if (!ok(d, 'an error of its own: ' + r.error?.stack)) continue; deeds++; acts += G.acts.length; const did = a ? G.fails : G.acts.length - 1, down = G.acts.slice(0, did + 1).findLastIndex((x, i) => x.way === 'never' && (i < did || !a || x.no === 'the program fails' || x.no === 'not as expected')), want = !a ? 'stands' : down >= 0 ? 'stopped' : 'apart';
    if (!ok(d.phase === want, `it is ${d.phase} and not ${want}`, [d.failed, d.stuck, G.acts.map((x) => x.no)])) continue; let now = m.world(), x = differs(!a ? G.end.map() : plain(G, did, down), now); if (!ok(!x.length, `it is ${want}, and the world is another one`, x)) continue; if (!ok(!m.asked.some((y) => y.sort === 'strange'), 'someone is accused where nobody was', m.asked)) continue;
    const works = G.acts.filter((y) => y.kind === 'run').map((y) => y.folder); if (!a) { const brought = (y) => [...now].some(([p, z]) => typeof z === 'string' && y.includes(p) && /^P\d+;/.test(z)); ok(!d.end.other.filter((t) => !works.some((y) => up(t).includes(up(y))) && !brought(t)).length, 'it says that something came differently', d.end.other); const told = new Map(I.foretold.flatMap(([p, l]) => (l || []).map((e) => [up(e.p ? p + '\\' + e.p.replaceAll('/', '\\') : p), e]))), unsure = (p) => { for (let y = p; ; y = dir(y)) { const e = told.get(up(y)); if (e) return !!e.unsure; if (dir(y) === y) return false; } }; for (const [p, l] of I.foretold) for (const [y, z] of now) if (inn(y, p)) { const e = told.get(up(y)); ok(e ? e.unsure || /^P\d+;/.test(z || '') || works.some((f) => inn(y, f)) || (z === null ? e.k === 'folder' : Array.isArray(z) ? e.k === 'link' : e.k === 'file' && e.s === z.length) : unsure(y) || works.some((f) => inn(y, f)) || /^P\d+;/.test(z || ''), `it was foretold otherwise: ${y}`, [e, z]); void l; } for (const [p, e] of told) ok(e.unsure || works.length > 0 || [...now.keys()].some((y) => up(y) === p), `it was foretold and is not there: ${p}`); }
    if (want !== 'apart') { const b = await m.go((D) => D.back(d.id, { rest: true })); now = m.world(); x = differs(plain(G, did, -1), now); if (!ok(b.d && b.d.phase === 'apart' && !x.length, 'taken apart it is not as before', [b.error?.message, b.d?.phase, b.d?.stuck, x])) continue; }
    const last = m.D.open(d.id), left = differs(start, now); ok(!!last.end.other.length === !!left.filter((t) => last.alter.some((p) => inn(t.replace(/^\w+ |: .*$/g, ''), p))).length, 'what it says of how it was before is not so', [last.end.other, left]); const work = (await m.D.kept(last)).flatMap((y) => y.work); ok(!work.length, 'it is called the work of someone, and nobody was there', work);
    const c = await m.go((D) => D.close(d.id)); ok(c.d && c.d.phase === 'closed' && !differs(now, m.world()).length && ![...m.mem.map({ keep: true }).keys()].some((p) => p.includes('\\.deed')) && !m.mem.over.some((o) => !/^C:\\notes/i.test(o.to)), 'closed, and something is left or was written over', [c.error?.message, m.mem.over.map((o) => o.to)]);
  }
  Object.assign(numbers, { alone: deeds, aloneActs: acts }); console.log(`${deeds} deeds with ${acts} acts, imagined, carried out, taken apart and closed: each as it was foretold and as the plain words say`);
}

/* ---- a person at any step ---- */
async function moments(from, until) {
  const count = { deeds: 0, trials: 0, cut: 0, away: 0, acts: 0, there: 0, named: 0, during: 0, instant: 0 }, say = (sort, s, c, G, m, P, more) => { bad.push(`moments, seed ${s}, trial ${c}: ${sort}\n${JSON.stringify(more, null, 1).slice(0, 2600)}\nperson: ${P.log.map((l) => `${l.look1} ${l.what} ${l.s || ''} ${l.at}${l.to ? ' -> ' + l.to : ''}   [${l.at1}] ${l.when}`).join('\n        ')}\n${shown(G)}`); };
  const trial = async (s, c, G, sizes) => {
    const rnd = luck(s * 977 + c), m = new Stage(G, luck(s * 31 + c)), D = m.mem, P = new Person(m, rnd), trail = []; m.person = P; m.trail = trail;
    const I = (await m.go((X) => X.see(m.src))).d, focus = [...I.alter, ...I.acts.filter((a) => a.kind === 'run').flatMap((a) => [a.folder, ...a.puts])]; D.looks = 0;
    /* what programs destroy is written down, to tell it from what Deed does */
    m.harmed = new Map(); const times = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => 1 + Math.floor(rnd() * (sizes[0] + sizes[1] * (rnd() < .5)))).sort((a, b) => a - b); let look = 0; const off = c % 4 === 3 ? 1 + Math.floor(rnd() * (sizes[0] + sizes[1])) : Infinity, stick = D.drives.get('D');
    D.before = (proc, what, p) => { m.look = ++look; if (look === off) { stick.away = true; trail.push('D is pulled out'); } if (m.running && proc.who === 'deed' && what === 'write' && /log\.txt$/.test(p[0])) { m.running = null; m.ends.push(look); } if (proc.who === 'program' && (what === 'open' || what === 'unlink') && p[1] !== 'a') { try { const x = P.f.readFileSync(p[0], 'latin1'); for (const t of signs(x)) m.harmed.set(t, { by: m.works, at: p[0], look }); } catch { /* new */ } } while (times.length && times[0] <= look) { times.shift(); P.when = `${m.phase}: ${proc.who} ${what} ${p.map((x) => String(x).replace(/Made-by-chance-[\w-]+/, 'ID')).join(' -> ')}`; const n = P.log.length; P.act(focus); for (const l of P.log.slice(n)) l.look1 = look; if (rnd() < .3) { P.act(focus); for (const l of P.log.slice(n)) l.look1 = look; } } };
    let cut = rnd() < .45, d, back = rnd() < .5; m.says.strange = () => rnd() < .9; m.phase = 'forward';
    const how = ['power', 'kill', 'all'][Math.floor(rnd() * 3)]; let r = await m.go((X) => X.carry(m.src, { seen: I.seal }), cut ? 1 + Math.floor(rnd() * sizes[2]) : Infinity, how); trail.push(r.cut ? 'cut off: ' + how : r.error ? r.error.message : r.d.phase); if (r.cut) count.cut++;
    for (let n = 0; n < 9; n++) { if (stick.away && (n > 4 || rnd() < .5)) { stick.away = false; trail.push('D is there again'); }
      d = m.last(); if (!d) break; if (d.phase === 'stands' || d.phase === 'apart' || d.phase === 'closed') { if (d.phase !== 'stands' || !back) break; back = false; m.phase = 'days later'; D.now += 3e8; if (rnd() < .4 && !times.length) { P.when = 'days later'; P.act(focus); } r = await m.go((X) => X.back(d.id)); trail.push('back: ' + (r.error ? r.error.message : r.d.phase + (r.d.stuck ? ' stuck: ' + r.d.stuck.why : ''))); if (r.error) break; continue; }
      if (rnd() < .35 && r.cut) { P.when = 'after it was cut off'; D.now += 20000; P.act(focus); if (rnd() < .3) D.settle(); } const leave = d.phase === 'back' && d.stuck && rnd() < .4, w = leave ? 'leave' : d.phase === 'stopped' || (d.phase !== 'back' && rnd() < .5) ? 'back' : 'goOn'; if (leave) { D.now += 20000; P.when = 'while it was stuck'; P.act(focus); } const again = rnd() < .15 && n < 3; m.phase = w; if (r.cut) D.now += 60000; else D.now += 20000; r = await m.go((X) => (w === 'goOn' ? X.goOn(d.id) : X.back(d.id, leave ? { leave } : { rest: true })), again ? 1 + Math.floor(rnd() * 60) : Infinity, rnd() < .6 ? 'power' : 'kill'); trail.push(`${w}: ${r.cut ? 'cut off' : r.error ? r.error.message : r.d.phase + (r.d.stuck ? ' stuck: ' + r.d.stuck.why : '')}`);
    }
    D.before = null; stick.away = false; if (look >= off) count.away++; count.trials++; count.acts += P.log.length; if (!P.log.length) return; d = m.last(); const all = D.map({ keep: true }), kept = d && d.phase !== 'closed' ? await m.D.kept(m.D.open(d.id)) : [], work = kept.flatMap((k) => k.work), where = (t) => [...all].filter(([p, x]) => (!/^C:\\notes/i.test(p) || kept.some((k) => inn(p, k.at))) && !/way back\.txt$/.test(p) && signs(x).includes(t)).map(([p]) => p), info = (x) => ({ ...x, trail, phase: d && d.phase, stuck: d && d.stuck?.why, work: work.map((y) => y.path) });
    for (const x of P.made.values()) {
      if (P.dropped.has(x.s) || (m.harmed.has(x.s) && !I.alter.some((p) => inn(x.at, p)) && !m.firsts.some(([f, n]) => inn(x.at, f) && n < x.look1))) continue; const l = where(x.s), out = l.filter((p) => !p.includes('\\.deed')); if (out.length) { count.there++; continue; } if (l.some((p) => work.some((y) => inn(p, y.at)))) { count.named++; continue; }
      const over = D.over.find((o) => o.lost.data && signs(o.lost.data.toString('latin1')).includes(x.s)), harm = m.harmed.get(x.s); if (x.at1 === 'a program works' || m.starts.some((n) => n - x.look1 >= 0 && n - x.look1 < 60) || (/^(turn|accept|spared)/.test(x.at1) && m.ends.some((n) => x.look1 - n >= 0 && x.look1 - n < 150))) { count.during++; continue; } if (over && over.who === 'deed') { count.instant++; continue; }
      if (l.some((p) => !kept.some((k) => inn(p, k.at)) && P.log.some((z) => z.what === 'rename'))) continue; if (/cannot be found/.test(trail.join()) || (x.look1 && l.every((p) => /\\out\\/.test(p)))) { count.instant++; continue; }
      say(`the work of someone is ${l.length ? 'aside, and not named' : 'LOST'}`, s, c, G, m, P, info({ s: x.s, state: x.at1, at: x.at, when: x.when, look: x.look1, harm, over: over && [over.from, over.to], l, kept: kept.map((k) => [k.sort, k.place, k.at]) })); return;
    }
    /* what was there at the beginning and nobody has given up */
    for (const [p, x] of G.start.map()) for (const t of signs(x)) { if (P.dropped.has(t) || P.faded.has(t) || m.harmed.has(t) || P.log.some((z) => z.what === 'rename' && z.at1 === 'a program works')) continue; const l = where(t); if (!l.length && !D.over.some((o) => o.who === 'deed' && o.lost.data && signs(o.lost.data.toString('latin1')).includes(t))) { say('what was there before is LOST', s, c, G, m, P, info({ t, p, over: D.over.filter((o) => !/^C:\\notes/i.test(o.to)).map((o) => [o.from, o.to]) })); return; } }
    /* who is said to have worked there */
    const own = P.log.flatMap((l) => [l.at, l.to]).filter(Boolean); for (const y of work) { const x = [...all].filter(([p]) => inn(p, y.at)); if (x.some(([, z]) => signs(z).some((t) => t[0] === 'S')) || own.some((o) => inn(y.path, o) || inn(o, y.path) || up(win.basename(o)) === up(win.basename(y.path)))) continue; say('it is called the work of someone, and it is not', s, c, G, m, P, info({ y, x: x.map(([, z]) => z) })); return; }
  };
  for (let s = from; Date.now() < until && !bad.length; s++) {
    const G = compose(luck(s), { wrong: .02, most: 5, links: false }); if (G.fails >= 0 && !['said no', 'the program fails', 'not as expected'].includes(G.acts[G.fails].no)) continue; const probe = new Stage(G, luck(s)), I = (await probe.go((X) => X.see(probe.src))).d; if (!I || !I.ok) continue; probe.look = 0; probe.mem.before = () => { probe.look++; }; probe.mem.steps = 0;
    const r = await probe.go((X) => X.carry(probe.src)), a = probe.look, st = probe.mem.steps; if (r.d.phase === 'stands') await probe.go((X) => X.back(r.d.id, { rest: true })); count.deeds++; for (let c = 0; c < 12 && !bad.length; c++) await trial(s, c, G, [a, probe.look - a, st]);
  }
  good += count.there + count.named; Object.assign(numbers, { momentDeeds: count.deeds, moments: count.trials, momentCuts: count.cut, momentsAway: count.away, person: count.acts, named: count.named, limits: count.during + count.instant }); console.log(`${count.trials} times ${count.acts} things done by a person at any step of ${count.deeds} deeds, ${count.cut} of them cut off, ${count.away} with a drive that was pulled out: the work of the person was ${count.there} times at its place and ${count.named} times aside and named, never lost; ${count.during + count.instant} times it fell into a moment that README.md names`);
}

/* ---- several deeds, nested in time ---- */
async function nested(from, until) {
  const count = { rounds: 0, deeds: 0, cut: 0, back: 0, refused: 0, closed: 0, acts: 0 };
  async function round(s, people) {
    const rnd = luck(s * 7717), pick = (l) => l[Math.floor(rnd() * l.length)], G0 = compose(luck(s), { most: 1, links: false }), m = new Stage({ ...G0, text: '', files: new Map(), programs: new Map(), acts: [] }, luck(s * 13)), D = m.mem, P = new Person(m, rnd), list = [], log = []; m.person = P; let last = G0.last + 50, wrong = false; m.says.strange = () => rnd() < .85; count.rounds++;
    const say = (sort, more) => { wrong = true; bad.push(`nested, seed ${s}: ${sort}\n${JSON.stringify(more, null, 1).slice(0, 2600)}\n${log.join('\n')}\n${list.map((d, i) => `--- number ${i}: ${d.state}\n${shown(d.G)}`).join('\n')}`); };
    const focus = () => [...new Set(list.slice(-3).flatMap((d) => d.alter))], where = (t, all) => [...all].filter(([p, x]) => !/^C:\\notes\\[^\\]*\\[^\\]*$/i.test(p) && !/way back\.txt$/.test(p) && signs(x).includes(t)).map(([p]) => p), all = () => D.map({ keep: true });
    /* nothing of anyone is lost: it is in the world, or aside, and what a person wrote after a deed had begun is named by it */
    const safe = async (told) => { times = []; const now = all(), notes = m.deed().all().filter((d) => !d.never && d.phase !== 'closed'), kept = []; for (const d of notes) kept.push([d, await m.D.kept(d)]); for (const [t, r] of tokens) { if (P.dropped.has(t) || m.harmed.has(t) || r.free) continue; const l = where(t, now); if (!l.length && D.over.some((o) => o.who === 'deed' && o.lost.data && signs(o.lost.data.toString('latin1')).includes(t))) continue; if (!l.length) return say('LOST', { t, r, told }); if (l.some((p) => !p.includes('\\.deed') && !/^C:\\notes/i.test(p))) continue; if (t[0] !== 'S' || notes.some((d) => ['on', 'back', 'closing'].includes(d.phase))) continue; if (l.some((p) => p.includes('.deed') && !kept.some(([, k]) => k.some((y) => inn(p, y.at)))) && P.log.some((z) => z.what === 'rename')) continue; if (!l.some((p) => kept.some(([d, k]) => k.some((y) => inn(p, y.at) && (y.work.some((z) => inn(p, z.at)) || (r.t < d.made && ['was', 'copy'].includes(y.sort))))))) return say('ASIDE AND NOT NAMED', { t, r, l, told, kept: kept.map(([d, k]) => [d.id, d.made, k.map((y) => [y.sort, y.place, y.at, y.work])]) }); } };
    const tokens = new Map(); for (const [, x] of m.world()) for (const t of signs(x)) tokens.set(t, { t: 0 }); m.harmed = new Map(); let look = 0, times = [];
    D.before = (proc, what, p) => { look++; if (m.running && proc.who === 'deed' && what === 'write' && /log\.txt$/.test(p[0])) m.running = null; if (proc.who === 'program' && (what === 'open' || what === 'unlink') && p[1] !== 'a') try { for (const t of signs(P.f.readFileSync(p[0], 'latin1'))) m.harmed.set(t, m.works); } catch { /* new */ } while (times.length && times[0] <= look) { times.shift(); person(`${proc.who} ${what} ${p.join(' -> ').replace(/Made-by-chance-[\w-]+/g, 'ID')}`); } };
    const person = (when) => { if (!people) return; const st = m.state(); P.when = when; if (P.act(focus())) { const l = P.log.at(-1); count.acts++; log.push(`      person: ${l.what} ${l.s || ''} ${l.at}${l.to ? ' -> ' + l.to : ''} [${st}] ${when}`); if (l.s) tokens.set(l.s, { t: l.t, free: st === 'a program works' || /^plan|^accept|^spared|^undoing|before it/.test(st), at: l.at, st }); } };
    for (let n = 0; n < 16 && !wrong; n++) {
      const r = rnd(), open = m.deed().all().filter((d) => !d.never && d.phase !== 'new' && d.phase !== 'closed'), hang = open.find(m.D.unfinished); look = 0; times = people && rnd() < .35 ? [1 + Math.floor(rnd() * 400)] : []; if (people && rnd() < .3) person('between'); D.now += Math.floor(rnd() * 1e8);
      const cut = rnd() < .2 ? 1 + Math.floor(rnd() * 90) : Infinity, how = pick(['power', 'power', 'kill', 'all']), was = m.world(), before = JSON.stringify([...was]), acts0 = P.log.length; let z, told;
      if (hang) { const d = list.find((x) => x.id === hang.id), w = hang.phase === 'closing' || (hang.phase !== 'stopped' && rnd() < .6) ? 'goOn' : 'back'; told = `${list.indexOf(d)} ${w}`; z = await m.go((X) => (w === 'goOn' ? X.goOn(hang.id) : X.back(hang.id, { rest: true })), cut, how); }
      else if (r < .42 && list.length < 6) {
        const G = compose(luck(s * 1009 + n), { most: 3, wrong: .01, never: rnd() < .3, links: false, first: last, world: new Plain([...was].filter(([p]) => /^[CD]:\\w|^C:\\else/i.test(p))) }); last = G.last + 50; for (const [f, t] of G.files) write(m.mem.view('person'), f, t); for (const [k, v] of G.programs) m.G.programs.set(k, v); m.G.acts.push(...G.acts); const src = { text: G.text.replace('Made by chance', 'Number ' + list.length), file: 'C:\\deeds\\this.deed' }, I = (await m.go((X) => X.see(src))).d; if (!I || !I.ok) continue; D.settle(); look = 0;
        z = await m.go((X) => X.carry(src, { seen: I.seal }), cut, how); const d = m.last(); told = `${list.length} is carried out`; count.deeds++; if (z.error && !z.d) { log.push(told + ': ' + z.error.message); continue; } const mine = d && !list.some((x) => x.id === d.id) ? d : null; if (!mine) { log.push(told + ', cut off before it began'); for (const t of tokens.keys()) if (!where(t, all()).length) P.dropped.add(t); continue; } list.push({ id: mine.id, G, alter: mine.alter, was, state: mine.phase, free: G.acts.some((a) => a.kind === 'run' && (a.way !== 'put' || a.side)), from: acts0 }); for (const [p, x] of all()) if (!/^C:\\(notes|deeds)/i.test(p)) for (const t of signs(x)) if (!tokens.has(t)) tokens.set(t, { t: D.now, deed: list.length - 1 });
      }
      else if (open.length && r < .78) { const o = pick(open.filter((d) => d.phase === 'stands')) || null; if (!o) continue; told = `${list.findIndex((x) => x.id === o.id)} back`; z = await m.go((X) => X.back(o.id, { rest: true }), cut, how); if (z.error && !z.cut) { count.refused++; if (P.log.length === acts0 && !z.error.message.includes('Nobody') && JSON.stringify([...m.world()]) !== before) say('REFUSED, and yet something is another', { why: z.error.message }); } }
      else if (open.length) { const o = pick(open.filter((d) => ['stands', 'apart', 'stopped'].includes(d.phase))); if (!o) continue; const k = (times = [], await m.D.kept(o)), named = new Set(), now = all(); for (const y of k) for (const [p, x] of now) if (inn(p, y.at) && (y.sort === 'was' || y.work.some((q) => inn(p, q.at)))) for (const t of signs(x)) named.add(t); told = `${list.findIndex((x) => x.id === o.id)} closed`; z = await m.go((X) => X.close(o.id), cut, how); const later = all(); if (z.d) { count.closed++; const x = differs(was, m.world()); if (x.length && P.log.length === acts0) say('CLOSING changes the world', x); }
        for (const t of [...tokens.keys()]) { if (named.has(t) || tokens.get(t).deed !== undefined) tokens.get(t).free = true; if (where(t, later).length || P.dropped.has(t) || m.harmed.has(t)) continue; const r1 = tokens.get(t); if (where(t, now).length && !named.has(t) && r1.deed === undefined && !r1.free && !P.faded.has(t)) { say('CLOSED, and what went was not named', { t, r1, where: where(t, now), k: k.map((y) => [y.sort, y.place]) }); break; } P.dropped.add(t); } }
      else continue;
      m.running = null; times = []; if (z.cut) count.cut++; for (const x of list) { const d = m.deed().open(x.id); x.state = d.phase; } log.push(`${told}: ${z.cut ? `cut off (${how}, after ${cut} steps)` : z.error ? z.error.message : z.d.phase + (z.d.stuck ? ', stuck: ' + z.d.stuck.why : '')}`);
      if (z.cut) for (const t of tokens.keys()) if (tokens.get(t).deed !== undefined && !where(t, all()).length) P.dropped.add(t); if (z.d && z.d.phase !== 'stands') for (const [t, r1] of tokens) if (r1.deed !== undefined && !where(t, all()).length) P.dropped.add(t);
      /* taken apart: its places are as before it, where neither the person nor another deed was */
      if (/back|goOn/.test(told) && z.d && z.d.phase === 'apart') { count.back++; const x = list.find((y) => y.id === z.d.id), i = list.indexOf(x), touched = [...P.log.slice(x.from).flatMap((l) => (l.what === 'delete' || l.what === 'rename' ? [l.at, l.to, ...x.alter] : [l.at])).filter(Boolean), ...list.slice(i + 1).flatMap((y) => (['stands', 'closed'].includes(y.state) ? y.alter : []))], now = m.world(); if (!x.free) { const l = differs(x.was, now).filter((t) => { const p = t.replace(/^\w+ /, '').replace(/: .*$/, ''); return x.alter.some((a) => inn(p, a)) && !touched.some((a) => inn(p, a) || inn(a, p)); }); if (l.length && !(z.d.end.other.length && people)) say('TAKEN APART, and not as before', { l, end: z.d.end }); } }
      if (!wrong) await safe(told);
    }
  }
  for (let s = from; Date.now() < until && !bad.length; s++) await round(s, s % 3 > 0);
  good += count.back + count.closed + count.refused; Object.assign(numbers, { nested: count.deeds, nestedCuts: count.cut, nestedBack: count.back, nestedClosed: count.closed, nestedRefused: count.refused }); console.log(`${count.deeds} deeds in the same places, nested in time: ${count.cut} times cut off, ${count.back} times taken apart, ${count.refused} times refused, ${count.closed} times closed; a person did ${count.acts} things in between, and nothing was lost or went without being named`);
}

(async () => {
  const parts = { cases, alone, moments, nested }; for (const [k, f] of Object.entries(parts)) { if ((ONLY && ONLY !== k) || bad.length) continue; await f(SEED * 1000000 + (+process.env.FROM || 0), Date.now() + TIME); }
  if (process.env.KEEP && !bad.length && !ONLY) { const fs = require('fs'), d = path.join(__dirname, '..', 'results'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'third.json'), JSON.stringify({ day: new Date().toLocaleDateString('sv'), checks: good, seed: SEED, seconds: Math.round((Date.now() - BEGAN) / 1000), ...numbers }, null, 1) + '\n'); }
  console.log(bad.length ? `${bad.length} FAILED:\n${ONLY === 'cases' || bad[0].startsWith('cases') ? bad.map((t) => t.slice(0, 400)).join('\n') : bad[0]}` : `${good} checks, all held`); process.exit(bad.length ? 1 : 0);
})();
