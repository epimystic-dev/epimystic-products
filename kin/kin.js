'use strict';
/*
 * Kin, from the outside.
 *
 *   node kin.js                              opens the page in your browser (or double click KIN.bat)
 *   node kin.js C:\my\papers                 the same, with this folder (or drop it on KIN.bat)
 *   node kin.js find "what I look for" in C:\my\papers       answers here
 *   node kin.js check C:\my\papers           how well does it find in these files?
 *
 * --port 8796, --data C:\where\the\list\lies, --memory 6000 (megabytes at most) and --quiet (no browser opens) can be added to each.
 *
 * The page is served on this computer only (127.0.0.1), and only at an address with a key that is made anew at every start and
 * shown to nobody but you. The only thing Kin ever writes is data\folders.json, the list of the folders you gave it.
 */
/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { Worker } = require('worker_threads'), { spawn, execFile } = require('child_process');
const args = process.argv.slice(2), die = (no) => { console.error(no); process.exit(1); }, opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; if (v === undefined || v.startsWith('--') || (typeof d === 'number' && !/^\d+$/.test(v))) die(`${n} needs ${typeof d === 'number' ? 'a number' : 'a folder'} after it.`); args.splice(i, 2); return v; };
/* What this program can do stands in the first lines of this file. */
if (/^(--?h(elp)?|help|\/\?)$/i.test(args[0])) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].split('\n').slice(4).map((l) => l.replace(/^ \*( |$)/, '')).join('\n').trimEnd()); process.exit(0); }
const PORT = +opt('--port', 8796), DATA = path.resolve(opt('--data', path.join(__dirname, 'data'))), MEMORY = +opt('--memory', Math.min(6000, Math.floor(os.totalmem() / 2 ** 20 * .7))), quiet = args.includes('--quiet') && args.splice(args.indexOf('--quiet'), 1).length > 0;
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const WIN = process.platform === 'win32', ROOT = process.env.SystemRoot || 'C:\\Windows';       // Windows' own programs are called by their full path: a file named explorer.exe may lie among the papers

/* A folder that is dropped on KIN.bat comes without quotation marks when its name has no space, and a sign such as & would cut it there. The whole
   line, which KIN.bat hands over, still has it. */
const LINE = process.env.KIN_LINE || ''; delete process.env.KIN_LINE;
function dropped() {
  const m = /(?:^|[\\"\s])kin\.bat(?=["\s]|$)/i.exec(LINE); if (!m) return []; let t = LINE.slice(m.index + m[0].length).replace(/^"/, ''); if ((t.match(/"/g) || []).length % 2) t = t.replace(/"\s*$/, '');
  return [...t.matchAll(/"([^"]*)"|([^\s"]+)/g)].map((x) => x[1] ?? x[2]).filter((f) => path.isAbsolute(f) && fs.existsSync(f));
}

/* If the reading runs out of memory, only the reader ends. The page stays, says so, and a folder can be taken away. */
const waiting = new Map(); let next = 1, worker = null, broke = null;
function birth() {
  worker = new Worker(path.join(__dirname, 'lib', 'worker.js'), { resourceLimits: { maxOldGenerationSizeMb: MEMORY } }); worker.on('message', ({ id, ok, no }) => { const w = waiting.get(id); waiting.delete(id); if (no) w[1](new Error(no)); else w[0](ok); });
  worker.on('error', (e) => { broke = e.code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'There is not enough memory for so much text. Take a folder away, or give it a smaller one.' : e.message; for (const w of waiting.values()) w[1](new Error(broke)); waiting.clear(); birth(); });
} birth();
const ask = (what, w) => new Promise((a, b) => { if (what === 'gather') broke = null; const id = next++; waiting.set(id, [a, b]); worker.postMessage({ id, what, with: w }); }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const isFolder = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

async function ready(folders) { await ask('gather', { folders }); for (;;) { const s = await ask('state'); process.stderr.write(`\r${s.phase === 'reading' ? 'reading' : s.phase === 'kinship' ? 'learning what belongs together' : s.phase} ${Math.round(100 * s.share)}%        `); if (['ready', 'nothing', 'trouble', 'empty'].includes(s.phase)) { process.stderr.write('\r' + ' '.repeat(50) + '\r'); if (s.phase === 'trouble') throw new Error(s.full); return s; } await wait(150); } }
const NEEDS = { more: [], less: [], within: null, limit: 8, skip: 0 };

async function terminal() {
  const folders = (l) => { const f = l.map((p) => path.resolve(p)), no = f.find((p) => !isFolder(p)); if (no) throw new Error(`There is no such folder: ${no}`); return f; };
  if (args[0] === 'check') { if (args.length < 2) throw new Error('Which folder? For example: node kin.js check C:\\papers'); const s = await ready(folders(args.slice(1))), c = await ask('check'); console.log(`${s.files} files, ${s.passages} passages, ${s.words.toLocaleString('en')} words`); console.log(c ? `${c.of} passages were taken out and laid before Kin. Their own file came first for ${c.kin}; by words alone for ${c.words}.` : 'There is too little in these files to say.'); return; }
  const at = args.lastIndexOf('in'), q = args.slice(1, at < 1 ? undefined : at).join(' '); if (!q || at < 1 || at + 1 >= args.length) throw new Error('For example: node kin.js find "when does the deposit come back" in C:\\papers');
  await ready(folders(args.slice(at + 1))); const r = await ask('find', { ...NEEDS, question: q }); if (!r.results.length && !r.vague) console.log(r.exact ? 'These words stand nowhere together like this.' : 'Nothing in these files comes near it.');
  for (const x of r.results) { const p = x.places[0], say = [['kin', p.kin.map(([a, b]) => `${a} (for ${b})`)], ['in its name', p.called], ['elsewhere in the file', p.elsewhere], ['not in it', p.missing]].filter((l) => l[1].length).map(([a, b]) => `${a}: ${b.join(', ')}`); console.log(`\n${x.path}${p.page ? ', ' + p.page : ''}`); console.log('  ' + p.text.replace(/\s+/g, ' ').slice(0, 320) + (p.text.length > 320 ? ' …' : '')); if (say.length) console.log('  ' + say.join('; ')); }
  if (r.unknown.length) console.log(`\nIn none of your files: ${r.unknown.map(([w, l]) => w + (l.length ? ` (do you mean ${l.join(' or ')}?)` : '')).join(', ')}`);
}

/* ---- the page ---- */
class Say extends Error {}                                              // said to the person as it stands
const ME = 'wake ' + crypto.createHash('sha256').update(os.userInfo().username + '\n' + __dirname).digest('base64url');       // two people on one computer each have their own Kin
function serve(given) {                                                 // given: folders that were dropped on KIN.bat
  const KEY = crypto.randomBytes(18).toString('base64url'), SIGN = crypto.randomBytes(18).toString('base64url'), file = path.join(DATA, 'folders.json'); let folders = [], kept = true, choosing = null, woken = 0, address = ''; try { folders = JSON.parse(fs.readFileSync(file, 'utf8')).filter((f) => typeof f === 'string'); } catch { /* none yet */ }
  const keep = async () => { try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(file + '.new', JSON.stringify(folders, null, 1)); for (let i = 0; ; i++) { try { fs.renameSync(file + '.new', file); break; } catch (e) { if (i > 8) throw e; await wait(40 * (i + 1)); } } kept = true; } catch { kept = false; } };      // a virus scanner may hold the new file for a moment
  /* Is a folder there? One on a drive that is away answers only after many seconds. So it is asked in the background, nobody waits longer than three seconds for it, and in between the last answer counts. */
  const known = new Map(), asking = new Map(), look = (p) => { if (!asking.has(p)) asking.set(p, fs.promises.stat(p).then((s) => s.isDirectory(), () => false).then((v) => { known.set(p, v); setTimeout(() => asking.delete(p), 3000).unref(); return v; })); const answer = asking.get(p); let came = false; answer.then(() => { came = true; }); return Promise.race([answer, wait(3000).then(() => { if (!came) known.set(p, false); return false; })]); }, there = async () => { const l = await Promise.all(folders.map(look)); return folders.filter((_, i) => l[i]); };
  const end = (p) => (p.endsWith(path.sep) ? p : p + path.sep).toLowerCase(), show = (p, how) => spawn(p, how, { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => {}).unref(), page = () => { if (!quiet && WIN) show(process.env.ComSpec || path.join(ROOT, 'System32', 'cmd.exe'), ['/c', 'start', '""', address]); };
  const whole = (n) => (Array.isArray(n) ? n.filter(Number.isInteger) : []), API = {
    state: async () => ({ ...(broke ? { phase: 'trouble', full: broke, left: [], share: 0 } : await ask('state')), kept, folders: folders.map((p) => { look(p); return { path: p, there: known.get(p) ?? true }; }) }),
    add: async ({ path: given }) => { const said = String(given ?? '').trim().replace(/^"|"$/g, '').trim(); if (!path.isAbsolute(said)) throw new Say(`Write the whole path of the folder, for example ${WIN ? 'C:\\my\\papers' : '/home/me/papers'}.`); const p = path.resolve(said); if (!isFolder(p)) throw new Say(fs.existsSync(p) ? 'This is a file. Give it the folder in which it lies.' : 'There is no such folder.'); if (folders.some((f) => end(f) === end(p))) throw new Say('This folder is here already.'); const inside = folders.find((f) => end(p).startsWith(end(f))); if (inside) throw new Say(`It lies within ${inside}, which is here already.`); folders = folders.filter((f) => !end(f).startsWith(end(p))); folders.push(p); await keep(); await ask('gather', { folders: await there() }); return {}; },
    remove: async ({ path: p }) => { folders = folders.filter((f) => f !== p); await keep(); await ask('gather', { folders: await there() }); return {}; }, again: async () => { await ask('gather', { folders: await there() }); return {}; },
    find: ({ question, more, less, within, skip }) => ask('find', { question: String(question ?? ''), more: whole(more), less: whole(less), within: Array.isArray(within) ? whole(within) : null, limit: 12, skip: Number.isInteger(skip) && skip > 0 ? skip : 0 }), near: ({ i }) => ask('near', { i: Number.isInteger(i) ? i : -1 }), groups: () => ask('groups'), check: () => ask('check'),
    open: async ({ f, folder }) => { const p = await ask('path', { f: Number.isInteger(f) ? f : -1 }); if (!p || !await Promise.race([fs.promises.access(p).then(() => true, () => false), wait(3000).then(() => false)])) throw new Say('The file is not there any more, or cannot be reached.'); if (WIN && p.length > 259) throw new Say(`Windows cannot open a path as long as this one. The file lies here: ${p}`); if (WIN) show(path.join(ROOT, 'explorer.exe'), [folder ? `/select,"${p}"` : `"${p}"`]); else show(process.platform === 'darwin' ? '/usr/bin/open' : '/usr/bin/xdg-open', [folder ? path.dirname(p) : p]); return {}; },
    choose: () => (choosing ||= new Promise((ok, no) => { if (!WIN) return no(new Say('Write the path of the folder instead.')); execFile(path.join(ROOT, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-STA', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $o=New-Object System.Windows.Forms.Form -Property @{TopMost=$true}; $d=New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description='Which folder should Kin look through?'; if($d.ShowDialog($o) -eq 'OK'){[Console]::Write($d.SelectedPath)}"], { encoding: 'utf8', env: PLAIN }, (e, out) => (e ? no(new Say('The choice could not be opened. Write the path instead.')) : ok({ path: out.trim() }))); }).finally(() => { choosing = null; })),
  };
  async function answer(q, r) {
    const say = (code, body, type = 'application/json') => { r.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'", ...(code === 413 ? { connection: 'close' } : {}) }); r.end(type === 'application/json' ? JSON.stringify(body) : body); }, port = server.address().port, h = q.headers, from = h['sec-fetch-site'], same = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(h.host)) return say(403, { no: 'Not from here.' });        // a page elsewhere that points its name at this computer
    if (h.origin && h.origin !== 'http://' + h.host) return say(403, { no: 'Not from there.' });
    if (q.method === 'GET' && from && from !== 'none' && from !== 'same-origin') return say(403, 'Open this page yourself.', 'text/plain'); if (q.method === 'GET' && same(q.url, '/' + KEY)) return say(200, fs.readFileSync(path.join(__dirname, 'kin.html'), 'utf8').replace('%TOKEN%', SIGN), 'text/html');
    if (q.method === 'GET' && /^\/[\w-]{0,40}$/.test(q.url)) return say(403, 'Kin runs, but its page opens only at the address that was made for you at this start. Double click KIN.bat, and it comes up.', 'text/plain');
    if (q.method !== 'POST' || (from && from !== 'same-origin')) return say(q.method === 'POST' ? 403 : 404, { no: 'There is nothing here.' }); if (q.url === '/wake') { const mine = same(h['x-kin'], ME); if (mine && Date.now() - woken > 1500) { woken = Date.now(); page(); } return say(200, { kin: mine }); }       // KIN.bat was started a second time by the same person: the page comes up, and nothing else happens
    const m = /^\/api\/([a-z]+)$/.exec(q.url); if (!m || !Object.hasOwn(API, m[1])) return say(404, { no: 'There is nothing here.' }); if (!same(h['x-kin'], SIGN)) return say(403, { no: 'Not from this page.' });
    let body = ''; q.setEncoding('utf8'); for await (const c of q.iterator({ destroyOnReturn: false })) if ((body += c).length > 2e6) return say(413, { no: 'Too long.' }); let w; try { w = body ? JSON.parse(body) : {}; } catch { return say(400, { no: 'This could not be understood.' }); } if (!w || typeof w !== 'object') w = {}; try { say(200, (await API[m[1]](w)) ?? null); } catch (e) { say(400, { no: e.message }); }
  }
  const server = http.createServer((q, r) => { answer(q, r).catch(() => r.destroy()); });                                // a request that is cut off in the middle ends itself and nothing else
  server.keepAliveTimeout = 120000;                                      // the page asks every four seconds; a door that closes after five now and then closes in its face
  server.on('error', (e) => { if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
    const w = http.request({ host: '127.0.0.1', port: PORT, method: 'POST', path: '/wake', headers: { 'x-kin': ME }, timeout: 4000 }, (x) => { let s = ''; x.on('data', (d) => { s += d; }); x.on('end', () => { if (s === '{"kin":true}') { console.log('Kin is open already. Its page comes up again.' + (given.length ? ` Add the folder there: ${given.join(', ')}` : '')); process.exit(given.length ? 1 : 0); } no(); }); }), no = () => { console.error(`Another program uses the port ${PORT}. Start Kin with another one:\n  node "${path.join(__dirname, 'kin.js')}" --port ${PORT + 1000}`); process.exit(1); }; w.on('error', no); w.on('timeout', no); w.end(); });
  server.listen(PORT, '127.0.0.1', () => { address = `http://127.0.0.1:${server.address().port}/${KEY}`; console.log(`Kin is open at ${address}\nThis address is only for you and only for this time. Close this window, or press Ctrl+C, to end it. Then nothing of what it learned remains.`); (async () => { let come = false; for (const f of given) try { await API.add({ path: f }); come = true; } catch (e) { if (!(e instanceof Say)) throw e; console.log(`${f}: ${e.message}`); } if (!come) await ask('gather', { folders: await there() }); })().catch(() => { /* said by the state */ }); page(); });
}
if (args[0] === 'find' || args[0] === 'check') terminal().then(() => process.exit(0), (e) => die(e.message));
else {                                                                 // what was dropped counts, and not the pieces into which its name was cut
  const fell = dropped(), odd = fell.length ? undefined : args.find((f) => !fs.existsSync(f)); if (odd !== undefined) { console.error(`There is nothing called ${odd} here. node kin.js --help tells what there is.`); if (!LINE) process.exit(1); }
  serve([...new Set(fell.length ? fell : args.filter((f) => fs.existsSync(f)).map((f) => path.resolve(f)))]);
}
