/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Witness on this computer: writing into a record, running a command between an expectation and what came back, looking at files.
 *
 * How a record stays whole. A new entry is never written into the file. The whole record with the new entry is written beside
 * it, pressed to the disk, and then takes its place by a single renaming. If the power goes at any moment, the record is
 * either as it was or has the new entry whole. tests/desk.js cuts it off after every single step.
 *
 * How an expectation stays an expectation. It is closed and on the disk before the command is started. If it cannot be
 * written, the command is not run. When the command has ended, the record is asked whether that very expectation still stands in it.
 */
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process'), C = require('./core.js');

const WIN = process.platform === 'win32', BUSY = ['EPERM', 'EBUSY', 'EACCES'], sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const there = (p) => { try { return fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
/* Windows lets no one touch a file for a moment while a virus scanner looks at it. That passes. */
function again(f) { for (let i = 0; ; i++) try { return f(); } catch (e) { if (i > 7 || !WIN || !BUSY.includes(e.code)) throw e; sleep(12 * 2 ** i); } }

/* For the tests: after so many steps the power goes off. The program is killed, or, softly, it stops without doing anything more. */
const cut = { at: +process.env.WITNESS_BREAK || 0, soft: false, off: Symbol('the power went off'), done: 0 };
function step() { if (cut.at && ++cut.done === cut.at) { cut.done = 0; if (cut.soft) throw cut.off; process.kill(process.pid, 'SIGKILL'); } }

const digest = (b) => crypto.createHash('sha256').update(b).digest('hex');
function hash(file) {
  const h = crypto.createHash('sha256'), b = Buffer.allocUnsafe(1 << 20), d = fs.openSync(file, 'r');
  try { for (let n; (n = fs.readSync(d, b, 0, b.length, null));) h.update(b.subarray(0, n)); } finally { fs.closeSync(d); }
  return h.digest('hex');
}
/* what stands at a place: null, or its size, its mark and when it was last written */
function measure(p) {
  const s = there(p); if (!s) return null;
  return s.isDirectory() ? { size: 0, mark: C.FOLDER, m: 0 } : { size: s.size, mark: again(() => hash(p)), m: s.mtimeMs };
}

/* ---- writing ------------------------------------------------------------------------------------------ */

/* A record as it stands. When only the ends of its lines were changed (git on Windows does that), it is given back with them put right: every mark
   shows that these are the very bytes that were written. mended tells of it. */
function open(file) {
  if (!again(() => there(file))) return null; if (!again(() => fs.statSync(file)).isFile()) throw new Error(`${file} is not a file.`);
  const r = C.read(load(file)), m = r.whole ? null : C.mendLines(r); return m && m.whole ? Object.assign(m, { mended: true }) : r;
}
function load(p) { try { return new Uint8Array(again(() => fs.readFileSync(p))); } catch (e) { throw BUSY.includes(e.code) ? new Error(`${p} cannot be read. Another program holds it open, or it is not allowed.`) : e; } }

/* Two programs may want to write at once. The one who can make the file .lock writes; the others wait, as long as they see that it goes on.
   A lock whose program is gone is taken away; of a program on another computer that cannot be known, nor of one in a Linux under this Windows, which counts
   its programs by itself. work gets a question that it can ask before the last step: is it still my turn? */
const PATIENCE = 60000, HERE = `${os.hostname().replace(/\s/g, '-')}-${process.platform}`;             // so long may one and the same lock stand still, in milliseconds
const NOT_WRITTEN = (e) => new Error(`The record could not be written${e.code === 'ENOSPC' ? ', the disk is full' : BUSY.includes(e.code) ? '. It is read-only, or another program holds it open' : ': ' + e.message}. It stands as it was.`);
function alone(file, work) {
  const L = file + '.lock', me = `${HERE} ${process.pid} ${crypto.randomBytes(8).toString('hex')}`; let last = '', since = Date.now(), off = false;
  /* who has the turn: a text, null when no one has it, undefined when that cannot be read at this moment */
  const turn = () => { try { return fs.readFileSync(L, 'utf8'); } catch (e) { return e.code === 'ENOENT' ? null : undefined; } };
  const surely = () => { for (let i = 0; ; i++) { const w = turn(); if (w !== undefined || i > 9) return w; sleep(4 * 2 ** i); } };
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  /* left behind: by a program that is gone, by one that was cut off before it could write its name, or by this program itself in an earlier turn */
  const left = (who) => {
    const m = /^(\S+) (\d+) /.exec(who); if (m) return m[1] === HERE && (+m[2] === process.pid || !alive(+m[2]));
    try { return Date.now() - fs.lstatSync(L).mtimeMs > 5000; } catch { return false; }
  };
  for (;;) {
    try { fs.writeFileSync(L, me, { flag: 'wx' }); break; } catch (e) {
      if (e.code === 'ENOENT') throw new Error('There is no such folder: ' + path.dirname(file));
      const who = turn(), now = `${e.code} ${who}`; if (now !== last) { last = now; since = Date.now(); }
      if (e.code !== 'EEXIST' && !BUSY.includes(e.code)) { if (typeof who === 'string' && me.startsWith(who)) fs.rmSync(L, { force: true }); throw NOT_WRITTEN(e); }      // it was made and could not be filled
      if (typeof who === 'string' && left(who)) { takeAway(L, () => turn() === who && left(who)); continue; }
      if (Date.now() - since > (who === null ? PATIENCE / 4 : PATIENCE)) throw new Error(who === null ? `Nothing can be written in ${path.dirname(file)}: ${e.code}` : `Another program has been writing into this record for a long time. If that is not so, delete ${L}`);
      sleep(4 + Math.random() * 16);
    }
  }
  try { return work(() => surely() === me); } catch (e) { off = e === cut.off; throw e; } finally { if (!off) giveBack(L, me, turn); }
}
/* The end of a turn. A lock that stayed behind would stop all others for as long as this program lives, so it is tried for some seconds. */
function giveBack(L, me, turn) {
  for (let i = 0; i < 40; i++) {
    const who = turn(); if (who === null || (who !== undefined && who !== me)) return;
    if (who === me) try { fs.rmSync(L); return; } catch (e) { if (e.code === 'ENOENT') return; }
    sleep(10 + 10 * i);
  }
}
/* Several who wait may see the same old lock. Only one at a time may take it away, the one who can make the file .lock.old, and that one looks once more whether it
   is still the old one. So the lock of a living program is never touched, not even for a moment: a third one would come in, and an entry would be lost. */
function takeAway(L, old) {
  const G = L + '.old'; try { fs.writeFileSync(G, '', { flag: 'wx' }); } catch { try { if (Date.now() - fs.lstatSync(G).mtimeMs > 5000) fs.rmSync(G, { force: true }); } catch { /* it is gone already */ } return sleep(5 + Math.random() * 10); }      // another one is at it, or was cut off at it
  try { if (old()) fs.rmSync(L, { force: true }); } catch { /* then the next time */ } finally { try { again(() => fs.rmSync(G, { force: true })); } catch { /* it is taken for old after five seconds */ } }
}
/* writes all of it: the system may take less at a time than it was given */
function fill(h, b) { for (let at = 0; at < b.length;) { const n = fs.writeSync(h, b, at, b.length - at); if (!(n > 0)) throw Object.assign(new Error('nothing more was taken'), { code: 'ENOSPC' }); at += n; } }
/* Puts new bytes in the place of a file, in one step. False when it is not this program's turn any more. */
function put(file, bytes, mine) {
  const t = file + '.new', half = bytes.length >> 1; let h;
  try {
    h = again(() => fs.openSync(t, 'w')); step(); fill(h, bytes.subarray(0, half)); step(); fill(h, bytes.subarray(half)); step(); fs.fsyncSync(h);
    if (fs.fstatSync(h).size !== bytes.length) throw new Error('it did not arrive whole'); fs.closeSync(h); h = undefined; step();
    if (!mine()) return false;
    again(() => fs.renameSync(t, file)); step(); return true;
  } catch (e) { if (h !== undefined) fs.closeSync(h); if (e === cut.off) throw e; try { fs.rmSync(t, { force: true }); } catch { /* it is only a copy */ } throw NOT_WRITTEN(e); }
}
/* One more entry. lines: the lines, or a function that makes them from the record as it stands now. */
function write(file, kind, lines, time) {
  if (there(file)) file = fs.realpathSync(file);                                         // a link stays a link
  for (let i = 0; i < 5; i++) {
    const x = alone(file, (mine) => {
      step(); const r = open(file), first = kind === 'begun';
      if (first && r) throw new Error('There is something already at ' + file); if (!first && !r) throw new Error('There is no record at ' + file);
      const n = C.add(r, kind, typeof lines === 'function' ? lines(r) : lines, time);
      return put(file, n.bytes, mine) ? { number: n.number, mark: C.hex(n.mark), file, size: n.bytes.length, all: digest(n.bytes) } : null;
    });
    step(); if (x) return x;
  }
  throw new Error('Other programs came in between again and again. Nothing was written.');
}
/* The record that is meant, begun when it is not there yet. Another program may be quicker; then that one began it. */
function begin(file, title) {
  if (there(file)) return false;
  try { write(file, 'begun', C.say(title)); return true; } catch (e) { if (there(file)) return false; throw e; }
}

/* ---- names of files --------------------------------------------------------------------------------------- */

/* How a file is named in a record: from the folder of the record when it is on the same drive and not far, else in full. */
function nameOf(p, file) {
  const full = path.resolve(p), r = path.relative(path.dirname(path.resolve(file)), full);
  return !r ? '.' : path.isAbsolute(r) || /^(\.\.[\\/]){3}/.test(r) ? full : r.split(path.sep).join('/');
}
const placeOf = (name, file) => path.resolve(path.dirname(path.resolve(file)), name);
/* A file as it stands now. Its content is not written, only its name, size and mark. When it is a record itself, its head is written too, so that it may grow. */
function fileLines(p, file, said = '') {
  const full = path.resolve(p), s = there(full); if (!s || !s.isFile()) throw new Error('There is no such file: ' + full); if (path.resolve(file) === full) throw new Error('A record cannot hold itself.');
  const m = measure(full), lines = [C.field('name', C.nameSafe(nameOf(full, file))), C.field('size', C.bytes(m.size)), C.field('mark', m.mark)]; let r = null;
  if (m.size > C.FIRST.length && m.size < 5e7) { const b = new Uint8Array(fs.readFileSync(full)); if (C.text(b.subarray(0, C.FIRST.length)) === C.FIRST) r = C.read(b); }
  if (r && r.whole && r.entries.length) lines.push(C.field('entries', String(r.entries.length)), C.field('head', C.hex(C.head(C.marks(r)))));
  return said ? [...lines, ...C.say(said)] : lines;
}

/* ---- what changes while a command runs ----------------------------------------------------------------------- */

const LEFT = ['.git', 'node_modules', '.womb'], MOST = 10000, SHOWN = 40;
/* Every file in a folder with its size and time. Null when there are too many. Links are not followed. */
function snapshot(folder, not = []) {
  const files = new Map(), left = new Set(), ways = [''], own = new Set(not.map((p) => path.resolve(p).toLowerCase()));
  while (ways.length) {
    const rel = ways.pop(); let l; try { l = fs.readdirSync(path.join(folder, rel), { withFileTypes: true }); } catch { continue; }
    for (const e of l) {
      const r = rel ? rel + '/' + e.name : e.name, full = path.join(folder, r);
      if (e.isDirectory()) { if (LEFT.includes(e.name)) left.add(e.name); else ways.push(r); }
      if (!e.isFile() || own.has(path.resolve(full).toLowerCase())) continue;
      try { const s = fs.lstatSync(full); files.set(r, { size: s.size, m: s.mtimeMs }); } catch { continue; }
      if (files.size > MOST) return null;
    }
  }
  return { files, left: [...left] };
}
/* the lines that say what has formed, changed and ended between two looks */
function changed(folder, a, b) {
  if (!a || !b) return [C.field('files', `not looked at, there are more than ${MOST.toLocaleString('en')} here`)];
  const formed = [...b.files.keys()].filter((n) => !a.files.has(n)), ended = [...a.files.keys()].filter((n) => !b.files.has(n));
  const other = [...b.files].filter(([n, f]) => { const w = a.files.get(n); return w && (w.size !== f.size || w.m !== f.m); }).map(([n]) => n);
  const row = (sign, n) => { let m = null; try { m = measure(path.join(folder, n)); } catch { /* another program holds it */ } return `${sign} ${m ? C.named(n, m.size, m.mark) : C.nameSafe(n)}`; };
  const all = [...formed.map((n) => ['+', n]), ...other.map((n) => ['~', n]), ...ended.map((n) => ['-', n])];
  return [C.field('files', all.length ? `${formed.length} formed, ${other.length} changed, ${ended.length} ended` : 'none with another size or time'),
    ...all.slice(0, SHOWN).map(([sign, n]) => (sign === '-' ? `- ${C.nameSafe(n)}, ${C.bytes(a.files.get(n).size)}` : row(sign, n))),
    ...(all.length > SHOWN ? [C.field('files not named here', String(all.length - SHOWN))] : []), ...(b.left.length ? [C.field('not looked into', b.left.sort().join(', '))] : [])];
}

/* ---- the command as it was meant ------------------------------------------------------------------------------- */

/* A list of words goes to the program exactly as it is, without a shell in between that would read some signs in its own way. Only a single text is
   for the shell. On Windows many programs are batch files (npm is one). Those can only be started by the shell, so there every sign is protected. */
/* where a program lies. Like the shell of Windows this looks into the folder itself too, but only when the program is nowhere on the way: so nothing that lies in a folder can stand in for a known program */
function find(name, folder) {
  const ext = (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean), file = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
  const at = (base) => [...(path.extname(base) ? [base] : []), ...ext.map((e) => base + e)].find(file) || null;
  if (/[\\/]/.test(name)) return at(path.resolve(folder, name));
  for (const d of (process.env.PATH || '').split(';')) { const f = d && at(path.join(d.replace(/^"|"$/g, ''), name)); if (f) return f; }
  return process.env.NoDefaultCurrentDirectoryInExePath === undefined ? at(path.join(folder, name)) : null;
}
/* a word as programs on Windows read it: in quotation marks, with those inside marked by a backslash. A batch file would also cut a word at = */
const quoted = (a, batch) => ((batch ? /^[\w\-./:@\\+~]+$/ : /^[\w\-./:=@\\+~]+$/).test(a) && !a.endsWith('\\') ? a : `"${a.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`);
/* the shell takes a ^ away and leaves the sign behind it alone */
const guarded = (s) => s.replace(/[()\][%!^"`<>&|;,= *?]/g, '^$&');
/* A batch file reads its words once more. There a ^ helps only outside of quotation marks, so these are counted from the first word to the last. */
function forBatch(s) { let inside = false; return s.replace(/["&|<>^()]/g, (c) => { if (c === '"') inside = !inside; return c === '"' || inside ? c : '^' + c; }); }
const shown = (a) => (a && !/[\s"\0-\x1f]/.test(a) ? a : /["\0-\x1f]|\\$/.test(a) ? JSON.stringify(a) : `"${a}"`);
/* command: a list of words, or one text for the shell. Gives how to start it, and how it stands in the record. */
function plan(command, folder) {
  if (typeof command === 'string') return { file: command, args: [], shell: true, says: command.replace(/\r?\n/g, ' \u23ce ') };
  const [name, ...args] = command, says = command.map(shown).join(' '), found = WIN ? find(name, folder) : name;
  if (!WIN || (found && /\.(exe|com)$/i.test(found))) return { file: found, args, says };
  if (args.some((a) => /[\r\n]/.test(a))) throw new Error(`${name} is a batch file or a word of the shell, and to those Windows cannot give a text of several lines.`);
  /* the name of a file stands in quotation marks. Without them the shell takes the words after it for a part of the name */
  const batch = /\.(cmd|bat)$/i.test(found || ''), rest = args.map((a) => quoted(a, batch)).join(' ');
  return { file: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${guarded(found ? `"${found}"` : quoted(name))}${rest && ' '}${guarded(batch ? forBatch(rest) : rest)}"`], verbatim: true, says };
}

/* ---- running a command ---------------------------------------------------------------------------------------- */

/* the signs by which a program colours what it writes. No person sees them */
const COLOURS = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[ -/]+[0-~]|[0-Z\\^-~])/g;
/* The last lines of an output as a person would have seen them: without colours, and of a line that was written over again and again only the last. */
function lastLines(b, n) {
  const s = b.toString('utf8').replace(COLOURS, '');
  const l = s.split('\n').map((x) => x.replace(/\r+$/, '').split('\r').pop().trimEnd()).filter(Boolean).slice(-n);
  return l.map((x) => { const c = [...x]; return c.length > 200 ? c.slice(0, 200).join('') + ' …' : x; });
}
/* Looks for texts in a stream, also where a text lies across two pieces of it. Programs write in more than one way, so each is sought in three; and once more
   without the colours, for a text may be coloured in the middle, and what a person sees there counts. */
function seeker(texts) {
  const found = new Set(), forms = (t) => [Buffer.from(t, 'utf8'), Buffer.from(t, 'utf16le'), ...(/^[\0-\xff]*$/.test(t) ? [Buffer.from(t, 'latin1')] : [])];
  const needles = texts.map((t) => [t, forms(t)]), longest = Math.max(1, ...needles.flatMap((n) => n[1].map((b) => b.length)));
  const seek = (tail = Buffer.alloc(0)) => (d) => { const b = Buffer.concat([tail, d]); for (const [t, l] of needles) if (l.some((x) => b.includes(x))) found.add(t); return (tail = Buffer.from(b.subarray(Math.max(0, b.length - longest + 1)))); };
  const stream = () => {
    const all = seek(); let seen = null, tail, cut = '';                                 // cut: a colour that is not here to its end yet
    return (d) => {
      if (!seen && d.includes(27)) seen = seek(tail); tail = all(d); if (!seen) return;
      const s = (cut + d.toString('latin1')).replace(COLOURS, ''), i = s.lastIndexOf('\u001b'); cut = i >= 0 && s.length - i < 4096 ? s.slice(i) : ''; seen(Buffer.from(cut ? s.slice(0, i) : s, 'latin1'));
    };
  };
  return { found, stream };
}
/* Whoever listened to this program may have gone (a pipe into head does that). The command goes on, and so does the record. */
const deaf = new Set(); for (const to of [process.stdout, process.stderr]) to.on('error', () => deaf.add(to));
/* Runs a command and lets everything through as it comes. p: from plan(). look: texts to be found in the output, however long it is. keep: an open file for the output. */
function run(p, folder, { look = [], env = {}, keep = null, quiet = false } = {}) {
  return new Promise((ok) => {
    const h = crypto.createHash('sha256'), seek = seeker(look), from = process.hrtime.bigint(); let size = 0, last = Buffer.alloc(0), stopped = false, done = false, fault = '', c;
    const end = (exit, ended, open) => {
      if (done) return; done = true; process.off('SIGINT', stop);
      ok({ exit, ended: stopped ? 'Ctrl+C was pressed while it ran' : ended, open: !!open, ms: Number((process.hrtime.bigint() - from) / 1000000n), size, mark: h.digest('hex'), last, fault, has: (t) => seek.found.has(t) });
    }, not = (e) => end(-1, `it could not be started: ${/^(ENAMETOOLONG|E2BIG)$/.test(e.code) ? 'the command line is too long' : e.message}`);
    const stop = () => { stopped = true; }; process.on('SIGINT', stop);                    // the command gets it too, and may heed it or not; what came back must still be written
    try { c = spawn(p.file, p.args, { shell: !!p.shell, windowsVerbatimArguments: !!p.verbatim, cwd: folder, stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env, ...env }, windowsHide: true }); } catch (e) { return not(e); }
    for (const [s, to] of [[c.stdout, process.stdout], [c.stderr, process.stderr]]) {
      const see = seek.stream(); s.on('data', (d) => {
        h.update(d); size += d.length; last = Buffer.concat([last, d]).subarray(-65536); see(d);
        if (keep !== null && !fault) try { fill(keep, d); } catch (e) { fault = e.code || e.message; }
        if (quiet || deaf.has(to) || to.write(d)) return;
        const on = () => { to.off('drain', on); to.off('error', on); s.resume(); }; s.pause(); to.on('drain', on); to.on('error', on);
      });
    }
    c.on('error', not);
    c.on('exit', (code, sig) => {
      const how = [code ?? -1, sig ? `it was ended from outside (${sig})` : null]; c.on('close', () => end(...how));
      setTimeout(() => { end(...how, true); c.stdout.destroy(); c.stderr.destroy(); }, 3000).unref();      // something it started may still hold the output
    });
  });
}

/* The whole of an act: the expectation is closed, then the command runs, then what came back is closed.
   o: { words, command, folder, checks: [[what, value]], by, lines (how many of the last lines are written), keep (a file for the whole output), quiet, watch, tell }
   An error that carries ran came after the command had run. */
async function act(file, o) {
  /* everything that can be wrong is asked before anything is written */
  const folder = path.resolve(o.folder || '.'), s = there(folder), who = o.by ? [C.field('by', o.by)] : [], keep = o.keep && path.resolve(o.keep), was = new Map();
  if (!s || !fs.statSync(folder).isDirectory()) throw new Error('There is no such folder: ' + folder); if (!String(o.words || '').trim()) throw new Error('What do you expect? Write it before the command.');
  const p = plan(o.command, folder), checks = o.checks.map(([w, v]) => [w, C.field('x', v).slice(3)]), own = [file, file + '.lock', file + '.lock.old', file + '.new', ...(keep ? [keep] : [])], same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();      // checks: as they will stand in the record
  if (checks.filter((c) => c[0] === 'exit').length > 1) throw new Error('A command can end with one number only.');
  for (const [w, v] of checks) {
    if (!v) throw new Error(`What should be expected of "${w}"?`); if (w === 'exit' && !/^-?\d+$/.test(v)) throw new Error('An exit is a whole number.');
    if (!o.checks.some(([a, b]) => a === w && String(b).trim() === v)) throw new Error(`What you expect of "${w}" has several lines, or signs that cannot be written down. So it would be sought otherwise than you mean it. Give each line by itself.`); if (!/^(file|same|gone)$/.test(w)) continue;
    if (own.some((f) => same(f, path.resolve(folder, v)))) throw new Error(`${v} is written by Witness itself. It cannot show what the command does.`);
    was.set(v, measure(path.resolve(folder, v))); const m = was.get(v); if (w === 'same' && (!m || m.mark === C.FOLDER)) throw new Error(m ? `${v} is a folder. Only a file can be held against what it was; name the files in it.` : `${v} is not there, so it cannot stay the same.`);
  }
  let k = null; if (keep) try { k = fs.openSync(keep, 'wx'); } catch (e) { throw new Error(e.code === 'EEXIST' ? `There is something already at ${keep}` : `The output cannot be kept in ${keep}: ${e.code}`); }

  /* the expectation */
  const asked = ([w, v]) => C.field(w, w === 'same' ? C.named(v, was.get(v).size, was.get(v).mark) : v); let first;
  try { first = write(file, 'expected', [...who, C.field('run', p.says), C.field('in', C.nameSafe(nameOf(folder, file))), 'expect:', ...C.say(o.words), ...checks.map(asked)]); } catch (e) { if (k !== null) { fs.closeSync(k); fs.rmSync(keep, { force: true }); } throw e; }
  if (o.tell) o.tell('expected', first);

  /* the act */
  const a = o.watch === false ? null : snapshot(folder, own);
  const x = await run(p, folder, { look: checks.filter((c) => /text$/.test(c[0])).map((c) => c[1]), env: { WITNESS: path.resolve(file) }, keep: k, quiet: o.quiet }), b = a && snapshot(folder, own); if (k !== null) fs.closeSync(k);

  /* what came back, held against the expectation */
  const now = (v) => { const w = was.get(v); let n; try { n = measure(path.resolve(folder, v)); } catch { return { unread: true }; } return { was: w && w.mark, is: n && n.mark, touched: !!w && !!n && (w.mark !== n.mark || w.m !== n.m) }; };
  const n = o.lines ?? 12, came = C.answers(checks, { exit: x.exit, ended: x.ended, open: x.open, has: x.has, file: now }), files = o.watch === false ? [C.field('files', 'not looked at')] : changed(folder, a, b); let answers = came;
  const lines = (r) => {
    /* the command knows where the record lies. Does the expectation that was closed before it still stand there, and has no one answered it in the meantime? */
    const e = r && r.entries[first.number - 1], stands = !r || (!!e && e.state === 'holds' && C.hex(e.mark) === first.mark), before = !r || digest(r.bytes.subarray(0, first.size)) === first.all;
    answers = stands && before ? came : stands ? [['no', `${C.CHANGED}. The expectation still stands in it as entry ${first.number}, but something before it is not as it was`], ...came] : [['no', `${C.CHANGED}. The expectation that was closed as entry ${first.number}, with the mark ${first.mark}, does not stand in it any more`], ...came];
    const other = r && stands && r.entries.find((x) => x.at > first.number && x.is.kind === 'came back' && x.is.numbers('for')[0] === first.number); if (other) answers = [['no', `${C.CHANGED}. Entry ${other.at} was put in as an answer to entry ${first.number}, and not by this run`], ...answers];
    return [...who, C.field('for', stands ? String(first.number) : 'nothing'), C.field('exit', String(x.exit)), C.field('took', `${(x.ms / 1000).toFixed(1)} seconds`), C.field('output', x.size ? `${C.bytes(x.size)}, mark ${x.mark}` : 'nothing'),
      ...(n > 0 && x.size ? lastLines(x.last, n).flatMap((l) => C.say(l, '>')) : []), ...(x.open ? [C.field('still open', 'something it started was still running')] : []), ...(keep ? [C.field('kept', x.fault ? `not whole: ${x.fault}` : C.named(nameOf(keep, file), x.size, x.mark))] : []),
      ...files, ...answers.map(([w, t]) => C.field(w, t)), C.field('compared by', 'Witness'), C.field('result', C.resultOf(answers))];
  };
  try { const last = write(file, 'came back', lines).number; return { first: first.number, last, result: C.resultOf(answers), answers, exit: x.exit, ended: x.ended }; } catch (e) {
    /* the command has run. What came back must not be lost, even if the record cannot take it */
    const text = lines(null).join('\n') + '\n', name = `${path.basename(file)}, what came back for entry ${first.number}, not closed ${Date.now()}.txt`; let at = '';
    for (const d of [path.dirname(path.resolve(file)), os.tmpdir()]) if (!at) try { fs.writeFileSync(path.join(d, name), text, { flag: 'wx' }); at = path.join(d, name); } catch { /* then the next place */ }
    throw Object.assign(new Error(`The command has run, but what came back could not be written into the record. ${e.message}\n${at ? `It lies in ${at}` : 'It stands only here:'}\n${text}`), { ran: x.exit });
  }
}

/* ---- looking over ------------------------------------------------------------------------------------------------ */

/* A record may come from someone else. It must not make this computer knock at another one, or read from a device. */
const outside = (name) => /^[\\/]{2}/.test(name) || name.includes('\ufffd') || name.split(/[\\/]/).some((x) => /^(con|prn|aux|nul|com\d|lpt\d|conin\$|conout\$)\s*(\..*)?$/i.test(x));
/* what a second look can find out on this computer about the files a record names */
function know(file) {
  return {
    stands(name, mark, size) { if (outside(name)) return 'unknown'; const p = placeOf(name, file); try { const s = there(p); if (!s || !s.isFile()) return 'gone'; return s.size === size && hash(p) === mark ? 'stands' : 'changed'; } catch { return 'unknown'; } },
    inner(name) { if (!name || outside(name)) return null; try { const p = placeOf(name, file), s = there(p); if (!s || !s.isFile() || s.size > 2e8) return null; const r = open(p); return r.mended ? r.bytes : new Uint8Array(fs.readFileSync(p)); } catch { return null; } },
  };
}
const lookName = (file) => { const x = path.extname(file); return file.slice(0, file.length - x.length) + ', looked over' + (x || '.txt'); };
/* Goes through a record and writes what it found into a record of its own, beside it. That one can be looked over in its turn. fault: why it could not be written. */
async function look(file, { by, write: keep = true } = {}) {
  const r = open(file); if (!r) throw new Error('There is no record at ' + file);
  const res = await C.lookOver(r, know(file)), out = lookName(file); let at = null, fault = '';
  if (keep && r.entries.length) try { begin(out, `Looked over: ${r.title || path.basename(file)}`); at = write(out, 'looked over', [...(by ? [C.field('by', by)] : []), ...C.lookLines(path.basename(file), r, res)]); } catch (e) { fault = e.message; }
  return { r, ...res, out: at && at.file, number: at && at.number, fault };
}

module.exports = { C, open, load, write, begin, act, look, know, fileLines, nameOf, placeOf, measure, lookName, there, inside: { cut, alone, put, snapshot, changed, lastLines, run, plan, hash, HERE } };
