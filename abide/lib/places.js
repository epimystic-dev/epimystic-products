/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Where a store should lie, and what that means.
 *
 * Two drive letters can be two parts of one disk. Then a store on the other letter dies together with the folder. So Abide does
 * not trust the letters. It asks Windows which disk each drive lies on, and says plainly what it found.
 *
 * The first store is proposed on another disk that is built in, if there is one with enough room. Otherwise it is proposed on
 * the drive of the folder itself: in the folder Abide at its root, or, on the drive Windows runs from, in your own folder. It is
 * never proposed inside the folder of this program: whoever deletes or replaces the program would delete every moment with it.
 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFile, execFileSync } = require('child_process'), A = require('./abide.js');
const WIN = process.platform === 'win32', OWN = process.env.ABIDE_DATA || path.join(__dirname, '..', 'data');
/* The note lies beside the program. If nothing can be written there, it lies among the settings of the person. */
const FILES = [OWN, ...(process.env.ABIDE_DATA ? [] : [path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.config'), 'Epimystic Abide')])].map((d) => path.join(d, 'places.json'));

/* of two notes the newer one counts */
const age = (f) => { try { return -fs.statSync(f).mtimeMs; } catch { return 0; } }, read = () => { for (const f of [...FILES].sort((a, b) => age(a) - age(b))) try { const p = JSON.parse(fs.readFileSync(f, 'utf8')); return { stores: p.stores || [], folders: p.folders || {} }; } catch { /* the next one */ } return null; };
/* The note is either the old one or the new one, also after a power cut. Another Abide may write at the same moment: so it is
   looked whether what was written is there, and if not, it is written once more. */
function change(f, holds, file = FILES[0]) {
  for (let i = 0; i < 8; i++) {
    const p = read() || { stores: [], folders: {} }; f(p); const t = `${file}.${process.pid}.new`;
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); const h = fs.openSync(t, 'w'); try { fs.writeSync(h, Buffer.from(JSON.stringify(p, null, 1))); fs.fsyncSync(h); } finally { fs.closeSync(h); } }
    catch (e) { const next = FILES[FILES.indexOf(file) + 1]; if (!next) throw e; return change(f, holds, next); }
    try { fs.renameSync(t, file); } catch (e) { if (i > 6) throw e; } if (holds(read() || { stores: [], folders: {} })) return; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * 2 ** i);
  }
}
const letters = () => 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => l + ':\\').filter((r) => fs.existsSync(r));

/* The stores Abide knows. If its note is gone, it looks where stores are proposed. */
function stores() {
  let p = read(); if (!p) { p = { stores: [...(WIN && !process.env.ABIDE_DATA ? letters() : []), os.homedir()].map((r) => path.join(r, 'Abide')).filter((d) => A.isStore(d)), folders: {} }; const l = p.stores; if (l.length) try { change((q) => { for (const d of l) if (!q.stores.includes(d)) q.stores.push(d); }, () => true); } catch { /* then it looks again the next time */ } }
  return p.stores.map((dir) => ({ dir, here: A.isStore(dir) }));
}
function remember(dir, folder) {
  const d = path.resolve(dir), k = folder && A.key(path.resolve(folder)), has = (p) => p.stores.some((x) => A.key(x) === A.key(d));
  change((p) => { if (!has(p)) p.stores.push(d); if (k) p.folders[k] = d; }, (p) => has(p) && (!k || p.folders[k] === d));
}
function forget(dir) {
  const d = A.key(path.resolve(dir)); if (!read()) return;
  change((p) => { p.stores = p.stores.filter((x) => A.key(x) !== d); for (const k in p.folders) if (A.key(p.folders[k]) === d) delete p.folders[k]; }, (p) => !p.stores.some((x) => A.key(x) === d));
}

/* Which disk is each drive on? { C: { disk: 0, name, usb } }. Asked once, and again when a drive is there that was not known. */
let known = null, asking = null; const drives = () => letters().map((l) => l[0]), settled = () => !WIN || !!process.env.ABIDE_DISKS || (!!known && drives().every((l) => l in known));
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const SHELL = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ASK = ['-NoProfile', '-NonInteractive', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Partition | Where-Object DriveLetter | ForEach-Object { $d = Get-Disk -Number $_.DiskNumber; \"$($_.DriveLetter)|$($_.DiskNumber)|$($d.BusType)|$($d.FriendlyName)\" }"], HOW = { encoding: 'utf8', windowsHide: true, timeout: 60000, env: PLAIN };
function hear(out) { known = Object.fromEntries(drives().map((l) => [l, null])); for (const l of out.split(/\r?\n/)) { const [d, n, bus, name] = l.split('|'); if (n) known[d] = { disk: +n, usb: /usb/i.test(bus), name }; } }
function disks() { if (process.env.ABIDE_DISKS) return JSON.parse(process.env.ABIDE_DISKS); if (!settled()) try { hear(execFileSync(SHELL, ASK, HOW)); } catch { hear(''); } return known || {}; }
/* The same without standing still, for the page: Windows takes some seconds to answer. */
const learn = () => (settled() ? Promise.resolve() : asking ||= new Promise((ok) => execFile(SHELL, ASK, HOW, (e, out) => { hear(e ? '' : out); asking = null; ok(); })));
const letter = (p) => (/^([a-z]):/i.exec(path.resolve(p)) || [])[1]?.toUpperCase();
const end = (p) => { const r = A.key(path.resolve(p)); return r.endsWith(path.sep) ? r : r + path.sep; }, inside = (a, b) => end(a).startsWith(end(b)), knows = (dir) => !!read()?.stores.some((x) => A.key(x) === A.key(path.resolve(dir)));
/* A place that a person names: if it holds other things, the store gets a folder of its own in it. */
const own = (dir) => { const d = path.resolve(dir); try { return !A.isStore(d) && fs.existsSync(d) && A.foreign(d) ? path.join(d, 'Abide') : d; } catch { return d; } };
/* The same for a store that is there already: E:\ stands for E:\Abide, if the store lies in there. */
const at = (dir) => { const d = path.resolve(dir), in_ = path.join(d, 'Abide'); return !A.isStore(d) && A.isStore(in_) ? in_ : d; };
/* What it means that the store lies there: safe is true, false, or null when it could not be found out. */
function meaning(store, folder) {
  const a = letter(store), b = letter(folder), D = disks(), s = D[a], f = D[b], copy = 'Copy the store to another disk from time to time.'; if (inside(store, folder)) return { safe: false, text: `The store lies inside this folder. If the folder is deleted, every moment is deleted with it. ${copy}` };
  if (a && a === b) return { safe: false, text: `The store lies on the same drive as the folder. That helps when something is overwritten or deleted. It does not help when the disk dies: then both are gone. ${copy}` };
  if (s && f && s.disk === f.disk) return { safe: false, text: `The drives ${a}: and ${b}: are two parts of one disk. That helps when something is overwritten or deleted. It does not help when the disk dies: then both are gone. ${copy}` };
  if (s && f) return { safe: true, text: `The store lies on another disk than the folder. If one of the two dies, the other is still there.${s.usb ? ' It is a disk that can be unplugged. It must be connected when you keep a moment.' : ''}` };
  return { safe: null, text: `Abide could not find out whether the store lies on another disk than the folder. If it is the same one and it dies, both are gone. ${copy}` };
}
function room(p) { try { for (let d = path.resolve(p); ; d = path.dirname(d)) if (fs.existsSync(d)) { const v = fs.statfsSync(d); return v.bavail * v.bsize; } } catch { return 0; } }
/* Where a store for this folder is, or should be made. */
function placeFor(folder) {
  folder = path.resolve(folder); const p = read(), k = A.key(folder), all = stores(), dir = p?.folders[k]; if (dir) return dir; for (const s of all) if (s.here) try { if (A.momentsOf(A.open(s.dir), folder).length) return s.dir; } catch { /* not readable now */ } const first = all.find((s) => s.here) || all[0]; if (first) return first.dir;
  const D = disks(), l = letter(folder), own = D[l]; if (own) { const best = Object.entries(D).filter(([x, d]) => d && d.disk !== own.disk && !d.usb && x !== l).map(([x]) => [x, room(x + ':\\')]).sort((a, b) => b[1] - a[1])[0]; if (best && best[1] > 2e10) return best[0] + ':\\Abide'; }
  const root = path.parse(folder).root; return WIN && letter(os.homedir()) !== l ? path.join(root, 'Abide') : path.join(os.homedir(), 'Abide');
}
module.exports = { stores, knows, own, at, remember, forget, disks, learn, meaning, placeFor, room };
