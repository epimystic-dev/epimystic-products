/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Abide, from the outside.
 *
 *   node abide.js [C:\my\folder]                 opens the page in your browser (or double click ABIDE.bat)
 *   node abide.js keep C:\my\folder               keeps the folder as it is now (or drop the folder on KEEP.bat)
 *        --word "before the big change"           gives the moment a word. A moment with a word is never proposed for letting go
 *        --leave "node_modules,*.tmp"             leaves something out. Remembered for the next time; --leave none takes it back
 *        --all                                    reads every file again, also those that look unchanged
 *   node abide.js moments [C:\my\folder]          which moments there are
 *   node abide.js see C:\my\folder 3 [sub\folder] the folder as it was in moment 3
 *   node abide.js find C:\my\folder plan          looks for a name in all moments
 *   node abide.js life C:\my\folder plan.md       the life of one file through all moments
 *   node abide.js changed C:\my\folder [3 [5]]    what changed: since the last moment, in moment 3, or between 3 and 5
 *   node abide.js return C:\my\folder 3 [plan.md]          brings back the moment, or one file or folder of it
 *        --to D:\back\                           into this folder and not to its old place
 *   node abide.js letgo C:\my\folder 3 4          lets moments go. Instead of numbers: --proposal
 *   node abide.js rest                            condenses the store once more
 *   node abide.js check                           reads everything and says whether each moment is whole
 *   node abide.js mend [--from E:\Abide]          mends what can be mended, from the folder itself, from every other store that
 *                                                Abide knows, or from the one that is named
 *   node abide.js where                           where the stores lie, and whether that is another disk
 *
 * --store D:\Abide names the store. Without it, the store that was used for this folder before is taken.
 * It ends with the number 0 if all that was asked for was done and is whole, and with 1 if not.
 * A name with a space in it needs quote marks around it. What is not understood stops everything, and nothing is done.
 */
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib'), crypto = require('crypto'), { spawn, execFile } = require('child_process');
if (!zlib.zstdCompressSync || !crypto.hash) { console.error(`Abide needs Node.js 22.15 or later. This is ${process.version}. A newer one is free at nodejs.org.`); process.exit(1); }
const A = require('./lib/abide.js'), P = require('./lib/places.js');

/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const WIN = process.platform === 'win32', ROOT = process.env.SystemRoot || 'C:\\Windows', CMD = path.join(ROOT, 'System32', 'cmd.exe'), die = (no) => { console.error(no); process.exit(1); };

/* ---- what was asked ---- */

/* What is dropped on one of the two .bat files. Explorer puts a name with an & but without a space in no quote marks, and the
   command window cuts it there. The whole line, which the .bat file hands on, still has it. */
function droppedOn(bat) {
  const l = process.env.ABIDE_LINE || '', low = l.toLowerCase(), full = path.join(__dirname, bat).toLowerCase(); let i = low.indexOf(full); if (i >= 0) i += full.length; else { const m = new RegExp(`(?:^|[\\\\"\\s])${bat.replace('.', '\\.')}(?=["\\s]|$)`, 'i').exec(l); if (!m) return null; i = m.index + m[0].length; }
  let t = l.slice(i).replace(/^"/, ''); if ((t.match(/"/g) || []).length % 2) t = t.replace(/"\s*$/, ''); return [...t.matchAll(/"([^"]*)"|([^\s"]+)/g)].map((m) => m[1] ?? m[2]).filter(Boolean);
}
const args = process.argv.slice(2), HAND = args[0] === '--work'; if (!HAND) { const isKeep = args[0] === 'keep', d = droppedOn(isKeep ? 'KEEP.bat' : 'ABIDE.bat'); if (d?.length && d.every((p) => path.isAbsolute(p) && fs.existsSync(p))) args.splice(0, args.length, ...(isKeep ? ['keep'] : []), ...d); else if (isKeep && d && !d.length) die('Drop a folder on KEEP.bat, and its moment is kept. To look at the moments, start ABIDE.bat.'); } delete process.env.ABIDE_LINE;

/* What is not understood stops everything. A slip must never make an act larger: with a misspelt --leave something would be kept
   that was to be left out, and with a misspelt --to something would come back to another place. */
const VALUE = ['word', 'leave', 'store', 'to', 'from', 'port'], SWITCH = ['all', 'proposal', 'yes', 'quiet', 'help'], HELP = 'node abide.js --help tells what there is.';
const KNOWN = {                                                                        // how many words must and may follow, which options go with it, and an example
  keep: [1, 99, ['word', 'leave', 'store', 'all'], 'keep C:\\my\\folder'], moments: [0, 1, ['store'], 'moments C:\\my\\folder'], see: [2, 3, ['store'], 'see C:\\my\\folder 3'], find: [2, 9, ['store'], 'find C:\\my\\folder plan'], life: [2, 2, ['store'], 'life C:\\my\\folder plan.md'], changed: [1, 3, ['store'], 'changed C:\\my\\folder'],
  return: [2, 3, ['store', 'to'], 'return C:\\my\\folder 3 plan.md'], letgo: [1, 999, ['store', 'proposal', 'yes'], 'letgo C:\\my\\folder 3 4'], rest: [0, 0, ['store'], 'rest'], check: [0, 0, ['store'], 'check'], mend: [0, 0, ['store', 'from'], 'mend'], where: [0, 0, [], 'where'], page: [0, 1, ['port', 'quiet'], 'C:\\my\\folder'],
};
const said = {}, rest = []; if (!HAND) for (let i = 0; i < args.length; i++) {
  const m = /^--([a-z]+)(?:=(.*))?$/s.exec(args[i]); if (/^(-h|help|\/\?)$/i.test(args[i])) { said.help = true; continue; }
  if (!m) { if (args[i].startsWith('-')) die(`I do not know ${args[i]}. ${HELP}`); rest.push(args[i].replace(/"$/, '')); continue; }        // a backslash before the last quote mark makes the mark a part of the name
  if (SWITCH.includes(m[1])) { if (m[2] !== undefined) die(`--${m[1]} takes nothing after it.`); said[m[1]] = true; continue; } if (!VALUE.includes(m[1])) die(`I do not know --${m[1]}. ${HELP}`);
  const v = m[2] ?? args[++i]; if (v === undefined || !v.replace(/[,\s"]/g, '') || (m[2] === undefined && v.startsWith('--'))) die(`--${m[1]} needs something after it.`); if (said[m[1]] !== undefined && m[1] !== 'leave') die(`--${m[1]} stands there twice.`); said[m[1]] = said[m[1]] === undefined ? v.replace(/"$/, '') : `${said[m[1]]},${v}`;
}
const what = Object.hasOwn(KNOWN, rest[0]) && rest[0] !== 'page' ? rest.shift() : 'page', PORT = said.port === undefined ? 8800 : +said.port; if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) die('--port needs a number up to 65535.');
if (!HAND && !said.help) {
  const [least, most, may, example] = KNOWN[what]; if (what === 'page' && rest.length && !fs.existsSync(rest[0])) die(/[\\/:.]/.test(rest[0]) ? `There is no such folder: ${rest[0]}` : `I do not know "${rest[0]}". ${HELP}`);
  for (const o of [...VALUE, ...SWITCH]) if (said[o] !== undefined && !may.includes(o)) die(`--${o} does not go with ${what === 'page' ? 'the page' : what}. ${HELP}`);
  /* C:folder and C: mean the folder in which this window happens to stand on that drive. Nobody means that */
  for (const p of [...(what === 'keep' || what === 'page' ? rest : rest.slice(0, 1)), said.store, said.to, said.from]) if (p && WIN && /^[a-z]:(?![\\/])/i.test(p)) die(`${p} is not a whole path. Write it with a stroke after the drive: ${p.slice(0, 2)}\\${p.slice(2)}`);
  if (rest.length < least) die(`Something is missing. For example: node abide.js ${example}`); if (rest.length > most) die(`I do not understand "${rest[most]}". A name with a space in it needs quote marks around it.`);
}

/* ---- words ---- */
const count = (n) => n.toLocaleString('en-US'), size = (n) => (n < 1000 ? `${n} B` : n < 1e6 ? `${(n / 1e3).toFixed(1)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`), many = (n, w) => `${count(n)} ${w}${n === 1 ? '' : 's'}`;
const MONTH = 'January February March April May June July August September October November December'.split(' '), day = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), some = (l, n = 5) => clean(l.length > n ? `${l.slice(0, n).join(', ')} and ${count(l.length - n)} more` : list(l)), sum = (c, none = 'no file changed') => (c.blind ? 'what changed is not known' : '') || list(['formed', 'changed', 'moved', 'ended', 'left out', 'taken in', 'unread'].filter((h) => c[h]).map((h) => `${count(c[h])} ${h === 'unread' ? 'could not be read' : h}`)) || none;
const laid = (n) => `${n === 1 ? 'One damaged file that was put aside earlier still lies' : `${count(n)} damaged files that were put aside earlier still lie`} in the folder damaged of the store, and something of it may be in there. When everything is whole, you can delete that folder.`;
const tally = (r) => { const c = {}; if (r.blind) c.blind = 1; for (const x of r.changes) if (!x.dir) c[x.how] = (c[x.how] || 0) + 1; return c; };
/* The moments that a mending had to give up, in sentences. */
const given = (l) => { const by = new Map(); for (const x of l) if (x.n) { const k = JSON.stringify([x.folder, x.perhaps]); by.set(k, [...(by.get(k) || []), x]); } return [...[...by.values()].map((g) => `${g.length === 1 ? 'Moment' : 'Moments'} ${spans(g.map((x) => x.n).sort((a, b) => a - b))} of ${clean(g[0].folder)} ${g.length === 1 ? 'is' : 'are'} not there any more. ${g[0].perhaps ? `Perhaps you let ${g.length === 1 ? 'it' : 'them'} go: the note of that was damaged.` : `${g.length === 1 ? 'It was' : 'They were'} looked for everywhere and not found.`}`), ...l.filter((x) => x.file).map((x) => `The record of a moment can be read nowhere any more, and the moment is lost with it. It was put aside: ${clean(x.file)}`)]; };
const stopped = (l) => `Something in the store is missing, cannot be read, or was only put aside (${some(l.map((x) => (x.n ? `moment ${x.n} of ${path.basename(x.folder)}` : x.file)))}), and nobody knows which pieces it needs. So no piece was taken away. Mend the store. ${l.every((x) => /^damaged/.test(x.file || '')) ? 'If a check then finds everything whole, you can delete the folder damaged.' : 'What cannot be mended you can let go too.'}`;
/* Signs that no one sees, but that can hide a name or turn it round, are written out. */
const clean = (s) => s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
/* A pipe may take only a part at once. If nobody reads it any more, that is no fault. */
const out = (b) => { for (let at = 0; at < b.length;) try { at += fs.writeSync(1, b, at); } catch (e) { if (e.code !== 'EAGAIN') return false; } return true; };
const tiresome = (r) => r.restless > 2e6 && r.restless > r.room / 4;
const SIGN = { formed: '+', changed: '~', moved: '>', ended: '-', unread: '?', 'left out': ' ', 'taken in': '+' };

/* Another Abide may be working in the same store at this moment. Then this one waits for it, for ten minutes at most. */
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), patiently = (f, tell) => { for (const end = Date.now() + 6e5; ;) try { return f(); } catch (e) { if (!e.busy || Date.now() > end) throw e; if (tell) tell({ wait: true }); sleep(500); } };

/* ---- what can be done: the same for the command line and for the page ---- */
const DO = {
  keep(o, tell) {
    if (!fs.existsSync(o.folder)) throw new Error(`There is no such folder: ${o.folder}`); const dir = o.store ? P.own(o.store) : P.placeFor(o.folder), made = !A.isStore(dir);
    /* a store that is known and not there is never made anew without a word: another disk may have its letter today */
    if (made && !o.store && P.knows(dir)) throw new Error(`The store at ${dir} is not there now. If it lies on another disk, connect that disk. If it is gone for good, say where a new one should lie.`); if (made && !fs.existsSync(path.parse(path.resolve(dir)).root)) throw new Error(`There is no drive ${path.parse(path.resolve(dir)).root}`);
    const S = A.open(dir, { make: true }), r = patiently(() => A.keep(S, o.folder, { word: o.word, leave: o.leave, all: o.all, tell }), tell); let forgot = ''; try { P.remember(dir, o.folder); } catch (e) { forgot = `Where the store lies could not be noted (${e.code}). Name it the next time too.`; } return { forgot, store: S.dir, made, nothing: r.nothing, last: r.last && r.last.n, lastTime: r.last?.time, times: r.times, n: r.moment?.n, mark: r.moment?.mark, sum: r.sum, missed: r.missed, since: tally(r), blind: r.blind, fresh: r.fresh, room: A.room(S), restless: A.restless(S), due: due(S) };
  },
  now(o, tell) { const S = A.open(o.store), r = A.keep(S, o.folder, { dry: true, tell }); return { nothing: r.nothing, last: r.last?.n, changes: r.changes.slice(0, 2000), since: tally(r), sum: { files: r.sum.files, unread: r.sum.unread } }; },
  return(o, tell) { const S = A.open(o.store), m = moment(S, o); return A.giveBack(S, m, { path: o.path, to: o.to, tell }); },
  letgo(o, tell) { return patiently(() => A.letGo(A.open(o.store), o.marks, { tell }), tell); },
  rest(o, tell) { return patiently(() => A.rest(A.open(o.store), { tell }), tell); },
  check(o, tell) { return patiently(() => A.check(A.open(o.store), { tell, noted: true }), tell); },
  /* what is lost here may still lie in another store that Abide knows */
  mend(o, tell) { const from = (o.from ? [P.at(o.from)] : P.stores().filter((s) => s.here && A.key(s.dir) !== A.key(path.resolve(o.store))).map((s) => s.dir)).map((d) => { try { return A.open(d); } catch (e) { if (o.from) throw e; return null; } }), r = patiently(() => A.mend(A.open(o.store), { from, tell }), tell); return { healed: r.healed, lost: given(r.lost), before: r.before, after: r.after }; },
};
/* A store that nobody checks is not safe. After a month without a check that is said, in days, once something was kept long enough ago. */
const due = (S) => { const c = A.checked(S)?.time || 0, first = Math.min(...[...S.moments.values()].map((m) => m.time)), d = Math.floor((Date.now() - Math.max(c, first)) / 864e5); return d > 30 ? { days: d, never: !c } : null; };
const moment = (S, o) => { const m = [...S.moments.values()].find((x) => x.mark === o.mark); if (!m) throw new Error('This moment is not there any more.'); return m; };

/* ---- the command line ---- */
function terminal() {
  const progress = (t) => process.stderr.write(`\r${(t.wait ? 'Waiting until another program has finished …' : t.share !== undefined ? `… ${Math.round(t.share * 100)}%` : `… ${many(t.files, 'file')}, ${size(t.bytes)}`).padEnd(46)}`), clear = () => process.stderr.write(`\r${' '.repeat(48)}\r`), NONE = 'No moment was kept yet. Begin with: node abide.js keep C:\\my\\folder', none = () => { if (P.stores().length) process.exitCode = 1; else console.log(NONE); }, stores = () => (said.store ? [A.open(P.at(said.store))] : P.stores().map((s) => { try { return A.open(s.dir); } catch (e) { console.error(e.message); return null; } }).filter(Boolean));
  /* a folder by its path or by its name; without one, the only one there is */
  const which = (a) => { const all = stores().flatMap((S) => A.folders(S).map((f) => ({ S, ...f }))); if (!all.length) throw new Error(P.stores().length ? 'No store that Abide knows can be opened now.' : NONE); const hit = a === undefined ? all : all.filter((f) => A.key(f.folder) === A.key(path.resolve(a)) || A.key(path.basename(f.folder)) === A.key(a)); if (hit.length === 1) return hit[0]; throw new Error(hit.length > 1 && new Set(hit.map((f) => A.key(f.folder))).size === 1 ? `Several stores hold moments of this folder. Name one of them with --store: ${list(hit.map((f) => f.S.dir))}` : hit.length ? `Which folder? ${list(hit.map((f) => f.folder))}` : `No moment of ${a} was kept.`); };
  /* what lies in a folder may also be named by its whole path */
  const inner = (f, p = '') => (path.isAbsolute(p) && A.key(p + path.sep).startsWith(A.key(f.folder + path.sep)) ? path.relative(f.folder, p) : p).split(path.sep).join('/');
  const number = (f, a) => { const l = A.momentsOf(f.S, f.folder), all = a === 'last' ? l.slice(-1) : a === 'first' ? l.slice(0, 1) : /^\d+$/.test(a) ? l.filter((x) => x.n === +a) : [], m = all[0];
    /* two copies of a store that grew apart and were put together may both have a moment 4 */
    if (all.length > 1) throw new Error(`There are ${all.length} moments ${a} of this folder: ${list(all.map((x) => `one of ${day(x.time)}${x.word ? `, "${clean(x.word)}"` : ''}`))}. Choose in the page, where each has its own ring. Nothing was done.`);
    if (!m) throw new Error(`There is no moment ${a}. There are ${some(l.map((x) => String(x.n)), 12)}.`); return m; };
  const show = (l) => { for (const c of l.slice(0, 300)) console.log(`  ${SIGN[c.how]} ${clean(c.path)}${c.dir ? '\\' : ''}${c.from ? `   (was ${clean(c.from)})` : ''}${c.dir || c.size === undefined ? '' : `   ${c.was !== undefined && c.how === 'changed' ? `${size(c.was)} to ` : ''}${size(c.size)}`}${c.rights ? '   (only its rights)' : c.how === 'left out' || c.how === 'taken in' ? `   (${c.how})` : ''}`); if (l.length > 300) console.log(`  and ${count(l.length - 300)} more`); };

  if (what === 'keep') {
    /* all of them are looked at before the first is kept: C:\my folder without quote marks would otherwise keep C:\my */
    const given = [...new Set(rest.map((a) => path.resolve(a)))]; for (const folder of given) { const st = fs.statSync(folder, { throwIfNoEntry: false }); if (!st) throw new Error(`There is no such folder: ${folder}. A name with a space in it needs quote marks around it. Nothing was kept.`); if (!st.isDirectory()) throw new Error(`${folder} is a file. Abide keeps folders. Keep the folder it lies in: ${path.dirname(folder)}`); }
    /* If one of several cannot be kept, the others are kept all the same, and it is said which one was not */
    const not = []; for (const folder of given) {
      if (!said.store && !P.stores().length) process.stderr.write('\rLooking which disk each drive lies on …'); let r; try { r = DO.keep({ folder, store: said.store, word: said.word, all: said.all, leave: said.leave === undefined ? null : said.leave === 'none' ? [] : said.leave.split(',').map((x) => x.trim()).filter(Boolean) }, progress); } catch (e) { if (given.length < 2) throw e; not.push(`${folder}: ${e.message}`); continue; } finally { clear(); }
      if (r.nothing) console.log(`${path.basename(folder) || folder}: nothing has changed since moment ${r.last} of ${day(r.lastTime)}${r.times ? `, except the times of ${many(r.times, 'file')}` : ''}. That moment stands for now too.`);
      else console.log(`Moment ${r.n} of ${path.basename(folder) || folder} is kept: ${many(r.sum.files, 'file')}, ${size(r.sum.bytes)}.${r.last ? ` Since moment ${r.last}: ${sum(r.since)}. New in it: ${size(r.fresh.bytes)}.` : ''}`);
      if (r.missed.length) console.log(`  Nothing in the folder is called ${some(r.missed)}, so nothing was left out for it.`); if (r.blind) console.log(`  The list of moment ${r.last} is damaged in the store, so the two could not be compared. Mend the store: node abide.js mend`); if (r.sum.unread.length) { console.log(`  Not in it, because it could not be read: ${some(r.sum.unread)}.`); process.exitCode = 1; } if (r.sum.vanished.length) console.log(`  Was gone again before it could be read, and is not in it: ${some(r.sum.vanished)}.`); if (r.sum.moving.length) console.log(`  Was being written while it was kept, and may be a mixture of two states: ${some(r.sum.moving)}.`); if (r.sum.restless) console.log('  Files were put into the folder or taken out of it all the time while it was kept. What was moved then may be missing.'); if (r.sum.stores) console.log('  A store of Abide lies in this folder. It was left out.');
      if (r.due) console.log(`  ${r.due.never ? 'The store was never checked' : `The store was checked ${count(r.due.days)} days ago`}. Start ABIDE.bat, open The store and press Read everything and check it.`); if (r.forgot) console.log(`  ${r.forgot}`); console.log(`  ${r.made ? 'A new store was made at' : 'The store is'} ${r.store}. All moments in it take ${size(r.room)}.`); if (tiresome(r)) console.log(`  ${size(r.restless)} of it lie as they came. If the store rests, it will probably need less: node abide.js rest`); if (r.made) console.log(`  ${P.meaning(r.store, folder).text}`);
    } if (not.length) { console.log(`\n${many(not.length, 'folder')} ${not.length === 1 ? 'was' : 'were'} NOT kept:\n  ${not.join('\n  ')}`); process.exitCode = 1; } return;
  }
  if (what === 'moments') { if (rest.length) { const f = which(rest[0]), l = A.momentsOf(f.S, f.folder), G = (A.gone(f.S)[A.key(f.folder)] || []).filter((x) => !l.some((m) => m.n === x[0])); console.log(`${f.folder}\n  in ${f.S.dir}\n`); for (const m of l) console.log(`  ${String(m.n).padStart(4)}  ${day(m.time).padEnd(26)} ${many(m.files, 'file').padStart(13)}  ${size(m.bytes).padStart(9)}   ${m.before ? sum(m.since) : 'the first'}${m.word ? `   "${clean(m.word)}"` : ''}${m.unread ? `   without ${many(m.unread, 'file')} that could not be read` : ''}`); for (const [one, more, g] of [['was let go', 'were let go', G.filter((x) => !x[3])], ['is not there any more', 'are not there any more', G.filter((x) => x[3])]]) if (g.length) console.log(`\n  ${g.length === 1 ? 'Moment' : 'Moments'} ${some(g.map((x) => String(x[0])), 12)} ${g.length === 1 ? one : more}.`); return; }
    const all = stores(); if (!all.length) return none(); for (const S of all) { console.log(`${S.dir}   ${size(A.room(S))}`); for (const f of A.folders(S)) console.log(`  ${f.folder}   ${many(f.count, 'moment')}, the last on ${day(f.last.time)}`); } return; }
  if (what === 'see') { const f = which(rest[0]), m = number(f, rest[1]), p = inner(f, rest[2]), e = A.locate(f.S, m, p); if (!e) throw new Error(`${p} was not there in moment ${m.n}.`); if (e[0] === 'f' || e[0] === 'm') { const b = A.whole(f.S, e[5], e[6]); if (!process.stdout.isTTY) return void out(b); if (b.includes(0)) return console.log(`This is not a text (${size(b.length)}). To have it back: node abide.js return "${f.folder}" ${m.n} "${p}"`); return void out(Buffer.from(b.toString().split('\n').map((x) => clean(x.replace(/\r$/, '').replace(/\t/g, '    '))).join('\n'))); } console.log(`${f.folder}${p ? path.sep + p : ''}, moment ${m.n}, ${day(m.time)}\n`); for (const x of A.entries(f.S, e[4], e[5])) console.log(`  ${clean(x[1])}${x[0] === 'd' ? `\\   ${many(x[2], 'file')}, ${size(x[3])}` : x[0] === 'l' ? `   leads to ${clean(x[2])}` : x[0] === 'x' ? `   could not be read (${x[2]})` : `   ${size(x[2])}, ${day(x[3])}`}`); return; }
  if (what === 'find') { const f = which(rest[0]), l = A.search(f.S, A.momentsOf(f.S, f.folder), rest.slice(1).join(' ')); if (!l.length) console.log('This name is in no moment.'); for (const x of l.slice(0, 200)) console.log(`  ${clean(x.path)}${x.dir ? '\\' : ''}   in ${x.in.length === 1 ? 'moment' : 'moments'} ${spans(x.in)}`); if (l.length > 200) console.log(`  and ${count(l.length - 200)} more. Write more of the name.`); return; }
  if (what === 'life') { const f = which(rest[0]), l = A.life(f.S, A.momentsOf(f.S, f.folder), inner(f, rest[1])); if (!l) throw new Error(`${rest[1]} is in no moment of this folder.`); for (const x of l) if (!['stays', 'gone', 'not yet'].includes(x.how)) console.log(`  moment ${String(x.n).padStart(4)}, ${day(x.time)}: ${x.how === 'unread' ? 'could not be read' : x.how}${x.path ? `, ${clean(x.path)}` : ''}${x.size !== undefined ? `, ${size(x.size)}` : ''}`); return; }
  if (what === 'changed') {
    const f = which(rest[0]), l = A.momentsOf(f.S, f.folder); if (rest.length < 2) { const r = A.keep(f.S, f.folder, { dry: true, tell: progress }); clear(); if (r.nothing) return console.log(`Nothing has changed since moment ${r.last.n}${r.times ? `, except the times of ${many(r.times, 'file')}` : ''}.`); console.log(`Since moment ${r.last.n}, ${day(r.last.time)}, and not kept yet: ${sum(tally(r), 'only folders')}.`); return show(r.changes); }
    const a = number(f, rest[1]), b = rest[2] ? number(f, rest[2]) : null, x = b ? a : l[l.indexOf(a) - 1], y = b || a, c = A.changes(f.S, x, y); console.log(x ? `From moment ${x.n} to moment ${y.n}: ${c.list.length ? sum(tally({ changes: c.list }), 'only folders') : c.times ? 'only the times of files' : 'nothing changed'}.` : `Moment ${y.n} is the first.`); return show(c.list);
  }
  if (what === 'return') { const f = which(rest[0]), m = number(f, rest[1]), p = inner(f, rest[2]), r = A.giveBack(f.S, m, { path: p, to: said.to, tell: progress }); clear(); console.log(`Moment ${m.n} of ${day(m.time)} is back${p ? `, that is ${p} from it` : ''}: ${many(r.files, 'file')}, ${size(r.bytes)}.\n  ${r.to}${r.closed ? '\n  Read again, it is exactly what was kept.' : ''}`); if (r.late.length) console.log(`  Only the time of ${some(r.late)} could not be set as it was.`); if (r.more.length) console.log(`  Something else was laid into it meanwhile and is still in it: ${some(r.more)}.`); for (const x of r.lost.slice(0, 50)) console.log(`  Not returned: ${clean(x.path)}, ${x.why}.`); if (r.lost.length > 50) console.log(`  Not returned: ${count(r.lost.length - 50)} more.`); process.exitCode = r.lost.length ? 1 : 0; return; }
  if (what === 'letgo') {
    const f = which(rest[0]), l = A.momentsOf(f.S, f.folder); let go; if (said.proposal && rest.length > 1) throw new Error('Name moments, or write --proposal. Both together are not understood.'); if (said.yes && !said.proposal) throw new Error('--yes goes with --proposal only.');
    if (said.proposal) { const p = A.proposal(l); go = p.go; for (const m of l) console.log(`  ${p.stay.has(m.mark) ? 'stays' : 'goes '}  ${String(m.n).padStart(4)}  ${day(m.time)}${p.stay.has(m.mark) ? `   ${p.stay.get(m.mark)}` : ''}`); if (!go.length) return console.log('\nThere is nothing to let go.'); if (!said.yes) return console.log(`\nThis is a proposal. Nothing was let go. To let ${go.length === 1 ? 'this one' : `these ${go.length}`} go, write the same line with --yes`); }
    else { if (rest.length < 2) throw new Error('Which moments? node abide.js letgo C:\\my\\folder 3 4, or --proposal'); go = [...new Set(rest.slice(1).map((n) => number(f, n)))]; }
    const r = DO.letgo({ store: f.S.dir, marks: go.map((m) => m.mark) }, progress); clear(); console.log(`${r.count === 1 ? `Moment ${go[0].n} was` : `${r.count} moments were`} let go. ${size(Math.max(0, r.freed))} became free. All other moments are as they were.${r.stopped ? `\n  Only the records were taken away. ${stopped(r.stopped)}` : ''}${r.aside ? `\n  ${laid(r.aside)}` : ''}`); if (r.stopped) process.exitCode = 1; return;
  }
  if (what === 'where') { for (const s of P.stores()) { console.log(`${s.dir}${s.here ? '' : '   is not there now'}`); if (s.here) for (const f of A.folders(A.open(s.dir))) console.log(`  ${f.folder}\n    ${P.meaning(s.dir, f.folder).text}`); } return; }
  if (['rest', 'check', 'mend'].includes(what)) {
    const all = stores(); if (!all.length) return none(); for (const S of all) {
      console.log(S.dir); if (what === 'rest') { const r = DO.rest({ store: S.dir }, progress); clear(); console.log(r.groups ? `  The store has rested. It took ${size(r.before)} and takes ${size(r.after)} now.` : '  The store has rested already.'); continue; }
      if (what === 'mend') { const r = DO.mend({ store: S.dir, from: said.from }, progress); clear(); console.log(r.healed ? `  ${many(r.healed, 'lost piece')} ${r.healed === 1 ? 'was' : 'were'} found again and laid anew.` : r.before.sound && r.before.whole ? '  There is nothing to mend.' : r.after.whole && !r.lost.length ? '  It is mended.' : '  What is lost was not found, neither in the folder as it is today nor in another store that Abide knows. If there is a copy of the store: node abide.js mend --from E:\\Abide'); for (const t of r.lost) console.log(`  ${t}`); report(r.after); if (r.lost.length) process.exitCode = 1; continue; }
      const r = DO.check({ store: S.dir }, progress); clear(); report(r);
    } return;
  }
}
function report(r) {
  console.log(`  ${many(r.files, 'file')} of the store, ${size(r.read)}, were read to the last byte. ${r.moments.length === 1 ? 'The one moment is' : `${count(r.moments.filter((m) => m.whole).length)} of ${many(r.moments.length, 'moment')} are`} whole.`); for (const b of r.bad) console.log(`  Damaged: ${b.file}. ${b.missing ? 'It is not there. ' : ''}${b.lost && !b.lost.length ? 'Nothing is lost by it.' : b.lost ? `${many(b.lost.length, 'piece')} in it cannot be read from it.` : b.why || 'It cannot be read.'}`);
  const same = new Map(); for (const m of r.moments.filter((x) => !x.whole)) { const k = m.unknown ? m.file : JSON.stringify([m.folder, m.touched, m.hidden]); if (same.has(k)) same.get(k).push(m); else same.set(k, [m]); }
  for (const l of same.values()) { const m = l[0]; if (m.unknown) { console.log(`  The record of a moment cannot be read: ${m.file}`); continue; } console.log(`  ${l.length === 1 ? 'Moment' : 'Moments'} ${spans(l.map((x) => x.n))} of ${m.folder}. These cannot be returned, all others are sound:`); for (const h of m.hidden) console.log(`      everything${h === '.' ? '' : ` in ${clean(h)}`}`); for (const p of m.touched.slice(0, 20)) console.log(`      ${clean(p)}`); if (m.touched.length > 20) console.log(`      and ${count(m.touched.length - 20)} more`); }
  for (const x of r.strange) console.log(`  This does not belong to the store: ${x}`); if (!r.whole || !r.sound) { console.log('  To mend what can be mended: node abide.js mend'); process.exitCode = 1; }
}
const spans = (l) => { const o = []; for (const n of l) { const s = o.at(-1); if (s && s[1] === n - 1) s[1] = n; else o.push([n, n]); } return list(o.flatMap(([a, b]) => (a === b ? [`${a}`] : b === a + 1 ? [`${a}`, `${b}`] : [`${a} to ${b}`]))); };

/* ---- the page ---- */
function serve(folder) {
  /* The key stands only in the address that this program opens, and the token only in the page that is shown for it. Without them
     another page or program that finds the port can do nothing. */
  const KEY = crypto.randomBytes(18).toString('base64url'), TOKEN = crypto.randomBytes(18).toString('base64url'), is = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const open = new Map(), mine = new Set(), tidied = []; let job = null, choosing = null;
  const store = (dir) => { const k = A.key(path.resolve(String(dir))); if (!P.stores().some((s) => A.key(s.dir) === k)) throw new Error('This store is not known.'); let S = open.get(k); if (S) try { A.inside.refresh(S); return S; } catch { open.delete(k); } S = A.open(dir); open.set(k, S); return S; };
  for (const s of P.stores()) if (s.here) try { const t = A.tidy(store(s.dir)); if (t) tidied.push({ dir: s.dir, hurt: t.hurt }); } catch { /* it is said when the store is used */ }
  /* One work after the other. Looking what the folder is like today is only a help and writes nothing: it is broken off when
     something else is to be done. */
  P.learn(); let row = Promise.resolve(); const run = (w, o) => { if (job?.what === 'now') job.stop(); const p = row.then(() => start(w, o)); row = p.catch(() => {}); return p; };
  const start = (w, o) => new Promise((ok, no) => {
    const c = spawn(process.execPath, [__filename, '--work'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); job = { what: w, said: null, since: Date.now(), stop: () => c.kill() }; let text = '', err = '', end = null;
    c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { text += d; const l = text.split('\n'); text = l.pop(); for (const x of l) { let m; try { m = JSON.parse(x); } catch { continue; } if (m.tell) { if (job) job.said = m.tell; } else end = m; } }); c.stderr.on('data', (d) => { err += d; }); c.on('error', (e) => { job = null; no(e); });
    c.on('close', () => { job = null; if (end?.done) ok(end.done); else no(new Error(end?.no || `It was cut off. Everything kept before is as it was. ${err.slice(-300)}`)); }); c.stdin.on('error', () => { /* it ended at once: that is said when it closes */ }); c.stdin.end(JSON.stringify({ ...o, what: w }));
  });
  /* A request that is empty or not complete does nothing. */
  const need = (o, ...names) => { for (const n of names) if (typeof o[n] !== 'string' || (!o[n] && n !== 'path')) throw new Error('This request is not complete. Nothing was done.'); return o; };
  /* The same act may arrive twice, because a browser sends a request again when its connection broke. Each act has a number of its
     own, and the second one gets the answer of the first. */
  const acts = new Map(), once = (o, f) => { need(o, 'act'); if (!acts.has(o.act)) { const p = f(); p.catch(() => {}); acts.set(o.act, p); if (acts.size > 99) acts.delete(acts.keys().next().value); } return acts.get(o.act); }, plain = (t) => String(t || '').trim().replace(/^"|"$/g, '');
  const brief = (m) => ({ n: m.n, mark: m.mark, time: m.time, word: m.word, files: m.files, folders: m.folders, bytes: m.bytes, unread: m.unread, moving: m.moving, since: m.since, fresh: m.fresh, first: !m.before, left: m.left });
  const text = (b) => { if (b.includes(0)) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } }, IMAGE = [['png', '89504e47'], ['jpeg', 'ffd8ff'], ['gif', '47494638'], ['bmp', '424d'], ['webp', '52494646']];
  const API = {
    state: () => ({ folder: folder || null, tidied: tidied.splice(0), stores: P.stores().map((s) => { if (!s.here) return s; try { const S = store(s.dir); return { ...s, room: A.room(S), folders: A.folders(S).map((f) => ({ folder: f.folder, name: path.basename(f.folder) || f.folder, count: f.count, last: f.last.time, there: fs.existsSync(f.folder) })) }; } catch (e) { return { ...s, here: false, why: e.message }; } }) }),
    job: () => ({ job: job && { what: job.what, said: job.said } }),
    look: ({ store: s, folder }) => { const S = store(s), l = A.momentsOf(S, folder); return { folder, name: path.basename(folder) || folder, there: fs.existsSync(folder), moments: l.map(brief), gone: (A.gone(S)[A.key(folder)] || []).filter((x) => !x[3] && !l.some((m) => m.n === x[0])), room: A.room(S), restless: A.restless(S), checked: A.checked(S) }; },
    list: ({ store: s, mark, path: p }) => { const S = store(s), e = A.locate(S, moment(S, { mark }), p || ''); if (!e || e[0] !== 'd') throw new Error('This folder was not there.'); return { lines: A.entries(S, e[4], e[5]).map((x) => ({ kind: x[0], name: x[1], ...(x[0] === 'd' ? { files: x[2], bytes: x[3] } : x[0] === 'l' ? { to: x[2] } : x[0] === 'x' ? { why: x[2] } : { bytes: x[2], time: x[3] }) })) }; },
    find: ({ store: s, folder, words }) => { const S = store(s), l = A.search(S, A.momentsOf(S, folder), String(words || '')); return { count: l.length, list: l.slice(0, 200).map((x) => ({ ...x, in: spans(x.in) })) }; },
    changed: ({ store: s, a, b }) => { const S = store(s), c = A.changes(S, a ? moment(S, { mark: a }) : null, moment(S, { mark: b })); return { list: c.list.slice(0, 2000), count: tally({ changes: c.list }), all: c.list.length, times: c.times }; },
    differ: ({ store: s, a, b, path: p, from }) => {
      const S = store(s), get = (m, q) => { if (!m) return Buffer.alloc(0); const e = A.locate(S, moment(S, { mark: m }), q); return e && (e[0] === 'f' || e[0] === 'm') ? A.whole(S, e[5], e[6]) : Buffer.alloc(0); }, x = get(a, from || p), y = get(b, p), d = A.lines(x, y); if (!d) return { before: x.length, after: y.length, lines: null };
      const keep = d.map((_, i) => d.slice(Math.max(0, i - 3), i + 4).some((z) => z[0] !== ' ')), out = []; d.forEach((l, i) => { if (keep[i]) out.push(l); else if (!out.length || out.at(-1)[0] !== '…') out.push(['…', '']); }); return { before: x.length, after: y.length, lines: out.slice(0, 3000), cut: out.length > 3000 };
    },
    show: ({ store: s, mark, path: p }) => { const S = store(s), e = A.locate(S, moment(S, { mark }), p); if (!e || (e[0] !== 'f' && e[0] !== 'm')) throw new Error('This file was not there, or it could not be read.'); if (e[2] > 1.2e7) return { size: e[2] }; const b = A.whole(S, e[5], e[6]), kind = IMAGE.find(([, h]) => b.toString('hex', 0, h.length / 2) === h), t = kind ? null : text(b); return { size: b.length, image: kind ? `data:image/${kind[0]};base64,${b.toString('base64')}` : undefined, text: t === null ? undefined : t.slice(0, 200000), cut: !!t && t.length > 200000 }; },
    life: ({ store: s, folder, path: p }) => { const S = store(s), l = A.life(S, A.momentsOf(S, folder), p); if (!l) throw new Error('This file is in no moment.'); return { life: l }; },
    proposal: ({ store: s, folder }) => { const S = store(s), p = A.proposal(A.momentsOf(S, folder)); return { stay: Object.fromEntries(p.stay), go: p.go.map((m) => m.mark) }; },
    where: async ({ folder, store: s }) => { await P.learn(); const f = plain(folder); if (!f) return {}; const dir = s ? P.own(plain(s)) : P.placeFor(f); return { store: dir, there: A.isStore(dir), ...P.meaning(dir, f) }; },
    keep: (o) => once(o, async () => {
      const f = plain(o.folder), dir = plain(o.store); if (!f) throw new Error('Which folder? Write its path, or choose it.'); if (!path.isAbsolute(f)) throw new Error('Write the whole path of the folder, from the drive on: C:\\my\\folder'); if (dir && !path.isAbsolute(dir)) throw new Error('Write the whole path of the store, from the drive on.');
      const r = await run('keep', { folder: path.resolve(f), store: dir || undefined, word: o.word, leave: o.leave === undefined ? null : String(o.leave).split(',').map((x) => x.trim()).filter(Boolean) }); folder = null; return { folder: path.resolve(f), ...r };
    }),
    now: (o) => { need(o, 'store', 'folder'); store(o.store); return run('now', { store: o.store, folder: o.folder }); },
    return: (o) => once(need(o, 'store', 'mark', 'path'), async () => { store(o.store); const to = plain(o.to); if (to && !path.isAbsolute(to)) throw new Error('Write the whole path of the folder, from the drive on: E:\\back'); const r = await run('return', { store: o.store, mark: o.mark, path: o.path, to: to ? path.join(to, path.sep) : null }); mine.add(r.to); return r; }),
    letgo: (o) => once(need(o, 'store'), async () => { store(o.store); if (!Array.isArray(o.marks) || !o.marks.length || !o.marks.every((m) => typeof m === 'string')) throw new Error('This request is not complete. Nothing was done.'); return run('letgo', { store: o.store, marks: o.marks }); }),
    ...Object.fromEntries(['rest', 'check', 'mend'].map((w) => [w, (o) => once(need(o, 'store'), async () => { store(o.store); return run(w, { store: o.store }); })])),
    forget: (o) => { need(o, 'store'); P.forget(o.store); open.delete(A.key(path.resolve(o.store))); return {}; },
    know: (o) => { if (!plain(o.store)) throw new Error('Which store? Write the path of its folder.'); const d = path.resolve(plain(o.store)); A.open(d); P.remember(d); return { store: d }; },
    reveal: ({ path: p }) => { if (!mine.has(p)) throw new Error('Only what was just returned can be shown.'); if (WIN) spawn(path.join(ROOT, 'explorer.exe'), [fs.statSync(p).isDirectory() ? `"${p}"` : `/select,"${p}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => {}).unref(); return {}; },
    choose: ({ why }) => choosing ||= new Promise((ok, no) => { if (!WIN) return no(new Error('Write the path of the folder instead.')); execFile(path.join(ROOT, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-STA', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $o=New-Object System.Windows.Forms.Form -Property @{TopMost=$true}; $d=New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description='${why === 'store' ? 'Where should the store lie?' : why === 'to' ? 'Into which folder should it come back?' : 'Which folder should be kept?'}'; if($d.ShowDialog($o) -eq 'OK'){[Console]::Write($d.SelectedPath)}`], { encoding: 'utf8', env: PLAIN }, (e, out) => (e ? no(new Error('The choice could not be opened. Write the path instead.')) : ok({ path: out.trim() }))); }).finally(() => { choosing = null; }),
  };
  /* a page that is closed while it asks must not end Abide */
  const server = http.createServer((q, r) => { answer(q, r).catch(() => r.destroy()); }), answer = async (q, r) => {
    const say = (code, body, type = 'application/json') => { r.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin' }); r.end(type === 'application/json' ? JSON.stringify(body) : body); };
    const hosts = ['127.0.0.1', 'localhost'].map((h) => `${h}:${server.address().port}`), from = q.headers['sec-fetch-site'], origin = q.headers.origin;
    if (!hosts.includes(q.headers.host) || (origin && !hosts.some((h) => origin === `http://${h}`)) || (from && from !== 'none' && from !== 'same-origin')) return say(403, { no: 'Not from here.' });
    const [where, ask] = q.url.split('?'); if (q.method === 'GET' && where === '/') return is(ask, KEY) ? say(200, fs.readFileSync(path.join(__dirname, 'abide.html'), 'utf8').replace('%TOKEN%', TOKEN), 'text/html') : say(403, 'Abide is open here, but only its own window knows the whole address. Look there, or start Abide again.', 'text/plain');
    const m = /^\/api\/([a-z]+)$/.exec(where); if (q.method !== 'POST' || !m || !Object.hasOwn(API, m[1])) return say(404, { no: 'There is nothing here.' }); if (!is(q.headers['x-abide'], TOKEN)) return say(403, { no: 'This page is from an earlier start of Abide. Close it and use the new one.' });
    let body = ''; q.setEncoding('utf8'); for await (const c of q) if ((body += c).length > 2e6) return say(413, { no: 'Too long.' });
    try { let o; try { o = Object(JSON.parse(body || '{}')); } catch { throw new Error('This request is not complete. Nothing was done.'); } say(200, (await API[m[1]](o)) ?? {}); } catch (e) { say(400, { no: e.message }); }
  };
  server.requestTimeout = 0; server.timeout = 0;                                       // a first keeping may take a long time
  /* Another Abide may be open already. Both may be: only one at a time works in a store, and the other one waits. */
  let second = false; server.on('error', (e) => { if (e.code === 'EADDRINUSE' && !second) { second = true; server.listen(0, '127.0.0.1'); } else die(e.message); });
  server.on('listening', () => {
    const a = `http://127.0.0.1:${server.address().port}/?${KEY}`; for (const d of tidied) console.log(`The last work in ${d.dir} had been cut off. ${d.hurt ? 'Something in this store is damaged or missing. Check it and mend it.' : 'Everything kept is as it was. What was left over was taken away.'}`);
    console.log(`Abide is open at ${a}\nClose this window, or press Ctrl+C, to end it. What is being done at that moment is broken off, and nothing half remains of it. The moments stay.`);
    if (!said.quiet && !process.env.ABIDE_QUIET && WIN) spawn(CMD, ['/d', '/c', 'start', '""', `"${a}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => {}).unref();
  });
  server.listen(PORT, '127.0.0.1'); for (const x of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(x, () => { if (job) job.stop(); process.exit(0); });
}

/* ---- which of the three is meant ---- */

/* A long work is done by a second program, so that the page can show how far it is. It says each step in one line. If nobody
   hears it any more, it goes on all the same. */
function hand() {
  let deaf = false, last = 0; const say = (x) => { deaf ||= !out(Buffer.from(JSON.stringify(x) + '\n')); };
  try { const o = JSON.parse(fs.readFileSync(0, 'utf8')); say({ done: DO[o.what](o, (t) => { if (Date.now() - last > 200) { last = Date.now(); say({ tell: t }); } }) ?? {} }); } catch (e) { say({ no: e.message || String(e) }); }
}
if (HAND) hand(); else if (said.help) console.log(fs.readFileSync(__filename, 'utf8').split('*/')[1].split('\n').slice(5).map((l) => l.replace(/^ \* ?/, '')).join('\n').trimEnd());
else if (what === 'page') serve(rest.length ? path.resolve(rest[0]) : null); else try { terminal(); } catch (e) { console.error(e.message); process.exitCode = 1; }
