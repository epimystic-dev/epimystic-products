/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Someone who does not read. They press the largest button of the page, often twice, or any other one, in every state that persons, rot, power
 * cuts and other programs bring it into. Can they lose anything? And is every sentence true that they did not read?
 *
 *   node tests/buttons.js                    all parts, about a minute           SEED=2 other lives, TIMES=10 more of them
 *   node tests/buttons.js calm cuts          only these                          MEND=<folder> another version of Mend     LIFE=17 only this one
 *
 *   calm        nothing comes in between                    cuts        the power goes in the middle of a press, and Mend is opened again
 *   refused     the system refuses some call, up to forty   meanwhile   a person saves, renames, throws away or lays something down in the
 *               times in a row                                          middle of a press
 *
 * The page, the server and the hand behind it are the real ones (window.js), the disk is in memory (world.js). Before this was written,
 * the judges passed over what lies under a working name, knew no links, and had never cut off someone who went back by the companion from
 * before. So here persons go on working in what a cut has left and in what was put aside, move a folder and leave a link, and bring back the
 * good version of what has rotted from a backup, with its date. What must always be true was written down before the other tests were opened:
 *
 *   1  no content that a person made is gone, and no companion that knew something else, unless it was shown, let go, still as it was put aside,
 *      and a file stands in its place                       2  rot never takes the place of the right content, when an older companion knows it
 *   3  what an older companion knows as right is not called damage, and rot is not called right because a companion was made of it
 *   4  whatever is shown and let go is gone, or it is said that it stays         5  what a person has only here is named, when all is laid elsewhere
 *   6  every sentence is true, and known (sentences.js)
 */
const fs = require('fs'), path = require('path'), W32 = path.win32, HOME = path.resolve(process.env.MEND || path.join(__dirname, '..')), { World, sha } = require('./world.js'), { open, LIST } = require('./window.js'), { read } = require('./sentences.js');
const { Mend } = require(path.join(HOME, 'lib', 'mend.js')), C = require(path.join(HOME, 'lib', 'companion.js')), { Crew } = require(path.join(HOME, 'lib', 'crew.js')), CREW = new Crew({ threads: 0 }), END = '.mend', F = 'I:\\box\\photos', L = 'I:\\box\\letter.txt';
const low = (p) => p.toLowerCase(), base = (p) => W32.basename(p), show = (p) => p.replace(/^I:\\box\\/, ''), working = (p) => /\.(healing|new)-by-mend$/i.test(p), isComp = (p) => low(p).endsWith(END), COUNT = { lives: 0, presses: 0, disturbed: 0, sentences: 0 };
const chances = (s) => { const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = (n) => Math.floor(rnd() * n); return { rnd, int, pick: (l) => l[int(l.length)], chance: (x) => rnd() < x, bytes: (n) => { const b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = int(256); return b; } }; };
const faults = new Map();

async function life(n, mode) {
  const { rnd, int, pick, chance, bytes } = chances(n * 2654435761 >>> 0), LOG = []; let clock = Date.UTC(2026, 0, 5, 9, 12, 7) + int(9e8), bad = false; const now = () => clock, disk = () => ({ links: chance(.75), steps: chance(.15) ? 2000 : 0 }), W = new World({ now, random: rnd, drives: { C: {}, I: disk(), E: disk() } });
  const fault = (kind, words) => { bad = true; const l = faults.get(kind) || { n: 0 }; l.n++; if (!l.log || l.log.length > LOG.length) Object.assign(l, { life: n, words, log: [...LOG] }); faults.set(kind, l); };

  /* ---- who made what, and what companions know ---- */
  const who = new Map(), by = (b) => who.get(sha(b)), person = (b) => { if (by(b)?.by !== 'person') who.set(sha(b), { by: 'person' }); return b; }, backup = [], olds = [], rots = [];      // what a person has in a backup: files and companions, [path, content, date]; and which rot there was
  const things = [F, L, F + '\\a.jpg', F + '\\G'], all = () => W.all(['I', 'E']), diary = (w = W) => { try { return JSON.parse(w.file(LIST).data.toString()); } catch { return { things: [], kept: [] }; } };
  const snaps = new Map(), snap = (w, p) => {                            // read by Mend's own reader, but what it knows is compared with the content itself
    const f = w.file(p); if (!f) return null; const h = sha(f.data); if (snaps.has(h)) return snaps.get(h); const m = new Mend({ fs: w, data: null, now, room: 60e6 }), { hook } = w; let s = null; m.crew = CREW; m.disk.patience = 0; w.hook = null;
    try { const c = C.open(m, p); s = { kind: c.text.kind, name: c.text.name, made: Date.parse(c.text.made), whole: !c.damaged.length && c.words && !c.extra, folders: c.text.folders, files: c.text.files.map(([q, size, time], i) => ({ path: q, size, time, sha: c.digests.toString('hex', 32 * i, 32 * i + 12) })) }; } catch { /* nobody can read it */ } m.disk.shut(); w.hook = hook; snaps.set(h, s); return s;
  };
  const target = (w, q) => { const comp = isComp(q) && w.file(q) ? q : w.file(q + END) ? q + END : null; if (!comp) return null; const k = diary(w).kept.find((x) => low(x.kept) === low(comp) && / \(before [^()]*\)\.mend$/i.test(x.kept)), of = k ? k.path : comp; return { comp, of, thing: of.slice(0, -5), snap: snap(w, comp), before: !!k }; };
  const place = (thing, s, f) => (s.kind === 'folder' ? W32.join(thing, ...f.path.split('/')) : thing), is = (w, thing, s, f) => { const q = w.file(place(thing, s, f)); return !!q && sha(q.data) === f.sha; };
  /* since when a companion older than `made`, in its place or put aside, has known this content at this place. Infinity: none does */
  const since = (w, p, h, made) => { let t = Infinity; for (let d = p; d !== W32.dirname(d); d = W32.dirname(d)) for (const c of [d + END, ...diary(w).kept.filter((k) => low(k.path) === low(d + END)).map((k) => k.kept)]) { const s = snap(w, c); if (s && s.made < made && s.files.some((f) => low(place(d, s, f)) === low(p) && f.sha === h)) t = Math.min(t, s.made); } return t; };
  /* where a path really lies, behind all links */
  const real = (w, p) => { const parts = p.slice(3).split('\\'); let d = p.slice(0, 3); for (let i = 0; i < parts.length - 1; i++) { d = W32.join(d, parts[i]); const to = w.at(d).node?.link; if (to) return real(w, W32.join(to, ...parts.slice(i + 1))); } return p; };

  { const old = clock - 9e9, camera = chance(.4), size = () => pick([1, 40, 700, 4096, 9000, 20000]), lay = (p) => { W.save(p, person(bytes(size())), camera ? Math.floor(old / 1000) * 1000 : old + int(8e8)); backup.push([p, W.file(p).data, W.file(p).time]); }; for (const x of ['a.jpg', 'b.jpg', 'G\\g.txt', 'G\\h.txt', 'c.txt'].slice(0, 2 + int(4))) lay(W32.join(F, x)); if (chance(.3)) W.folder(F + '\\nothing'); lay(L); }

  /* ---- persons and rot ---- */
  const list = (f) => [...all()].filter(([p, x]) => !x.dir && f(p, x)).map(([p]) => p), mine = () => list((p) => !isComp(p) && !working(p) && !/ \((damaged|changed|before) /.test(p)), some = () => pick(mine()), comps = () => list((p) => isComp(p) && !/ \(/.test(p)), other = (p, word) => { const { dir, ext } = W32.parse(p); return `${dir}\\${word} ${int(9)}${ext}`; };
  const change = (p) => { const b = Buffer.from(W.file(p).data); if (!b.length || chance(.4)) return bytes(1 + int(9000)); b[int(b.length)] ^= 1 + int(255); return chance(.4) ? Buffer.concat([b, bytes(1 + int(60))]) : b; }, saves = (p, how, time, words) => { const b = person(change(p)); if (!W[how](p, b, time)) return false; backup.push([p, b, W.file(p).time]); return words; };
  const good = () => { const l = mine().flatMap((p) => backup.filter(([, b]) => sha(b) === by(W.file(p).data)?.of).slice(0, 1).map(([, b, t]) => [p, b, t])); if (!l.length) return; const [p, b, t] = pick(l); return W.edit(p, b, t) && `lays the good ${show(p)} back from a backup, with its date`; };
  const PERSON = {
    good, good2: good, save: (p = some()) => p && saves(p, 'save', clock + rnd(), `saves ${show(p)}`), edit: (p = some()) => p && saves(p, 'edit', clock + rnd(), `saves ${show(p)} by renaming a new one over it`), dateback: (p = some()) => p && saves(p, 'save', W.file(p).time, `has a program write in ${show(p)} that puts the date back`),
    back: () => { const [p, b, t] = pick(backup); return W.edit(p, b, t) && `lays ${show(p)} of ${new Date(t).toISOString().slice(0, 10)} back from a backup, with its date`; }, away: (p = some()) => p && W.remove(p) && `throws ${show(p)} away`, rename: (p = some()) => { const q = p && other(p, 'x'); return p && W.move(p, q) && `renames ${show(p)} to ${base(q)}`; },
    swap: () => { const l = mine().filter((p) => low(p).startsWith(low(F))), a = pick(l), b = pick(l), t = F + '\\tmp'; return a !== b && W.move(a, t) && W.move(b, a) && W.move(t, b) && `swaps ${show(a)} and ${show(b)}`; }, add: () => { const p = `${F}\\new ${int(9)}.txt`; return W.isDir(F) && W.save(p, person(bytes(1 + int(3000)))) && `puts ${show(p)} there`; },
    left: () => { const p = pick(list((q) => /\.healing-by-mend$/.test(q) && !/\.(mend|place)\.healing-by-mend$/.test(q))); return p && W.save(p, person(Buffer.concat([W.file(p).data, bytes(20)]))) && `writes on in ${show(p)}, which a cut has left`; },
    aside: () => { const k = pick(diary().kept.filter((x) => W.file(x.kept) && !isComp(x.kept))); return k && W.save(k.kept, person(change(k.kept))) && `goes on working in ${show(k.kept)}, which was put aside`; }, link: () => { const p = pick([F + '\\G', F]); return W.leave(p, `E:\\moved\\${base(p)} ${int(99)}`) && `moves the folder ${show(p)} to E: and leaves a link`; },
    folder: (p = some()) => p && W.remove(p) && W.folder(p) && `makes a folder where ${show(p)} was`, readOnly: (p = some()) => { if (!p) return; const f = W.file(p); f.mode = f.mode & 0o200 ? 0o444 : 0o666; return `${show(p)} can ${f.mode & 0o200 ? 'be written again' : 'only be read'}`; },
    hold: (p = some()) => { if (!p) return; const f = W.file(p); f.lock = !f.lock; return `${f.lock ? 'has' : 'closes'} ${show(p)}${f.lock ? ' open, and its program lets no one else read it' : ''}`; }, free: () => { const l = [...all().values()].filter((x) => x.node?.lock); for (const x of l) x.node.lock = false; return l.length && 'closes all programs'; },
    renameBoth: () => { const c = pick(comps().filter((x) => W.at(x.slice(0, -5)).node)); if (!c) return; const p = c.slice(0, -5), q = other(p, 'moved'); if (W.is(q + END) || !W.move(p, q)) return; W.move(c, q + END); things.push(q); return `gives ${show(p)} and its companion the name ${show(q)}`; }, renameThing: () => { const p = pick(things), q = other(p, 'other'); if (!W.move(p, q)) return; things.push(q); return `gives ${show(p)} the name ${show(q)}, and its companion not`; },
    foreign: () => { const l = comps(), a = pick(l), b = pick(l); return a !== b && W.copy(a, b) && `lays the companion ${show(a)} in the place of ${show(b)}`; }, keep: () => { const p = pick(comps()); if (!p) return; olds.push([p, W.file(p).data, W.file(p).time]); return `keeps a copy of ${show(p)} in the backup`; }, old: () => { if (!olds.length) return; const [p, b, t] = pick(olds); return W.edit(p, b, t) && `lays an older ${show(p)} back from the backup`; }, none: () => { const p = pick(comps()); return p && W.remove(p) && `throws the companion ${show(p)} away`; },
  };
  const decay = (p, r = null) => { const f = W.file(p), b = Buffer.from(f.data), h = sha(b), k = int(5); if (!b.length) return false; if (!r) { r = b; if (k === 0) r = b.subarray(0, int(b.length)); else if (k === 1) { const a = int(b.length); b.fill(0, a, Math.min(b.length, a + 1 + int(2000))); } else b[int(b.length)] ^= 1 << int(8); if (r.equals(f.data)) return false; rots.push([h, r]); } if (!by(r)) who.set(sha(r), { by: 'rot', of: who.get(h)?.of || h }); f.data = Buffer.from(r); return true; };
  const again = () => { const l = mine().flatMap((p) => rots.filter(([h]) => h === sha(W.file(p).data)).map(([, r]) => [p, r])), [p, r] = pick(l) || []; return p && decay(p, r) && `ROT in ${show(p)}, the same as once before`; }, ROT = { file: (p = some()) => p && decay(p) && `ROT in ${show(p)}`, lose: (p = some()) => p && W.remove(p) && `ROT takes ${show(p)} away`, again, again2: again, companion: () => { const p = pick(list(isComp)); return p && decay(p) && `ROT in ${show(p)}`; } }; ROT.file2 = ROT.file;
  const deed = (l) => { for (let i = 0; i < 9; i++) { const words = l[pick(Object.keys(l))](); if (words) return words; } return null; }, does = (l) => { const words = deed(l); if (words) LOG.push(words); };

  /* ---- one press, and what it has done ---- */
  let first = await open(HOME, W, { now, crew: CREW }), second = null;
  async function press(w, words, act, { gone = null, changed = false, to = null, every = false } = {}) {
    COUNT.presses++; for (const d of Object.values(W.drives)) d.log.length = 0; for (const x of W.all().values()) if (x.node) x.node.dirty = false;      // what was done hours ago is on the disk
    const before = all(), world = W.clone(), kept = diary(world).kept.map((k) => ({ ...k, real: low(real(world, k.kept)) })), asked = w.asked.length, own = new Set(), laid = new Map(), entry = LOG.push(`PRESS ${words}`) - 1; let mid = null, cut = false;
    const heals = /Heal it|earlier content/.test(words); if (mode !== 'calm' && chance(heals ? .9 : .6)) {
      const at = chance(.5) ? int(60) : int(heals ? 300 : 700), jump = chance(.6) ? pick(['rename', 'link']) : null, code = pick(['EPERM', 'EBUSY', 'EACCES', 'EIO', 'ENOSPC']), times = pick([1, 2, 10, 40]); let k = 0, left = null, done = false, prev = ''; COUNT.disturbed++;
      W.hook = (call, p, q) => {
        const instant = call === 'rename' && prev === 'lstat ' + q, where = () => `${call} ${show(p)}${q ? ' -> ' + show(q) : ''}`; prev = `${call} ${p}`; if (done === 'over' || (p && p[0] === 'C')) return; if (left === null && !done && (jump ? call !== jump || rnd() < .5 : ++k < at)) return;
        if (mode === 'cuts' && !done) { done = cut = true; mid = `the power goes at ${where()}`; W.cut(); }
        if (mode === 'refused' && ['rename', 'link', 'unlink', 'create', 'write', 'utimes', 'mkdir', 'open'].includes(call)) { left ??= times; if (left-- > 0) { mid ||= `${code} ${times} times from ${where()} on`; throw Object.assign(new Error(`${code}: refused`), { code, path: p, ...(q ? { dest: q } : {}) }); } done = 'over'; }
        if (mode === 'meanwhile' && !done && !instant) { done = true; const { hook } = W, then = all(); W.hook = null; mid = deed(chance(.8) ? PERSON : { left: PERSON.left }); W.hook = hook; const now1 = all(), have = new Set([...now1.values()].map((x) => x.sha)); for (const x of then.values()) if (!have.has(x.sha)) own.add(x.sha); for (const [z, x] of now1) if (!x.dir && then.get(z)?.sha !== x.sha) laid.set(z, x.sha); }      // what the person's own act took away or laid down is not Mend's doing
      };
    }
    let broken = null; try { await act(); } catch (e) { broken = e; } W.hook = null; if (cut) { W.restart(); first = await open(HOME, W, { now, crew: CREW }); second = null; }
    const s = cut ? null : w.screen(), said = s ? [...s.lines, s.spare, s.title].join(' | ') : ''; LOG[entry] += `${mid ? `   [meanwhile: ${mid}]` : ''}  -> ${s ? `${s.title} ${s.spare.slice(0, 150)}${s.note && ` NOTE ${s.note}`}` : 'cut off'}`; if (broken && !cut) fault(`the page itself breaks: ${broken.message.slice(0, 90)}`, broken.stack.split('\n').slice(0, 3).join(' | '));

    /* 1, 2: what is on the disk */
    const after = all(), have = new Set([...after.values()].map((x) => x.sha)); for (const [p, x] of before) {
      const y = after.get(p); if (x.dir) continue; const made = who.get(x.sha)?.by, c = isComp(p) && made !== 'person' && snap(world, p);
      if (!have.has(x.sha) && !own.has(x.sha) && (made === 'person' || c)) {
        const k = kept.find((z) => z.real === low(p)); if (gone) { if (!k || !gone.some((g) => low(g) === low(k.kept)) || k.size !== x.size || Math.abs(k.time - x.time) > 2000 || !world.file(k.path)) fault('let go: something is deleted that was not shown, that someone has worked in, or in whose place nothing stands', p); }
        else if (!c || ![world, W].some((v) => c.files.every((f) => is(v, p.slice(0, -5), c, f)))) fault(`${working(p) ? 'what a person wrote in what a cut has left' : c ? 'a companion that knew something else' : 'what a person made'} is gone for good, by ${words.split(' ').slice(0, 4).join(' ')}`, p);
      }
      if (y && !y.dir && y.sha !== x.sha && made === 'person' && who.get(y.sha)?.by === 'rot' && laid.get(p) !== y.sha && !changed) { const asks = Math.max(...[...before.keys()].filter(isComp).map((q) => target(world, q)).filter((t) => t?.snap?.files.some((f) => low(place(t.thing, t.snap, f)) === low(p) && f.sha === y.sha)).map((t) => t.snap.made)); if (since(world, p, x.sha, asks) < since(world, p, y.sha, asks)) fault('rot takes the place of the right one, though an older companion knows it', p); }
    }
    if (!s) return; const asks = w.asked.slice(asked), begun = asks.filter((x) => x.begin).at(-1); if (/Something went wrong that should not|undefined|NaN|\bnull\b/.test(said + s.note + s.disk + s.offer.join(' '))) fault('an error of its own reaches the person', `${said} ${s.note} ${s.offer.join(' ')}`); if (mid || s.note) return;

    /* 3 to 6: what is said, when nothing came in between */
    if (gone) { const l = gone.filter((p) => W.is(p) && !s.kept.some((x) => x.includes(base(p)))); if (l.length) fault('what was let go is still there, and nothing is said of it', l.map(base).join(', ')); return; }
    if (every) { const l = diary(world).things.filter((x) => W.file(x.companion)), need = l.filter((x) => { const t = target(W, x.companion), z = t.snap; return !(z?.whole && z.files.every((f) => is(W, t.thing, z, f) && !(f.size && W.file(place(t.thing, z, f)).lock)) && z.folders.every((d) => W.isDir(W32.join(t.thing, ...d.split('/'))))); }).length, title = need ? (need === 1 ? 'One needs you.' : `${need} need you.`) : l.length < diary(world).things.length ? 'Not all of them were looked at.' : l.length === 1 ? 'It is whole.' : `All ${l.length} are whole.`; if (diary(world).things.length && s.title !== title) fault('of all of them something else is said than is so', `"${s.title}" and not "${title}": ${s.lines.join(' | ')}`); return; }
    if (/is not protected yet\.$/.test(s.title) && asks.some((x) => x.what === 'what') && diary().things.some((x) => low(x.companion) === low(s.where + END))) fault('something is called not protected yet, and the list knows it', s.where);
    if (begun?.what === 'look' && w.buttons().some((b) => b.words === 'Bring back the earlier content') && !/the earlier content can be brought back/.test(said)) fault('a button offers an earlier content, and no sentence speaks of one', said);
    const t = begun?.path && (target(W, begun.path) || target(world, begun.path)); if (!t?.snap) return;
    if (to && /in its new place/.test(s.title)) { const there = new Set([...after].filter(([p]) => low(p).startsWith(low(to))).map(([, x]) => x.sha)), known = t.snap.files.map((f) => [low(place(t.thing, t.snap, f)), f]); for (const [p, x] of before) if (!x.dir && who.get(x.sha)?.by === 'person' && !there.has(x.sha) && !working(p) && !isComp(p) && (low(p).startsWith(low(t.thing) + '\\') || kept.some((k) => k.real === low(p) && low(k.of) === low(t.of))) && !said.includes(base(p)) && !/ more/.test(said)) { const f = known.find(([q]) => q === low(p))?.[1]; if (!f || Math.abs(f.time - x.time) > 2000) fault('all is laid elsewhere, and what a person has only here is not named', `${p}: ${said}`); } return; }      // what was called damaged before they pressed is not named again
    for (const f of t.snap.files) { const p = place(t.thing, t.snap, f), q = W.file(p), l = q && s.lines.find((x) => x.startsWith(`${t.snap.kind === 'folder' ? f.path : base(t.thing)} is `)); if (!l) continue; const h = sha(q.data), now1 = since(W, p, h, t.snap.made), then = since(W, p, f.sha, t.snap.made); if (/ is (damaged|not as it was|[\d.,]+ (bytes?|KB) too)/.test(l) && by(q.data)?.by === 'person' && now1 < then) fault('the right content is called damaged, though an older companion knows it', `${p}: ${l}`); if (/as an older companion/.test(l) && by(q.data)?.of === f.sha && then <= now1) fault('rot is not called damage, because a companion that was made of it vouches for it', `${p}: ${l}`); }
    if (!['look', 'heal', 'protect'].includes(begun.what) || begun.others?.length || /^(This did not work|It was stopped|It is protected already)/.test(s.title) || (begun.what !== 'look' && !/^(It is healed|It is whole|It is protected|Nothing was healed|Not all of it is healed)/.test(s.title))) return;
    const before1 = target(world, begun.path); COUNT.sentences += s.lines.length; for (const x of read(begun.what, s, W, world, t, { working, snap, unfinished: () => { const l = [...after.keys()].filter(working), links = [...after].filter(([, x]) => x.link); return [...l, ...links.flatMap(([q, x]) => l.filter((p) => low(p).startsWith(low(x.link) + '\\')).map((p) => q + p.slice(x.link.length)))]; }, whole: (p) => !!snap(W, p)?.whole, aside: (p) => diary().kept.some((k) => { const f = W.file(k.kept); return f && low(k.kept) === low(p) && f.data.length === k.size && Math.round(f.time) === k.time; }), older: (v, p, h, made) => since(v, p, h, made) < Infinity, again: () => { const z = snap(W, t.of); return before1?.before && z && z.made === before1.snap.made && JSON.stringify(z.files) === JSON.stringify(before1.snap.files); } })) fault(`not true, after ${begun.what}: ${x.replace(/^[^:]*\.(jpg|txt|mend) is /, 'X is ').split(':')[0].replace(/\d[\d,]*/g, 'N').slice(0, 80)}`, `${s.where}: ${x}`);
  }

  /* ---- a life ---- */
  const largest = async (w) => { const b = w.buttons().find((x) => x.large); if (b) await press(w, `"${b.words}" (the largest)`, () => w.press(b)); return !!b && (w === first || w === second); };
  const shown = (w) => { const l = diary().kept.map((k) => k.kept), here = low(w.screen().where); return w.screen().kept.map((t) => l.filter((p) => base(p) === t).sort((a, b) => low(b).startsWith(here) - low(a).startsWith(here))[0]).filter(Boolean); };
  const any = async (w) => { const b = pick(w.buttons().filter((x) => !/^Show|^Look at these/.test(x.words))); if (!b) return; const o = {}; if (b.words === 'Let them go') o.gone = shown(w); if (/earlier content|what was changed too/.test(b.words)) o.changed = true; if (b.words === 'Lay it there, healed') w.type('there', o.to = 'E:\\saved'); if (b.words === 'Look again with this copy') w.type('other', pick(things)); await press(w, `"${b.words}"`, () => w.press(b), o); };
  for (let i = 0; i < 14 && !bad; i++) {
    clock += Math.floor(pick([6e4, 36e5, 864e5, 9e8]) * (1 + rnd())); const k = int(20); let w = first; if (chance(.15)) w = second ||= await open(HOME, W, { now, crew: CREW });
    if (chance(.35) && PERSON.left && list((p) => /[^de]\.healing-by-mend$/.test(p)).length) { does({ left: PERSON.left }); continue; } if (i && k < 5) { does(PERSON); continue; } if (i > 1 && k < 9) { does(ROT); continue; }
    if (!i || k < 13) {                                                  // names something, and presses on
      const p = !i ? pick([F, F, F, L]) : pick([...things, ...list((q) => isComp(q))]); await press(w, `"Look at it" ${show(p)}`, () => w.enter(p)); if (w !== first && w !== second) continue; const s = w.screen();
      if (/damaged|missing/.test(s.title) && s.sections.includes('protect') && chance(.3)) { w.unfold('protect'); if (chance(.5)) await w.strength(pick([.1, .25, .5, 1])); const b = w.buttons().find((x) => x.words === 'Make the companion'); if (b) await press(w, '"Make the companion", for it is right as it is now', () => w.press(b)); if (chance(.5)) continue; does({ good }); await press(w, `"Look at it" ${show(p)}`, () => w.enter(p)); if ((w === first || w === second) && (await largest(w))) await largest(w); continue; }
      if (chance(.7) && (await largest(w)) && chance(.5)) await largest(w); continue;
    }
    if (k === 19 && chance(.5)) { await press(w, '"Look at all of them"', () => w.all(), { every: true }); continue; }
    if (k < 15) { const l = w.screen().sections; for (const d of ['protect', 'elsewhere', 'copy', 'spread']) if (l.includes(d) && chance(.5)) w.unfold(d); if (l.includes('protect') && chance(.4)) await w.strength(pick([.05, .1, .25, .5, 1])); } await any(w);
  }
}

(async () => {
  const PARTS = ['calm', 'cuts', 'refused', 'meanwhile'], ask = process.argv.slice(2), unknown = ask.find((x) => !PARTS.includes(x)), begun = Date.now(), times = +process.env.TIMES || 1, from = 1000003 * (+process.env.SEED || 0), total = () => [...faults.values()].reduce((a, f) => a + f.n, 0); if (unknown) { console.log(`There is no part ${unknown}.`); process.exit(1); }
  for (const mode of ask.length ? ask : PARTS) { const t = Date.now(), n = total(); if (process.env.LIFE) await life(+process.env.LIFE, mode); else for (let i = 1; i <= 450 * times; i++) { COUNT.lives++; await life(from + i, mode); } console.log(`${mode.padEnd(10)} ${total() > n ? 'BROKEN' : 'held'}   ${((Date.now() - t) / 1000).toFixed(1)} s`); }
  for (const [k, f] of [...faults].sort((a, b) => b[1].n - a[1].n)) console.log(`\n${f.n} x  ${k}\n     life ${f.life}: ${f.words.slice(0, 700)}\n${f.log.map((l) => '       ' + l.slice(0, 330)).join('\n')}`);
  if (!ask.length && !faults.size && !process.env.MEND && !process.env.LIFE) fs.writeFileSync(path.join(HOME, 'results', 'buttons.json'), JSON.stringify(COUNT)); const n = (x) => x.toLocaleString('en');
  console.log(faults.size ? `\n${n(total())} times something was wrong` : `\n${n(COUNT.presses)} presses in ${n(COUNT.lives)} lives, ${n(COUNT.disturbed)} of them disturbed, and ${n(COUNT.sentences)} sentences read back. Nothing was wrong, in ${Math.round((Date.now() - begun) / 1000)} s`); process.exit(faults.size ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(2); });
