/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Places: the other way of the same arithmetic.
 *
 * A file or a folder is laid into pieces for several places, for example five, and any three of them bring it back. All of it
 * is cut into rows of three blocks d0, d1, d2, and the place with the number x gets  d0 + d1*x + d2*x^2  of each row. So no
 * piece is a copy of another, and none is a part that was cut out: each is the whole, seen from its own number. Three such
 * views leave only one whole that fits. Two leave it open.
 *
 *   spread   lays the pieces. Then it puts everything together again from what was written, each row from another choice of places
 *   gather   brings the whole back. Every row takes the places that are whole there, so even damaged pieces help each other
 *   anew     makes a lost or damaged piece again, byte for byte the same, or one for a further place
 *
 * These functions belong to the class Mend (mend.js). words.js describes a piece byte by byte.
 */
const path = require('path'), { back } = require('./field.js'), { sha } = require('./crew.js'), { Row, key, fault, plain, iso, day, cut, beside, LONGEST, HEALING, HELD } = require('./files.js'), { HEAD, FORMS, begin, seal, kinds } = require('./leaves.js');
const { textOf, read, blockSize } = require('./companion.js'), { PART, number } = require('./work.js'), words = require('./words.js');

const SPACE = words.SPACE, FORM = FORMS.piece, BATCH = 24e6, MANY = 99;      // bytes that are worked on at a time; places at most
const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
const spoiled = (p) => fault('WRITE', p, 'What was written is not what comes back from the disk. This disk should not be trusted.');
const shut = (p) => fault('EBUSY', p, `${path.basename(p)} could not be read. Another program holds it, or you have no right to. Close that program and try again.`);
const nameOf = (name, x) => `${cut(name, LONGEST - 32)}, place ${x}${PART}`;      // the whole name stands in the record

/* How the pieces would be: the record and the contents of all files make one row of bytes, cut into R rows of k blocks. */
function measure(t, k, n, made) {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 2 || n < k || n > MANY) throw fault('PLACES', '', `At least two places have to come together, and there can be at most ${MANY}.`);
  const text = textOf(t, { made, places: n, needed: k }), Q = 4 + text.length + 32 * t.files.length, each = (Q + t.bytes) / k;
  const B = blockSize(Math.max(Math.min(1024, each), Math.min(1 << 20, each / 256))), R = Math.ceil(each / B), step = HEAD + B; return { text, Q, B, R, k, n, step, size: SPACE + R * step };
}
/* The whole is the record first, then the row of the files. Where does a stretch of it lie in the two? */
const split = (from, length, Q, size) => { const head = Math.max(0, Math.min(length, Q - from)), a = Math.max(0, from - Q); return { head, a: Math.min(a, size), b: Math.min(size, a + length - head) }; };

/* What someone wants to know of the pieces that are here. */
function reportOf(S) {
  const { text, k, n } = S, here = [...new Set(S.pieces.map((c) => c.x))], whole = (c) => !c.damaged.length && !c.extra && c.words;
  return {
    name: text ? text.name : S.pieces.map((c) => c.says).find(Boolean) || path.basename(S.pieces[0].path), kind: text && text.kind, made: text && text.made, bytes: text && text.bytes, files: text && text.files.length,
    need: k, places: n, rows: S.R, enough: !S.short.length, spare: S.spare, short: S.short, here, more: Math.max(0, k - here.length), away: Array.from({ length: n }, (_, i) => i + 1).filter((x) => !here.includes(x)),
    pieces: S.pieces.map((c) => ({ place: c.x, path: c.path, damaged: c.damaged, words: c.words, extra: c.extra, whole: whole(c) })), hurt: here.filter((x) => !S.pieces.some((c) => c.x === x && whole(c))), strange: S.strange, held: S.held, others: S.others,
  };
}
function enough(S) {
  if (!S.short.length) return; if (S.held.length) throw shut(S.held[0]); const r = reportOf(S), only = r.here.length === 1 ? `Only place ${r.here[0]} is` : `Only places ${list(r.here)} are`;
  throw Object.assign(fault('MORE', '', r.more ? `${only} here. ${r.more} more ${r.more === 1 ? 'is' : 'are'} needed.` : `These pieces are damaged at the same spot, and fewer than ${S.k} are whole there. One more place is needed.`), { report: r });
}

module.exports = {
  /* What it would cost and bear, said before anything is made. */
  parts(p, { need = 3, places = 5 } = {}) {
    p = path.resolve(p); const t = this.thing(p), q = measure(t, need, places, iso(this.now()));
    return { kind: t.kind, name: t.name, path: p, files: t.files.length, bytes: t.bytes, links: t.links, aside: t.aside, need, places, size: q.size, all: q.size * places, spare: places - need, free: this.disk.free(path.dirname(p)) };
  },

  /* to: a folder for all pieces, or one for each. Without it they lie in a new folder beside the file, to be carried from there. */
  spread(p, { need = 3, places = 5, to = null } = {}) {
    p = path.resolve(p); const { disk, crew } = this, t = this.thing(p), q = measure(t, need, places, iso(this.now())), { k, n, B, R, Q, step, size } = q, F = t.files.length, row = new Row(disk, t.files);
    const near = path.join(path.dirname(p), `${cut(t.name, LONGEST - 16)}, ${n} places`), given = [].concat(to || near), folders = Array.from({ length: n }, (_, i) => path.resolve(given[i % given.length])), out = folders.map((f, i) => path.join(f, nameOf(t.name, i + 1))), temps = out.map((o) => beside(o, HEALING));
    /* the most pieces that lie on one disk: so many are gone when it is */
    const end = () => { const on = new Map(); for (const f of folders) { let d = f; try { d = disk.fs.statSync(f).dev; } catch { /* then each folder counts for itself */ } on.set(d, (on.get(d) || 0) + 1); } this.tell(1, 'done'); return { kind: t.kind, name: t.name, path: p, files: F, bytes: t.bytes, links: t.links, aside: t.aside, need: k, places: n, spare: n - k, size, pieces: out, folder: to ? null : near, together: Math.max(...on.values()) }; };
    /* If the power went while they got their names, they are all there and whole. Then they get the rest of their names now. */
    const taken = out.find((o) => disk.there(o)), free = () => { const o = out.find((x) => disk.there(x)); if (o) throw fault('PLACE', o, `${o} is there already. Nothing was changed.`); }; if (taken && temps.some((o) => disk.isFile(o)) && out.every((o, i) => disk.isFile(o) || disk.isFile(temps[i]))) {
      const S = this.pieces(out.map((o, i) => (disk.isFile(o) ? o : temps[i]))), said = (l) => JSON.stringify(l); if (S.text && S.k === k && S.pieces.length === n && S.pieces.every((c) => !c.damaged.length && !c.extra && c.words) && said([S.text.files, S.text.folders]) === said([t.files.map((f) => [f.path, f.size, f.time]), t.folders])) { temps.forEach((o, i) => { if (disk.isFile(o)) disk.move(o, out[i]); }); return end(); }
    }
    free();
    if (t.kind === 'folder') for (const f of folders) if (key(f + path.sep).startsWith(key(p + path.sep))) throw fault('PLACE', f, 'The pieces cannot lie within the folder itself.');
    this.busy(t.bytes); this.begin('laying into places', 2 * t.bytes + 2 * R * k * B + n * size); const made = [], hands = [], wrong = () => fault('CLOSE', p, 'The pieces do not bring it back as it was. None was kept.');
    try {
      for (const f of new Set(folders)) { made.push(...disk.makeFolder(f)); disk.needs(f, folders.filter((x) => x === f).length * size + 1e6); }
      const digests = Buffer.concat(t.files.map((f) => disk.digest(f.from, (m) => this.went(m)))), record = Buffer.concat([number(q.text.length), q.text, digests]), id = sha(record).subarray(0, 16);
      const g = Math.max(1, Math.min(R, Math.floor(BATCH / (k * B + n * step)))), own = { at: 0, size: 128 }, data = 128 * crew.size, leaves = data + g * k * B, seals = leaves + g * n * step, seen = seals + g * n * 32, L = crew.room(seen + 32 * F), lines = this.scribe(row);
      for (const o of temps) hands.push(disk.create(o));
      for (let r = 0; r < R; r += g) {
        const many = Math.min(g, R - r), length = many * k * B, from = r * k * B, view = L.bytes.subarray(data, data + length), { head, a, b } = split(from, length, Q, row.size);
        if (head) record.copy(view, 0, from, from + head); if (head < length) row.read(a, view.subarray(head));
        crew.run([['curve', { from: data, size: B, k, to: leaves + HEAD, step, xs: Array.from({ length: n }, (_, i) => i + 1), many }]], own, head < length || r + g >= R ? lines(a, b, data + head, seen) : []);
        for (let i = 0; i < many; i++) for (let x = 1; x <= n; x++) begin(L.bytes, leaves + (i * n + x - 1) * step, FORM, id, [r + i, R, x, n, k, B, Q, 0, 1]);
        seal(this, L, own, leaves, step, many * n, seals); this.went(length);
        for (let i = 0; i < many; i++) hands.forEach((h, x) => disk.write(h, L.bytes.subarray(leaves + (i * n + x) * step, leaves + (i * n + x + 1) * step), SPACE + (r + i) * step));
      }
      disk.shut(); this.still(t); if (!L.bytes.subarray(seen, seen + 32 * F).equals(digests)) throw fault('BUSY', p, `${t.name} was changed while it was read. Try again when nothing writes to it.`);
      for (const [i, h] of hands.entries()) { disk.write(h, words.piece(JSON.parse(q.text), { x: i + 1, n, k }), 0); disk.press(h); disk.close(h); hands[i] = null; }
      /* Before a piece leaves: is each of them whole, and do they bring all of it back, each row from another choice of places? */
      const S = this.written(temps, p), again = this.scribe(row), sums = Buffer.alloc(32 * F), wide = Math.floor((n - 1) / (k - 1)), choice = (r) => Array.from({ length: k }, (_, i) => ((r + i * (1 + (r % wide))) % n) + 1);
      if (S.pieces.length !== n || S.pieces.some((c) => c.damaged.length || !c.words)) throw wrong();
      this.join(S, choice, ({ from, bytes, at, room, L: M, last }) => {
        const { head, a, b } = split(from, bytes.length, Q, row.size); if (head && !bytes.subarray(0, head).equals(record.subarray(from, from + head))) throw wrong();
        const l = head < bytes.length || last ? again(a, b, at + head, room) : []; crew.run([], own, l); for (const [, , o] of l) if (o !== null) M.bytes.copy(sums, o - room, o, o + 32);
      }, 32 * F);
      if (!sums.equals(digests)) throw wrong(); free();
    } catch (e) { disk.shut(); for (const h of hands) if (h !== null) disk.close(h); disk.clear(temps); disk.unmake(made); throw e; }
    disk.shut(); try { temps.forEach((o, i) => disk.move(o, out[i])); } catch (e) { throw fault(e.code, e.file, `${plain(e).message} All pieces are made, but not all have their names yet. Begin again, and they get them.`); } return end();
  },

  /* ---- pieces that are here ------------------------------------------------------------------------------------ */

  /* paths: pieces, or folders that hold some. Those that belong together are taken together; two of the same place, both damaged, fill each other's gaps. */
  pieces(paths) {
    const { disk } = this, files = [], sets = new Map(), strange = [], held = [], given = [].concat(paths).map((x) => path.resolve(x)), inside = (p, end) => disk.fs.readdirSync(p).filter((x) => x.toLowerCase().endsWith(end)).sort().map((x) => path.join(p, x));
    for (const p of given.flatMap((x) => (disk.isFolder(x) ? inside(x, PART + HEALING).map((y) => y.slice(0, -HEALING.length)) : [x]))) { const q = beside(p, HEALING); if (!disk.there(p) && disk.isFile(q)) try { for (const c of kinds(this, q, SPACE, FORM)) if (!c.damaged.length && !c.extra) { disk.shut(); disk.move(q, p); break; } } catch { /* another time, then */ } }      // it was made, and only had not taken its place when the power went
    for (const p of given) if (disk.isFolder(p)) files.push(...inside(p, PART).filter((x) => !this.diary.isKept(x))); else if (disk.isFile(p)) files.push(p); else throw fault('NONE', p, `There is nothing at ${p}.`);
    if (!files.length) throw fault('NOPIECE', '', 'There is no piece in this folder.');
    for (const p of new Set(files)) { let all; try { all = [...kinds(this, p, SPACE, FORM)]; } catch (e) { if (!HELD.has(e.code)) throw e; held.push(p); continue; } if (!all.length) strange.push(p); for (const c of all) { const id = c.id.toString('hex'); if (sets.has(id)) sets.get(id).push(c); else sets.set(id, [c]); } }
    if (!sets.size) throw held.length ? shut(held[0]) : fault('NOPIECE', files[0], files.length === 1 ? `${path.basename(files[0])} is not a piece, or nothing in it is whole any more.` : 'None of these files is a piece in which something is whole.');
    const kindsOf = (s) => new Set(s.map((c) => c.x)).size, [mine, ...others] = [...sets.values()].sort((a, b) => kindsOf(b) - kindsOf(a) || b.length - a.length), { id, k, n, B, R, Q } = mine[0]; mine.sort((a, b) => a.x - b.x);
    const S = { id, k, n, B, R, Q, pieces: mine, strange, held, others: others.flat().map((c) => c.path), by: Array.from({ length: R }, () => []), short: [], spare: Infinity, text: null };
    for (const c of mine) for (const r of c.found.keys()) if (!S.by[r].some((o) => o.x === c.x)) S.by[r].push(c);
    S.by.forEach((l, r) => { S.spare = Math.max(0, Math.min(S.spare, l.length - k)); if (l.length < k) S.short.push(r); });
    for (const c of mine) { c.front = Buffer.alloc(SPACE); try { disk.read(c.path, c.front, 0); } catch { c.front.fill(0); } c.says = words.nameOn(c.front); }
    const rows = Math.ceil(Q / (k * B)); if (!S.short.some((r) => r < rows)) this.recordOf(S, rows);
    for (const c of mine) c.words = S.text ? c.front.equals(words.piece(S.text, c)) : words.alone(c.front, c);
    disk.shut(); return S;
  },
  /* What was just written, read again from the disk. */
  written(paths, of) { try { return this.pieces(paths); } catch (e) { throw e.code === 'NOPIECE' ? spoiled(of) : e; } },
  recordOf(S, rows) {
    const parts = [], no = () => fault('UNREADABLE', S.pieces[0].path, 'The record of these pieces does not close.'); this.join(S, null, ({ bytes }) => parts.push(Buffer.from(bytes)), 0, rows);
    const record = Buffer.concat(parts).subarray(0, S.Q); if (!sha(record).subarray(0, 16).equals(S.id)) throw no();
    const { J, text } = read(record, no), files = text.files.length; if (4 + J + 32 * files !== S.Q || S.Q + text.bytes > S.R * S.k * S.B) throw no(); S.text = text; S.digests = record.subarray(4 + J);
  },
  /* Puts rows together again and hands them on, one stretch of the whole after the other. pick(r) names the places for row r; without
     it the first whole ones are taken. more: so many bytes of the shared memory, at `room`, are left to whoever gets them. */
  join(S, pick, each, more = 0, rows = S.R) {
    const { disk, crew } = this, { k, B, by } = S, g = Math.max(1, Math.min(rows, Math.floor(BATCH / 2 / (k * B)))), at = 128 * crew.size, to = at + g * k * B, room = to + g * k * B, L = crew.room(room + more), known = new Map();
    const factors = (xs) => { const name = xs.join(); if (!known.has(name)) known.set(name, back(xs).map((f) => Array.from(f))); return known.get(name); };
    for (let r = 0; r < rows; r += g) {
      const many = Math.min(g, rows - r), jobs = [];
      for (let i = 0; i < many; i++) {
        const l = by[r + i], some = pick ? pick(r + i).map((x) => l.find((c) => c.x === x)) : l.slice(0, k), from = some.map((_, a) => at + (i * k + a) * B); some.forEach((c, a) => disk.read(c.path, L.bytes.subarray(from[a], from[a] + B), c.found.get(r + i) + HEAD));
        factors(some.map((c) => c.x)).forEach((f, d) => jobs.push([to + (i * k + d) * B, from, f]));
      }
      crew.run([['sum', { size: B, list: jobs }]], { at: 0, size: 128 }); each({ from: r * k * B, bytes: L.bytes.subarray(to, to + many * k * B), at: to, room, L, first: r, many, last: r + g >= rows }); this.went(many * k * B);
    }
  },
  weight(paths) { let n = 0; for (const p of [].concat(paths)) try { n += this.disk.isFolder(p) ? 1e7 : this.disk.size(p); } catch { /* said later */ } return n; },
  lookPlaces(paths) { this.busy(this.weight(paths)); this.begin('looking', 1); const S = this.pieces(paths); this.tell(1, 'done'); return reportOf(S); },

  /* ---- bringing back --------------------------------------------------------------------------------------------- */

  gather(paths, { to = null } = {}) {
    const { disk } = this, first = path.resolve([].concat(paths)[0]); this.busy(this.weight(paths)); this.begin('gathering', 1); const S = this.pieces(paths); enough(S); const { text, digests, Q } = S, folder = text.kind === 'folder';
    const near = disk.isFolder(first) ? first : path.dirname(first), home = path.resolve(to || (near.endsWith(`, ${S.n} places`) ? path.dirname(near) : near)), { name, ext } = folder ? { name: text.name, ext: '' } : path.parse(text.name);
    const free = () => { let o = path.join(home, text.name); for (let i = 1; disk.there(o); i++) o = path.join(home, `${name} (gathered ${day(this.now())}${i > 1 ? ', ' + i : ''})${ext}`); return o; };      // nothing that is there is ever overwritten
    const [temp, stale] = disk.nest(free()), files = text.files.map(([p, size, time], i) => ({ path: p, size, time, full: folder ? path.join(temp, ...p.split('/')) : temp, digest: digests.subarray(32 * i, 32 * i + 32) })), row = new Row(disk, files), written = []; let h = null, now = null;
    const close = () => { if (h !== null) { const x = h; h = null; disk.press(x); disk.close(x); } }, hand = (f) => { if (now !== f) { close(); now = f; made.push(...disk.makeFolder(path.dirname(f.full))); h = disk.create(f.full); written.push(f.full); } return h; };
    this.begin('gathering', S.R * S.k * S.B + text.bytes); const made = disk.makeFolder(home); let out = null;
    try {
      disk.needs(home, text.bytes + 1e6);
      if (folder) for (const d of ['', ...text.folders]) made.push(...disk.makeFolder(path.join(temp, ...d.split('/')))); for (const f of files) if (!f.size) hand(f);
      this.join(S, null, ({ from, bytes }) => { const { head, a, b } = split(from, bytes.length, Q, row.size); let at = head; for (const [f, start, n] of row.parts(a, b)) { disk.write(hand(f), bytes.subarray(at, at + n), start); at += n; } }); close(); disk.shut();
      for (const f of files) { if (!disk.digest(f.full, (n) => this.went(n)).equals(f.digest)) throw fault('CLOSE', f.path, `${f.path} came back, but not as it was. It was refused, and nothing was kept.`); disk.fs.utimesSync(f.full, new Date(f.time), new Date(f.time)); }
      for (;;) try { out = free(); disk.move(temp, out); break; } catch (e) { if (e.code !== 'TAKEN') throw e; }      // someone may have laid something there at this very moment
    } catch (e) { disk.shut(); if (h !== null) disk.close(h); disk.clear(written); disk.unmake(made); throw e; }
    this.tell(1, 'done'); return { path: out, stale, name: text.name, kind: text.kind, files: files.length, bytes: text.bytes, made: text.made, report: reportOf(S) };
  },

  /* Makes the piece for place x once more. Is there a damaged one among those given, the new one takes its place, and it is kept. */
  anew(paths, x, { to = null } = {}) {
    const { disk, crew } = this; if (!Number.isInteger(x) || x < 1 || x > MANY) throw fault('PLACES', '', `A place has a number from 1 to ${MANY}.`);
    this.busy(this.weight(paths)); this.begin('making the piece', 1); const S = this.pieces(paths); enough(S); const { text, k, n, B, R, Q, id } = S, step = HEAD + B, size = SPACE + R * step, name = nameOf(text.name, x);
    const ruin = S.strange.find((p) => path.basename(p) === name), mine = S.pieces.filter((c) => c.x === x), old = to ? null : mine.find((c) => !c.damaged.length && !c.extra && c.words) || mine[0] || (ruin && { path: ruin, damaged: [0] });      // of a piece in which nothing is whole any more only the name is left
    const folder = path.resolve(to || path.dirname((old || S.pieces[0]).path)), out = old ? old.path : path.join(folder, name), is = old && disk.face(out), temp = beside(out, HEALING), own = { at: 0, size: 128 }, g = Math.max(1, Math.floor(BATCH / 2 / (k * B)));
    if (old && !old.damaged.length && !old.extra && old.words) return { path: out, place: x, name: text.name, already: true }; if (!old && disk.there(out)) throw fault('PLACE', out, `${out} is there already. Nothing was changed.`);
    this.begin('making the piece', R * k * B + size); const made = disk.makeFolder(folder); let h = null;
    try {
      disk.needs(folder, size + 1e6); h = disk.create(temp);
      this.join(S, null, ({ at, room, L, first, many }) => {
        crew.run([['curve', { from: at, size: B, k, to: room + HEAD, step, xs: [x], many }]], own); for (let i = 0; i < many; i++) begin(L.bytes, room + i * step, FORM, id, [first + i, R, x, n, k, B, Q, 0, 1]);
        seal(this, L, own, room, step, many, room + g * step); disk.write(h, L.bytes.subarray(room, room + many * step), SPACE + first * step);
      }, g * (step + 32));
      disk.write(h, words.piece(text, { x, n, k }), 0); disk.press(h); disk.close(h); h = null; disk.shut();
      const c = this.written([temp], out).pieces[0]; if (c.x !== x || c.damaged.length || c.extra || !c.front.equals(words.piece(text, { x, n, k }))) throw spoiled(out);
    } catch (e) { disk.shut(); if (h !== null) disk.close(h); disk.clear([temp]); disk.unmake(made); throw e; }
    let kept = null; try { if (is && disk.there(out)) { kept = disk.aside(out, `damaged ${day(this.now())}`); this.note([{ of: out, full: out, kept, is }]); disk.replace(out, temp, kept, is); } else disk.move(temp, out); } catch (e) { disk.clear([temp]); this.diary.tidy(out); throw e; }
    this.tell(1, 'done'); return { path: out, place: x, name: text.name, size, kept, further: x > n };
  },
};
