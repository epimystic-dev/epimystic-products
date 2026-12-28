/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The programs that a deed runs, seen from Deed. Each is started by a small watcher of its own (watcher.js), which stays with it until
 * it has ended and writes down what came of it. So the end of a program is known even if Deed itself was stopped in the meantime.
 *
 *   ready    It may begin. The watcher renames this file to "begun" and then starts the program. If Deed comes back after a power
 *            cut and the file is still there, Deed renames it to "never". Only one of the two can succeed, so nothing is run twice by chance.
 *   begun    It has begun.
 *   ended    What came of it. Without this file nobody knows.
 *   said     What the program said. It writes into this file itself. As long as anything that it started still holds the file
 *            open, something of it is still running, even if the program itself has long said good bye.
 */
const fs = require('fs'), path = require('path'), net = require('net'), http = require('http'), https = require('https'), crypto = require('crypto'), { spawn } = require('child_process');
const WIN = process.platform === 'win32', ALONE = 0x10000000;                       // Windows: open a file only if nobody else has it open
const line = (name) => { const h = crypto.createHash('sha256').update(name.toLowerCase()).digest('hex').slice(0, 24); return WIN ? `\\\\.\\pipe\\epimystic-deed-${h}` : path.join(require('os').tmpdir(), `epimystic-deed-${h}.sock`); };

/* Starts the program and waits for its end: { code } or { late } or { stopped } or { why }, or null when nobody can tell. What it has to do is told to the
   watcher in a file, because a command line has room for only so much. */
function run(spec, { signal } = {}) {
  return new Promise((ok, no) => {
    fs.writeFileSync(spec.told, JSON.stringify({ ...spec, line: line(spec.begun) })); const c = spawn(process.execPath, [path.join(__dirname, 'watcher.js'), spec.told], { detached: true, stdio: 'ignore', windowsHide: true });
    const stop = () => { wait(spec, true); }; if (signal) { if (signal.aborted) stop(); signal.addEventListener('abort', stop); }
    c.on('error', no); c.on('exit', () => { if (signal) signal.removeEventListener('abort', stop); ok(outcome(spec)); });
  });
}
const outcome = (spec) => { try { return JSON.parse(fs.readFileSync(spec.ended, 'utf8')); } catch { return null; } };
/* Waits until the watcher of this program is gone; if there is none, not at all. "stop" tells it to end the program. */
function wait(spec, stop, signal) {
  if (signal && !stop) signal.addEventListener('abort', () => wait(spec, true));
  return new Promise((ok) => { let tries = 0; (function call() { const s = net.connect(line(spec.begun)); let on = false; s.on('connect', () => { on = true; if (stop) s.write('stop'); }); s.on('data', () => {}); s.on('error', () => {}); s.on('close', () => { if (on || !stop || ++tries > 20 || fs.existsSync(spec.ended)) ok(on); else setTimeout(call, 100); }); })(); });
}
/* Is anything still running that this program started? A virus scanner may hold a new file for a moment too, so it is asked again for a while. */
async function left(spec) { if (!WIN) return false; for (const ms of [30, 100, 300, 700, 1500, 0]) { let h; try { h = fs.openSync(spec.said, fs.constants.O_RDWR | ALONE); } catch (e) { if (e.code !== 'EBUSY') return false; if (ms) await new Promise((r) => setTimeout(r, ms)); continue; } fs.closeSync(h); return false; } return true; }

/* One at a time: whoever listens on this line works on the deeds. When that process ends, however it ends, the line is free again. */
const BUSY = 'A deed is being carried out in another window. Wait until it has ended.';
function lock(name) { return new Promise((ok, no) => { const s = net.createServer((c) => c.destroy()), l = line('lock ' + name); s.on('error', async (e) => { if (e.code !== 'EADDRINUSE') return no(e); if (WIN || (await taken(name))) return no(new Error(BUSY)); fs.rmSync(l, { force: true }); lock(name).then(ok, no); }); s.listen(l, () => ok(() => new Promise((r) => s.close(r)))); }); }
/* Is someone at work on them now? */
const taken = (name) => new Promise((ok) => { const c = net.connect(line('lock ' + name)); c.on('connect', () => { c.destroy(); ok(true); }); c.on('error', () => ok(false)); });

/* Does something answer at this address? Any answer that is not an error counts. The answer itself is not read. */
function answers(address) { return new Promise((ok) => { const q = (address.startsWith('https:') ? https : http).get(address, { timeout: 5000, rejectUnauthorized: false, headers: { 'cache-control': 'no-cache' } }, (r) => { r.destroy(); ok(r.statusCode < 400 ? null : `It answers with ${r.statusCode}.`); }); q.on('timeout', () => q.destroy()); q.on('error', () => ok('Nothing answers there.')); }); }

/* Which file is it that this line runs? true: a word of the command line itself, or not to be told before; null: it cannot be found; otherwise { path }, and as
   "other" the one that would have run if none of this name lay in the folder. isFile looks into the imagined world, where the deed may have taken one away; without it the disk is asked. */
const SHELL = new Set('assoc break call cd chdir cls color copy date del dir echo echo. endlocal erase exit for ftype goto if md mkdir mklink move path pause popd prompt pushd rd rem ren rename rmdir set setlocal shift start time title type ver verify vol . : [ test true false export source'.split(' ')), real = (p) => { try { return fs.statSync(p).isFile(); } catch (x) { return x.code !== 'ENOENT' && x.code !== 'ENOTDIR'; } };
function which(command, folder, isFile = real) {
  const m = /^\s*(?:"([^"]+)"|([^\s&|<>()]+))/.exec(command); if (!m) return true; const w = m[1] || m[2]; if (SHELL.has(w.toLowerCase()) || /[%!$^]/.test(w)) return true;
  const ends = WIN ? [...(/\.[^.\\/]+$/.test(w) ? [''] : []), ...(process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean).map((e) => e.toLowerCase())] : [''];
  const at = (d) => { for (const e of ends) { const p = path.resolve(d, w + e); if (isFile(p)) return p; } return null; }, here = at(folder); let there = null; if (!/[\\/]/.test(w)) for (const d of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) if ((there = at(d.replace(/"/g, '')))) break;
  return here || there ? { path: here || there, other: here && there && here.toLowerCase() !== there.toLowerCase() ? there : null } : null;
}
module.exports = { run, wait, left, lock, taken, answers, which, line };
