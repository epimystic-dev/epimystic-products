/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The watcher of one program. programs.js starts it as a process of its own; it goes on when Deed is stopped, and stays until the program has ended.
 * watch() is the part that decides. It is apart from the rest so that the tests can cut the power after each of its steps.
 */
const path = require('path'), { spawn, execFile } = require('child_process'), World = require('./world.js');

/* begin(spec) starts the program and gives what came of it. */
async function watch(fs, spec, begin) {
  for (let i = 0; ; i++) { try { fs.renameSync(spec.ready, spec.begun); break; } catch (e) { if (e.code === 'ENOENT') return null; if (i > 40 || !e.code) throw e; await new Promise((r) => setTimeout(r, 25)); } }          // not there: Deed has decided that it shall not begin
  const press = (p, text) => { const h = fs.openSync(p, text ? 'a' : 'r+'); try { if (text) fs.writeSync(h, text); fs.fsyncSync(h); } finally { fs.closeSync(h); } }; press(spec.begun);
  const r = await begin(spec), W = World(fs, { breathe: () => {} });
  /* A program seldom presses to the disk what it writes, and a power cut a little later could still take it. So it is done for it, for what the deed knows of and for
     what came or changed where it ran. Only then is it written down that it ended. If it could not be done for all of it, that is written down too. */
  for (const p of spec.firm || []) if (!(await W.firm(p))) r.loose = true;
  if (spec.before) { const was = W.read(spec.before), now = was && (await W.list(spec.folder, { most: 5000 })); if (!now) r.loose = true; else { const b = new Map(was.map((e) => [World.key(e.p), e])); for (const e of now) { const x = b.get(World.key(e.p)); if (e.k === 'file' && !(x && x.s === e.s && x.m === e.m) && !(await W.firm(e.p ? path.join(spec.folder, e.p) : spec.folder))) r.loose = true; } } }
  for (const p of spec.pressed || []) press(p, '.');                                                                       // each drive keeps an order of its own; so each is pressed
  const t = spec.ended + '.new', w = fs.openSync(t, 'w'); try { fs.writeSync(w, JSON.stringify(r)); fs.fsyncSync(w); } finally { fs.closeSync(w); } fs.renameSync(t, spec.ended); return r;
}
module.exports = { watch };

if (require.main === module) {
  const fs = require('fs'), net = require('net'), WIN = process.platform === 'win32', spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); let child = null, mark = null;
  const kill = (as) => { if (mark) return; mark = as; if (!child) return; if (WIN) execFile(World.system('taskkill.exe'), ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, () => {}); else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it has just ended */ } };
  const env = { ...process.env }; for (const k of Object.keys(env)) if (k.toLowerCase() === 'nodefaultcurrentdirectoryinexepath') delete env[k];              // a program that lies in the folder is found there, everywhere alike
  /* A sign of life every few seconds, pressed to the disk: so it is known later until when the program worked, also when nobody was left to write down its end. */
  const beat = () => { try { const h = fs.openSync(spec.begun, 'a'); try { fs.writeSync(h, '.'); fs.fsyncSync(h); } finally { fs.closeSync(h); } } catch { /* then the next one */ } };
  const begin = () => new Promise((ok) => {
    if (mark) return ok({ code: -1, ...mark }); const out = fs.openSync(spec.said, 'a'), alive = setInterval(beat, 2000); let late = null; const over = (r) => { clearTimeout(late); clearInterval(alive); ok(mark ? { ...r, ...mark } : r); };
    try { child = spawn(spec.command, { shell: true, cwd: spec.folder, env, stdio: ['ignore', out, out], windowsHide: true, detached: !WIN }); } catch (e) { fs.closeSync(out); return over({ why: e.message }); } fs.closeSync(out);
    child.on('error', (e) => over({ why: e.message })); child.on('exit', (code, sig) => over({ code: code ?? -1, ...(sig ? { sig } : {}) })); if (spec.limit) late = setTimeout(() => kill({ late: true }), Math.min(spec.limit * 1000, 2147483647));
  });
  /* It can be reached for as long as it lives. That it can be reached is how Deed knows that the program is still at work. */
  const server = net.createServer((s) => { s.on('error', () => {}); s.on('data', (d) => { if (String(d).includes('stop')) kill({ stopped: true }); }); }); server.on('error', () => process.exit(3));
  server.listen(spec.line, () => watch(fs, spec, begin).then(() => process.exit(0), () => process.exit(4)));
}
