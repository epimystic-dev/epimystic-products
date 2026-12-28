/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * A person at the same time. This judge knows of every content who made it: a person, rot, or Mend. So it can say after each deed what may
 * stand where and what may be said, without any mark and any date. It was written before its author had opened the other tests.
 *
 *   node tests/person.js                     all parts, about a minute           SEED=2 other cases, TIMES=10 more of them
 *   node tests/person.js rows gone           only these                          MEND=<folder> another version of Mend
 *
 *   rows        persons, rot and Mend, one deed after the other: saved, renamed, exchanged, copied, thrown away, held open, put back; old
 *               companions, those of other files, two of them; protected, looked at, healed with and without another copy, let go
 *   meanwhile   somewhere in the middle of a deed of Mend a person saves, renames, throws away, holds, or lays something down
 *   cuts        the power goes at some call, and then Mend is asked again
 *   refused     the system refuses some call, once or up to sixty times in a row
 *   gone        the drive goes away in the middle and comes back
 *   pieces      the same for pieces in several places
 *
 * All of it happens in a small world in memory (world.js). A fault is told with the shortest row of deeds that led to it.
 */
const fs = require('fs'), path = require('path'), W32 = path.win32, { World, sha } = require('./world.js'), LIB = path.join(path.resolve(process.env.MEND || path.join(__dirname, '..')), 'lib');
const { Mend } = require(path.join(LIB, 'mend.js')), say = require(path.join(LIB, 'say.js')), { Crew } = require(path.join(LIB, 'crew.js'));
const CREW = new Crew({ threads: 0 }), LIST = 'C:\\mend\\list.json', END = '.mend', WORK = ['.healing-by-mend', '.new-by-mend'], CODES = ['EPERM', 'EBUSY', 'EACCES', 'EIO', 'ENOSPC'], COUNT = { deeds: 0, acts: 0, cuts: 0, refused: 0, gone: 0, pieces: 0, instants: 0 };
const low = (p) => p.toLowerCase(), working = (p) => WORK.some((w) => low(p).includes(w)), rel = (root, p) => p.slice(root.length + 1).replace(/\\/g, '/'), listed = (p) => typeof p === 'string' && p[0].toUpperCase() === 'C', same = (a, b) => a && b && (a.dir ? b.dir : a.sha === b.sha && Math.abs(a.time - b.time) < 1);
const chances = (s) => { const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = (n) => Math.floor(rnd() * n); return { rnd, int, pick: (l) => l[int(l.length)], chance: (x) => rnd() < x, bytes: (n) => { const b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = int(256); return b; } }; };

const faults = new Map(); let LOG = [], ROW = 0; const log = (x) => LOG.push(x);
function fault(kind, words) { const l = faults.get(kind) || { n: 0, first: null }; l.n++; if (!l.first || l.first.log.length > LOG.length) l.first = { row: ROW, words, log: [...LOG] }; faults.set(kind, l); }

/* ---- a world, what persons and rot do in it, what is true, and the judge ------------------------------------------ */

function row(seed) {
  ROW = seed; LOG = []; const { rnd, int, pick, chance, bytes } = chances(seed * 2654435761 >>> 0);
  let clock = Date.UTC(2026, 0, 5, 9, 12, 7) + int(9e8); const later = (ms) => { clock += Math.floor(ms); }, now = () => clock;
  const camera = chance(.35), W = new World({ now, random: rnd, direct: chance(.3), drives: { C: {}, I: { links: chance(.75), steps: chance(.12) ? 2000 : 0 }, E: { links: chance(.75), steps: chance(.3) ? 2000 : 0 } } });
  const mend = (w = W, o = {}) => { const m = new Mend({ fs: w, data: LIST, now, room: 60e6, ...o }); m.crew = CREW; m.disk.patience = 0; return m; };

  /* ---- who made what ---- */
  const who = new Map(), person = (b, more = {}) => { const h = sha(b); if (!who.has(h) || who.get(h).by !== 'person') who.set(h, { by: 'person', ...more }); return b; }, rot = (b, of, base) => { const h = sha(b); if (!who.has(h)) who.set(h, { by: 'rot', of, base }); return b; };
  const known = new Map(), tags = new Map(), kept = new Map(), old = [], back = new Map();                   // sha of a companion -> what it knows; what Mend put aside: path -> { sha, time, place, comp }; copies of companions that a person has somewhere
  const snapAt = (w, comp) => { const f = w.file(comp); return f ? known.get(sha(f.data)) || f.tag || tags.get(sha(f.data)) || null : null; };

  /* ---- the things ---- */
  const names = ['a.jpg', 'b.jpg', 'c.txt', 'sub\\d.bin', 'sub\\e.jpg', 'deep\\er\\f.txt', 'Ünï.txt', 'empty.txt'], size = () => pick([0, 1, 40, 700, 4096, 5000, 12000, 20000, 9999]), base = clock - 86400000 * 30, stamp = () => (camera ? base - (base % 1000) + 1000 * int(3) : base + int(8e8) + rnd());
  const things = ['I:\\box\\photos', 'I:\\box\\letter.txt', 'I:\\box\\work'], isFolderThing = (p) => !/\.txt$/i.test(p);
  { const l = names.slice().sort(() => rnd() - .5).slice(0, 1 + int(6)); W.folder(things[0]); for (const n of l) W.save(W32.join(things[0], n), person(bytes(n === 'empty.txt' ? 0 : size())), stamp()); if (chance(.3)) W.folder(things[0] + '\\nothing'); W.save(things[1], person(bytes(1 + size())), stamp()); W.folder(things[2]); for (const n of names.slice(0, 1 + int(3))) W.save(W32.join(things[2], n), person(bytes(size())), stamp()); }

  const filesOf = (w, p) => { const out = []; for (const [q, x] of w.all([p[0]])) if (!x.dir && (low(q) === low(p) || low(q).startsWith(low(p) + '\\'))) out.push([q, x]); return out; };
  const companions = () => [...W.all(['I', 'E'])].filter(([p, x]) => !x.dir && low(p).endsWith(END)).map(([p]) => p);
  const anyThing = () => { const l = [...things, ...companions().map((c) => c.slice(0, -5))].filter((p) => W.is(p)); return l.length ? pick(l) : things[0]; }, anyFile = () => { const l = filesOf(W, anyThing()).filter(([p]) => !working(p) && !low(p).endsWith(END)); return l.length ? pick(l)[0] : null; };
  const show = (p) => p.replace(/^I:\\box\\/, '');

  /* ---- deeds of a person ---- */
  const change = (p) => { const f = W.file(p); if (!f) return null; const b = Buffer.from(f.data); if (!b.length || chance(.3)) return person(bytes(1 + int(9000))); const n = 1 + int(5); for (let i = 0; i < n; i++) b[int(b.length)] ^= 1 + int(255); return person(chance(.3) ? Buffer.concat([b, bytes(int(50))]) : b); };
  const PERSON = {
    save: () => { const p = anyFile(), b = p && change(p); return b && W.save(p, b, clock + rnd()) && `saves ${show(p)}`; },
    edit: () => { const p = anyFile(), b = p && change(p); return b && W.edit(p, b, clock + rnd()) && `saves ${show(p)} by renaming a new one over it`; },
    dateback: () => { const p = anyFile(), f = p && W.file(p); if (!f || !f.data.length) return; const t = f.time, b = change(p); who.get(sha(b)).back = true; return W.save(p, b, t) && `has a program write in ${show(p)} that puts the date back`; },
    rename: () => { const p = anyFile(); if (!p) return; const q = W32.join(W32.dirname(p), pick(['new name', 'x', 'holiday']) + int(9) + W32.extname(p)); return W.move(p, q) && `renames ${show(p)} to ${W32.basename(q)}`; },
    swap: () => { const l = filesOf(W, anyThing()).map(([p]) => p).filter((p) => !working(p) && !low(p).endsWith(END)); if (l.length < 2) return; const a = pick(l), b = pick(l); if (a === b) return; const t = W32.join(W32.dirname(a), 'tmp-swap'); return W.move(a, t) && W.move(b, a) && W.move(t, b) && `swaps the names of ${show(a)} and ${show(b)}`; },
    over: () => { const l = filesOf(W, anyThing()).map(([p]) => p).filter((p) => !working(p) && !low(p).endsWith(END)); if (l.length < 2) return; const a = pick(l), b = pick(l); if (a === b || !(W.file(b).mode & 0o200)) return; return W.copy(a, b) && `copies ${show(a)} over ${show(b)}`; },
    twin: () => { const p = anyFile(); if (!p) return; const q = W32.join(W32.dirname(p), `${W32.parse(p).name} - Copy${W32.extname(p)}`); return !W.is(q) && W.copy(p, q, chance(.8)) && `makes a copy ${W32.basename(q)}`; },
    away: () => { const p = anyFile(); return p && W.remove(p) && `throws ${show(p)} away`; },
    add: () => { const t = anyThing(); if (!W.isDir(t)) return; const p = W32.join(t, `added ${int(20)}.txt`); return W.save(p, person(bytes(1 + int(3000))), clock + rnd()) && `puts ${show(p)} there`; },
    renameThing: () => { const p = anyThing(), q = `I:\\box\\other ${int(9)}${W32.extname(p)}`; return !W.is(q) && W.move(p, q) && `gives ${show(p)} the name ${show(q)}, and its companion not`; },
    renameBoth: () => { const l = companions().filter((c) => W.is(c.slice(0, -5))); if (!l.length) return; const c = pick(l), p = c.slice(0, -5), q = `${W32.dirname(p)}\\moved ${int(9)}${W32.extname(p)}`; return !W.is(q) && !W.is(q + END) && W.move(p, q) && W.move(c, q + END) && `gives ${show(p)} and its companion the name ${show(q)}`; },
    renameCompanion: () => { const l = companions(); if (!l.length) return; const c = pick(l), q = `${W32.dirname(c)}\\companion ${int(9)}${END}`; return !W.is(q) && W.move(c, q) && `gives ${show(c)} the name ${show(q)}`; },
    copyBoth: () => { const l = companions().filter((c) => W.is(c.slice(0, -5))); if (!l.length) return; const c = pick(l), p = c.slice(0, -5), { dir, name, ext } = W32.parse(p), q = `${dir}\\${name} - Copy${ext}`, d = chance(.8); return !W.is(q) && !W.is(q + END) && W.copy(p, q, d) && W.copy(c, q + END, d) && `copies ${show(p)} and its companion to ${show(q)}${d ? '' : ', without the dates'}`; },
    keepCompanion: () => { const l = companions(); if (!l.length) return; const c = pick(l), q = `E:\\old\\${old.length}${END}`; old.push([q, c]); return W.copy(c, q) && `keeps a copy of ${show(c)} elsewhere`; },
    oldCompanion: () => { const l = old.filter(([q, c]) => W.is(q) && (W.is(c) || W.is(c.slice(0, -5)))); if (!l.length) return; const [q, c] = pick(l); if (chance(.2)) W.remove(q); return W.copy(q, c) && `puts the older companion back as ${show(c)}`; },
    foreignCompanion: () => { const l = companions(); if (l.length < 2) return; const a = pick(l), b = pick(l); return a !== b && W.copy(a, b) && `lays the companion ${show(a)} in the place of ${show(b)}`; },
    noCompanion: () => { const l = companions(); if (!l.length) return; const c = pick(l); return W.remove(c) && `throws the companion ${show(c)} away`; },
    noThing: () => { const p = anyThing(); if (!W.is(p + END)) return; return W.remove(p) && `throws all of ${show(p)} away`; },
    newThing: () => { const p = pick(things); if (W.is(p)) return; if (isFolderThing(p)) for (const n of names.slice(0, 1 + int(3))) W.save(W32.join(p, n), person(bytes(size())), clock + rnd()); else W.save(p, person(bytes(1 + size())), clock + rnd()); return `begins a new ${show(p)}`; },
    keptEdited: () => { const l = [...kept.keys()].filter((p) => W.file(p)); if (!l.length) return; const p = pick(l), b = change(p); return b && W.save(p, b, clock + rnd()) && `works on in ${show(p)}, which was kept`; },
    keptBack: () => { const l = [...kept].filter(([p, k]) => W.file(p) && !low(k.place).endsWith(END)); if (!l.length) return; const [p, k] = pick(l); W.remove(k.place); return W.move(p, k.place) && `puts the kept ${show(p)} back in its place`; },
    placeless: () => { const l = [...kept].filter(([p, k]) => W.file(p) && W.is(k.place)); if (!l.length) return; const [, k] = pick(l); return W.remove(k.place) && `throws ${show(k.place)} away, of which one is kept`; },
    folderThere: () => { const p = anyFile(); if (!p) return; W.remove(p); W.folder(p); return `makes a folder where ${show(p)} was`; },
    hold: () => { const p = anyFile(), f = p && W.file(p); if (!f) return; f.lock = !f.lock; return `${f.lock ? 'has' : 'closes'} ${show(p)} ${f.lock ? 'open, and its program lets no one else read it' : ''}`; },
    readOnly: () => { const p = anyFile(), f = p && W.file(p); if (!f) return; f.mode = f.mode & 0o200 ? 0o444 : 0o666; return `${show(p)} can ${f.mode & 0o200 ? 'be written again' : 'only be read'}`; },
  };
  /* ---- rot: the content is another, and the date is not ---- */
  const rotten = (f, hard) => { const b = Buffer.from(f.data), n = b.length; if (!n) return null; const k = int(hard ? 4 : 6); if (k === 0) { const a = int(n); b.fill(0, a, Math.min(n, a + 1 + int(3000))); } else if (k === 1) return rot(Buffer.from(b.subarray(0, int(n))), sha(b), f); else if (k === 2) { const a = int(n), z = Math.min(n, a + 1 + int(n)); for (let i = a; i < z; i++) b[i] = int(256); } else for (let i = 1 + int(3); i--;) b[int(n)] ^= 1 << int(8); return b.equals(f.data) ? null : b; };
  const origin = (h) => { const x = who.get(h); return x && x.by === 'rot' ? x.of : h; }, decay = (f) => { const h = sha(f.data), b = rotten(f); if (!b) return false; if (!who.has(sha(b)) || who.get(sha(b)).by === 'rot') who.set(sha(b), { by: 'rot', of: origin(h) }); f.data = b; return true; };
  const ROT = {
    file: () => { const p = anyFile(), f = p && W.file(p); return f && decay(f) && `ROT in ${show(p)}`; },
    lose: () => { const p = anyFile(); return p && W.remove(p) && `ROT takes ${show(p)} away`; },
    companion: () => { const l = companions(); if (!l.length) return; const c = pick(l), f = W.file(c), t = snapAt(W, c); if (!t || !decay(f)) return; f.tag = t; tags.set(sha(f.data), t); return `ROT in ${show(c)}`; },
    kept: () => { const l = [...kept.keys()].filter((p) => W.file(p)); if (!l.length) return; const p = pick(l); return decay(W.file(p)) && `ROT in the kept ${show(p)}`; },
  };

  /* ---- what is true ---- */
  const FAR = (d) => (W.drives[d].steps ? 2100 : 12);
  /* the companion that is meant when a person names p, and what it belongs to */
  const meant = (w, p) => { const c = low(p).endsWith(END) && w.file(p) ? p : w.file(p + END) ? p + END : null; if (!c) return null; const k = [...kept].find(([q]) => low(q) === low(c) && / \(before [^()]*\)\.mend$/i.test(q)); return { comp: c, thing: (k && low(k[1].place).endsWith(END) ? k[1].place : c).slice(0, -5), snap: snapAt(w, c), old: !!k }; };
  /* what may be said of each file: a set of words */
  const truth = (w, { snap, thing, old = false }) => { const l = truths(w, { snap, thing }); if (low(snap.name) !== low(W32.basename(thing)) && !l.some((f) => f.real === 'whole' && f.size)) for (const f of l) if (f.real === 'rotten') f.may.add('changed'); if (old || low(snap.name) !== low(W32.basename(thing)) && l.some((f) => f.real === 'whole' && f.size)) for (const f of l) if (f.real === 'person' && Math.abs(f.node.time - f.time) <= 2000) f.may.add('damaged'); return l; };      // a companion with another name, and nothing fits: then it may belong to something else
  const truths = (w, { snap, thing }) => snap.files.map((f) => {
    const p = snap.kind === 'folder' ? W32.join(thing, ...f.path.split('/')) : thing, n = w.at(p).node, may = new Set(); let real = null;
    if (!n) { real = 'gone'; may.add('missing'); may.add('moved'); } else if (w.dir(n)) { real = 'blocked'; may.add('blocked'); may.add('moved'); } else {
      const h = sha(n.data), x = who.get(h), same = Math.abs(n.time - f.time) <= FAR(p[0]) || Math.abs(n.time - f.time) <= 2000 && (n.time % 1000 === 0);
      if (h === f.sha) { real = 'whole'; may.add('whole'); } else if (x && x.by === 'rot' && x.of === f.sha) { real = 'rotten'; if (same) may.add('damaged'); else may.add('changed'); if (n.lock || n.deny) may.add('held'); } else if (x && x.by === 'rot') { real = 'other, and rotten'; may.add('changed'); if (same) may.add('damaged'); } else { real = 'person'; may.add('changed'); if (x && (x.back || snap.kind === 'file') && same) may.add('damaged'); if (n.data.length < 24 && same) { real = 'too small to say'; may.add('damaged'); } }
      if (n.lock || n.deny) may.add('held');
    }
    return { ...f, p, real, may, node: n };
  });

  /* ---- judging ---- */
  const nameds = (m, r) => { const l = new Set(); const d = JSON.parse(m.file(LIST) ? m.file(LIST).data.toString() : '{"kept":[]}'); for (const k of d.kept) l.add(low(k.kept)); for (const h of (r && r.healed) || []) if (h.kept) l.add(low(h.kept)); if (r && r.leaves && r.leaves.kept) l.add(low(r.leaves.kept)); if (r && r.kept && typeof r.kept === 'string') l.add(low(r.kept)); return l; };
  /* put aside, and still as it was then. What someone has gone on working in is theirs again */
  const asKept = (w, q, x) => { const f = w.file(LIST); return !!f && JSON.parse(f.data.toString()).kept.some((k) => low(k.kept) === low(q) && k.size === x.size && k.time === Math.round(x.time)); };
  const inDiary = () => { const f = W.file(LIST), l = new Set(); if (f) for (const k of JSON.parse(f.data.toString()).kept) l.add(low(k.kept)); return l; };
  const nothingChanged = (what, before, after, but = () => false, e = null) => { for (const [p, b] of before) if (!same(b, after.get(p)) && !but(p)) fault(`${what} was refused, and yet something is other than before`, `${p}: ${after.has(p) ? 'has another content' : 'is gone'}`); for (const [p, x] of after) if (!before.has(p) && !but(p) && !(x.dir) && !(e && e.code === 'ALONE' && low(p).startsWith(low(e.file)))) fault(`${what} was refused, and yet something is left behind`, p); };

  const JUDGE = {
    look(p, r, e, world, before, after) {
      nothingChanged('look', before, after, (q) => working(q) || (low(q).endsWith(END) && WORK.some((x) => world.is(q + x)))); const m = meant(world, p) || meant(W, p); if (e) { if (!m) return; if (m.snap && known.has(sha(world.file(m.comp).data)) && !world.isDir(m.comp) && !(m.snap.kind === 'folder' && world.file(m.thing)) && !['STOPPED'].includes(e.code)) fault(`look gives no answer although the companion is whole (${e.code})`, `${p}: ${e.message}`); return; }
      if (!m) { fault('look answers for something that has no companion', `${p} -> ${r.path}`); return; } if (!m.snap) { fault('look answers although nobody knows this companion', p); return; }
      const t = say.look(r), whole = t.tone === 'whole'; if (low(r.path) !== low(m.thing)) { if (whole || !world.is(m.thing)) fault(`asked for one thing, look answers for another (${whole ? 'and says it is whole' : t.tone})`, `asked: ${p}; belongs to ${m.thing}, which is ${world.is(m.thing) ? '' : 'not '}there; answered for ${r.path}: ${t.title} ${t.lines[0] || ''}`); return; }
      const T = truth(world, m), said = (f) => { const x = r.files.find((y) => low(y.path) === low(m.snap.kind === 'folder' ? f.path : W32.basename(m.thing))); return x || { state: 'whole' }; };
      for (const f of T) { const s = said(f); if (!f.may.has(s.state)) fault(`look says ${s.state}, and in truth it is ${f.real}${back.has(low(f.p)) && f.node && sha(f.node.data) === back.get(low(f.p)) ? ' (just brought back to what is right, by the companion from before)' : f.node && !world.dir(f.node) && f.real === 'person' ? ` (${who.get(sha(f.node.data)) && known.size && m.snap.files.some((g) => g.sha === sha(f.node.data)) ? 'the content of another file of the same folder' : 'written by a person'})` : ''}`, `${f.p}: ${(t.lines.find((l) => l.startsWith(f.path) || l.startsWith(W32.basename(m.thing))) || t.title)}`); if (s.state === 'moved') { const q = W32.join(m.thing, ...s.moved.split('/')), g = world.file(q); if (!g || sha(g.data) !== f.sha) fault('look says it is called otherwise now, and there lies something else', `${f.p} -> ${q}`); } }
      const right = T.every((f) => f.real === 'whole') && known.has(sha((world.file(m.comp) || W.file(m.comp)).data)) && m.snap.folders.every((d) => world.isDir(W32.join(m.thing, ...d.split('/')))); if (whole !== right && !(t.tone === 'held' && T.some((f) => f.node && (f.node.lock || f.node.deny)))) fault(whole ? 'look says it is whole, and it is not' : `look says ${t.tone}, and all of it is whole`, `${p}: ${t.title}`);
      return { m, T, t };
    },
    /* after a healing: each place holds what it held, or exactly what the companion knows; what was there is put aside and named; and what a person wrote is not touched unasked */
    heal(p, o, r, e, world, before, after, mid = null) {
      const m = meant(world, p), dest = o.to ? low(W32.resolve(o.to)) : null; if (e) { nothingChanged('heal', before, after, (q) => working(q) || (mid && low(q) === low(mid)), e); if (m && m.snap && !e.code) fault(`heal ends in an error of its own: ${e.message.slice(0, 80)}`, e.stack.split('\n').slice(0, 3).join(' | ')); return; }
      if (!m || !m.snap) { fault('heal does something for a thing that has no companion', p); return; } const T = truth(world, m), at = new Map(T.map((f) => [low(f.p), f])), named = nameds(W, r), used = new Set();
      for (const [q, b] of before) {
        const a = after.get(q); if (same(b, a)) continue; if (working(q)) continue;
        if (m.old && r.later !== undefined && low(q) === low(m.comp) && !a) { const n = after.get(m.thing + END); if (!n || n.sha !== m.snap.sha) fault('the companion from before is neither here nor there', q); kept.delete([...kept.keys()].find((z) => low(z) === low(q))); continue; }
        if (m.old && r.later && low(q) === low(m.thing + END)) { const n = after.get(r.later); if (!n || n.sha !== b.sha || !named.has(low(r.later))) fault('the later companion was not kept, or is not named', q); used.add(r.later); kept.set(r.later, { sha: b.sha, time: b.time, place: q, comp: q }); continue; } if (b.dir) { fault('heal took a folder away', q); continue; } const f = at.get(low(q)), comp = low(q) === low(m.comp);
        if (!f && !comp) { fault(`heal changed something that does not belong to it`, `${q} (asked: ${p})`); continue; } if (!a) { fault('heal took a file away', q); continue; }
        if (f) { if (a.sha !== f.sha) fault('after heal there stands something that is neither the old nor the right one', q); else if (Math.abs(a.time - f.time) > FAR(q[0])) fault('a healed file has the wrong date', q); if (dest) fault('heal --to changed something here', q); if (f.real === 'person' && !f.may.has('damaged') && !(o.changed && f.may.has('changed')) && !(who.get(b.sha) || {}).back && !(low(m.snap.name) !== low(W32.basename(m.thing)) && T.some((g) => g.real === 'whole'))) fault(`heal replaced what a person wrote, unasked${m.snap.files.some((g) => g.sha === b.sha) ? ' (it is the content of another file of the folder)' : ''}`, q); if (f.real === 'whole') fault('heal replaced a file that was whole', q); if (m.old) back.set(low(q), a.sha); }
        else if (a.sha !== m.snap.sha) fault('the healed companion is not what it was', q);
        const l = [...after].filter(([z, x]) => !x.dir && x.sha === b.sha && Math.abs(x.time - b.time) < 1 && !before.has(z) && !used.has(z)), k = l.find(([z]) => named.has(low(z))) || l[0]; if (!k) fault('heal replaced a file, and what was there is nowhere any more', q); else { used.add(k[0]); if (!named.has(low(k[0]))) fault('what heal put aside is not named', k[0]); kept.set(k[0], { sha: b.sha, time: b.time, place: q, comp: m.comp }); }
      }
      for (const [q, a] of after) { if (before.has(q) || used.has(q) || (dest && low(q).startsWith(dest))) continue; const f = at.get(low(q)); if (m.old && low(q) === low(m.thing + END) && a.sha === m.snap.sha) continue; if (f && !a.dir) { if (a.sha !== f.sha) fault('heal brought back something else', q); else if (Math.abs(a.time - f.time) > FAR(q[0])) fault('a file that was brought back has the wrong date', q); } else if (!a.dir && !named.has(low(q))) fault('heal leaves something behind that nobody named', q); }
      if (r.later) kept.set(r.later, { sha: after.get(r.later) && after.get(r.later).sha, time: after.get(r.later) && after.get(r.later).time, place: m.thing + END, comp: m.thing + END });
      if (low(r.path) !== low(m.thing)) fault('asked to heal one thing, heal works on another', `asked: ${p}; belongs to ${m.thing}; worked on ${r.path}`);
      const s = say.heal(r); if (s.tone === 'whole' && !dest) { const N = truth(W, { ...m, snap: m.snap }); if (!mid && N.some((f) => f.real !== 'whole')) fault('heal says it is whole, and it is not', `${p}: ${s.title} ${N.filter((f) => f.real !== 'whole').map((f) => `${f.p} is ${f.real}`).join(', ')}`); }
      if (dest) { const out = r.to; for (const f of m.snap.files) { const q = m.snap.kind === 'folder' ? W32.join(out, ...f.path.split('/')) : out, a = after.get(q); if (!a || a.sha !== f.sha) fault('in the new place something is not as it was', q); } const extra = filesOf(world, m.thing).filter(([q, x]) => !at.has(low(q)) && !working(q) && !kept.has(q) && !m.snap.files.some((f) => f.sha === x.sha)); if (extra.length && low(m.snap.name) === low(W32.basename(m.thing)) && !s.lines.join(' ').includes(W32.basename(extra[0][0]))) fault('all of it was laid elsewhere, and nobody says that new files were not taken along', `${extra.length} files, for example ${extra[0][0]}: ${s.lines.join(' ')}`); }
      return { m, T, s };
    },
    release(p, r, e, world, before, after) {
      if (e) return nothingChanged('release', before, after); for (const [q, b] of before) if (!same(b, after.get(q))) { const k = [...kept].find(([z]) => low(z) === low(q)); if (!k) fault('release deleted something that Mend had not put aside', q); else if (k[1].sha !== b.sha && (who.get(b.sha) || {}).by === 'person') fault('release deleted what a person has worked in since', q); else if (!world.is(k[1].place)) fault('release deleted the only one there was: nothing stood in its place', `${q}, of ${k[1].place}`); }
      for (const q of before.keys()) if (!after.has(q)) kept.delete([...kept.keys()].find((z) => low(z) === low(q)));
    },
    protect(p, o, r, e, world, before, after) {
      if (e) { nothingChanged('protect', before, after, working); if (!e.code) fault(`protect ends in an error of its own: ${e.message.slice(0, 80)}`, e.stack.split('\n').slice(0, 3).join(' | ')); return; }
      const comp = p + END, was = world.file(comp), former = was ? snapAt(world, comp) : null, list = filesOf(world, p).filter(([q, x]) => !working(q) && (low(q) === low(p) || !asKept(world, q, x)));
      if (r.already) { nothingChanged('protect', before, after); return; }
      const snap = { kind: r.kind, name: r.name, files: list.map(([q, x]) => ({ path: r.kind === 'folder' ? rel(p, q) : r.name, sha: x.sha, size: x.size, time: Math.round(x.time) })), folders: [...before].filter(([q, x]) => x.dir && low(q).startsWith(low(p) + '\\') && !working(q)).map(([q]) => rel(p, q)), sha: after.get(comp) && after.get(comp).sha, made: clock }; if (!after.get(comp)) { fault('protect says it is protected, and there is no companion', comp); return; }
      if (r.files !== snap.files.length) fault('protect counts other files than there are', `${r.files} and ${snap.files.length}`);
      known.set(snap.sha, snap); W.file(comp).tag = snap; const knew = (s) => JSON.stringify([s.files.map((f) => [f.path, f.sha]).sort(), s.folders.slice().sort()]);
      if (former && !o.anew && r.since) { const T = truth(world, { snap: former, thing: p }), hurt = T.filter((f) => f.real === 'rotten' && f.may.has('damaged') && !f.may.has('changed')); if (hurt.length) fault('protect took damage for right without being asked', `${p}: ${hurt.map((f) => f.p).join(', ')}`); }
      if (was) { const b = [...before].find(([q]) => low(q) === low(comp))[1], k = [...after].find(([z, x]) => !x.dir && !before.has(z) && x.sha === b.sha); if (k) { kept.set(k[0], { sha: b.sha, time: b.time, place: comp, comp }); if (!inDiary().has(low(k[0]))) fault('the companion that was put aside is not named', k[0]); } else { const inIt = former && known.has(b.sha) && former.files.every((f) => list.some(([q, x]) => x.sha === f.sha && low(rel(p, q)) === low(f.path) || r.kind === 'file' && x.sha === f.sha)); if (!inIt) fault('protect replaced a companion that knew something else, and did not keep it', comp); } }
      for (const [q, b] of before) if (!same(b, after.get(q)) && low(q) !== low(comp) && !working(q)) fault('protect changed something else', q); for (const [q, a] of after) if (!before.has(q) && !a.dir && low(q) !== low(comp) && !kept.has(q)) fault('protect leaves something behind that nobody named', q);
    },
  };

  /* ---- one deed of Mend, and its judge ---- */
  const target = () => { const l = [...things, ...companions().flatMap((c) => [c, c.slice(0, -5)])]; return pick(l); };
  const others = () => { if (chance(.75)) return []; const l = [...W.all(['I', 'E'])].filter(([q]) => /photos|letter|work|Copy|moved|saved/.test(q) && !low(q).endsWith(END) && !working(q)).map(([q]) => q); return l.length ? [pick(l)] : []; };
  const plan = () => { const k = int(100); if (k < 34) return ['look', target(), { others: others() }]; if (k < 62) return ['heal', target(), { changed: chance(.25), to: chance(.12) ? 'E:\\saved' : null, others: others() }]; if (k < 90) { const p = chance(.12) && anyFile() || pick([...things, anyThing()]); return low(p).endsWith(END) && chance(.8) ? null : ['protect', p, { strength: pick([.05, .1, .25, .5, 1, 1]), anew: chance(.35) }]; } return ['release', target()]; };
  const act = (w, [what, p, o], more = {}) => { const m = mend(w, more); let r = null, e = null; try { r = m[what](p, o); } catch (x) { e = x; } return { r, e, m }; };
  function mends(meanwhile) {
    const d = plan(); if (!d) return; const [what, p, o] = d, before = W.all(['I', 'E']), world = W.clone(); let mid = null, words = `MEND ${what} ${show(p)}${o ? ' ' + JSON.stringify(o) : ''}`;
    if (meanwhile) { const got = meanwhile(d, world); words += got.words; mid = got.mid; }
    LOG.push(words); const { r, e } = act(W, d); W.hook = null; const after = W.all(['I', 'E']); for (const [, x] of after) if (!x.dir && known.get(x.sha)) x.node.tag = known.get(x.sha); LOG[LOG.length - 1] += mid && mid.done ? `  [${mid.done}]` : ''; LOG[LOG.length - 1] += `  -> ${e ? `${e.code || 'ERROR'}: ${e.message}` : what === 'look' ? `${r.tone}: ${r.files.map((f) => `${f.path} ${f.state}`).join(', ')}` : what === 'heal' ? `healed ${r.healed.map((h) => h.path).join(', ') || 'nothing'}${r.left.length ? `; left ${r.left.map((l) => `${l.path} ${l.state}`).join(', ')}` : ''}` : what === 'release' ? `deleted ${r.gone.map(show).join(', ')}` : r.already ? 'already' : `made${r.kept ? `, kept ${show(r.kept)}` : ''}`}`;
    return { d, r, e, before, after, world, mid };
  }
  return { W, rnd, int, pick, chance, later, now, PERSON, ROT, JUDGE, mends, mend, known, kept, bytes, person, change, truth, meant, act, show, snapAt, filesOf, things, clock: () => clock };
}

/* one of them, by chance; not every one can be done at every time */
function some(R, l) { const names = Object.keys(l); for (let i = 0; i < 8; i++) { const w = l[R.pick(names)](); if (w) { LOG.push(w); return true; } } return false; }

/* ---- what happens in the middle of a deed -------------------------------------------------------------------------- */

function history(seed) {
  const R = row(seed), { W, pick, chance, int } = R, deeds = ['save', 'edit', 'rename', 'away', 'add', 'over', 'readOnly', 'twin', 'swap'];
  const thing = chance(.6) ? R.things[0] : R.things[1]; log(`MEND protect ${R.show(thing)}`); const go = (d) => { const before = W.all(['I', 'E']), world = W.clone(), { r, e } = R.act(W, d), after = W.all(['I', 'E']); if (d[0] === 'protect') R.JUDGE.protect(d[1], d[2], r, e, world, before, after); if (d[0] === 'heal') R.JUDGE.heal(d[1], d[2], r, e, world, before, after); return { r, e }; };
  go(['protect', thing, { strength: pick([.25, .5, 1, 1]), anew: false }]); R.later(864e5 * 3);
  const inside = () => R.filesOf(W, thing).map(([p]) => p).filter((p) => !low(p).endsWith(END) && !working(p));
  for (let i = 1 + int(3); i--;) { const what = chance(.55) ? R.ROT[pick(['file', 'file', 'lose', 'companion'])] : R.PERSON[pick(deeds)]; const x = what(); if (x) log(x); R.later(36e5); }
  if (chance(.3)) { const l = inside(); if (l.length) { const p = pick(l); if (W.remove(p)) log(`ROT takes ${R.show(p)} away`); } }
  if (chance(.15)) { log('MEND heal'); go(['heal', thing, { changed: false, to: null }]); R.later(864e5); const x = R.ROT.file(); if (x) log(x); R.later(864e5); }
  return { R, thing };
}
const PLANS = (R, thing) => { const { pick, chance } = R; return [['heal', thing, { changed: chance(.2), to: chance(.2) ? 'E:\\saved' : null }], ['heal', thing, { changed: chance(.2), to: null }], ['heal', thing, { changed: false, to: 'E:\\saved' }], ['look', thing, undefined], ['protect', thing, { strength: pick([.1, .5, 1]), anew: chance(.6) }], ['release', thing, undefined]]; };

/* what a person may do at once, with its content fixed beforehand, so that the same can be done in a second world */
function acts(R, thing, d) {
  const { W, pick, chance, int, person, bytes } = R, snap = R.snapAt(W, thing + END), l = R.filesOf(W, thing).map(([p]) => p).filter((p) => !working(p) && !low(p).endsWith(END)), all = snap ? snap.files.map((f) => (snap.kind === 'folder' ? W32.join(thing, ...f.path.split('/')) : thing)) : l, t = R.clock() + 5000 + int(1000), out = [];
  const p = all.length ? pick(all) : thing, f = W.file(p), text = f && chance(.6) ? R.change(p) : person(bytes(1 + int(5000))), h = sha(text);
  out.push({ words: `saves ${R.show(p)}`, p, h, run: (w) => w.save(p, text, t) }, { words: `saves ${R.show(p)} by renaming a new one over it`, p, h, run: (w) => w.edit(p, text, t) });
  if (f) { out.push({ words: `throws ${R.show(p)} away`, gone: p, run: (w) => w.remove(p) }); const q = W32.join(W32.dirname(p), 'given another name' + W32.extname(p)); out.push({ words: `gives ${R.show(p)} another name`, gone: 'x', run: (w) => !w.is(q) && w.move(p, q) }); }
  for (const how of ['save', 'edit']) out.push({ words: `has ${R.show(p)} open, saves it ${how === 'save' ? 'there' : 'by renaming a new one over it'} and closes it`, p, h, holds: 1 + int(8), force: (w) => w[how](p, text, t), run: (w) => !!w.file(p) && w[how](p, text, t), start: (w) => { const n = w.file(p); if (n) n.open++; return () => { if (n) n.open--; }; } });
  out.push({ words: `holds ${R.show(p)} for itself for a while`, holds: 1 + int(40), run: () => true, start: (w) => { const n = w.file(p); if (n) n.lock = true; return () => { if (n) n.lock = false; }; } });
  if (d[2] && d[2].to) { const name = W32.basename(thing), q = W32.join(d[2].to, name); out.push({ words: `lays a file ${q} there`, p: q, h, run: (w) => !w.is(q) && w.save(q, text, t) }, { words: `lays a file ${q}.mend there`, p: q + END, h, run: (w) => !w.is(q + END) && w.save(q + END, text, t) }, { words: `makes a folder ${q} there, with a file in it`, p: W32.join(q, 'mine.txt'), h, run: (w) => !w.is(q) && w.save(W32.join(q, 'mine.txt'), text, t) }); }
  if (d[2] && d[2].to) out.push({ words: 'works in an unfinished file', late: true, run: (w) => { const x = [...w.all(['I', 'E'])].find(([z, y]) => !y.dir && working(z) && z[0] === 'E' && !low(z).endsWith('.mend.healing-by-mend')); return !!x && w.save(x[0], text, t); } });
  return out;
}

function trial(seed, k, mode) {
  const { R, thing } = history(seed), { W } = R, { rnd, int, pick } = chances((seed * 7919 + k * 104729) >>> 0);
  const l = PLANS(R, thing), d = mode === 'cuts' || mode === 'refused' ? pick([l[0], l[1], l[1], l[2], l[4]]) : pick([l[0], l[1], l[1], l[2], l[3], l[3], l[4]]), dry = W.clone(), seen = []; dry.hook = (call, p) => { seen.push(listed(p) ? '' : call); }; R.act(dry, d); dry.hook = null; const N = dry.calls, swaps = seen.flatMap((c, n) => (['rename', 'link', 'unlink'].includes(c) ? [n] : [])), i = swaps.length && rnd() < .5 ? Math.max(0, Math.min(N - 1, pick(swaps) - int(4) + 1)) : int(N), base = W.calls; if (!N) return;
  for (const x of Object.values(W.drives)) x.log.length = 0; for (const [, x] of W.all()) if (x.node) x.node.dirty = false;      // what was done days ago is on the disk
  const world = W.clone(), before = W.all(['I', 'E']), title = `MEND ${d[0]} ${R.show(thing)}${d[2] ? ' ' + JSON.stringify(d[2]) : ''}`; let prev = '', done = null, where = '', stop = null, first = null, codes = null; const act = mode === 'meanwhile' ? pick(acts(R, thing, d)) : null, j = mode === 'refused' ? pick([1, 1, 2, 9, 10, 12, 20, 60]) : 0, code = pick(CODES), back = i + 1 + int(60), only = mode === 'refused' && rnd() < .6 ? true : false;
  W.hook = (call, p, q, c) => {
    const n = c - base, instant = call === 'rename' && prev === 'lstat ' + q; prev = `${call} ${p}`; if (listed(p)) return; if (instant && mode === 'meanwhile') { if (n === i) COUNT.instants++; if (done === null && n >= i) return; }      // between the last look at a place and the renaming nothing can stand
    if (mode === 'meanwhile') { if (done === null && n >= i) { if (act.start) { if (stop === null) { stop = act.start(W); first = n; where = `${call} ${p}`; } } else { done = !!act.run(W); where = `${call} ${p}`; } } if (stop && n >= first + act.holds) { stop(); stop = null; done = !!act.run(W); } }
    if (mode === 'cuts' && n === i) { where = `${call} ${p}${q ? ' -> ' + q : ''}`; W.cut(); }
    if (mode === 'gone') { if (n === i) { where = `${call} ${p}`; W.drives.I.gone = true; } if (n === back) W.drives.I.gone = false; }
    if (mode === 'refused' && ['rename', 'link', 'unlink', 'create', 'write', 'fsync', 'utimes', 'mkdir', 'open', 'openrw', 'read'].includes(call)) { if (n >= i && codes === null) codes = { call, left: j }; if (codes && codes.left > 0 && (!only || call === codes.call)) { codes.left--; where ||= `${call} ${p}${q ? ' -> ' + q : ''}`; throw Object.assign(new Error(`${code}: refused, ${call} '${p}'`), { code, syscall: call, path: p, ...(q ? { dest: q } : {}) }); } }
  };
  const { r, e } = R.act(W, d); W.hook = null; if (stop) { stop(); stop = null; done = !!act.run(W); } W.drives.I.gone = false; if (mode === 'cuts') W.restart();
  const after = W.all(['I', 'E']), end = e ? `${e.code || 'ERROR'}: ${e.message}` : d[0] === 'heal' ? `healed ${r.healed.map((h) => h.path).join(', ') || 'nothing'}${r.left.length ? `; left ${r.left.map((x) => `${x.path} ${x.state}`).join(', ')}` : ''}` : d[0] === 'look' ? `${r.tone}: ${r.files.map((f) => `${f.path} ${f.state}`).join(', ')}` : 'done';
  log(`${title}   [at call ${i} of ${N}, ${where}: ${mode === 'meanwhile' ? `someone ${act.words}${done ? '' : ' (it did not go)'}` : mode === 'refused' ? `${code}, ${j} times` : mode === 'gone' ? `the drive is gone until call ${back}` : 'the power goes'}]  -> ${end}`); if (!where) return;
  if (mode === 'meanwhile') {
    if (act.late) { if (!done) return; if (e || d[0] !== 'look') { for (const [q, b] of before) if (!working(q) && !b.dir && ![...after.values()].some((a) => a.sha === b.sha)) fault('someone worked in an unfinished file, and another content is gone', q); return; } }
    const world2 = world.clone(); if (done) { const n = act.p && world2.file(act.p); if (n) n.mode = 0o666; (act.force || act.run)(world2); } const before2 = world2.all(['I', 'E']);
    if (done && act.h) { const a = after.get(act.p); if (!a || a.sha !== act.h) { const q = [...after].find(([, x]) => x.sha === act.h); if (q && d[2] && d[2].changed) return; const kind = `${d[0]}${d[2] && d[2].to ? ' --to' : ''}`; fault(q ? `${kind}: what someone saved meanwhile was put aside` : `${kind}: what someone saved meanwhile is LOST`, `${act.p}${q ? ` now lies at ${q[0]}` : ''}; it said: ${end}`); return; } }
    if (done && act.gone) { if (e && !e.code) fault(`${d[0]}, while someone works, ends in an error of its own: ${e.message.slice(0, 70)}`, e.stack.split('\n').slice(0, 3).join(' | ')); const have = new Set([...after.values()].map((a) => a.sha)); for (const [q, b] of before) if (!b.dir && !working(q) && !have.has(b.sha) && low(q) !== low(act.gone) && !(d[0] === 'protect' && low(q) === low(thing + END))) fault(`${d[0]}: someone moved a file meanwhile, and another content is gone`, q); if (d[0] !== 'look') return; }
    if (d[0] === 'heal') R.JUDGE.heal(thing, d[2], r, e, world2, before2, after, done && act.p ? act.p : 'x');
    if (d[0] === 'look' && r) { const m = R.meant(world, thing), A = R.truth(world, m), B = R.truth(world2, m); A.forEach((f, n) => { const s = r.files.find((y) => low(y.path) === low(m.snap.kind === 'folder' ? f.path : W32.basename(m.thing))) || { state: 'whole' }; if (!f.may.has(s.state) && !B[n].may.has(s.state) && !(act.holds && s.state === 'held') && !(done && s.state === 'touched' && (A[n].node ? sha(A[n].node.data) + A[n].node.time : '') !== (B[n].node ? sha(B[n].node.data) + B[n].node.time : ''))) fault(`look, while someone works: says ${s.state}, and in truth it was ${f.real} and then ${B[n].real}`, `${f.p}: ${say.look(r).lines.join(' | ')} ${r.disk && r.disk.fresh ? '(and it blames the disk)' : ''}`); }); if (r.sound && A.some((f) => f.real !== 'whole') && B.some((f) => f.real !== 'whole')) fault('look, while someone works: says whole, and it never was', thing); }
    if (d[0] === 'look' && e && !['BUSY', 'TWICE'].includes(e.code) && !act.start && R.known.has(sha(world.file(thing + END).data))) fault(`look, while someone works, gives up (${e.code})`, e.message);
    if (d[0] === 'protect') { for (const [q, b] of before2) if (!same(b, after.get(q)) && low(q) !== low(thing + END) && !working(q)) fault('protect, while someone works, changed something else', q); if (r && !r.already) { const m = R.act(W, ['look', thing]), T = m.r ? m.r.files : []; for (const f of T) if (f.state === 'damaged') fault('protected while someone saved, and now it is called damaged', f.path); } }
  } else {
    /* no content may be gone, wherever it lies, and nothing may stand in a place but what was there or what belongs there */
    const m = R.meant(world, thing), T = m && m.snap ? R.truth(world, m) : [], right = new Map(T.map((f) => [low(f.p), f.sha])); if (m && m.snap) right.set(low(m.comp), m.snap.sha); const have = new Set([...after.values()].map((a) => a.sha)); let bad = false;
    for (const [q, b] of before) { if (b.dir || working(q)) continue; const a = after.get(q), comp = low(q) === low(thing + END); if (!have.has(b.sha)) { if (d[0] === 'protect' && comp && r && r.since && r.since.sound) continue; const knows = R.known.get(b.sha); if (d[0] === 'protect' && comp && knows) { const now = R.filesOf(W, thing); if (knows.files.every((f) => now.some(([, x]) => x.sha === f.sha))) continue; } bad = true; fault(`${mode}: ${d[0]}: a content is gone for good`, `${q}; it said: ${end}`); } if (a && !a.dir && a.sha !== b.sha && !(d[0] === 'protect' && comp) && a.sha !== right.get(low(q))) { bad = true; fault(`${mode}: ${d[0]}: something else stands in a place`, q); } if (d[0] === 'heal' && a && a.sha !== b.sha && T.some((f) => low(f.p) === low(q) && f.real === 'person') && !d[2].changed && !where.startsWith('read ')) { bad = true; fault(`${mode}: heal replaced what a person wrote`, q); } }
    if (r && d[0] === 'heal' && !d[2].to) for (const x of r.left) if (x.state === 'held' || x.state === 'touched') { const q = m.snap.kind === 'folder' ? W32.join(thing, ...x.path.split('/')) : x.path.endsWith(END) ? thing + END : thing, b = before.get(q); if (b && !same(b, after.get(q))) { bad = true; fault(`${mode}: heal says it was left as it is, and it is not there any more`, `${q}: ${say.heal(r).lines.join(' | ')}`); } }
    if (e && !e.code && mode !== 'cuts') { bad = true; fault(`${mode}: an error of its own: ${e.message.slice(0, 90)}`, e.stack.split('\n').slice(0, 4).join(' | ')); }
    /* a file that is not in its place: do the words say where it is? */
    if (mode === 'refused') for (const [q, b] of before) if (!b.dir && !working(q) && !after.get(q)) { const l = [...after].filter(([, a]) => a.sha === b.sha), z = l[0], words = e ? e.message : d[0] === 'heal' ? [...say.heal(r).lines, ...say.heal(r).kept].join(' ') : ''; if (z && !l.some(([y]) => words.includes(W32.basename(y)))) { bad = true; fault(`${mode}: ${d[0]}: a file is not in its place, and the words do not say where it is`, `${q} lies at ${z[0]}; it said: ${words}`); } }
    /* what lies about that was not there before, is it named? by the diary, by what was said, or by the next look */
    const list = W.file(LIST) ? JSON.parse(W.file(LIST).data.toString()).kept.map((x) => low(x.kept)) : [], aside = [...after].filter(([q, a]) => !a.dir && !before.has(q) && / \((damaged|changed|before) \d/.test(q)); for (const [q, a] of aside) { if (!list.includes(low(q))) { bad = true; fault(`${mode}: ${d[0]}: what was put aside is not named by anyone`, `${q}; it said: ${end}`); } R.kept.set(q, { sha: a.sha, time: a.time, place: [...before].find(([, b]) => b.sha === a.sha)?.[0] || q, comp: thing + END }); }
    const c = W.file(thing + END); if (c && !R.known.has(sha(c.data)) && !c.tag) R.known.set(sha(c.data), null);
    if (bad || d[0] === 'protect') return;
    /* and then: ask again. It has to say what is true, and to bring it to its end */
    const wasted = [...after].filter(([q, a]) => !a.dir && working(q) && !before.has(q)).map(([q]) => q), w2 = W.clone(), look = R.act(W, ['look', thing]); if (look.r) { R.JUDGE.look(thing, look.r, null, w2, w2.all(['I', 'E']), W.all(['I', 'E'])); }
    R.later(6e4); const b3 = W.all(['I', 'E']), w3 = W.clone(), again = R.act(W, ['heal', thing, { changed: false, to: null }]), a3 = W.all(['I', 'E']); R.JUDGE.heal(thing, { changed: false, to: null }, again.r, again.e, w3, b3, a3);
    const still = [...W.all(['I'])].filter(([q, a]) => !a.dir && working(q)).map(([q]) => q); if (still.length) { const last = R.act(W, ['look', thing]), said = [last.r && say.look(last.r).lines.join(' '), look.r && say.look(look.r).lines.join(' '), again.r && say.heal(again.r).lines.join(' '), end].join(' '); if (!still.every((q) => said.includes(W32.basename(q)))) fault(`${mode}: ${d[0]}: an unfinished file stays for good, and nobody names it`, `${still[0]}; first it said: ${end}; then look: ${look.r ? say.look(look.r).title : look.e && look.e.message}; then heal: ${again.r ? say.heal(again.r).title : again.e && again.e.message}`); }
    if (again.e && !e && !look.e && look.r.can && look.r.tone === 'damaged') fault(`${mode}: ${d[0]}: beginning again does not finish it (${again.e.code})`, again.e.message);
  }
}

/* ---- pieces --------------------------------------------------------------------------------------------------------- */

function pieceRow(seed) {
  ROW = seed; LOG = []; const { rnd, int, pick, chance, bytes } = chances(seed * 2654435761 >>> 0);
  let clock = Date.UTC(2026, 1, 5, 9, 12, 7) + int(9e8); const W = new World({ now: () => clock, random: rnd, direct: chance(.3), drives: { C: {}, I: { links: chance(.7) }, E: { links: chance(.7), steps: chance(.3) ? 2000 : 0 }, F: {} } });
  const act = (w, what, ...a) => { const m = new Mend({ fs: w, data: LIST, now: () => clock, room: 60e6 }); m.crew = CREW; m.disk.patience = 0; try { return { r: m[what](...a), e: null }; } catch (e) { return { r: null, e }; } };
  const folder = chance(.5), thing = folder ? 'I:\\box\\photos' : 'I:\\box\\letter.txt', size = () => pick([0, 1, 50, 900, 5000, 20000, 40000]), base = clock - 9e9;
  if (folder) { W.folder(thing); for (const n of ['a.jpg', 'sub\\b.txt', 'c.bin', 'sub\\deep\\ü.txt'].slice(0, 1 + int(4))) W.save(W32.join(thing, n), bytes(size()), base + int(1e9) + rnd()); if (chance(.3)) W.folder(thing + '\\nothing'); } else W.save(thing, bytes(1 + size()), base + int(1e9) + rnd());
  const listing = (w, p) => [...w.all([p[0]])].filter(([q, x]) => !x.dir && (low(q) === low(p) || low(q).startsWith(low(p) + '\\'))).map(([q, x]) => [folder ? q.slice(p.length + 1) : '', x.sha, x.time]);
  const pieces = new Map();                                             // path -> { set, x, sha }
  const TO = ['I:\\keep', 'E:\\keep', 'E:\\second', 'F:\\keep'], sets = [];
  const spread = (w = W) => { const k = 2 + int(3), n = k + int(4), to = chance(.4) ? null : TO.slice(0, 1 + int(4)); return { what: 'spread', args: [thing, { need: k, places: n, to }], k, n, to }; };
  const note = (d, r) => { const set = { n: d.n, k: d.k, files: listing(W, thing), i: sets.length }; sets.push(set); r.pieces.forEach((p, i) => pieces.set(p, { set, x: i + 1, sha: W.file(p) && sha(W.file(p).data) })); };
  return { W, rnd, int, pick, chance, bytes, act, thing, folder, listing, pieces, sets, spread, note, later: (ms) => { clock += ms; }, clock: () => clock };
}
/* what came back is what was laid down, and nothing that was there is another */
function judgeGather(R, set, r, e, before, after, may = () => false) {
  for (const [q, b] of before) if (!same(b, after.get(q)) && !may(q) && !working(q)) fault('gather changed something that was there', q); if (e) { for (const [q, a] of after) if (!before.has(q) && !a.dir && !may(q)) fault('gather was refused, and something is left behind', q); return; }
  const got = R.listing(R.W, r.path); if (got.length !== set.files.length || !set.files.every(([n, h, t]) => got.some(([m, g, u]) => low(m) === low(n) && g === h && Math.abs(u - t) < 2100))) fault('gather brought back something else', r.path); if (before.has(r.path)) fault('gather took a place that was taken', r.path);
}
function pieceRows(seed) {
  const R = pieceRow(seed), { W, int, pick, chance, bytes } = R; for (let i = 0; i < 10; i++) {
    R.later(6e4 + int(9e8)); const before = W.all(['I', 'E', 'F']), k = i === 0 ? 0 : int(10), here = [...R.pieces.keys()].filter((p) => W.file(p)), show = (p) => W32.basename(p);
    if (k < 2) { const d = R.spread(), { r, e } = R.act(W, d.what, ...d.args), after = W.all(['I', 'E', 'F']); LOG.push(`MEND spread ${JSON.stringify(d.args[1])} -> ${e ? e.message : 'made'}`); for (const [q, b] of before) if (!same(b, after.get(q))) fault('spread changed something that was there', q); if (e) { if (!e.code) fault('spread: an error of its own: ' + e.message, e.stack.split('\n')[1]); for (const [q, a] of after) if (!before.has(q) && !a.dir) fault('spread was refused, and something is left behind', q); } else { R.note(d, r); if (r.pieces.length !== d.n) fault('spread made another number of pieces', ''); } }
    else if (k < 4 && here.length) { const p = pick(here), f = W.file(p), b = Buffer.from(f.data), t = R.pieces.get(p), how = int(4); if (how === 0) { W.remove(p); LOG.push(`ROT takes ${show(p)} away`); } else if (how === 1) { b.fill(0); f.data = b; LOG.push(`ROT leaves nothing whole in ${show(p)}`); } else { const a = int(b.length); b.fill(int(256), a, Math.min(b.length, a + 1 + int(4000))); f.data = b; LOG.push(`ROT in ${show(p)}`); } void t; }
    else if (k < 5 && here.length) { const p = pick(here), f = W.file(p); f.lock = !f.lock; LOG.push(`${show(p)} is ${f.lock ? 'held by another program' : 'free again'}`); }
    else if (k < 6) { const f = R.folder ? W32.join(R.thing, 'a.jpg') : R.thing; W.save(f, bytes(1 + int(9000))); LOG.push(`saves ${show(f)}`); }
    else if (here.length) {
      const set = R.pieces.get(pick(here)).set, mine = here.filter((p) => R.pieces.get(p).set === set), given = mine.filter(() => chance(.8)); if (chance(.15)) given.push(pick(here)); if (!given.length) continue; const exact = (p) => { const f = W.file(p), t = R.pieces.get(p); return f && !f.lock && sha(f.data) === t.sha; };
      const good = new Set(given.filter((p) => R.pieces.get(p).set === set && exact(p)).map((p) => R.pieces.get(p).x)), only = given.every((p) => R.pieces.get(p).set === set);
      if (k < 8) { const l = R.act(W, 'lookPlaces', given), tone = l.r && say.pieces(l.r).tone; LOG.push(`MEND look at ${given.map(show).join(' + ')} -> ${l.e ? l.e.message : tone + ': ' + say.pieces(l.r).lines.join(' | ')}`); if (l.r) { for (const p of given) { const f = W.file(p), said = l.r.pieces.find((x) => x.path === p); if (!f) continue; if (said && said.whole !== exact(p) && !f.lock) fault(said.whole ? 'a piece is called whole, and it is not' : 'a whole piece is called damaged', p); if (f.lock && l.r.strange.includes(p)) fault('of a piece that another program holds, look says that nothing in it is whole any more', p); } if (tone === 'whole' && given.some((p) => !exact(p) && !W.file(p).lock)) fault('look says whole over a piece in which nothing is whole any more', given.find((p) => !exact(p))); if (only && good.size >= set.k && tone === 'beyond') fault('enough whole pieces are here, and look says they are not', ''); } else if (good.size && !given.some((p) => W.file(p).lock)) fault('look at pieces gives no answer', l.e.message); }
      const to = chance(.5) ? 'E:\\back' : null, { r, e } = R.act(W, 'gather', given, { to }), after = W.all(['I', 'E', 'F']); LOG.push(`MEND gather ${given.map(show).join(' + ')} -> ${e ? e.message : r.path}`); if (e && !e.code) fault('gather: an error of its own: ' + e.message, e.stack.split('\n')[1]); if (only) { judgeGather(R, set, r, e, before, after); if (e && good.size >= set.k) fault('enough whole pieces are here, and nothing comes back', e.message); }
      if (chance(.5) && only) { const x = 1 + int(set.n), b2 = W.all(['I', 'E', 'F']), a = R.act(W, 'anew', given, x, {}), a2 = W.all(['I', 'E', 'F']); LOG.push(`MEND again ${x} from ${given.map(show).join(' + ')} -> ${a.e ? a.e.message : a.r.path}${a.r && a.r.already ? ' is whole already' : ''}`); if (a.e && !a.e.code) fault('again: an error of its own: ' + a.e.message, a.e.stack.split('\n')[1]); if (a.r) { const was = [...R.pieces].find(([, t]) => t.set === set && t.x === x), f = W.file(a.r.path); if (!f || (was && sha(f.data) !== was[1].sha && !(a.r.already))) fault('the piece that was made again is another', a.r.path); if (a.r.already && !exact(a.r.path)) fault('a damaged piece is called whole', a.r.path); if (was) R.pieces.set(a.r.path, was[1]); }
        const named = new Set((W.file(LIST) ? JSON.parse(W.file(LIST).data.toString()).kept : []).map((z) => low(z.kept))); for (const [q, b] of b2) if (!same(b, a2.get(q))) { const z = [...a2].find(([y, v]) => v.sha === b.sha && !b2.has(y)); if (!z) fault('again replaced a file, and what was there is nowhere any more', q); else if (!named.has(low(z[0]))) fault('what again put aside is not named', z[0]); if (a.e) fault('again was refused, and yet something is other', q); } for (const [q, v] of a2) if (!b2.has(q) && !v.dir && !(a.r && a.r.path === q) && !named.has(low(q))) fault('again leaves something behind', q); }
    }
  }
}
/* in the middle of a deed */
function pieceMiddle(seed, mode) {
  const R = pieceRow(seed), { W, int, pick, chance, bytes } = R; let d = R.spread(), kind = pick(['spread', 'gather', 'gather', 'anew', 'anew']), before; LOG.push(`the pieces: ${JSON.stringify(d.args[1])}`);
  if (kind !== 'spread') { const { r } = R.act(W, d.what, ...d.args); if (!r) return; R.note(d, r); R.later(9e8); const l = r.pieces.slice(); if (kind === 'anew') { const p = pick(l), x = l.indexOf(p) + 1, f = W.file(p); if (chance(.6)) { const b = Buffer.from(f.data); b.fill(7, int(b.length)); f.data = b; LOG.push(`ROT in ${W32.basename(p)}`); } else { W.remove(p); LOG.push(`${W32.basename(p)} is lost`); } if (l.length - 1 < d.k) return; d = { ...d, what: 'anew', args: [l.filter((q) => W.file(q)), x, {}], out: p }; } else d = { ...d, what: 'gather', args: [l, { to: chance(.6) ? 'E:\\back' : null }] }; }
  before = W.all(['I', 'E', 'F']); for (const x of Object.values(W.drives)) x.log.length = 0; for (const [, x] of W.all()) if (x.node) x.node.dirty = false; const dry = W.clone(), seen = []; dry.hook = (c, p) => { seen.push(p && p[0].toUpperCase() === 'C' ? '' : c); }; const t = R.act(dry, d.what, ...d.args); dry.hook = null; if (!t.r) return; const N = dry.calls, swaps = seen.flatMap((c, n) => (['rename', 'link', 'unlink'].includes(c) ? [n] : [])), i = swaps.length && chance(.5) ? Math.max(0, Math.min(N - 1, pick(swaps) - int(4) + 1)) : int(N), at = W.calls, code = pick(['EPERM', 'EBUSY', 'EIO', 'ENOSPC']), times = pick([1, 2, 10, 30]);
  const target = d.what === 'spread' ? pick(t.r.pieces) : t.r.path, text = bytes(1 + int(3000)), h = sha(text); let where = '', done = false, left = null, prev = '';
  W.hook = (c, p, q, z) => { const n = z - at, instant = c === 'rename' && prev === 'lstat ' + q; prev = `${c} ${p}`; if (p && p[0].toUpperCase() === 'C') return; if (instant && mode === 'meanwhile') return; if (n >= i && !where) where = `${c} ${p}${q ? ' -> ' + q : ''}`; if (mode === 'meanwhile' && n >= i && !done) { done = 'tried'; if (!W.is(target)) done = W.save(target, text) ? 'yes' : 'no'; } if (mode === 'cuts' && n === i) W.cut(); if (mode === 'refused' && ['rename', 'link', 'unlink', 'create', 'write', 'fsync', 'utimes', 'mkdir', 'open'].includes(c)) { if (n >= i && left === null) left = times; if (left > 0) { left--; throw Object.assign(new Error(`${code}: refused, ${c} '${p}'`), { code, path: p, ...(q ? { dest: q } : {}) }); } } };
  const { r, e } = R.act(W, d.what, ...d.args); W.hook = null; if (mode === 'cuts') W.restart(); const after = W.all(['I', 'E', 'F']); LOG.push(`MEND ${d.what} [at call ${i} of ${N}, ${where}: ${mode === 'meanwhile' ? `someone lays a file ${target} there: ${done}` : mode === 'cuts' ? 'the power goes' : `${code}, ${times} times`}] -> ${e ? `${e.code || 'ERROR'}: ${e.message}` : r.path || 'made'}`); if (!where) return;
  if (mode === 'meanwhile') { if (done === 'yes') { const a = after.get(target); if (!a || a.sha !== h) { const z = [...after].find(([, x]) => x.sha === h); fault(z ? `${d.what}: what someone laid there meanwhile was put aside` : `${d.what}: what someone laid there meanwhile is LOST`, `${target}${z ? ' -> ' + z[0] : ''}`); } } }
  const all = new Set([...after.values()].map((x) => x.sha)); for (const [q, b] of before) if (!b.dir && !all.has(b.sha)) fault(`${mode}: ${d.what}: a content is gone for good`, q); if (e && !e.code) fault(`${mode}: ${d.what}: an error of its own: ${e.message.slice(0, 80)}`, e.stack.split('\n').slice(0, 3).join(' | '));
  const list = W.file(LIST) ? JSON.parse(W.file(LIST).data.toString()).kept.map((x) => low(x.kept)) : []; for (const [q, a] of after) if (!a.dir && !before.has(q) && / \(damaged \d/.test(q) && !list.includes(low(q))) fault(`${mode}: ${d.what}: what was put aside is not named by anyone`, q);
  if (mode === 'meanwhile') return; const again = R.act(W, d.what, ...d.args), end = W.all(['I', 'E', 'F']); LOG.push(`once more -> ${again.e ? `${again.e.code || 'ERROR'}: ${again.e.message}` : again.r.path || 'made'}`); if (again.e && !(e === null) && !(e.code === 'ASIDE' && !W.is(d.out))) fault(`${mode}: ${d.what}: beginning again does not finish it (${again.e.code})`, again.e.message); if (again.r && d.what === 'gather') judgeGather(R, R.sets[0], again.r, null, after, end); if (again.r && d.what === 'anew') { const f = W.file(again.r.path), was = R.pieces.get(d.out); if (!f || sha(f.data) !== was.sha) fault(`${mode}: anew: the piece is not as it was`, d.out); }
  const still = [...end].filter(([q, a]) => !a.dir && working(q)).map(([q]) => q), said = again.r ? JSON.stringify(again.r) + (d.what === 'gather' ? say.gather(again.r).lines.join(' ') : '') : ''; if (still.length && !still.every((q) => said.includes(JSON.stringify(q).slice(1, -1).split('.healing-by-mend')[0]))) fault(`${mode}: ${d.what}: an unfinished piece stays for good, and nobody names it`, still[0]);
}

/* ---- all of it ----------------------------------------------------------------------------------------------------- */

const seed0 = 1000003 * (+process.env.SEED || 0), times = +process.env.TIMES || 1, total = () => [...faults.values()].reduce((a, f) => a + f.n, 0);
const many = (n, f) => { for (let i = 1; i <= Math.ceil(n * times); i++) f(seed0 + i); }, middles = (n, mode, count) => many(n, (s) => { for (let k = 0; k < 12; k++) { COUNT[count]++; trial(s, k, mode); } });
const PARTS = {
  rows: () => many(800, (s) => {
    const R = row(s), bad = total();
    for (let i = 0; i < 16 && total() === bad; i++) {                     // what comes after a fault would only follow from it
      R.later(R.pick([6e4, 36e5, 864e5, 9e8]) * (1 + R.rnd())); const k = R.int(10); if (i && k > 4) { some(R, k < 8 ? R.PERSON : R.ROT); continue; } const x = R.mends(); if (!x) continue; COUNT.deeds++; const [what, p, o] = x.d;
      if (what === 'look') R.JUDGE.look(p, x.r, x.e, x.world, x.before, x.after); else if (what === 'release') R.JUDGE.release(p, x.r, x.e, x.world, x.before, x.after); else R.JUDGE[what](p, o, x.r, x.e, x.world, x.before, x.after);
    }
  }),
  meanwhile: () => middles(110, 'meanwhile', 'acts'), cuts: () => middles(50, 'cuts', 'cuts'), refused: () => middles(50, 'refused', 'refused'), gone: () => middles(30, 'gone', 'gone'),
  pieces: () => { many(110, (s) => { COUNT.pieces++; pieceRows(s); }); for (const mode of ['meanwhile', 'cuts', 'refused']) many(120, (s) => { COUNT.pieces++; pieceMiddle(s, mode); }); },
};
const ask = process.argv.slice(2), begun = Date.now(); for (const p of ask.length ? ask : Object.keys(PARTS)) { if (!PARTS[p]) { console.log(`There is no part ${p}.`); process.exit(1); } const t = Date.now(), bad = total(); PARTS[p](); console.log(`${p.padEnd(10)} ${total() > bad ? 'BROKEN' : 'held'}   ${((Date.now() - t) / 1000).toFixed(1)} s`); }
for (const [k, f] of [...faults].sort((a, b) => b[1].n - a[1].n)) console.log(`\n${f.n} x  ${k}\n     row ${f.first.row}: ${f.first.words}\n${f.first.log.map((l) => '       ' + l).join('\n')}`);
if (!ask.length && !faults.size && !process.env.MEND) fs.writeFileSync(path.join(__dirname, '..', 'results', 'person.json'), JSON.stringify(COUNT));
console.log(faults.size ? `\n${total()} times something was wrong` : `\n${COUNT.deeds.toLocaleString('en')} deeds of Mend one after the other; ${COUNT.acts} acts of a person, ${COUNT.cuts} cuts, ${COUNT.refused} refused calls and ${COUNT.gone} lost drives in the middle of one; ${COUNT.pieces} rows with pieces. Nothing was wrong, in ${Math.round((Date.now() - begun) / 1000)} s`); process.exit(faults.size ? 1 : 0);
