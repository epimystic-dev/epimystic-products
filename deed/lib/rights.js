/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Who may read and change a thing. On Windows a new thing takes its rights from the folder in which it is made, and keeps them when it is moved. Deed lays everything
 * ready in a folder of its own, and there other rights may hold than at the place it is meant for: a letter for a locked folder would then lie open.
 *
 * So the rights are set before anything is laid there. like() gives an empty folder the rights of another one; what is then made in it takes them over, as if it had
 * been made at its place. same() gives a thing the very rights of another, for a file that is changed and for what may have to be put back.
 * It is done with what belongs to Windows. Where there are no rights, as on a stick, and where they are alike, as nearly always, nothing has to be done.
 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { execFile } = require('child_process'), { system } = require('./world.js');
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const WIN = process.platform === 'win32', long = (p) => (p.length > 240 && !p.startsWith('\\\\') ? '\\\\?\\' + p : p);
const icacls = (...a) => new Promise((ok) => execFile(system('icacls.exe'), a, { windowsHide: true, maxBuffer: 1 << 28, encoding: 'utf8' }, (e, out) => ok(e ? null : out)));
const known = new Map(), FRESH = 3000;                                                                                              // looked up once for each folder, for a few seconds, or until a program has run: in the meantime someone may lock it
const parts = (rights) => rights.match(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g) || [], bare = (x) => x.replace(/^(\([^;]*;[^;]*?)ID([^;]*;)/, '$1$2');                  // the single rights; and one of them as if it had been given here and not handed down
/* What a new thing in this folder would take over, as one text. null: there are no rights to be told here. */
async function handed(dir) { const k = dir.toLowerCase(); if (!(known.get(k)?.at > Date.now() - FRESH)) { const at = Date.now(), w = await written(dir, false); known.set(k, { at, says: w && w[0] ? parts(w[0][1]).map(bare).filter((x) => /^\([^;]*;[^;]*(OI|CI)/.test(x)).sort().join('') : null }); } return known.get(k).says; }
/* A list that is handed to Windows, or comes from there. It goes at once; only if Deed is cut off in this very moment does it stay, and then it goes with the next deed. */
const LIST = path.join(os.tmpdir(), 'deed-rights-'), fresh = () => LIST + crypto.randomBytes(8).toString('hex');
function forget() { known.clear(); try { for (const n of fs.readdirSync(os.tmpdir())) { const f = path.join(os.tmpdir(), n); if (f.startsWith(LIST) && Date.now() - fs.statSync(f).mtimeMs > 6e5) fs.rmSync(f, { force: true }); } } catch { /* then another time */ } }
/* The rights of things, as Windows writes them down: [name, rights] below the folder in which they lie. */
async function written(p, all) { const f = fresh(); try { if ((await icacls(long(p), '/save', f, ...(all ? ['/T'] : []), '/C', '/Q', '/L')) === null && !fs.existsSync(f)) return null; const l = fs.readFileSync(f, 'utf16le').split('\r\n'), out = []; for (let i = 0; i + 1 < l.length; i += 2) if (l[i]) out.push([l[i].replace(/^\ufeff/, ''), l[i + 1]]); return out; } catch { return null; } finally { fs.rmSync(f, { force: true }); } }
/* Sets them: [{ path, dir, rights }]. icacls can do this only for administrators, PowerShell for everyone who owns the thing. */
const SET = "$ErrorActionPreference='Stop'; $l = Get-Content -Raw -Encoding UTF8 -LiteralPath $env:DEED_RIGHTS | ConvertFrom-Json; foreach ($x in $l) { if ($x.dir) { $a = New-Object Security.AccessControl.DirectorySecurity; $a.SetSecurityDescriptorSddlForm($x.rights, 'Access'); [IO.Directory]::SetAccessControl($x.path, $a) } else { $a = New-Object Security.AccessControl.FileSecurity; $a.SetSecurityDescriptorSddlForm($x.rights, 'Access'); [IO.File]::SetAccessControl($x.path, $a) } }";
async function give(list) {
  if (!list.length) return; const f = fresh();
  try { fs.writeFileSync(f, JSON.stringify(list.map((x) => ({ ...x, path: long(x.path) })))); await new Promise((ok, no) => execFile(system('WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SET], { windowsHide: true, encoding: 'utf8', env: { ...PLAIN, DEED_RIGHTS: f } }, (e) => (e ? no(new Error(`The rights of what is laid ready at ${list[0].path} could not be set.`)) : ok()))); } finally { fs.rmSync(f, { force: true }); }
}

/* "dir" is empty, lies in "home", and shall hand on what "parent" hands on. It gets these rights as its own, so that nothing of the folder around it comes in. */
async function like(dir, parent, home) { if (!WIN) return; const a = await handed(home), b = await handed(parent); if (a === null || b === null || a === b) return; const w = await written(parent, false); if (w && w[0]) await give([{ path: dir, dir: true, rights: 'D:P' + parts(w[0][1]).map(bare).join('') }]); }
/* "to" shall have the very rights of "from", where they are not only what its folder hands on. "names": the same for what lies in it, [name, is it a folder]. */
async function same(from, to, names) {
  if (!WIN) return; const w = await written(from, !!names); if (!w) return; const own = (r) => /^D:[A-Z]*P/.test(r) || (r.match(/\([^;]*;[^;]*;/g) || []).some((x) => !/;[A-Z]*ID[A-Z]*;$/.test(x)), base = path.basename(from), kinds = new Map(names ? names.map(([n, dir]) => [(n ? base + '\\' + n.split('/').join('\\') : base).toLowerCase(), dir]) : [[base.toLowerCase(), false]]);
  await give(w.filter(([n, r]) => kinds.has(n.toLowerCase()) && own(r)).map(([n, r]) => ({ path: to + n.slice(base.length), dir: kinds.get(n.toLowerCase()), rights: r })));
}
module.exports = { like, same, forget };
