/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Imagining a deed. The acts are carried out one after the other in a picture of the disk, and the disk itself is only looked at.
 * What comes out is said for each act: what it would do, what is missing for it, what stands in its way, what it would replace, and
 * how it is undone. Then the whole is looked at from outside: from which act on there is no way back, and whether another order would
 * be better. The picture at the end is kept. When the deed has been done, the disk is held against it.
 *
 * A program cannot be imagined. What the deed expects of it goes into the picture, and what the deed says it may change becomes unsure
 * there. What is unsure is never called missing or wrong before; it is looked at when its turn comes.
 *
 * Whoever approves a deed may not know who wrote it. So nothing is left out of a command or a text, reasons are given as the words of
 * the deed and not as Deed's own, and it is said which file it is that will run.
 */
const path = require('path'), crypto = require('crypto');
const { row, wording, expecting, quote, shared, hides } = require('./words.js'), { key, within, size, change, meets, fold, why, KEEP } = require('./world.js');

const UNSURE = { k: 'unsure', unsure: true }, folder = (more) => ({ k: 'folder', real: null, all: true, kids: new Map(), ...more });
const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)), NUMBER = new Intl.NumberFormat('en'), DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), many = (n, one, more) => `${NUMBER.format(n)} ${n === 1 ? one : more}`, day = (m) => DAY.format(new Date(m));
const amount = (n, t) => (n.k === 'unsure' ? 'What is there by then' : n.k === 'file' ? (n.unsure ? 'A file' : `A file of ${size(t.size)}`) : t.files ? `${many(t.files, 'file', 'files')}${t.folders ? ` in ${many(t.folders, 'folder', 'folders')}` : ''}, ${size(t.size)}` : t.folders ? many(t.folders, 'empty folder', 'empty folders') : 'An empty folder') + (t.unsure && n.k === 'folder' ? ' at least' : ''), small = (t) => t[0].toLowerCase() + t.slice(1);

/* A picture of the disk. It is drawn only where somebody looks. What is moved or copied in it keeps the place where it really lies. */
class Picture {
  constructor(W, seen = () => {}, stale) { this.W = W; this.seen = seen; this.stale = stale; this.roots = new Map(); this.programs = []; }
  /* link: whether the list of its folder calls it a link. If nobody has said so, it is asked. A folder that leads elsewhere is a link here too. */
  draw(name, real, link) { const t = this.W.there(real), door = !!t && t.k === 'folder' && (link ?? this.W.leads(real)), k = door ? 'link' : t && t.k; this.seen(key(real), t && { ...t, k }); if (t && link === undefined) { const own = path.basename(this.W.straight(real)); if (own && key(own) === key(name)) name = own; } return t ? { name, real, k, door, s: t.s, m: t.m, all: false, kids: k === 'folder' ? new Map() : null } : null; }
  at(p) { const root = path.parse(p).root; if (!this.roots.has(key(root))) this.roots.set(key(root), this.draw(root, root)); let n = this.roots.get(key(root)); for (const name of p.slice(root.length).split(path.sep).filter(Boolean)) { if (!n || n.k === 'unsure') return n && UNSURE; if (n.k !== 'folder') return null; n = this.kid(n, name); } return n; }
  /* The place with the names as they are in the picture, letters large and small. The deed itself may have changed them a little before. */
  named(p) { const root = path.parse(p).root; let n = this.at(root), out = root.toUpperCase(); for (const name of p.slice(root.length).split(path.sep).filter(Boolean)) { n = n && n.kids ? this.kid(n, name) : null; out = path.join(out, (n && n.name) || name); } return out; }
  kid(n, name, link) { const k = key(name); if (!n.kids.has(k)) { const c = n.real && !n.all ? this.draw(name, path.join(n.real, name), link) : null; if (!c && n.unsure) return UNSURE; if (c && n.unsure) c.unsure = true; n.kids.set(k, c); } return n.kids.get(k); }
  within(n) { if (n.k !== 'folder') return []; if (n.real && !n.all) { const here = new Set(); for (const [name, link] of this.W.inside(n.real)) { this.kid(n, name, link); if (here.has(key(name))) n.twins = path.join(n.real, name); here.add(key(name)); } n.all = true; } return [...n.kids.values()].filter(Boolean).sort((a, b) => (a.name < b.name ? -1 : 1)); }
  /* here: what an act puts at a place, or expects there, is there when the next one comes, or that act has failed. Only a program that comes after so many others can change it. */
  put(p, n, here = this.programs.length) { const up = this.at(path.dirname(p)); if (up && up.kids) up.kids.set(key(path.basename(p)), { ...n, name: path.basename(p), here }); }
  sure(n, p) { return !n.unsure || (n.here >= 0 && !this.programs.slice(n.here).some((y) => y.at.some((q) => within(p, q)))); }
  take(p) { const up = this.at(path.dirname(p)); if (up && up.kids) up.kids.set(key(path.basename(p)), null); }
  /* After a fault the picture goes on as if the act had been possible, so that one fault is said once and not five times. */
  blur(p) { let q = p; while (path.dirname(q) !== q && !this.at(path.dirname(q))) q = path.dirname(q); this.put(q, UNSURE, -1); }
  /* A program may do here what it likes. */
  cloud(p) { const n = this.at(p), go = (x) => { x.unsure = true; x.here = -1; if (x.kids) for (const c of x.kids.values()) if (c) go(c); }; if (n && n !== UNSURE) go(n); else this.put(p, UNSURE, -1); }
  twin(n) { return { ...n, kids: n.kids && new Map([...n.kids].map(([k, c]) => [k, c && this.twin(c)])) }; }
  bytes(n) { return n.bytes || this.W.fs.readFileSync(n.real); }
  see(p) { const n = this.at(p); return n && { k: n.k, unsure: n.unsure, bytes: () => this.bytes(n) }; }
  async tally(n) { const t = { files: 0, folders: 0, links: 0, size: 0, last: 0, unsure: false, door: null, twins: null }; const walk = async (x, top) => { if (x.unsure) t.unsure = true; if (x.k === 'file') { t.files++; t.size += x.s || 0; t.last = Math.max(t.last, x.m || 0); } else if (x.k === 'link') { t.links++; if (x.door) t.door = x.real; } else if (x.k === 'folder') { if (!top) t.folders++; await this.W.breathe(); if (this.stale && this.stale()) throw new Error('Something newer is being looked at.'); for (const c of this.within(x)) await walk(c); if (x.twins) t.twins = x.twins; } }; await walk(n, true); return t; }
  entries(p) { const n = this.at(p); if (!n) return null; const out = [], walk = (x, rel) => { out.push({ p: rel, k: x.k, ...(x.k === 'file' ? { s: x.s } : {}), ...(x.door ? { door: true } : {}), ...(x.unsure ? { unsure: true } : {}) }); if (x.k === 'folder') for (const c of this.within(x)) walk(c, rel ? rel + '/' + c.name : c.name); }; walk(n, ''); return out; }
}

const MAYBE = 'A program works here before, so nobody can know yet if this place will be free.';
const link = (p) => `${p} is a link that leads somewhere else. Name the place itself.`, nested = 'One of the two places lies inside the other.';
/* What is not there, but may be made by a program that runs before: then the deed has to say so. */
const gone = (p, P, sort) => { const x = P.programs.filter((y) => y.at.some((q) => within(p, q))).at(-1); return `There is ${sort ? `no ${sort}` : 'nothing'} at ${p}.${x ? ` If the program in act ${x.n} makes it, write that under act ${x.n}: expect ${sort || 'file'} ${quote(p)}` : ''}`; };
function source(p, P, s) { const n = P.at(p); if (!n) { s.faults.push(gone(p, P)); return null; } if (n.k === 'link' || n.k === 'other') { s.faults.push(n.k === 'link' ? link(p) : `${p} is neither a file nor a folder.`); return null; } if (path.dirname(p) === p) { s.faults.push(`${p} is a whole drive. Name something on it.`); return null; } if (n.k === 'unsure') s.notes.push('Nobody can know yet what will be there.'); return n; }
const taken = (n, p) => { const a = ['file', 'folder', 'link'].includes(n.k) ? 'a ' + n.k : 'something'; return n.unsure ? `After the acts before this one there will be ${a} at ${p}.` : `There is ${a} at ${p} already.`; };
/* Is there room for something new at this place? What stands there is replaced only where the deed says "over". */
async function room(p, over, P, s, hint = 'If it should be replaced, write "over" instead of "to".') {
  const up = path.dirname(p), u = P.at(up), n = P.at(p); if (up === p) { s.faults.push(`${p} is a whole drive. Name something on it.`); return false; }
  if (!u) s.faults.push(`The folder ${up} is not there. Put this line before it: make folder ${quote(up)}`); else if (u.k !== 'folder' && u.k !== 'unsure') s.faults.push(`${up} is a ${u.k} and not a folder.`); else if (n && !over && P.sure(n, p)) s.faults.push(`${taken(n, p)} ${hint}`); else if (n && n.k !== 'unsure') {
    if (!over) s.notes.push(`${n.real && key(n.real) === key(p) ? `There is a ${n.k} at that place now. ` : ''}${MAYBE}`); else if (n.k === 'link') s.faults.push(link(p)); else { const t = await P.tally(n); s.does = `It replaces what is there now: ${small(amount(n, t))}${t.last ? `, last changed on ${day(t.last)}` : ''}. That is kept aside until the deed is closed.`; }
  } else if (over && !n) s.notes.push('There is nothing at that place now, so nothing is replaced.');
  if (s.faults.length) { if (!n) P.blur(p); return false; } if (n && n.k === 'unsure') s.notes.push(MAYBE); return true;
}
/* Can all of this be copied? */
function fits(t, s) { if (t.door) s.faults.push(`In it is a door to another drive, which cannot be copied: ${t.door}`); if (t.twins) s.faults.push(`In it are two names that differ only in large and small letters, which cannot be copied: ${t.twins}`); if (t.links && !t.door) s.notes.push(`${many(t.links, 'link', 'links')} in it: copied as ${t.links === 1 ? 'a link' : 'links'}, without what ${t.links === 1 ? 'it leads' : 'they lead'} to.`); return !s.faults.length; }

/* Every act in the picture. Each fills in: does, back (how it is undone), faults, notes. */
const IMAGINE = {
  async folder(a, P, s) {
    const n = P.at(a.path); if (n && n.k !== 'unsure' && (n.k === 'folder' || P.sure(n, a.path))) { if (n.k !== 'folder') return s.faults.push(taken(n, a.path)); s.does = 'It is there already, so nothing is made.'; s.back = 'There is nothing to undo.'; s.way = 'none'; return; }
    if (n) { s.notes.push(MAYBE); s.top = a.path; P.put(a.path, folder({ unsure: true })); s.does = 'A new folder.'; s.back = 'It is taken away again.'; return; } const make = []; let p = a.path; while (!P.at(p)) { make.unshift(p); if (path.dirname(p) === p) return s.faults.push(`There is no drive ${p}`); p = path.dirname(p); } const base = P.at(p); if (base.k !== 'folder' && base.k !== 'unsure') return s.faults.push(`${p} is a ${base.k} and not a folder.`);
    for (const m of make) P.put(m, folder()); s.top = make[0] || a.path; s.does = make.length > 1 ? `A new folder. ${list(make.slice(0, -1).map((x) => quote(P.short(x))))} around it ${make.length > 2 ? 'are' : 'is'} made too.` : 'A new folder.'; s.back = 'It is taken away again.';
  },
  async file(a, P, s) { s.back = 'It is taken away again.'; const n = Buffer.byteLength(a.text); if (await room(a.path, false, P, s, `If it should be replaced, put this line before it: remove ${quote(a.path)}`)) { P.put(a.path, { k: 'file', s: n, bytes: Buffer.from(a.text), real: null }); s.does = n ? `A new file of ${size(n)}.` : 'A new, empty file.'; if (a.words.endsWith(' ...')) s.text = a.text; } },
  async copy(a, P, s) {
    const n = source(a.from, P, s), t = n && (await P.tally(n)); s.back = a.over ? 'The copy is taken away, and what was there before comes back.' : 'The copy is taken away again.'; if (!n) return P.blur(a.to); if (within(a.to, a.from) || within(a.from, a.to)) return s.faults.push(key(a.to) === key(a.from) ? 'Both places are the same.' : nested);
    if (fits(t, s) && (await room(a.to, a.over, P, s))) { P.put(a.to, P.twin(n)); s.does = `${amount(n, t)}.` + (s.does ? ' ' + s.does : ''); s.copies = [a.to, t.size]; }
  },
  async move(a, P, s) {
    const n = source(a.from, P, s), t = n && (await P.tally(n)); s.back = a.over ? 'It is moved back, and what was there before comes back.' : 'It is moved back.'; if (!n) return P.blur(a.to); if (a.from === a.to) return s.faults.push('Both places are the same.');
    if (key(a.from) === key(a.to)) { P.put(a.to, n); s.does = 'Only the letters of its name change, large or small.'; return; } if (within(a.to, a.from) || within(a.from, a.to)) return s.faults.push(nested);
    const far = P.drive(a.from) !== P.drive(a.to); if (far && !fits(t, s)) return P.blur(a.to); if (await room(a.to, a.over, P, s)) { P.take(a.from); P.put(a.to, n); s.does = `${amount(n, t)}.` + (s.does ? ' ' + s.does : ''); if (far) { s.copies = [a.to, t.size]; s.does += ' The two places are on different drives, so it is copied, and the old one is kept aside until the deed is closed.'; } }
  },
  async remove(a, P, s) { const n = source(a.path, P, s); s.back = 'It comes back to its place.'; if (!n) return; s.does = `${amount(n, await P.tally(n))}. It is kept aside until the deed is closed. After that it is gone.`; P.take(a.path); },
  async change(a, P, s) {
    s.back = 'The file comes back as it was before.'; if (a.old === a.text) return s.faults.push('Both texts are the same.'); const n = P.at(a.path); if (!n) return s.faults.push(gone(a.path, P, 'file')); const later = () => { s.does = 'A program works on this file before, so nobody can know yet what will stand in it. The text has to stand there exactly once.'; }; if (n.k === 'unsure' || (n.unsure && !n.real && !n.bytes)) return later(); if (n.k !== 'file') return s.faults.push(n.k === 'link' ? link(a.path) : `${a.path} is not a file.`); if (n.s > 2e8) return s.faults.push(`${a.path} is too large for this.`);
    const c = change(P.bytes(n), a.old, a.text); if (n.unsure && c.times !== 1) return later(); if (c.times < 0) return s.faults.push(`${a.path} is written in an old way that has no letters for this text.`); if (c.times !== 1) return s.faults.push(c.times ? `This text stands in it ${c.times} times. It has to stand there exactly once. Write more of what stands around it.` : 'This text does not stand in it.');
    s.does = `In line ${c.line}.`; s.change = [c.before, c.after]; if (a.words.endsWith(' ...')) s.text = a.text; P.put(a.path, { ...n, s: c.bytes.length, bytes: c.bytes, real: null, m: 0 }); s.copies = [a.path, c.bytes.length];
  },
  async run(a, P, s, see) {
    const f = P.at(a.folder); if (!f) s.faults.push(`The folder ${a.folder} is not there.`); else if (f.k !== 'folder' && f.k !== 'unsure') s.faults.push(f.k === 'link' ? link(a.folder) : `${a.folder} is not a folder.`);
    s.command = a.command; s.folder = a.folder; s.does = `A program${a.limit ? `, stopped after ${a.limit.words} at the latest` : ''}. What it will do cannot be known before.`; if (!s.faults.length) runs(a, P, s, see);
    if (a.way === 'run') { s.back = 'A program that the deed names is run:'; s.undo = { command: a.undo.command, folder: a.undo.folder }; if (!s.faults.length) runs(a.undo, P, s, see, true); } if (a.way === 'none') s.back = `The deed says that there is nothing to undo, because ${a.because}.`; if (a.way === 'never') s.back = `There is no way back. The deed says why: because ${a.because}.`;
    if (a.way === 'put') { const said = []; let sum = 0; for (const p of a.puts) { const n = P.at(p); if (!n) { said.push(`What then is at ${quote(P.short(p))} is taken away again, because nothing is there now.`); continue; } if (n.k === 'link') { s.faults.push(link(p)); continue; } const t = await P.tally(n); if (!fits(t, s)) continue; sum += t.size; said.push(`${quote(P.short(p))} is put back as it was. A copy of it is made before: ${small(amount(n, t))}.`); } s.back = said.join(' '); if (sum) s.copies = [a.puts[0], sum]; }
    if (!a.expects.some((e) => e.what !== 'ends')) s.notes.push('Nothing is expected of it but its own word that it ended well. A line such as expect file "place" would look at what it really brought.');
  },
  async wait(a, P, s) { s.back = 'There is nothing to undo.'; if (a.what === 'address') { s.does = `This address is asked again and again until something answers. If nothing does within ${a.limit.words}, the act has failed.`; return; } const n = P.at(a.path); a.outside = !n || n.k === 'unsure'; if (n && !n.unsure) { if (n.k !== a.what) return s.faults.push(`${a.path} is a ${n.k} and not a ${a.what}.`); s.does = 'It is there already, so nothing is waited for.'; return; } s.does = `If it does not come within ${a.limit.words}, the act has failed.`; bring(a, P); },
  async ask(a, P, s) { s.does = 'A question to you. Yes goes on. No counts as a failure.'; s.back = 'There is nothing to undo.'; },
  async do(a, P, s) { s.does = `The deed ${a.name || path.basename(a.path)}, as one act within this one.`; for (const e of a.needs) { const w = meets(e, (p) => P.see(p)); if (w) s.faults.push(`It needs something that is missing. ${w}`); } },
  async end() { /* what is expected of an inner deed is looked at below, as for every act */ },
};
/* Which file is it that will run? A program of the same name that lies in the folder goes before the one that everybody means. Everything that the command
   names and that is a file is looked at too, so that the seal changes if one of them does. All this is kept with the program (or the one that undoes it) as "exe" and "names",
   so that it is looked at again before it runs. */
function runs(p, P, s, see, undo) {
  const { command, folder: where } = p, last = /\sin\s+(\S.*)$/i.exec(command), known = (at) => { const n = P.at(at); if (n && n.k === 'file' && !n.unsure) p.names.push(at); return n; }; p.names = []; p.exe = null;
  if (last && (/^[a-z]:[\\/]/i.test(last[1]) || P.at(path.resolve(where, last[1]))?.k === 'folder')) s.faults.push(`The folder in which a program runs stands in quotes: in ${quote(last[1])}. As it is written, it belongs to the command.`);
  const note = (t) => { if (!s.notes.includes(t)) s.notes.push(t); }, found = see.which ? see.which(command, where, (p) => { const n = P.at(p); return !!n && n.k !== 'folder' && n.k !== 'unsure'; }) : true;
  if (!found) note(`I cannot find the program ${undo ? 'that undoes it ' : ''}now. If it is not there when its turn comes, ${undo ? 'the way back will be stuck here' : 'this act fails'}.`); else if (found.path) { p.exe = found.path; known(found.path); note(`${undo ? 'To undo it, this file runs' : 'This file runs'}: ${found.path}${found.other ? `. It lies in this folder and goes before ${found.other}.` : ''}`); }
  for (const w of command.match(/"[^"]+"|[^\s"&|<>()^,;=]+/g) || []) { const t = w.replace(/"/g, ''); if (t.length < 260 && !/[*?<>|\x00-\x1f]/.test(t) && !/^[\\/]{2}/.test(t) && !/:(?!\\|$)/.test(t.slice(1))) try { const n = known(path.resolve(where, t)); if (n && n.unsure && n.k === 'file') note('A program that runs before may still change what is run here.'); } catch (e) { if (!e.code) throw e; } }
}
/* What a program is expected to bring goes into the picture. */
function bring(e, P) {
  if (e.what === 'nothing') return P.take(e.path); if (!e.path) return; const up = []; for (let p = path.dirname(e.path); !P.at(p) && path.dirname(p) !== p; p = path.dirname(p)) up.unshift(p); for (const p of up) P.put(p, folder({ unsure: true })); const n = P.at(e.path);
  if (e.what === 'folder') { if (!n || n.k !== 'folder') P.put(e.path, folder({ unsure: true })); } else P.put(e.path, { ...(n && n.k === 'file' ? n : { k: 'file', real: null, s: 0 }), unsure: true });
}
/* The places of an act; those within its reach, for a program also the folder it runs in; the files that its lines name; and those to which it brings something. */
const places = (a) => [a.path && a.kind !== 'do' && a.kind !== 'end' ? a.path : null, a.from, a.to, ...(a.puts || [])].filter(Boolean), reach = (a) => [...places(a), ...(a.kind === 'run' ? [a.folder, ...(a.undo ? [a.undo.folder] : [])] : [])], files = (a) => [...(a.names || []), ...(a.undo?.names || [])], brought = (a) => (a.kind === 'run' ? a.puts : a.kind === 'folder' || a.kind === 'file' || a.kind === 'change' ? [a.path] : a.to ? [a.to] : []);

/* One walk through the acts in a given order. */
async function walk(W, acts, see) {
  const P = new Picture(W, see.seen, see.stale); P.short = see.short || ((p) => p); P.drive = (p) => { for (let d = p; ; d = path.dirname(d)) { const x = W.drive(d); if (x || path.dirname(d) === d) return x || d; } }; const steps = [], groups = new Map(), copied = new Map();
  for (const a of acts) {
    if (a.kind !== 'do' && a.kind !== 'end') { for (const k of ['path', 'from', 'folder']) if (a[k]) a[k] = P.named(a[k]); if (a.to) a.to = a.kind === 'move' && key(a.from) === key(a.to) ? path.join(P.named(path.dirname(a.to)), path.basename(a.to)) : P.named(a.to); if (a.puts) a.puts = a.puts.map((p) => P.named(p)); if (a.undo) a.undo = { ...a.undo, folder: P.named(a.undo.folder) }; } a.words = wording(a);
    const s = { n: a.n, i: a.i, line: a.line, kind: a.kind, depth: a.depth, group: !!a.group, words: a.words, brief: wording(a, P.short), way: a.kind === 'run' ? a.way : a.group || a.kind === 'ask' || a.kind === 'wait' ? 'none' : 'own', does: '', back: '', faults: [], notes: [...(a.leads || [])], expects: [] }; steps.push(s); if (a.kind === 'do') groups.set(a.n, s);
    try {
      const before = a.kind === 'run' ? a.expects.map((e) => (e.path ? meets(e, (p) => P.see(p)) : undefined)) : [], by = P.programs.filter((x) => !x.said && places(a).some((p) => x.at.some((q) => within(p, q) || within(q, p))));
      for (const p of [a.kind === 'move' ? a.from : null, a.kind === 'remove' ? a.path : null, a.over ? a.to : null, ...(a.puts || [])].filter(Boolean)) { const g = (see.guard || []).find(([q]) => within(q, p)); if (g) s.faults.push(`${p} holds ${g[1]}. A deed does not take that away.`); }
      for (const p of reach(a)) if (p.split(path.sep).some((n) => key(n) === key(KEEP)) || (places(a).includes(p) && (see.own || []).some((q) => within(p, q)))) s.faults.push(`${p} belongs to Deed itself. A deed does not work there.`); if (s.faults.length) continue;                 // also when a short name or a link leads there
      await IMAGINE[a.kind](a, P, s, see);
      for (const p of places(a)) { const o = (see.others || []).find((x) => x.keeps.some((q) => within(q, p))); if (o && !s.faults.length) s.faults.push(`In ${p} lies what the earlier deed "${o.name}" keeps aside. Close that deed first.`); }
      for (const p of brought(a)) { const g = (see.start || []).find(([q]) => within(p, q)); if (g) { s.danger = g[1]; s.notes.push(`This is ${g[1]}.`); } }
      if (by.length && a.kind !== 'run' && !s.faults.length && !s.notes.length) { for (const x of by) x.said = true; s.notes.push(`${by.length === 1 ? `Act ${by[0].n} is a program that works` : `Acts ${list(by.map((x) => x.n))} are programs that work`} here before it. So from here on it can still turn out differently.`); }
      if (a.kind === 'run') { P.programs.push({ n: a.n, at: [a.folder, ...a.puts] }); for (const p of a.puts) P.cloud(p); }
      a.expects.forEach((e, k) => {
        const x = { words: expecting(e, P.short) }; s.expects.push(x); if (a.kind === 'run') { if (e.path && before[k] === null) x.note = 'This is so already before the act. So it will not show that the program did anything.'; bring(e, P); return; } const w = e.path ? meets(e, (p) => P.see(p)) : null; if (!w) return; const n = P.at(e.path);
        if ((!n || (e.what === 'text' && n.k === 'file')) && P.programs.some((y) => y.at.some((q) => within(e.path, q)))) { x.note = 'Nobody can know yet if this will be so. A program works here before.'; bring(e, P); } else s.faults.push(`What is expected will not be so. ${w}`);
      });
      if (s.copies && see.room) { const [p, bytes] = s.copies, d = P.drive(p), sum = (copied.get(d) || 0) + bytes, free = see.room(p); copied.set(d, sum); if (sum * 1.02 + 2e7 > free) s.faults.push(`There is not enough room on this drive. Up to here ${size(sum)} are needed, and ${size(free)} are free.`); }
      if ([a.words, a.command, a.undo && a.undo.command, a.text, a.old, a.question, a.because].some((t) => t && hides(t))) s.notes.push('Here stand signs that nobody sees. They are shown like this: \u2039U+200B\u203a');
    } catch (e) { if (!e.code) throw e; s.faults.push(why(e)); }
    if (a.kind === 'end') { const g = groups.get(a.n); if (g) { g.expects.push(...s.expects); g.faults.push(...s.faults); } }                         // what is expected of a deed within the deed is said where that deed stands
  }
  return { P, steps };
}

/* Where things are kept aside: outside everything the deed has to do with, as near to it as can be, so that one renaming is enough to
   bring them there. Gives for every place that needs it two answers; the second is for when nothing may be made at the first. true: here only programs work. Nothing of theirs
   is kept there, but a drive that nobody presses can still forget what they did. */
function keeping(W, acts) {
  const all = acts.flatMap((a) => places(a)), mine = new Set(acts.flatMap((a) => (a.kind === 'copy' ? [a.to] : a.kind === 'wait' ? [] : places(a)))), theirs = acts.filter((a) => a.kind === 'run').flatMap((a) => [a.folder, ...(a.undo ? [a.undo.folder] : []), ...a.expects.map((e) => e.path).filter(Boolean)]), out = [];
  const beside = (p, set) => { let top = p; for (const q of set) if (within(p, q) && q.length < top.length) top = q; let d = path.dirname(top); while (path.dirname(d) !== d && W.there(d)?.k !== 'folder') d = path.dirname(d); return d; };
  for (const p of new Set([...mine, ...theirs])) out.push([p, [...new Set([beside(p, acts.flatMap((a) => reach(a))), beside(p, all)])], ...(mine.has(p) ? [] : [true])]); return out;
}
/* The outermost of some places; those that the deed changes; and those from which it only reads, or to which a program shall bring something. */
const outer = (all) => [...new Set(all.filter((p) => !all.some((q) => key(q) !== key(p) && within(p, q))).map((p) => all.find((q) => key(q) === key(p))))];
const tops = (acts, steps) => outer(acts.flatMap((a, i) => (a.kind === 'folder' ? [steps[i].top].filter(Boolean) : a.kind === 'copy' ? [a.to] : a.kind === 'wait' ? [] : places(a)))), reads = (acts, alter) => outer(acts.flatMap((a) => (a.kind === 'copy' ? [a.from] : a.kind === 'run' ? [...a.expects.map((e) => e.path).filter(Boolean), ...files(a)] : [])).filter((p) => !alter.some((q) => within(p, q))));

/* Would another order be better? What cannot be taken back should come last. An act that does not work without it stays behind it. */
async function better(W, acts, see) {
  const units = []; for (const a of acts) { const n = a.n.split('.')[0]; if (units.at(-1)?.n !== n) units.push({ n, acts: [] }); units.at(-1).acts.push(a); } for (const u of units) u.never = u.acts.some((a) => a.way === 'never');
  const first = units.findIndex((u) => u.never), later = first < 0 ? [] : units.slice(first + 1).filter((u) => !u.never); if (!later.length || units.length > 100) return { later: later.map((u) => u.n), order: null }; let front = units.filter((u) => !u.never), order = null;
  for (let i = 0; i <= units.length; i++) { order = [...front, ...units.filter((u) => !front.includes(u))]; const { steps } = await walk(W, order.flatMap((u) => u.acts).map((a) => ({ ...a })), { ...see, seen: undefined }), bad = new Set(steps.filter((s) => s.faults.length).map((s) => s.n.split('.')[0])), u = front.find((x) => bad.has(x.n)); if (!u) break; front = front.filter((x) => x !== u); }
  const now = units.map((u) => u.n).join(), then = order.map((u) => u.n); return { later: later.map((u) => u.n), order: then.join() === now ? null : then };
}

/*
 * imagine(D, W, see): D is the deed as understood, W the eyes. see: which (finds programs), room, guard (what must not be taken away), start (from
 * where Windows starts things by itself), others (deeds that are still open), own (what belongs to Deed itself), count (how many deeds were begun so far), stale (is something newer asked for?).
 */
async function imagine(D, W, see = {}) {
  const facts = new Map(), seen = (p, t) => facts.set(p, t && (t.k === 'file' ? [t.k, t.s, t.m] : [t.k]));
  const broken = Math.min(...D.faults.map((f) => f.line), Infinity), acts = [], needs = D.needs.map((e) => ({ ...e })); for (const a of row(D)) { if (!a.depth && (a.kind === 'broken' || a.line >= broken)) break; acts.push(a); }          // up to the first line that cannot be understood
  for (const a of [{ expects: needs }, ...acts]) {                                                                      // what is named by way of a link, or by a short name, gets its real place
    a.leads = []; const set = (o, k) => { if (!o[k] || (k === 'path' && (a.kind === 'do' || a.kind === 'end') && o === a)) return; let q = o[k]; try { q = W.straight(o[k]); } catch (e) { if (!e.code) throw e; } if (key(q) !== key(o[k])) { a.leads.push(`${o[k]} leads to ${q}.`); o[k] = q; } };
    for (const k of ['path', 'from', 'to', 'folder']) set(a, k); if (a.undo) set(a.undo, 'folder'); if (a.puts) a.puts.forEach((_, k) => set(a.puts, k)); for (const e of [...a.expects, ...(a.needs || [])]) set(e, 'path');
  }
  const base = shared(acts.flatMap((a) => [...places(a), ...(a.kind === 'do' ? [a.path] : []), ...a.expects.map((e) => e.path).filter(Boolean)])), short = (p) => (base && key(p).startsWith(key(base)) ? p.slice(base.length) : p); see = { ...see, short };
  const { P, steps } = await walk(W, acts, { ...see, seen }), faults = D.faults.map((f) => ({ line: f.line, say: f.say })); const start = new Picture(W, seen); for (const e of needs) { const w = meets(e, (p) => start.see(p)); if (w) faults.push({ line: e.line, say: `The deed needs something that is missing. ${w}` }); } faults.sort((a, b) => a.line - b.line);
  const ok = !faults.length && steps.length > 0 && steps.every((s) => !s.faults.length), never = steps.findIndex((s) => s.way === 'never'), alter = tops(acts, steps), b = ok ? await better(W, acts, see) : { later: [], order: null };
  /* The seal stands for this text and for everything that was looked at. If one of them changes, it is another seal, and has to be looked at again. The number of deeds
     begun so far is in it too, so that each seal can be used once and not twice. */
  const seal = crypto.createHash('sha256').update(JSON.stringify([see.count || 0, D.texts, acts, [...facts].sort((x, y) => (x[0] < y[0] ? -1 : 1))])).digest('hex').slice(0, 32);
  return { name: D.name, file: D.file, texts: D.texts, ok, faults, steps, acts, base: base.slice(0, -1), programs: acts.filter((a) => a.kind === 'run').flatMap((a) => [a.command, ...(a.undo ? [a.undo.command] : [])]), dangers: steps.filter((s) => s.danger).map((s) => [s.n, s.danger]), noWay: never < 0 ? null : steps[never].n, later: b.later, order: b.order,
    seal, facts, keeping: keeping(W, acts), alter, reads: reads(acts, alter), foretold: ok ? alter.map((p) => [p, P.entries(p)]) : [], older: (see.others || []).filter((o) => o.alter.some((p) => alter.some((q) => within(p, q) || within(q, p)))).map((o) => o.name) };
}
/* What really is there, held against what was imagined. Gives how many places were compared, and what is different. */
async function compare(W, foretold) {
  const known = fold(foretold), out = []; let count = 0, open = 0;
  for (const e of known.values()) { await W.breathe(); if (e.unsure) { open++; continue; } count++; const t = W.there(e.at); if (e.k === 'nothing') { if (t) out.push(`${e.at} is there`); continue; } if (!t) out.push(`${e.at} is not there`); else if (t.k !== e.k && !(e.door && t.k === 'folder')) out.push(`${e.at} is a ${t.k}`); else if (e.k === 'file' && t.s !== e.s) out.push(`${e.at} has ${size(t.s)} and not ${size(e.s)}`); if (t && t.k === 'folder' && e.k === 'folder') for (const [n] of W.inside(e.at)) if (!known.has(key(path.join(e.at, n))) && key(n) !== key(KEEP)) out.push(`${path.join(e.at, n)} is there`); }
  return { places: count, open, other: out };
}
module.exports = { imagine, compare, places, reach, files, outer, Picture, amount, many, list, day };
