/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Womb: anything may be tried in shelter. What forms there is born whole into the real folder, or it is let go.
 *
 *   shelter    a full copy of a folder, beside it on the same drive, with a record of how everything was
 *   changes    what has formed, changed, moved or ended in it, found by looking at the files and not by asking the program
 *   birth      all chosen changes pass into the real folder as one: either every one of them is there, or none is
 *   back       a birth is taken back by a further act of the same kind. Nothing is ever run backwards
 *
 * How a birth stays whole. First every new content is laid ready beside the folder and checked. Then the plan is written down
 * and pressed to the disk. Only then files change places, one after the other, each by a single renaming, and what they replace
 * is kept. The birth has happened in the one moment in which the new record of the shelter takes the place of the old one, and
 * not before. If anything fails until then, everything already moved is moved home. If the computer goes dark in the middle, the
 * plan is still there, and the next start moves everything home. What a person has changed in the folder since then is theirs and
 * stays where it is. tests/test.js cuts it off at every single call to the file system.
 *
 * Nothing is imported. DESIGN.md tells how it was formed.
 */
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');

/* The list belongs to the person and not to this folder: whoever unpacks a newer Womb elsewhere still finds every shelter, and all of them know of each other. */
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const WIN = process.platform === 'win32', HOME = '.womb', ME = `${process.env.USERNAME || process.env.USER}@${os.hostname()}`, DATA = process.env.WOMB_DATA || (WIN ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Womb') : path.join(os.homedir(), '.local', 'share', 'womb')), SYSTEM = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
/* What stands beside the shelters: a note for whoever finds the folder, and two for git. It must neither take in the copies nor clean them away. And if it is called in a
   shelter, it must not climb up to a repository above it and work on the real files there. */
const NOTES = { 'What this is.txt': 'Womb works here. Each folder beside this note is the shelter of a folder: a copy in which something is tried,\r\nand what its births have replaced. Let a shelter go in Womb itself. If you delete it by hand, what was not born\r\nis gone, no birth can be taken back, and a birth that was cut off can not be mended any more.\r\n', '.gitignore': '*\n', '.git': 'gitdir: no repository here\n' };
/* For Windows two names are the same if they differ only in large and small letters. It compares sign by sign, by a table of its own. A sign is small only if its large one leads back to
   it: ı is not i, ς is not σ, µ is not μ. And the letters that came into Unicode after that table was made are not in it. tests/test.js asks Windows about all odd ones, and in each run about one in nine of the others. */
const LATE = /[\u019b\u023f\u0240\u0252\u025c\u0261\u0264-\u0266\u026a\u026c\u0282\u0287\u029d\u029e\u037f\u03f3\u0524-\u052f\u10c7\u10cd\u10d0-\u10ff\u13a0-\u13fd\u1c89\u1c8a\u1c90-\u1cbf\u1d8e\u2c2f\u2c5f\u2c70\u2c7e\u2c7f\u2ceb-\u2cf3\u2d27\u2d2d\ua660\ua661\ua698-\ua69b\ua78d-\ua7f6\uab53-\uabbf]/;
const large = (c) => { const u = c.toUpperCase(), l = c.toLowerCase(); return LATE.test(c) ? c : u.length > 1 ? (l.length > 1 ? c : l) : u === c || u.toLowerCase() === c ? u : c; }, key = (p) => (!WIN ? p : /^[\0-\x7f]*$/.test(p) ? p.toUpperCase() : p.replace(/[^]/g, large));
const there = (p) => { try { return fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
const slash = (p) => p.split(path.sep).join('/'), last = path.posix.basename, dirOf = (p) => (p.includes('/') ? path.posix.dirname(p) : ''), sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), names = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ` and ${l.length - 8} more` : '');
/* Windows lets no one rename or read a file for a moment while a virus scanner or an indexer looks at it. That passes. */
const HELD = ['EPERM', 'EBUSY', 'EACCES']; function again(f, times = 8) { for (let i = 0; ; i++) { try { return f(); } catch (e) { if (i >= times || !HELD.includes(e.code)) throw e; sleep(15 * 2 ** i); } } }
/* free: the place must be empty, and it is looked at again before every attempt, because a renaming would replace a file that someone put there in the meantime, even if a folder is moved */
const move = (a, b, times, free) => again(() => { if (free && there(b)) throw free; fs.renameSync(a, b); }, times), read = (f) => { const t = again(() => fs.readFileSync(f, 'utf8'), 5); try { return JSON.parse(t); } catch { throw new Error(`What Womb wrote down in ${f} is damaged.`); } };
/* A folder is taken away if it is empty (only for a plan of an earlier Womb). If something is in it, it stays; if it is not there, all is well. A link that stands there now is not ours. */
const clear = (d, times) => { if (there(d)?.isSymbolicLink()) return; try { again(() => fs.rmdirSync(d), times); } catch (e) { if (!['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(e.code)) throw e; } };
/* Where one may take something away, one may perhaps put nothing back. A renaming onto itself needs the right to both and changes nothing: so it is tried first. */
const trial = (p, times) => move(p, p, times);
/* An empty folder goes as it is, with its rights and its marks, so that it can come back. If something is in it, or comes into it or into its place at this very moment, that stays. */
const bare = (d) => !!there(d)?.isDirectory() && !fs.readdirSync(d).length, carry = (a, b, times) => { if (!bare(a)) return; trial(a, times); move(a, b, times); if (!bare(b)) move(b, a, times, new Error(`Someone put something in the place of ${a} at this very moment.`)); };
/* A record is either the old one or the new one, whatever happens. From the renaming on it is the new one, so nothing that comes after it may fail any more. */
function press(f, how) { const h = again(() => fs.openSync(f, how)); try { fs.fsyncSync(h); } finally { fs.closeSync(h); } }
function write(f, v) { const t = f + '.new', h = again(() => fs.openSync(t, 'w')); try { fs.writeFileSync(h, JSON.stringify(v)); fs.fsyncSync(h); } finally { fs.closeSync(h); } move(t, f); try { press(WIN ? f : path.dirname(f), WIN ? 'r+' : 'r'); } catch { /* then its new name reaches the disk a little later */ } }
const hash = (f, how = 'r') => { const h = crypto.createHash('sha256'), b = Buffer.allocUnsafe(1 << 20), d = fs.openSync(f, how); try { let n; while ((n = fs.readSync(d, b, 0, b.length, null))) h.update(b.subarray(0, n)); } finally { fs.closeSync(d); } return h.digest('hex'); };
const whole = (p, o, how) => { const s = there(p); return !!s && s.isFile() && s.size === o.size && hash(p, how) === o.h; }, still = (s) => ({ size: s.size, m: s.mtimeMs, c: s.ctimeMs });
/* What has the same size, the same time, and the same time of change, which Windows keeps by itself, seems untouched. A drive that does not keep it (many a stick) proves nothing this way; there the
   content decides. It also decides everywhere before something is done: a program that writes through mapped memory leaves no trace in the times, nor does one that writes twice in a moment. */
const same = (a, b) => a.size === b.size && a.m === b.m && a.c === b.c && a.c > 0;
/* What went wrong, in words, and at which file. */
const why = (e, what) => ({ ENOSPC: 'There is no room left on this drive.', EBUSY: `${what} is held open by another program.`, EPERM: `${what} is held open by another program, or you have no right to it.`, EACCES: `${what} is held open by another program, or you have no right to it.`, EXDEV: `${what} lies on another drive.`, UNKNOWN: `${what} cannot be read. If it is kept in a cloud, it may not be on this computer now.` }[e.code] || (e.code ? `The computer says: ${e.message}.` : e.message)), at = (what, f) => { try { return f(); } catch (e) { throw e.code ? new Error(why(e, what)) : e; } };

/* ---- only one at a time ---------------------------------------------------------------------------- */

/* Asks Windows to open a file for no one else. That fails as long as any program has it open. */
const ALONE = WIN ? 0x10000000 : 0;

/* Takes a file for this program alone, or gives null when another has it. The system lets go of it when a program ends, however it ends. */
function grip(f) {
  if (WIN) { try { const h = fs.openSync(f, fs.constants.O_RDWR | fs.constants.O_CREAT | ALONE); return () => fs.closeSync(h); } catch (e) { if (e.code === 'EBUSY') return null; throw e; } }
  for (;;) { try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return () => fs.rmSync(f, { force: true }); } catch (e) { if (e.code !== 'EEXIST') throw e; try { process.kill(+fs.readFileSync(f, 'utf8'), 0); return null; } catch (x) { if (x.code === 'EPERM') return null; fs.rmSync(f, { force: true }); } } }
}
/* While one Womb moves files, no other may mend, move or copy. And while anything works in a shelter, a program or a passage, every Womb knows it, even one on another computer. */
let mine = null; const unlock = () => { mine?.(); mine = null; }, user = (w) => path.join(w.dir, 'running'), alone = (f) => (w, ...a) => { lock(); try { const free = at('The shelter', () => grip(user(w))); if (!free) throw new Error('Something still runs in this shelter. Wait until it has ended.'); try { return f(w, ...a); } finally { free(); } } finally { unlock(); } };
/* It lies in a folder that is never looked into, so that even the folder of Womb itself can be sheltered. */
function lock(times = 24) { if (mine) throw new Error('Womb is making a shelter. Wait until it is ready.'); fs.mkdirSync(path.join(DATA, HOME), { recursive: true }); for (let i = 0; !(mine = grip(path.join(DATA, HOME, 'lock'))); i++) { if (i >= times) throw new Error('Another Womb is at work right now. Try again when it has finished.'); sleep(250); } }
const runs = (w) => { try { if (!there(user(w))) return false; const g = grip(user(w)); g?.(); return !g; } catch { return false; } }, journal = (w) => path.join(w.dir, 'journal.json');
const hold = (w) => { if (there(journal(w))) throw new Error('A birth from this shelter is not finished yet. Look again first.'); const free = at('The shelter', () => grip(user(w))); if (!free) throw new Error('Something still runs in it. Wait until it has ended.'); return free; };

/* ---- looking ------------------------------------------------------------------------------------------ */

/* Everything in a folder: files, folders, and apart from them what Womb does not carry: links, which are never followed because what they point to lies elsewhere,
   what was left out, and shelters. A file that ends while we look is not there. */
function look(root, leave = []) {
  const files = new Map(), dirs = new Set(), apart = [], out = leave.map((l) => match(l, true)), list = (r) => fs.readdirSync(path.join(root, r), { withFileTypes: true }), gone = (f) => { try { return f(); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
  (function walk(rel, all) { for (const e of all) {
    const r = rel ? rel + '/' + e.name : e.name, aside = (kind) => apart.push({ path: r, kind }); if (key(e.name) === key(HOME)) aside('womb'); else if (out.some((f) => f(r))) aside('left out'); else if (e.isSymbolicLink()) aside('link');
    else if (e.isDirectory()) { const inside = at(r, () => gone(() => list(r))); if (inside) { dirs.add(r); walk(r, inside); } else if (r.includes('\ufffd')) aside('no name'); } else if (e.isFile()) { const s = at(r, () => gone(() => again(() => fs.lstatSync(path.join(root, r)), 3))); if (s) files.set(r, still(s)); else if (r.includes('\ufffd')) aside('no name'); } else aside('no file'); } })('', list(''));
  return { files, dirs, apart };
}
/* "src", "src/*.js", "**\/*.log": a name stands for itself and for everything in it. Where something is left out, a name without a slash is meant wherever it stands: "*.tmp" also in folders. */
function match(p, anywhere) { const free = anywhere && !/[\\/]./.test(p); p = key(slash(p).replace(/^\.\//, '').replace(/\/+$/, '')); const r = new RegExp((free ? '^(?:.*/)?' : '^') + p.split(/(\*\*\/?|\*|\?)/).map((x) => (x === '**/' ? '(?:.*/)?' : x === '**' ? '.*' : x === '*' ? '[^/]*' : x === '?' ? '[^/]' : x.replace(/[.+^${}()|[\]\\]/g, '\\$&'))).join('') + '(?:/.*)?$', 's'); return (s) => r.test(key(s)); }
/* Which of before is which of now: first by the very same name, then by a name that is the same for Windows. Two names that only a program takes for one are never mixed up. */
function pair(before, now) {
  const met = [], gone = new Map(before), came = new Map(now), meet = (p, q) => { met.push([p, gone.get(p), q, came.get(q)]); gone.delete(p); came.delete(q); }; for (const p of before.keys()) if (came.has(p)) meet(p, p);
  const by = new Map([...came.keys()].map((q) => [key(q), q])); for (const p of [...gone.keys()]) { const q = by.get(key(p)); if (q !== undefined && came.has(q)) meet(p, q); } return { met, gone, came };
}
const set = (l) => new Map([...l].map((p) => [p, p]));
/* The content of a file. It is read once as long as the file stands still, and anew before anything is done. null: it ended while we looked. '': a program holds it, so no one can know it yet. */
const sums = new Map(), mark = (p, s) => [p, s.size, s.m, s.c].join('|'); function content(p, s, anew) { const k = mark(p, s); let h = anew ? '' : sums.get(k); if (!h) { try { h = again(() => hash(p), anew ? 4 : 0); } catch (e) { if (e.code === 'ENOENT') return null; if (!HELD.includes(e.code)) throw e; h = ''; } if (sums.size > 2e5) sums.clear(); sums.set(k, h); } return h; }

/* ---- where the shelters are ------------------------------------------------------------------------------ */

/* One small file tells of each shelter, so that two Wombs never write over each other's list. The folder is always the one beside the shelter: it is found even if the drive has another letter now. */
const card = (id) => path.join(DATA, id + '.json'), inside = (f, l) => { if (l.flat(3).some((p) => String(p).split(/[\\/]/).includes('..'))) throw new Error(`What stands in ${f} leads elsewhere, so Womb did not write it.`); };      // whoever may write beside the folder may have put it there
const state = (dir) => { const f = path.join(dir, 'state.json'), s = read(f); inside(f, [path.basename(s.folder)]); return { ...s, dir, work: path.join(dir, 'work'), folder: path.join(dir, '..', '..', path.basename(s.folder)) }; }, put = ({ dir, work, other, ...s }) => write(path.join(dir, 'state.json'), s);
const cards = () => { let l; try { l = fs.readdirSync(DATA).filter((f) => f.endsWith('.json')); } catch { return []; } return l.map((f) => { try { return { ...read(path.join(DATA, f)), id: f.slice(0, -5) }; } catch { return { id: f.slice(0, -5) }; } }); };
const known = () => cards().flatMap((c) => { try { return [{ ...state(c.dir), id: c.id, other: !!c.other }]; } catch { return []; } }).sort((a, b) => a.made - b.made), list = () => known().filter((w) => w.phase !== 'making' && !w.other);
/* What cannot be reached now is passed over and not forgotten: its drive may come back. But it is said, in whole sentences. What was deleted by hand is not missed. */
function lost() {
  const away = [], out = []; for (const c of cards()) if (!c.other) try { state(c.dir); } catch {
    if (!c.dir) { out.push(`The note about the shelter ${c.id} is damaged. Drop its folder on Womb, and it is found again.`); continue; }
    let here = null, up = null; try { here = there(c.dir); up = there(path.join(c.dir, '..', '..')); } catch { /* a drive that is locked, or a network that is away */ } if (here) out.push(`The record of the shelter ${c.id} is damaged. What was tried in it, and what its births replaced, lies in ${c.dir}.`); else if (!up) away.push(c.dir); }
  if (away.length) out.push(`Not reached now: ${away.join(', ')}. The drive may not be here, or a folder above has another name now. Then drop the folder itself on Womb, and its shelters are found again.`); return out;
}
/* Takes in what this person made beside a folder and what is not in the list, for example because the drive has another letter now. What someone else made there stays theirs. Only
   when a birth was cut off in it, a note is taken of it: that has to go home, whoever began it. And if someone copied the folder above, there are two of one name: then each gets a note.
   Gives what is to be said about the others: one of them may be this person's own, made on another computer. */
function adopt(folder) {
  const home = path.join(path.dirname(path.resolve(folder)), HOME), spot = (d) => { try { return key(fs.realpathSync.native(d)); } catch { return key(d); } }, stands = (c) => { try { return !!state(c.dir); } catch { return false; } }, others = []; let l = []; try { l = fs.readdirSync(home); } catch { return others; } fs.mkdirSync(DATA, { recursive: true });
  for (const id of l) { let w; try { w = state(path.join(home, id)); } catch { continue; } const other = w.by !== ME; if (other && key(w.folder) === key(path.resolve(folder))) others.push(`Beside this folder lies a shelter that ${w.by} made: ${w.dir}. Womb leaves it to them.`); if (other && !there(journal(w))) continue; const all = cards(), here = spot(w.dir), c = all.find((x) => x.dir && spot(x.dir) === here); if (c && key(c.dir) === key(w.dir)) continue;
    let n = c?.id || id; for (let i = 2; !c && all.some((x) => x.id === n && stands(x)); i++) n = `${id} (${i})`; write(card(n), other ? { dir: w.dir, other } : { dir: w.dir }); } return others;
}
/* By its whole name, by its folder, by the name of the folder, or by how its name begins. The newest is meant if there are several of one folder. */
function find(name, l = list()) {
  if (!l.length) throw Object.assign(new Error('There is no shelter.'), { none: true }); if (!name) return l.at(-1); const full = key(path.resolve(name)), k = key(name), s = [(x) => x.id === name, (x) => key(x.folder) === full, (x) => key(path.basename(x.folder)) === k, (x) => key(x.id).startsWith(k)].map((f) => l.filter(f)).find((x) => x.length);
  if (!s) throw Object.assign(new Error(`There is no shelter called ${name}.`), { none: true }); if (new Set(s.map((x) => key(x.folder))).size > 1) throw new Error(`Several shelters are called ${name}: ${s.map((x) => x.id).join(', ')}. Write the whole name of the one you mean.`); return s.at(-1);
}
const base = (w) => { const b = read(path.join(w.dir, state(w.dir).base)); return { files: new Map(b.files), dirs: new Set(b.dirs), apart: b.apart }; }, flat = (b) => ({ files: [...b.files], dirs: [...b.dirs], apart: b.apart });

/* ---- the shelter -------------------------------------------------------------------------------------------- */

/* What only some may read in the folder, only they may read in the copy and in what is born: a folder can have rights of its own, and so can everything in it. Robocopy, a part of Windows, carries them
   over. Told so, it carries nothing else but the marks of folders, adds nothing and looks into no link. top: only those of the folder itself. lightly: it does no harm if it cannot be done. Gives whether it was. */
function rights(from, to, top, lightly) {
  if (!WIN) { fs.chmodSync(to, fs.statSync(from).mode & 0o777); return true; } const r = spawnSync(path.join(SYSTEM, 'Robocopy.exe'), [from, to, '/E', '/XJ', '/XL', '/SECFIX', '/COPY:S', '/R:0', '/W:0', '/NP', '/NFL', '/NDL', '/NJH', '/NJS', ...(top ? ['/LEV:1'] : [])], { windowsHide: true, encoding: 'latin1' });
  if ((r.status !== null && r.status < 8 && !/\(0x[0-9a-f]+\)/i.test(r.stdout)) || !(fs.lstatSync(to).ctimeMs > 0)) return true; if (lightly) return false;      // null: it could not be started. It can end as if all were well and have written an error. And a drive that keeps no time of change, as many a stick, keeps no rights
  /* in many a network no one may set rights. Then it is enough that nothing differs */
  const c = spawnSync(path.join(SYSTEM, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; $a=$env:WOMB_FROM; $b=$env:WOMB_TO; $n=0; function acl($p){ (Get-Acl -LiteralPath $p).Sddl -replace '^[^(]*','' }; $l=@($b); if(!$env:WOMB_TOP){ $l+=Get-ChildItem -LiteralPath $b -Recurse -Force | % { $_.FullName } }; foreach($q in $l){ $p=$a+$q.Substring($b.Length); if((Test-Path -LiteralPath $p) -and (acl $p) -ne (acl $q)){ $n++ } }; $n"], { windowsHide: true, encoding: 'utf8', env: { ...PLAIN, WOMB_FROM: path.toNamespacedPath(from), WOMB_TO: path.toNamespacedPath(to), WOMB_TOP: top ? '1' : '' } });
  if (c.stdout?.trim() === '0') return true; throw new Error(!/^\d+\s*$/.test(c.stdout) ? 'Windows does not say now who may read what is here, so it could not be kept as closed as it is. Try again later.' : 'Something here is closed to others, and Windows does not let that be carried over, so they could read it there. If you leave out what is closed to others, it can be done.');
}
/* Step by step, so that a page can show how far it is and stop it. */
function* making(folder, { leave = [] } = {}) {
  folder = path.resolve(folder); let s = there(folder); if (s && s.isSymbolicLink()) { folder = fs.realpathSync.native(folder); s = there(folder); }      // reached by a link: the copy belongs beside the folder itself
  if (!s) throw new Error('There is no such folder: ' + folder); if (!s.isDirectory()) throw new Error('This is a file and not a folder: ' + folder); const parent = path.dirname(folder), home = path.join(parent, HOME); if (parent === folder) throw new Error('A whole drive cannot be sheltered. Choose a folder on it.');
  if (key(folder).split(path.sep).includes(key(HOME)) && path.basename(folder) !== 'work') throw new Error('This is the inside of a shelter. Its place to work is the folder named work.');
  lock(); let dir = null, free = null, ready = false;
  try {
    adopt(folder); for (const w of known()) if (key(w.folder) === key(folder)) { const r = cure(w); if (r && r.stuck.length) throw new Error(unfinished(r)); if (there(journal(w))) throw new Error('Another Womb is just moving files in this folder. Try again when it has finished.'); } sweep(home);
    const t = new Date(), stamp = [t.getFullYear(), t.getMonth() + 1, t.getDate(), t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, '0')).join(''), id = `${[...path.basename(folder)].slice(0, 60).join('')}-${stamp.slice(0, 8)}-${stamp.slice(8)}-${crypto.randomBytes(2).toString('hex')}`;
    const was = look(folder, leave), size = [...was.files.values()].reduce((n, f) => n + f.size, 0), files = new Map(), work = path.join(home, id, 'work'), twin = (p) => new Error(`Two names in this folder are the same for Windows: ${p}. A copy cannot hold both. Leave this name out.`); let n = 0;
    try { fs.mkdirSync(path.join(home, id), { recursive: true }); } catch (e) { throw new Error(`The shelter needs a place beside the folder, in ${parent}. It cannot be made there. ${why(e, parent)}`); } dir = path.join(home, id);
    try { const v = fs.statfsSync(dir); if (v.bavail * v.bsize < size * 1.02 + 5e7) throw new Error(`There is not enough room on this drive for a copy of ${Math.round(size / 1e6)} MB.`); } catch (e) { if (!e.code) throw e; }
    const record = { dir, id, by: ME, folder, leave, made: Date.now(), phase: 'making', births: 0, size, count: was.files.size, base: 'base.json' }; put(record); write(card(id), { dir }); free = grip(user({ dir }));      // from here on the next start knows what to take away
    rights(folder, dir, true); for (const f in NOTES) if (!there(path.join(home, f))) fs.writeFileSync(path.join(home, f), NOTES[f]);
    fs.mkdirSync(work); const shut = rights(DATA, work, true, true);      // until each thing has the rights that it has in the folder, the copy is as closed as the list of this person
    for (const d of was.dirs) { try { fs.mkdirSync(path.join(work, d)); } catch (e) { throw e.code === 'EEXIST' ? twin(d) : e; } }
    if (!shut) { const l = [...was.files.keys()].map((p) => path.join(work, p)); for (const f of l) fs.writeFileSync(f, ''); rights(folder, work); for (const f of l) fs.rmSync(f, { force: true }); }      // where that cannot be, empty files show whether something is closed, before any content is there
    for (const [p, f] of was.files) { const from = path.join(folder, p), to = path.join(work, p); let now = f;
      for (let i = 0; ; i++) { try { again(() => fs.copyFileSync(from, to, i ? 0 : fs.constants.COPYFILE_EXCL), 5); } catch (e) { if (e.code === 'EEXIST') throw twin(p); if (there(from)) throw new Error(`${why(e, p)} Close it, or leave this name out. Nothing was sheltered.`); } const s = there(from); if (!s) { now = null; fs.rmSync(to, { force: true }); break; } const after = still(s); if (after.size === now.size && after.m === now.m) break; if (i > 4) throw new Error(`${p} changes all the time and cannot be copied. Leave this name out, or wait.`); now = after; }
      if (now) { if (!(fs.statSync(to).mode & 0o200)) fs.chmodSync(to, 0o666); files.set(p, { h: hash(to), size: fs.lstatSync(to).size, out: now }); } yield { share: ++n / was.files.size, path: p }; }
    rights(folder, work); for (const [p, f] of files) { f.in = still(fs.lstatSync(path.join(work, p))); yield { share: 1, path: p }; }
    write(path.join(dir, 'base.json'), flat({ files, dirs: was.dirs, apart: was.apart })); put({ ...record, phase: 'sheltered' }); ready = true; free?.(); return { ...state(dir), missed: leave.filter((l) => !was.apart.some((a) => match(l, true)(a.path))) };
  } finally { if (!ready && dir) try { free?.(); discard(dir); } catch { /* the next start takes it away */ } unlock(); }
}
const shelter = (folder, o = {}) => { const g = making(folder, o); for (;;) { const r = g.next(); if (r.done) return r.value; o.tell?.(r.value.share, r.value.path); } };
/* If the power went off soon after the copy was made, there may be empty places in it that no size and no time betrays. To press every file to the disk would take several times
   as long as the copying. So the first time after a start of the computer the copy is read once: what still has its size and its times must still have its content. If it has not, a program may have
   changed it without a trace just as well. So it stands among the changes, but it is only born when a person has said so. */
function* proving(w) { const bad = []; for (const [p, f] of base(w).files) { const q = path.join(w.dir, 'work', p), s = there(q); if (s && same(still(s), f.in)) { const h = at(p, () => content(q, still(s))); if (h === '') throw new Error(`${why({ code: 'EBUSY' }, p)} Close it first. Until then it is not known whether the copy is whole.`); if (h !== null && h !== f.h) bad.push(p); } yield; } fs.writeFileSync(path.join(w.dir, 'proven'), JSON.stringify(bad)); }
const doubt = (w) => w.made < Date.now() - os.uptime() * 1000 && !there(path.join(w.dir, 'proven')), damaged = (w) => { try { return read(path.join(w.dir, 'proven')); } catch { return []; } };
/* First the whole shelter gets another name, which Windows allows only if nothing in it is in use. So it goes as one, or it stays as it is. */
function discard(dir) { move(dir, dir + '.gone', 6); for (const c of cards()) if (c.dir && key(c.dir) === key(dir)) fs.rmSync(card(c.id), { force: true }); sweep(path.dirname(dir)); }
/* What one may only read can be deleted if its folder allows it, but not with every Node.js. Then each folder gets the rights of a new one. Not all at once, for that would follow links.
   What is left of a birth is first closed to all but its owner: if it cannot go because a program holds it, nothing that was private is open there */
function erase(d, more) { const away = () => fs.rmSync(d, { recursive: true, force: true, ...more }); try { away(); } catch { if (WIN) for (const x of ['', ...look(d).dirs]) spawnSync(path.join(SYSTEM, 'icacls.exe'), [path.join(d, x), ...(x || more ? ['/reset'] : ['/inheritance:r', '/grant:r', '*S-1-3-4:(OI)(CI)F']), '/Q'], { windowsHide: true }); away(); } }
function sweep(home) { const empty = (d) => { try { return fs.readdirSync(d).every((f) => f === 'state.json.new'); } catch { return false; } }, wipe = (d) => erase(d, { maxRetries: 5, retryDelay: 100 });
  try { for (const f of fs.readdirSync(home)) if (f.endsWith('.gone') || empty(path.join(home, f))) try { wipe(path.join(home, f)); } catch { /* it goes the next time, and does not keep the others */ } if (fs.readdirSync(home).every((f) => Object.hasOwn(NOTES, f))) { for (const f in NOTES) fs.rmSync(path.join(home, f), { force: true }); fs.rmdirSync(home); } } catch { /* there is no such folder any more */ } }

/* ---- what has changed ---------------------------------------------------------------------------------- */

/* The files that are Womb's own in a shelter, beside the copy. */
const OWN = /^(work|running|proven|\.womb|(state|base|journal)\.json(\.new)?|birth-\d+(-.*)?)$/;
/* A short sign for what was seen in a shelter: whoever has seen one list has not seen another. */
const seal = (c) => crypto.createHash('sha256').update(JSON.stringify([c.list.map((x) => [x.how, x.path, x.from, x.h, x.dir]), c.apart.map((x) => [x.kind, x.path])])).digest('hex').slice(0, 20);
/* What stands in the shelter against how it was. Nothing is believed that a program says about itself. all: every file is read, also those that seem untouched, and what is found so is remembered. held: it cannot be read now. torn: see above. */
function changes(w, b = base(w), all = false) {
  const work = path.join(w.dir, 'work'); if (!there(work)) throw new Error('The copy is not there any more. Someone deleted it by hand. Nothing more can be born from it.');
  const now = look(work, w.leave), out = [], torn = new Set(damaged(w)), { met, gone, came } = pair(b.files, now.files), by = new Map(), d = pair(set(b.dirs), set(now.dirs));
  /* where a link stands now, which is never born, nothing has ended: half of that change would be worse than none */
  const shut = new Set(now.apart.map((a) => key(a.path))), hidden = (p) => { for (let x = p; x; x = dirOf(x)) if (shut.has(key(x))) return true; return false; }; if (shut.size) for (const l of [gone, d.gone]) for (const p of [...l.keys()]) if (hidden(p)) l.delete(p);
  /* what a program wrote beside the copy, as ..\report.pdf, is not born either */
  for (const f of fs.readdirSync(w.dir)) if (!OWN.test(f)) now.apart.push({ path: '../' + f, kind: 'beside' });
  for (const [p, f, q, n] of met) { const other = last(p) !== last(q), calm = same(n, f.in), at = path.join(work, q), k = mark(at, n), odd = torn.has(p), h = calm && !all && !odd && sums.get(k) !== '' ? sums.get(k) ?? f.h : content(at, n, all); if (calm && !odd && h === f.h) sums.delete(k); if (h === null) gone.set(p, f); else if (h !== f.h) out.push({ how: 'changed', path: q, ...(p === q ? {} : { from: p }), h, size: n.size, was: f.size, ...(h ? {} : { held: true }), ...(calm && odd ? { torn: true } : {}) }); else if (other) out.push({ how: 'moved', path: q, from: p, h, size: n.size }); }
  /* the same content that left one place and came to another has moved */
  for (const [p, g] of gone) if (g.size) { const l = by.get(g.h); if (l) l.push(p); else by.set(g.h, [p]); }
  for (const [p, n] of came) { const h = content(path.join(work, p), n, all); if (h === null) continue; const l = (h && n.size && by.get(h)) || []; if (l.length) { const from = l.splice(Math.max(0, l.findIndex((g) => last(g) === last(p))), 1)[0]; gone.delete(from); out.push({ how: 'moved', path: p, from, h, size: n.size }); } else out.push({ how: 'formed', path: p, h, size: n.size, ...(h ? {} : { held: true }) }); }
  for (const [p, g] of gone) out.push({ how: 'ended', path: p, size: g.size }); for (const [p, , q] of d.met) if (last(p) !== last(q)) out.push({ how: 'moved', path: q, from: p, dir: true }); for (const p of d.came.keys()) out.push({ how: 'formed', path: p, dir: true }); for (const p of d.gone.keys()) out.push({ how: 'ended', path: p, dir: true });
  out.sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0)); return { list: out, links: b.apart.filter((a) => a.kind === 'link').map((a) => a.path), odd: b.apart.filter((a) => /^no /.test(a.kind)), apart: now.apart, seen: now.files };
}
/* What changed in the real folder in the meantime: by someone else, or by the program, if it reached out of the shelter. What was left out is only seen when it ends or comes. */
function outside(w) {
  if (!there(w.folder)?.isDirectory()) return { gone: true, list: [] }; const b = base(w), now = look(w.folder, w.leave), out = [], f = pair(b.files, now.files), d = pair(set(b.dirs), set(now.dirs)), a = pair(...[b, now].map((x) => set(x.apart.filter((y) => y.kind !== 'womb').map((y) => y.path))));
  for (const [, x, q, n] of f.met) if (!same(n, x.out)) { const h = content(path.join(w.folder, q), n); if (h !== x.h) out.push({ how: h === null ? 'ended' : 'changed', path: q, m: n.m }); }
  for (const [l, dir] of [[f, false], [d, true], [a, false]]) { for (const p of l.gone.keys()) out.push({ how: 'ended', path: p, dir }); for (const p of l.came.keys()) out.push({ how: 'formed', path: p, dir }); } out.sort((x, y) => (x.path < y.path ? -1 : 1)); return { list: out };
}

/* ---- the passage: many renamings, one act ------------------------------------------------------------------ */

/* Has it happened? The record alone says so, whatever else went wrong. */
const is = (w, what) => state(w.dir).passage === what.id;
/* plan: { id, deed: 'born' or 'taken back', make: [[a folder, where it lies ready, or nothing in the plan of an earlier Womb]], drop: [[a folder, where it goes]], turn: [[a folder, its name in other letters]],
           ops: [{ path, want: where its new content lies or null, h, size, keep: where its present content goes or null, old: { size, h } of that, as it was seen }] } */
function pass(w, what, done) {
  const { dir, folder: root } = w, J = journal(w), real = (p) => path.join(root, p), lie = (n) => path.join(dir, n), now = (p) => new Error(`Someone changed ${p} at this very moment.`), taken = new Set([...what.ops.filter((o) => o.want).map((o) => o.path), ...what.make.map(([d]) => d)].map(key)), arrived = new Map();      // one goes and another comes to the same place
  const way = (p) => { if (via(root, p)) throw now(p); return real(p); };      // a folder may have become a link since it was looked at, and then the way leads elsewhere
  try {
    write(J, what); for (const o of what.ops) if (o.keep) at(o.path, () => { trial(way(o.path)); move(real(o.path), lie(o.keep)); });
    for (const [d, k] of what.drop) at(d, () => carry(real(d), lie(k))); for (const [d, k] of what.make) at(d, () => { if (k && there(lie(k)) && !there(real(d))) return move(lie(k), real(d), 8, now(d)); try { fs.mkdirSync(real(d)); } catch (e) { if (e.code !== 'EEXIST' || !there(real(d))?.isDirectory()) throw e; } });
    for (const o of what.ops) if (o.want) at(o.path, () => move(lie(o.want), way(o.path), 8, now(o.path))); for (const [a, b] of what.turn) at(b, () => move(real(a), real(b)));
    /* it counts as done only after each file was read again where it now lies. What was moved away too: someone may have changed it since it was seen, and a program that still holds it
       would go on writing into it where no one looks. How a new one stood before it was read is what is known of it */
    for (const o of what.ops) { if (o.keep && !at(o.path, () => again(() => whole(lie(o.keep), o.old, ALONE)))) throw now(o.path); const s = there(real(o.path)); if (o.want ? !s || !whole(real(o.path), o) : s && !taken.has(key(o.path))) throw now(o.path); if (o.want) arrived.set(o.path, still(s)); }
    done(arrived);
  } catch (e) { const said = e.code ? why(e, root) : e.message; let done; try { done = is(w, what); } catch { throw new Error(`${said} And the record of this shelter in ${dir} cannot be read now, so it is not known whether anything was ${what.deed}. Nothing is lost. Look again when it can be read: then all of it is there, or everything goes home.`); }
    if (!done) { const r = { id: w.id, folder: root, dir, ...home(root, dir, what) }; if (r.stuck.length) throw Object.assign(new Error(`${said} ${unfinished(r)}`), { stuck: r.stuck });
    try { fs.rmSync(J, { force: true }); } catch { /* everything is at home, and going home once more changes nothing */ } throw new Error(`${said} Nothing was ${what.deed}: everything is as it was.${beside(r)}`);
  } }
  try { again(() => fs.rmSync(J, { force: true })); } catch { /* the record says that it is done */ }
}
/* Moves everything back to where it was before the passage. It looks at what lies where, so it can begin after any step, be cut off, and begin again. One file that
   cannot move does not keep the others from going home. What someone changed or made there since is theirs and stays; what belongs there is then laid beside it. */
function home(root, dir, what) {
  const real = (p) => path.join(root, p), lie = (n) => path.join(dir, n), stuck = [], laid = [], waits = new Set(), times = () => (stuck.length ? 2 : 6), go = (p, f) => { try { f(); } catch (e) { stuck.push({ path: p, why: why(e, p) }); waits.add(key(p)); } }, turned = (l) => l.slice().reverse(); if (!there(root)) return { stuck: [{ path: root, why: `The folder ${root} is not where it was. If you deleted it, make an empty folder of that name: then Womb lays into it what was there.` }], beside: laid };
  for (const [a, b] of turned(what.turn)) go(b, () => { if (there(real(b)) && !fs.readdirSync(path.dirname(real(a))).includes(last(a))) move(real(b), real(a), times()); });
  /* where someone put something else in the place of a file or a folder, that gets a name beside it. Windows takes no name of more than 255 signs */
  const free = (p, old) => { const { dir: d, base: all, ext: e } = path.posix.parse(p), ext = e.length > 20 ? '' : e, name = all.slice(0, all.length - ext.length).slice(0, 210); for (let i = 1; ; i++) { const q = path.posix.join(d, `${name} (${what.deed === 'born' ? 'before the birth' : 'as it was born'}${i > 1 ? ' ' + i : ''})${ext}`), s = there(real(q)); if (!s || (old && s.isDirectory())) return q; } };
  /* where a folder lies now. One that cannot come back yet is not made anew, for it would not have its rights: what was in it waits too */
  const seats = new Map([['', '']]), seat = (d) => { if (seats.has(d)) return seats.get(d); let q = path.posix.join(seat(dirOf(d)), last(d)); const s = there(real(q)); if (s?.isDirectory()) return q; if (waits.has(key(d))) throw new Error(`${d} waits for the others.`); if (s) { q = free(q, true); laid.push({ path: d, as: q }); seats.set(d, q); } return q; };
  const give = (from, p, to = path.posix.join(seat(dirOf(p)), last(p))) => { const q = there(real(to)) ? free(to) : to; fs.mkdirSync(path.dirname(real(q)), { recursive: true }); move(from, real(q), times(), new Error(`Something stands where ${p} belongs.`)); if (q !== to) laid.push({ path: p, as: q }); };
  /* what was carried away with an empty folder, or in its place, because it came at that very moment, is not ours */
  for (const [d, k] of [...what.make, ...what.drop]) if (k) go(d, () => { if (there(lie(k)) && !bare(lie(k))) give(lie(k), d); });
  /* what was born leaves again if it is as it was born, and if the old one of its place is not home already, which may have the same content. Through a link that stands there now no way is gone. When it is out, it is looked at once more: what someone saved at that very moment, or what a program still holds, goes back to its place */
  const olds = new Map(what.ops.filter((o) => o.keep).map((o) => [key(o.path), lie(o.keep)])); for (const [i, o] of turned([...what.ops.entries()])) if (o.want) go(o.path, () => {
    const from = real(o.path), to = lie(o.want), out = lie(`${what.id}-out-${i}`), old = olds.get(key(o.path)); if (!there(out)) { if (there(to) || (old && !there(old)) || via(root, o.path) || !again(() => whole(from, o), times())) return; move(from, out, times()); }
    let ours; try { ours = again(() => whole(out, o, ALONE), times()); } finally { if (ours === false) give(out, o.path); else if (!ours && !there(from)) move(out, from, times(), new Error(`${o.path} waits for the others.`)); } if (ours) move(out, to, times()); });      // undefined: it cannot be read now. If its place is taken as well, it waits where it is
  for (const [d, k] of turned(what.make)) go(d, () => { if (via(root, d)) return; if (!k) clear(real(d), times()); else if (!there(lie(k))) carry(real(d), lie(k), times()); });
  for (const [d, k] of turned(what.drop)) go(d, () => { if (k && !there(lie(k))) return; const q = real(seat(d)); if (there(q)?.isDirectory()) return; fs.mkdirSync(k ? path.dirname(q) : q, { recursive: true }); if (k) move(lie(k), q, times(), new Error(`Something stands where ${d} belongs.`)); });
  for (const o of turned(what.ops)) if (o.keep && there(lie(o.keep)) && !waits.has(key(o.path))) go(o.path, () => {
    const q = path.posix.join(seat(dirOf(o.path)), last(o.path)), s = there(real(q)); if (s) { if (s.isDirectory() && stuck.length) throw new Error(`${o.path} waits for the others.`); if (s.isFile() && s.size === there(lie(o.keep)).size && hash(real(q)) === hash(lie(o.keep))) return; } give(lie(o.keep), o.path, q); });
  return { stuck, beside: laid };
}
const beside = (r) => (r.beside.length ? ` Someone changed ${names(r.beside.map((x) => x.path))} in the meantime. That stays as it is, and what was there before lies beside it: ${names(r.beside.map((x) => x.as))}.` : '');
const unfinished = (r) => `Not everything in ${r.folder} is back in its place yet. ${[...new Set(r.stuck.map((x) => x.why))].slice(0, 3).join(' ')} Close the programs that work there, or put the folder back, and look again: then Womb moves the rest home. Until then it lies safely in ${r.dir}.${beside(r)}`;

/* A passage that was cut off goes home, and a copy that was never finished is taken away. Called at every start, and whenever the page looks. */
const news = [], plan = (f) => { const p = read(f); for (const k of ['make', 'drop']) p[k] = p[k].map((x) => [].concat(x)); inside(f, [p.id, p.ops.map((o) => [o.path, o.want, o.keep]), p.make, p.drop, p.turn]); return p; };      // an earlier Womb wrote only the names of the folders
function settle(w) {
  const J = journal(w); if (!there(J)) return null; const p = plan(J); let r = null;
  if (!is(w, p)) { r = { id: w.id, folder: w.folder, dir: w.dir, deed: p.deed, ...home(w.folder, w.dir, p) }; news.push(r); if (r.stuck.length) return r; } again(() => fs.rmSync(J, { force: true })); return r;
}
/* A copy that was never finished is taken away, unless another Womb is just making it; a passage goes home, unless another Womb is just in it. */
function cure(w) { const free = grip(user(w)); if (!free) return null; try { if (w.phase !== 'making') return settle(w); } finally { free(); } discard(w.dir); return null; }
function mend() {
  const open = () => known().filter((w) => (w.phase === 'making' || there(journal(w))) && !runs(w)); if (open().length) { try { lock(0); } catch { return news.splice(0); }      // another Womb is at work: then nothing was cut off
    try { for (const w of open()) try { cure(w); } catch (e) { if (w.phase !== 'making') news.push({ id: w.id, folder: w.folder, dir: w.dir, beside: [], stuck: [{ path: w.folder, why: e.message }] }); } } finally { unlock(); } } return news.splice(0);
}
const ready = (w) => { const s = state(w.dir), r = settle(s); if (r && r.stuck.length) throw new Error(unfinished(r)); return s; };

/* ---- birth ---------------------------------------------------------------------------------------------------- */

/* only and but are names or patterns, skip are exact paths, here is every name that there is. A name or a pattern for which there is nothing is a slip of the pen, and then nothing may be born. */
function chosen(all, here, { only = [], but = [], skip = [] } = {}) {
  const a = only.map((p) => match(p)), b = but.map((p) => match(p, true)), out = new Set(skip), hit = (f, c) => f(c.path) || (c.from !== undefined && f(c.from)), nowhere = [...only, ...but].find((p, i) => !here.some([...a, ...b][i])); if (nowhere !== undefined) throw new Error(`There is nothing called ${nowhere} here. Nothing was born.`);
  return all.filter((c) => !out.has(c.path) && (!a.length || a.some((f) => hit(f, c))) && !b.some((f) => hit(f, c)));
}
const rename = (b, turn) => { for (const [from, to] of turn) { const t = (p) => (key(p) === key(from) || key(p).startsWith(key(from) + '/') ? to + p.slice(from.length) : p); b.files = new Map([...b.files].map(([p, f]) => [t(p), f])); b.dirs = new Set([...b.dirs].map(t)); } }, deep = ([x], [y]) => x.split('/').length - y.split('/').length;
/* A way that leads through a link leads elsewhere, and nothing is touched there. Gives the link. */
const via = (root, p) => { for (let d = dirOf(p); d; d = dirOf(d)) if (there(path.join(root, d))?.isSymbolicLink()) return d; return null; };
/* What an earlier attempt has kept is never thrown away, even if nothing should be there. And what is kept lies there under its own name, so that a person can find it. */
const aside = (place, ...kept) => { if (kept.some((k) => there(path.join(place, k)) && look(path.join(place, k)).files.size)) move(place, `${place}-kept-${Date.now()}`); }, room = (dir, l) => { for (const d of new Set(l.filter(Boolean).map((f) => path.dirname(path.join(dir, f))))) fs.mkdirSync(d, { recursive: true }); };
const standing = (root) => { if (!there(root)?.isDirectory()) throw new Error('The folder is not there any more: ' + root); };
/* Whatever stops a birth or a return before it begins: that nothing has happened is said with it. */
const plainly = (deed, f) => alone((...a) => { try { return f(...a); } catch (e) { if (!/Nothing was |known whether|back in its place/.test(e.message)) e.message += `${/[.!?]$/.test(e.message) ? '' : '.'} Nothing was ${deed}.`; throw e; } });
const birth = plainly('born', (w, pick = {}) => {
  w = ready(w); const { dir, folder: root, work } = w; standing(root); if (doubt(w)) for (const x of proving(w)) void x; const b = base(w), c1 = changes(w, b, true), all = c1.list; if (pick.seal && pick.seal !== seal(c1)) throw new Error('Something has changed in the shelter since you looked. Look at the list again. Nothing was born.'); const take = chosen(all, [...b.files.keys(), ...b.dirs, ...[...b.apart, ...c1.apart, ...all].map((x) => x.path)], pick), files = take.filter((c) => !c.dir), held = files.filter((c) => c.held).map((c) => c.path); if (!take.length) return { count: 0, taken: [], left: all, apart: c1.apart, stays: [] }; if (held.length) throw new Error(`A program still holds ${names(held)} open. Let it finish first. Nothing was born.`);
  const real = (p) => path.join(root, p), n = (w.births || 0) + 1, D = `birth-${n}`, ops = [], make = [], drop = [], turn = [], clash = [], linked = [], needs = new Set(), seen = [], over = new Map(pick.over || []), had = new Map(), kept = (p) => `${D}/before/${p}`, sum = (p) => at(p, () => again(() => hash(real(p)), 5));
  const goes = new Set(files.filter((c) => c.how === 'ended' || c.how === 'moved').map((c) => key(c.from || c.path))), ends = new Set(take.filter((c) => c.dir && c.how === 'ended').map((c) => key(c.path))), was = [[...b.files.keys()], [...b.dirs]].map((l) => new Set(l.map(key))), links = new Set(b.apart.map((x) => key(x.path)));
  const torn = files.map((c) => (c.torn ? c.from || c.path : null)).filter((p) => p !== null && !over.has(p)); if (torn.length) throw Object.assign(new Error(`The times of ${names(torn)} say that nothing was done in the shelter, but the content is not what was copied. Either a program left no trace, or the power went off before the copy was wholly on the disk. Nothing was born.`), { clash: torn, seen: torn.map((p) => [p, there(real(p))?.isFile() ? sum(p) : null]) });
  /* the content of each file that is touched must be in the real folder what the shelter knew, or what the person has seen since. undefined: it is not */
  const stood = (p, f) => { const s = there(real(p)), h = !s ? null : s.isFile() ? sum(p) : undefined; if (h !== undefined && (h === f?.h || h === over.get(p))) return s ? { size: s.size, h } : null; clash.push(p); if (h !== undefined) seen.push([p, h]); };
  /* something stands where a new thing should come: a link, or something that is there from the beginning and was not chosen to go, or the work of someone else */
  const blocked = (p, link) => { if (links.has(key(p))) linked.push(p); else if (!link && was[+!!there(real(p))?.isDirectory()].has(key(p))) needs.add(p); else clash.push(p); };
  const led = (p) => { const l = via(root, p); if (l) (links.has(key(l)) ? linked : clash).push(p); return !!l; };
  const left = new Set(all.filter((c) => !c.dir && c.how !== 'formed').map((c) => b.files.get(c.from || c.path)).filter((f) => f.size).map((f) => f.h));      // the contents that left their places, also where that was not chosen
  files.forEach((c) => {
    const from = c.how === 'formed' ? null : c.from || c.path; let old = null, under = null; if (led(c.path) || (from && from !== c.path && led(from))) return; if (from !== null) { if (c.how === 'ended' && !there(real(from))) return; old = stood(from, b.files.get(from)); if (old === undefined) return; if (c.how === 'ended') { ops.push({ path: from, want: null, keep: kept(from), old }); return; } }
    if (from === null || key(from) !== key(c.path)) { const s = there(real(c.path)); if (s && !goes.has(key(c.path))) { if (s.isDirectory()) { if (!ends.has(key(c.path))) return blocked(c.path); const l = look(real(c.path)); for (const x of [...l.files.keys(), ...l.dirs, ...l.apart.map((x) => x.path)].map((x) => `${c.path}/${x}`)) if (!goes.has(key(x)) && !ends.has(key(x))) blocked(x); } else if (c.how === 'formed' && s.size === c.size && s.isFile() && sum(c.path) === c.h) { had.set(c.path, still(s)); return; } else if (s.isSymbolicLink()) return blocked(c.path, true); else { under = stood(c.path); if (under === undefined) return; } } }
    const o = { path: c.path, want: `${D}/${c.how !== 'formed' && left.has(c.h) ? 'moved' : 'new'}/${c.path}`, h: c.h, size: c.size, keep: null, old: null }; if (from === c.path) { if (old) Object.assign(o, { keep: kept(from), old }); } else { if (old) ops.push({ path: from, want: null, keep: kept(from), old }); if (under) Object.assign(o, { keep: kept(c.path), old: under }); } o.fixed = !!old && !(there(real(from)).mode & 0o200); ops.push(o); });
  for (const c of take) if (c.dir && !led(c.path)) { const s = there(real(c.path)); if (s?.isSymbolicLink()) blocked(c.path, true); else if (c.how === 'moved') turn.push([c.from, c.path]); else if (c.how === 'ended') { if (s) drop.push([c.path, `${D}/gone/${drop.length}`]); } else if (!s || (!s.isDirectory() && goes.has(key(c.path)))) make.push([c.path]); else if (!s.isDirectory()) blocked(c.path); }
  /* folders that new files need, even if only the files were chosen */
  const have = new Set(make.map(([d]) => key(d))), went = new Set(); for (const p of [...ops.filter((o) => o.want).map((o) => o.path), ...make.map(([d]) => d)]) for (let d = path.posix.dirname(p); d !== '.' && !went.has(key(d)); d = path.posix.dirname(d)) { went.add(key(d)); const s = there(real(d)); if (s && !s.isDirectory() && !goes.has(key(d))) blocked(d, s.isSymbolicLink()); else if ((!s || !s.isDirectory()) && !have.has(key(d))) make.push([d]); }
  if (linked.length) throw Object.assign(new Error(`${names(linked)}: in the real folder this is a link or was left out, and nothing can be born there. Nothing was born.`), { clash: linked }); if (clash.length) throw Object.assign(new Error(`The real folder has changed there in the meantime: ${names(clash)}. Nothing was born.`), { clash, seen });
  if (needs.size) throw Object.assign(new Error(`This can only be born together with the end of ${names([...needs])}, which stands in its place. Nothing was born.`), { needs: [...needs] }); make.sort(deep); drop.sort((x, y) => deep(y, x)); turn.sort(deep);
  /* every new content is laid ready, compared, and pressed to the disk */
  const place = path.join(dir, D), id = `${D}-${crypto.randomBytes(4).toString('hex')}`; aside(place, 'before', 'gone');
  try {
    erase(place); const trees = ['new', 'moved'].filter((d) => ops.some((o) => o.want?.startsWith(`${D}/${d}/`))); for (const d of [...trees, 'before', 'gone']) fs.mkdirSync(path.join(place, d), { recursive: true }); for (const d of trees) rights(DATA, path.join(place, d), true, true); room(dir, ops.flatMap((o) => [o.want, o.keep])); for (const f of fs.readdirSync(dir)) if (/^birth-/.test(f) && `${f}/base.json` !== w.base) fs.rmSync(path.join(dir, f, 'base.json'), { force: true });
    /* a new folder is made here too, gets the rights and marks that it has in the shelter, and is then moved. Each lies by itself, so that it comes empty and can go again */
    if (make.length) { const all = path.join(place, 'made', 'all'); for (const [d] of make) fs.mkdirSync(path.join(all, d), { recursive: true }); rights(work, all); for (let i = make.length - 1; i >= 0; i--) { move(path.join(all, make[i][0]), path.join(place, 'made', `${i}`)); make[i][1] = `${D}/made/${i}`; } }
    for (const o of ops) if (o.want) at(o.path, () => { const to = path.join(dir, o.want); fs.copyFileSync(path.join(work, o.path), to); if (hash(to) !== o.h) throw new Error(`${o.path} is still being written. Let the program finish first.`); const { mode } = fs.statSync(to); if (!(mode & 0o200)) fs.chmodSync(to, mode | 0o200); press(to, 'r+'); if (o.fixed || !(mode & 0o200)) fs.chmodSync(to, mode & ~0o222); });
    for (const d of trees) for (const from of d === 'new' ? [work, root] : [work]) rights(from, path.join(place, d));      // the rights that it has in the shelter. What replaces something gets the rights of that; but what was only moved keeps its own, also onto the place of another, or a closed file would be open there
  } catch (e) { try { erase(place); } catch { /* the next birth clears it */ } throw new Error(`${e.code ? why(e, root) : e.message} Nothing was born.`); }
  pass(w, { id, deed: 'born', ops, make, drop, turn }, (arrived) => {
    /* what was born is from now on how it was: first everything leaves its old name, then everything gets its new one */
    for (const c of files) if (c.how !== 'formed') b.files.delete(c.from || c.path); for (const c of files) if (c.how !== 'ended') b.files.set(c.path, { h: c.h, size: c.size, out: arrived.get(c.path) || had.get(c.path), in: c1.seen.get(c.path) });
    for (const c of take) if (c.dir && c.how === 'ended' && !there(real(c.path))?.isDirectory()) b.dirs.delete(c.path); const own = new Set([...b.dirs].map(key)); for (const d of [...make.map(([x]) => x), ...take.filter((c) => c.dir && c.how === 'formed').map((c) => c.path)]) if (!own.has(key(d))) { own.add(key(d)); b.dirs.add(d); } rename(b, turn);
    write(path.join(place, 'plan.json'), { id, ops, make, drop, turn, time: Date.now(), take: take.map(({ how, path: p, from, dir: x }) => ({ how, path: p, from, dir: x })) }); write(path.join(place, 'base.json'), flat(b));
    put({ ...w, base: `${D}/base.json`, phase: all.length === take.length ? 'born' : 'sheltered', births: n, last: D, born: Date.now(), passage: id }); });      // this is the moment
  let c2 = { list: [], apart: [] }; try { c2 = changes(w, b); } catch { /* it is born all the same. What still waits is seen at the next look */ }
  const stays = c2.list.filter((c) => c.dir && c.how === 'ended' && take.some((x) => x.dir && x.how === 'ended' && x.path === c.path)); return { count: take.length, taken: take, left: c2.list.filter((c) => !stays.includes(c)), apart: c2.apart, stays: stays.map((c) => c.path) };
});
/* Takes the last birth back: what it brought goes, what it replaced returns. This is a new passage of the same kind, and only possible while the
   born files stand as they were born. What was tried in the shelter stays there. */
const back = plainly('taken back', (w, which) => {
  w = ready(w); if (!w.last || (which && which !== w.last)) throw new Error('Nothing was born from this shelter yet, or it was taken back already.'); const { dir, folder: root } = w; standing(root); const P = plan(path.join(dir, w.last, 'plan.json')), real = (p) => path.join(root, p), D = `${w.last}-back`, clash = [], ops = [], came = new Set([...P.ops.filter((o) => o.want).map((o) => o.path), ...P.make.map(([d]) => d)].map(key));
  P.ops.forEach((o) => { const s = there(real(o.path)); if (via(root, o.path)) return clash.push(o.path); if (o.want ? !s || !at(o.path, () => again(() => whole(real(o.path), o), 5)) : s && !came.has(key(o.path))) return clash.push(o.path); const x = { path: o.path, want: o.keep, keep: o.want ? `${D}/born/${o.path}` : null, old: o.want ? { size: o.size, h: o.h } : null }; if (o.keep) { const f = path.join(dir, o.keep); x.size = fs.lstatSync(f).size; x.h = hash(f); } ops.push(x); });
  if (clash.length) throw new Error(`It cannot be taken back any more: ${names(clash)} changed after the birth. Nothing was moved. What was there before the birth lies in ${path.join(dir, w.last, 'before')}.`); const b = base(w), id = `${D}-${crypto.randomBytes(4).toString('hex')}`; aside(path.join(dir, D), 'born', 'gone'); fs.rmSync(path.join(dir, D), { recursive: true, force: true }); room(dir, [`${D}/gone/x`, ...ops.map((o) => o.keep)]);
  /* a folder that stands there already is not made, and one that is not there any more does not go: else a return that fails could not leave them as they were */
  const stands = ([d]) => !!there(real(d))?.isDirectory(); pass(w, { id, deed: 'taken back', ops, make: P.drop.filter((x) => !stands(x)).sort(deep), drop: P.make.filter(stands).map(([d], i) => [d, `${D}/gone/${i}`]).sort((x, y) => deep(y, x)), turn: P.turn.map(([a, c]) => [c, a]).reverse() }, (arrived) => {
    for (const o of P.ops) if (o.want) b.files.delete(o.path); rename(b, P.turn.map(([a, c]) => [c, a]).reverse()); for (const o of ops) if (o.want) b.files.set(o.path, { h: o.h, size: o.size, out: arrived.get(o.path), in: { size: -1, m: 0, c: 0 } }); const made = new Set(P.make.map(([d]) => key(d))); b.dirs = new Set([...[...b.dirs].filter((d) => !made.has(key(d))), ...P.drop.map(([d]) => d)]);
    const backs = [...(w.backs || []), w.last]; let i = +w.last.slice(6) - 1; while (i > 0 && (backs.includes(`birth-${i}`) || !there(path.join(dir, `birth-${i}`, 'plan.json')))) i--; write(path.join(dir, D, 'base.json'), flat(b)); put({ ...w, base: `${D}/base.json`, phase: 'back', last: i > 0 ? `birth-${i}` : null, backs, passage: id }); });
  return { count: P.take.length, taken: P.take };
});
/* Lets a shelter go, with everything in it, or leaves it as it is. */
const release = (w) => { if (path.basename(path.dirname(path.resolve(w.dir))) !== HOME || !there(path.join(w.dir, 'state.json'))) throw new Error('This is not a shelter.'); empty(w); lock(); try { discard(w.dir); } catch (e) { throw HELD.includes(e.code) ? new Error('Something in it is still in use. Close the programs and windows that are open in it and try again. Nothing was deleted.') : e; } finally { unlock(); } };
const empty = alone((w) => { w = ready(w); adopt(w.work); const h = path.join(w.dir, HOME), id = (there(h) ? fs.readdirSync(h) : []).find((f) => there(path.join(h, f, 'state.json'))) ?? known().find((x) => key(x.folder + path.sep).startsWith(key(w.work + path.sep)))?.id; if (id) throw new Error(`Inside it is another shelter, ${id}. Let that one go first.`); });

/* ---- lines that differ ---------------------------------------------------------------------------------------------- */

/* The shortest way from one text to the other, line by line (Myers). Gives [' ' | '-' | '+', line] or null when it is no text. Where hardly a line has stayed, all old ones go and all new ones come. */
function lines(a, b) {
  const text = (x) => { if (x[0] === 0xff && x[1] === 0xfe) return new TextDecoder('utf-16le').decode(x); if (x.includes(0)) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(x); } catch { return new TextDecoder('windows-1252').decode(x); } }, x = text(a), y = text(b); if (x === null || y === null) return null; const A = x === '' ? [] : x.split(/\r?\n/), B = y === '' ? [] : y.split(/\r?\n/); let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const P = A.slice(s, A.length - e), Q = B.slice(s, B.length - e), n = P.length, m = Q.length, V = [], v = new Map([[1, 0]]); let D = -1; search: for (let d = 0; d <= Math.min(n + m, 1200); d++) { V.push(new Map(v)); for (let k = -d; k <= d; k += 2) { let i = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1)) ? v.get(k + 1) ?? 0 : (v.get(k - 1) ?? -1) + 1, j = i - k; while (i < n && j < m && P[i] === Q[j]) { i++; j++; } v.set(k, i); if (i >= n && j >= m) { D = d; break search; } } }
  const mid = []; if (D < 0) mid.push(...P.map((l) => ['-', l]), ...Q.map((l) => ['+', l])); else { let i = n, j = m; for (let d = D; d > 0; d--) { const w = V[d], k = i - j, down = k === -d || (k !== d && (w.get(k - 1) ?? -1) < (w.get(k + 1) ?? -1)), pk = down ? k + 1 : k - 1, pi = w.get(pk) ?? 0, pj = pi - pk; while (i > pi && j > pj && i > 0 && j > 0 && P[i - 1] === Q[j - 1]) { mid.push([' ', P[i - 1]]); i--; j--; } if (down) { mid.push(['+', Q[j - 1]]); j--; } else { mid.push(['-', P[i - 1]]); i--; } } while (i > 0 && j > 0) { mid.push([' ', P[i - 1]]); i--; j--; } mid.reverse(); }
  return [...A.slice(0, s).map((l) => [' ', l]), ...mid, ...A.slice(A.length - e).map((l) => [' ', l])];
}
/* How a changed file differs from the one in the real folder as it is now. */
function differ(w, p, all) {
  const l = changes(w, undefined, all).list, c = l.find((x) => x.path === p) || l.find((x) => key(x.path) === key(p)); if (!c || c.dir) return null; const a = c.how === 'formed' ? null : path.join(w.folder, c.from || c.path), b = c.how === 'ended' ? null : path.join(w.dir, 'work', c.path), size = (f) => (f && there(f)?.size) || 0, get = (f) => (size(f) ? at(p, () => again(() => fs.readFileSync(f), 4)) : Buffer.alloc(0)), before = size(a), after = size(b), much = before + after > 3e6;
  return { ...c, before, after, much, lost: !!a && !there(a), lines: much ? null : lines(get(a), get(b)) };
}

module.exports = { shelter, making, changes, outside, birth, back, release, mend, adopt, list, find, differ, lines, match, look, hash, hold, runs, lost, proving, doubt, damaged, seal, unfinished, beside, journal, key };
