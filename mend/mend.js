'use strict';
/*
 * Mend, from the outside.
 *
 *   node mend.js                                opens the page in your browser (or double click MEND.bat, or drop a file or a folder on it)
 *   node mend.js protect C:\my\photos           lays a companion beside it.      --strength 25   bears the loss of 25% instead of 10%
 *                                                                                --anew   also when it is not as before: it is right as it is now
 *   node mend.js look C:\my\photos              is it whole?                     without a name: everything that Mend knows
 *   node mend.js heal C:\my\photos              makes it whole again.            --with D:\old\photos   another copy, it may be damaged too
 *                                                                                --changed   also files whose date says that someone changed them
 *                                                                                --to E:\saved   lays all of it there, healed, and touches nothing here
 *   node mend.js release C:\my\photos           deletes what was put aside beside it.             without a name: says what there is
 *   node mend.js spread C:\my\photos            lays it into five pieces, any three of which bring it back
 *                                               --need 3  --places 5  --to "D:\keep;E:\keep;F:\keep;G:\keep;H:\keep"
 *   node mend.js gather "D:\photos, place 1.place" "E:\photos, place 4.place" ...           brings it back.    --to C:\back
 *   node mend.js again 2 "D:\photos, place 1.place" ...         makes piece 2 once more
 *   node mend.js list                           what is protected.               node mend.js forget C:\my\photos   takes it from the list
 *
 * look ends with 0 when all is whole, with 1 when something can be healed, was changed or could not be looked at, and with 2 when
 * something cannot be healed.
 */
/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto'), { Worker } = require('worker_threads'), { spawn, execFile } = require('child_process');
const say = require('./lib/say.js'), WIN = process.platform === 'win32', ROOT = process.env.SystemRoot || 'C:\\Windows', SYSTEM = path.join(ROOT, 'System32');       // Windows' own programs are called by their full path: something named explorer.exe may lie among the files
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const stop = (words) => { console.error(words); process.exit(1); };
/* What is dropped on MEND.bat comes without quotes, and Windows cuts a name like a&b. The whole line, which the bat file hands on, still has it. There each quote mark is a question mark, which no name can have. */
const line = /mend\.bat\??(.*)$/is.exec(process.env.MEND_LINE || '')?.[1]; delete process.env.MEND_LINE; const dropped = line ? [...line.matchAll(/\?([^?]+)\?|([^\s?]+)/g)].map((m) => m[1] || m[2]) : [];

/* What is not understood stops everything. A slip in --strength must never leave someone with less than they think. A path that ends with a
   backslash before the closing quote mark swallows that mark. No path on Windows has one, so it is left out. */
const args = dropped.length && dropped.every((p) => path.isAbsolute(p) && fs.existsSync(p)) ? dropped : process.argv.slice(2).map((a) => (WIN ? a.replace(/"/g, '') : a)), opt = {}, rest = [];
const TAKES = { protect: ['strength', 'anew'], look: ['with'], heal: ['with', 'changed', 'to'], release: [], spread: ['need', 'places', 'to'], gather: ['to'], again: ['to'], list: [], forget: [] }, ALWAYS = ['port', 'threads', 'memory', 'quiet'], ALONE = ['anew', 'changed', 'quiet'], NUMBERS = ['strength', 'need', 'places', 'port', 'threads', 'memory'];
for (let i = 0; i < args.length; i++) {
  const m = /^--([a-z]+)(?:=(.*))?$/s.exec(args[i]); if (/^(-h|--?help|\/\?)$/i.test(args[i]) || (args[i] === 'help' && !rest.length)) { console.log(fs.readFileSync(__filename, 'utf8').split('/*')[1].split('*/')[0].replace(/^ \* ?/gm, '').trim()); process.exit(0); }
  if (!m) { if (args[i].startsWith('--')) stop(`I do not know ${args[i]}. node mend.js help tells what there is.`); rest.push(args[i]); continue; } const [, name, given] = m; if (![...ALWAYS, ...Object.values(TAKES).flat()].includes(name)) stop(`I do not know --${name}. node mend.js help tells what there is. Nothing was done.`);
  if (ALONE.includes(name)) { opt[name] = true; continue; } const v = given ?? args[++i]; if (!v || (given === undefined && v.startsWith('--'))) stop(`--${name} needs something after it. Nothing was done.`); opt[name] = NUMBERS.includes(name) ? +v.replace(/%$/, '') : v; if (Number.isNaN(opt[name])) stop(`--${name} needs a number, and not ${v}. Nothing was done.`);
}
const what = Object.hasOwn(TAKES, rest[0] || '') ? rest.shift() : null; for (const n of Object.keys(opt)) if (!ALWAYS.includes(n) && !(what && TAKES[what].includes(n))) stop(`--${n} does not go with ${what || 'the page'}. Nothing was done.`);
const PORT = opt.port ?? 8801, data = process.env.MEND_DATA || path.join(__dirname, 'data', 'list.json'), threads = opt.threads ?? Math.max(1, Math.min(8, Math.floor(os.availableParallelism() / 2))), room = opt.memory ? 1e6 * opt.memory : 'free', isPiece = (p) => p.toLowerCase().endsWith('.place'), several = (s) => String(s || '').split(';').map((x) => x.trim()).filter(Boolean);
const STATES = { whole: 'whole', damaged: 'damaged', changed: 'changed', beyond: 'damaged beyond healing', held: 'not all of it could be looked at', away: 'not beside its companion', unreadable: 'the companion cannot be read' };

/* ---- the command line ---- */
function terminal() {
  const { Mend } = require('./lib/mend.js'), out = process.stderr.isTTY, wipe = () => { if (out) process.stderr.write('\r' + ' '.repeat(60) + '\r'); }, tell = (share, doing) => { if (share === 1) wipe(); else if (out) process.stderr.write(`\r${doing} … ${Math.floor(share * 100)}%   `); }, M = new Mend({ data, threads, room, tell });
  const show = (s) => { console.log(`${s.title}\n${s.lines.map((l) => '  ' + l).join('\n')}`); if (s.spare) console.log('  ' + s.spare); for (const k of s.kept || []) console.log(`  Kept: ${k}`); if (s.disk) console.log(`\n  ${s.disk}`); if (s.unsaid) console.log(`\n  ${s.unsaid}`); }, worse = (n) => { process.exitCode = Math.max(process.exitCode || 0, n); };
  const no = (e) => { wipe(); console.error(e.code || !/^(TypeError|RangeError|ReferenceError)$/.test(e.name) ? e.message : e.stack); if (e.report && e.report.leaves) say.look(e.report).lines.forEach((l) => console.error('  ' + l)); worse(['BEYOND', 'UNREADABLE', 'MORE', 'NOPIECE'].includes(e.code) ? 2 : 1); };
  const named = (one) => { if (!rest.length) throw new Error('Which file or folder?'); if (one && rest.length > 1) throw new Error(`One at a time, please: ${rest.join(' and ')}. If this is one name with blanks in it, put it in quotation marks. Nothing was done.`); return rest[0]; }, each = (f) => { named(); for (const p of rest) try { if (rest.length > 1) console.log(`\n${p}`); f(p); } catch (e) { no(e); } };
  const look = (p) => { const s = say.look(M.look(p, { others: several(opt.with) })); show(s); if (s.tone !== 'whole') worse(s.tone === 'beyond' || s.tone === 'away' ? 2 : 1); if (s.tone === 'damaged') console.log(`\n  To heal it:  node mend.js heal "${p}"`); };
  const DO = {
    protect: () => each((p) => { try { show(say.protect(M.protect(p, { strength: (opt.strength ?? 10) / 100, anew: !!opt.anew }))); } catch (e) { if (e.code === 'DAMAGED') e.message += `\n  If it is right as it is now:  node mend.js protect "${p}" --anew`; throw e; } }),
    heal: () => each((p) => { const r = M.heal(p, { others: several(opt.with), changed: !!opt.changed, to: opt.to || null }), s = say.heal(r); show(s); if (s.tone === 'damaged') worse(1); if (!r.to && r.left.some((f) => f.state === 'changed')) console.log(`\n  To bring back the earlier content as well:  node mend.js heal "${p}" --changed`); }),
    look: () => {
      if (rest.length && rest.every((p) => isPiece(p) || (M.disk.isFolder(p) && !M.disk.isFile(path.resolve(p) + '.mend') && fs.readdirSync(p).some(isPiece)))) { const r = say.pieces(M.lookPlaces(rest)); show(r); worse(r.tone === 'beyond' ? 2 : r.tone === 'whole' ? 0 : 1); } else if (rest.length) { if (rest.length === 1) console.log(`\n${rest[0]}`); each(look); }
      else { const l = M.list(); if (M.trouble) { console.log(M.trouble); worse(2); } else if (!l.length) console.log('Nothing is protected yet. For example: node mend.js protect C:\\my\\photos'); for (const t of l) { console.log(`\n${t.companion}`); try { if (!t.there) throw new Error('  It is not there now. Its disk may not be connected. If it is gone for good:  node mend.js forget "' + t.companion + '"'); look(t.companion); } catch (e) { no(e); } } }
    },
    release: () => { if (!rest.length) { M.diary.load(); const l = M.diary.kept(); console.log(l.length ? `This is kept:\n${l.map((k) => '  ' + k.kept).join('\n')}\nName the file, the folder or the piece for which it may go. Then it is deleted.` : 'Nothing is kept.'); return; } each((p) => { const { gone, stays } = M.release(p); console.log(gone.length ? `Deleted:\n${gone.map((x) => '  ' + x).join('\n')}` : 'Nothing was deleted.'); for (const x of say.stays(stays)) console.log(x); }); },
    spread: () => { const r = M.spread(named(true), { need: opt.need ?? 3, places: opt.places ?? 5, to: opt.to ? several(opt.to) : null }); show(say.spread(r)); for (const p of r.pieces) console.log('  ' + p); }, gather: () => { named(); show(say.gather(M.gather(rest, { to: opt.to || null }))); },
    again: () => { const n = +named(); if (!rest[1]) throw new Error('Name the piece that is to be made, and then the others: node mend.js again 2 "D:\\photos, place 1.place" ...'); show(say.anew(M.anew(rest.slice(1), n, { to: opt.to || null }))); },
    list: () => { const l = M.list(); if (M.trouble) { console.log(M.trouble); worse(2); } else if (!l.length) console.log('Nothing is protected yet.'); for (const t of l) console.log(`${t.companion}\n  ${t.there ? STATES[t.state] || t.state : 'not there now'}, looked at on ${say.moment(t.looked)}${t.kept ? `, ${say.many(t.kept, 'file')} put aside` : ''}`); },
    forget: () => each((p) => { const c = path.resolve(p), t = M.list().find((x) => [c, c + '.mend'].some((y) => path.resolve(x.companion).toLowerCase() === y.toLowerCase())); if (!t) throw new Error(`${p} is not in the list.`); M.forget(t.companion); console.log(`${t.companion} is no longer in the list. Nothing was deleted.`); }),
  };
  try { DO[what](); } catch (e) { no(e); } finally { M.end(); }
}

/* ---- the page ---- */
function serve(given) {
  /* The key stands only in the address with which this program itself opens the page. So no other program, and no other person who is logged in at this computer, gets the page or its token. */
  const KEY = crypto.randomBytes(18).toString('base64url'), TOKEN = crypto.randomBytes(18).toString('base64url'), is = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const halt = new Int32Array(new SharedArrayBuffer(4)), waiting = new Map(); let hand = null, next = 1, work = null, last = null, choosing = null;
  const start = () => { hand = new Worker(path.join(__dirname, 'lib', 'hand.js'), { workerData: { data, threads, room, stop: halt } }); const gone = (e) => { hand = null; for (const [, w] of waiting) w.no(new Error(`Mend had to begin again: ${e && e.message ? e.message : 'its thread ended'}. Look again.`)); waiting.clear(); }; hand.on('error', gone); hand.on('exit', () => { if (hand) gone(); }); hand.on('message', (m) => { if (m.id === undefined) { if (work) Object.assign(work, m); return; } const w = waiting.get(m.id); waiting.delete(m.id); if (m.no !== undefined) w.no(Object.assign(new Error(m.no), { code: m.code, report: m.report })); else w.ok(m.ok); }); };
  const ask = (what, w) => new Promise((ok, no) => { if (!hand) start(); const id = next++; waiting.set(id, { ok, no }); hand.postMessage({ id, what, with: w }); }), clean = (p) => String(p ?? '').trim().replace(/^"|"$/g, '').trim(), there = (p) => { try { return fs.statSync(p); } catch { return null; } };
  const show = (program, how) => { spawn(program, how, { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => {}).unref(); return {}; }, page = (a) => { if (!opt.quiet && WIN) show(path.join(SYSTEM, 'cmd.exe'), ['/d', '/c', 'start', '""', `"${a}"`]); };
  /* Long work is begun by one question and followed by others. Only one thing is done at a time. An empty question does nothing. */
  const LONG = ['protect', 'look', 'heal', 'spread', 'pieces', 'gather', 'anew'], paths = (l) => (Array.isArray(l) ? l.map(clean).filter(Boolean) : []), tidy = (w) => ({ path: clean(w.path) || null, paths: paths(w.paths), strength: w.strength === undefined ? undefined : +w.strength, need: +w.need || undefined, places: +w.places || undefined, place: +w.place || undefined, to: clean(w.to) || null, others: paths(w.others), kept: paths(w.kept), changed: w.changed === true, since: +w.since || undefined, anew: w.anew === true });
  const named = (what, w) => { const t = tidy(w); if (['pieces', 'gather', 'anew'].includes(what) ? !t.paths.length : !t.path) throw new Error('Name a file or a folder.'); return t; }, free = () => { if (work) throw new Error('Something is being done already. Wait until it has ended.'); };
  const API = {
    state: async () => ({ work, last, given, ...(work ? {} : await ask('list')) }),
    begin: ({ what, ...w }) => { free(); if (!LONG.includes(what)) throw new Error('This cannot be done.'); const id = crypto.randomBytes(6).toString('hex'), t = named(what, w); work = { id, what, share: 0, doing: '' }; last = null; Atomics.store(halt, 0, 0); ask(what, t).then((ok) => { last = { id, what, ok }; }, (e) => { last = { id, what, no: e.message, code: e.code, report: e.report }; }).finally(() => { work = null; }); return { id }; },
    stop: () => { if (work) Atomics.store(halt, 0, 1); return {}; },
    /* What is this? A companion, a piece, a folder of pieces, or something that may be protected. */
    what: ({ path: p }) => { p = clean(p); if (!p) throw new Error('Name a file or a folder.'); p = path.resolve(p); const s = there(p); given = null; if (!s && there(p + '.mend')) return { kind: 'protected', path: p, name: path.basename(p) }; if (!s) throw new Error(`There is nothing at ${p}.`); const low = p.toLowerCase(); if (s.isFile() && low.endsWith('.mend')) return { kind: 'protected', path: p, name: path.basename(p).slice(0, -5) }; if (s.isFile() && isPiece(p)) return { kind: 'pieces', paths: [p], name: path.basename(p) }; if (s.isDirectory() && !there(p + '.mend') && fs.readdirSync(p).some(isPiece)) return { kind: 'pieces', paths: [p], name: path.basename(p) }; return { kind: there(p + '.mend') ? 'protected' : 'bare', path: p, name: path.basename(p) || p }; },
    offer: (w) => { free(); return ask('offer', named('offer', w)); }, parts: (w) => { free(); return ask('parts', named('parts', w)); }, release: (w) => { free(); return ask('release', named('release', w)); }, forget: ({ companion }) => { if (!clean(companion)) throw new Error('Name a companion.'); return ask('forget', { companion: String(companion) }); },
    show: ({ path: p }) => { p = clean(p); if (!p) throw new Error('Name a file or a folder.'); p = path.resolve(p); if (!there(p)) throw new Error('It is not there any more.'); return WIN ? show(path.join(ROOT, 'explorer.exe'), [`/select,"${p}"`]) : show(process.platform === 'darwin' ? '/usr/bin/open' : '/usr/bin/xdg-open', [path.dirname(p)]); },
    choose: ({ what }) => (choosing ||= new Promise((ok, no) => {
      if (!WIN) return no(new Error('Write the path instead.'));
      const open = what === 'folder' ? "$d=New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description='Which folder?'; if($d.ShowDialog($o) -eq 'OK'){[Console]::Write($d.SelectedPath)}" : "$d=New-Object System.Windows.Forms.OpenFileDialog; $d.Title='Which file?'; $d.Multiselect=$" + (what === 'files') + "; if($d.ShowDialog($o) -eq 'OK'){[Console]::Write(($d.FileNames -join \"`n\"))}";
      execFile(path.join(SYSTEM, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-STA', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $o=New-Object System.Windows.Forms.Form -Property @{TopMost=$true}; ${open}`], { encoding: 'utf8', env: PLAIN }, (e, l) => (e ? no(new Error('The choice could not be opened. Write the path instead.')) : ok({ paths: l.split('\n').map((x) => x.trim()).filter(Boolean) })));
    }).finally(() => { choosing = null; })),
  };
  const answer = async (q, r) => {
    const reply = (code, body, type = 'application/json') => { r.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', ...(code === 413 ? { connection: 'close' } : {}) }); r.end(type === 'application/json' ? JSON.stringify(body) : body); }, hosts = ['127.0.0.1', 'localhost'].map((h) => `${h}:${server.address().port}`), from = q.headers['sec-fetch-site'], { origin } = q.headers, [where, key] = q.url.split('?');
    if (!hosts.includes(q.headers.host) || (origin && !hosts.some((h) => origin === 'http://' + h)) || (from && from !== 'none' && from !== 'same-origin')) return reply(403, { no: 'Not from here.' });      // a page elsewhere, also one that points its name at this computer
    if (q.method === 'GET' && where === '/') return is(key, KEY) ? reply(200, fs.readFileSync(path.join(__dirname, 'mend.html'), 'utf8').replace('%TOKEN%', TOKEN), 'text/html') : reply(403, 'Mend is open here, but only its own window knows the whole address. Look there, or start Mend again.', 'text/plain');
    const m = /^\/api\/([a-z]+)$/.exec(where); if (q.method !== 'POST' || !m || !Object.hasOwn(API, m[1])) return reply(404, { no: 'There is nothing here.' }); if (!is(q.headers['x-mend'], TOKEN)) return reply(403, { no: 'This page is from an earlier start of Mend. Close it and use the new one.' });
    let body = ''; q.setEncoding('utf8'); for await (const c of q) if ((body += c).length > 1e6) return reply(413, { no: 'Too long.' }); try { let w; try { w = Object(JSON.parse(body || '{}')); } catch { throw new Error('This could not be understood.'); } reply(200, (await API[m[1]](w)) ?? {}); } catch (e) { reply(400, { no: e.message, code: e.code }); }
  };
  const server = http.createServer((q, r) => { answer(q, r).catch(() => r.destroy()); });                                // a page that is closed while it asks must not end what is being done
  server.keepAliveTimeout = 120000;                                      // a door that closes after five seconds now and then closes in the face of the page
  /* Another Mend may be open already. Both may be: they do one thing after the other, and know of each other's work. */
  let second = false; server.on('error', (e) => { if (e.code === 'EADDRINUSE' && !second) { second = true; server.listen(0, '127.0.0.1'); } else stop(e.message); });
  server.on('listening', () => { const a = `http://127.0.0.1:${server.address().port}/?${KEY}`; console.log(`Mend is open at ${a}\nClose this window, or press Ctrl+C, to end it.`); page(a); }); server.listen(PORT, '127.0.0.1');
}

const missing = rest.find((p) => !fs.existsSync(p)); if (what) terminal(); else if (missing !== undefined) stop(/[\\/:.]/.test(missing) ? `There is nothing at ${missing}.` : `I do not know "${missing}". node mend.js help tells what there is.`); else serve(rest.length ? rest.map((p) => path.resolve(p)) : null);
