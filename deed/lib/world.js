/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Eyes and hands. Everything that Deed sees of the disk, and everything it does to it, goes through here.
 *
 * Two rules hold. Nothing is ever written over: a thing changes its place by one single renaming, and only to where nothing is.
 * And nothing is ever deleted, except at the very end what was kept aside, and only inside Deed's own folder.
 *
 * The disk is handed in. In use it is the real one. The tests hand in a disk made of memory whose power can be cut after any step.
 */
const path = require('path'), crypto = require('crypto'), { isUtf8 } = require('buffer');
const WIN = process.platform === 'win32', KEEP = '.deed';
/* A program that belongs to Windows, by its whole place. By its name alone Windows would first look in the folder in which one stands, and there may lie something from a stranger that is called so too. */
const system = (name) => (WIN ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', name) : name);
/* Two names are one name for Windows if they are alike letter by letter, large or small. That is not quite what JavaScript thinks: a small and a large
   sharp s are two names there, and one here, and so are the two signs for micro. Two letters are a pair only if each leads to the other. Who takes two names for one can write one file over the other. */
const letter = (c) => { const u = c.toUpperCase(), l = c.toLowerCase(); return u.length > 1 ? (l.length === 1 ? l : c) : u > '\x7f' && u.toLowerCase() === c ? u : c; }, key = (p) => (!WIN ? p : /[^\x00-\x7f]/.test(p) ? p.replace(/[^]/g, (c) => (c < '\x80' ? c.toUpperCase() : letter(c))) : p.toUpperCase());
const within = (p, root) => { const a = key(p), b = key(root); return a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep); };
const size = (n) => (n < 1000 ? n + ' B' : n < 1e6 ? +(n / 1e3).toFixed(1) + ' KB' : n < 1e9 ? +(n / 1e6).toFixed(1) + ' MB' : +(n / 1e9).toFixed(1) + ' GB');
const HELD = 'Another program holds it, or you have no right to it.', WHY = { EPERM: HELD, EACCES: HELD, EBUSY: HELD, ENOSPC: 'The drive is full.', EROFS: 'Nothing can be written on this drive.', ENAMETOOLONG: 'The name is too long.', ENOENT: 'It is not there.', ENOTDIR: 'A file stands where a folder should be.', EEXIST: 'It is there already.', EXDEV: 'It lies on another drive.', EMFILE: 'Too many files are open.' };
/* What went wrong, for a person. */
const why = (e) => (e && e.code && WHY[e.code] ? `${e.path || 'A file'}${e.dest ? ` could not be moved to ${e.dest}` : ' could not be reached'}. ${WHY[e.code]}` : (e && e.message) || String(e));

/* ---- texts in files ---- */

/* How letters stand in this file: most are written in UTF-8, some of Windows in two bytes for each letter, some old ones in one. */
const UTF8 = [(t) => Buffer.from(t, 'utf8'), (b) => b.toString('utf8'), 1], WIDE = [(t) => Buffer.from(t, 'utf16le'), (b) => b.toString('utf16le'), 2], BIG = [(t) => Buffer.from(t, 'utf16le').swap16(), (b) => Buffer.from(b.subarray(0, b.length & ~1)).swap16().toString('utf16le'), 2], OLD = [(t) => Buffer.from(t, 'latin1'), (b) => b.toString('latin1'), 1];
const writing = (bytes) => (bytes[0] === 0xff && bytes[1] === 0xfe ? WIDE : bytes[0] === 0xfe && bytes[1] === 0xff ? BIG : isUtf8(bytes) ? UTF8 : OLD);
/* Programs of Windows often speak in the letters of its oldest days. */
const OLDEST = '\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00a2\u00a3\u00a5\u20a7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u2310\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u2561\u2562\u2556\u2555\u2563\u2551\u2557\u255d\u255c\u255b\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u255e\u255f\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u2567\u2568\u2564\u2565\u2559\u2558\u2552\u2553\u256b\u256a\u2518\u250c\u2588\u2584\u258c\u2590\u2580\u03b1\u00df\u0393\u03c0\u03a3\u03c3\u00b5\u03c4\u03a6\u0398\u03a9\u03b4\u221e\u03c6\u03b5\u2229\u2261\u00b1\u2265\u2264\u2320\u2321\u00f7\u2248\u00b0\u2219\u00b7\u221a\u207f\u00b2\u25a0\u00a0';
const spoken = (bytes) => (bytes[0] === 0xff && bytes[1] === 0xfe ? decode(bytes) : isUtf8(bytes) ? bytes.toString('utf8') : [...bytes].map((b) => (b < 128 ? String.fromCharCode(b) : OLDEST[b - 128])).join(''));
const has = (bytes, text) => [writing(bytes), UTF8].some(([write]) => bytes.includes(write(text)));
/* A text changed in a file. It has to stand there exactly once; every other byte stays. */
function change(bytes, old, text) {
  const [write, read, wide] = writing(bytes); if (write === OLD[0] && /[^\x00-\xff]/.test(old + text)) return { times: -1 }; if ((old + text).includes('\n') && bytes.includes(write('\r\n'))) [old, text] = [old, text].map((t) => t.replace(/\r?\n/g, '\r\n'));       // the ends of lines as they are in this file
  const a = write(old), found = []; for (let i = bytes.indexOf(a); i >= 0 && found.length < 1000; i = bytes.indexOf(a, i + 1)) if (i % wide === 0) found.push(i); if (found.length !== 1) return { times: found.length };
  const at = found[0], near = read(bytes.subarray(Math.max(0, at - 4000), at)), after = read(bytes.subarray(at + a.length, at + a.length + 4000)), head = near.slice(near.lastIndexOf('\n') + 1), tail = after.split(/\r?\n/)[0];
  const show = (t) => { const x = (head.length > 60 ? '\u2026' + head.slice(-60) : head) + t + tail; return (x.length > 160 ? x.slice(0, 159) + '\u2026' : x).trim(); };
  return { times: 1, bytes: Buffer.concat([bytes.subarray(0, at), write(text), bytes.subarray(at + a.length)]), line: read(bytes.subarray(0, at)).split('\n').length, before: show(old), after: show(text) };
}
/* Is it as it was said? null when it is, undefined when nobody can know yet, otherwise what is different.
   see(place) looks either at the world or at the imagined one: { k, unsure, bytes() } or null. */
function meets(e, see) {
  const t = see(e.path), sort = e.what === 'folder' ? 'folder' : 'file'; if (t && t.unsure) return t.k === sort && e.what === sort ? null : undefined; if (e.what === 'nothing') return t ? `There is something at ${e.path}.` : null;
  if (!t) return `There is no ${sort} at ${e.path}.`; if (t.k !== sort) return `${e.path} is not a ${sort}.`; return e.what !== 'text' || has(t.bytes(), e.text) ? null : `This text does not stand in ${e.path}: ${e.text}`;
}

/* ---- what is known of places ---- */

/* An entry is { p: name below the root, k: file, folder, link or other, s: size, m: time of last change, h: content, t: where a link leads }.
   A finding is [place, entries], or [place, null] where nothing is. Findings lie one over the other: a later one replaces what an earlier one said. */
function fold(findings, known = new Map()) {
  for (const [root, entries] of findings) { for (const k of [...known.keys()]) if (within(k, key(root))) known.delete(k); if (!entries) { known.set(key(root), { at: root, k: 'nothing' }); continue; } for (const e of entries) { const at = e.p ? path.join(root, e.p) : root; known.set(key(at), { ...e, at }); } }
  return known;
}

module.exports = (fs, { pause = (ms) => new Promise((r) => setTimeout(r, ms)), breathe } = {}) => {
  let last = Date.now(); if (!breathe) breathe = async () => { if (Date.now() - last > 40) { await new Promise((r) => setImmediate(r)); last = Date.now(); } };       // long work lets others have their turn

  /* ---- eyes ---- */
  const sort = (s) => (s.isSymbolicLink() ? 'link' : s.isDirectory() ? 'folder' : s.isFile() ? 'file' : 'other'), DOOR = 'another drive', none = (e) => { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; };
  function there(p) { try { const s = fs.lstatSync(p), k = sort(s); return { k, s: k === 'file' ? s.size : 0, m: s.mtimeMs, c: Math.max(s.mtimeMs, s.ctimeMs || 0, s.birthtimeMs || 0), b: s.birthtimeMs || 0, mode: s.mode }; } catch (e) { return none(e); } }                   // c: when it was last written, came here or got another name. A copy and a thing that was moved keep the day of their last writing. b: when it came to be
  const see = (p) => { try { const k = sort(fs.statSync(p)); return { k, bytes: () => fs.readFileSync(p) }; } catch (e) { return none(e); } };                       // looks through links: for needs and expect, which only look
  const mark = (p) => { try { const s = fs.lstatSync(p, { bigint: true }); return `${s.dev}:${s.ino}`; } catch (e) { return none(e); } }, drive = (p) => mark(p)?.split(':')[0];     // which thing it is, whatever it is called
  const spelled = (p) => { try { return fs.readdirSync(path.dirname(p)).find((n) => key(n) === key(path.basename(p))); } catch (e) { return none(e); } };
  /* What a folder holds, by name. A folder can also be a door to another drive. Windows says so only here, in the list of what a folder holds; asked itself, the
     door looks like any folder. Whoever does not know that goes through it, and in the end deletes what lies behind. */
  const inside = (p) => fs.readdirSync(p, { withFileTypes: true }).map((e) => [e.name, e.isSymbolicLink()]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const real = (p) => { const r = fs.realpathSync.native(p); return r.startsWith('\\\\') && !p.startsWith('\\\\') ? p : r; };                                  // a drive on the network keeps its letter
  /* Is this place a link or a door, or does it lie where it says? */
  const leads = (p) => { const t = there(p); if (!t || t.k !== 'folder' || path.dirname(p) === p) return !!t && t.k === 'link'; try { return key(path.dirname(real(p))) !== key(real(path.dirname(p))); } catch (e) { none(e); return false; } };
  /* The place with its real name: without links on the way to it, in long form, and with the letters large and small as they are. So one place never has two names. */
  function straight(p) { if (path.dirname(p) === p) return p; try { if (!leads(p) && there(p)) return real(p); } catch (e) { if (!e.code) throw e; } const rest = []; let up = p; while (path.dirname(up) !== up) { rest.unshift(path.basename(up)); up = path.dirname(up); try { return path.join(real(up), ...rest); } catch (e) { none(e); } } return p; }
  async function hash(p) { const h = crypto.createHash('sha256'), b = Buffer.allocUnsafe(1 << 20), d = fs.openSync(p, 'r'); try { let n; while ((n = fs.readSync(d, b, 0, b.length, null))) { h.update(b.subarray(0, n)); await breathe(); } } finally { fs.closeSync(d); } return h.digest('base64url'); }
  /* Everything at a place, without what Deed keeps aside there. Links are named and never followed: what they lead to lies elsewhere. */
  async function list(root, { hashed = 0, most = Infinity } = {}) {
    const out = [], first = there(root); if (!first) return null;
    await (async function walk(p, rel, t, door) { if (door && t.k === 'folder') { out.push({ p: rel, k: 'link', t: DOOR }); return; } const e = { p: rel, k: t.k }; if (out.push(e) > most) return; if (t.k === 'file') { e.s = t.s; e.m = t.m; if (t.s <= hashed) try { e.h = await hash(p); const n = there(p); if (!n || n.s !== t.s || n.m !== t.m) delete e.h; /* changed while it was read: then this is not the content of that time */ } catch (x) { if (!x.code || hashed === Infinity) throw x; /* someone holds it; then size and time have to do */ } } else if (t.k === 'link') e.t = fs.readlinkSync(p); else if (t.k === 'folder') { await breathe(); for (const [n, link] of inside(p)) { const c = key(n) !== key(KEEP) && there(path.join(p, n)); if (c) await walk(path.join(p, n), rel ? rel + '/' + n : n, c, link); if (out.length > most) return; } } })(root, '', first, leads(root));
    return out.length > most ? null : out;                                                                            // null also when there is more than somebody wanted to know
  }
  /* What is different now from what is known. How: gone, come or changed. A file whose time is new but whose content is the same has not changed.
     "deep" reads every content again, also where size and time are as they were. */
  async function differ(known, { leave = [], deep = false } = {}) {
    const out = [], skip = (p) => leave.some((l) => within(p, l));
    for (const e of known.values()) {
      await breathe(); if (skip(e.at)) continue; const t = there(e.at); if (e.k === 'nothing') { if (t) out.push({ how: 'come', path: e.at }); continue; } if (!t) { if ((!known.has(key(path.dirname(e.at))) || there(path.dirname(e.at))) && there(path.parse(e.at).root)) out.push({ how: 'gone', path: e.at }); continue; }                   // what lies on a drive that is not there was not taken away by anyone
      if (e.k === 'link' && e.t === DOOR ? !leads(e.at) : t.k !== e.k || (e.k === 'link' && fs.readlinkSync(e.at) !== e.t)) { out.push({ how: 'changed', path: e.at }); continue; } if (e.k === 'file' && (t.s !== e.s || ((t.m !== e.m || (deep && e.h)) && !(e.h && (await hash(e.at)) === e.h)))) out.push({ how: 'changed', path: e.at });
      if (e.k === 'folder') for (const n of fs.readdirSync(e.at)) { const c = path.join(e.at, n); if (!known.has(key(c)) && key(n) !== key(KEEP) && !skip(c)) out.push({ how: 'come', path: c }); }
    }
    return out;
  }
  const free = (p) => { for (let d = p; ; d = path.dirname(d)) { try { const v = fs.statfsSync(d); return v.bavail * v.bsize; } catch (e) { if (path.dirname(d) === d) return Infinity; } } };

  /* ---- hands ---- */
  function press(p) { const { mode } = fs.lstatSync(p), fixed = !(mode & 0o200); if (fixed) fs.chmodSync(p, mode | 0o200); const h = fs.openSync(p, 'r+'); try { fs.fsyncSync(h); } finally { fs.closeSync(h); } if (fixed) fs.chmodSync(p, mode); }        // down to the disk itself, not only as far as the memory of Windows
  function lay(p, bytes) { const h = fs.openSync(p, 'wx'); try { for (let n = 0; n < bytes.length;) n += fs.writeSync(h, bytes, n); fs.fsyncSync(h); } finally { fs.closeSync(h); } }
  function keep(p, value) { const t = p + '.new', h = fs.openSync(t, 'w'); try { fs.writeSync(h, JSON.stringify(value)); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(t, p); }       // a record is either the old one or the new one
  const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
  /* The one step by which things change place. Windows lets nobody rename a file for a moment while a virus scanner looks at it. That passes. */
  async function move(a, b) {
    if (!there(a)) throw new Error(`${a} is not there any more.`); if (!there(path.dirname(b))) throw new Error(`The folder ${path.dirname(b)} is not there any more.`);
    for (let i = 0; ; i++) { if (there(b) && !(key(a) === key(b) && mark(a) === mark(b))) throw new Error(`Something is in the way at ${b}.`); try { return fs.renameSync(a, b); } catch (e) { if (i > 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code) || !there(a)) throw e; await pause(Math.min(15 * 2 ** i, 2000)); } }
  }
  /* A copy, each file compared with its source by its whole content and pressed to the disk. Gives what the copy is. */
  async function copy(from, to, tell = () => {}) {
    const out = [];
    await (async function one(a, b, rel, door) {
      let t = there(a); if (!t) throw new Error(`${a} is not there any more.`); if (door && t.k === 'folder') throw new Error(`${a} is a door to another drive and cannot be copied.`);
      if (t.k === 'folder') { fs.mkdirSync(b); out.push({ p: rel, k: 'folder' }); for (const [n, link] of inside(a)) await one(path.join(a, n), path.join(b, n), rel ? rel + '/' + n : n, link); return; }
      if (t.k === 'link') { const lead = fs.readlinkSync(a), folder = see(a)?.k !== 'file'; try { fs.symlinkSync(lead, b, folder && path.isAbsolute(lead) ? 'junction' : folder ? 'dir' : 'file'); } catch (e) { if (e.code !== 'EPERM') throw e; throw new Error(`${a} is a link, and Windows does not let you make a link of this kind.`); } out.push({ p: rel, k: 'link', t: fs.readlinkSync(b) }); return; }
      if (t.k !== 'file') throw new Error(`${a} is neither a file nor a folder and cannot be copied.`);
      for (let i = 0; ; i++) { if (i) fs.unlinkSync(b); await fs.promises.copyFile(a, b, 1); const h = await hash(a), same = h === (await hash(b)), now = there(a); if (same && now && now.s === t.s && now.m === t.m) { press(b); const c = there(b); out.push({ p: rel, k: 'file', s: c.s, m: c.m, h, ...(c.m !== t.m ? { o: t.m } : {}) }); break; } if (i > 3) throw new Error(`${a} changes all the time and cannot be copied.`); t = now || t; }
      tell(out.length); await breathe();
    })(from, to, '', leads(from));
    return out;
  }
  /* A program seldom presses to the disk what it writes, and a power cut a little later could still take it. So it is done for it here. Gives false when it
     could not be done for all, for example because there are too many. */
  async function firm(p) { const l = ((await list(p)) || []).filter((e) => e.k === 'file'); if (l.length > 2000) return false; let all = true; for (const e of l) { const f = e.p ? path.join(p, e.p) : p; if (!(there(f)?.mode & 0o200)) { all = false; continue; } try { press(f); } catch (x) { if (!x.code) throw x; all = false; } await breathe(); } return all; }
  /* Deletes, and only what lies inside a folder of Deed's own. A link is taken away without touching what it leads to. */
  async function drop(p, base, door) {
    if (!within(p, base) || key(p) === key(base)) throw new Error('This does not belong to Deed: ' + p); const t = there(p); if (!t) return;
    if (t.k === 'folder' && !door) for (const [n, link] of inside(p)) await drop(path.join(p, n), base, link);
    for (let i = 0; ; i++) { try { if (t.k === 'folder') fs.rmdirSync(p); else fs.unlinkSync(p); break; } catch (e) { if (e.code === 'ENOENT') break; if (i > 7) throw e; await pause(15 * 2 ** i); } } await breathe();
  }
  return { fs, there, leads, inside, see, mark, drive, spelled, straight, hash, list, differ, free, press, lay, keep, read, move, copy, firm, drop, breathe, pause };
};
const decode = (bytes) => writing(bytes)[1](bytes).replace(/^\ufeff/, '');                                   // a text as a person wrote it, whatever program they used
Object.assign(module.exports, { key, within, size, why, has, change, meets, fold, decode, spoken, system, KEEP });
