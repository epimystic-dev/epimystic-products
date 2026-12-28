/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Abide: every moment of a folder, kept whole.
 *
 *   piece     a stretch of a file. The content itself says where it ends, so after an insertion the next cuts fall where they
 *             fell before. Each different piece is kept once. Its name is its mark: the first 20 bytes of its SHA-256
 *   list      a folder written down, one line for each thing in it. A list is cut into pieces like any file, so a folder in
 *             which nothing changed takes no new room, and one change in a large folder takes one small piece
 *   moment    a small record that names the list of the whole folder. Everything below is reached through marks, so a change
 *             anywhere would change the mark of the moment
 *   bundle    a file of the store in which pieces lie together, condensed. Its name is the mark of all its bytes
 *
 * How a moment is there completely or not at all. New pieces go into new files, and each is pressed to the disk before it gets
 * its name. Nothing that is there is touched. The last step gives the record of the moment its name, and only with that step
 * the moment exists. If the computer goes dark before, what was written belongs to nobody and is taken away later. Letting go
 * runs the other way: first the record goes, then the pieces that no other moment names. Nothing leaves its place before what
 * stands in for it was written and read again. tests/power.js cuts the power after every single thing done to the disk.
 *
 * Nothing is imported. DESIGN.md tells how it was formed.
 */
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto');

const WIN = process.platform === 'win32', FORM = 1, NAME = 40;                       // a mark is written with 40 signs
const key = (p) => (WIN ? p.toLowerCase() : p), slash = (p) => p.split(path.sep).join('/');
const mark = (b) => crypto.hash('sha256', b, 'hex').slice(0, NAME);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const there = (p) => { try { return fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
const within = (p, dir) => { const end = (x) => key(x.endsWith(path.sep) ? x : x + path.sep); return end(p).startsWith(end(dir)); };
function when(t) {
  const d = new Date(t), two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}`;
}

/* What can be set from outside, for the tests and the measurements only. */
const knobs = { text: 13, lists: 12, soft: 1 << 20, dense: 16 << 20, rested: 4 << 20, level: 6, deep: 17, pause: 40, patience: 15, note: 100, window: 4 << 20, open: 64e6, shelf: 4000, trust: 2.5e8 };
class Lost extends Error {
  constructor(name) { super('Something in the store is damaged here. Check the store, and then mend it.'); this.lost = name; }
}

/* ---- the disk ------------------------------------------------------------------------------------------- */

/* For the tests: after so many steps the program is killed. The disk made of memory throws cut.off instead. */
const cut = { at: +process.env.ABIDE_BREAK || 0, off: Symbol('the power went off') }; let steps = 0;
const step = () => { if (cut.at && ++steps === cut.at) process.kill(process.pid, 'SIGKILL'); };
const press = (h) => fs.fsyncSync(h);                                                // what was written goes to the disk itself

/* Windows lets no one rename or delete a file for a moment while a virus scanner or an indexer looks at it. That passes. */
const BUSY = ['EPERM', 'EBUSY', 'EACCES'];
function patient(f, tries = 8) {
  for (let i = 0; ; i++) try { return f(); } catch (e) { if (i >= tries || !BUSY.includes(e.code)) throw e; sleep(knobs.patience * 2 ** i); }
}
const move = (a, b) => patient(() => fs.renameSync(a, b));
const drop = (f) => { patient(() => { try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; } }); step(); };
const pour = (h, b) => { for (let at = 0; at < b.length;) at += fs.writeSync(h, b, at, b.length - at); };

/* When the disk of the store refuses something, that ends the work, and it is said. It is never taken for a fault of the file that
   is being read at this moment: else a moment would be kept whose pieces were never written. */
const ENDS = { keep: 'This moment was not kept. All others are as they were.', check: 'The check is not finished.', mend: 'The mending is not finished.' }, unfinished = (what) => ENDS[what] || 'What was being done is not finished. All other moments are as they were.';
const refused = (e, what) => (e === cut.off || !e.code ? e : Object.assign(new Error(`${e.code === 'ENOSPC' ? 'The disk of the store is full.' : `The store could not be read or written (${e.code}).`} ${unfinished(what)}`), { refused: e.code }));
const own = (what, f) => { try { return f(); } catch (e) { throw refused(e, what); } };

/* A file in the store is either not there or there completely. first is done just before it gets its name: were something put aside
   earlier for it, a full disk would leave neither the one nor the other. */
function lay(file, parts, first) {
  const t = `${file}.new`, h = fs.openSync(t, 'w'); let open = true; step();
  try {
    for (const b of parts) { pour(h, b); step(); }
    press(h); fs.closeSync(h); open = false; step(); const was = there(file); if (was && !(was.mode & 0o200)) fs.chmodSync(file, 0o666);      // a copy of a store may have become read-only
    first?.(); move(t, file);
  } catch (e) {
    if (open) fs.closeSync(h);
    if (e !== cut.off) try { fs.unlinkSync(t); } catch { /* the next work takes it away */ }
    throw e;
  }
  if (!WIN) { const d = fs.openSync(path.dirname(file), 'r'); try { press(d); } finally { fs.closeSync(d); } }
  step();
}

/* The notes of the store carry their mark in their first line. Those that grow with the folder are condensed. Reading gives
   undefined if there is no such note, and null if it is damaged. A note is written over a note only: anything else in its place is put aside. */
function note(S, name, v, small) {
  const file = S.at(name), j = Buffer.from(JSON.stringify(v)), b = small ? condense(j, 3) : j; lay(file, [Buffer.from(mark(b) + '\n'), b], () => { if (there(file) && !readNote(patient(() => fs.readFileSync(file)), small)) aside(S, file); });
}
function readNote(b, small) {
  const j = b.subarray(NAME + 1); if (b.toString('latin1', 0, NAME + 1) !== mark(j) + '\n') return null;
  try { return JSON.parse(small ? zlib.zstdDecompressSync(j) : j); } catch { return null; }      // another note lies in its place
}
function noted(file, small, must) {
  let b; try { b = patient(() => fs.readFileSync(file)); } catch (e) { if (e === cut.off || (must && e.code !== 'ENOENT')) throw e; return e.code === 'ENOENT' ? undefined : null; }
  return readNote(b, small);
}
/* A helper that cannot be written is no harm. */
const helper = (f) => { try { f(); } catch (e) { if (e === cut.off) throw e; } };

/* ---- cutting ----------------------------------------------------------------------------------------------- */

/* A number runs along the file and holds only the last 32 bytes. Where its first bits are all zero, a piece ends. So the
   content decides, and not the place: whatever is inserted or taken away, the same words are cut in the same places again.
   At first the end is hard to reach and later easy, so the pieces come out alike in size. */
const GEAR = Int32Array.from({ length: 256 }, (_, i) => parseInt(mark(`abide ${i}`).slice(0, 8), 16) | 0);
const GRAIN = (bits) => ({ min: 2 ** (bits - 2), mid: 2 ** bits, max: 2 ** (bits + 3), hard: 31 - bits, easy: 33 - bits });
function edge(b, from, to, g) {
  const end = Math.min(to, from + g.max), mid = Math.min(end, from + g.mid); let i = from + g.min, h = 0; if (i >= end) return end;
  for (let j = i - 32; j < i; j++) h = (h << 1) + GEAR[b[j]] | 0;
  for (; i < mid; i++) { h = (h << 1) + GEAR[b[i]] | 0; if (h >>> g.hard === 0) return i + 1; }
  for (; i < end; i++) { h = (h << 1) + GEAR[b[i]] | 0; if (h >>> g.easy === 0) return i + 1; }
  return end;
}
function pieces(b, bits, each) {
  const g = GRAIN(bits); for (let s = 0; s < b.length;) { const e = edge(b, s, b.length, g); each(b.subarray(s, e)); s = e; }
}
const condense = (b, level) => zlib.zstdCompressSync(b, { pledgedSrcSize: b.length, params: { [zlib.constants.ZSTD_c_compressionLevel]: level } });

/* Pictures, films and archives are dense: nothing in them can be condensed, and they share whole files or nothing. They get large
   pieces. Everything else gets small ones, larger only in very large files, so that the names of the pieces stay few. */
function grain(h, size) {
  if (size > 65536) {
    const probe = Buffer.alloc(49152);
    for (let i = 0; i < 3; i++) fs.readSync(h, probe, i * 16384, 16384, Math.floor((size - 16384) * i / 2));
    if (condense(probe, 1).length > probe.length * .92) return 20;
  }
  return size < 2 ** 23 ? knobs.text : size < 2 ** 27 ? 15 : size < 2 ** 31 ? 17 : 19;
}

/* ---- the store -------------------------------------------------------------------------------------------------- */

const READ_ME = `This folder is a store of Epimystic Abide. It holds moments of one or more folders: how each was when it was kept.
Please do not change, rename or delete anything in it by hand. Abide lets moments go for you.
You may copy the whole folder to another disk. The copy is a store too.
If there is a folder damaged\\ in it: mending puts there what it could not read. When everything is whole, you may delete that folder.

If Abide is not at hand, everything can be read with this description (form 1).

A MARK is the first 20 bytes of the SHA-256 of some bytes, written with 40 signs, 0 to 9 and a to f.

moments\\   One file for each moment, one line of JSON. The 40 signs before .json in its name are the mark of its bytes.
           "root" is the content of the list of the whole folder: [depth, names]. "n" is the number of the moment, "word" what a
           person wrote for it, "left" what was left out. The same line lies once more among the lists.
names      Marks of pieces, one after the other, 40 signs each. With depth 0 the pieces, put together in this order, are the
           content. With depth 1 or more each piece is a row of marks, 20 bytes each, with a depth that is one less.
a list     A folder written down, one line of JSON for each thing in it:
           ["f", name, size, time, rights, depth, names]   a file. "m" in place of "f": it was being written meanwhile
           ["d", name, files, bytes, depth, names]         a folder. Its content is again a list
           ["l", name, where it leads, kind]               a link, of the kind file, dir or junction, as Windows calls them
           ["x", name, why]                                something that could not be read, and the error
           time: thousandths of a second since 1970, UTC. rights: the last three signs of the octal mode, 444 is read-only.
pieces\\    Bundles. Each is one file, and its name is the mark of all its bytes. All numbers have the lowest byte first.
           6 bytes ABIDE1 | 1 byte: 0 the body is as it is, 1 it is condensed with Zstandard | 1 byte: 1 if it holds lists |
           1 byte: 1 if it has rested | 3 bytes 0 | 4 bytes: number of pieces | 4 bytes: length of the body in this file |
           for each piece 4 bytes: its length, and 20 bytes: its mark | 20 bytes: the mark of everything so far |
           the body: all pieces, one after the other. A file ending in .again is the same bundle once more, to be safe.
gone.json  Number and time of the moments that were let go. abide.json, checked.json, list and quick\\ only help Abide. The first
           line of each is the mark of the rest. The last two can be deleted at any time and are made anew.
`;
/* The mark of an older description. The form is the same, only more is explained now. */
const READ_ME_WAS = ['73f58005766aba96826b8b469af142e94851b6bf'];
const NOTES = ['abide.json', 'gone.json', 'checked.json', 'list'], OWN = [...NOTES, 'READ ME.txt', 'lock', 'pieces', 'moments', 'quick', 'damaged'];
function isStore(dir) {
  const has = (n) => there(path.join(dir, n));
  /* if one of the two is missing, because a copy is not complete, its own note must say that it is a store */
  try { const n = ['pieces', 'moments'].filter((x) => has(x)?.isDirectory()).length; return n > 1 ? ['READ ME.txt', 'quick', ...NOTES].some((x) => has(x)) : n > 0 && !!noted(path.join(dir, 'abide.json'))?.abide; } catch (e) { if (e === cut.off) throw e; return false; }
}

/* What Abide itself leaves behind when it is cut off, and nothing else that ends like it. */
const UNFINISHED = /^(?:pieces.[0-9a-f]{40}\.(?:pieces|lists|lists\.again)|moments.* [0-9a-f]{40}\.json|quick.[0-9a-f]{16}|lock (?:next|[0-9a-f]{16})|READ ME\.txt|(?:abide|gone|checked)\.json|list)\.new$/;
/* Does it hold anything that is not of a store? */
const foreign = (dir) => fs.readdirSync(dir).some((n) => !OWN.includes(n.replace(/\.new$/, '')));
const signIt = (S) => note(S, 'abide.json', { abide: FORM, id: crypto.randomBytes(8).toString('hex'), made: Date.now() });
function open(dir, { make = false } = {}) {
  dir = path.resolve(dir);
  const S = {
    dir, at: (...p) => path.join(dir, ...p),
    bundles: new Map(), rows: [], where: new Map(), twice: new Map(),                 // where each piece lies, see add
    moments: new Map(), broken: [], listed: null,                                     // the records, by the names of their files
    held: new Map(),                                                                  // pieces that are not on the disk yet
    raw: new Map(), rawSize: 0, lists: new Map(), sure: new Map(), shut: new Set(),   // what was read lately, and which files another program held shut
    loose: false,                                                                     // something may be left over
  };
  if (!isStore(dir)) {
    if (!make) throw new Error(`There is no store at ${dir}. If it lies on another disk, connect that disk first.`);
    if (there(dir) && foreign(dir)) throw new Error(`${dir} holds other things. A store needs a folder of its own.`);
    try { for (const n of ['pieces', 'moments', 'quick']) fs.mkdirSync(S.at(n), { recursive: true }); } catch (e) { if (e === cut.off) throw e; throw new Error(`The store cannot be made at ${dir}: ${e.code}`); }
  }
  /* a second program may be making the same store at this moment. Then it is enough that the file is there */
  const text = S.at('READ ME.txt'), begin = (f, write) => { if (!there(f)) try { write(); } catch (e) { if (e === cut.off || !there(f)) throw e; } };
  if (make) { begin(text, () => lay(text, [Buffer.from(READ_ME)])); begin(S.at('abide.json'), () => signIt(S)); helper(() => { if (READ_ME_WAS.includes(mark(fs.readFileSync(text)))) lay(text, [Buffer.from(READ_ME)]); }); }
  const sign = noted(S.at('abide.json')); if (sign?.abide && sign.abide !== FORM) throw new Error(`This store was made by another form of Abide (${sign.abide}).`);
  return refresh(S);
}

/* The head of a bundle says what lies in it and where. It carries its own mark, so that a damaged one is not believed. */
function headOf(b) {
  if (b.length < 40 || b.toString('latin1', 0, 6) !== 'ABIDE1') return null;
  const n = b.readUInt32LE(12), end = 20 + 24 * n;
  if (b.length < end + 20 || mark(b.subarray(0, end)) !== b.toString('hex', end, end + 20)) return null;
  const h = { how: b[6], list: b[7] === 1, rested: b[8] === 1, n, start: end + 20, marks: [], at: [], len: [], raw: 0, head: b.subarray(0, end + 20) };
  h.file = h.start + b.readUInt32LE(16);
  for (let p = 20; p < end; p += 24) { const l = b.readUInt32LE(p); h.len.push(l); h.at.push(h.raw); h.raw += l; h.marks.push(b.toString('hex', p + 4, p + 24)); }
  return h;
}
function readHead(file) {
  let h; try { h = patient(() => fs.openSync(file, 'r'), 3); } catch (e) { if (e === cut.off) throw e; return null; }
  try {
    let b = Buffer.alloc(16384), n = fs.readSync(h, b, 0, b.length, 0); const need = n < 20 ? 0 : 40 + 24 * b.readUInt32LE(12);
    if (need > n && need <= fs.fstatSync(h).size) { b = Buffer.alloc(need); n = fs.readSync(h, b, 0, need, 0); }
    return headOf(b.subarray(0, n));
  } catch (e) { if (e === cut.off) throw e; return null; } finally { fs.closeSync(h); }
}

/* where: the mark of a piece leads to its place, a bundle and a number in it. Now and then a piece lies in two bundles, after
   work that was cut off. Then twice knows the others. */
const ROW = 2 ** 20;
/* proven: the head is known to belong to this name. One that was only read from the file may belong to something else that lies there. */
function add(S, name, ends, h, proven = false) {
  const b = Object.assign(h, { name, ends, proven, row: S.rows.length }); S.rows.push(b); S.bundles.set(name, b);
  b.marks.forEach((m, i) => { const at = b.row * ROW + i; if (S.where.has(m)) S.twice.set(m, [...(S.twice.get(m) || []), at]); else S.where.set(m, at); });
}
function forget(S, b) {
  if (S.bundles.get(b.name) !== b) return;                                              // it was forgotten before, and another one may have its name by now
  S.bundles.delete(b.name); S.rows[b.row] = null; for (const e of b.ends) unopen(S, b.name + e);
  b.marks.forEach((m, i) => {
    const at = b.row * ROW + i, others = [S.where.get(m), ...(S.twice.get(m) || [])].filter((x) => x !== undefined && x !== at);
    S.twice.delete(m); if (others.length) S.where.set(m, others[0]); else S.where.delete(m); if (others.length > 1) S.twice.set(m, others.slice(1));
  });
}
function places(S, m) {
  const a = S.where.get(m); return a === undefined ? [] : [a, ...(S.twice.get(m) || [])].map((x) => [S.rows[Math.floor(x / ROW)], x % ROW]);
}

/* Looks which bundles and moments there are now. Another program may have worked in the store in the meantime. */
function refresh(S) {
  /* one of the two may be missing. That is believed only if the folder above, read now, does not have it: what could not be read once is not empty */
  const lacks = (d) => { try { return !fs.readdirSync(S.dir).includes(d) && isStore(S.dir); } catch (e) { if (e === cut.off) throw e; return false; } };
  const within = (d) => { try { return fs.readdirSync(S.at(d)); } catch (e) { if (e === cut.off) throw e; if (e.code === 'ENOENT' && lacks(d)) return []; throw new Error(`The store at ${S.dir} cannot be read (${e.code}). Is its disk still there?`); } };
  S.listed ||= noted(S.at('list'), true) || {}; S.broken = []; const known = S.listed, now = new Map(); let news = false;
  for (const f of within('pieces')) {
    const m = /^([0-9a-f]{40})(\.pieces|\.lists|\.lists\.again)$/.exec(f); if (m) now.set(m[1], [...(now.get(m[1]) || []), m[2]].sort());
  }
  for (const b of [...S.bundles.values()]) if (!now.has(b.name)) { forget(S, b); news = true; }
  for (const [name, ends] of now) {
    const b = S.bundles.get(name); if (b) { b.ends = ends; continue; }
    let h = known.bundles?.[name] ? headOf(Buffer.from(known.bundles[name], 'base64')) : null; const proven = !!h;
    /* if the two copies of a list disagree, the one that fits the name is believed */
    if (!h) { const l = ends.map((e) => [S.at('pieces', name + e), readHead(S.at('pieces', name + e))]).filter((x) => x[1]); h = (l.length > 1 && !l[0][1].head.equals(l[1][1].head) && l.find((x) => fits(x[0], name)) || l[0])?.[1]; }
    if (h) { add(S, name, ends, h, proven); news = true; } else S.broken.push(name + ends[0]);
  }
  const files = new Set(within('moments').filter((f) => f.endsWith('.json')));
  for (const f of [...S.moments.keys()]) if (!files.has(f)) S.moments.delete(f); const have = new Set([...S.moments.values()].map((m) => m.mark));
  for (const f of files) if (!S.moments.has(f) && !have.has(f.slice(-NAME - 5, -5))) { const m = readMoment(S, f, known.moments?.[f]); if (m) { S.moments.set(f, m); have.add(m.mark); } else S.broken.push(f); }
  if (news) S.sure.clear(); return S;
}
/* The record of a moment lies in its own small file and once more among the lists. One of the two is enough. */
function readMoment(S, f, known) {
  const m = f.slice(-NAME - 5, -5); let b = known ? Buffer.from(known) : null;
  try { b ||= patient(() => fs.readFileSync(S.at('moments', f)), 3); } catch (e) { if (e === cut.off) throw e; }
  try { if (!b || mark(b) !== m) b = piece(S, m, true); return { ...JSON.parse(b), mark: m, file: f, text: b.toString() }; } catch (e) { if (e === cut.off) throw e; return null; }
}
/* What was found out while opening is noted when it has become much, so that the next opening is quick, and when the note still has a
   moment that was let go. As long as something cannot be read, the old note stays: the head of a damaged bundle may stand nowhere else. */
function remember(S) {
  if (S.broken.length) return;
  const k = S.listed || {}, news = [...S.bundles.keys()].filter((n) => !k.bundles?.[n]).length + [...S.moments.keys()].filter((f) => !k.moments?.[f]).length;
  if (news < knobs.note && Object.keys(k.moments || {}).every((f) => S.moments.has(f))) return;
  for (const b of S.bundles.values()) b.proven ||= b.ends.some((e) => { const f = S.at('pieces', b.name + e); return fits(f, b.name) && readHead(f)?.head.equals(b.head); });
  S.listed = { bundles: Object.fromEntries([...S.bundles].filter(([, b]) => b.proven).map(([n, b]) => [n, b.head.toString('base64')])), moments: Object.fromEntries([...S.moments].map(([f, m]) => [f, m.text])) };
  helper(() => note(S, 'list', S.listed, true));
}

/* ---- reading ------------------------------------------------------------------------------------------------------- */

function unfold(b, file) {
  const body = file.subarray(b.start, b.file);
  try { const r = b.how ? zlib.zstdDecompressSync(body, { maxOutputLength: b.raw }) : body; return r.length === b.raw ? r : null; } catch { return null; }
}
/* The pieces of a bundle as they are. The last few stay open, because the next piece mostly lies beside this one. */
function raw(S, b, end) {
  const id = b.name + end; let r = S.raw.get(id); if (r) { S.raw.delete(id); S.raw.set(id, r); return r; }
  /* what another program holds shut for a moment is not damaged. It is waited for, but only once */
  try { r = unfold(b, patient(() => fs.readFileSync(S.at('pieces', id)), S.shut.has(id) ? 0 : 8)); S.shut.delete(id); } catch (e) { if (e === cut.off) throw e; if (BUSY.includes(e.code)) S.shut.add(id); }
  if (!r) return null; S.raw.set(id, r); S.rawSize += r.length;
  for (const old of S.raw.keys()) { if (S.rawSize <= knobs.open || S.raw.size < 2) break; unopen(S, old); } return r;
}
function unopen(S, id) { const r = S.raw.get(id); if (r) { S.raw.delete(id); S.rawSize -= r.length; } }

const sound = (S, b, i) => b.ends.some((e) => { const r = raw(S, b, e); return r && mark(r.subarray(b.at[i], b.at[i] + b.len[i])) === b.marks[i]; });
/* A piece is given out only if it is what its name says. If one place is damaged, the next is asked. */
function piece(S, m, again) {
  const held = S.held.get(m); if (held) return held; const all = places(S, m);
  for (const [b, i] of all) for (const end of b.ends) { const d = raw(S, b, end)?.subarray(b.at[i], b.at[i] + b.len[i]); if (d && mark(d) === m) return d; }
  /* another program may just have put it into another bundle */
  if (!again && !S.held.size && all.every(([b]) => b.ends.every((e) => !there(S.at('pieces', b.name + e))))) { refresh(S); return piece(S, m, true); }
  throw new Lost(m);
}
function* flow(S, depth, names) {
  for (let i = 0; i < names.length; i += NAME) { const d = piece(S, names.slice(i, i + NAME)); if (depth) yield* flow(S, depth - 1, d.toString('hex')); else yield d; }
}
const whole = (S, depth, names) => Buffer.concat([...flow(S, depth, names)]);
/* The lines of a list. */
function entries(S, depth, names) {
  const id = depth + names; let l = S.lists.get(id); if (l) return l;
  const text = whole(S, depth, names).toString(); l = text ? text.split('\n').map((x) => JSON.parse(x)) : [];
  if (S.lists.size > knobs.shelf) S.lists.clear(); S.lists.set(id, l); return l;
}
const isFile = (e) => e[0] === 'f' || e[0] === 'm';
/* Is every piece that these names lead to known here? */
function complete(S, depth, names) {
  const id = depth + names; if (S.sure.has(id)) return S.sure.get(id); let ok = true;
  for (let i = 0; ok && i < names.length; i += NAME) {
    const m = names.slice(i, i + NAME); if (!S.where.has(m) && !S.held.has(m)) ok = false;
    else if (depth) try { ok = complete(S, depth - 1, piece(S, m).toString('hex')); } catch (e) { if (!(e instanceof Lost)) throw e; ok = false; }
  }
  S.sure.set(id, ok); return ok;
}

const momentsOf = (S, folder) => [...S.moments.values()].filter((m) => key(m.folder) === key(folder)).sort((a, b) => a.n - b.n || a.time - b.time);
function folders(S) {
  const o = new Map();
  for (const m of S.moments.values()) { const k = key(m.folder), f = o.get(k) || { count: 0, last: m }; f.count++; if (m.time >= f.last.time) { f.last = m; f.folder = m.folder; } o.set(k, f); }
  return [...o.values()].sort((a, b) => b.last.time - a.last.time);
}
/* What stood at a path in a moment: its line and its path as it was written then, or null. */
function trace(S, m, p) {
  let e = ['d', '', m.files, m.bytes, ...m.root]; const way = [];
  for (const part of p.split('/').filter(Boolean)) {
    if (e[0] !== 'd') return null; const l = entries(S, e[4], e[5]);
    e = l.find((x) => x[1] === part) || l.find((x) => key(x[1]) === key(part)); if (!e) return null; way.push(e[1]);
  }
  return [e, way.join('/')];
}
const locate = (S, m, p) => trace(S, m, p)?.[0] || null;

/* ---- working in the store ------------------------------------------------------------------------------------------------ */

/* Only one program changes a store at a time. If the one before was cut off, its lock is still there, and what it left over is
   taken away after this work. */
const mine = new Set();
function alive(o) {
  if (!o.pid) return false; if (o.host !== os.hostname()) return true; if (o.pid === process.pid) return mine.has(o.sign);
  if (o.since < Date.now() - os.uptime() * 1000 - 5000) return false;                   // it is older than the last start of the computer
  try { process.kill(o.pid, 0); } catch (e) { if (e.code === 'ESRCH') return false; }
  /* the number may belong to another program by now */
  if (WIN) try { return /node/i.test(require('child_process').execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tasklist.exe'), ['/FI', `PID eq ${o.pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })); } catch { /* then it is believed */ }
  return true;
}
const taken = (S, o) => Object.assign(new Error(`Another program is working in this store (${o.what}, since ${when(o.since)}${o.host === os.hostname() ? '' : `, on the computer ${o.host}`}). Wait until it has finished. If nothing is running, delete the file ${S.at('lock')}`), { busy: true });
function take(S, what) {
  const f = S.at('lock'), next = S.at('lock next.new'), sign = crypto.randomBytes(8).toString('hex'), me = Buffer.from(JSON.stringify({ pid: process.pid, host: os.hostname(), what, since: Date.now(), sign }));
  const have = () => { mine.add(sign); S.sign = sign; }, is = () => { try { return fs.readFileSync(f, 'latin1'); } catch (e) { if (e.code === 'ENOENT') return ''; throw e; } }; let blind = 0, shut = 0;
  for (;;) {
    let h = null, no = null; try { h = fs.openSync(f, 'wx'); } catch (e) { if (e.code !== 'EEXIST' && !BUSY.includes(e.code)) throw refused(e, what); no = e; }
    if (h !== null) {
      try { pour(h, me); } catch (e) { fs.closeSync(h); if (e !== cut.off) try { fs.unlinkSync(f); } catch { /* an empty lock counts as left over */ } throw refused(e, what); }
      fs.closeSync(h); have(); step(); return false;
    }
    let o, was = null; try { was = fs.readFileSync(f, 'latin1'); o = JSON.parse(was); } catch (e) {
      if (e === cut.off) throw e; const s = own(what, () => there(f));
      /* It was given back just now, or nothing at all may be written here, or a virus scanner holds it shut for a moment. That it
         cannot be read does not mean that nobody has it. */
      if (!s || was === null) { if (++shut > (s ? 300 : 50)) throw refused(s ? e : no, what); sleep(knobs.patience); continue; }
      if (++blind < 40 && Date.now() - s.mtimeMs < 1000) { sleep(20); continue; }     // it is just being written
      o = { pid: 0 };                                                                 // the power went off while it was being written
    }
    if (alive(o)) throw taken(S, o);
    /* The lock was left behind. It is replaced and not deleted: were it gone for an instant and the power with it, nobody would know
       that something is left over. Only one program at a time may do it, the one that could make the file beside it, and only as long
       as the lock is the one that was judged: another program may have it by now, and that one is alive. */
    let made = false; try {
      let g; try { g = fs.openSync(next, 'wx'); made = true; } catch (e) {
        if (e.code !== 'EEXIST') throw e; const s = there(next); let x = null; try { x = JSON.parse(fs.readFileSync(next)); } catch (y) { if (y === cut.off) throw y; }
        if (s && (x ? !alive(x) : Date.now() - s.mtimeMs > 1000)) drop(next); else if (++shut > 300) throw taken(S, x || { what: 'just beginning', since: s ? s.mtimeMs : Date.now(), host: os.hostname() }); sleep(knobs.patience); continue;        // that one was cut off too, or is just about to have it
      }
      try { pour(g, me); } finally { fs.closeSync(g); } step(); if (is() !== was) { drop(next); continue; } fs.renameSync(next, f);
    } catch (e) { if (e === cut.off) throw e; if (made) helper(() => drop(next)); if (!BUSY.includes(e.code) || ++shut > 50) throw refused(e, what); sleep(knobs.patience); continue; }
    step(); sleep(knobs.pause); try { if (JSON.parse(fs.readFileSync(f)).sign === sign) { have(); return true; } } catch (e) { if (e === cut.off) throw e; }
  }
}
/* Does the lock still belong to this work? Someone may have deleted it by hand, and another program may work here by now. Then
   nothing is finished and nothing is taken away any more. This is asked before every step that cannot be harmless. A virus scanner
   may hold the lock shut for a moment: that is waited for. */
function holds(S) { try { return JSON.parse(patient(() => fs.readFileSync(S.at('lock')))).sign === S.sign; } catch (e) { if (e === cut.off) throw e; return false; } }
const still = (S) => { if (!holds(S)) throw Object.assign(new Error('The lock of the store was taken away while Abide was working. What was being done is not finished. All other moments are as they were.'), { robbed: true }); };
const give = (S) => { if (holds(S)) drop(S.at('lock')); mine.delete(S.sign); };
function work(S, what, f) {
  const loose = take(S, what); let r;
  try { for (const n of ['pieces', 'moments', 'quick']) fs.mkdirSync(S.at(n), { recursive: true }); refresh(S); r = f(); } catch (e) {
    S.held.clear();
    /* What was written in vain is taken away at once. If that fails too, the lock stays and tells the next one to do it. */
    try { if (e !== cut.off && !e.robbed) { sweep(S); give(S); } } catch (x) { if (x === cut.off) throw x; } finally { mine.delete(S.sign); }
    throw refused(e, what);
  }
  /* It is done. If only the tidying up fails now, the lock stays, and the next one tidies up. */
  try { if (loose || S.loose) S.stopped = sweep(S).stopped; S.loose = false; remember(S); give(S); } catch (e) { mine.delete(S.sign); if (e === cut.off) throw e; } return r;
}
/* A store that was left in the middle of something is tidied up. hurt: something in it is damaged or missing, or it was the mending that
   was cut off. Then nobody may say that all is whole. */
function tidy(S) {
  if (!there(S.at('lock'))) return null; let o = null; try { o = JSON.parse(fs.readFileSync(S.at('lock'))); } catch (e) { if (e === cut.off) throw e; }
  if (o && alive(o)) return null; work(S, 'tidy up', () => { S.loose = true; }); return { hurt: !!S.stopped || o?.what === 'mend' };
}

const fits = (f, name) => { try { return mark(fs.readFileSync(f)) === name; } catch (e) { if (e === cut.off) throw e; return false; } };
/* What is damaged or lies in the wrong place is put aside and never deleted: what cannot be read now can perhaps be read later. */
const putAside = (S) => { try { return fs.readdirSync(S.at('damaged')).map((f) => S.at('damaged', f)); } catch (e) { if (e === cut.off) throw e; return []; } };
function aside(S, f) {
  still(S); fs.mkdirSync(S.at('damaged'), { recursive: true }); let t = Date.now(); const to = () => S.at('damaged', `${t} ${path.basename(f)}`); while (there(to())) t++; move(f, to()); step();
}

/* Writes a bundle, reads it again, and only then counts on it. Lists are written twice: they are small, and one damaged byte in a
   list would hide everything below it. If a file of this name is there already, it is this same bundle, damaged. If it is anything
   else, it may hold what lies nowhere else, and this very work may count on it: what can be read of it is laid anew, and then it is
   put aside. */
function bundle(S, items, { list = false, rested = false, level = knobs.level } = {}) {
  const all = Buffer.concat(items.map((x) => x[1])), z = condense(all, level), how = z.length < all.length ? 1 : 0, body = how ? z : all;
  const head = Buffer.alloc(40 + 24 * items.length), end = head.length - 20;
  head.write('ABIDE1', 'latin1'); head[6] = how; head[7] = list ? 1 : 0; head[8] = rested ? 1 : 0; head.writeUInt32LE(items.length, 12); head.writeUInt32LE(body.length, 16);
  items.forEach(([m, d], i) => { head.writeUInt32LE(d.length, 20 + 24 * i); head.write(m, 24 + 24 * i, 'hex'); }); head.write(mark(head.subarray(0, end)), end, 'hex');
  const name = crypto.createHash('sha256').update(head).update(body).digest('hex').slice(0, NAME), ends = list ? ['.lists', '.lists.again'] : ['.pieces'];
  const known = S.bundles.get(name);
  if (known && !known.head.equals(head)) { const l = known.marks.flatMap((m) => { try { return [[m, Buffer.from(piece(S, m))]]; } catch (e) { if (e instanceof Lost) return []; throw e; } }); forget(S, known); if (l.length) bundle(S, l, likeness(known)); }
  for (const e of ends) {
    const f = S.at('pieces', name + e); lay(f, [head, body], () => { if (!there(f)) return; let was = null; try { was = fs.readFileSync(f); } catch (x) { if (x === cut.off) throw x; } if (!was?.subarray(0, head.length).equals(head)) aside(S, f); });
    if (mark(patient(() => fs.readFileSync(f))) !== name) throw new Error('The disk does not hold what is written on it. Do not trust it any more.');
  }
  /* if two had exchanged their names, the one inside may have been laid by now */
  if (S.bundles.has(name)) S.bundles.get(name).ends = ends; else add(S, name, ends, headOf(head), true); return S.bundles.get(name);
}
/* A bundle that is written once more is condensed as strongly as it was. */
const likeness = (b) => ({ list: b.list, rested: b.rested, level: b.rested ? knobs.deep : b.how ? knobs.level : 1 });

/* ---- keeping ------------------------------------------------------------------------------------------------------------------ */

/* "src", "src/*.js", "**\/*.log": a name stands for itself and for everything in it. Without a stroke it is meant in every folder,
   and "./src" only in the uppermost. */
function match(p) {
  p = slash(p).replace(/\/+$/, ''); const top = /^\.?\//.test(p); p = p.replace(/^\.?\/+/, '');
  const part = (x) => (x === '**/' ? '(?:.*/)?' : x === '**' ? '.*' : x === '*' ? '[^/]*' : x === '?' ? '[^/]' : x.replace(/[.+^${}()|[\]\\]/g, '\\$&'));
  const r = new RegExp(`^${top || p.includes('/') ? '' : '(?:.*/)?'}${p.split(/(\*\*\/?|\*|\?)/).map(part).join('')}(?:/.*)?$`, WIN ? 'i' : ''); return (s) => r.test(s);
}

/* Someone may also name what is to be left out by its whole path. */
function tame(folder, p) {
  if (WIN ? !/^([a-z]:[\\/]|\\\\)/i.test(p) : !within(p, folder)) return p; const r = path.relative(folder, p);
  if (!r || r.startsWith('..') || path.isAbsolute(r)) throw new Error(`${p} does not lie in ${folder}, so it cannot be left out of it. Nothing was kept.`); return `./${slash(r)}`;
}

/* Up to eight names stand in the line itself. More of them become pieces of their own, and so on: nested as deep as it must be.
   Here too the content decides where a row of names ends. */
function weave(names, put) {
  let depth = 0;
  while (names.length > 8) {
    const rows = []; let row = [];
    for (const m of names) { row.push(m); if ((row.length > 15 && parseInt(m.slice(-2), 16) < 3) || row.length > 1023) { rows.push(row); row = []; } }
    if (row.length) rows.push(row); names = rows.map((x) => put('lists', Buffer.from(x.join(''), 'hex'))); depth++;
  }
  return [depth, names.join('')];
}

/* Reads one file and cuts it. If it changes meanwhile, it is read again; if it never stands still, that is said. */
const same = (a, b) => a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs;
function readFile(S, file, put) {
  for (let tries = 0; ; tries++) {
    const h = patient(() => fs.openSync(file, 'r'), S.wait || 3), names = []; let size = 0, before, after;
    try {
      before = fs.fstatSync(h); const g = GRAIN(grain(h, before.size));
      let buf = Buffer.allocUnsafe(Math.min(before.size + 1, 2 * g.max + knobs.window)), s = 0, n = 0, pos = 0, end = false;      // from s to n: read, and not cut yet
      while (!end || s < n) {
        while (!end && n - s < g.max) {
          if (s) { buf.copy(buf, 0, s, n); n -= s; s = 0; } if (n === buf.length) { const larger = Buffer.allocUnsafe(2 * n); buf.copy(larger, 0, 0, n); buf = larger; }
          const k = fs.readSync(h, buf, n, buf.length - n, pos); if (k) { n += k; pos += k; } else end = true;
        }
        if (s < n) { const e = edge(buf, s, n, g); names.push(put('pieces', buf.subarray(s, e), g.max > 2 ** 22)); size += e - s; s = e; }
      }
      after = fs.fstatSync(h);
    } finally { fs.closeSync(h); }
    const still = same(before, after) && size === after.size; if (tries) S.loose = true;
    if (!still && tries < 4) { sleep(20 * 2 ** tries); continue; }
    const [depth, all] = weave(names, put); return { size, depth, names: all, stat: after, moving: !still };
  }
}

/* Goes through a folder and writes it down as lists. put decides what happens to each piece. old knows the files that look
   untouched, so that they need not be read. lies says whether the pieces of such a file still lie in the store. */
function survey(S, folder, { out = [], old = {}, put, tell, lies = (depth, names) => complete(S, depth, names) }) {
  const began = Date.now(), went = new Set(), at = (d) => { try { return fs.statSync(d).mtimeMs; } catch (e) { if (e === cut.off) throw e; return 0; } }; let said = 0, sum, times, seen, known, got;
  const link = (f, name) => {
    const to = fs.readlinkSync(f), far = WIN && path.isAbsolute(to); let kind = far ? 'junction' : 'file';
    try { kind = fs.statSync(f).isDirectory() ? (far ? 'junction' : 'dir') : 'file'; } catch (e) { if (e === cut.off) throw e; /* it leads nowhere now */ }
    return ['l', name, to, kind];
  };
  const file = (f, name, r) => {
    const o = old[r], s = o && fs.lstatSync(f);                                         // a file that is not known is opened anyway
    const rests = o && o[0] === s.size && o[1] === s.mtimeMs && o[2] === s.ctimeMs && own('keep', () => lies(o[3], o[4]));
    const k = rests ? { size: s.size, depth: o[3], names: o[4], stat: s } : readFile(S, f, put), t = k.stat; if (!k.moving) known[r] = [k.size, t.mtimeMs, t.ctimeMs, k.depth, k.names];
    if (k.moving) sum.moving.push(r); else if (Math.max(t.mtimeMs, t.ctimeMs) < began - 3000) times[r] = [t.mtimeMs, t.ctimeMs];        // one that changed this very moment is read again next time
    return [k.moving ? 'm' : 'f', name, k.size, Math.round(t.mtimeMs), (t.mode & 0o777).toString(8), k.depth, k.names];
  };
  function walk(rel, dir) {
    const lines = [], late = []; let files = 0, bytes = 0, all; try { seen.push([dir, at(dir)]); all = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { if (e === cut.off || rel) throw e; throw new Error(`This folder cannot be read (${e.code}): ${folder}`); }
    all.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of all) {
      const r = rel + e.name, f = path.join(dir, e.name); if (out.filter((x) => x(r) && (x.hit = true)).length) { sum.left++; continue; }
      try {
        got.add(r); if (e.isSymbolicLink()) { lines.push(link(f, e.name)); sum.links++; }
        else if (e.isDirectory()) {
          if (isStore(f)) { sum.stores++; continue; }
          const w = walk(`${r}/`, f); lines.push(['d', e.name, w.files, w.bytes, ...w.root]); files += w.files; bytes += w.bytes; sum.folders++;
        } else if (e.isFile()) {
          const l = file(f, e.name, r); lines.push(l); files++; bytes += l[2]; sum.files++; sum.bytes += l[2];
          if (tell && Date.now() - said > 150) { said = Date.now(); tell({ files: sum.files, bytes: sum.bytes, doing: r }); }
        }
      } catch (x) {
        if (x === cut.off || !x.code) throw x;                                         // that was not the fault of this file
        if (x.code === 'ENOENT') { got.delete(r); late.push([lines.push(null) - 1, e.name, r]); } else { lines.push(['x', e.name, x.code]); sum.unread.push(r); }
      }
    }
    /* Is it gone again, or is it there all the same, only under a name that cannot be opened? */
    if (late.length) { let now = new Set(); try { now = new Set(fs.readdirSync(dir)); } catch (e) { if (e === cut.off) throw e; } for (const [i, n, r] of late) if (now.has(n)) { lines[i] = ['x', n, 'ENOENT']; sum.unread.push(r); got.add(r); } else went.add(r); }
    const names = []; pieces(Buffer.from(lines.filter(Boolean).map((l) => JSON.stringify(l)).join('\n')), knobs.lists, (d) => names.push(put('lists', d)));
    return { files, bytes, root: weave(names, put) };
  }
  /* A file that was moved meanwhile, from a place not yet seen to one that was seen already, would be in neither. So if anything was
     put into a folder or taken out of it, all is gone through once more. What was read is known then, and only what is new is read. */
  for (let round = 1; ; round++) {
    sum = { files: 0, folders: 0, links: 0, bytes: 0, unread: [], vanished: [], moving: [], left: 0, stores: 0, restless: false }; times = Object.create(null); seen = []; known = Object.create(null); got = new Set(); S.sure.clear();
    const { root } = walk('', folder); if (!there(folder)) throw new Error(`The folder went away while it was being read: ${folder}. Was its disk taken out?`);
    sum.vanished = [...went].filter((p) => !got.has(p));
    sum.restless = seen.some(([d, t]) => at(d) !== t); if (!sum.restless || round > 3) return { root, sum, times, began }; old = known; S.loose = true;
  }
}

/* Which files look untouched since the last moment: the same size and the same two times. The times are noted here, everything
   else stands in the last moment itself. */
const quickName = (folder) => path.join('quick', mark(key(folder)).slice(0, 16)), quickFile = (S, folder) => S.at(quickName(folder)), quickly = (S, folder, m, w) => helper(() => note(S, quickName(folder), { mark: m.mark, n: m.n, times: w.times }, true));
function untouched(S, folder, m) {
  const q = m && noted(quickFile(S, folder), true), old = Object.create(null); if (!q || q.mark !== m.mark) return old;
  const go = (at, depth, names) => {
    for (const e of entries(S, depth, names)) { const p = at + e[1]; if (e[0] === 'd') go(`${p}/`, e[4], e[5]); else if (e[0] === 'f' && Object.hasOwn(q.times, p)) old[p] = [e[2], ...q.times[p], e[5], e[6]]; }
  };
  try { go('', ...m.root); } catch (e) { if (!(e instanceof Lost)) throw e; } return old;
}
/* What looks untouched is not read again. But the new moment hangs on its old pieces, and it must not be called kept if they are
   damaged. So the bundles in which they lie are read, all of them if they are not too many, and otherwise a part that chance
   decides. Of the others only the length is looked at. A file whose pieces are not sound counts as unknown: it is read and laid anew. */
function prove(S, old) {
  const its = new Set(), bad = new Set(), leaves = (depth, names, f) => { let ok = true; for (let i = 0; ok && i < names.length; i += NAME) { const m = names.slice(i, i + NAME); ok = depth ? leaves(depth - 1, piece(S, m).toString('hex'), f) : f(m); } return ok; };
  for (const o of Object.values(old)) try { leaves(o[3], o[4], (m) => { for (const [b] of places(S, m)) its.add(b); return true; }); } catch (e) { if (!(e instanceof Lost)) throw e; }
  const share = knobs.trust / heavy([...its]); for (const b of its) if (!b.ends.some((e) => { const f = S.at('pieces', b.name + e); try { return Math.random() < share ? mark(fs.readFileSync(f)) === b.name : fs.statSync(f).size === b.file; } catch (x) { if (x === cut.off) throw x; return false; } })) bad.add(b);
  return (depth, names) => complete(S, depth, names) && (!bad.size || leaves(depth, names, (m) => S.held.has(m) || places(S, m).some(([b]) => !bad.has(b))));
}
const gone = (S, must) => noted(S.at('gone.json'), false, must) || {};

const title = (folder) => [...path.basename(folder).replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '')].slice(0, 40).join('').trim() || 'drive', called = (m, name) => `${title(m.folder)} ${String(m.n).padStart(4, '0')} ${when(m.time)} ${name}.json`;
/* Was this moment let go? With those that were only noted as missing a fourth word stands, and their mark: nobody let them go. */
const went = (G, m) => (G[key(m.folder)] || []).some((x) => x[0] === m.n && x[1] === m.time && !x[3]);
/* The record of a moment also lies among the lists. If its small file is not there although nobody let the moment go, the moment is
   not gone: a hand, a virus scanner or a cloud took the file away, or a keeping was cut off just before its last step. blind gets the
   lists that cannot be read: nobody knows whether such a record stands in them. */
function strays(S, blind = new Set()) {
  const have = new Set([...S.moments.values()].map((m) => m.mark)), G = gone(S), out = [];
  for (const b of S.bundles.values()) if (b.list) for (const k of b.marks) {
    if (have.has(k)) continue; let d; try { d = piece(S, k, true); } catch (e) { if (!(e instanceof Lost)) throw e; blind.add(`${b.name}.lists`); continue; }
    if (d.toString('latin1', 0, 10) !== '{"abide":1') continue; const text = d.toString(), m = JSON.parse(text); have.add(k);
    if (!went(G, m)) out.push({ ...m, mark: k, file: called(m, k), text });
  }
  return out.sort((a, b) => a.time - b.time);
}
/* Each record names the one before it, and the note of the last keeping names the newest. One that nobody let go and that stands nowhere
   any more was lost. */
function lostOnes(S) {
  const G = noted(S.at('gone.json')), have = new Set([...S.moments.values(), ...S.broken.map((f) => ({ mark: f.slice(-NAME - 5, -5) }))].map((m) => m.mark)), out = []; if (G === null) return out;      // nobody knows any more what was let go
  const see = (folder, b) => { if (!b?.mark || !b.n || have.has(b.mark) || (G?.[key(folder)] || []).some((x) => x[0] === b.n && (!b.time || x[1] === b.time))) return; have.add(b.mark); out.push({ n: b.n, time: b.time, mark: b.mark, folder }); };
  for (const m of S.moments.values()) see(m.folder, m.before); for (const f of folders(S)) see(f.folder, noted(quickFile(S, f.folder), true)); return out;
}
/* The number of a moment is never given again. So it is looked for wherever one stands: in the records, in the note of what was let
   go, in the note of the last keeping, and in the names of records that nobody can read any more. */
function unused(S, folder, last) {
  const t = title(folder), l = [last?.n || 0, noted(quickFile(S, folder), true)?.n || 0, ...(gone(S, true)[key(folder)] || []).map((x) => x[0])];
  for (const f of [...S.broken, ...putAside(S).map((x) => path.basename(x))]) { const m = / (\d{4,}) \d{4}-\d\d-\d\d \d\d\.\d\d [0-9a-f]{40}\.json$/.exec(f); if (m && [f, f.replace(/^\d+ /, '')].some((x) => x.startsWith(`${t} ${m[1]} `))) l.push(+m[1]); }
  return Math.max(...l) + 1;
}

/* Keeps the folder as it is now. dry: only finds out what a keeping would find, and writes nothing. */
function keep(S, folder, { word = '', leave = null, all = false, dry = false, tell = null } = {}) {
  folder = path.resolve(folder); word = String(word || '').trim().slice(0, 200); let is = null; try { is = fs.statSync(folder); } catch { /* said below */ }
  if (!is || !is.isDirectory()) throw new Error(`There is no such folder: ${folder}`);
  if (isStore(folder) || within(folder, S.dir)) throw new Error('This is a store of Abide itself. Choose the folder that you work in.');
  const now = () => {
    /* The note of the last keeping knows a moment whose record is not there. Without that note it may stand among the lists. If it stands
       nowhere, the new moment names it as the one before it, or nobody would know of it any more */
    let newest = null; if (!dry) {
      const q = noted(quickFile(S, folder), true), has = () => [...S.moments.values()].some((m) => m.mark === q?.mark); if (!q || (q.mark && !has())) recall(S);
      if (q?.mark && q.n && !has() && !(gone(S)[key(folder)] || []).some((x) => x[0] === q.n)) newest = { n: q.n, mark: q.mark };
    }
    const last = momentsOf(S, folder).at(-1) || null, left = leave ? leave.map((p) => tame(folder, p)) : last?.left || [], out = left.map(match), old = all ? {} : untouched(S, folder, last), fresh = { pieces: 0, bytes: 0 };
    /* New pieces are gathered in three boxes. A full box becomes a bundle. Lists wait until the end. */
    const box = { soft: [], dense: [], lists: [] }, size = { soft: 0, dense: 0, lists: 0 }, known = new Set();
    const flush = (k) => {
      const items = box[k]; box[k] = []; size[k] = 0;
      while (items.length) {
        let n = 0, j = 0; while (j < items.length && (!j || k !== 'lists' || n + items[j][1].length <= knobs.rested)) n += items[j++][1].length;
        const part = items.splice(0, j); bundle(S, part, { list: k === 'lists', level: k === 'dense' ? 1 : knobs.level }); for (const [m] of part) S.held.delete(m);
      }
    };
    const put = (kind, d, dense) => own('keep', () => {
      const m = mark(d); if (S.held.has(m) || known.has(m)) return m;
      /* a piece that is there already is read, now that its content is at hand: if it is damaged, it is laid once more */
      if (S.where.has(m)) { let fine = true; if (!dry) try { piece(S, m); } catch (e) { if (!(e instanceof Lost)) throw e; fine = false; } if (fine) { known.add(m); return m; } }
      const k = kind === 'lists' ? 'lists' : dense ? 'dense' : 'soft';
      if (k !== 'lists') { fresh.pieces++; fresh.bytes += d.length; if (dry) { known.add(m); return m; } if (size[k] && size[k] + d.length > knobs[k]) flush(k); }
      const copy = Buffer.from(d); S.held.set(m, copy); box[k].push([m, copy]); size[k] += d.length; return m;
    });
    const since = (root) => { try { return changes(S, last, { root, left }); } catch (e) { if (e instanceof Lost) return { list: [], times: 0, blind: true }; throw e; } };        // the lists of the moment before are damaged: nobody can say what changed
    try {
      const w = survey(S, folder, { out, old, put, tell, ...(dry ? {} : { lies: own('keep', () => prove(S, old)) }) }), { sum } = w; if (sum.left && !w.root[1]) throw new Error('With this, everything in the folder would be left out. Nothing was kept.');
      const missed = leave ? left.filter((p, i) => !out[i].hit && !own('keep', () => there(path.join(folder, p)))) : [], equal = !!last && last.root.join() === w.root.join(), diff = equal ? { list: [], times: 0 } : since(w.root), count = {};
      for (const c of diff.list) if (!c.dir) count[c.how] = (count[c.how] || 0) + 1; if (diff.blind) count.blind = 1;
      const nothing = !!last && !diff.blind && !diff.list.length && !word, result = { nothing, last, sum, changes: diff.list, times: diff.times, blind: diff.blind, fresh, missed }; if (dry) return result;
      flush('soft'); flush('dense');
      /* The moment before stands for now too. So it must be whole: what was damaged of its lists is laid anew. Lists that only have other times are not needed */
      if (nothing) { if (!equal) { const its = new Set(); reach(S, last, its, new Set()); box.lists = box.lists.filter(([m]) => its.has(m)); } flush('lists'); quickly(S, folder, last, w); return result; }

      const n = unused(S, folder, last), time = Math.max(w.began, (last?.time || 0) + 1);
      const m = {
        abide: FORM, folder, n, time, word, files: sum.files, folders: sum.folders, links: sum.links, bytes: sum.bytes, unread: sum.unread.length, moving: sum.moving.length,
        left, root: w.root, before: newest || (last && { n: last.n, time: last.time, mark: last.mark }), since: count, fresh,
      };
      const text = Buffer.from(JSON.stringify(m)), name = put('lists', text), file = called(m, name); S.vain = name; flush('lists');
      /* with this name the moment is there */
      still(S); lay(S.at('moments', file), [text]);
      /* If the lock was lost in that very instant, another program may have tidied up without knowing of this moment. So the name is taken back. */
      try { still(S); } catch (e) { drop(S.at('moments', file)); throw e; }
      const kept = { ...m, mark: name, file, text: text.toString() }; S.moments.set(file, kept); S.vain = null; quickly(S, folder, kept, w); return { ...result, moment: kept };
    } finally { S.held.clear(); S.sure.clear(); }
  };
  return dry ? now() : work(S, 'keep', now);
}

/* ---- comparing --------------------------------------------------------------------------------------------------------------------- */

/* What a person leaves out has not ended, and what is taken in again has not formed. a and b are moments, or have root and left. */
function changes(S, a, b) {
  const r = compare(S, a?.root, b.root), had = (a?.left || []).map(match), now = (b.left || []).map(match), is = (l, p) => l.some((f) => f(p));
  for (const c of r.list) if (c.how === 'ended' && is(now, c.path)) c.how = 'left out'; else if (c.how === 'formed' && is(had, c.path)) c.how = 'taken in'; return r;
}
/* What changed from one list to another. Where both name the same list, nothing below can differ, and nothing below is read. */
function compare(S, a, b) {
  const out = [], went = [], came = [], kind = (e) => (e[0] === 'm' ? 'f' : e[0]), rows = (r) => new Map((r ? entries(S, ...r) : []).map((e) => [e[1], e])); let times = 0;
  const all = (e, p, how) => {                                                          // it formed or ended, with everything in it
    if (isFile(e)) (how === 'ended' ? went : came).push([p, e]);
    else if (e[0] === 'd') { out.push({ how, path: p, dir: true }); for (const x of entries(S, e[4], e[5])) all(x, `${p}/${x[1]}`, how); }
    else out.push({ how: e[0] === 'x' && how === 'formed' ? 'unread' : how, path: p, link: e[0] === 'l' });
  };
  const both = (e, f, p) => {
    if (e[0] === 'd') side(e.slice(4), f.slice(4), `${p}/`);
    else if (e[0] === 'l') { if (e[2] !== f[2]) out.push({ how: 'changed', path: p, link: true }); }
    else if (e[0] === 'x') return;
    else if (e[5] + e[6] !== f[5] + f[6]) out.push({ how: 'changed', path: p, size: f[2], was: e[2] });
    else if (e[4] !== f[4]) out.push({ how: 'changed', path: p, size: f[2], was: e[2], rights: [e[4], f[4]] });
    else if (e[3] !== f[3]) times++;
  };
  const side = (x, y, at) => {
    if (x && y && x.join() === y.join()) return; const A = rows(x), B = rows(y);
    for (const [n, e] of A) {
      const f = B.get(n), p = at + n; if (f && kind(e) === kind(f)) both(e, f, p);
      else if (f && f[0] === 'x') out.push({ how: 'unread', path: p, dir: e[0] === 'd' || undefined }); else if (!f || e[0] !== 'x') all(e, p, 'ended');      // what could not be read then has not ended now
    }
    for (const [n, f] of B) { const e = A.get(n); if (!e || (kind(e) !== kind(f) && f[0] !== 'x')) all(f, at + n, 'formed'); }
  };
  side(a, b, '');
  /* the same content that left one place and came to another has moved, best to a place where it has the same name */
  const by = new Map(), used = new Set(), base = path.posix.basename, id = (e) => e[5] + e[6];
  for (const g of went) if (g[1][2]) { if (by.has(id(g[1]))) by.get(id(g[1])).push(g); else by.set(id(g[1]), [g]); }
  for (const [p, e] of came) {
    const l = (by.get(id(e)) || []).filter((g) => !used.has(g)), g = l.find((x) => base(x[0]) === base(p)) || l[0];
    if (g) { used.add(g); out.push({ how: 'moved', path: p, from: g[0], size: e[2] }); } else out.push({ how: 'formed', path: p, size: e[2] });
  }
  for (const g of went) if (!used.has(g)) out.push({ how: 'ended', path: g[0], size: g[1][2] });
  out.sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0)); return { list: out, times };
}

/* The life of one file through all moments of a folder. If it moved, it is followed under its other names. */
function life(S, list, p) {
  p = slash(p).replace(/^\/+|\/+$/g, ''); const seen = new Array(list.length).fill(null), last = list.length - 1;
  const at = (i, q) => {
    const t = trace(S, list[i], q); if (t) return t[0][0] === 'd' ? null : { path: t[1], line: t[0] };
    for (let d = path.posix.dirname(q); d !== '.'; d = path.posix.dirname(d)) { const x = locate(S, list[i], d); if (x) return x[0] === 'x' && i < k ? { path: q, line: x } : null; } return null;      // it lay in a folder that could not be read then
  };
  let k = -1; for (let i = last; i >= 0 && k < 0; i--) { seen[i] = at(i, p); if (seen[i]) k = i; } if (k < 0) return null;
  /* from the newest moment in which it is there, first back and then on */
  const moves = (i) => compare(S, list[i].root, list[i + 1].root).list.filter((c) => c.how === 'moved'); let q = p;
  for (let i = k - 1; i >= 0; i--) { seen[i] = at(i, q); if (!seen[i] && seen[i + 1]) { const m = moves(i).find((c) => c.path === q); if (m) { q = m.from; seen[i] = at(i, q); } } }
  q = p; for (let i = k + 1; i <= last; i++) { if (seen[i - 1]) { const m = moves(i - 1).find((c) => c.from === q); if (m) q = m.path; } seen[i] = at(i, q); }
  const id = (l) => (l[0] === 'l' ? l[2] : l[5] + l[6]); let was = null, ever = false, sure = null;                                            // sure: how it was when it could be read last
  return list.map((m, i) => {
    const s = seen[i]; let how;
    if (!s) how = was ? (m.left.some((x) => match(x)(was.path)) ? 'left out' : 'ended') : ever ? 'gone' : 'not yet'; else if (s.line[0] === 'x') how = 'unread'; else if (!was) how = ever ? 'formed again' : 'formed';
    else if (s.path !== was.path) how = 'moved'; else how = !sure ? 'formed' : id(s.line) === id(sure.line) ? 'stays' : 'changed';
    was = s; if (s) ever = true; if (!s || s.line[0] !== 'x') sure = s; return { n: m.n, mark: m.mark, time: m.time, how, path: s?.path, size: s && isFile(s.line) ? s.line[2] : undefined };
  });
}

/* Looks for names in all moments. Several words: all of them must be in the path. Gives each path with the moments that hold it. */
function search(S, list, words) {
  const w = words.toLowerCase().split(/\s+/).filter(Boolean), out = new Map(), known = new Map(); if (!w.length) return [];
  const under = (at, depth, names) => {                                                 // a folder that is the same in many moments is looked through once
    const id = `${at}\n${depth}${names}`; let l = known.get(id); if (l) return l; l = []; known.set(id, l);
    for (const e of entries(S, depth, names)) {
      const p = at + e[1], low = p.toLowerCase(), dir = e[0] === 'd'; if (w.every((x) => low.includes(x))) l.push([p, dir, dir ? e[3] : e[2]]);
      if (dir) for (const x of under(`${p}/`, e[4], e[5])) l.push(x);
    }
    return l;
  };
  for (const m of list) for (const [p, dir, size] of under('', ...m.root)) { const o = out.get(p); if (o) { o.in.push(m.n); o.size = size; } else out.set(p, { path: p, dir, size, in: [m.n] }); }
  return [...out.values()];
}

/* ---- returning ------------------------------------------------------------------------------------------------------------------------ */

/* Names that cannot be written here, or that would lead out of the folder. */
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i, unfit = (n) => !n || n === '.' || n === '..' || /[/\0]/.test(n) || (WIN && (/[<>:"\\|?*\x00-\x1f]|[. ]$/.test(n) || DEVICE.test(n)));
const harmless = (n) => { const x = n.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '_'); return DEVICE.test(x) ? x.replace(/^[^.]*/, '$&_') : x; };
/* The folder it lay in may be gone today, or be a file. Then the nearest folder above takes it. */
function lodge(aim) {
  let p = path.dirname(aim); while (!there(p)) { if (path.dirname(p) === p) throw new Error(`${p} is not there. Say where it should go instead.`); p = path.dirname(p); }
  let is = false; try { is = fs.statSync(p).isDirectory(); } catch (e) { if (e === cut.off) throw e; /* a link that leads nowhere */ } return is ? aim : path.join(path.dirname(p), path.basename(aim));
}
/* A name that nothing has yet. */
function free(aim, m, file) {
  if (!there(aim)) return aim; const ext = file ? path.extname(aim) : '', stem = [...path.basename(aim, ext)].slice(0, 120).join('');
  for (let i = 1; ; i++) { const p = path.join(path.dirname(aim), `${stem} (moment ${m.n}, ${when(m.time)})${i > 1 ? ` ${i}` : ''}${ext}`); if (!there(p)) return p; }
}

/* Brings back a moment, a folder of it or a single file. It never writes over anything: if the old place is free, it comes back
   there, and if not, beside it. A return is a new act, and it is finished only when what lies there, read again from the disk,
   has the same mark as what was kept. */
function giveBack(S, m, { path: p = '', to = null, tell = null } = {}) {
  const at = trace(S, m, slash(p).replace(/^\/+|\/+$/g, '')); if (!at) throw new Error(`${p} was not there in moment ${m.n}.`); const e = at[0], is = (x) => { try { return fs.statSync(x).isDirectory(); } catch (y) { if (y === cut.off) throw y; return false; } }; p = at[1];
  if (e[0] === 'x') throw new Error(`${p} could not be read when moment ${m.n} was kept (${e[2]}). So it is not in it.`);
  /* a single thing with a name that Windows does not like comes back under one that is harmless */
  const way = p.split('/').slice(0, -1), name = p.split('/').at(-1) || path.basename(m.folder) || 'drive', base = unfit(name) ? harmless(name) : name; if (!to && way.some(unfit)) throw new Error(`${p} lay in a folder with a name that Windows does not like. Say where it should go.`);
  const file = e[0] !== 'd', own = p ? path.join(m.folder, ...way, base) : m.folder; let aim = own;
  /* A place that is named may be a folder, one that is there, one that is written with a stroke at its end, or, for a file with an
     ending, a name without one. Then the thing keeps its own name in it. Any other place is the new name itself. */
  if (to) { aim = path.resolve(to); if (is(aim) || /[\\/]$/.test(to) || (file && path.extname(base) && !path.extname(aim))) aim = path.join(aim, base); if (unfit(path.basename(aim))) throw new Error(`${path.basename(aim)} is a name that Windows does not like. Say another place, with a new name at its end.`); } else if (path.dirname(own) === own) aim = path.join(own, base);
  const wish = lodge(aim); aim = free(wish, m, file); if (within(aim, S.dir)) throw new Error('This would lie inside the store. Choose another place.');
  const cannot = (x) => (x === cut.off || !['ENOSPC', 'EPERM', 'EACCES', 'EROFS'].includes(x.code) ? x : new Error(x.code === 'ENOSPC' ? 'There is not enough room on that disk. Nothing was returned.' : `It cannot be written at ${aim} (${x.code}). Say where it should go instead.`));
  /* folders that had to be made for it are taken away again if nothing comes into them */
  const fresh = [], undo = () => { try { for (const d of fresh) fs.rmdirSync(d); } catch (x) { if (x === cut.off) throw x; } }; for (let d = path.dirname(aim); d !== path.dirname(d) && !there(d); d = path.dirname(d)) fresh.push(d); try { fs.mkdirSync(path.dirname(aim), { recursive: true }); } catch (x) { throw cannot(x); }
  /* It is built under a name that says that it is unfinished, and that only this return has. What an earlier one left there, or
     another one is building at this moment, is not touched: someone may work in it already. */
  const near = path.join(path.dirname(aim), [...path.basename(aim)].slice(0, 120).join('')); let rough = '';
  for (let i = 1; !rough; i++) { const r = `${near}.unfinished${i > 1 ? ` ${i}` : ''}`; try { if (file) fs.closeSync(fs.openSync(r, 'wx')); else fs.mkdirSync(r); rough = r; } catch (x) { if (x.code !== 'EEXIST') { if (x !== cut.off) undo(); throw cannot(x); } } }
  let right = false; const lost = [], links = [], late = new Set(), fixed = [], miss = (at, why, more) => { lost.push({ path: at, why, ...more }); }; let files = 0, bytes = 0, said = 0;
  /* what this return wrote, and how it was then */
  const made = new Map(), stamp = (f) => { const x = fs.lstatSync(f); return x.isDirectory() ? 'folder' : `${x.size} ${x.mtimeMs}`; }, ours = (f) => made.get(f) === stamp(f) && (made.get(f) !== 'folder' || fs.readdirSync(f).every((n) => ours(path.join(f, n))));

  const one = (l, f, at) => {
    const h = fs.openSync(f, f === rough ? 'w' : 'wx'), rights = parseInt(l[4], 8); let n = 0, open = true;
    try {
      for (const d of flow(S, l[5], l[6])) { pour(h, d); n += d.length; } if (n !== l[2]) throw new Lost(''); press(h);
      try { fs.futimesSync(h, l[3] / 1000, l[3] / 1000); } catch (x) { if (x === cut.off) throw x; late.add(at); /* a time that this disk cannot hold */ }
      fs.closeSync(h); open = false; if (!(rights & 0o200) || !WIN) { fs.chmodSync(f, rights); if (!(rights & 0o200)) fixed.push(f); } made.set(f, stamp(f));
    } catch (x) { if (open) fs.closeSync(h); if (x === cut.off) throw x; fs.unlinkSync(f); if (!(x instanceof Lost)) throw x; miss(at, 'its pieces are damaged in the store'); return; }
    files++; bytes += n; step(); if (tell && Date.now() - said > 150) { said = Date.now(); tell({ files, bytes, doing: at }); }
  };
  const put = (l, f, at) => {
    if (l[0] === 'x') { miss(at, `it could not be read when the moment was kept (${l[2]})`); return; }
    if (l[0] === 'l') { links.push([l, f, at]); return; } if (l[0] !== 'd') { one(l, f, at); return; }
    if (f !== rough) fs.mkdirSync(f); made.set(f, 'folder'); step(); let inside;
    try { inside = entries(S, l[4], l[5]); } catch (x) { if (!(x instanceof Lost)) throw x; miss(at || '.', 'the list of this folder is damaged in the store, so nothing in it can be returned', { dir: true }); return; }
    for (const x of inside) {
      const q = at ? `${at}/${x[1]}` : x[1]; if (unfit(x[1])) { miss(q, 'Windows does not like this name. Bring this one back alone, and it gets another'); continue; }
      try { put(x, path.join(f, x[1]), q); } catch (y) { if (y === cut.off || !['EEXIST', 'ENOENT', 'EINVAL', 'ENAMETOOLONG'].includes(y.code)) throw y; miss(q, `it could not be written here (${y.code})`); }
    }
  };
  try {
    put(e, rough, p);
    for (const [l, f, at] of links) try { if (f === rough) fs.unlinkSync(f); fs.symlinkSync(l[2], f, l[3]); made.set(f, stamp(f)); step(); } catch (x) { if (x === cut.off) throw x; miss(at, `this link to ${l[2]} cannot be made here (${x.code})`, { link: true }); }
    /* The last look: what lies there now is read, cut and marked like anything that is kept. What is known to be missing may differ.
       If someone laid something else into it meanwhile, that stays in it and is named. */
    const eye = { held: new Map(), where: new Map(), sure: new Map(), lists: new Map(), raw: new Map(), twice: new Map(), shut: new Set(), rows: [], loose: false, wait: 8 };
    const see = (kind, d) => { const k = mark(d); if (kind === 'lists') eye.held.set(k, Buffer.from(d)); return k; }, known = (q) => lost.some((x) => x.path === '.' || q === x.path || q.startsWith(`${x.path}/`)), wrong = [], aside = { late: [], more: [] };
    if (e[0] === 'd') {
      const w = survey(eye, rough, { put: see }), all = (x) => (p ? `${p}/${x}` : x); for (const x of w.sum.unread) if (!known(all(x))) miss(all(x), 'it was written, but it could not be read again. Perhaps a virus scanner holds it');
      wrong.push(...differ(S, eye, e.slice(4), w.root, aside).filter((x) => !known(all(x))));
    }
    else if (isFile(e) && !lost.length) { const k = readFile(eye, rough, see); if (k.depth + k.names !== e[5] + e[6]) wrong.push(p); if (away(e[3], k.stat.mtimeMs)) late.add(p); }
    for (const x of aside.late) late.add(p ? `${p}/${x}` : x);
    if (wrong.length) throw new Error(`What was written is not what was kept: ${wrong.slice(0, 3).join(', ')}. Nothing was returned.`); if (file && lost.length) throw new Error(`${p} cannot be returned: ${lost[0].why}.`);
    step(); right = true; aim = settle(rough, wish, m, file); step(); return { to: aim, files, bytes, lost, late: [...late], more: aside.more, closed: !lost.length };
  } catch (x) {
    if (x === cut.off) throw x; if (right && BUSY.includes(x.code)) throw new Error(`All of it was written and is right, but it could not get its name, because another program holds something in it. It lies at ${rough}. Give it its name when that program is done.`); const no = cannot(x);
    /* It is taken away again, but only if nothing else is in it. If someone put or changed something there, all of it stays. */
    try { if (there(rough) && ours(rough)) { for (const f of fixed) fs.chmodSync(f, 0o666); fs.rmSync(rough, { recursive: true, force: true, maxRetries: 5, retryDelay: knobs.patience * 4 }); } } catch (y) { if (y === cut.off) throw y; /* its name says that it is unfinished */ }
    let left = true; try { left = !!there(rough); } catch { /* then it may be there */ } if (!left) undo(); throw left ? new Error(`${no.message} What was written so far lies at ${rough}.`) : no;
  }
}
/* Gives the finished thing its name. If something came to be there in the last instant, that stays, and this one gets the next
   free name. A file gets its name by a second link, because a renaming could go over what came there just now. */
function settle(rough, wish, m, file) {
  for (let i = 0; i < 99; i++) {
    const aim = free(wish, m, file); let linked = false;
    if (file) try { fs.linkSync(rough, aim); linked = true; } catch (e) { if (e === cut.off) throw e; if (e.code === 'EEXIST') continue; /* not every disk knows second links */ }
    if (linked) { helper(() => drop(rough)); return aim; }
    /* A renaming goes over a file that stands there. While another program holds what was just written it is tried again for some seconds, and in that time someone may put something there. So it is looked before each try */
    try { patient(() => { if (there(aim)) throw Object.assign(new Error(aim), { code: 'EEXIST' }); fs.renameSync(rough, aim); }); return aim; } catch (e) { if (e === cut.off || !there(aim) || !there(rough)) throw e; }
  }
  throw new Error(`There is no free name beside ${wish}.`);
}
/* Some disks hold a time only to two seconds. What is further away was not set. */
const away = (a, b) => Math.abs(a - b) > 2000;
/* Paths at which two folders differ in names, contents or rights, each read through its own store. In aside is
   noted what is no fault: late, files whose time differs, and more, what is only in the second. */
function differ(S, T, a, b, aside, at = '') {
  if (a.join() === b.join()) return []; let l; try { l = entries(S, ...a); } catch (e) { if (e instanceof Lost) return [at.slice(0, -1) || '.']; throw e; }
  const B = new Map(entries(T, ...b).map((e) => [e[1], e])), out = [], names = new Set(l.map((e) => e[1])), id = (e) => (e[0] === 'd' ? 'd' : e[0] === 'l' ? `l${e[2]}` : `f${e[4]} ${e[5]}${e[6]}`);
  for (const e of l) { const f = B.get(e[1]); if (!f || id(e) !== id(f)) out.push(at + e[1]); else if (e[0] === 'd') out.push(...differ(S, T, e.slice(4), f.slice(4), aside, `${at}${e[1]}/`)); else if (e[0] !== 'l' && away(e[3], f[3])) aside.late.push(at + e[1]); }
  for (const n of B.keys()) if (!names.has(n)) aside.more.push(at + n); return out;
}

/* ---- letting go and resting ----------------------------------------------------------------------------------------------------------------- */

/* Every piece a moment leads to. seen: what was gone through for another moment is not gone through again. */
function reach(S, m, need, seen) {
  const names = (depth, all) => {
    const id = depth + all; if (seen.has(id)) return; seen.add(id);
    for (let i = 0; i < all.length; i += NAME) { const x = all.slice(i, i + NAME); need.add(x); if (depth) names(depth - 1, piece(S, x).toString('hex')); }
  };
  const list = (depth, all) => {
    const id = `list ${depth}${all}`; if (seen.has(id)) return; seen.add(id); names(depth, all);
    for (const e of entries(S, depth, all)) if (e[0] === 'd') list(e[4], e[5]); else if (isFile(e)) names(e[5], e[6]);
  };
  list(...m.root); need.add(m.mark);
}

/* A moment whose record is only among the lists gets its file again. If something of it is lost, the check says what. S.vain is the
   one that this very work could not finish: of that it was said that it was not kept. */
function recall(S, blind) {
  for (const m of strays(S, blind)) if (m.mark !== S.vain) { still(S); lay(S.at('moments', m.file), [Buffer.from(m.text)]); S.moments.set(m.file, m); }
}
/* Everything that keeps us from knowing what is needed: records and lists that cannot be read, or that a mending put aside and could not
   bring to their place any more, and moments that are known only by name. */
function unsure(S) {
  const blind = new Set(S.broken.filter((f) => !f.endsWith('.pieces'))), marks = awaited(S), G = gone(S); recall(S, blind); const have = new Set([...S.moments.values()].map((m) => m.mark));
  /* a double of a list that a cloud made is no riddle, if each record in it is known */
  const known = (b) => { const h = headOf(b), r = unfold(h, b); return h.marks.every((m, i) => { const d = r.subarray(h.at[i], h.at[i] + h.len[i]); return have.has(m) || d.toString('latin1', 0, 10) !== '{"abide":1' || went(G, JSON.parse(d)); }); };
  for (const f of putAside(S)) { let sure = false; try { const b = fs.readFileSync(f), to = rightful(S, b, marks); sure = !to || to.endsWith('.pieces') || there(S.at(to)) || (to.endsWith('.lists') && known(b)); } catch (e) { if (e === cut.off) throw e; } if (!sure) blind.add(path.join('damaged', path.basename(f))); }
  return [...[...blind].map((x) => ({ file: x })), ...lostOnes(S)];
}
/* Takes away every piece that no moment names, and nothing else. A bundle in which only some are named is written anew without
   the others. If the list of any moment cannot be read, or if one is missing, nothing is taken away, because then nobody knows what it needs. */
function sweep(S, tell) {
  refresh(S);                                                                          // so that what was written in vain is seen too
  /* While it is read, the store may be looked at anew. What is taken away is decided on one and the same picture of it. */
  const need = new Set(), claimed = new Set(), picture = () => [...S.bundles.keys(), ...S.moments.keys()].join(); let stopped, was; do {
    stopped = unsure(S); was = picture(); need.clear(); const seen = new Set();
    for (const m of S.moments.values()) try { reach(S, m, need, seen); } catch (e) { if (!(e instanceof Lost)) throw e; stopped.push({ n: m.n, folder: m.folder, mark: m.mark }); }
  } while (was !== picture());
  S.vain = null; if (stopped.length) return { stopped, freed: 0 };
  /* Each piece is claimed by one bundle, best by the one that has rested last: there the old lies beside the new. A damaged place claims nothing that lies sound elsewhere.
     If a piece lies in two places and none of them can be read just now, both claim it, so that neither goes. */
  const all = [...S.bundles.values()].sort((a, b) => b.rested - a.rested || (a.rested ? b.row - a.row : a.row - b.row)), before = room(S);
  for (const b of all) b.mine = b.marks.map((m, i) => {
    if (!need.has(m) || claimed.has(m)) return false; if (S.twice.has(m) && !sound(S, b, i)) return !places(S, m).some(([c, j]) => c !== b && sound(S, c, j));
    claimed.add(m); return true;
  });
  let done = 0; for (const b of all) {
    if (tell) tell({ share: done++ / all.length, doing: 'let go' }); if (S.bundles.get(b.name) !== b) continue; const n = b.mine.filter(Boolean).length; if (n === b.n || b.stays) { b.stays = false; continue; }
    if (n) {
      let items; try { items = b.marks.flatMap((m, i) => (b.mine[i] ? [[m, Buffer.from(piece(S, m))]] : [])); } catch (e) { if (e instanceof Lost) continue; throw e; }        // a damaged bundle is left as it is: mend looks after it
      const c = bundle(S, items, likeness(b)); c.stays = all.includes(c);                 // it may come out just like one that is there already
      if (S.bundles.get(b.name) !== b) continue;                                          // names had been exchanged, and the right one lies in its place by now
    }
    /* A file is deleted only if it holds what this bundle holds. Anything else under its name is put aside: it may lie nowhere else */
    still(S); for (const e of b.ends) { const f = S.at('pieces', b.name + e); if (readHead(f)?.head.equals(b.head)) drop(f); else if (there(f)) aside(S, f); } forget(S, b);
  }
  /* a list bundle whose second copy was never written gets it now */
  for (const b of S.bundles.values()) if (b.list && b.ends.length < 2) {
    let bytes = null; try { bytes = fs.readFileSync(S.at('pieces', b.name + b.ends[0])); } catch (e) { if (e === cut.off) throw e; }
    if (bytes && mark(bytes) === b.name) { lay(S.at('pieces', b.name + (b.ends[0] === '.lists' ? '.lists.again' : '.lists')), [bytes]); b.ends = ['.lists', '.lists.again']; }
  }
  still(S); for (const d of ['.', 'pieces', 'moments', 'quick']) for (const f of fs.readdirSync(S.at(d))) if (UNFINISHED.test(path.join(d, f))) drop(S.at(d, f));
  S.sure.clear(); S.lists.clear(); return { freed: before - room(S) };
}

/* Lets moments go: first their records, then what only they held. The number of a moment is never given again, and that there was
   one stays known. */
function letGo(S, marks, { tell = null } = {}) {
  return work(S, 'let go', () => {
    if (noted(S.at('gone.json'), false, true) === null) throw new Error('The note of what was let go is damaged. Check the store and mend it first, then let go.');      // written anew, it would have forgotten the others
    const find = (m) => { const x = [...S.moments.values()].find((y) => y.mark === m); if (!x) throw new Error('This moment is not there any more.'); return x; }, go = new Set(marks), l = [...go].map(find), before = room(S), G = gone(S, true);
    /* two moments may have one number, if two copies of a store were put together */
    for (const m of l) { const k = key(m.folder); G[k] = [...(G[k] || []).filter((x) => x[0] !== m.n || (x[1] && x[1] !== m.time)), [m.n, m.time, Date.now()]].sort((a, b) => a[0] - b[0]); }
    still(S); if (l.length) note(S, 'gone.json', G);
    /* The record may lie there twice, a cloud makes such doubles. And only what holds the record is deleted: anything else under its name may lie nowhere else */
    for (const f of fs.readdirSync(S.at('moments'))) {
      const m = S.moments.get(f); if (m && !go.has(m.mark)) continue; let own = ''; try { own = mark(patient(() => fs.readFileSync(S.at('moments', f)))); } catch (e) { if (e === cut.off) throw e; }
      if (go.has(own)) drop(S.at('moments', f)); else if (m) aside(S, S.at('moments', f));
    }
    for (const m of l) S.moments.delete(m.file);
    const s = sweep(S, tell); if (l.some((m) => [...S.moments.values()].some((x) => x.mark === m.mark))) throw new Error('The record of a moment could not be deleted. Try it again.');
    /* the note of the last keeping knows the names of all files in it */
    for (const m of l) { const q = noted(quickFile(S, m.folder), true); if (q && q.mark === m.mark) quickly(S, m.folder, { mark: '', n: m.n }, { times: {} }); }
    S.loose = false; return { count: l.length, freed: before - room(S), stopped: s.stopped || null, aside: putAside(S).length };
  });
}
/* One for each day of the last week, one for each week before. The newest stays, and so does each that was given a word. This is
   only a proposal: nothing is let go until a person says so. */
function proposal(list, { days = 7, now = Date.now() } = {}) {
  const day = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }, first = day(now), taken = new Set(), stay = new Map(); first.setDate(first.getDate() - days + 1);
  for (const m of [...list].reverse()) {
    const d = day(m.time), recent = d >= first; if (!recent) d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const slot = `${recent ? 'day' : 'week'} ${d.getFullYear()} ${d.getMonth()} ${d.getDate()}`;
    const why = m === list.at(-1) ? 'the newest' : m.word ? 'it has a word' : taken.has(slot) ? null : recent ? 'the last of its day' : 'the last of its week'; if (why) stay.set(m.mark, why); taken.add(slot);
  }
  return { stay, go: list.filter((m) => !stay.has(m.mark)) };
}

/* Rest: the pieces are put in another order and condensed once more, strongly. As they came, the pieces of one keeping lie together.
   Now everything that ever stood at one place of one file lies side by side, the old beside the new, and what they have in common
   is written once. Contents that could not be condensed stay as they are. */
function rest(S, { tell = null } = {}) {
  const damaged = 'Something in the store is damaged, missing, or was only put aside. Mend it first, then let it rest.';
  return work(S, 'rest', () => {
    if (S.broken.length || unsure(S).length) throw new Error(damaged); const before = room(S), place = new Map(), seen = new Set(), length = (m) => { const [p] = places(S, m); if (!p) throw new Lost(m); return p[0].len[p[1]]; }; let order = 0;
    /* where each piece stood first: [path, is it a list, how far into the file, which came first] */
    const first = (m, ...where) => { if (!place.has(m)) place.set(m, [...where, order++]); };
    const see = (at, list, depth, all) => {
      const flat = [], go = (d, names) => { for (let i = 0; i < names.length; i += NAME) { const m = names.slice(i, i + NAME); if (d) { first(m, at, true, d); go(d - 1, piece(S, m).toString('hex')); } else flat.push(m); } }; go(depth, all);
      const total = flat.reduce((n, m) => n + length(m), 0) || 1; let far = 0; for (const m of flat) { first(m, at, list, far / total); far += length(m); }
    };
    const once = (id, f) => { if (!seen.has(id)) { seen.add(id); f(); } }, walk = (at, depth, all) => once(`${at}\n${depth}${all}`, () => {
      see(at, true, depth, all); for (const e of entries(S, depth, all)) if (e[0] === 'd') walk(`${at}${e[1]}/`, e[4], e[5]); else if (isFile(e)) once(`${at}${e[1]}\n${e[5]}${e[6]}`, () => see(at + e[1], false, e[5], e[6]));
    });
    try { for (const m of [...S.moments.values()].sort((a, b) => a.time - b.time)) { first(m.mark, `${m.folder} moments`, true, 0); walk(`${m.folder}/`, ...m.root); } } catch (e) { if (e instanceof Lost) throw new Error(damaged); throw e; }
    /* A group ends between two files, and the name of the file decides where, so that a change in one does not move all others. */
    const plan = []; for (const list of [false, true]) {
      const all = [...place].filter(([m, p]) => p[1] === list && places(S, m).some(([b]) => b.how || b.list)).sort(([, a], [, b]) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] - b[2] || a[3] - b[3])); let g = { list, marks: [], size: 0 }, last = null;
      for (const [m, p] of all) {
        const l = length(m), border = p[0] !== last && g.size > knobs.rested / 4 && parseInt(mark(p[0])[0], 16) < 4;
        if (g.marks.length && (border || g.size + l > knobs.rested)) { plan.push(g); g = { list, marks: [], size: 0 }; } g.marks.push(m); g.size += l; last = p[0];
      }
      if (g.marks.length) plan.push(g);
    }
    const settled = (g) => { const [[b]] = places(S, g.marks[0]); return b.rested && b.n === g.marks.length && g.marks.every((m, i) => b.marks[i] === m); };
    const todo = plan.filter((g) => !settled(g)), total = todo.reduce((n, g) => n + g.size, 0); let done = 0;
    for (const g of todo) { bundle(S, g.marks.map((m) => [m, Buffer.from(piece(S, m))]), { list: g.list, rested: true, level: knobs.deep }); done += g.size; if (tell) tell({ share: done / total, doing: 'rest' }); }
    sweep(S); S.loose = false; return { before, after: room(S), groups: todo.length };
  });
}
/* How much room all moments take, and how much of it lies as it came and would probably need less after a rest. */
const heavy = (l) => l.reduce((n, b) => n + b.file * b.ends.length, 0), room = (S) => heavy([...S.bundles.values()]) + [...S.moments.values()].reduce((n, m) => n + Buffer.byteLength(m.text), 0);
const restless = (S) => heavy([...S.bundles.values()].filter((b) => !b.rested && (b.how || b.list)));

/* ---- checking and mending ------------------------------------------------------------------------------------------------------------------------ */

/* What one bundle file is worth: does it fit its name, and which of its pieces are what they should be? */
function examine(b, name, bytes) {
  const own = mark(bytes), r = b && unfold(b, bytes); return { own, fits: own === name, good: r ? b.marks.filter((m, i) => mark(r.subarray(b.at[i], b.at[i] + b.len[i])) === m) : [] };
}
/* A whole bundle says itself what it is called, whatever name it lies under: its name is made from its content, and each piece proves
   itself. A record cannot prove itself: with one digit changed it would look like another moment. So it is believed only if its mark
   is awaited, because a file is named after it or the next moment names it, and if it was not let go. */
const awaited = (S) => new Set([...['moments', 'damaged'].flatMap((d) => { try { return fs.readdirSync(S.at(d)); } catch (e) { if (e === cut.off) throw e; return []; } }).map((f) => f.slice(-NAME - 5, -5)), ...[...S.moments.values()].map((m) => m.before?.mark)]);
function rightful(S, bytes, marks) {
  if (bytes.toString('latin1', 0, 10) === '{"abide":1') { const own = mark(bytes), m = marks.has(own) && JSON.parse(bytes); return m && !went(gone(S), m) ? path.join('moments', called(m, own)) : null; }
  const h = headOf(bytes); if (!h || h.file !== bytes.length) return null; const x = examine(h, '', bytes); return x.good.length === h.n ? path.join('pieces', x.own + (h.list ? '.lists' : '.pieces')) : null;
}
/* Reads every byte of the store and says for each moment whether it is whole, and if not, exactly which files are touched. While
   another program works in the store, this would see damage where there is none. So it waits its turn. */
function check(S, o = {}) {
  const names = () => ['pieces', 'moments'].map((d) => (there(S.at(d)) ? fs.readdirSync(S.at(d)).sort().join() : '')).join('\n'), idle = () => { let l = null; try { l = JSON.parse(patient(() => fs.readFileSync(S.at('lock')))); } catch (e) { if (e === cut.off) throw e; } if (l && alive(l)) throw taken(S, l); };
  return own('check', () => { idle(); const was = names(), r = inspect(S, o); if (!r.sound || !r.whole) { idle(); if (names() !== was) throw Object.assign(new Error('The store changed while it was being checked. Check it again.'), { busy: true }); } return r; });
}
function inspect(S, { tell = null, noted: remark = false } = {}) {
  /* nothing is believed that was read before */
  for (const b of [...S.bundles.values()]) forget(S, b); for (const x of [S.raw, S.lists, S.sure, S.moments]) x.clear(); S.rawSize = 0; S.rows = []; S.listed = null; refresh(S); const marks = awaited(S);
  /* which pieces were seen sound in which bundle. A piece counts only where it can be reached */
  const all = [], bad = [], strange = [], astray = [], found = new Map(), good = { has: (m) => places(S, m).some(([b]) => found.get(b)?.has(m)) }; let read = 0, files = 0, size = 0, tested = false;
  const list = (d) => {
    for (const e of fs.readdirSync(S.at(d), { withFileTypes: true })) { const p = path.join(d, e.name); if (!e.isDirectory()) { if (p !== 'lock') { let n = 0; try { n = fs.lstatSync(S.at(p)).size; } catch (x) { if (x === cut.off) throw x; /* the reading will say it */ } all.push([p, n]); } } else if (p !== 'damaged') { if (OWN.includes(p)) list(p); else strange.push(p); } }
  };
  list('.'); const sum = all.reduce((n, x) => n + x[1], 0) || 1;

  const one = (p, b) => {
    const dir = path.dirname(p), base = path.basename(p), helps = (fits) => { if (!fits) bad.push({ file: p, helper: true, lost: [] }); };
    if (dir === 'pieces') {
      const name = /^([0-9a-f]{40})\.(pieces|lists|lists\.again)$/.exec(base)?.[1]; if (!name) { strange.push(p); if (rightful(S, b, marks)) astray.push(p); return; }
      let B = S.bundles.get(name), x = examine(B, name, b); if (!x.fits && rightful(S, b, marks)) astray.push(p);
      /* it is what its name says, and yet its pieces are not where they should be: then the note had another head for it, or another
         program held it shut just when the store was looked at */
      const h = x.fits && x.good.length !== B?.n && headOf(b); if (h) {
        const ends = B?.ends || ['.pieces', '.lists', '.lists.again'].filter((q) => all.some((y) => y[0] === path.join('pieces', name + q))); if (B) { forget(S, B); if (!bad.some((y) => y.file === 'list')) bad.push({ file: 'list', helper: true, lost: [] }); } else S.broken = S.broken.filter((q) => !q.startsWith(name));
        add(S, name, ends, h, true); B = S.bundles.get(name); x = examine(B, name, b);
      }
      if (B) { const l = found.get(B) || new Set(); for (const g of x.good) l.add(g); found.set(B, l); } if (!x.fits) bad.push({ file: p, bundle: name, lost: B ? B.marks.filter((k) => !x.good.includes(k)) : null });
      /* who checks the one who checks: it is given a copy with one byte changed, and must see it */
      if (!tested && B && b.length) { const c = Buffer.from(b), i = crypto.randomInt(c.length); c[i] ^= 1 + crypto.randomInt(255); if (examine(B, name, c).fits) throw new Error('The check did not see a damage that was made to test it. Do not trust it.'); tested = true; }
    } else if (dir === 'moments') { if (mark(b) !== base.slice(-NAME - 5, -5) && rightful(S, b, marks)) astray.push(p); if (!/ [0-9a-f]{40}\.json$/.test(base)) strange.push(p); else if (mark(b) !== base.slice(-NAME - 5, -5)) bad.push({ file: p, moment: true, lost: S.moments.has(base) ? [] : null }); }
    else if (p === 'READ ME.txt') helps(b.equals(Buffer.from(READ_ME)) || READ_ME_WAS.includes(mark(b))); else if (NOTES.includes(p) || (dir === 'quick' && /^[0-9a-f]{16}$/.test(base))) helps(!!readNote(b, p === 'list' || dir === 'quick')); else strange.push(p);
  };
  for (const [p, s] of all) {
    let b; try { b = patient(() => fs.readFileSync(S.at(p))); } catch (e) { if (e === cut.off) throw e; if (e.code === 'ENOENT' && UNFINISHED.test(p)) continue; bad.push({ file: p, bundle: /^[0-9a-f]{40}/.exec(path.basename(p))?.[0], why: `it cannot be read (${e.code})`, lost: null }); continue; }
    size += s; read += b.length; files++; if (tell) tell({ share: read / sum, doing: 'check' }); one(p, b);
  }
  if (read !== size) throw Object.assign(new Error('The store changed while it was being checked. Check it again.'), { busy: true });
  for (const n of ['abide.json', 'READ ME.txt']) if (!all.some((x) => x[0] === n)) bad.push({ file: n, helper: true, missing: true, lost: [] });
  for (const m of strays(S)) { S.moments.set(m.file, m); bad.push({ file: path.join('moments', m.file), moment: true, missing: true, lost: [] }); }
  for (const b of S.bundles.values()) if (b.list && b.ends.length < 2) bad.push({ file: path.join('pieces', b.name + (b.ends[0] === '.lists' ? '.lists.again' : '.lists')), bundle: b.name, missing: true, lost: b.marks.filter((m) => !good.has(m)) });

  /* and now each moment, down to its last piece */
  const memo = new Map(), lists = new Map(), names = (depth, l) => {
    const id = depth + l; let ok = memo.get(id); if (ok !== undefined) return ok; ok = true;
    for (let i = 0; ok && i < l.length; i += NAME) { const m = l.slice(i, i + NAME); ok = good.has(m) && (!depth || names(depth - 1, piece(S, m).toString('hex'))); } memo.set(id, ok); return ok;
  };
  const verdict = (depth, l) => {                                                       // touched: files that cannot be returned. hidden: folders whose list cannot be read
    const id = depth + l; if (lists.has(id)) return lists.get(id); const v = { touched: [], hidden: [] }; lists.set(id, v); if (!names(depth, l)) { v.hidden.push(''); return v; }
    for (const e of entries(S, depth, l)) {
      if (isFile(e)) { if (!names(e[5], e[6])) v.touched.push(e[1]); continue; } if (e[0] !== 'd') continue;
      const w = verdict(e[4], e[5]); for (const p of w.touched) v.touched.push(`${e[1]}/${p}`); for (const p of w.hidden) v.hidden.push(p ? `${e[1]}/${p}` : e[1]);
    }
    return v;
  };
  const told = (m) => { const v = verdict(...m.root); return { mark: m.mark, n: m.n, folder: m.folder, time: m.time, files: m.files, whole: !v.touched.length && !v.hidden.length, touched: v.touched, hidden: v.hidden.map((x) => x || '.') }; };
  const moments = [...S.moments.values()].sort((a, b) => (key(a.folder) < key(b.folder) ? -1 : key(a.folder) > key(b.folder) ? 1 : a.n - b.n)).map(told);
  for (const f of S.broken) if (f.endsWith('.json')) moments.push({ file: f, whole: false, unknown: true, touched: [], hidden: ['.'] }); for (const x of lostOnes(S)) moments.push({ ...x, whole: false, lost: true, touched: [], hidden: ['.'] });
  const r = { read, files, bundles: S.bundles.size, pieces: S.where.size, moments, bad, strange, astray, tested, whole: moments.every((m) => m.whole), sound: !bad.length };
  if (remark) helper(() => note(S, 'checked.json', { time: Date.now(), whole: r.whole, sound: r.sound })); return r;
}

/* The head of a damaged bundle is not believed, but it still tells where the pieces should lie, and each piece proves itself by its
   mark. They are read from both ends until one does not fit. If one is left in the middle, it is what lies between. So a single
   damaged place in a head costs nothing. */
function salvage(b) {
  const out = []; if (b.length < 40) return out;
  for (const start of new Set([40 + 24 * b.readUInt32LE(12), b.length - b.readUInt32LE(16)])) {      // two ways to say where the body begins
    if (start < 40 || start > b.length || (start - 40) % 24) continue; let r = b.subarray(start); if (r.toString('hex', 0, 4) === '28b52ffd') try { r = zlib.zstdDecompressSync(r, { maxOutputLength: 2 ** 28 }); } catch { continue; }
    const len = (i) => b.readUInt32LE(20 + 24 * i), is = (i, from, to) => from >= 0 && to <= r.length && mark(r.subarray(from, to)) === b.toString('hex', 24 + 24 * i, 44 + 24 * i);
    let i = 0, j = (start - 40) / 24, s = 0, e = r.length; while (i < j && is(i, s, s + len(i))) { out.push(r.subarray(s, s + len(i))); s += len(i++); } while (i < j && is(j - 1, e - len(j - 1), e)) { out.push(r.subarray(e - len(j - 1), e)); e -= len(--j); }
    if (j - i === 1) out.push(r.subarray(s, e));
  }
  return out;
}
/* Mends what can be mended. What is sound in a damaged bundle goes into a new one, and the damaged file is put aside. Mending
   deletes nothing: what cannot be read now can perhaps be read later. What is lost is looked for by its mark: among what was put
   aside, in other stores, and in the folder as it is today. lost: the moments that were found nowhere and had to be given up. */
function mend(S, { from = [], tell = null } = {}) {
  /* what is laid anew never goes over what lies there: that is put aside */
  const others = [from].flat().filter(Boolean), anew = (f, b) => lay(f, [b], () => { if (there(f)) aside(S, f); }), lost = []; let healed = 0, C = null;
  work(S, 'mend', () => {
    C = inspect(S, { tell }); still(S); for (const b of C.bad) {                                                            // small things that are known from elsewhere
      const f = S.at(b.file), m = b.moment && S.moments.get(path.basename(b.file));
      if (m) anew(f, Buffer.from(m.text)); else if (b.file === 'READ ME.txt') anew(f, Buffer.from(READ_ME)); else if (b.file === 'abide.json') signIt(S); else if (b.helper && b.file !== 'gone.json' && there(f)) aside(S, f);
    }
    /* Whole bundles under a wrong name get their right one. First each leaves its place, then it goes to its own. What was put aside
       earlier may be sound all the same, if it only could not be read for a while. */
    for (const p of C.astray) if (there(S.at(p))) aside(S, S.at(p)); const known = () => new Set(fs.readdirSync(S.at('moments')).map((f) => f.slice(-NAME - 5, -5)));
    const marks = awaited(S); for (const f of putAside(S)) {
      let b = null; try { b = fs.readFileSync(f); } catch (e) { if (e === cut.off) throw e; } const to = b && rightful(S, b, marks); if (!to) continue; const at = S.at(to), own = mark(b); if (to.startsWith('moments') ? known().has(own) : fits(at, own)) continue;
      still(S); if (there(at)) aside(S, at); move(f, at); step(); if (to.endsWith('.lists') && !fits(`${at}.again`, own)) anew(`${at}.again`, b);
    }
    for (const b of [...S.bundles.values()]) forget(S, b); S.listed = null; refresh(S);
    for (const name of new Set(C.bad.filter((x) => x.bundle).map((x) => x.bundle))) {
      const b = S.bundles.get(name), files = ['.pieces', '.lists', '.lists.again'].map((e) => S.at('pieces', name + e)).filter(there); for (const e of b?.ends || []) unopen(S, name + e);
      const good = files.find((f) => fits(f, name));                                      // of a list one copy is enough: the other is laid anew from it
      if (good) { const x = fs.readFileSync(good); if (x[7] === 1 && mark(x) === name) for (const e of ['.lists', '.lists.again']) { const f = S.at('pieces', name + e); if (f !== good && !fits(f, name)) anew(f, x); } continue; }
      if (!b) { files.forEach((f) => aside(S, f)); continue; }
      const items = b.marks.flatMap((m) => { try { return [[m, Buffer.from(piece(S, m))]]; } catch (e) { if (e instanceof Lost) return []; throw e; } });
      if (items.length && bundle(S, items, likeness(b)) === b) continue;                    // it came out as it should have been, and lies in the old place
      if (S.bundles.get(name) !== b) continue;                                              // the right one lies there by now
      files.forEach((f) => aside(S, f)); forget(S, b);
    }
    /* A list or a record that is found again may lead to more that is missing. So it is looked until nothing more is found, in the folder
       only when the others have nothing. What is found is laid in portions: it may be more than the memory holds. */
    for (;;) {
      refresh(S); S.lists.clear(); S.sure.clear(); recall(S);
      const [need, named] = missing(S), found = []; let size = 0, n = 0, no = null; if (!need.size) break;
      const put = () => { for (const list of [false, true]) { const l = found.filter((x) => x[2] === list); if (l.length) bundle(S, l, { list }); } found.length = size = 0; };
      const have = (kind, d) => { const m = mark(d); if (need.delete(m)) { found.push([m, Buffer.from(d), kind === 'lists']); size += d.length; n++; } if (size > knobs.dense) try { put(); } catch (e) { no = refused(e, 'mend'); throw no; } return m; };
      const look = (f) => { try { f(); } catch (e) { if (e === cut.off || no) throw no || e; } };                  // a file or a folder that is gone or shut cannot help
      for (const f of putAside(S)) if (need.size && !f.endsWith('.json')) look(() => { for (const d of salvage(fs.readFileSync(f))) have(/\.lists/.test(f) ? 'lists' : 'pieces', d); });
      for (const T of others) { const R = new Map([...T.moments.values()].map((m) => [m.mark, Buffer.from(m.text)])); for (const m of [...need]) try { have(R.has(m) || places(T, m)[0]?.[0].list ? 'lists' : 'pieces', R.get(m) || piece(T, m)); } catch (e) { if (!(e instanceof Lost)) throw e; } }
      /* what is left out today may lie there all the same, and an earlier moment may have it */
      if (!n && [...need].some((m) => !named.has(m))) for (const f of folders(S)) if (need.size) { const l = momentsOf(S, f.folder); look(() => survey({ ...S, held: new Map(), sure: new Map(), lists: new Map() }, f.folder, { out: f.last.left.filter((p) => l.every((m) => m.left.includes(p))).map(match), put: have, tell })); }
      put(); healed += n; if (!n) break;
    }
    for (const m of S.moments.values()) { const f = S.at('moments', m.file); if (!fits(f, m.mark)) anew(f, Buffer.from(m.text)); }
    /* a record that nobody can read any more is put aside, or nothing could ever be let go again */
    for (const f of S.broken) if (f.endsWith('.json')) { aside(S, S.at('moments', f)); lost.push({ file: f }); }
    /* and one that stands nowhere is noted, so that it is said once and not for ever, and its number stays taken. If the note of what was let go
       is damaged, nobody knows whether it was lost or let go: so it is not looked for elsewhere, today or later, and perhaps is said */
    const perhaps = noted(S.at('gone.json')) === null; if (perhaps) aside(S, S.at('gone.json'));
    refresh(S); const L = lostOnes(S).map((x) => ({ ...x, perhaps })), G = gone(S); for (const x of L) { const k = key(x.folder); G[k] = [...(G[k] || []), [x.n, x.time, Date.now(), 'missing', ...(perhaps ? [] : [x.mark])]].sort((a, b) => a[0] - b[0]); } if (L.length) note(S, 'gone.json', G); lost.push(...L);
  });
  return { before: C, after: check(S, { tell }), healed, lost };
}
/* Every piece that some moment names and that lies nowhere in the store. named: records of which only the name is left, also of moments that
   were given up earlier, for today another store may be at hand, and of those that nobody names but that stand in a damaged list which was put
   aside, proven by their mark in it. */
function missing(S) {
  const G = gone(S), hidden = (f) => { try { const b = fs.readFileSync(f); return salvage(b).filter((d) => d.toString('latin1', 0, 10) === '{"abide":1' && b.includes(Buffer.from(mark(d), 'hex')) && !went(G, JSON.parse(d))).map(mark); } catch (e) { if (e === cut.off) throw e; return []; } };
  const named = new Set([...lostOnes(S).map((x) => x.mark), ...(noted(S.at('gone.json')) === null ? [] : putAside(S).filter((f) => /\.lists/.test(f)).flatMap(hidden)), ...Object.values(gone(S)).flat().map((x) => x[4]), ...S.broken.filter((f) => / [0-9a-f]{40}\.json$/.test(f)).map((f) => f.slice(-NAME - 5, -5))].filter((m) => m && !S.where.has(m))), lost = new Set(named), seen = new Set(), tried = (f) => { try { return f(); } catch (e) { if (e instanceof Lost) return null; throw e; } };
  const names = (depth, l) => { for (let i = 0; i < l.length; i += NAME) { const x = l.slice(i, i + NAME); if (!S.where.has(x)) lost.add(x); else if (depth) { const d = tried(() => piece(S, x)); if (d) names(depth - 1, d.toString('hex')); } } };
  const list = (depth, l) => {
    const id = depth + l; if (seen.has(id)) return; seen.add(id); names(depth, l);
    for (const e of tried(() => entries(S, depth, l)) || []) if (e[0] === 'd') list(e[4], e[5]); else if (isFile(e)) names(e[5], e[6]);
  };
  for (const m of S.moments.values()) { if (!S.where.has(m.mark)) lost.add(m.mark); list(...m.root); } return [lost, named];
}

/* ---- lines that differ ----------------------------------------------------------------------------------------------------------------------------------- */

/* The shortest way from one text to the other, line by line (Myers). Gives [' ' | '-' | '+', line] or null when it is no text or too much. */
function lines(a, b) {
  if (a.length + b.length > 3e6) return null;
  const text = (x) => { if (x.includes(0)) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(x); } catch { return new TextDecoder('windows-1252').decode(x); } }, x = text(a), y = text(b); if (x === null || y === null) return null;
  const A = x === '' ? [] : x.split(/\r?\n/), B = y === '' ? [] : y.split(/\r?\n/); let s = 0, e = 0;                // what is alike at both ends is set aside
  while (s < A.length && s < B.length && A[s] === B[s]) s++; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const P = A.slice(s, A.length - e), Q = B.slice(s, B.length - e), n = P.length, m = Q.length, rounds = [], v = new Map([[1, 0]]); let found = -1;
  const down = (w, k, d) => k === -d || (k !== d && (w.get(k - 1) ?? -1) < (w.get(k + 1) ?? -1));
  search: for (let d = 0; d <= n + m; d++) {
    if (d > 2000) return null; rounds.push(new Map(v));
    for (let k = -d; k <= d; k += 2) { let i = down(v, k, d) ? v.get(k + 1) ?? 0 : (v.get(k - 1) ?? -1) + 1, j = i - k; while (i < n && j < m && P[i] === Q[j]) { i++; j++; } v.set(k, i); if (i >= n && j >= m) { found = d; break search; } }
  }
  const mid = []; let i = n, j = m;
  for (let d = found; d > 0; d--) {
    const w = rounds[d], k = i - j, isDown = down(w, k, d), pk = isDown ? k + 1 : k - 1, pi = w.get(pk) ?? 0, pj = pi - pk;
    while (i > pi && j > pj && i > 0 && j > 0 && P[i - 1] === Q[j - 1]) { mid.push([' ', P[i - 1]]); i--; j--; } if (isDown) mid.push(['+', Q[--j]]); else mid.push(['-', P[--i]]);
  }
  while (i > 0 && j > 0) { mid.push([' ', P[i - 1]]); i--; j--; } mid.reverse(); const alike = (l) => l.map((z) => [' ', z]);
  return [...alike(A.slice(0, s)), ...mid, ...alike(A.slice(A.length - e))];
}

module.exports = {
  open, isStore, keep, momentsOf, folders, locate, entries, whole, compare, changes, life, search, giveBack, letGo, proposal, rest, check, mend, tidy, gone, room, restless, lines, when, key, foreign,
  checked: (S) => noted(S.at('checked.json')) || null, inside: { cut, knobs, edge, GRAIN, pieces, weave, readFile, mark, refresh, piece, salvage, Lost, match },
};
