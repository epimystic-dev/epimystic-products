/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The language of Deed. A text goes in; a list of acts comes out, or the lines that cannot be understood, and why.
 *
 *   deed Move the website                              its name, always the first line
 *   let next be "C:\next"                              a name for a value. From here on {next} stands for it
 *   needs folder "C:\site\public"                      what has to be there before anything begins
 *   copy "C:\site\public" to "{next}\public"           an act, one on each line
 *     expect file "{next}\public\index.html"           a line set in belongs to the act above it
 *
 * The text is turned into acts once and for all: names are filled in, places are written out in full. So what a person is shown
 * is what will be done, word for word. Nothing is looked at on the disk here, except a deed that is done within this one.
 */
const path = require('path'), os = require('os');
const WIN = process.platform === 'win32', KEEP = '.deed';

/* What a line can look like. P is a place and T a text, both in quotes; N is a name, # a number, % a length of time, C a program.
   Three dots: the text follows below, on lines that begin with a bar. */
const LINES = {
  let: ['let N be T'], needs: ['needs file P', 'needs folder P', 'needs nothing at P', 'needs T in P'],
  make: ['make folder P', 'make file P with T', 'make file P with ...'], copy: ['copy P to P', 'copy P over P'], move: ['move P to P', 'move P over P'], remove: ['remove P'],
  change: ['change in P T to T', 'change in P T to ...'], run: ['run C', 'run C in P'], ask: ['ask T'], do: ['do P'],
  wait: ['wait at most % until file P is there', 'wait at most % until folder P is there', 'wait at most % until T answers'],
};
const BELOW = {
  expect: ['expect file P', 'expect folder P', 'expect nothing at P', 'expect T in P', 'expect it ends well', 'expect it ends with #', 'expect it says T'],
  to: ['to undo it run C', 'to undo it run C in P', 'to undo it put back P'], at: ['at most %'], let: ['let N be T'], this: ['this cannot be taken back, because R'], there: ['there is nothing to undo, because R'],
};
const LOOKS = { P: '"place"', T: '"text"', N: 'name', '#': '3', '%': '30 seconds', C: 'program', R: '...', '...': '...' }, spell = (f) => f.split(' ').map((w) => LOOKS[w] || w).join(' ');
const UNITS = { second: 1, seconds: 1, minute: 60, minutes: 60, hour: 3600, hours: 3600 }, NAME = /^\p{L}[\p{L}\p{M}\p{N}_-]*$/u;
const QUOTES = { '"': '"', '\u201c': '\u201d', '\u201d': '\u201d', '\u201e': '\u201c\u201d' };       // straight ones, and those that a word processor puts in
/* Signs that nobody sees. FORGING ones move what is written or turn its direction, and can paint one line over another; they are refused. The others take no room and
   make two names look alike; they are shown for what they are, except where a writing needs them, as Hindi and Arabic do, or a small picture does. */
const FORGING = /[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u202a-\u202e\u2066-\u2069]/;
const UNSEEN = /[\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029\ufff9-\ufffb\p{Default_Ignorable_Code_Point}]/gu, JOINS = /[\u200b-\u200d\ufe0f]/;
const NEEDS = /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Arabic}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Thai}\p{Script=Tibetan}\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}\ufe0f]$/u;
const needed = (c, i, t) => (c === '\r' ? i + 1 >= t.length || t[i + 1] === '\n' : JOINS.test(c) && NEEDS.test(t.slice(Math.max(0, i - 2), i))), plain = (t) => !/[^\x20-\x7e\t\n]/.test(t);
const hides = (t) => { if (plain(t)) return false; for (const m of t.matchAll(UNSEEN)) if (!needed(m[0], m.index, t)) return true; return false; };
/* A text so that nothing in it is hidden from whoever reads it. Marks that are heaped upon one letter could paint over other lines; they are counted out. "row": also many blanks in a row, behind which something could stand far away. */
const visible = (t, row) => { t = String(t); const x = plain(t) ? t : t.replace(UNSEEN, (c, ...r) => (needed(c, r.at(-2), t) ? c : `\u2039U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}\u203a`)).replace(/\p{M}{9,}/gu, (m) => ` \u2039${[...m].length} marks\u203a `); return row ? x.replace(/[\t\p{Zs}\u2800]{4,}/gu, (b) => ` \u2039${b.length} blanks\u203a `) : x; };
const DEVICE = /^(con|prn|aux|nul|(com|lpt)[\d\u00b9\u00b2\u00b3]|conin\$|conout\$)(\..*)?$/i;
const quote = (t) => `"${String(t).replace(/"/g, '""')}"`, or = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l.at(-1));
class Fault extends Error {}
const no = (say) => { throw new Fault(say); };

/* A line, as words and quoted texts. Inside straight quotes "" stands for one quote. */
function pieces(line) {
  const out = []; let i = 0;
  while (i < line.length) {
    if (/\s/.test(line[i])) { i++; continue; } const ends = QUOTES[line[i]]; let j = i + 1, v = '';
    if (!ends) { while (j < line.length && !/\s/.test(line[j]) && !QUOTES[line[j]]) j++; out.push({ v: line.slice(i, j) }); i = j; continue; }
    for (;; j++) { if (j >= line.length) no('A quote is opened in this line and not closed.'); if (ends.includes(line[j])) { if (line[i] === '"' && line[j + 1] === '"') { v += '"'; j++; continue; } break; } v += line[j]; }
    out.push({ q: true, v }); i = j + 1;
  }
  return out;
}
/* Does the line have this form? Gives what stands in the open places. "loose" lets quotes be missing, to be able to say so. */
function fit(form, line, loose) {
  const got = []; let j = 0;
  for (const w of form.split(' ')) {
    const t = line[j], bare = t && t.v.toLowerCase().replace(/,$/, ''); if (w === '...') { got.push(null); continue; } if (!t) return null;
    if (w === 'P' || w === 'T') { if (!t.q && !loose) return null; got.push(t.v); j++; } else if (w === 'N') { if (t.q) return null; got.push(t.v); j++; } else if (w === '#') { if (t.q || !/^\d+$/.test(bare)) return null; got.push(+bare); j++; }
    else if (w === '%') { const u = line[j + 1], unit = u && UNITS[u.v.toLowerCase().replace(/,$/, '')]; if (t.q || !/^\d+$/.test(bare) || !unit) return null; if (!+bare) no(`${bare} ${u.v} is no time at all.`); got.push({ seconds: +bare * unit, words: `${+bare} ${u.v.toLowerCase().replace(/,$/, '')}` }); j += 2; } else { if (t.q || bare !== w) return null; j++; }
  }
  return j === line.length ? got : null;
}
function read(set, line, top) {
  const first = line[0].v.toLowerCase(), forms = line[0].q || !Object.hasOwn(set, first) ? [] : set[first].filter((f) => !/ [CR]( |$)/.test(f));
  for (const form of forms) { const got = fit(form, line); if (got) return { form, got }; }
  for (const form of forms) if (fit(form, line, true)) no(`Places and texts stand in quotes: ${spell(form)}`);
  if (Object.hasOwn(set, first)) no(`I do not understand this line. It could be: ${or(set[first].map(spell))}`);
  no(top ? `I do not understand this line. A line begins with ${or(Object.keys(LINES))}.` : `I do not understand this line. A line that is set in belongs to the act above it and begins with ${or(['expect', 'to undo it', 'this cannot be taken back', 'there is nothing to undo', 'at most'])}.`);
}
/* A program, and the folder it runs in. The last in "folder" of the line names the folder; the rest is left as it was written. */
function program(raw) { raw = raw.trim(); if (!raw) no('Which program? For example: run node build.js'); const m = /^(.*\S)\s+in\s+(?:"((?:[^"]|"")+)"|[\u201c\u201e]([^\u201c\u201d]+)[\u201c\u201d])$/i.exec(raw), command = (m ? m[1] : raw).replace(/[\u201c\u201d\u201e]/g, '"'); if ((command.match(/"/g) || []).length % 2) no('A quote is opened in this line and not closed.'); if (command.length > 8000) no('This is longer than Windows can run. Write it into a file of its own and run that.'); return { command, folder: m ? (m[2] !== undefined ? m[2].replace(/""/g, '"') : m[3]) : null }; }

/* A place as it was written, made whole. What Windows would quietly turn into something else is refused. */
function place(text, here) {
  let p = text.trim(); if (!p) no('A place is missing in this line.');
  if (WIN) { p = p.replace(/\//g, '\\'); if (/^\\\\[?.]\\/.test(p) || /^\\(?!\\)/.test(p) || /^[a-z]:[^\\]/i.test(p)) no(`Write the whole place, such as C:\\folder\\file. This is not one: ${text}`); if (/^\\\\/.test(p)) no(`A place on the network needs a letter here. Give it one in Windows first, then write Z:\\folder. ${text}`); if (/^[a-z]:$/i.test(p)) p += '\\'; }
  if (/%[^%\\/ ]+%/.test(p)) no(`Names between % signs are not read here: ${text}. Write the whole place, or use {home}.`);
  if (!path.isAbsolute(p)) { if (!here) no(`This deed is not saved yet, so there is no folder to look from. Write the whole place, or save it first: ${text}`); p = path.join(here, p); }
  p = path.resolve(p); const names = p.slice(path.parse(p).root.length).split(path.sep).filter(Boolean);
  for (const n of names) {
    if (WIN && /[*?]/.test(n)) no(`One place at a time: * and ? have no meaning here. ${text}`); if (WIN && (/[<>:"|\x00-\x1f]/.test(n) || DEVICE.test(n))) no(`Windows cannot have a file or folder of this name: ${n}`); if (WIN && /[. ]$/.test(n)) no(`A name cannot end in a dot or a blank: "${n}"`);
    if (n.toLowerCase() === KEEP) no(`In ${KEEP} Deed keeps things aside. It cannot be named in a deed.`); if (n.length > 255) no(`A name can have 255 letters at most. This one has ${n.length}: ${n.slice(0, 40)}...`);
  }
  return p;
}
const day = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/*
 * understand(text, { file, load, now }) gives { name, file, needs, acts, faults, texts }.
 * load(place) gives the text of another deed. given: names that an outer deed sets. above: the deeds this one stands in.
 */
function understand(text, { file = null, load, now = Date.now(), given = {}, above = [] } = {}) {
  const here = file ? path.dirname(file) : null, D = { name: '', file, needs: [], acts: [], faults: [], texts: [[file, text]] }, used = new Set();
  const names = new Map(Object.entries({ ...(here ? { here } : {}), home: os.homedir(), temp: os.tmpdir(), today: day(now) })), own = new Set(names.keys()); for (const [n, v] of Object.entries(given)) names.set(n, v);
  const fill = (t) => t.replace(/\{([^{}\s]+)\}/g, (all, n) => { if (!names.has(n)) return all; used.add(n); return names.get(n); });
  const at = (t) => { for (const [, n] of t.matchAll(/\{([^{}\s]+)\}/g)) if (!names.has(n) && NAME.test(n)) no(`There is no name ${n}. Give it a value first: let ${n} be "...". If the folder itself is called so, write: let folder be "{${n}}"`); return place(fill(t), here); };
  const look = (form, g) => (/ file /.test(form) ? { what: 'file', path: at(g[0]) } : / folder /.test(form) ? { what: 'folder', path: at(g[0]) } : / nothing /.test(form) ? { what: 'nothing', path: at(g[0]) } : { what: 'text', text: fill(g[0]), path: at(g[1]) });
  let act = null, block = null, begun = false, last = 0;
  const close = (line) => { if (block && !block.lines.length) D.faults.push({ line: block.line, say: `The text is missing. Write it in quotes, or below this line on lines that begin with |` }); if (block) block.done(block.lines.map(fill)); block = null; void line; };
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = i + 1, bar = /^\s*\| ?(.*)$/.exec(raw); if (bar && block) { if (FORGING.test(bar[1])) D.faults.push({ line, say: 'In this line stand signs that move what is written, and can hide what it says. They cannot be used here.' }); block.lines.push(bar[1]); return; } if (!raw.trim() || /^\s*#/.test(raw)) return; close(line); last = line;
    try {
      if (FORGING.test(raw)) no('In this line stand signs that move what is written, and can hide what it says. Write it anew by hand.'); if (bar) no('A line that begins with | belongs under a line that ends in with or to.');
      if (!begun) { begun = true; const m = /^\s*deed\s+(.*\S)\s*$/i.exec(raw); if (m) { D.name = fill(m[1].replace(/^"(.*)"$/, '$1')); return; } D.faults.push({ line, say: 'The first line gives the deed its name, for example: deed Move the website' }); if (/^\s*deed\s*$/i.test(raw)) return; }
      const setIn = /^\s/.test(raw), rest = raw.trim();
      if (!setIn) {
        act = null; const m = /^run(?:\s+(.*))?$/i.exec(rest);
        if (/^deed(\s|$)/i.test(rest)) no('The name of the deed stands in the first line, and only there.');
        if (m) { const p = program(fill(m[1] || '')); act = { kind: 'run', line, expects: [], puts: [], command: p.command, folder: p.folder ? place(p.folder, here) : here || no('Say in which folder it runs: run program in "C:\\folder"') }; D.acts.push(act); return; }
        const { form, got } = read(LINES, pieces(rest), true), word = form.split(' ')[0], add = (a) => { act = { kind: word, line, expects: [], ...a }; D.acts.push(act); }, later = (key, end) => { block = { line, lines: [], done: (l) => { a[key] = l.join('\n') + (l.length && end ? '\n' : ''); } }; const a = act; };
        if (word === 'let') { if (!NAME.test(got[0])) no(`A name is one word of letters and numbers: ${got[0]}`); if (own.has(got[0])) no(`${got[0]} has a value of its own that cannot be changed.`); if (Object.hasOwn(given, got[0])) { used.add(got[0]); return; } if (names.has(got[0])) no(`${got[0]} has a value already.`); names.set(got[0], fill(got[1])); return; }
        if (word === 'needs') { if (D.acts.length) no('What a deed needs stands at the top, before the first act.'); D.needs.push({ line, ...look(form, got) }); return; }
        if (word === 'make') { if (/folder/.test(form)) add({ kind: 'folder', path: at(got[0]) }); else { add({ kind: 'file', path: at(got[0]), text: got[1] === null ? '' : fill(got[1]) }); if (got[1] === null) later('text', true); } } else if (word === 'copy' || word === 'move') add({ from: at(got[0]), to: at(got[1]), over: / over /.test(form) }); else if (word === 'remove') add({ path: at(got[0]) });
        else if (word === 'change') { if (!got[1]) no('Which text should be changed? The first text is empty.'); add({ path: at(got[0]), old: fill(got[1]), text: got[2] === null ? '' : fill(got[2]) }); if (got[2] === null) later('text', false); } else if (word === 'ask') { if (!got[0].trim()) no('What should be asked?'); add({ question: fill(got[0]) }); }
        else if (word === 'wait') { const [limit, x] = got; if (/answers/.test(form)) { const a = fill(x); let u; try { u = new URL(a); } catch { /* said below */ } if (!u || !/^https?:$/.test(u.protocol)) no(`This is not an address: ${a}. Write it whole, such as http://localhost:8080`); add({ what: 'address', address: a, limit }); } else add({ what: / file /.test(form) ? 'file' : 'folder', path: at(x), limit }); }
        else if (word === 'do') add({ path: at(got[0]), given: {} });
        return;
      }
      if (!act) no('This line is set in, but there is no act above it that it could belong to.'); let m;
      const way = (w) => { if (act.kind !== 'run') no('This act knows its own undoing. Only a program has to be told.'); if (act.way && !(act.way === 'put' && w.way === 'put')) no('The undoing of this program has been said already.'); Object.assign(act, w); };
      if ((m = /^to\s+undo\s+it\s+run(?:\s+(.*))?$/i.exec(rest))) { const p = program(fill(m[1] || '')); way({ way: 'run', undo: { command: p.command, folder: p.folder ? place(p.folder, here) : act.folder } }); return; }
      if ((m = /^this\s+can(?:not|'t| not)\s+be\s+taken\s+back\b[,.]?\s*(?:because\s+(.*\S))?\s*$/i.exec(rest))) { if (!m[1]) no('Say why, so that whoever reads it knows: this cannot be taken back, because ...'); way({ way: 'never', because: fill(m[1]).replace(/\.$/, '') }); return; }
      if ((m = /^there\s+is\s+nothing\s+to\s+undo\b[,.]?\s*(?:because\s+(.*\S))?\s*$/i.exec(rest))) { if (!m[1]) no('Say why, so that whoever reads it knows: there is nothing to undo, because ...'); way({ way: 'none', because: fill(m[1]).replace(/\.$/, '') }); return; }
      const { form, got } = read(BELOW, pieces(rest), false);
      if (/^to undo it put/.test(form)) { way({ way: 'put' }); act.puts.push(at(got[0])); return; }
      if (/^at most/.test(form)) { if (act.kind !== 'run') no('Only a program, or waiting, has a limit of time.'); act.limit = got[0]; return; }
      if (/^let/.test(form)) { if (act.kind !== 'do') no('A name is given a value on a line of its own, that is not set in. Set in, it belongs under do.'); if (!NAME.test(got[0])) no(`A name is one word of letters and numbers: ${got[0]}`); act.given[got[0]] = fill(got[1]); return; }
      if (/ it /.test(form) && act.kind !== 'run') no('Only a program ends or says something.');
      act.expects.push({ line, ...(/ends well/.test(form) ? { what: 'ends', code: 0 } : / ends with /.test(form) ? { what: 'ends', code: got[0] } : / says /.test(form) ? { what: 'says', text: fill(got[0]) } : look(form, got)) });
    } catch (e) { if (!(e instanceof Fault)) throw e; if (!/^\s/.test(raw)) act = { kind: 'broken', expects: [], puts: [], given: {} }; else if (act && !act.way && /^\s+(to\s+undo|this|there)/i.test(raw)) act.way = 'unclear'; D.faults.push({ line, say: e.message }); }
  });
  close(last);
  if (!begun) D.faults.push({ line: 1, say: 'There is nothing here yet. The first line gives the deed its name, for example: deed Move the website' }); else if (!D.acts.length && !D.faults.length) D.faults.push({ line: last, say: 'There is no act in it yet.' });
  for (const a of D.acts) {
    if (a.kind === 'run' && !a.way) D.faults.push({ line: a.line, say: `A program does not tell how it is undone, so you have to. Write one of these lines under it, set in: ${or(['to undo it run ...', 'to undo it put back "place"', 'there is nothing to undo, because ...', 'this cannot be taken back, because ...'])}` });
    if (a.kind === 'do') {                                                   // a deed within the deed: it is read now, and stands here whole
      const fault = (say) => D.faults.push({ line: a.line, say }), chain = [...above, ...(file ? [file] : [])].map((f) => f.toLowerCase()); a.inner = { name: path.basename(a.path), file: a.path, needs: [], acts: [], faults: [], texts: [] };
      if (chain.includes(a.path.toLowerCase())) { fault('A deed cannot do itself.'); continue; } if (chain.length > 20) { fault('These deeds stand too deep in one another.'); continue; } let t = null; try { t = load ? load(a.path) : null; } catch { /* said below */ } if (t === null || t === undefined) { fault(`There is no deed at ${a.path}`); continue; }
      a.inner = understand(t, { file: a.path, load, now, given: a.given, above: [...above, ...(file ? [file] : [])] }); D.texts.push(...a.inner.texts); for (const n of a.inner.unused) fault(`The deed ${a.inner.name || path.basename(a.path)} has no use for the name ${n}.`); for (const f of a.inner.faults) fault(`In ${f.file ? path.basename(f.file) : path.basename(a.path)}, line ${f.within || f.line}: ${f.say}`);
    }
  }
  D.unused = Object.keys(given).filter((n) => !used.has(n)); D.faults.sort((x, y) => x.line - y.line); return D;
}

/* An act in the words of the language, with everything filled in. */
/* "short" leaves out of places what they all share. A command and a text are never shortened: they have to be read as they are. */
function wording(a, short = (p) => p) {
  const at = (p) => quote(short(p)); if (a.kind === 'folder') return `make folder ${at(a.path)}`; if (a.kind === 'file') return `make file ${at(a.path)} with ${a.text.includes('\n') || a.text.length > 120 ? '...' : quote(a.text)}`;
  if (a.kind === 'copy' || a.kind === 'move') return `${a.kind} ${at(a.from)} ${a.over ? 'over' : 'to'} ${at(a.to)}`; if (a.kind === 'remove' || a.kind === 'do') return `${a.kind} ${at(a.path)}`; if (a.kind === 'change') return `change in ${at(a.path)} ${quote(a.old)} to ${a.text.includes('\n') ? '...' : quote(a.text)}`;
  if (a.kind === 'run') return `run ${a.command} in ${quote(a.folder)}`; if (a.kind === 'ask') return `ask ${quote(a.question)}`; if (a.kind === 'end') return `end of ${at(a.path)}`; return `wait at most ${a.limit.words} until ${a.what === 'address' ? `${quote(a.address)} answers` : `${a.what} ${at(a.path)} is there`}`;
}
const expecting = (e, short = (p) => p) => (e.what === 'text' ? `${quote(e.text)} in ${quote(short(e.path))}` : e.what === 'ends' ? (e.code ? `it ends with ${e.code}` : 'it ends well') : e.what === 'says' ? `it says ${quote(e.text)}` : e.what === 'nothing' ? `nothing at ${quote(short(e.path))}` : `${e.what} ${quote(short(e.path))}`);

/* Deeds within deeds, laid out as one row: 1, 2, 3.1, 3.2, 4. What stands in an inner deed is an act like any other. */
function row(D) {
  const out = [];
  (function lay(d, before, depth) { d.acts.forEach((a, k) => { const n = before + (k + 1), { inner, ...own } = a; if (a.kind === 'do') { const group = { ...own, n, depth, name: inner.name, needs: inner.needs, file: d.file, group: true }; out.push(group); lay(inner, n + '.', depth + 1); if (a.expects.length) out.push({ kind: 'end', n, depth, line: a.line, file: d.file, path: a.path, expects: a.expects, group: true }); group.expects = []; } else out.push({ ...own, n, depth, file: d.file }); }); })(D, '', 0);
  out.forEach((a, i) => { a.i = i; a.words = wording(a); }); return out;
}

/* Places are long, and most of it is the same each time. What all of them share is said once. */
function shared(places) { const all = places.map((p) => p.split(path.sep)); if (all.length < 2) return ''; let n = 0; while (all.every((p) => p.length > n + 1 && p[n].toLowerCase() === all[0][n].toLowerCase())) n++; return n > 2 ? all[0].slice(0, n).join(path.sep) + path.sep : ''; }

module.exports = { FORGING, hides, visible, shared, understand, row, wording, expecting, quote, or, place, LINES, BELOW, spell, KEEP };
