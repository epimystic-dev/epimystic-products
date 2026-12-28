/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Mend: a file that can heal.
 *
 *   protect   lays a companion beside a file or a folder, name.mend. It holds M blocks that close M sums over all blocks of
 *             the file (field.js), and the marks by which each block is known to be whole
 *   look      reads everything, names what is damaged, and says how much more could be borne
 *   heal      brings back what is missing. The healed file is written beside the damaged one, read again, compared with what
 *             it was, and only then takes its place. The damaged one is kept until someone lets it go. Or all of it is laid,
 *             healed, into a folder on another disk, and nothing here is touched
 *
 * What a person wrote is never damage. A file whose date has moved is left alone until someone asks for what was before, and
 * so is one that is saved while others are healed.
 *
 * A block is only used when its mark says that it is whole. So damage is never something to be guessed. It is a known gap, and
 * every whole block of the companion fills one gap, wherever it is. If there are more gaps than that, nothing is touched. At
 * the end the SHA-256 of each healed file, taken from the disk, has to be what it was on the first day.
 *
 * The companion can be damaged as well. Each of its leaves carries its own seal and a share of the record, laid out so that a
 * few leaves bring back all of it. That is the second way of Mend (places.js), at work inside the first.
 *
 * DESIGN.md tells what led to each step.
 */
const path = require('path'), { weights } = require('./field.js'), { crc32, sha, MARK } = require('./crew.js'), { Row, seek, key, fault, plain, iso, day, beside, HEALING, NEW, HELD } = require('./files.js');
const { Work, END, number } = require('./work.js'), C = require('./companion.js'), { HEAD } = C;

/* Is it still the same time of change? Some disks count in steps of two seconds, and then no parts of a second are left. And some shift
   all their times by the hours of a time zone. Then the time of the companion itself has shifted as well, by the same: that is the
   zone. Without this proof a file that was saved exactly one hour later would be taken for one that nobody touched. And a companion that was
   copied without its date proves nothing. */
const QUARTER = 900000, zoneOf = (shift) => { const z = Math.round(shift / QUARTER) * QUARTER; return Math.abs(shift - z) <= 2000 && Math.abs(z) < 14.1 * 3600000 ? z : 0; };
const sameTime = (now, then, zone = 0) => { const near = now % 1000 ? 10 : 2000; return Math.abs(now - then) <= near || Math.abs(now - then - zone) <= near; };

class Mend extends Work {
  /* ---- protect ------------------------------------------------------------------------------------------------ */

  /* What a companion would cost and bear, said before anything is made. */
  offer(p, strength = .1) {
    p = path.resolve(p); const out = this.beside(p), t = this.thing(p), q = C.plan(t, strength, iso(this.now())), row = new Row(this.disk, t.files);
    return { kind: t.kind, name: t.name, path: p, companion: out, there: this.disk.isFile(out), files: t.files.length, bytes: t.bytes, links: t.links, ...this.bears(row, q), size: q.size, free: this.disk.free(path.dirname(p)) };
  }
  bears(row, { P, B, K, M }) { return { places: P, piece: (P - 1) * B + 1, blocks: K, leaves: M, block: B, tooLarge: row.files.filter((f) => C.spans(f, B) > P).map((f) => f.path) }; }
  beside(p) { if (beside(p, END) !== p + END) throw fault('NAME', p, `The name of ${path.basename(p)} is too long for a companion beside it. Give it a shorter one.`); return p + END; }

  protect(p, { strength = .1, anew = false } = {}) {
    p = path.resolve(p); const { disk } = this, out = this.beside(p), fresh = beside(out, NEW); this.complete(out); const former = disk.face(out), lost = !former && !!this.diary.thing(out); let since = null, h = null, kept = null;
    if (disk.isFolder(out)) throw fault('PLACE', out, `A folder named ${path.basename(out)} stands where the companion belongs.`);
    if (former) {
      try { since = this.look(out); } catch (e) { if (e.code === 'STOPPED' || (!anew && e.code !== 'UNREADABLE')) throw e; }
      if (since && since.away) throw fault('NONE', p, `There is nothing at ${p}. But its companion is there. Heal it, and what it knew may come back.`);
      if (since && !anew) {
        const hurt = since.files.filter((f) => f.state === 'damaged' || f.state === 'missing'), names = hurt.slice(0, 4).map((f) => `${f.path} is ${f.state}`).join(', ') + (hurt.length > 4 ? ` and ${hurt.length - 4} more` : '');
        if (hurt.length || since.leaves.damaged.length) throw Object.assign(fault('DAMAGED', p, `Not everything is as its companion knows it: ${names || 'the companion itself is damaged'}. Heal it first. A new companion would take the damage for right.`), { report: since });
        if (since.sound && !since.added.length && since.strength === strength) return { already: true, companion: out, report: since };
      }
    }
    const t = this.thing(p), q = C.plan(t, strength, iso(this.now())); disk.needs(path.dirname(out), q.size + 1e6); this.busy(t.bytes); this.begin('protecting', t.bytes + q.size);
    try {
      h = disk.create(fresh); const record = C.make(this, t, q, h); disk.close(h); h = null;
      const c = this.whole(fresh); if (!c || !c.record.equals(record)) throw fault('WRITE', out, 'What was written is not what comes back from the disk. This disk should not be trusted.'); disk.shut(); C.date(disk, fresh, c.text);
    } catch (e) { disk.shut(); if (h !== null) disk.close(h); disk.clear([fresh]); throw e; }
    /* One that knew something else is the only way back to it, also when someone has saved a file only since we looked, or when a folder has
       become a link behind which nothing is protected any more. And what cannot be read may be something else than a companion. */
    try { const is = disk.face(out), knows = new Set(t.files.map((f) => key(f.from))); if (is && !(since && since.sound && disk.as(out, former) && since.seen.every(([q, was]) => knows.has(key(q)) && disk.as(q, was)))) { kept = disk.aside(out, `before ${day(this.now())}`); this.note([{ of: out, full: out, kept, is }]); disk.replace(out, fresh, kept, is); } else disk.move(fresh, out, is); } catch (e) { disk.clear([fresh]); this.diary.tidy(out); throw e; }
    this.diary.put(out, { name: t.name, kind: t.kind, bytes: t.bytes, made: q.made, looked: this.now(), state: 'whole', hurt: [] }); this.tell(1, 'done');
    return { companion: out, kept, since, lost, kind: t.kind, name: t.name, path: p, files: t.files.length, bytes: t.bytes, links: t.links, size: q.size, ...this.bears(new Row(disk, t.files), q), unsaid: this.diary.lost };
  }
  /* Notes what is put aside, before it is done. */
  note(list) { this.diary.keep(list.map(({ of, full, kept, is }) => ({ of, path: full, kept, size: is.size, time: is.time, when: this.now() }))); }

  /* ---- look ------------------------------------------------------------------------------------------------------ */

  /* A person names a file, a folder or a companion. Gives the companion and what it belongs to. */
  pair(p) {
    p = path.resolve(p); const { disk } = this; for (const c of [p, p + END]) if (key(c).endsWith(END)) this.complete(c);
    if (key(p).endsWith(END) && disk.isFile(p)) return { companion: p, thing: p.slice(0, -END.length) };
    const lost = this.diary.thing(p + END); if (!disk.isFile(p + END)) throw fault('BARE', p, !disk.there(p) ? `There is nothing at ${p}.` : lost ? `The companion of ${path.basename(p)} is not there any more. Mend last saw it on ${day(lost.looked)}. If it lies somewhere else, lay it beside it again. If not, make a new one.` : `${path.basename(p)} has no companion yet.`); return { companion: p + END, thing: p };
  }

  /* On disks that know no second names a file changes its place in two steps. If the power went between them, the whole new companion
     is there under its working name only. Then the second step is done now. */
  complete(companion) {
    const { disk } = this; if (disk.there(companion)) return;
    for (const p of [beside(companion, HEALING), beside(companion, NEW)]) if (disk.isFile(p)) try { const c = this.whole(p); disk.shut(); if (c) return disk.move(p, companion); } catch { /* another time, then */ }
  }
  /* the companion at p when everything in it is whole. Otherwise null, also when nothing of what was written there comes back */
  whole(p) { try { const c = C.open(this, p); return !c.damaged.length && c.words && !c.extra ? c : null; } catch (e) { if (e.code === 'UNREADABLE') return null; throw e; } }

  /* Everything that can be known: the companion, the state of each file, which blocks are not at their place, where whole ones
     were found instead, and which are lost. others: further copies of the same thing. They may be damaged too; the marks tell
     which of their blocks are right. */
  survey(p, { others = [] } = {}) {
    const { disk, diary } = this, w = this.pair(p), own = disk.there(w.companion); if (!own || !own.isFile()) throw fault('NONE', w.companion, `There is no companion at ${w.companion}.`);
    others = others.map((o) => path.resolve(o)); for (const o of others) if (!disk.there(o)) throw fault('OTHER', o, `There is no other copy at ${o}.`);
    this.busy(own.size); this.begin('looking', own.size); const c = C.open(this, w.companion), { K, B, text } = c, folder = text.kind === 'folder', zone = zoneOf(disk.time(own) - Date.parse(text.made)); this.busy(text.bytes); this.begin('looking', c.size + text.bytes, c.size);
    /* A companion from before was put aside under another name, and still belongs where it was. Otherwise only its own name says to what it
       belongs. Nothing is guessed: beside a copy that is lost, the one it was copied from may stand, and be whole. */
    const before = diary.d.kept.find((k) => key(k.kept) === key(w.companion) && / \(before [^()]*\)\.mend$/i.test(k.kept)), of = before ? before.path : w.companion; if (before) w.thing = of.slice(0, -END.length); if (folder && disk.isFile(w.thing)) throw fault('PLACE', w.thing, `A file stands where the folder ${path.basename(w.thing)} belongs. Move it away and look again.`);
    const S = { c, of, before: !!before, thing: w.thing, folder, root: folder ? w.thing : path.dirname(w.thing), place: new Map(), own, away: !disk.there(w.thing), shut: new Set(), stale: [...disk.nest(w.thing)[1], beside(of, HEALING), beside(of, NEW)].filter((x) => disk.there(x)) }, at = (root, name) => path.join(root, ...name.split('/'));

    /* the files as they are now */
    others = others.filter((o) => key(o) !== key(w.thing)); const kept = diary.kept(of);
    S.files = text.files.map(([name, size, time], i) => {
      const full = folder ? at(S.root, name) : w.thing, s = disk.there(full), file = s && s.isFile();
      return { path: folder ? name : path.basename(w.thing), full, temp: beside(full, HEALING), size, time, digest: c.digests.subarray(32 * i, 32 * i + 32), is: file ? { size: s.size, time: disk.time(s) } : null, blocked: !s || file ? null : s.isSymbolicLink() ? 'link' : 'folder', inside: false, from: file ? full : null, copies: [...others.map((o) => (disk.isFolder(o) ? at(o, name) : o)), ...(s ? [] : kept.filter((k) => key(k.path) === key(full)).map((k) => k.kept))].filter((o) => disk.isFile(o)), where: [], unread: 0 };
    });
    const row = S.row = new Row(disk, S.files), now = folder && disk.isFolder(S.root) ? disk.walk(S.root, (x) => { if (this.half(x)) S.stale.push(x); return this.ours(x); }) : { files: [], links: [] }, known = new Set(S.files.map((f) => key(f.path)));
    let added = now.files.filter((f) => !known.has(key(f.path))); const seen = new Map(), held = new Set(), digest = (q) => { if (!seen.has(q)) { let d = null; try { d = disk.digest(q); } catch (e) { if (e.code !== 'EIO') held.add(q); /* unless it is the disk that cannot read it, nothing is known of it now */ } seen.set(q, d); } return seen.get(q); };
    const twin = (f, q) => { try { if (disk.size(q) !== f.size) return false; } catch { return false; } const d = digest(q); return !!d && d.equals(f.digest); };
    for (const f of S.files) if (!f.from && f.size) {                    // it may only have another name now, or be in another copy
      const a = added.find((x) => x.size === f.size && twin(f, at(S.root, x.path)));
      if (a) { f.moved = a.path; f.from = at(S.root, a.path); added = added.filter((x) => x !== a); } else f.from = [f.temp, ...f.copies].find((o) => twin(f, o)) || null;      // or a healing was cut off just before the end
    }
    S.added = added.map((f) => f.path); S.links = now.links; S.missing = folder ? text.folders.filter((d) => !disk.leads(at(S.root, d))) : [];

    /* the blocks as they are now */
    const absent = new Uint8Array(K), span = (f) => (f.size ? [Math.floor(f.at / B), Math.floor((f.at + f.size - 1) / B)] : [0, -1]); for (const f of S.files) if (!f.from) { const [a, b] = span(f); absent.fill(1, a, b + 1); }
    const s = this.sweep(row, c, { absent, home: w.companion }), bad = S.bad = new Uint8Array(K), pending = new Set();
    for (let j = 0; j < K; j++) if (absent[j] || s.unread.has(j) || s.marks.compare(c.marks, j * MARK, (j + 1) * MARK, j * MARK, (j + 1) * MARK) !== 0) { bad[j] = 1; pending.add(j); }

    /* the state of each file, by its own blocks. Where files share a damaged block, their digests decide */
    const troubles = [...s.unread], elders = new Map(), sizes = new Map(); for (const f of S.files) if (sizes.has(f.size)) sizes.get(f.size).push(f); else sizes.set(f.size, [f]);
    for (const f of S.files) {
      const [a, b] = span(f), end = f.at + f.size, sure = []; let alone = false;
      for (let j = a; j <= b; j++) if (bad[j]) { const from = Math.max(0, j * B - f.at), to = Math.min(f.size, (j + 1) * B - f.at), last = f.where.at(-1); if (last && last[1] === from) last[1] = to; else { f.where.push([from, to]); sure.push(false); } if (f.is && to <= f.is.size) f.inside = true; if (j * B >= f.at && ((j + 1) * B <= end || end === row.size)) alone = sure[sure.length - 1] = true; }
      f.sure = sure.indexOf(true); f.shared = sure.includes(false);      // in a block that two files share, the damage may be the other's
      if (!f.is) { f.state = f.moved ? 'moved' : f.blocked ? 'blocked' : 'missing'; f.where = []; continue; }
      if (f.is.size === f.size && (!f.where.length || (!alone && twin(f, f.full)))) { f.state = 'whole'; f.where = []; continue; }
      /* Not as it was. But is it damage? Someone may have saved it, renamed it or thrown it away while it was read. It may be held, and then
         nothing is known of it. And what is, to the last byte, another file of this folder came there by a hand, whatever its date says. */
      const mine = troubles.filter(([j, e]) => j >= a && j <= b && e.file === f.full && e.code !== 'SHORT'), alike = f.is.size ? (sizes.get(f.is.size) || []).filter((o) => o !== f) : [], now = alike.length ? digest(f.full) : null, other = now && alike.find((o) => o.digest.equals(now));
      if (held.has(f.full) || mine.some(([, e]) => HELD.has(e.code) || e.code === 'ENOENT')) f.state = 'held'; else { f.unread = mine.length; f.holds = other && other.path; f.state = !other && sameTime(f.is.time, f.time, zone) ? 'damaged' : 'changed'; }
      if (f.state === 'damaged' && (f.own = this.vouched(f, c, digest, elders))) f.state = 'changed'; if (!disk.as(f.full, f.is)) f.state = 'touched'; if (f.state === 'damaged' || f.state === 'changed') f.from = f.copies.find((o) => twin(f, o)) || f.from; else { f.unread = 0; for (let j = a; j <= b; j++) if (bad[j]) S.shut.add(j); }
    }
    /* The companion was made for something of another name, all of it could be read, and nothing fits: then it belongs to something else, and says nothing of damage. */
    if (key(text.name) !== key(path.basename(w.thing)) && !bad.includes(0) && !S.files.some((f) => f.size && ['whole', 'held', 'touched'].includes(f.state))) for (const f of S.files) if (f.state === 'damaged' && !f.unread) { f.state = 'changed'; f.strange = true; }
    if (S.files.some((f) => f.state !== 'whole')) this.stillThere(w.companion); if (pending.size) this.find(S, pending, span);
    S.lost = [...pending].sort((a, b) => a - b); disk.shut(); return S;
  }

  /* Several companions may know different things of one file: its own, that of its folder, and those that were put aside for either. One was
     made when the file had rotted already; since then another one has healed it, or someone has laid a good copy there. The date says that
     nobody has written in the file, so what was known first is right, and that is no damage. Neither is an older companion that is whole in
     itself. `elders`: those opened so far that are older than the one that asks, by the place they belong to. */
  vouched(f, asks, digest, elders) {
    const { disk, diary } = this, same = (a, b) => key(a) === key(b), age = (c) => Date.parse(c.text.made); let first = Infinity, other = Infinity;
    const older = (at) => { if (!elders.has(at)) elders.set(at, [at, ...diary.kept(at).filter((k) => same(k.path, at)).map((k) => k.kept)].flatMap((q) => { try { const c = !same(q, asks.path) && disk.isFile(q) && C.open(this, q, true); return c && age(c) < age(asks) ? [c] : []; } catch (e) { if (e.code === 'STOPPED') throw e; return []; } })); return elders.get(at); };
    if (key(f.full).endsWith(END) && older(f.full).some((c) => same(c.path, f.full) && this.whole(f.full))) return 'itself';
    for (let p = f.full; p !== path.dirname(p); p = path.dirname(p)) for (const c of older(p + END)) {
      const name = f.full.slice(p.length + 1).split(path.sep).join('/'), i = c.text.files.findIndex(([n]) => (c.text.kind === 'folder' ? same(n, name) : !name)), knew = i < 0 ? null : c.digests.subarray(32 * i, 32 * i + 32); if (!knew) continue;
      if (knew.equals(f.digest)) other = Math.min(other, age(c)); else if (digest(f.full)?.equals(knew)) first = Math.min(first, age(c));
    }
    return first < other ? 'older' : null;
  }

  /* Blocks that are not at their place may still be somewhere: in another copy, twice in the same file, or a little further on,
     because something was cut out or put in before them. And a block that held nothing but zeros is no loss. */
  find({ c, row, files, bad, place }, pending, span) {
    const { disk } = this, { K, B, marks } = c, one = Buffer.allocUnsafe(B), name = (j) => marks.toString('latin1', j * MARK, (j + 1) * MARK);
    const right = (r, j) => { try { r.read(j * B, one); } catch { return false; } return crc32(one) === marks.readUInt32LE(j * MARK) && sha(one).compare(marks, j * MARK + 4, (j + 1) * MARK, 0, MARK - 4) === 0; };
    const found = (j, where) => { place.set(j, where); pending.delete(j); };
    if (files.some((f) => f.is && f.from !== f.full)) for (const j of [...pending]) if (right(row, j)) found(j, { row, at: j * B });
    const none = Buffer.alloc(B), blank = Buffer.concat([number(crc32(none)), sha(none).subarray(0, MARK - 4)]).toString('latin1'); for (const j of [...pending]) if (name(j) === blank) found(j, { zeros: true });
    const want = new Map(); for (const j of pending) { const n = name(j); if (want.has(n)) want.get(n).push(j); else want.set(n, [j]); }
    for (let j = 0; j < K && want.size; j++) if (!bad[j]) { const l = want.get(name(j)); if (l) { l.forEach((x) => found(x, { row, at: j * B })); want.delete(name(j)); } }
    for (let o = Math.max(0, ...files.map((f) => f.copies.length)); o--;) { const r = new Row(disk, files.map((f) => ({ path: f.path, size: f.size, from: f.copies[o] || null }))); for (const j of [...pending]) if (right(r, j)) found(j, { row: r, at: j * B }); }
    const search = []; let all = 0; if (pending.size) for (const f of files) if (f.state !== 'whole' && f.size) for (const p of [...(f.is ? [f.full] : []), ...f.copies]) {
      let size; try { size = disk.size(p); } catch { continue; }
      const [, b] = span(f), gaps = []; let from = 0; if (p === f.full) for (let j = Math.ceil(f.at / B); j <= b; j++) { const at = j * B - f.at; if (!bad[j] && at >= from) { gaps.push([from, at]); from = Math.min(size, at + B); } }
      gaps.push([from, size]); search.push([p, gaps]); for (const [a, z] of gaps) if (z - a >= B || z >= size) all += z - a;
    }
    if (all) this.begin('searching', all);                                // byte by byte takes its time: it is shown, and it can be stopped
    for (const [p, gaps] of search) { if (!pending.size) return; try { for (const [j, at] of seek(disk, p, gaps, marks, [...pending], B, (n) => this.went(n))) if (pending.has(j)) found(j, { file: p, at }); } catch (e) { if (!e.file && !e.path) throw e; /* the disk does not give this part */ } }
  }

  /* What someone wants to know, out of what was seen. The tone says what it is:  whole;  damaged, and it can be healed;  beyond,
     damaged more than can be healed;  changed, by a person's hand and nothing else;  held, something could not be looked at in peace;  away,
     nothing of it is there. What was only changed, held or renamed is never called damaged. */
  report(S) {
    const { c, files } = S, { M, k, P, K, B, text } = c, gone = S.lost.length + c.lost.length, margin = Math.max(0, Math.min(M - gone, c.found.size - k)), hurt = files.filter((f) => f.state !== 'whole'), any = (...l) => hurt.some((f) => l.includes(f.state));
    const sound = !hurt.length && !c.damaged.length && c.words && !c.extra && !S.missing.length, can = gone <= M, ill = any('damaged', 'missing') || c.damaged.length > 0 || !c.words || c.extra !== 0 || S.missing.length > 0, unshut = gone - S.lost.filter((j) => S.shut.has(j)).length <= M;
    return {
      name: path.basename(S.thing), kind: text.kind, path: S.thing, companion: c.path, made: text.made, strength: text.strength, bytes: text.bytes, count: files.length,
      tone: sound ? 'whole' : S.away && !can ? 'away' : ill ? (can ? 'damaged' : unshut ? 'held' : 'beyond') : any('held', 'touched', 'blocked') ? 'held' : 'changed',
      sound, can, away: S.away, gone, back: M - c.lost.length, spare: c.found.size, places: P, margin, piece: margin ? (margin - 1) * B + 1 : 0, block: B, blocks: K,
      files: hurt.map((f) => ({ path: f.path, state: f.state, size: f.size, time: f.time, is: f.is, where: f.where, sure: Math.max(0, f.sure), shared: f.shared, inside: f.inside, unread: f.unread, moved: f.moved, holds: f.holds, strange: f.strange, own: f.own, blocked: f.blocked })), damaged: [...S.bad.keys()].filter((j) => S.bad[j]), lost: S.lost,
      leaves: { all: M, need: k, damaged: c.damaged, lost: c.lost, words: c.words, extra: c.extra }, added: S.added, links: S.links.filter((l) => !text.folders.includes(l)), linked: S.links.filter((l) => text.folders.includes(l)), missing: S.missing, stale: S.stale, called: text.name, seen: files.map((f) => [f.full, f.is]),
    };
  }
  /* What the list says from now on. Of a companion from before it says nothing: it is a list of those that are in use. */
  remember(S, r, state, more = {}) { if (!S.before) this.diary.put(S.of, { name: path.basename(S.of).slice(0, -END.length), kind: r.kind, bytes: r.bytes, made: r.made, looked: this.now(), state, ...more }); }
  look(p, o = {}) {
    const when = this.now(), { diary, disk } = this; let S, dev = null;
    try { S = this.survey(p, o); } catch (e) { if (e.code === 'UNREADABLE' && !diary.isKept(e.file)) diary.put(e.file, { name: path.basename(e.file).slice(0, -END.length), looked: when, state: 'unreadable' }); throw e; } finally { disk.shut(); }
    const r = this.report(S), { M, B } = S.c, quiet = new Set(S.c.damaged);
    for (const f of S.files) if (f.state === 'damaged' || f.unread) { if (f.state === 'damaged' && f.is.size !== f.size) quiet.add(-1); if (f.where.length) for (let j = Math.floor((f.at + f.where[0][0]) / B); j <= Math.floor((f.at + f.where.at(-1)[1] - 1) / B); j++) if (S.bad[j]) quiet.add(M + j); }
    this.remember(S, r, r.tone); if (!S.before) try { dev = String(disk.fs.statSync(S.of).dev); } catch { /* the system does not say */ }      // damage that nobody caused by writing is the disk's
    r.disk = dev === null ? null : diary.damage(dev, S.of, r.name, [...quiet], when); r.kept = diary.kept(S.of).map((x) => x.kept); r.unsaid = diary.lost || null; this.tell(1, 'done'); return r;
  }

  /* ---- heal -------------------------------------------------------------------------------------------------------- */

  /* changed: also bring back files whose date says that someone changed them, but none that was changed `since` one has looked, up to now, and
     none that an older companion knows as it is: that is the earlier content already.
     to: a folder, best on another disk. All of it is laid there, whole and as it was, with its companion, and nothing here is touched. */
  heal(p, { others = [], changed = false, since = Infinity, to = null } = {}) {
    const { disk, diary } = this, dated = (f) => disk.fs.utimesSync(f.temp, new Date(f.time), new Date(f.time)); let S = this.survey(p, { others }); const done = S.files.filter((f) => !f.is && !f.blocked && f.from === f.temp); if (done.length && !to) { for (const f of done) { dated(f); disk.move(f.temp, f.full); } S = this.survey(p, { others }); }      // what was healed already and only had not taken its place
    const { c, files } = S, { M, B } = c, before = this.report(S), home = to && path.resolve(to), today = day(this.now());
    const wanted = (f) => home || f.state === 'damaged' || f.state === 'missing' || (f.state === 'changed' && changed && !f.own && !(f.is.time > since && f.is.time <= this.now()));
    const targets = files.filter(wanted), companion = home || c.damaged.length > 0 || !c.words || c.extra !== 0, leave = (l) => l.map((f) => ({ path: f.path, state: f.state, time: f.time, is: f.is, unread: f.unread, moved: f.moved, holds: f.holds, strange: f.strange, own: f.own, blocked: f.blocked })), left = leave(files.filter((f) => f.state !== 'whole' && !wanted(f)));
    const result = { name: before.name, kind: before.kind, path: S.thing, companion: c.path, before, to: null, healed: [], leaves: null, folders: S.missing, left, nothing: !targets.length && !companion && !S.missing.length && !(S.before && !left.length) }; if (result.nothing) { this.remember(S, before, before.tone); return result; }
    if (before.gone > M) { const shut = files.filter((f) => f.state === 'held' || f.state === 'touched').map((f) => f.path); throw Object.assign(before.tone === 'held' && shut.length ? fault('HELD', S.thing, `${shut[0]}${shut.length > 1 ? ` and ${shut.length - 1} more` : ''} cannot be read now, and it takes that to bring back the rest. Close the program that holds it, and try again. Nothing was changed.`) : fault('BEYOND', S.thing, `${S.lost.length} blocks are lost or changed, and the companion can bring back ${M - c.lost.length}. Nothing was changed.`), { report: before }); }

    /* where it grows: beside each file, or in a new place */
    let out = null, nest = null, stale = [], fresh = beside(c.path, HEALING); const free = (first) => { const { name, ext } = S.folder ? { name: c.text.name, ext: '' } : path.parse(c.text.name); let q = path.join(home, c.text.name); for (let i = 1; disk.there(q) || disk.there(q + END); i++) { if (first && disk.there(q)) this.complete(q + END); q = path.join(home, `${name} (healed ${today}${i > 1 ? ', ' + i : ''})${ext}`); } return q; };      // nothing that is there is ever overwritten; and one whose companion had only not got its name gets it now
    const folders = [], hands = new Map(), made = new Set(), used = new Set(), want = new Set(targets), gap = new Set(S.lost);
    if (home) {
      if (S.folder && key(home + path.sep).startsWith(key(S.thing + path.sep))) throw fault('PLACE', home, 'The new place cannot lie within the folder itself.');
      out = free(true); [nest, stale] = disk.nest(out); fresh = beside(out + END, HEALING); for (const f of files) f.temp = S.folder ? path.join(nest, ...f.path.split('/')) : nest;
    }
    const size = targets.reduce((n, f) => n + f.size, 0) + (companion ? c.size : 0); this.busy(c.text.bytes); this.begin('healing', c.text.bytes + 3 * size); let h = null;
    const release = (f) => { disk.press(hands.get(f)); disk.close(hands.get(f)); hands.delete(f); };
    const hand = (f) => { if (!hands.has(f)) { if (hands.size > 30) release(hands.keys().next().value); hands.set(f, made.has(f) ? disk.fs.openSync(f.temp, 'r+') : disk.create(f.temp)); made.add(f); disk.date(hands.get(f), f.time); } return hands.get(f); };
    const undo = () => { disk.shut(); for (const x of hands.values()) disk.close(x); if (h !== null) disk.close(h); disk.clear([...made].map((f) => f.temp)); disk.clear([fresh]); disk.unmake(folders); };
    try {
      if (home) { folders.push(...disk.makeFolder(home)); if (S.folder) for (const d of ['', ...c.text.folders]) folders.push(...disk.makeFolder(path.join(nest, ...d.split('/')))); } disk.needs(home || path.dirname(c.path), size + 1e6);
      /* writes what stands from byte `from` of block j on, wherever it belongs to a file that is wanted */
      const put = (j, from, bytes) => { let at = 0; for (const [f, start, n] of S.row.parts(j * B + from, Math.min(S.row.size, j * B + from + bytes.length))) { if (want.has(f)) disk.write(hand(f), bytes.subarray(at, at + n), start); at += n; } };
      /* What a cut has left there is not written over: someone may have gone on working in it. Only when it still has the date it got, nobody has. */
      for (const f of targets) { if (!home) { [f.temp, f.left] = disk.nest(f.full, (q, s) => !used.has(q) && s.isFile() && Math.abs(disk.time(s) - f.time) <= 2000); used.add(f.temp); } folders.push(...disk.makeFolder(path.dirname(f.temp))); hand(f); }
      const once = before.gone && this.room / 4 / M >= B, many = Math.max(1, Math.floor((4 << 20) / B)), b = Buffer.allocUnsafe(many * B); let blocks = null, last = -1;
      /* What is whole is taken from where it is, as many blocks at once as lie side by side. If all of it is read for the calculation anyway, it is written there. */
      if (!once) for (const f of targets) if (f.size) for (let j = Math.max(last + 1, Math.floor(f.at / B)), end = Math.floor((f.at + f.size - 1) / B), n; j <= end; j += n || 1) { for (n = 0; n < many && j + n <= end && !gap.has(j + n); n++) this.fetch(S, j + n, 0, b.subarray(n * B, (n + 1) * B)); if (n) { put(j, 0, b.subarray(0, n * B)); this.went(n * B); } last = end; }
      if (companion) { h = disk.create(fresh); blocks = new C.Blocks(this, h, c); for (const [i, at] of c.found) { const one = b.subarray(0, B); disk.read(c.path, one, at + HEAD); blocks.put(i, 0, one); } }
      if (before.gone) this.restore(S, put, (i, from, strip) => blocks.put(i, from, strip), once ? put : null);      // and what is lost comes back from all others
      for (const f of [...hands.keys()]) release(f);
      for (const f of targets) {
        if (!disk.digest(f.temp, (n) => this.went(n)).equals(f.digest)) throw fault('CLOSE', f.path, `${f.path} came back, but not as it was. It was refused, and nothing was changed.`);
        dated(f); f.right = { ...disk.face(f.temp), size: f.size };
      }
      if (companion) { C.finish(this, h, c, c.record, blocks); disk.close(h); h = null; const x = this.whole(fresh); if (!x || !x.id.equals(c.id)) throw fault('CLOSE', c.path, 'The healed companion does not close. It was refused, and nothing was changed.'); disk.shut(); C.date(disk, fresh, c.text); }
      /* The name was free when the work began. That may be hours ago */
      if (home) { disk.shut(); for (;;) try { out = free(); disk.move(nest, out); break; } catch (e) { if (e.code !== 'TAKEN') throw e; } try { disk.move(fresh, out + END); } catch (e) { throw fault('ALONE', out, `All of it is healed and lies at ${out}. Only its companion could not be laid beside it. ${plain(e).message} Protect it there once more.`); } }
    } catch (e) { undo(); throw e; }
    if (home) { disk.shut(); const { kind, bytes, made: day1 } = before; diary.put(out + END, { name: path.basename(out), kind, bytes, made: day1, looked: this.now(), state: 'whole', hurt: [] }); this.tell(1, 'done'); return { ...result, to: out, stale, folders: [], here: [...S.stale, ...diary.kept(S.of).map((k) => k.kept).filter((k) => (diary.asKept(k) ? !/ \(damaged [^()]*\)[^()]*$/.test(k) : !S.folder))], left: leave(files.filter((f) => ['changed', 'touched', 'held'].includes(f.state))) }; }

    /* Everything is whole and was read again from the disk. Only now does it change places. What a person has saved in the meantime is
       theirs, and stays. Whatever is put aside keeps its name and says beside it what it is: damaged, or changed by someone. */
    disk.shut(); for (const f of targets) disk.clear(f.left.filter((q) => !used.has(q) && this.part(q, f.temp))); const names = new Set(), swaps = targets.map((f) => ({ f, name: f.path, full: f.full, temp: f.temp, is: f.is, word: f.state === 'changed' ? 'changed' : 'damaged' }));
    if (companion) swaps.push({ name: path.basename(c.path), full: c.path, temp: fresh, is: { size: S.own.size, time: disk.time(S.own) }, word: 'damaged' }); for (const x of swaps) if (x.is) x.kept = disk.aside(x.full, `${x.word} ${today}`, names);
    const undone = () => left.some((f) => f.state !== 'changed' && f.state !== 'moved');
    /* What does not go with one file is no reason to leave the others. */
    const not = (name, kept, e) => { this.stillThere(S.of); if (!e.code) throw e; left.push({ path: name, state: e.code === 'ASIDE' ? 'aside' : e.code === 'TAKEN' || e.code === 'ENOENT' ? 'touched' : HELD.has(e.code) ? 'held' : 'refused', kept, why: plain(e).message }); };
    try {
      this.note(swaps.filter((x) => x.is).map((x) => ({ of: S.of, ...x })));
      result.folders = S.missing.filter((d) => { const q = path.join(S.root, ...d.split('/')); try { disk.makeFolder(q); return true; } catch (e) { const x = disk.there(q); left.push({ path: d, ...(x ? { state: 'blocked', blocked: x.isFile() ? 'file' : 'link' } : { state: 'refused', why: plain(e).message }) }); return false; } });
      for (const x of swaps) try {
        const { temp } = x; if (x.f && !disk.as(temp, x.f.right)) { x.temp = null; throw disk.taken(temp); } if (x.is) disk.replace(x.full, x.temp, x.kept, x.is); else disk.move(x.temp, x.full);
        if (!x.f) result.leaves = { damaged: c.damaged.length, words: !c.words, kept: x.kept }; else result.healed.push({ path: x.name, was: x.f.state, size: x.f.size, kept: x.kept || null, wrong: x.kept && x.is.size === x.f.size ? this.differ(x.kept, x.full, x.f.where) : null });
      } catch (e) { not(x.name, x.kept, e); }
      /* It was healed by a companion from before. Then that one belongs here again, also when something is still to be healed, and the later
         one is put aside: what came back is not what the later one knows, and it would call it damaged. */
      if (S.before && (result.healed.length || !left.length)) try { const is = disk.face(S.of); result.later = is && disk.aside(S.of, `before ${today}`); if (is) { this.note([{ of: S.of, full: S.of, kept: result.later, is }]); disk.replace(S.of, c.path, result.later, is); } else disk.move(c.path, S.of); S.before = false; result.companion = S.of; } catch (e) { result.later = null; not(path.basename(S.of), null, e); }
    } finally { disk.clear(swaps.flatMap((x) => x.temp || [])); diary.tidy(S.of); }
    this.remember(S, before, undone() ? 'damaged' : left.length ? 'changed' : 'whole', { healed: this.now(), ...(undone() ? {} : { hurt: [] }) }); disk.shut(); this.tell(1, 'done'); return { ...result, unsaid: diary.lost };      // what is still damaged was seen before, and is not new tomorrow
  }

  /* Block j, or a part of it, from where a whole one was found. */
  fetch(S, j, from, into) {
    const p = S.place.get(j); try {
      if (!p) S.row.read(j * S.c.B + from, into); else if (p.zeros) into.fill(0); else if (p.row) p.row.read(p.at + from, into);
      else { const have = Math.max(0, Math.min(into.length, this.disk.size(p.file) - p.at - from)); if (have) this.disk.read(p.file, into.subarray(0, have), p.at + from); into.fill(0, have); }
    } catch (e) { throw fault('AGAIN', e.file || '', `The disk no longer gives ${path.basename(e.file || 'a file')} as it did a moment ago. Nothing was changed. Look again.`); }
  }

  /* Finds everything that is lost, strip by strip. field.js tells why this is right. Here it is also seen to be: with all that came
     back, the companion is calculated once more, and has to be the same as each whole leaf that lies there. */
  restore(S, block, leaf, whole) {
    const { c, row, place } = S, { M, K, B } = c, w = weights([...c.lost, ...S.lost.map((j) => M + j)], M), away = new Set(c.lost), gap = new Set(S.lost), groups = new Map(), chunks = Math.ceil(K / M);
    const { L, points, own, H, board: [sum, sum2, one, two], view } = this.desk(c, 4), run = (what, job) => this.crew.run([[what, job]], own); for (const j of S.lost) { const g = Math.floor(j / M); if (groups.has(g)) groups.get(g).push(j); else groups.set(g, [j]); }
    for (let b = 0; b < B; b += H) {
      const tall = Math.min(H, B - b), all = M * tall, shape = { rows: M, height: tall, points }, strip = (at, i) => view(at + i * tall, tall); if (!K) L.B.fill(0, sum, sum + all);
      for (let g = 0; g < chunks; g++) {
        const at = g & 1 ? two : one, here = Math.min(M, K - g * M), easy = (i) => tall === B && i < here && !gap.has(g * M + i) && !place.has(g * M + i);
        for (let i = 0; i < here;) { const j = g * M + i; let n = 0; while (easy(i + n) && (n + 1) * B <= 1 << 23) n++; if (n > 1) try { row.read(j * B, view(at + i * B, n * B)); if (whole) whole(j, 0, view(at + i * B, n * B)); i += n; continue; } catch { /* then one by one, to know which */ } if (gap.has(j)) strip(at, i).fill(0); else { this.fetch(S, j, b, strip(at, i)); if (whole) whole(j, b, strip(at, i)); } i++; }
        this.crew.finish(); this.crew.start([['fold', { ...shape, from: at, to: sum, number: (g + 1) * M, here, first: !g }]], own); this.went(here * tall);
      }
      this.crew.finish(); run('unfold', { ...shape, from: sum, to: one, number: 0 });                      // the companion of what is still there
      for (let i = 0; i < M; i++) if (away.has(i)) strip(two, i).fill(0); else this.disk.read(c.path, strip(two, i), c.found.get(i) + HEAD + b);
      run('plus', { from: one, to: two, height: tall, rows: M });                                              // against the one that lies there: this is what is lacking
      if (groups.size) {
        run('scale', { from: two, to: one, height: tall, by: w.first }); run('fold', { ...shape, from: one, to: sum, number: 0, first: true }); let first = true;
        for (const [g, js] of groups) {
          const by = new Uint16Array(M); for (const j of js) by[j - g * M] = w.last.get(M + j); run('unfold', { ...shape, from: sum, to: one, number: (g + 1) * M }); run('scale', { from: one, to: one, height: tall, by });
          for (let i = 0, n; i < js.length; i += n) { n = 1; while (tall === B && js[i + n] === js[i] + n) n++; block(js[i], b, view(one + (js[i] - g * M) * tall, n * tall)); }      // side by side, they are written at once
          run('fold', { ...shape, from: one, to: sum2, number: (g + 1) * M, first }); first = false;
        }
        run('unfold', { ...shape, from: sum2, to: one, number: 0 }); run('plus', { from: one, to: two, height: tall, rows: M });
      }
      const nothing = Buffer.alloc(tall); for (let i = 0; i < M; i++) if (away.has(i)) leaf(i, b, strip(two, i)); else if (!strip(two, i).equals(nothing)) throw fault('CLOSE', '', 'What came back does not close with the rest. Something changed while it was healed. Nothing was replaced. Look again.');
    }
  }

  /* What was wrong, byte by byte: the one that is kept against the healed one. Where megabytes are gone nobody asks for each byte. */
  differ(old, fresh, where) {
    if (where.reduce((n, [a, b]) => n + b - a, 0) > 4e6) return null;
    const size = 1 << 20, a = Buffer.allocUnsafe(size), b = Buffer.allocUnsafe(size), runs = []; let bytes = 0;
    for (const [from, to] of where) for (let at = from; at < to; at += size) {
      const n = Math.min(size, to - at), x = a.subarray(0, n), y = b.subarray(0, n); try { this.disk.read(old, x, at); this.disk.read(fresh, y, at); } catch { return null; }
      if (!x.equals(y)) for (let i = 0; i < n; i++) if (x[i] !== y[i]) { bytes++; const l = runs.at(-1); if (l && l[1] === at + i) l[1]++; else runs.push([at + i, at + i + 1]); }
    }
    return { bytes, places: runs.length, runs: runs.slice(0, 50) };
  }

  /* What a cut has left under a working name and with another date: is it all the same nothing but a part of what is healed now, with zeros where
     nothing was written yet? Then it can go. Otherwise someone has gone on working in it, and it stays. */
  part(p, whole) {
    const { disk } = this, step = 1 << 20, a = Buffer.allocUnsafe(step), b = Buffer.allocUnsafe(step); try {
      const size = disk.isFile(p) ? disk.size(p) : Infinity; if (size > disk.size(whole)) return false;
      for (let at = 0; at < size; at += step) { const n = Math.min(step, size - at), x = a.subarray(0, n), y = b.subarray(0, n); disk.read(p, x, at); disk.read(whole, y, at); if (!x.equals(y) && x.some((v, i) => v && v !== y[i])) return false; } return true;
    } catch { return false; } finally { disk.drop(p); disk.drop(whole); }
  }

  /* ---- what is kept, and what is known --------------------------------------------------------------------------------- */

  /* Lets those go that were put aside for one file, folder, companion or piece; or, if `only` is given, just those: what a person has not seen
     in the list, up to the time `until` at which it was shown, is not let go. Nothing else in Mend deletes what Mend did not write
     itself, and this only what Mend laid there, as long as nobody has worked in it since and a file stands in its place. */
  release(p, only = null, until = Infinity) {
    p = path.resolve(p); const { disk, diary } = this, gone = [], stays = [], names = only && new Set(only.map((x) => key(path.resolve(x)))), l = names ? diary.kept().filter((k) => names.has(key(k.kept))) : [...diary.kept(p), ...diary.kept(p + END)];
    for (const k of l) try { const s = disk.there(k.kept); if (k.when > until || !s.isFile() || s.size !== k.size || Math.abs(disk.time(s) - k.time) > 2000 || !disk.isFile(k.path)) throw disk.taken(k.kept); if (!(s.mode & 0o200)) disk.fs.chmodSync(k.kept, 0o666); disk.remove(k.kept); gone.push(k.kept); } catch { stays.push(k.kept); }
    for (const of of new Set([p, p + END, ...l.map((k) => k.of)])) diary.tidy(of); return { gone, stays };
  }
  forget(companion) { this.diary.forget(companion); }
  /* A drive in the network that is away answers only after many seconds. So each drive is asked once, and one that kept us waiting is left in peace for a minute. */
  list() {
    this.diary.load(); const asked = new Map(), here = (p) => { const r = path.parse(p).root; if (!asked.has(r)) { const t = Date.now(), away = this.slow.get(r) > t - 60000, on = !away && this.disk.alive(r); if (!on && !away && Date.now() - t > 800) this.slow.set(r, Date.now()); asked.set(r, on); } return asked.get(r); };
    return this.diary.d.things.map((t) => { const on = here(t.companion); let there = false; try { there = on && this.disk.isFile(t.companion); } catch { /* it does not answer */ } return { ...t, there, kept: on ? this.diary.kept(t.companion).length : 0 }; });
  }
  /* When the list of what is protected has rotted itself, nobody may be told that all is well. */
  get trouble() { return this.diary.unknown ? `Mend's own list can no longer be read: ${this.diary.file}. What it had protected is protected still. Name each file or folder once more, and it is in the list again.` : null; }
}

Object.assign(Mend.prototype, require('./places.js'));
/* Whatever happens, no file stays open, because Windows would let no one rename or remove it; what the system says is said in plain words; and
   what changes anything is done by one Mend at a time. What breaks off leaves nothing behind in the crew either: a check sum that was only
   begun would go on in the next file, and its companion would know a wrong one, by which it could never be healed. */
for (const name of ['offer', 'parts', 'protect', 'look', 'heal', 'release', 'forget', 'spread', 'lookPlaces', 'gather', 'anew']) {
  const f = Mend.prototype[name], act = function (...given) { this.settle(); try { return f.apply(this, given); } catch (e) { this.crew.end(); throw plain(e); } finally { this.disk.shut(); } };
  Mend.prototype[name] = name === 'offer' || name === 'parts' ? act : function (...given) { return this.alone(() => act.apply(this, given)); };
}

module.exports = { Mend, sameTime };
