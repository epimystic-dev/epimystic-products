/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Deed: a row of acts, each of which knows its own undoing.
 *
 * HOW AN ACT CHANGES THE WORLD. Only by renaming. What is new is first laid ready in a folder of Deed's own (".deed", beside the
 * places the deed has to do with), whole, compared and pressed to the disk. Then it changes its place by one single renaming. What
 * has to make way goes into Deed's folder by one renaming too, and is kept there until the deed is closed. So every act is a short
 * list of passages [from, to], and its undoing is the same passages from the last to the first, each from "to" to "from".
 *
 * HOW IT KNOWS WHERE IT STANDS. Before an act its passages are written down and pressed to the disk: in log.txt for Deed, and in
 * "way back.txt" beside what is kept, for a person who has to go back without Deed. After a power cut only one act can be uncertain,
 * the last one in the log. The log is not asked about it. The world is: for each passage it can be seen whether it has happened. What
 * cannot be seen, because its drive is not there, is not taken for something that has not happened.
 *
 * WHAT CANNOT BE TAKEN BACK. When an act that cannot be taken back has happened and a later one fails, the way back ends there.
 * What came after it is taken apart, and then a person decides: go on, or take the rest apart around it.
 *
 * WHEN SOMEONE ELSE WORKS IN THE SAME PLACES. Deed knows how each of its places was, and what each act has brought there, also of the
 * one that was cut off in the middle. What it finds different is the work of someone else. Then a person is asked before the deed goes
 * on or back over it. Such work is never replaced and never deleted unseen: it is laid aside in Deed's folder, and is named again, with
 * the place where it lies, before the deed is closed. For this the things that lie there are held against what was known of their places
 * when they were taken away. So it does not matter in which moment someone did it.
 * Where a program works, nobody could tell the two apart. So everything there is looked at before it begins and after it has ended, and
 * when it was cut off, its last sign of life says what came later. And before the undoing that the deed names for it is run, a copy is
 * made of what others have changed there. A list of what is there is always made first, and only then it is looked at what others did:
 * the other way round, what they do in between would be taken for known.
 *
 * The disk, the clock, the programs and the person who answers are handed in, so that the tests can put others in their place.
 */
const path = require('path'), crypto = require('crypto');
const { understand } = require('./words.js'), { imagine, compare, places, reach, files, outer, list: and } = require('./imagine.js'), World = require('./world.js'), { key, within, why, fold, meets, change, has, spoken, decode, KEEP } = World;

class Later extends Error {}                                  // nobody can decide this now; the deed stays as it is
const stop = (say) => { throw new Error(say); }, SMALL = 1e6, MANY = 2000, LIFE = 8000, GONE = ' of nothing', WHEN = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' }), HOW = { come: 'has come', gone: 'is gone', changed: 'was changed' };
const told = (l) => `${and(l.slice(0, 5).map((x) => `${x.path} ${HOW[x.how]}`))}${l.length > 5 ? `, and ${l.length - 5} more` : ''}`;
/* What someone has changed is named. If it is too much for that, the folders are in which it lies; nothing is left out. */
const named = (l) => { while (l.length > MANY) l = [...new Map(l.map((x) => path.dirname(x.path)).map((p) => [key(p), { how: 'changed', path: p, whole: true }])).values()]; return l; };

module.exports = function deeds({ fs, data, hands, guard = [], start = [], own: mine = [], clock = Date.now, pause, breathe }) {
  const W = World(fs, { pause, breathe }), { there, move } = W;

  /* ---- what is written down about a deed ------------------------------------------------------------------------------- */

  const LOG = 'log.txt', WAY = 'way back.txt', IS = /-\d{8}-\d{6}-[0-9a-f]{4}$/, keepOf = (d, dir) => path.join(dir, KEEP, d.id), dirs = (d) => [...new Set(d.spots.map(([, x]) => x))];
  function press(file, text) { const h = fs.openSync(file, 'a'); try { if (text) fs.writeSync(h, text); fs.fsyncSync(h); } finally { fs.closeSync(h); } }
  /* Each drive keeps an order of its own. That the notes are safe on theirs says nothing about what was renamed on another. So before it is noted that something has
     happened, each other drive on which it may have happened is pressed as well. */
  const drives = (d) => { const one = new Map(); for (const x of dirs(d)) { const v = W.drive(x) || x; if (!one.has(v)) one.set(v, keepOf(d, x)); } return one; };
  const abroad = (d) => { const home = W.drive(data); return [...drives(d)].filter(([v]) => v !== home).map(([, k]) => path.join(k, 'pressed')); }, firmly = (d, l = abroad(d)) => { for (const p of l) { near(d, p); press(p, '.'); } };
  /* The way back for a person lies beside what is kept, on each drive once. If Deed is lost with all its notes, it is still there. A deed that only runs programs
     keeps nothing aside; then it lies with the notes. */
  const ways = (d) => (d.spots.length ? [...drives(d).values()] : [d.dir]).map((k) => path.join(k, WAY)), tell = (d, text) => { for (const p of ways(d)) press(p, text); };

  /* A sheet is written once, under a name of its own, and is safe before anything is built on it. */
  const once = (file, value) => W.lay(file, Buffer.from(JSON.stringify(value)));

  /* the work of others: the place, how it was found, and of a file its size and time, by which it is known again wherever it goes; since: how many facts were known then */
  const signed = (l) => named(l).map((x) => { const t = there(x.path); return t && t.k === 'file' ? { ...x, s: t.s, m: t.m } : x; });
  const others = (d, l) => { for (const x of l || []) if (!d.other.some((y) => y.path === x.path && y.how === x.how && y.s === x.s && y.m === x.m)) d.other.push({ ...x, since: d.facts.length }); };
  /* When an act moves the work of someone else along with a thing, or takes it back along with it, it is known by its new place from then on. Not what had made way at that place before. */
  const follow = (d, i, back1) => { const { kind, from, to } = d.acts[i], [a, b] = back1 ? [to, from] : [from, to], away = (x) => (back1 ? x.since <= d.at[i].plan.from : d.plans.some((r) => r.until === undefined && r.from >= x.since && r.shifts.some(([p, y]) => own(d, y) && within(x.path, p)))); if (kind === 'move' && key(a) !== key(b)) for (const x of [...d.other]) if (within(x.path, a) && !away(x)) others(d, [{ ...x, path: b + x.path.slice(a.length), as: true }]); };
  /* what lay in the folders where a program runs, when it had ended: known like the places of the deed, but not one of them */
  const around = (l) => (l || []).map(([p, x]) => [p, x, undefined, true]);
  /* One line of the log, and what it means. A line that was cut off by the power is not a line. */
  const MEANS = {
    begin: (d, r) => { d.phase = 'on'; d.spots = r.spots; },
    plan: (d, r) => { d.phase = 'on'; d.plans.push(r); r.from = d.facts.length; d.failed = d.stuck = d.end = null; d.rest = d.may = false; d.at[r.i] = { ...d.at[r.i], s: 'begun', turn: r.turn, plan: r, undo: 0, failed: false, agreed: false, marked: false, more: null, code: undefined }; },
    came: (d, r) => { Object.assign(d.at[r.i], { s: 'stands', did: r.did || null, code: r.code, failed: false }); d.facts.push(...around(r.where), ...(r.now || [])); follow(d, r.i); others(d, r.other); d.live = {}; }, answer: (d, r) => { d.at[r.i].answer = r.yes; }, seen: (d, r) => { d.at[r.i].seen = true; },
    accept: (d, r) => { d.facts.push(...(r.now || [])); if (r.hand !== undefined) { d.at[r.hand].agreed = true; d.may = true; } others(d, r.other); }, spared: (d, r) => { d.spared.push(r); }, marked: (d, r) => { const s = d.at[r.i]; s.plan.mark = r.mark; s.marked = true; },
    turn: (d, r) => { d.phase = 'back'; d.down = r.down; d.rest = !!r.rest; d.stuck = null; d.may = !!r.agreed; others(d, r.other); if (r.why) { d.failed = { i: r.i, why: r.why }; d.at[r.i].failed = true; } }, undoing: (d, r) => { d.at[r.i].undo = r.turn; },
    undone: (d, r) => { const s = d.at[r.i], found = [...around(r.where), ...(r.left || [])], back = s.plan ? touches(d, s.plan).map((p) => [p, null, s.plan.from]) : []; const stood = s.s === 'stands', a = d.acts[r.i]; if (stood && a.kind === 'move' && !s.plan.far) { back.splice(0, back.length, ...(s.plan.letters ? [] : [[a.to, null, s.plan.from]]), [a.from, null, d.facts.length, undefined, a.to]); } if (s.plan) Object.assign(s.plan, { until: d.facts.length, stood }); d.facts.push(...(r.byHand ? [...back, ...found] : [...found, ...back])); Object.assign(s, { s: 'apart', more: r.more || null, answer: undefined }); if (stood) follow(d, r.i, true); d.stuck = null; }, stuck: (d, r) => { d.stuck = { i: r.i, why: r.why, way: r.way }; }, stopped: (d, r) => { d.phase = 'stopped'; d.end = r; }, stands: (d, r) => { d.phase = 'stands'; d.end = r; }, apart: (d, r) => { d.phase = 'apart'; d.end = r; },
    closing: (d, r) => { d.was = r.was; d.phase = 'closing'; }, closed: (d, r) => { d.phase = 'closed'; d.never = !!r.never; },
  };
  function note(d, r) { if (r.k === 'begin' || r.k === 'came') firmly(d); r.t = clock(); const f = path.join(d.dir, LOG); if (d.torn) { d.torn = false; press(f, '\n'); } press(f, JSON.stringify(r) + '\n'); MEANS[r.k](d, r); d.time = r.t; d.tell(d); }
  function open(id, tell1 = () => {}) {
    if (!id || path.basename(id) !== id || !there(path.join(data, id, 'deed.json'))) stop('There is no such deed.');
    const dir = path.join(data, id), r = W.read(path.join(dir, 'deed.json')), d = { ...r, id, dir, phase: 'new', at: r.acts.map(() => ({ s: '', turn: 0 })), spots: [], down: -1, failed: null, stuck: null, end: null, plans: [], other: [], spared: [], facts: [], base: null, map: null, may: false, tell: tell1, live: {} };
    let text = ''; try { text = fs.readFileSync(path.join(dir, LOG), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; } d.torn = !!text && !text.endsWith('\n'); for (const l of text.split('\n')) { let n; try { n = JSON.parse(l); } catch { continue; } if (n && MEANS[n.k]) { MEANS[n.k](d, n); d.time = n.t; } } return d;
  }
  /* A deed is taken in hand again. If only Deed was stopped the last time, its last line may stand in the memory of the computer and not yet on the disk. Before
     anything is built on it, it is pressed there; otherwise a power cut now could take the line and leave what followed from it. */
  function take(id, o) { const d = open(id, o && o.tell); press(path.join(d.dir, LOG), d.torn ? '\n' : ''); d.torn = false; for (const p of ways(d)) if (there(p)) press(p, ''); if (['on', 'back', 'stopped'].includes(d.phase)) strike(d); d.halt = o && o.halt; d.haltUndo = o && o.haltUndo; if (o && o.begun) o.begun(d); return d; }
  /* Of the act that was just about to begin, the way back may stand in the text for a person already and not in the log. It has not begun. So it is struck out there. */
  function strike(d) { const a = d.acts.find((x) => !['begun', 'stands'].includes(d.at[x.i].s)); if (a) for (const p of ways(d)) if (there(p)) press(p, `\n${a.n} is taken apart.\n`); }
  /* All deeds, and the folders of those whose notes cannot be read any more. One of them must not hide the others, nor be hidden. */
  function notes() { let names = []; try { names = fs.readdirSync(data).filter((n) => IS.test(n)); } catch (e) { if (e.code !== 'ENOENT') throw e; } const good = [], broken = []; for (const n of names) { if (!there(path.join(data, n, 'deed.json'))) { if (there(path.join(data, n, LOG))) broken.push(path.join(data, n)); continue; } try { good.push(open(n)); } catch (e) { if (!e.code && !(e instanceof SyntaxError) && !(e instanceof TypeError)) throw e; broken.push(path.join(data, n)); } } return { good: good.sort((a, b) => a.made - b.made), broken }; }
  const all = () => notes().good, unfinished = (d) => ['on', 'back', 'stopped', 'closing'].includes(d.phase);
  /* The deed that is meant. If several could be meant, nothing is guessed. */
  function find(name, some = () => true) { const l = all().filter((d) => d.phase !== 'new' && !d.never); if (name === undefined) return l.filter(some).at(-1) || stop(l.length ? 'There is no deed with which this can be done now.' : 'There is no such deed.'); const s = [(d) => d.id === name, (d) => key(d.name) === key(name), (d) => key(d.id).startsWith(key(name))].map((f) => l.filter(f)).find((x) => x.length) || stop(`There is no deed called ${name}.`), t = s.filter(some); if (t.length > 1) stop(`Several deeds are called so: ${and(t.map((d) => d.id))}. Say which one.`); return t[0] || s.at(-1); }

  /* ---- what is known of the world ------------------------------------------------------------------------------------------- */

  /* Everything at a place; the contents too, where that does not take long. Of a drive that is not there nothing is written down, or it would be taken for empty later. */
  async function listing(p) { const r = path.parse(p).root; if (!there(r)) stop(`The drive ${r} is not there now.`); const l = await W.list(p), f = (l || []).filter((e) => e.k === 'file'); return f.length && f.length <= 2000 && f.reduce((n, e) => n + Math.min(e.s, SMALL), 0) < 2e8 ? W.list(p, { hashed: SMALL }) : l; }
  const listings = async (l) => { const out = []; for (const p of l) out.push([p, await listing(p)]); return out; };
  /* What is known of the world, fact by fact, in the order in which it came about: how every place was before the deed began, what each act has brought, what a person has
     agreed to since, and, where an act was taken apart, that it is there as it was before this act: [place, null, from which fact on]. A thing that was moved back is there as it was at the other
     place, with all that has come into it: then that place stands last. */
  /* Where a thing was put back, the folders around it are there again too. */
  const raise = (k, p, is = () => true) => { const ups = []; let up = path.dirname(p); while (k.get(key(up))?.k !== 'folder' && path.dirname(up) !== up) { ups.push(up); up = path.dirname(up); } for (const u of ups) if ((k.has(key(u)) || k.get(key(up))?.k === 'folder') && is(u)) k.set(key(u), { at: u, k: 'folder' }); };
  /* Of a closed deed only its story stays (see tidy). How its places were before is not known any more then, and nothing that can still be asked about it needs that. */
  const first = (d) => (d.base ||= d.phase === 'closed' ? [] : [...W.read(path.join(d.dir, 'seen.json')), ...W.read(path.join(d.dir, 'was.json'))]), learn = (k, d, [p, l, from, , other = p]) => { const is = from === undefined ? l : part(before(d, from), other); fold([[p, is]], k); if (is && from !== undefined) raise(k, p); }, before = (d, n) => { const k = fold(first(d)); for (const f of d.facts.slice(0, n)) learn(k, d, f); return k; };
  /* what such a picture says of one place, as a list of its own */
  function part(k, p) { const top = k.get(key(p)); return top && top.k !== 'nothing' ? [...k.values()].filter((e) => within(e.at, p)).map(({ at, ...e }) => ({ ...e, p: path.relative(p, at).split(path.sep).join('/') })) : null; }
  function known(d) { const c = (d.map ||= { n: 0, k: fold(first(d)) }); while (c.n < d.facts.length) learn(c.k, d, d.facts[c.n++]); return c.k; }
  /* The places in the world that an act has to do with by its plan. */
  const touches = (d, plan) => [...new Set([...plan.shifts.flat().filter((p) => !own(d, p)), ...(plan.puts || []).map((p) => p.path)])];
  /* The act that is under way, forwards or backwards. */
  const inHand = (d) => (d.phase === 'back' ? d.acts.findLast((a) => a.i > d.down && ['begun', 'stands'].includes(d.at[a.i].s) && !stays(d, a)) : d.acts.find((a) => d.at[a.i].s === 'begun'));
  /* What should be there now. Of the act under way it can be seen for each of its passages if it has happened; so it is known for its places too, and for the folders around
     a place if they had to be made again. */
  function expected(d) {
    const a = inHand(d), s = a && d.at[a.i]; if (!s || !s.plan) return known(d); const k = new Map(known(d)), b = s.s === 'stands' && before(d, s.plan.from);
    if (a.kind === 'run') { if (b) for (const p of s.plan.puts.slice().reverse()) if (p.safe ? !there(p.safe) || there(p.out) || there(path.dirname(p.out) + GONE) : there(p.out)) { if (p.safe) raise(k, p.path, there); fold([[p.path, p.safe && !there(p.safe) ? part(b, p.path) : null]], k); } return k; } if (b) for (const p of touches(d, s.plan)) fold([[p, part(b, p)]], k);
    for (const x of happened(d, a, s)) { if (!own(d, x[0])) fold([[x[0], null]], k); if (!own(d, x[1])) fold([[x[1], b ? part(known(d), x[1]) : W.read(sheet(d, a, s.turn))]], k); } return k;
  }
  /* Only of a program that has begun, or its undoing, and is not known to have ended well, nobody can know how far it has come. */
  const everyRun = (d, a) => [spec(d, a, d.at[a.i].turn), ...Array.from({ length: d.at[a.i].undo || 0 }, (_, k) => spec(d, a, d.at[a.i].turn, k + 1))];            // the program, and each time its undoing was begun
  const midway = async (d, a) => { const s = a && a.kind === 'run' && d.at[a.i]; let some = false; if (s && s.plan) for (const x of everyRun(d, a).slice(s.s === 'begun' ? 0 : 1)) if (await began(x)) some = true; return some; };
  /* What a program has done itself, nobody can tell from what someone else did there. But after its end it does nothing any more. Its watcher gives a sign of life every few seconds; so the
     end is known well enough also where the watcher ended with it, because the power went off or someone signed out. What was written, brought or renamed there after that is the work
     of someone else, unless it is just what the deed knows of, or a folder that only holds a place of the deed: these Deed has touched itself. A folder that
     came to be while the program worked is the program's, also if someone has put something into it since. */
  const over = (d, a) => Math.max(...everyRun(d, a).filter((x) => there(x.begun)).map((x) => there(x.ended)?.m ?? there(x.begun).m + LIFE));
  async function later(d, a) {
    const end = over(d, a), start = Math.min(...everyRun(d, a).map((x) => there(x.begun)?.b ?? Infinity)), was = W.read(sheet(d, a, d.at[a.i].turn)), k = new Map([...(was ? fold([[a.folder, was]]) : []), ...known(d)]), out = new Map(), s = d.at[a.i]; for (const p of s.plan.puts || []) if (p.safe && !there(p.safe)) fold([[p.path, part(before(d, s.plan.from), p.path)]], k);                  // this Deed has put back already
    for (const [p, l] of [...(await listings(touched(d, a))), ...(await views(a))]) for (const e of l || []) { const at = e.p ? path.join(p, e.p) : p, t = there(at), x = k.get(key(at)); if (t && t.c > end && !(x && x.k === t.k && (t.k !== 'file' || (x.s === t.s && x.m === t.m))) && !(t.k === 'folder' && ((t.b >= start && t.b <= end) || [a.folder, ...d.alter].some((q) => within(q, at))))) out.set(key(at), { how: x ? 'changed' : 'come', path: at }); }
    return [...out.values()];
  }
  /* What is different in the world from what is known: the work of someone else. "deep": also contents whose size and time are as they were, after a power cut.
     "backwards": the deed goes back, or is about to. Then nothing is waited for any more. */
  async function strange(d, deep, backwards = d.phase === 'back') {
    const a = inHand(d), runs = await midway(d, a), k = expected(d), leave = runs ? [...reach(a), ...a.expects.map((e) => e.path).filter(Boolean)] : [], out = await W.differ(k, { leave, deep: deep && [...k.values()].filter((e) => e.h).length < 5000 }), way = d.stuck?.way; if (way && there(way) && !out.some((x) => x.path === way)) out.push({ how: 'come', path: way });                  // what stands in the way is asked about, also if it is known from before
    const comes = backwards ? [] : d.acts.filter((x) => d.at[x.i].s !== 'stands'), awaited = comes.filter((x) => x.kind === 'wait' && x.path && !comes.some((r) => r.kind === 'run' && r.expects.some((e) => e.path && within(e.path, x.path)))).map((x) => x.path);              // what a program of the deed itself shall bring is not awaited from anyone else
    return signed([...out, ...(runs ? await later(d, a) : [])].filter((x) => !(x.how === 'come' && awaited.some((p) => within(x.path, p)))));                                  // what is waited for may come
  }
  /* From now on this is how it is. What others did stays known as theirs, just as it is written down here; of a folder that they brought also what lies in it, for a part of it can go another way later. */
  async function learnt(d, other, more = {}) { const l = await listings(other.map((x) => x.path)), is = new Map(l.map(([p, e]) => [p, e && e[0]])), inner = l.filter(([p]) => other.some((x) => x.path === p && x.how === 'come')).flatMap(([p, e]) => (e || []).filter((y) => y.p && y.k === 'file').map((y) => ({ how: 'come', path: path.join(p, y.p), s: y.s, m: y.m, as: true }))).slice(0, MANY); note(d, { k: 'accept', ...more, now: [...(more.now || []), ...l], other: [...other.map((x) => { const e = is.get(x.path); return e ? { ...x, how: x.how === 'gone' ? 'come' : x.how, s: e.s, m: e.m } : x; }), ...inner] }); }
  /* A person has seen it and agrees. First the places of the act that is under way are written down, and then it is looked at once more what others did: while the question stood there, someone may have worked on. */
  async function accept(d) { const a = inHand(d), mine = a && d.at[a.i].plan ? touches(d, d.at[a.i].plan) : [], now = await listings(mine), other = await strange(d, true), hit = a && other.some((x) => [...mine, ...(a.kind === 'run' ? reach(a) : [])].some((p) => within(x.path, p) || within(p, x.path))); await learnt(d, other, hit ? { now, hand: a.i } : {}); }
  /* a free place for this in a folder of Deed's own */
  const free = (dir, p) => { let n = 1; while (there(path.join(dir, String(n)))) n++; fs.mkdirSync(path.join(dir, String(n)), { recursive: true }); return path.join(dir, String(n), path.basename(p)); };
  /* What someone has changed where a program is about to work, or its undoing, while a question waited or something else took its time. Afterwards nobody could tell it from the work of the program. */
  async function noticed(d, a, l = [...touched(d, a), ...where(a)]) { const other = signed(await midway(d, a) ? await later(d, a) : await W.differ(new Map([...expected(d)].filter(([, e]) => l.some((p) => within(e.at, p)))))); if (other.length) await learnt(d, other); }
  /* A copy that is kept aside, with the rights of the first one: nobody shall read it here who may not read it there. */
  async function second(from, to, home, tell) { if (hands.rights) await hands.rights.like(path.dirname(to), path.dirname(from), home); const l = await W.copy(from, to, tell); if (hands.rights) await hands.rights.same(from, to, l.filter((e) => e.k !== 'link').map((e) => [e.p, e.k === 'folder'])); }
  /* Is this copy still what stands at its place? */
  const alike = async (at, p) => !(await W.differ(fold([[p, await W.list(at)]]))).length;
  /* A program may write over what someone else has done where it works, or delete it, and so may the undoing that the deed names. So a copy of that is laid aside before.
     Not of what the deed itself has put back in its place in the meantime, or a program has made there, and not twice of the same. */
  async function spare(d, a) {
    const area = [...touched(d, a), ...reach(a)], turn = d.at[a.i].turn, home = d.spots.length ? keepOf(d, dirFor(d, a.folder)) : d.dir, b = path.join(d.spots.length ? box(d, a, a.folder, turn) : path.join(d.dir, a.n + ' kept'), 'spared');
    for (const x of d.other) { const t = x.how === 'gone' ? null : there(x.path), is = (y) => !!y && (t.k === 'file' ? y.s === t.s && y.m === t.m : y.s === undefined && y.k !== 'nothing'); if (!t || !area.some((p) => within(x.path, p) || within(p, x.path)) || (!is(x) && (is(known(d).get(key(x.path))) || t.c <= over(d, a)))) continue; let has = d.other.some((y) => y !== x && y.how !== 'gone' && key(y.path) !== key(x.path) && within(x.path, y.path) && there(y.path)?.k === 'folder'); for (const y of has ? [] : d.spared) has ||= y.path === x.path && !!there(y.at) && (await alike(y.at, x.path)); if (has) continue; const at = free(b, x.path); await second(x.path, at, home); note(d, { k: 'spared', i: a.i, path: x.path, at, s: t.s, m: t.m }); }
  }
  /* An act still to come was looked at before the deed began, perhaps long ago, and so was a program that undoes one. If someone has worked in its places since, or in a file that its line names, or if
     another file of the same name would run now than the one that was shown, a person is asked before. "undo": it is about the program that undoes this act. */
  async function familiar(d, a, undo) {
    const p = undo ? a.undo : a, here = undo ? p.names || [] : a.kind === 'wait' ? [] : [...places(a), ...(a.kind === 'run' ? [...a.expects.map((e) => e.path).filter(Boolean), ...files(a)] : [])]; near(d, ...here);
    const look = async () => signed(await W.differ(new Map([...known(d)].filter(([, e]) => here.some((q) => within(e.at, q)))))).filter((x) => !(undo && d.may && d.other.some((y) => y.path === x.path && y.s === x.s && y.m === x.m))), other = here.length ? await look() : [];                  // on the way back what a person has agreed to is not asked about twice
    const now = p.exe && hands.which && hands.which(p.command, p.folder), moved = now && now.path && key(now.path) !== key(p.exe); if (!other.length && !moved) return;
    const why1 = [...(other.length ? [`someone has worked there: ${told(other)}`] : []), ...(moved ? [`another file runs than you were shown: ${now.path}`] : [])].join(', and '), yes = await hands.ask({ sort: 'strange', id: d.id, n: a.n, text: `${undo ? `Act ${a.n} is undone next by a program: ${p.command}` : `Act ${a.n} comes next: ${a.words}`}. Since you looked at this deed, ${why1}. Shall it be done all the same?`, yes: 'Do it all the same', no: undo ? 'Not now' : 'No, take it apart' }, undo ? d.haltUndo : d.halt);
    if (!undo && d.halt?.aborted) stop('You stopped it.'); if (!yes) stop(`Since you looked at this deed, ${why1}.${yes === null ? ' Nobody was there to ask.' : ' You said no.'}`); if (moved) p.exe = now.path; const more = other.length ? await look() : []; if (more.length) await learnt(d, more);                  // as it is now: while the question stood there, someone may have worked on
  }

  /* ---- imagine --------------------------------------------------------------------------------------------------------------- */

  const load = (p) => decode(fs.readFileSync(p));
  function see(source, { stale } = {}) { const D = understand(source.text, { file: source.file || null, load, now: source.now || clock() }); return imagine(D, W, { stale, which: hands.which, room: (p) => W.free(p), guard: [...guard, [data, 'what Deed has written down']], start, own: [data, ...mine], count: there(path.join(data, 'count'))?.s || 0, others: all().filter((d) => ['stands', 'apart', 'stopped'].includes(d.phase)).map((d) => ({ name: d.name, keeps: dirs(d).map((x) => keepOf(d, x)), alter: d.phase === 'apart' ? [] : [...d.alter, ...d.acts.flatMap((a) => (a.kind === 'run' ? reach(a) : []))] })) }); }

  /* ---- begin ------------------------------------------------------------------------------------------------------------------ */

  /* Everything that is known before is written down, and it is just what was looked at a moment ago. In the world nothing has changed after this but that Deed's own folder is there. In it lies
     a word for git, that all this is not to be taken into a history, nor cleared away as something that nobody needs. */
  async function begin(source, { seen, tell: tell1, anyway } = {}) {
    const { good, broken } = notes(), waits = good.find(unfinished); if (broken.length) stop(`The notes of an earlier deed cannot be read: ${broken[0]}. Its way back stands in "${WAY}" in the folder ${KEEP} beside its places. When you have seen to it, move these notes away; then a new deed can begin.`); if (waits) stop(`The deed "${waits.name}" is not at its end. Go on with it, take it apart or close it first.`);
    const OTHER = 'The deed or the world has changed since you looked at it. Look at it again.', I = await see(source); if (!I.ok && !anyway) stop('This deed cannot be carried out as it is.'); if (seen !== undefined && seen !== I.seal) stop(OTHER);
    const read = await listings(I.reads), was = await listings(I.alter); for (const [l, all] of [[was, I.ok], [read, false]]) for (const e of fold(l).values()) { const f = I.facts.get(key(e.at)); if (f === undefined ? all && e.k !== 'nothing' : !f !== (e.k === 'nothing') || (f && (f[0] !== e.k || f[1] !== e.s || f[2] !== e.m))) stop(OTHER); }
    const t = new Date(clock()), two = (n) => String(n).padStart(2, '0'), id = `${[...I.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '')].slice(0, 40).join('') || 'deed'}-${t.getFullYear()}${two(t.getMonth() + 1)}${two(t.getDate())}-${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}-${crypto.randomBytes(2).toString('hex')}`, dir = path.join(data, id);
    fs.mkdirSync(dir, { recursive: true }); press(path.join(data, 'count'), '.'); W.keep(path.join(dir, 'was.json'), was); W.keep(path.join(dir, 'seen.json'), read); W.keep(path.join(dir, 'foretold.json'), I.foretold);
    W.keep(path.join(dir, 'deed.json'), { name: I.name, file: I.file, texts: I.texts, seal: I.seal, where: I.base, acts: I.acts, says: I.steps.map(({ brief, does, back, way, notes: n, change: c, text, expects, command, folder, undo: u }) => ({ brief, does, back, way, notes: n, change: c, text, expects, command, folder, undo: u })), alter: I.alter, places: I.keeping, made: clock() }); press(path.join(dir, LOG), '\n');                          // now it is sure that the deed is written down; only then may something of it appear on another drive
    const d = open(id, tell1), good1 = new Map(); let last;
    try { for (const [p, tries, theirs] of I.keeping) { if (theirs && [data, ...dirs(d)].some((x) => W.drive(x) === W.drive(tries[0]))) continue; const x = tries.find((y) => { if (!good1.has(y)) { try { fs.mkdirSync(keepOf(d, y), { recursive: true }); W.lay(path.join(keepOf(d, y), '.gitignore'), Buffer.from('*\n')); good1.set(y, true); } catch (e) { if (!e.code) throw e; good1.set(y, false); last = e; } } return good1.get(y); }); if (!x && theirs) continue; if (!x) stop(`Deed needs a place to keep things aside, and may not make it. ${why(last)} Nothing was done.`); d.spots.push([p, x]); } } catch (e) { await sweep(); throw e; }
    tell(d, `The way back of "${I.name}", begun on ${WHEN.format(t)}\n\nDeed goes this way by itself. If it cannot help you any more, you can go it by hand, once. Begin at the bottom and go up,\nline by line, and strike out each line that you have done. Leave a line out if nothing is at its first place, if something\nis at its second place already, or if its second place lies in a folder of ${KEEP} that is not there: then it has not happened.\nIf another folder is gone to which something shall come back, make it again first. "rename" only changes letters of a name,\nlarge or small; it is done if the first name stands there with just these letters. Where it says that an act is taken\napart, leave out what stands above about this act.\n`);
    note(d, { k: 'begin', spots: d.spots }); return d;
  }


  /* ---- the acts --------------------------------------------------------------------------------------------------------------------- */

  const dirFor = (d, p) => (d.spots.find(([q]) => key(q) === key(p)) || d.spots[0])[1], box = (d, a, p, turn) => path.join(keepOf(d, dirFor(d, p)), a.n + (turn > 1 ? `-${turn}` : ''));
  const mark = (d) => `${path.sep}${KEEP}${path.sep}${d.id}${path.sep}`, own = (d, p) => p.includes(mark(d)), sheet = (d, a, turn) => path.join(d.dir, `${a.n}${turn > 1 ? `-${turn}` : ''}.json`);
  /* A new thing is laid in "making", and only when it is whole the folder is called "new". So what lies in "new" is always whole. Before anything is laid there, the folder
     gets the rights of the place for which it is meant. */
  const laying = (d, a, p, turn, make, also) => async () => { const b = box(d, a, p, turn), m = path.join(b, 'making'); if (also) fs.mkdirSync(also, { recursive: true }); fs.mkdirSync(m, { recursive: true }); if (hands.rights) await hands.rights.like(m, path.dirname(p), keepOf(d, dirFor(d, p))); once(sheet(d, a, turn), await make(m)); await move(m, path.join(b, 'new')); };
  function space(p, over) { const up = path.dirname(p), t = there(p); if (there(up)?.k !== 'folder') stop(`The folder ${up} is not there.`); if (t && !over) stop(`There is a ${t.k} at ${p} already.`); if (t && W.leads(p)) stop(`${p} is a link that leads somewhere else.`); return t; }
  function thing(p) { const t = there(p); if (!t) stop(`There is nothing at ${p}.`); if (W.leads(p)) stop(`${p} is a link that leads somewhere else.`); if (t.k !== 'file' && t.k !== 'folder') stop(`${p} is neither a file nor a folder.`); return t; }
  const apart = (a, b) => { if (within(a, b) || within(b, a)) stop('One of the two places lies inside the other.'); };
  /* Each act looks at the world as it is now and says which passages it needs. "lay" gets ready what is new. Up to then nothing has
     happened. If it is not possible, it says why, and nothing has happened either. */
  const PLAN = {
    async folder(d, a, turn) {
      const t = there(a.path); if (t && t.k !== 'folder') stop(`There is a ${t.k} at ${a.path} already.`); if (t) return { shifts: [] }; let top = a.path; while (!there(path.dirname(top))) { top = path.dirname(top); if (path.dirname(top) === top) stop(`There is no drive ${top}`); } space(top); const up = path.dirname(top);
      return { shifts: [[path.join(box(d, a, a.path, turn), 'new', path.basename(top)), top]], lay: async () => { const b = box(d, a, a.path, turn), m = path.join(b, 'making'); fs.mkdirSync(m, { recursive: true }); if (hands.rights) await hands.rights.like(m, up, keepOf(d, dirFor(d, a.path))); fs.mkdirSync(path.join(m, path.relative(up, a.path)), { recursive: true }); once(sheet(d, a, turn), await W.list(path.join(m, path.basename(top)))); await move(m, path.join(b, 'new')); } };
    },
    async file(d, a, turn) { space(a.path); const name = path.basename(a.path); return { shifts: [[path.join(box(d, a, a.path, turn), 'new', name), a.path]], lay: laying(d, a, a.path, turn, async (m) => { W.lay(path.join(m, name), Buffer.from(a.text)); return W.list(path.join(m, name), { hashed: Infinity }); }) }; },
    async copy(d, a, turn) {
      thing(a.from); apart(a.from, a.to); const t = space(a.to, a.over), b = box(d, a, a.to, turn), name = path.basename(a.to), was = path.join(b, 'was');
      return { shifts: [...(t ? [[a.to, path.join(was, name)]] : []), [path.join(b, 'new', name), a.to]], lay: laying(d, a, a.to, turn, (m) => W.copy(a.from, path.join(m, name), (n) => progress(d, a, n)), t && was) };
    },
    async move(d, a, turn) {
      thing(a.from); if (key(a.from) === key(a.to) && W.mark(a.to) === W.mark(a.from)) return a.from === a.to ? stop('Both places are the same.') : { shifts: [[a.from, a.to]], letters: true, lay: async () => once(sheet(d, a, turn), await W.list(a.from)) };
      if (key(a.from) !== key(a.to)) apart(a.from, a.to); const t = space(a.to, a.over), b = box(d, a, a.to, turn), name = path.basename(a.to), was = path.join(b, 'was'), away = t ? [[a.to, path.join(was, name)]] : [];
      if (W.drive(a.from) === W.drive(path.dirname(a.to))) return { shifts: [...away, [a.from, a.to]], mark: W.mark(a.from), lay: async () => { if (t) fs.mkdirSync(was, { recursive: true }); once(sheet(d, a, turn), await W.list(a.from)); } };
      const c = path.join(box(d, a, a.from, turn), 'was'); return { shifts: [...away, [path.join(b, 'new', name), a.to], [a.from, path.join(c, path.basename(a.from))]], far: path.join(c, path.basename(a.from)), lay: laying(d, a, a.to, turn, async (m) => { fs.mkdirSync(c, { recursive: true }); return W.copy(a.from, path.join(m, name), (n) => progress(d, a, n)); }, t && was) };        // to another drive: a copy goes there, and the old one is kept
    },
    async remove(d, a, turn) { thing(a.path); const was = path.join(box(d, a, a.path, turn), 'was'); return { shifts: [[a.path, path.join(was, path.basename(a.path))]], lay: async () => fs.mkdirSync(was, { recursive: true }) }; },
    async change(d, a, turn) {
      if (thing(a.path).k !== 'file') stop(`${a.path} is not a file.`); const old = fs.readFileSync(a.path), c = change(old, a.old, a.text), b = box(d, a, a.path, turn), name = path.basename(a.path), was = path.join(b, 'was'); if (a.old === a.text) stop('Both texts are the same.'); if (c.times < 0) stop(`${a.path} is written in an old way that has no letters for this text.`); if (c.times !== 1) stop(c.times ? `The text stands in ${a.path} ${c.times} times. It has to stand there exactly once.` : `The text does not stand in ${a.path}.`);
      return { shifts: [[a.path, path.join(was, name)], [path.join(b, 'new', name), a.path]], base: crypto.createHash('sha256').update(old).digest('base64url'), lay: laying(d, a, a.path, turn, async (m) => {
        const p = path.join(m, name); await fs.promises.copyFile(a.path, p); const { mode } = fs.lstatSync(p), fixed = !(mode & 0o200); if (fixed) fs.chmodSync(p, mode | 0o200);                     // a copy that is then written anew keeps what else Windows knows of the file
        const h = fs.openSync(p, 'r+'); try { fs.ftruncateSync(h, 0); for (let n = 0; n < c.bytes.length;) n += fs.writeSync(h, c.bytes, n); fs.fsyncSync(h); } finally { fs.closeSync(h); } if (fixed) fs.chmodSync(p, mode); if (hands.rights) await hands.rights.same(a.path, p); return W.list(p, { hashed: Infinity });
      }, was) };
    },
    async run(d, a, turn) {
      if (there(a.folder)?.k !== 'folder') stop(`The folder ${a.folder} is not there.`); const puts = outer(a.puts || []).map((p, k) => { const b = path.join(box(d, a, p, turn), String(k + 1)), t = there(p); if (t) thing(p); return { path: p, safe: t ? path.join(b, 'safe', path.basename(p)) : null, out: path.join(b, 'out', path.basename(p)), b }; });
      return { shifts: [], puts, lay: async () => {
        for (const q of puts) { if (q.safe) { const m = path.join(q.b, 'making'), name = path.basename(q.path); fs.mkdirSync(m, { recursive: true }); await second(q.path, path.join(m, name), keepOf(d, dirFor(d, q.path)), (n) => progress(d, a, n)); await move(m, path.dirname(q.safe)); } fs.mkdirSync(path.dirname(q.out), { recursive: true }); }
        once(sheet(d, a, turn), await glance(a.folder));
      } };
    },
    async wait() { return { shifts: [] }; }, async ask() { return { shifts: [] }; }, async end() { return { shifts: [] }; },
    async do(d, a) { for (const e of a.needs) { const w = meets(e, W.see); if (w) stop(`It needs something that is missing. ${w}`); } return { shifts: [] }; },
  };
  const progress = (d, a, n) => { d.live = { i: a.i, n }; d.tell(d); if (d.halt?.aborted) stop('You stopped it.'); };

  /* Can this place be looked at now? Of a stick that was pulled out Windows says only that nothing is there. That must never be read as "it has not happened". */
  function near(d, ...l) { for (const p of l) { const r = path.parse(p).root; if (!there(r)) stop(`The drive ${r} is not there now. Connect it again.`); if (own(d, p)) { const k = keepIn(d, p); if (!there(k)) stop(`What Deed keeps aside cannot be found: ${k}`); } } }
  /* Has this passage happened? The world is asked. Into "was" only this passage could have brought something. "new" is there only when
     everything was laid ready in it, so if the thing is no longer in it, it has gone its way. Otherwise a thing is known by its number on the disk. */
  function passed(d, [a, b], plan) {
    near(d, a, b); if (own(d, b)) return !!there(b); if (own(d, a)) return !!there(path.dirname(a)) && !there(a); if (plan.letters) return W.spelled(b) === path.basename(b);
    const x = W.mark(a), y = W.mark(b); return plan.mark && (x === plan.mark) !== (y === plan.mark) ? y === plan.mark : !x && !!y;
  }
  /* Those of its passages that have happened. As long as it is not written down what was laid ready, none has. And they happen one after the other: where one has not
     happened, none after it has. */
  const happened = (d, a, s, l = s.plan.shifts) => { if (a.kind !== 'remove' && l.length && !there(sheet(d, a, s.turn))) return []; const n = l.findIndex((x) => !passed(d, x, s.plan)); return n < 0 ? l.slice() : l.slice(0, n); };
  const q = (p) => `"${p}"`;
  /* The same for a person: which things to put back where, if Deed is gone. It is read from the bottom to the top. */
  function wayBack(d, a, plan) {
    const l = [...plan.shifts.map(([x, y]) => `${plan.letters ? 'rename' : 'move'} ${q(y)} to ${q(x)}`), ...(plan.puts || []).flatMap((p) => [...(p.safe ? [`move ${q(p.safe)} to ${q(p.path)}`] : []), `move ${q(p.path)} to ${q(p.out)}`]), ...(a.way === 'run' ? [`run ${a.undo.command} in ${q(a.undo.folder)}`] : a.way === 'never' ? [`This cannot be taken back, because ${a.because}.`] : [])];
    if (l.length) tell(d, `\n${a.n}. ${a.kind === 'file' ? `make file ${q(a.path)}` : a.kind === 'change' ? `change in ${q(a.path)}` : a.words}\n${l.map((x) => `   ${x}\n`).join('')}`);                       // without the text: it may be meant for a folder that is locked for others, and this lies outside of it
  }
  const undone = (d, a) => { const l = [...drives(d).values()]; if (l.length > 1) firmly(d, l.map((k) => path.join(k, 'pressed'))); tell(d, `\n${a.n} is taken apart.\n`); };                // it may not stand on one drive that something is undone while the other could still forget it

  /* The passages, one after the other. Each drive forgets for itself. So where the next one is on another drive, the last one is pressed before; otherwise it could be
     forgotten, and the next one not. */
  async function pass(d, l, n = 0) { for (let i = n; i < l.length; i++) { if (i) settle(d, l[i - 1], l[i]); await move(...l[i]); } }
  const keepIn = (d, p) => p.slice(0, p.indexOf(mark(d)) + mark(d).length - 1);
  function settle(d, last, next) { const [a, b] = [last, next].map((s) => s.find((p) => own(d, p))); if (a && b && W.drive(keepIn(d, a)) !== W.drive(keepIn(d, b))) firmly(d, [path.join(keepIn(d, a), 'pressed')]); }
  /* One act from its beginning to its end. */
  async function perform(d, a) {
    await familiar(d, a); const turn = d.at[a.i].turn + 1, { lay, ...plan } = await PLAN[a.kind](d, a, turn); wayBack(d, a, plan); note(d, { k: 'plan', i: a.i, turn, ...plan });
    if (lay) await lay(); if (a.kind === 'move') await noticed(d, a, [a.from]); let result;                  // what someone did there a moment ago goes along, and stays known as theirs
    if (a.kind === 'run') result = await started(d, a); else if (a.kind === 'wait') await waited(d, a); else if (a.kind === 'ask') await asked(d, a); else await pass(d, plan.shifts);
    await came(d, a, result);
  }
  /* What really came is held against what was expected. That a program says it went well is one sign among others. */
  async function came(d, a, result, deep) {                                  // deep: it was under way when everything stopped
    const { plan, turn } = d.at[a.i], now = [], entries = plan.shifts.length && a.kind !== 'remove' ? W.read(sheet(d, a, turn)) : null, target = plan.shifts.filter(([, y]) => !own(d, y)).at(-1)?.[1];
    for (const [x, y] of plan.shifts) if (!passed(d, [x, y], plan)) stop(`${x} did not come to ${y}.`); for (const [x] of plan.shifts) if (!own(d, x) && !(target && key(x) === key(target))) now.push([x, null]);
    let other = []; if (target) { const l = d.at[a.i].agreed ? await listing(target) : entries; other = signed(await W.differ(fold([[target, entries]]), { deep })); if (other.length && !d.at[a.i].agreed) stop(`It did not come as it should. ${other[0].path} is different.`); now.push([target, l]); }
    if (plan.base && (await W.hash(plan.shifts[0][1])) !== plan.base) stop(`${a.path} was changed by someone else in the same moment.`);
    if (plan.far) { const other = await W.differ(fold([[plan.far, entries.map((e) => (e.o ? { ...e, m: e.o } : e))]])); if (other.length) stop(`Someone has worked in ${a.from} while it was copied.`); }                                       // the old one must be what the copy was made of
    if (result) { if (result.why) stop(`The program could not be started. ${result.why}`); if (result.stopped) stop('You stopped it.'); if (result.late) stop(`It had not ended after ${a.limit.words} and was stopped.`); const code = a.expects.find((e) => e.what === 'ends')?.code ?? 0; if (result.code !== code) stop(`It ended with ${result.code}${code ? ` and not with ${code}` : ', and so says itself that it failed'}.`); }
    for (const e of a.expects) { if (e.what === 'ends') continue; const w = e.what === 'says' ? (says(d, a, e.text) ? null : `It did not say: ${e.text}`) : meets(e, W.see); if (w) stop(`What was expected did not come. ${w}`); }
    let what = null, seen; if (a.kind === 'wait' && a.path) { const e = known(d).get(key(a.path)); now.push([a.path, await listing(a.path)]); await noticed(d, a, [a.path]); if (a.outside && (!e || e.k === 'nothing')) other = signed([{ how: 'come', path: a.path, as: true }]); }                  // what was not there when the deed was looked at, and no act has brought, has come from someone
     if (a.kind === 'run') { if (hands.rights) hands.rights.forget(); now.push(...(await listings([...new Set([...touched(d, a), ...d.acts.flatMap(files)])]))); seen = await views(a); if (deep) await noticed(d, a); what = did(W.read(sheet(d, a, turn)), seen.find(([p]) => p === a.folder)?.[1]); } note(d, { k: 'came', i: a.i, now, ...(other.length ? { other } : {}), ...(seen ? { where: seen } : {}), ...(what ? { did: what } : {}), ...(result ? { code: result.code } : {}) });
  }
  /* What is there where a program runs, before and after it. So it is seen what it did, whatever it says of itself, and whatever the deed says of it. */
  const glance = (p) => W.list(p, { most: 5000 }), where = (a) => [...new Set([a.folder, ...(a.undo ? [a.undo.folder] : [])])], views = async (a) => { const out = []; for (const p of where(a)) { const l = await glance(p); if (l) out.push([p, l]); } return out; };
  function did(before, now) { if (!before || !now) return null; const b = new Map(before.map((e) => [key(e.p), e])), n = new Map(now.map((e) => [key(e.p), e])), some = (l) => l.map((e) => e.p).slice(0, 60); return { come: some(now.filter((e) => !b.has(key(e.p)))), gone: some(before.filter((e) => !n.has(key(e.p)))), changed: some(now.filter((e) => { const x = b.get(key(e.p)); return x && (x.k !== e.k || x.s !== e.s || x.m !== e.m); })) }; }
  /* After a program everything in its reach is looked at anew: all that is known there, what can be put back, what was expected; and the files that the lines of later programs name, which it may have made. */
  function touched(d, a) { const roots = [...first(d), ...d.facts].filter((f) => !f[3]).map(([p]) => p), area = reach(a), l = [...roots.filter((p) => area.some((x) => within(p, x) || within(x, p))), ...(a.puts || []), ...a.expects.filter((e) => e.path).map((e) => e.path)]; return [...new Map(l.filter((p) => !l.some((x) => key(x) !== key(p) && within(p, x))).map((p) => [key(p), p])).values()]; }

  /* ---- programs, waiting, asking -------------------------------------------------------------------------------------------------- */

  const spec = (d, a, turn, undo) => { const f = path.join(d.dir, `${a.n}${turn > 1 ? `-${turn}` : ''}${undo ? ` undo${undo > 1 ? `-${undo}` : ''}` : ''}`), w = undo ? a.undo : a; return { command: w.command, folder: w.folder, limit: !undo && a.limit ? a.limit.seconds : 0, told: f + ' told', ready: f + ' ready', begun: f + ' begun', never: f + ' never', ended: f + ' ended', said: f + ' said.txt', before: undo ? f + ' before' : sheet(d, a, turn), firm: touched(d, a), pressed: abroad(d) }; };
  /* What the program said; of very much, the last part. */
  function said(d, a, most = 5e7) { const f = spec(d, a, d.at[a.i].turn).said, t = there(f); if (!t) return Buffer.alloc(0); if (t.s <= most) return fs.readFileSync(f); const b = Buffer.alloc(most), h = fs.openSync(f, 'r'); try { return b.subarray(0, fs.readSync(h, b, 0, most, t.s - most)); } finally { fs.closeSync(h); } }
  const says = (d, a, text) => { const b = said(d, a); return has(b, text) || spoken(b).includes(text); };
  async function started(d, a) { await familiar(d, a); if (d.halt?.aborted) stop('You stopped it.'); const s = spec(d, a, d.at[a.i].turn); await noticed(d, a); await spare(d, a); firmly(d); W.lay(s.ready, Buffer.from('ready')); const r = await hands.run(s, { signal: d.halt }); return r || stop('Nobody can tell how this program ended.'); }
  /* What became of a program that was started before? "never": it has not begun, and from now on it cannot. null: nobody can tell. */
  async function ended(s, end, signal) { if (!(await began(s))) return 'never'; await hands.wait(s, end, signal); return there(s.ended) ? W.read(s.ended) : null; }
  /* Has it begun? If not, it is settled by this that it does not begin any more. */
  async function began(s) { if (there(s.begun)) return true; if (!there(s.ready)) return !!there(s.begun); try { await move(s.ready, s.never); return false; } catch (e) { if (there(s.ready) || !there(s.begun)) throw e; return true; } }
  async function waited(d, a) { const end = clock() + a.limit.seconds * 1000; let last = null; for (;;) { if (d.halt?.aborted) stop('You stopped it.'); if (a.what === 'address') { last = await hands.answers(a.address); if (!last) return; } else { const t = W.see(a.path); if (t && t.k === a.what) return; last = t ? `There is a ${t.k} at ${a.path}.` : `There is still nothing at ${a.path}.`; } if (clock() >= end) stop(`${a.limit.words} have passed. ${last}`); await W.pause(250); } }
  async function asked(d, a) { if (d.at[a.i].answer === undefined) { const yes = await hands.ask({ sort: 'ask', id: d.id, n: a.n, text: a.question, yes: 'Yes, go on', no: 'No, take it apart' }, d.halt); if (d.halt?.aborted) stop('You stopped it.'); if (yes === null) stop('Nobody was there to answer.'); note(d, { k: 'answer', i: a.i, yes }); } if (!d.at[a.i].answer) stop('You said no.'); }

  /* ---- forward -------------------------------------------------------------------------------------------------------------------------- */

  async function forward(d) {
    for (const a of d.acts) { const s = d.at[a.i]; if (s.s === 'stands') continue; d.live = {}; try { if (d.halt?.aborted) stop('You stopped it.'); if (s.s === 'begun' && !s.failed) await resume(d, a, s); else await perform(d, a); } catch (e) { if (e instanceof Later) return d; return failed(d, a.i, e); } }
    const c = await compare(W, W.read(path.join(d.dir, 'foretold.json'))); note(d, { k: 'stands', places: c.places, open: c.open, other: c.other.slice(0, 20), running: await running(d) }); return d;
  }
  /* The one act that was under way when everything stopped. The world says how far it had come. */
  async function resume(d, a, s) {
    if (a.kind === 'run') {
      const r = await ended(spec(d, a, s.turn), false, d.halt); if (r === 'never') return perform(d, a); if (r && !(r.loose && a.way !== 'never')) return came(d, a, r, true);
      if (a.way === 'never') { const yes = await hands.ask({ sort: 'happened', id: d.id, n: a.n, text: `Act ${a.n} was running when everything stopped: ${a.command}. It cannot be taken back, and from here nobody can tell if it was finished. Please look for yourself. Has it happened?`, yes: 'It has happened, go on', no: 'It has not happened, do it again' }, d.halt); if (yes === null) throw new Later(); if (!yes) return perform(d, a); note(d, { k: 'seen', i: a.i }); return came(d, a, null); }
      const l = await undo(d, a, s); undone(d, a); note(d, { k: 'undone', i: a.i, ...l }); return perform(d, a);
    }
    const n = happened(d, a, s).length; if (!n) return perform(d, a); await pass(d, s.plan.shifts, n); return came(d, a, null, true);
  }

  /* ---- the way back ------------------------------------------------------------------------------------------------------------------------ */

  const ran = (d, i) => !!there(spec(d, d.acts[i], d.at[i].turn).begun), stays = (d, a) => d.rest && a.way === 'never' && (d.at[a.i].s === 'stands' || (d.at[a.i].s === 'begun' && ran(d, a.i)));
  /* The last act that has happened, or may have, and cannot be taken back. */
  const pivot = (d) => { for (let i = d.acts.length - 1; i >= 0; i--) if (d.acts[i].way === 'never' && (d.at[i].s === 'stands' || (d.at[i].s === 'begun' && ran(d, i)))) return i; return -1; };
  /* That an act failed and that the way back begins is one record, so that nothing can come between. What others have done in the places is written down with it. */
  async function failed(d, i, e) { let other = []; try { other = await strange(d, false, true); } catch (x) { if (!x.code && x.name !== 'Error') throw x; } note(d, { k: 'turn', down: pivot(d), i, why: why(e), ...(other.length ? { other } : {}), ...(d.may ? { agreed: true } : {}) }); strike(d); return takeApart(d); }
  async function takeApart(d) {
    for (let i = d.acts.length - 1; i > d.down; i--) {
      const a = d.acts[i], s = d.at[i]; if (!['begun', 'stands'].includes(s.s) || stays(d, a)) continue; d.live = { i };
      /* more: what was taken away beyond what this act had put there; of a program, what it has left behind. */
      try { const l = await undo(d, a, s), run = a.kind === 'run', more = run ? await behind(d, a) : l; undone(d, a); note(d, { k: 'undone', i, ...(more.length ? { more: more.slice(0, MANY) } : {}), ...(run ? l : {}) }); } catch (e) { note(d, { k: 'stuck', i, why: why(e), ...(e.way ? { way: e.way } : {}) }); return d; }
    }
    if (d.down >= 0) { note(d, { k: 'stopped', at: d.down }); return d; }
    const other = await W.differ(fold(W.read(path.join(d.dir, 'was.json')))); note(d, { k: 'apart', other: other.slice(0, 20), stays: d.acts.filter((a) => a.way === 'never' && ['begun', 'stands'].includes(d.at[a.i].s)).map((a) => a.i), running: await running(d) }); return d;
  }
  /* What a program leaves behind, or its undoing, is known only by looking. */
  const leaves = async (d, a) => ({ left: await listings(touched(d, a)), where: await views(a) });
  /* Where it ran, what is not as it was before it began? What others have done there is theirs, and what a later program has left was said there. */
  async function behind(d, a) { const x = ran(d, a.i) && did(W.read(sheet(d, a, d.at[a.i].turn)), await glance(a.folder)); return x ? [...x.come, ...x.changed, ...x.gone].map((p) => path.join(a.folder, p)).filter((p) => ![...d.other, ...d.at.flatMap((s) => (s.more || []).map((q1) => ({ path: q1 })))].some((y) => within(p, y.path))) : []; }
  /* The passages of an act from the last to the first. What the deed did not put there itself goes along and is kept: nothing is lost. */
  async function undo(d, a, s) {
    if (a.kind === 'run') return undoProgram(d, a, s); const l = s.plan.shifts, to = s.plan.mark && s.s === 'stands' && !s.marked && happened(d, a, s, l.slice(0, -1)).length === l.length - 1 && l.at(-1)[1], number = to && W.mark(to); if (number) note(d, { k: 'marked', i: a.i, mark: number });                   // it can be another thing by now, for example a copy that was put back
    const go = happened(d, a, s), target = go.filter(([x, y]) => own(d, x) && !own(d, y)).at(-1)?.[1]; let more = [];                  // only what goes into Deed's folder is taken away; a thing that is moved back is where it was
    if (target && there(target) && there(sheet(d, a, s.turn))) more = (await W.differ(fold([[target, W.read(sheet(d, a, s.turn))]]))).filter((x) => x.how !== 'gone').map((x) => x.path);
    let last = null; for (const [x, y] of go.reverse()) { if (own(d, x) && !there(y)) continue; if (last) settle(d, last, [x, y]); if (!own(d, x) && !s.plan.letters) await clears(d, a, x, s.turn); await move(y, x); last = [x, y]; } return more;                  // what the deed made and is not there any more needs no taking away
  }
  /* Something stands where a thing has to come back to. Someone has put it there. It is not replaced: if a person has agreed, it is laid aside and named, otherwise the way back waits. */
  async function clears(d, a, p, turn) { if (!there(p)) return; if (!d.may) throw Object.assign(new Error(`Something is in the way at ${p}.`), { way: p }); const at = free(path.join(box(d, a, p, turn), 'aside'), p); note(d, { k: 'spared', i: a.i, path: p, at, moved: true }); await move(p, at); }
  async function undoProgram(d, a, s) {
    const r = await ended(spec(d, a, s.turn), true), u1 = s.undo ? await ended(spec(d, a, s.turn, s.undo), false, d.haltUndo) : null, runs = a.way === 'run' && r !== 'never' && !(u1 && u1.code === 0); if (runs) await familiar(d, a, true); const l = await leaves(d, a); await noticed(d, a);                  // first the list, then the look at what others did: so nothing they do in between is taken for known
    if (a.way === 'put' && r !== 'never') for (const p of s.plan.puts.slice().reverse()) { near(d, p.path, p.out); if (p.safe && !there(p.safe)) continue; if (there(p.path) && there(p.out)) await clears(d, a, p.path, s.turn); if (there(p.path)) await move(p.path, p.out); else if (p.safe && there(path.dirname(p.out)) && !there(p.out)) await move(path.dirname(p.out), path.dirname(p.out) + GONE); if (p.safe) { if (!there(path.dirname(p.path))) fs.mkdirSync(path.dirname(p.path), { recursive: true }); await move(p.safe, p.path); } }                  // the program may have taken the folder around it away too
    if (!runs) return l; await spare(d, a); const turn = (s.undo || 0) + 1, w = spec(d, a, s.turn, turn); note(d, { k: 'undoing', i: a.i, turn }); once(w.before, await glance(w.folder)); W.lay(w.ready, Buffer.from('ready')); const u = await hands.run(w, { signal: d.haltUndo }); if (!u || u.code !== 0) stop(`The undoing that the deed names for it did not end well: ${a.undo.command}${u && u.stopped ? ' was stopped' : u && u.code !== undefined ? ` ended with ${u.code}` : ''}.`); return leaves(d, a);
  }

  /* ---- what one can do with a deed ------------------------------------------------------------------------------------------------------------ */

  async function running(d) { const l = []; for (const a of d.acts) if (a.kind === 'run' && d.at[a.i].turn && hands.left && (await hands.left(spec(d, a, d.at[a.i].turn)))) l.push(a.n); return l; }
  /* Everything that changes a deed goes through here, one at a time. */
  const locked = (f) => async (...x) => { const free = hands.lock ? await hands.lock() : () => {}; try { if (hands.rights) hands.rights.forget(); await sweep(); return await f(...x); } catch (e) { throw e && e.code ? new Error(why(e)) : e; } finally { await free(); } };
  /* A deed that was cut off before it had begun has done nothing and is let go. Its notes stay for a day all the same: a power cut can bring back a folder that was
     deleted, on one drive and not on the other, and then somebody has to know of it. For closed deeds it is the same. */
  async function sweep() { for (const d of all()) { if (d.phase === 'new') { await clear(d); note(d, { k: 'closed', never: true }); } else if (d.phase === 'closed') { await clear(d); if (d.never && clock() - d.time > 864e5) await forget(d); } } if (there(data)) for (const n of fs.readdirSync(data)) if (IS.test(n) && !there(path.join(data, n, 'deed.json')) && !there(path.join(data, n, LOG))) await W.drop(path.join(data, n), data); }
  /* Is what is kept aside within reach? If not, nothing is begun. */
  const present = (d) => { for (const x of dirs(d)) { const r = path.parse(x).root; if (!there(r)) stop(`The drive ${r} is not there now. Connect it, and then again. Nothing was done.`); if (!there(keepOf(d, x))) stop(`What Deed keeps aside for it cannot be found: ${keepOf(d, x)}. Nothing was done.`); } };

  const carry = locked(async (source, o = {}) => { const d = await begin(source, o); d.halt = o.halt; d.haltUndo = o.haltUndo; if (o.begun) o.begun(d); return forward(d); });
  const goOn = locked(async (id, o = {}) => {
    const d = take(id, o); if (d.phase === 'closing') return finish(d); if (!['on', 'back', 'stopped'].includes(d.phase)) stop('This deed is at its end. There is nothing to go on with.'); present(d);
    const other = await strange(d, true); if (other.length) { const back1 = d.phase === 'back', yes = await hands.ask({ sort: 'strange', id: d.id, text: `Since the deed was stopped, someone has worked in its places: ${told(other)}. ${back1 ? 'If it is taken apart further, this work is kept aside too until you close the deed. Go on all the same?' : 'Go on all the same?'}`, yes: 'Go on all the same', no: 'Not now' }, d.halt); if (!yes) return d; if (back1) note(d, { k: 'turn', down: d.down, ...(d.rest ? { rest: true } : {}), other, agreed: true }); else await accept(d); }
    return d.phase === 'back' ? takeApart(d) : forward(d);
  });
  /* back: rest means also what stands before an act that cannot be taken back. That act itself always stays. */
  const back = locked(async (id, o = {}) => {
    const d = take(id, o); d.halt = null; if (!['on', 'back', 'stopped', 'stands'].includes(d.phase)) stop('This deed is at its end already.'); if (o.leave && !d.stuck) stop('No undoing is stuck here.'); if (d.phase === 'stopped' && !o.rest) stop(`What came after act ${d.acts[d.down].n} is taken apart already. The rest around it is taken apart only if that is said.`); if (o.leave) { await undoneByHand(d); return takeApart(d); } present(d); const other = await strange(d, d.phase !== 'stands', true), agreed = d.phase !== 'stands' && other.length > 0;
    if (d.phase === 'stands') {
      const younger = all().find((x) => x.id !== d.id && x.phase !== 'closed' && dirs(x).some((k) => d.alter.some((p) => within(k, p)))); if (younger) stop(`In one of its places lies what the deed "${younger.name}" keeps aside, and would be moved away with it. ${younger.phase === 'apart' ? 'Close' : 'Take apart and close'} that deed first. Nothing was done.`);
      const hard = other.filter((x) => d.alter.some((p) => within(x.path, p) || within(p, x.path)));                              // what it only read, or what its programs have to do with, is not in the way. Of that a copy is laid aside before
      if (hard.length) throw Object.assign(new Error(`It cannot be taken apart any more, because someone has worked in its places since: ${told(hard)}. Nothing was done.`), { strange: hard });
      const lost = d.plans.filter((p) => d.at[p.i].plan === p && d.at[p.i].s === 'stands').flatMap((p) => [...p.shifts.map(([, y]) => y).filter((y) => own(d, y)), ...(p.puts || []).map((x) => x.safe).filter(Boolean)]).filter((y) => !there(y)); if (lost.length) stop(`It cannot be taken apart any more. What was kept aside for it is gone: ${and(lost.slice(0, 5))}. Nothing was done.`); const r = await running(d); if (r.length) stop(`Something that act ${and(r)} started is still running. End it first.`);
    } else if (other.length) { const yes = await hands.ask({ sort: 'strange', id: d.id, text: `Someone has worked in the places of this deed: ${told(other)}. If it is taken apart, this work is kept aside with the rest until you close the deed. Take it apart all the same?`, yes: 'Take it apart', no: 'Not now' }); if (!yes) return d; }
    if (d.phase === 'on') for (const a of d.acts) if (a.kind === 'run' && d.at[a.i].s === 'begun') await ended(spec(d, a, d.at[a.i].turn), true);
    if (d.phase !== 'back' || agreed) { const down = d.phase === 'back' ? d.down : o.rest ? -1 : pivot(d); note(d, { k: 'turn', down, ...(down < 0 && (d.phase !== 'back' || d.rest) ? { rest: true } : {}), ...(other.length ? { other } : {}), ...(agreed ? { agreed } : {}) }); } return takeApart(d);
  });
  /* A person has seen to the undoing of an act that was stuck. How it is there now counts; what they did in the meantime, for this act or for something else, stays known as theirs. */
  const undoneByHand = async (d) => { const a = d.acts[d.stuck.i], s = d.at[a.i], left = await listings([...new Set([...(s.plan ? touches(d, s.plan) : []), ...touched(d, a)])]), other = await strange(d, true, true); try { undone(d, a); } catch (e) { if (!e.code && e.name !== 'Error') throw e; } if (other.length) await learnt(d, other); note(d, { k: 'undone', i: a.i, byHand: true, left }); };

  /* close: the deed is over, and what was kept aside goes, wherever a folder for it could have been made. Only now is anything deleted, and there is no way back after it. */
  async function clear(d) { for (const x of new Set([...dirs(d), ...d.places.flatMap(([, l]) => l)])) { const k = path.join(x, KEEP); if (!there(k)) continue; if (there(keepOf(d, x))) await W.drop(keepOf(d, x), k); try { fs.rmdirSync(k); } catch (e) { if (!e.code) throw e; /* other deeds keep something there */ } } }
  async function finish(d) { for (const x of dirs(d)) { const r = path.parse(x).root; if (!there(r)) stop(`The drive ${r} is not there now. Connect it, and then close the deed.`); } await clear(d); note1(d, { k: 'closed' }); await tidy(d); return d; }
  const note1 = (d, r) => { d.spots = []; note(d, r); };                                                          // its folders are gone; there is nothing left there to be pressed
  /* Of a closed deed only its story stays: what was to be done, what came of it, and what the programs said. */
  async function tidy(d) { const f = path.join(d.dir, LOG), t = f + '.new', h = fs.openSync(t, 'w'); try { fs.writeSync(h, fs.readFileSync(f, 'utf8').split('\n').map((l) => { try { const { now, where: seen, shifts, puts, left, other, ...r } = JSON.parse(l); void [now, seen, shifts, puts, left]; return JSON.stringify({ ...r, ...(r.k === 'plan' ? { shifts: [] } : {}), ...(other && ['stands', 'apart'].includes(r.k) ? { other } : {}) }) + '\n'; } catch { return ''; } }).join('')); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(t, f); for (const n of fs.readdirSync(d.dir)) if (n !== LOG && n !== 'deed.json' && !n.endsWith('said.txt')) await W.drop(path.join(d.dir, n), data); }
  const close = locked(async (id, o = {}) => { const d = take(id, o); if (d.phase === 'closing') return finish(d); if (d.phase === 'closed') return d; if (!['stands', 'apart', 'stopped'].includes(d.phase)) stop('This deed is not at its end yet. Go on with it, or take it apart.'); for (const x of dirs(d)) { const r1 = path.parse(x).root; if (!there(r1)) stop(`The drive ${r1} is not there now. Connect it, and then close the deed.`); } const r = await running(d); if (r.length) stop(`Something that act ${and(r)} started is still running. End it first; then the deed can be closed.`); note(d, { k: 'closing', was: d.phase }); return finish(d); });
  /* Lets the notes about a deed go. Only for one that is closed. */
  async function forget(d) { if (d.phase !== 'closed') stop('Close this deed first.'); await W.drop(path.join(d.dir, LOG), data); await W.drop(path.join(d.dir, 'deed.json'), data); await W.drop(d.dir, data); }

  /* What is kept aside for a deed at this moment: what had to make way, what the deed made and took away again, and copies made to be safe. "work": what someone else has done
     there and is now kept with it. Whoever closes the deed has to know of that. The things themselves are looked at: what is neither as the deed had made it nor as Deed knew its place when it was
     taken from there, someone else has done, even if it was in that very moment. */
  async function kept(d) {
    const l = [], foreign = d.other.filter((x) => x.how !== 'gone'), same = (x, at) => { const t = there(at); return !!t && (x.any || (t.k === 'file' ? t.s === x.s && t.m === x.m : x.s === undefined)); };
    /* knew: how Deed knew it, as the number of facts that were known then, or as the sheet on which it stands what was laid ready */
    const add = (sort, at, place, r, knew, upto = knew) => { if (there(at)) l.push({ n: d.acts[r.i].n, sort, at, place, knew, upto }); };
    for (const r of d.plans) { for (const [x, y] of r.shifts) { if (own(d, y)) add('was', y, x, r, r.from); if (own(d, x)) add('made', x, y, r, r.stood ? r.until : sheet(d, d.acts[r.i], r.turn), r.until); }
      for (const p of r.puts || []) { if (p.safe && there(p.safe)) add((await alike(p.safe, p.path)) ? 'copy' : 'was', p.safe, p.path, r); add('made', p.out, p.path, r, r.stood ? r.until : '', r.until); } }                  // a copy of what a program has changed is all that is left of how it was
    for (const y of d.spared) if (there(y.at) && (y.moved || !(await alike(y.at, y.path)))) add('work', y.at, y.path, y);                  // what is still there needs no copy
    const k = fold(first(d)); let n = 0; for (const x of l.filter((y) => typeof y.knew === 'number').sort((a, b) => a.knew - b.knew)) { while (n < x.knew) learn(k, d, d.facts[n++]); x.knew = part(k, x.place); }
    const out = []; for (const { knew, upto, ...x } of l) {
      const { at, place } = x, e1 = await W.list(at), as = typeof knew === 'string' ? (knew && there(knew) ? W.read(knew) : undefined) : knew, newer = as === undefined ? [] : named((await W.differ(fold([[at, as]]))).filter((y) => y.how !== 'gone')).map((y) => [y.path, { path: path.join(place, path.relative(at, y.path)), at: y.path }]);
      const known1 = foreign.filter((y) => y.since <= upto && (within(y.path, place) || (y.whole && within(place, y.path)))).map((y) => (within(y.path, place) ? [y, path.join(at, path.relative(place, y.path))] : [{ path: place, any: true }, at])).filter(([y, z]) => same(y, z)).map(([y, z]) => [z, { path: y.path, at: z }]);
      out.push({ ...x, k: e1[0].k, files: e1.filter((e) => e.k === 'file').length, size: e1.reduce((s, e) => s + (e.s || 0), 0), work: x.sort === 'work' ? [{ path: place, at }] : [...new Map([...known1, ...newer]).values()] });
    } return out;
  }
  return { see, carry, goOn, back, close, all, notes, open, find, kept, unfinished, running, told, said: (d, i, most) => said(d, d.acts[i], most), way: (d) => ways(d)[0] || null, forget: locked(async (id) => forget(open(id))), begin: locked(begin), sweep: locked(async () => {}), world: W, WAY };
};
