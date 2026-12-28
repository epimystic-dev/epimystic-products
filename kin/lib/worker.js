/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* Holds everything Kin has gathered, in memory only, and answers questions about it. It reads files and never writes one. */
const { parentPort } = require('worker_threads'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Kin } = require('./kin.js'), { text, KNOWN } = require('./read.js');

const LEAVE = new Set(['node_modules', '__pycache__', '$recycle.bin', 'system volume information', 'venv', 'site-packages']), MOST_FILES = 30000, MOST_TEXT = 220e6;
const CLOSED = 'folder it may not look into'; let kin = null, seen = null, run = 0, S = none('empty');
function none(phase) { return { phase, share: 0, files: 0, passages: 0, words: 0, left: [], full: null, kinship: false, at: null }; }
const pause = () => new Promise((r) => setImmediate(r));

/* The files in the folders. Links are not followed: one may lead back to its own parent. Only files of a kind that is read count toward the limit. */
async function list(folders, left, late, s) {
  const files = []; let n = 0; for (const root of folders) { const todo = [root]; while (todo.length) {
    const folder = todo.pop(), inner = []; if (++n % 40 === 0) { await pause(); if (late()) return files; } let l; try { l = fs.readdirSync(folder, { withFileTypes: true }); } catch { left(CLOSED, path.basename(folder)); continue; } l.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    for (const e of l) { const p = path.join(folder, e.name); let dir = e.isDirectory(), file = e.isFile(); if (e.isSymbolicLink()) { try { const s = fs.lstatSync(p); if (s.isSymbolicLink()) continue; dir = s.isDirectory(); file = s.isFile(); } catch { continue; } }      // what a cloud keeps can look like a link and is none
      if (e.name.startsWith('.') || e.name.startsWith('~$')) continue; if (dir) { if (!LEAVE.has(e.name.toLowerCase())) inner.push(p); } else if (file) { const ext = path.extname(e.name).toLowerCase(); if (!KNOWN.has(ext)) left('of a kind it does not read', ext || e.name); else if (files.push([p, root]) >= MOST_FILES) { s.full = `There are more than ${MOST_FILES.toLocaleString('en')} files it could read. The rest is left out.`; return files; } } }
    todo.push(...inner.reverse()); } } return files;
}
/* what a file is called, with the folders it lies in, also taken apart where big and small letters or letters and numbers meet: MillStreet2023 */
const called = (p, root) => { const r = path.join(path.basename(root), path.relative(root, p)).replace(/\.[^.\\/]+$/, ''); return r + ' ' + r.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/(\p{L})(\p{N})/gu, '$1 $2').replace(/(\p{N})(\p{L})/gu, '$1 $2'); };
async function gather(folders) {
  const me = ++run, late = () => me !== run, k = new Kin(), same = new Map(), reasons = new Map(); kin = seen = null; S = none(folders.length ? 'reading' : 'empty'); if (!folders.length) return; const s = S;
  const left = (why, name) => { const x = reasons.get(why) || { why, n: 0, names: new Map() }; x.n++; x.names.set(name, (x.names.get(name) || 0) + 1); reasons.set(why, x); }, files = await list(folders, left, late, s); let size = 0, n = 0, last = Date.now(); if (late()) return; k.time = []; k.twin = []; k.paged = [];
  for (const [p, root] of files) {
    if (Date.now() - last > 60) { s.share = n / files.length; await pause(); if (late()) return; last = Date.now(); } n++; const r = text(p); if (r.why) { left(r.why, path.basename(p)); continue; }
    const h = crypto.createHash('sha256').update(r.text).digest('base64'); if (same.has(h)) { const f = same.get(h); k.twin[f].push(p); k.also(f, called(p, root)); continue; } if ((size += r.text.length) > MOST_TEXT) { s.full = `There is more text than it can hold at once. ${(files.length - n + 1).toLocaleString('en')} files are left out.`; break; } same.set(h, k.files.length); k.twin.push([]); k.time.push(r.time); k.paged.push(r.paged); k.add({ path: p, folder: root, text: r.text, name: called(p, root) });
  }
  s.left = [...reasons.values()].sort((a, b) => b.n - a.n).map(({ why, n, names }) => ({ why: why === CLOSED && n > 1 ? 'folders it may not look into' : why, n, names: [...names].sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]), more: names.size > 4 })); s.files = k.files.length; s.passages = k.P.length; s.at = Date.now(); if (!k.P.length) { s.phase = 'nothing'; return; } k.weigh(); s.words = k.total; if (late()) return; kin = k; s.phase = 'kinship'; s.share = 0; await pause();
  await k.bind((x) => { s.share = x; if (late()) throw new Late(); }); s.kinship = !!k.PV; s.phase = 'ready';
}
class Late extends Error {}                                             // the folders were changed while it was still learning

/* How a file stands now. A drive that has gone away answers only after many seconds; then its files are not asked for a while. */
const away = new Map(), stand = (f) => { const { path: p, folder } = kin.files[f], t = Date.now(); if (away.get(folder) > t) return 'cannot be reached at the moment'; try { return fs.statSync(p).mtimeMs !== kin.time[f] ? 'changed since it was read' : null; } catch { return 'not there any more'; } finally { if (Date.now() - t > 500) away.set(folder, Date.now() + 60000); } };
const about = (f) => { const x = kin.files[f]; return { file: f, name: path.basename(x.path), where: path.relative(x.folder, path.dirname(x.path)), path: x.path, now: stand(f), date: kin.time[f], same: kin.twin[f] }; };
/* on which page of a PDF, or on which slide, a passage begins */
const page = (i) => { const p = kin.P[i], { text: t } = kin.files[p.file], what = kin.paged[p.file]; if (!what || !t.includes('\f')) return null; let n = 1; for (let a = t.indexOf('\f'); a >= 0 && a < p.a; a = t.indexOf('\f', a + 1)) n++; return `${what} ${n}`; };
const place = (i, q) => ({ i, text: kin.text(i).replace(/\f/g, '\n').trimEnd(), page: page(i), ...(q ? kin.why(q, i) : { marks: [] }) });
const DO = {
  gather: ({ folders }) => { gather(folders).catch((e) => { if (e instanceof Late) return; kin = null; S = { ...none('trouble'), full: /alloc|memory|string length/i.test(e.message) ? 'There is not enough memory for so much text. Take a folder away, or give it a smaller one.' : e.message }; }); return S; }, state: () => S,
  find: ({ question, more, less, within, limit, skip }) => { if (!kin) return { results: [], unknown: [], rest: false }; const there = (l) => l.filter((i) => i >= 0 && i < kin.N), r = kin.find(question.slice(0, 2000), { more: there(more), less: there(less), within: within && new Set(within), limit, skip }); return { unknown: r.q.unknown, vague: !!r.vague, exact: r.q.exact.length > 0, rest: r.rest, results: r.results.map((x) => ({ ...about(x.file), places: x.places.map((i) => place(i, r.q)) })) }; },
  near: ({ i }) => (kin && i >= 0 && i < kin.N ? kin.near(i, 6).map(([j]) => ({ ...about(kin.P[j].file), places: [place(j)] })) : []),
  groups: () => { if (!kin || !S.kinship) return null; seen ||= kin.groups(); const name = (f) => path.basename(kin.files[f].path), g = (c) => ({ name: c.name || [], count: c.files.length, files: c.inside.length ? undefined : c.files.map((f) => ({ f, name: name(f) })), all: c.files, leads: c.leads === null ? null : { f: c.leads, name: name(c.leads) }, inside: c.inside.map(g) }); return seen ? g(seen) : null; },
  check: () => (kin && S.phase === 'ready' ? kin.check(200) : null), path: ({ f }) => (kin && kin.files[f] ? kin.files[f].path : null),
};
parentPort.on('message', async ({ id, what, with: w }) => { try { parentPort.postMessage({ id, ok: await DO[what](w || {}) }); } catch (e) { parentPort.postMessage({ id, no: e.message }); } });
