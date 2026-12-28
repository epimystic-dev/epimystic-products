/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict'; /* part of the tests: folders made by chance, their plain copies, a second reader, and sequences of deeds */
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), A = require('../lib/abide.js'), disk = require('./disk.js'), WIN = process.platform === 'win32';
/* Another SEED in the environment makes other folders. LOUD=1 names each failure at once. */
const SEED = +process.env.SEED || 0, began = Date.now(); let good = 0, seed = 0; const bad = [], ok = (c, what) => { if (c) good++; else { bad.push(what); if (process.env.LOUD) console.log('FAILED', what); } return !!c; };
const from = (n) => { seed = (n + 7919 * SEED) >>> 0; }, rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); }, pick = (l) => l[rnd(l.length)];
/* Small pieces and small bundles let small folders show everything that large ones would. */
const K = A.inside.knobs, REAL = { ...K }, SMALL = { text: 8, lists: 8, soft: 3000, dense: 9000, rested: 8000, level: 1, deep: 3, pause: 0, patience: 0, note: 0, window: 5000, open: 20000, shelf: 6 }, setKnobs = (k) => Object.assign(K, k), sha = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 40);
/* a disk made of memory, for everything below M:\ */
const memory = () => { const root = WIN ? 'M:\\' : '/abide-memory/', D = disk(root, A.inside.cut.off); D.top = path.join(root, 'test'); return D; };
const finish = () => { console.log(bad.length ? `${bad.length} FAILED, for example:\n   ${[...new Set(bad)].slice(0, 6).join('\n   ')}` : `${good.toLocaleString('en-US')} checks, all held (${((Date.now() - began) / 1000).toFixed(0)} s)`); process.exitCode = bad.length ? 1 : 0; };

/* ---- folders by chance ---- */
const NAMES = ['a', 'b.txt', 'Read me.md', 'grün', 'कथा.txt', '漢字.txt', 'x.js', 'data.bin', 'src', 'note', 'Z', 'empty', '.hidden', '😀 smile', '__proto__', 'constructor', "it's 100%; (1) & more.csv"], DIRS = ['deep', 'src', 'grün', 'q w'];
const text = (n) => Array.from({ length: n }, () => `line ${rnd(60)} ${rnd(9)}`).join(pick(['\n', '\r\n'])), noise = (n) => { const b = Buffer.alloc(n); for (let i = 0; i < n; i += 32) crypto.createHash('sha256').update(String(rnd(1e9))).digest().copy(b, i); return b; };
const content = () => { const k = rnd(12); if (!rnd(25)) return rnd(2) ? Buffer.from(text(2500)) : noise(20000 + rnd(20000)); return k < 1 ? Buffer.alloc(0) : k < 3 ? noise(1 + rnd(2500)) : k < 4 ? Buffer.alloc(rnd(6000)) : Buffer.from(text(rnd(k < 9 ? 30 : 500))); };
function tree(root) { fs.mkdirSync(root, { recursive: true }); for (let i = 0; i < 4 + rnd(12); i++) { const d = path.join(root, ...Array.from({ length: rnd(4) }, () => pick(DIRS))); try { fs.mkdirSync(d, { recursive: true }); } catch { continue; } const f = path.join(d, pick(NAMES)); if (fs.existsSync(f)) continue; if (rnd(8)) fs.writeFileSync(f, content()); else fs.mkdirSync(f); } }
const all = (root) => { const f = [], d = []; (function w(r) { for (const e of fs.readdirSync(path.join(root, r), { withFileTypes: true })) { const p = r ? r + '/' + e.name : e.name; if (e.isDirectory()) { d.push(p); w(p); } else f.push(p); } })(''); return { f, d }; };
function change(root, n = 1 + rnd(6)) {
  for (let i = 0; i < n; i++) {
    const { f, d } = all(root), how = rnd(12), at = (p) => path.join(root, ...p.split('/')), dir = d.length && rnd(3) ? pick(d) : '';
    try {
      if (how < 2) fs.writeFileSync(at(path.posix.join(dir, pick(NAMES) + rnd(5))), content());
      else if (how < 5 && f.length) { const p = at(pick(f)), b = fs.readFileSync(p), x = rnd(b.length + 1), y = rnd(3) ? x : Math.min(b.length, x + rnd(300)); fs.writeFileSync(p, Buffer.concat([b.subarray(0, x), Buffer.from(rnd(4) ? `put in ${rnd(999)}\n` : ''), b.subarray(y)])); }
      else if (how === 5 && f.length) fs.writeFileSync(at(pick(f)), content());
      else if (how === 6 && f.length) fs.rmSync(at(pick(f)));
      else if (how === 7 && f.length) { const a = pick(f), b = path.posix.join(dir, 'moved' + rnd(9)); if (!fs.existsSync(at(b))) fs.renameSync(at(a), at(b)); }
      else if (how === 8) fs.mkdirSync(at(path.posix.join(dir, 'folder' + rnd(5), 'in')), { recursive: true });
      else if (how === 9 && d.length) fs.rmSync(at(pick(d)), { recursive: true });
      else if (how === 10 && f.length) { const p = pick(f); fs.rmSync(at(p)); fs.mkdirSync(at(p)); fs.writeFileSync(at(p + '/inside'), 'x'); }
      else if (how === 11 && d.length) { const p = pick(d); fs.rmSync(at(p), { recursive: true }); fs.writeFileSync(at(p), 'now a file'); }
    } catch (e) { if (!['ENOENT', 'EISDIR', 'EPERM', 'EEXIST', 'ENOTDIR'].includes(e.code)) throw e; }
  }
}
/* the plain copy that is kept beside: everything in a folder, in memory */
function plain(root) { const o = new Map(); (function w(r) { for (const e of fs.readdirSync(path.join(root, r), { withFileTypes: true })) { const p = r ? r + '/' + e.name : e.name, f = path.join(root, p); if (e.isDirectory()) { o.set(p, 'folder'); w(p); } else { const s = fs.lstatSync(f); o.set(p, { d: fs.readFileSync(f), m: Math.round(s.mtimeMs), ro: !(s.mode & 0o200) }); } } })(''); return o; }
const sameFile = (x, y, times = true) => !!x && !!y && (x === 'folder' || y === 'folder' ? x === y : x.d.equals(y.d) && (!times || x.m === y.m) && x.ro === y.ro);
const alike = (a, b, times = true) => a.size === b.size && [...a].every(([p, x]) => sameFile(x, b.get(p), times));
/* everything a moment holds, read through Abide but not laid on a disk */
function inside(S, m) { const o = new Map(); (function w(at, depth, names) { for (const e of A.entries(S, depth, names)) { if (e[0] === 'd') { o.set(at + e[1], 'folder'); w(`${at}${e[1]}/`, e[4], e[5]); } else o.set(at + e[1], e[0] === 'x' || e[0] === 'l' ? e[0] : { d: A.whole(S, e[5], e[6]), m: e[3], ro: !(parseInt(e[4], 8) & 0o200) }); } })('', ...m.root); return o; }

/* A second reader, written only from the READ ME that lies in every store. It shares no line with the program. */
function second(dir) {
  const got = new Map(), moments = [];
  for (const f of fs.readdirSync(path.join(dir, 'pieces'))) {
    if (!/^[0-9a-f]{40}\.(pieces|lists|lists\.again)$/.test(f)) continue; const b = fs.readFileSync(path.join(dir, 'pieces', f)); if (sha(b) !== f.slice(0, 40) || b.toString('latin1', 0, 6) !== 'ABIDE1') continue;
    const n = b.readUInt32LE(12), start = 40 + 24 * n; let body = b.subarray(start, start + b.readUInt32LE(16)); if (b[6]) body = zlib.zstdDecompressSync(body);
    for (let i = 0, at = 0; i < n; i++) { const l = b.readUInt32LE(20 + 24 * i), d = body.subarray(at, at + l), name = b.toString('hex', 24 + 24 * i, 44 + 24 * i); at += l; if (sha(d) === name) got.set(name, d); }
  }
  const read = (depth, names) => Buffer.concat((names.match(/.{40}/g) || []).map((x) => { const d = got.get(x); if (!d) throw new Error('missing ' + x); return depth ? read(depth - 1, d.toString('hex')) : d; })), used = new Set(), use = (depth, names) => { for (const x of names.match(/.{40}/g) || []) { used.add(x); if (depth) use(depth - 1, got.get(x).toString('hex')); } };
  for (const f of fs.readdirSync(path.join(dir, 'moments'))) { const b = fs.readFileSync(path.join(dir, 'moments', f)); if (sha(b) !== f.slice(-45, -5)) continue; const m = JSON.parse(b), o = new Map(); used.add(f.slice(-45, -5)); (function w(at, depth, names) { use(depth, names); const t = read(depth, names).toString(); for (const l of t ? t.split('\n') : []) { const e = JSON.parse(l); if (e[0] === 'd') { o.set(at + e[1], 'folder'); w(`${at}${e[1]}/`, e[4], e[5]); } else if (e[0] === 'x' || e[0] === 'l') o.set(at + e[1], e[0]); else { use(e[5], e[6]); o.set(at + e[1], { d: read(e[5], e[6]), m: e[3], ro: !(parseInt(e[4], 8) & 0o200) }); } } })('', ...m.root); moments.push({ mark: f.slice(-45, -5), n: m.n, folder: m.folder, all: o }); }
  return { moments, got, used };
}
/* The store holds what its moments need and nothing else. */
const exact = (dir) => { const s = second(dir); return s.got.size === s.used.size && [...s.used].every((x) => s.got.has(x)); };
const leftovers = (dir) => { const o = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) w(path.join(d, e.name)); else if (e.name.endsWith('.new') || e.name === 'lock') o.push(e.name); })(dir); return o; };

/* ---- what changed, by the plain definition ---- */
function plainly(a, b) {
  const went = [], came = [], changed = []; for (const [p, x] of a) { const y = b.get(p); if (x === 'folder' || y === 'folder') { if (x !== 'folder') went.push(p); if (y && y !== 'folder') came.push(p); } else if (!y) went.push(p); else if (!x.d.equals(y.d) || x.ro !== y.ro) changed.push(p); } for (const [p, y] of b) if (y !== 'folder' && !a.has(p)) came.push(p);
  const count = (l, m) => { const o = new Map(); for (const p of l) { const d = m.get(p).d; if (d.length) { const k = sha(d); o.set(k, (o.get(k) || 0) + 1); } } return o; }, x = count(went, a), y = count(came, b); let moved = 0; for (const [k, n] of x) moved += Math.min(n, y.get(k) || 0); return { went, came, changed, moved };
}
function agrees(list, a, b) { const w = plainly(a, b), of = (h) => list.filter((c) => c.how === h && !c.dir), key = (l) => l.sort().join('|'), m = of('moved'); return key(of('changed').map((c) => c.path)) === key(w.changed) && m.length === w.moved && key([...of('ended').map((c) => c.path), ...m.map((c) => c.from)]) === key(w.went) && key([...of('formed').map((c) => c.path), ...m.map((c) => c.path)]) === key(w.came) && m.every((c) => a.get(c.from).d.equals(b.get(c.path).d)); }

/* ==== kept, let go, rested, returned, in any order ================================================================= */
function sequences(D, R, name, end = Infinity) {
  let kept = 0, gone = 0, rests = 0, returns = 0, single = 0, rounds = 0; const top = D ? D.top : fs.mkdtempSync(path.join(os.tmpdir(), 'abide-test-'));
  for (let r = 0; r < R && Date.now() < end; r++) {
    rounds++; if (D) D.wipe(); const base = path.join(top, 'r' + r), dir = path.join(base, 'Abide'), F = [path.join(base, 'work', 'the folder'), path.join(base, 'work', 'कथा & more')], model = []; setKnobs(r % 3 ? SMALL : REAL); F.forEach(tree); let S = A.open(dir, { make: true });
    if (r % 3 === 0) { fs.writeFileSync(path.join(F[0], 'large.txt'), text(9000)); fs.writeFileSync(path.join(F[0], 'photo.jpg'), noise(150000)); }
    for (let i = 0; i < (D ? 16 : 9); i++) {
      const how = rnd(20), f = pick(F), mine = model.filter((m) => m.folder === f), last = mine.at(-1);
      if (how < 11 || !model.length) {
        if (rnd(9)) change(f); const now = plain(f), k = A.keep(S, f, { word: rnd(6) ? '' : 'a word', all: !rnd(5) }), diff = last ? plainly(last.state, now) : null, folders = last && [...last.state].filter((x) => x[1] === 'folder').map((x) => x[0]).sort().join() !== [...now].filter((x) => x[1] === 'folder').map((x) => x[0]).sort().join();
        if (k.nothing) { ok(diff && !diff.went.length && !diff.came.length && !diff.changed.length && !folders, 'nothing changed, says Abide, but something did'); continue; } ok(agrees(k.changes, last ? last.state : new Map(), now), `what changed is said rightly: ${JSON.stringify(k.changes.slice(0, 6))}`); ok(k.moment.files === [...now.values()].filter((x) => x !== 'folder').length && k.moment.n > (last ? last.n : 0), 'the count and the number'); model.push({ mark: k.moment.mark, n: k.moment.n, folder: f, state: now }); kept++;
      } else if (how < 14) { const go = []; for (let j = 0; j < 1 + rnd(3) && model.length; j++) go.push(model.splice(rnd(model.length), 1)[0]); A.letGo(S, go.map((m) => m.mark)); gone += go.length; ok(exact(dir), 'letting go took exactly what nobody needs'); }
      else if (how < 16) { A.rest(S); rests++; ok(exact(dir), 'after the rest the store holds what is needed and nothing else'); }
      else if (how < 17) S = A.open(dir);
      else if (how < 18) { const c = A.check(S); ok(c.whole && c.sound && c.tested && !c.strange.length && c.moments.length === model.length, 'the check finds everything whole'); }
      else {
        const m = pick(model), rec = [...S.moments.values()].find((x) => x.mark === m.mark), p = rnd(2) && m.state.size ? pick([...m.state.keys()]) : '', before = new Map([...plain(path.dirname(m.folder))]), g = A.giveBack(S, rec, { path: p }), x = p ? m.state.get(p) : null; if (p) single++; else returns++;
        if (p && x !== 'folder') { const s = fs.lstatSync(g.to); ok(fs.readFileSync(g.to).equals(x.d) && Math.round(s.mtimeMs) === x.m && g.closed, `one file back: ${p}`); } else { const want = new Map(!p ? m.state : [...m.state].filter(([q]) => q.startsWith(p + '/')).map(([q, y]) => [q.slice(p.length + 1), y])); ok(alike(plain(g.to), want) && g.closed, `returned exactly: ${p || 'all of it'}`); }
        const rel = path.relative(path.dirname(m.folder), g.to).split(path.sep).join('/'), after = plain(path.dirname(m.folder)); ok(!before.has(rel) && [...before].every(([q, y]) => sameFile(y, after.get(q))), 'nothing that was there was written over'); fs.rmSync(g.to, { recursive: true });
      }
    }
    /* at the end each moment that is left, by Abide itself, by the second reader, and laid on the disk */
    const s = second(dir); ok(s.moments.length === model.length && exact(dir) && !leftovers(dir).length, 'the store holds these moments and nothing more');
    for (const m of model) { const rec = [...S.moments.values()].find((x) => x.mark === m.mark); ok(alike(inside(S, rec), m.state), 'a moment is as it was'); ok(alike(s.moments.find((x) => x.mark === m.mark).all, m.state), 'the second reader finds the same'); const g = A.giveBack(S, rec, { to: path.join(base, 'back', String(m.mark)) }); ok(alike(plain(g.to), m.state) && g.closed && !g.lost.length, 'laid on the disk it is as it was'); returns++;
      if (m.state.size) { const p = pick([...m.state.keys()]), x = m.state.get(p), h = A.giveBack(S, rec, { path: p, to: path.join(base, 'parts', String(m.mark)) }); ok(h.closed && (x === 'folder' ? alike(plain(h.to), new Map([...m.state].filter(([q]) => q.startsWith(p + '/')).map(([q, y]) => [q.slice(p.length + 1), y]))) : fs.readFileSync(h.to).equals(x.d)), `a part of it: ${p}`); single++; } }
    /* any two moments compared, and the lives of files, against the plain definition */
    const f = F[0], L = A.momentsOf(S, f), st = L.map((m) => model.find((x) => x.mark === m.mark).state); for (let i = 0; i < 4 && L.length > 1; i++) { const a = rnd(L.length), b = rnd(L.length); ok(agrees(A.compare(S, L[a].root, L[b].root).list, st[a], st[b]), 'any two moments compared'); }
    if (L.length) for (const p of [...new Set(st.flatMap((x) => [...x].filter((y) => y[1] !== 'folder').map((y) => y[0])))].slice(0, 12)) { const l = A.life(S, L, p); let k = L.length - 1; while (!st[k].get(p) || st[k].get(p) === 'folder') k--; ok(l.every((x, i) => (x.path ? st[i].get(x.path) && st[i].get(x.path) !== 'folder' && st[i].get(x.path).d.length === x.size && (x.how !== 'stays' || (l[i - 1].path === x.path && sameFile(st[i - 1].get(x.path), st[i].get(x.path), false))) : i > k || !st[i].get(p) || st[i].get(p) === 'folder')) && l[k].path === p, `the life of ${p}`); }
    for (const w of ['line', 'txt', 'grün', 'src a']) { const want = new Set(st.flatMap((x) => [...x.keys()].filter((p) => w.split(' ').every((y) => p.toLowerCase().includes(y))))), have = A.search(S, L, w); ok(have.length === want.size && have.every((x) => want.has(x.path) && x.in.join() === L.filter((_, i) => st[i].has(x.path)).map((m) => m.n).join()), `searching for ${w}`); }
    A.letGo(S, [...S.moments.values()].map((m) => m.mark)); ok(second(dir).got.size === 0 && !fs.readdirSync(path.join(dir, 'pieces')).length, 'when all are let go nothing is left');
  }
  if (!D) fs.rmSync(top, { recursive: true, force: true }); console.log(`${name}: ${rounds} stores by chance, ${kept} moments kept, ${gone} let go, ${rests} rests, ${returns} returned whole and ${single} in part, each compared with its plain copy`);
}

module.exports = { A, WIN, ok, from, rnd, pick, REAL, SMALL, setKnobs, sha, memory, finish, text, noise, content, tree, all, change, plain, sameFile, alike, inside, second, exact, leftovers, plainly, agrees, sequences };
