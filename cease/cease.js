/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Cease, from the outside.
 *
 *   node cease.js                              opens the page in your browser (or double click CEASE.bat, or drop a folder on it)
 *   node cease.js over "Example Sync"          is it over? Name a program, a word, a folder or a port
 *   node cease.js over --word "Example"        the same for the word itself, and not for a program with a name like it
 *   node cease.js picture "before the trial"   takes a picture of what is alive on this computer
 *   node cease.js between [from] [to]          what came between two pictures. Without names: since the last one until now
 *   node cease.js record "Example Sync"        the same question, answered as a final record
 *   node cease.js list                         the pictures and the questions so far
 *
 * between --all also lists what was left aside. --port 8810 opens the page at another port. A name that begins with a dash stands behind two dashes.
 *
 * Cease ends nothing, switches nothing off and deletes nothing on this computer. All it writes lies in the folder data beside it.
 * It leaves nothing running either: the page keeps a line open to it, and when no page has been open for ten minutes it ends itself.
 */
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), { spawn, execFile } = require('child_process'), L = require('./lib/look.js'),
  C = require('./lib/cease.js'), { understand } = require('./lib/words.js'), die = (no) => { console.error(no); process.exit(1); };
let asked = null; try { asked = understand(process.argv.slice(2), process.env); } catch (e) { die(e.message); } const { what, verb, rest, flag, port: PORT } = asked;
/* what CEASE.bat handed over is not passed on to anything that is started from here */
for (const k of Object.keys(process.env)) if (/^CEASE_(LINE|WORDS|WORD_\d+)$/i.test(k)) delete process.env[k];
const DATA = process.env.CEASE_DATA || path.join(__dirname, 'data'), ALONE = +process.env.CEASE_ALONE || 6e5, low = L.low;

/* ---- what is kept ---------------------------------------------------------------------------------------- */

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/* A file is either the old one or the new one, never half of one. A virus scanner may hold it for a moment; that passes. */
function write(f, v) {
  const t = `${f}.${process.pid}.new`;
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true }); const h = fs.openSync(t, 'w'); try { fs.writeFileSync(h, JSON.stringify(v)); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    for (let i = 0; ; i++) try { return fs.renameSync(t, f); } catch (e) { if (i > 7 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; sleep(15 * 2 ** i); }
  } catch (e) {
    try { fs.rmSync(t, { force: true }); } catch { /* it stays beside the good one */ }
    throw new Error(e.code === 'ENOSPC' ? 'The disk is full. So nothing could be kept, and Cease cannot answer.' : `Nothing can be written into ${DATA}. Cease needs that for its pictures. Put its folder where you may write, for example into your documents.`);
  }
}
const array = Array.isArray, text = (x) => typeof x === 'string', some = (x, f) => x === undefined || (array(x) && x.every(f)), read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } },
  /* A picture that is damaged inside, or was made by a later Cease, is passed over like one that cannot be read. Otherwise one bad file would stop every question. */
  sound = (p) => !!p && p.v === 1 && Number.isFinite(p.at) && !!p.folders && typeof p.folders === 'object' && !!p.sources && array(p.things)
    && p.things.every((t) => t && Object.hasOwn(C.TRAITS, t.k) && text(t.id) && text(t.name) && ['at', 'maker', 'says', 'product', 'in'].every((k) => t[k] === undefined || text(t[k])) && ['uses', 'again', 'needs', 'serves'].every((k) => some(t[k], text)) && ['pids', 'up', 'since', 'ports'].every((k) => some(t[k], Number.isFinite))),
  ID = /^[a-z]-\d{8}-\d{6}-[0-9a-f]{4}$/;
function shelf(kind) {
  const dir = path.join(DATA, kind), at = (id) => { if (!ID.test(String(id))) throw new Error('There is nothing of this name.'); return path.join(dir, id + '.json'); }, kept = new Map();
  return { put: (v) => { write(at(v.id), v); kept.delete(v.id); return v; }, get: (id) => {
    let v = kept.get(id); if (!v) { v = read(at(id)); if (kind === 'pictures' && !sound(v)) v = null; if (v && kind === 'pictures') { if (kept.size > 7) kept.delete(kept.keys().next().value); kept.set(id, v); } }
    if (!v) throw new Error('This is not there any more, or it cannot be read.'); return v;
  }, ids: () => {
    try { return fs.readdirSync(dir).filter((n) => n.endsWith('.json') && ID.test(n.slice(0, -5))).map((n) => n.slice(0, -5)).sort(); } catch { return []; }
  }, drop: (id) => { fs.rmSync(at(id), { force: true }); kept.delete(id); } };
}
const name = (letter, at = Date.now()) => {
  const d = new Date(at), n = (x, k = 2) => String(x).padStart(k, '0');
  return `${letter}-${n(d.getFullYear(), 4)}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}-${crypto.randomBytes(2).toString('hex')}`;
};

/*
 * A desk is a computer to look at and the place where the answers are kept. There are two: this computer with the folder data, and the example,
 * a made-up computer that lives only in memory. For the tests a made-up computer can take the place of this one (CEASE_MADE_UP names it).
 */
function desk({ look, sizes, second, pictures, asked, records, there = () => false, has = null, example = false }) {
  const D = { doing: null, example }; let mine = ''; const notes = new Map(), note = (id) => {
    if (!notes.has(id)) { const p = pictures.get(id); notes.set(id, { id, name: p.name || '', at: p.at, n: p.things.length, took: p.took, auto: !!p.auto, of: (p.home || '') + '|' + low(p.folders.UserProfile || '') }); } return notes.get(id);
  }, list = () => pictures.ids().map((id) => { try { return note(id); } catch { return null; } }).filter(Boolean).sort((a, b) => a.at - b.at);
  const one = async (f) => {
    if (D.doing) throw new Error('Cease is looking already. Wait a moment.'); D.doing = { what: '', n: 0, of: 14, since: Date.now() }; try { return await f(); } finally { D.doing = null; }
  },
    take = async (called) => {
    const p = L.shape(await look((w, n, of) => { D.doing = { ...D.doing, what: w, n, of }; })); p.id = name('p', p.at); p.name = String(called || '').trim().slice(0, 100); mine = mark(p); return p;
  };
  /* A folder of Cease may be carried to another computer, or be used by two people. What was alive there has not ended here. Pictures from before this was written down have no mark.
     Which computer this one is, is known only when it has been looked at. */
  const alien = (of, now) => !!of && !!now && !of.startsWith('|') && !now.startsWith('|') && of !== now, mark = (p) => (p.home || '') + '|' + low(p.folders.UserProfile || '');
  /* The older pictures, the newest first. A few are enough to know what belonged to a thing: those that a person took on purpose, the last ones, and the first. */
  const older = (now) => {
    const l = list().filter((p) => p.at < now.at && !alien(p.of, mark(now))).reverse(), own = l.filter((p) => !p.auto),
      take = new Set([...own.slice(0, 6), own.at(-1), ...l.filter((p) => p.auto).slice(0, 3), l.at(-1)]);
    return l.filter((p) => take.has(p)).map((p) => pictures.get(p.id));
  };
  /* A picture taken for a question is kept too, because the question can then say later what has stopped. Of these only the first and the last twelve stay. */
  const save = (p, about) => {
    if (about) { p.auto = true; p.name = `asked about ${about}`; } pictures.put(p); const l = list().filter((x) => x.auto);
    for (const x of l.slice(1, -12)) { pictures.drop(x.id); notes.delete(x.id); } return p;
  };
  const more = (S, parts) => ({ parts, there: there(S.folder), has: S.folder && has ? (p) => has(S.folder, p) : null }), weigh = async (a, S, now, before, parts) => {
    if (a.verdict === 'ended' || a.verdict === 'resting') {
      const names = new Set([...a.ended.filter((x) => x.k === 'run').map((x) => low(x.name)), ...S.exes.map((e) => e + '.exe')]),
        seen = (n) => now.things.some((t) => t.k === 'run' && low(t.name) === n),
        telling = [...names].filter((n) => !C.words(n.replace(/\.exe$/, '')).every((w) => w.length < 3) && !L.hand(n) && !seen(n));
      const ran = telling.length ? await second(telling) : []; if (ran === null) a.dark.unshift('A second look with another means of Windows gave no answer. So this rests on one look.');
      else if (ran.length) {
        S = C.scopeOf(S.way, [now, ...before]); a = C.over(S, now, before, { ran, ...more(S, parts) });
      } else if (telling.length && a.verdict === 'ended') a.dark.unshift('It was looked at twice, by two different means of Windows. The second one saw nothing of it either.');
    }
    const until = Date.now() + 9000; for (const x of [...a.lies, ...a.stays].filter((y) => y.k === 'folder').slice(0, 14)) x.size = await sizes(x.at, until); return a;
  };
  const answer = async (q, now, before) => {
    if (q.of && alien(q.of, mark(now))) throw new Error('This was asked on another computer, or by another person. Ask it anew here.'); q.of = mark(now);
    const S = C.scopeOf(q.way, [now, ...before]); let a = await weigh(C.over(S, now, before, more(S, q.parts)), S, now, before, q.parts);
    const last = q.looks.at(-1), living = [...a.runs, ...a.again, ...a.undoing];
    /* An end was found before, and now something is alive: either it has begun anew, or the end was called too early. */
    if (last && last.verdict === 'ended' && living.length) {
      let then = null; try { then = new Set(pictures.get(last.picture).things.map(C.key)); } catch { /* that picture was deleted */ }
      const fresh = living.filter((x) => then && !then.has(x.key));
      a.turn = fresh.length || !then ? 'It had ended, and something has begun anew since then. That is a new beginning and not the old one.'
        : 'The earlier answer came too early: what is alive now was there then.';
    }
    q.looks.push({ at: now.at, picture: now.id, verdict: a.verdict, head: a.head, alive: living.length });
    /* the question remembers by itself what belonged to the thing; it does not need the pictures for it */ q.parts = a.parts; delete a.parts; if (S.listed) q.way.entry = S.listed;
    if (q.way.ids) q.way.things ||= [now, ...before].find((p) => p.id === q.way.from)?.things.filter((t) => q.way.ids.includes(C.key(t))) || []; q.last = a; q.name = a.name; asked.put(q);
    return { id: q.id, looks: q.looks, ...a, way: undefined };
  };
  Object.assign(D, {
    list, older, busy: () => ({ busy: D.doing }), state: () => ({ example, lost: pictures.ids().length - list().length, pictures: list().map(({ of, ...p }) => ({ ...p, other: alien(of, mine) })), asked: asked.ids().map((id) => {
      try {
        const q = asked.get(id); return { id, name: q.name, head: q.last ? q.last.head : '', verdict: q.last ? q.last.verdict : '', at: q.looks.at(-1)?.at || 0 };
      } catch { return null; }
    }).filter(Boolean), records: records.ids().map((id) => {
      try { const r = records.get(id); return { id, title: r.title, head: r.head, at: r.at }; } catch { return null; }
    }).filter(Boolean) }),
    picture: ({ name: n }) => one(async () => {
      const p = pictures.put(await take(n)); return { ...note(p.id), silent: Object.entries(p.sources).filter(([, s]) => s.no).map(([k]) => k) };
    }),
    programs: () => one(async () => {
      /* a list of what was installed last month would leave out what came since, and the last picture may be of another computer */
      const last = list().at(-1), now = !last ? pictures.put(await take('first look')) : !mine || alien(last.of, mine) || Math.abs(Date.now() - last.at) > 36e5 ? save(await take(''), 'the list of programs') : pictures.get(last.id);
      return { list: C.listed([now, ...older(now)]).sort((a, b) => (low(a.name) < low(b.name) ? -1 : 1)) };
    }),
    ask: ({ text, way }) => one(async () => {
      let w = way
        && (
          typeof way.program === 'string' ? { program: way.program } : typeof way.word === 'string' ? { word: way.word } : typeof way.folder === 'string' ? { folder: way.folder }
            : Array.isArray(way.ids) ? { ids: way.ids.map(String), name: String(way.name || 'What came'), from: String(way.from || '') } : null
        );
      text = String(text || '').trim().replace(/^"|"$/g, ''); if (!w && /^\\\\/.test(text)) throw new Error('This folder lies on another computer. Cease looks only at this one.'); if (!w && !text) throw new Error('Write what should be over: a program, a word or a folder.');
      if (!w && /^[a-z]:[\\/]/i.test(text)) w = { folder: L.long(path.win32.normalize(text)) };                    // %TEMP% can hold a short name, C:\Users\EXAMPL~1, and programs are listed under the long one
      const now = await take(''), before = older(now), door = /^(?:port\s*)?(\d{2,5})$/i.exec(text);
      if (!w && door) {
        const t = now.things.find((x) => x.k === 'port' && x.on && x.ports.includes(+door[1])), o = t && C.atlas(now).whose(t);
        if (!t) { save(now, `port ${door[1]}`); throw new Error(`Nothing listens on port ${door[1]} now.`); }
        if (
          !o && (!t.by || t.by === 'System' || C.ofWindows(t, L.low(now.folders.Windows)))
        ) throw new Error(`Port ${door[1]} is held by ${t.by || 'a program that cannot be seen'}. That is a part of Windows.`);
        w = o ? { program: o.id } : { word: t.by };
      }
      if (!w) {
        /* Only a program that is called so is answered for at once. "Opera" may have been removed while Opera GX is still there: then it is asked who is meant. */
        const c = C.choices(text, [now, ...before]), sure = c.filter((x) => x.rank === 0); if (sure.length === 1) w = sure[0].way;
        else if (c.length) { save(now, text); return { choose: sure.length ? sure : c, near: !sure.length, word: text }; } else w = { word: text };
      }
      if (w.ids && !before.some((p) => p.id === w.from) && w.from) throw new Error('The picture this comes from is not there any more.'); save(now, C.scopeOf(w, [now, ...before]).name);
      return answer({ id: name('q'), way: w, name: '', looks: [] }, now, before);
    }),
    again: ({ id }) => one(async () => {
      const q = asked.get(id), now = await take(''), before = older(now); save(now, q.name); return answer(q, now, before);
    }), asked: ({ id }) => { const q = asked.get(id); return { id: q.id, looks: q.looks, ...q.last, way: undefined }; },
    between: ({ from, to }) => one(async () => {
      const l = list(); if (l.length < 2 && !(l.length && !to)) throw new Error('Two pictures are needed. Take another one.');
      const b = to ? pictures.get(to) : l.length > 1 ? pictures.get(l.at(-1).id) : pictures.put(await take('')),
        was = list().filter((p) => p.at < b.at && !alien(p.of, mark(b))).at(-1); if (!from && !was) throw new Error('Two pictures of this computer are needed. Take another one.');
      const a = pictures.get(from || was.id);
      if (a.at > b.at) throw new Error('The first picture must be the older one.'); if (alien(mark(a), mark(b))) throw new Error('These two pictures are of different computers, or of different people. So nothing can be said about what came between them.'); return C.between(a, b, older(a));
    }),
    see: ({ id }) => C.whole(pictures.get(id || list().at(-1)?.id)), record: ({ id }) => C.recordOf(asked.get(id).last), keep: (r) => {
      const v = { ...C.settle(r), id: ID.test(String(r.id)) ? r.id : name('r') }; if (!v.title) throw new Error('Write first what has ended.'); return records.put(v);
    }, weigh: (r) => C.settle(r), read: ({ id }) => records.get(id), forget: ({ kind, id }) => {
      const s = new Map([['picture', pictures], ['asked', asked], ['record', records]]).get(kind); if (!s) throw new Error('There is nothing of this kind.'); s.drop(id); notes.delete(id); return {};
    },
  }); return D;
}

/* ---- this computer, and the example ------------------------------------------------------------------------- */

const run = (file, a) => new Promise((ok) => execFile(file, a, { windowsHide: true, maxBuffer: 2e7, timeout: 120000 }, (e, out) => ok(e ? '' : String(out))));
/* A second look with other means of Windows: of these names, which run after all? null: it gave no answer. */
const second = async (names) => {
  const t = low(await run(L.SYSTEM + 'tasklist.exe', ['/fo', 'csv', '/nh'])); return t.includes('"system",') ? names.filter((n) => t.includes(`"${n}",`)) : null;
};
const makers = { read: () => read(path.join(DATA, 'makers.json')), write: (v) => {
  try { write(path.join(DATA, 'makers.json'), v); } catch { /* next time it is asked for again */ }
} }, stand = process.env.CEASE_MADE_UP ? require(path.resolve(process.env.CEASE_MADE_UP)) : null;
const here = () => desk(stand ? { look: async (tell) => stand.look(tell), sizes: async (p) => stand.sizes(p), second: async (n) => (stand.second ? stand.second(n) : []), pictures: shelf('pictures'), asked: shelf('asked'), records: shelf('records') } : { look: (tell) => L.gather({ tell, store: makers }), sizes: (p, until) => L.measure(p, Math.min(until, Date.now() + 5000)), second, there: (p) => {
  try { return !!p && fs.statSync(p).isDirectory(); } catch { return false; }
}, has: (d, p) => fs.existsSync(path.join(d, p)), pictures: shelf('pictures'), asked: shelf('asked'), records: shelf('records') });
const pocket = () => {
  const m = new Map();
  return { put: (v) => { m.set(v.id, v); return v; }, get: (id) => {
    const v = m.get(id); if (!v) throw new Error('This is not there any more.'); return v;
  }, ids: () => [...m.keys()].sort(), drop: (id) => m.delete(id) };
};
const example = () => {
  const X = require('./lib/example.js')(),
    D = desk({ look: async (tell) => X.look(tell), sizes: async (p) => X.sizes(p), second: async () => [], pictures: pocket(), asked: pocket(), records: pocket(), example: true });
  D.done = ({ key }) => { X.end(key); return {}; };
  D.begin = async () => { await D.picture({ name: 'before the trial' }); X.install(); await D.picture({ name: 'with Lumen Sync' }); X.remove(); return D.ask({ text: 'Lumen Sync' }); };
  return D;
};

/* ---- the page -------------------------------------------------------------------------------------------------- */

/* The places of Windows that the page may open for a person. What is done there is done by the person. */
const PLACES = {
  taskmgr: 'taskmgr.exe', services: 'services.msc', tasks: 'taskschd.msc', startup: 'ms-settings:startupapps', apps: 'ms-settings:appsfeatures',
  environment: 'rundll32.exe sysdm.cpl,EditEnvironmentVariables'
};
/* started for itself, and not waited for */
const launch = (file, a, o = {}) => new Promise((ok, no) => {
  const c = spawn(file, a, { detached: true, stdio: 'ignore', ...o }); c.on('error', () => no(new Error('It could not be opened.'))); c.on('spawn', () => { c.unref(); ok({}); });
});
const same = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function serve(first = '') {
  /* The key stands only in the address that Cease itself opens, and the token only in the page that is shown for it. Another program or page that finds the port can do nothing without them. */
  const KEY = crypto.randomBytes(18).toString('base64url'), TOKEN = crypto.randomBytes(18).toString('base64url'), D = here(); let E = null, lines = 0, left = Date.now(), second = false;
  const API = {
    ...Object.fromEntries(
      ['busy', 'state', 'picture', 'programs', 'ask', 'again', 'asked', 'between', 'see', 'record', 'keep', 'weigh', 'read', 'forget'].map((k) => [k, (b) => (b.example && E ? E : D)[k](b)])
    ),
      first: () => {
      const f = first; first = ''; return { first: f };
    }, example: async () => { E = example(); return E.begin(); }, done: (b) => { if (!E) throw new Error('The example is not open.'); return E.done(b); },
    open: ({ place, folder }) => {
      if (process.platform !== 'win32') return {};
      if (folder) {
        const known = D.asked && D.state().asked.some((q) => { const a = D.asked({ id: q.id }); return [...a.lies, ...a.stays].some((x) => x.at === folder); });
        if (!known || !fs.existsSync(folder)) throw new Error('This folder is not there any more.');
        return launch(L.SYSTEM + '..\\explorer.exe', [folder]);
      }
      if (!Object.hasOwn(PLACES, place)) throw new Error('This place is not known.'); const [cmd, ...a] = PLACES[place].split(' ');
      return launch(L.SYSTEM + 'cmd.exe', ['/d', '/c', 'start', '', cmd, ...a], { windowsHide: true });
    },
    end: () => { setTimeout(() => process.exit(0), 150); return { pid: process.pid, port: server.address().port, data: DATA }; },
  };
  /* a page that is closed while it asks must not end Cease */
  const server = http.createServer((q, r) => { answer(q, r).catch(() => r.destroy()); }), answer = async (q, r) => {
    const say = (code, body, type = 'application/json') => {
      r.writeHead(
        code,
        {
          'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
          'cross-origin-resource-policy': 'same-origin'
        }
      );
      r.end(type === 'application/json' ? JSON.stringify(body) : body);
    }, hosts = ['127.0.0.1', 'localhost'].map((h) => `${h}:${server.address().port}`), from = q.headers['sec-fetch-site'], origin = q.headers.origin, [where, key] = q.url.split('?');
    if (
      !hosts.includes(q.headers.host) || (origin && !hosts.some((h) => origin === 'http://' + h)) || (from && from !== 'none' && from !== 'same-origin')
    ) return say(403, { no: 'Not from here.' });
    if (q.method === 'GET' && where === '/') {
      if (!same(key, KEY)) return say(403, 'Cease is open here, but only its own page knows the whole address. Look there, or start Cease again.', 'text/plain');
      left = Date.now(); return say(200, fs.readFileSync(path.join(__dirname, 'cease.html'), 'utf8').replace('%TOKEN%', TOKEN), 'text/html');
    }
    const m = /^\/api\/([a-z]+)$/.exec(where); if (q.method !== 'POST' || !m || !(m[1] === 'stay' || Object.hasOwn(API, m[1]))) return say(404, { no: 'There is nothing here.' });
    if (!same(q.headers['x-cease'], TOKEN)) return say(403, { no: 'This page is from an earlier start of Cease. Close it and use the new one.' }); left = Date.now();
    /* the line that an open page holds. While there is one, somebody is looking */
    if (m[1] === 'stay') {
      q.resume(); lines++; r.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); r.write(' '); r.on('close', () => { lines--; left = Date.now(); }); return;
    }
    /* a request that is empty, broken off or something else than a question asks for nothing, and so nothing is done */
    let body = '', b = null; q.setEncoding('utf8'); for await (const c of q) if ((body += c).length > 2e6) return say(413, { no: 'Too long.' });
    try { b = JSON.parse(body); } catch { /* said in the next line */ }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return say(400, { no: 'This could not be read. Nothing was done.' });
    try { say(200, (await API[m[1]](b)) ?? {}); } catch (e) { say(400, { no: e.message }); }
  };
  /* another Cease may be open already. Both may be: every file they write has a name of its own */
  server.on('error', (e) => { /* taken, or kept by Windows for itself */ if (['EADDRINUSE', 'EACCES'].includes(e.code) && !second) { second = true; server.listen(0, '127.0.0.1'); } else die(e.message); });
  server.on('listening', () => {
    const a = `http://127.0.0.1:${server.address().port}/?${KEY}`;
    console.log(`Cease is open at ${a}\nIt ends when you close this window, or by itself ten minutes after the page was closed.`);
    if (!flag.quiet && process.platform === 'win32') launch(L.SYSTEM + 'cmd.exe', ['/d', '/c', 'start', '', a], { windowsHide: true }).catch((e) => console.error(e.message));
  });
  server.listen(PORT, '127.0.0.1');
  setInterval(() => {
    if (!lines && !D.doing && Date.now() - left > ALONE) { console.log('Nobody is looking any more. Cease has ended.'); process.exit(0); }
  }, Math.min(ALONE, 5000)).unref();
}

/* ---- the command line ------------------------------------------------------------------------------------------- */

const size = (s) => (
  !s ? '' : `${s.more ? 'more than ' : ''}${s.size < 1e6 ? Math.ceil(s.size / 1e3) + ' KB' : s.size < 1e9 ? (s.size / 1e6).toFixed(0) + ' MB' : (s.size / 1e9).toFixed(1) + ' GB'}`
),
  wrap = (t, n) => String(t).split('\n').map((l) => l.replace(/(.{1,96})(?:\s+|$)/g, (_, x) => ' '.repeat(n) + x + '\n')).join('').replace(/\n+$/, '');
const PARTS = [
  ['runs', 'Still alive'], ['again', 'Will start again'], ['undoing', 'The taking apart is not finished'], ['open', 'Still installed'], ['perhaps', 'May belong to it'],
  ['ended', 'Has ended'], ['lies', 'Lies there and does nothing'], ['stays', 'Outlives it: kept on purpose, or used by others']
];
function print(a) {
  console.log(`\n${a.name}${a.maker ? `, by ${a.maker}` : ''}\n${a.head}. ${a.line.join(' ')}${a.turn ? ' ' + a.turn : ''}`); for (const x of a.advice || []) console.log(x);
  for (const [k, h] of PARTS) {
    const l = a[k]; if (!l.length) continue; console.log(`\n${h}`);
    for (const x of l) {
      console.log(`  ${x.name}${x.size ? `, ${size(x.size)}` : ''}${x.used && x.used.length ? `, ${x.guess ? 'perhaps ' : ''}used by ${C.some(x.used)}` : ''}`);
      if (['runs', 'again', 'undoing', 'open', 'perhaps'].includes(k)) {
        console.log(wrap(`${x.what} ${x.why}`, 6)); for (const w of x.warn) console.log(wrap(w, 6)); if (x.ways.where) console.log(wrap('To end it: ' + x.ways.where, 6));
        if (x.ways.command) console.log(wrap(x.ways.command, 10));
      }
    }
  }
  if (a.around.length) console.log(`\nNot meant by this, and still there: ${C.some(a.around, 8)}.`); for (const d of a.dark) console.log('\n' + wrap(d, 0));
}
async function terminal() {
  const D = here(), tell = setInterval(() => { if (D.doing && process.stderr.isTTY) process.stderr.write(`\rLooking at ${D.doing.what || 'this computer'} …`.padEnd(70)); }, 200),
    quietly = () => {
    clearInterval(tell); if (process.stderr.isTTY) process.stderr.write('\r' + ' '.repeat(70) + '\r');
  };
  try {
    if (what === 'list') {
      const s = D.state(); quietly(); console.log(s.pictures.length ? 'Pictures' : 'There is no picture yet. Take one with: node cease.js picture "before the trial"');
      for (const p of s.pictures) console.log(`  ${p.id}  ${C.moment(p.at, Date.now())}  ${p.name}`);
      if (s.lost) console.log(`  ${C.many(s.lost, 'picture')} cannot be read and ${s.lost === 1 ? 'is' : 'are'} left aside.`); if (s.asked.length) console.log('Questions');
      for (const q of s.asked) console.log(`  ${q.name}: ${q.head}, ${C.moment(q.at, Date.now())}`); return;
    }
    if (what === 'picture') {
      const p = await D.picture({ name: rest.join(' ') }); quietly();
      console.log(`The picture is taken: ${p.n} things, in ${(p.took / 1000).toFixed(1)} seconds.${p.silent.length ? ` Not everything could be read: ${p.silent.join(', ')}.` : ''}\nLater: node cease.js between`);
      return;
    }
    if (what === 'between') {
      const find = (n) => { const l = D.list().filter((p) => p.id === n || low(p.name) === low(n)); if (!l.length) throw new Error(`There is no picture called ${n}.`); return l.at(-1).id; };
      let [a, b] = rest; if (!b) { const p = await D.picture({ name: 'now' }); b = p.id; } else b = find(b);
      const x = await D.between({ from: a ? find(a) : '', to: b }); quietly();
      console.log(`Between ${C.moment(x.from.at, Date.now())} and ${C.moment(x.to.at, Date.now())}`);
      for (const [h, l] of [['Came', x.came], ['Went', x.gone]]) for (const g of l) {
        console.log(`\n${h}: ${g.name}${g.maker ? `, by ${g.maker}` : ''}`); for (const t of g.things) console.log(`  ${t.name}\n${wrap(t.text, 6)}`);
      }
      if (!x.came.length && !x.gone.length) console.log('\nNothing came and nothing went, apart from what changes by itself.');
      console.log(`\nLeft aside, because it changes by itself: ${x.left.length}.${flag.all ? '' : ' With --all they are listed.'}`);
      if (flag.all) for (const t of x.left) console.log(`  ${t.name} (${t.what}): ${t.why}`); return;
    }
    if (what === 'over' || what === 'record') {
      const word = rest.join(' '), a = await D.ask(flag.word ? { way: { word } } : { text: word }); quietly();
      if (a.choose) {
        console.log(a.near ? `No program is called exactly "${word}". If you mean one of these, write its whole name. If not, write: node cease.js ${what} --word "${word}"` : 'This fits several programs. Which one do you mean? Write its whole name.');
        for (const c of a.choose) console.log(`  ${c.name}${c.maker ? `, by ${c.maker}` : ''}${c.now ? '' : `  (no longer installed; it was on ${C.moment(c.seen, Date.now())})`}`);
        process.exitCode = 2; return;
      }
      if (what === 'over') { print(a); process.exitCode = a.verdict === 'ended' ? 0 : 1; return; }
      const r = C.settle(D.record({ id: a.id })),
        H = { ended: 'Has ended', runs: 'Still has to stop', undoing: 'Of the taking apart, not finished', rests: 'Only rests', stays: 'Remains', unknown: 'Not known' };
      console.log(`FINAL RECORD\n\nWhat: ${r.title}\nNot meant: ${r.not}\nWhen: ${C.moment(r.at, Date.now())}\nVerdict: ${r.head}`);
      for (const [s, h] of Object.entries(H)) {
        const l = r.parts.filter((p) => p.state === s);
        if (l.length) console.log(`\n${h}\n${l.map((p) => `  ${p.text}${p.who ? `: ${p.who}` : ''}${p.when ? ` (${p.when})` : ''}`).join('\n')}`);
      }
      if (r.note) console.log('\nTo be known as well\n' + wrap(r.note, 2));
      return;
    }
  } finally { quietly(); }
}
/* what there is to say stands in the first lines of this file, behind the licence line */
if (flag.help) console.log(fs.readFileSync(__filename, 'utf8').split('*/')[1].split('\n').slice(5).map((l) => l.replace(/^ \* ?/, '')).join('\n').trimEnd());
else if (verb) terminal().catch((e) => { console.error(e.message); process.exitCode = 1; }); else serve(what ? path.resolve(what) : '');
