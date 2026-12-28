/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of the tests in desk.js and command.js: a temporary folder, small programs, counting */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process'), D = require('../lib/desk.js'), CLI = path.join(__dirname, '..', 'witness.js');
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-test-')), env = { ...process.env }; delete env.WITNESS; delete env.WITNESS_BY; let n = 0, good = 0; const bad = [];
const ok = (c, what) => { if (c) good++; else bad.push(typeof what === 'function' ? what() : what); };
const place = (name = 'record.txt') => { const d = path.join(top, 'p' + ++n); fs.mkdirSync(d); return path.join(d, name); };           // a record in a folder of its own
const js = (dir, code) => { const f = path.join(dir, `do${++n}.js`); fs.writeFileSync(f, code); return `"${process.execPath}" "${f}"`; };      // a small program, as one line for the shell
const cmd = (dir, a, more = {}) => spawnSync(process.execPath, [CLI, ...a], { cwd: dir, env: { ...env, ...more }, encoding: 'utf8', timeout: 180000 });
/* the same without waiting for it, so that up to six can go on at once */
let free = 6; const queue = []; async function later(dir, a) { if (free) free--; else await new Promise((go) => queue.push(go)); try { return await start(dir, a); } finally { if (queue.length) queue.shift()(); else free++; } }
const start = (dir, a) => new Promise((done) => { const c = spawn(process.execPath, [CLI, ...a], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] }), r = { stdout: '', stderr: '' }; for (const k of ['stdout', 'stderr']) { c[k].setEncoding('utf8'); c[k].on('data', (d) => { r[k] += d; }); } c.on('close', (status) => done({ ...r, status })); });
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), fails = (f) => { try { f(); return ''; } catch (e) { return e.message; } }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* runs the parts that are named on the command line, or all of them side by side, and says how it went */
async function main(parts) {
  const only = process.argv.slice(2).filter((a) => parts[a]); if (!only.length) { fs.rmSync(top, { recursive: true, force: true }); return require('./parts.js')(process.argv[1], Object.keys(parts)); }
  try { for (const k in parts) if (only.includes(k)) await parts[k](); } catch (e) { bad.push(e.stack); }
  for (let i = 0; ; i++) try { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); break; } catch (e) { if (i > 20) { bad.push('the temporary folder is still there: ' + e.message); break; } await sleep(500); }
  console.log(bad.length ? `\n${bad.length} FAILED, for example:\n   ${[...new Set(bad)].slice(0, 8).join('\n   ')}` : `\n${good.toLocaleString('en')} checks, all held`); process.exitCode = bad.length ? 1 : 0;
}
module.exports = { D, C: D.C, CLI, top, env, ok, place, js, cmd, later, sha, fails, sleep, main, tell: (s) => console.log(s) };
