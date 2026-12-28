/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict'; // part of test.js: deeds made up by chance
/*
 * Deeds made up by chance, and the plain definition of what they mean.
 *
 * The definition knows nothing of Deed: the world is a list of places, and every act is said in a line or two (copy: what lies under A also lies
 * under B). Deed's own result is held against it. The deeds are written as text, in the language, so that the reading of it is tried as well.
 */
const path = require('path'), { brief } = require('./disk.js'), key = (p) => p.toLowerCase(), under = (p, root) => key(p) === key(root) || key(p).startsWith(key(root) + '\\');

class Plain {
  constructor(m = new Map()) { this.m = new Map(m); }                               // place in small letters -> { at, folder } or { at, bytes } or { at, link }
  has(p) { return this.m.get(key(p)); } list(p) { return [...this.m.values()].filter((e) => under(e.at, p)); } free(p) { const up = this.has(path.dirname(p)); return !this.has(p) && up && up.folder; }
  put(p, e) { this.m.set(key(p), { ...e, at: p }); } out(p) { for (const e of this.list(p)) this.m.delete(key(e.at)); }
  folder(p) { for (const x of [p]) { const up = []; for (let y = x; !this.has(y); y = path.dirname(y)) up.unshift(y); for (const y of up) this.put(y, { folder: true }); } }
  copy(a, b) { const l = this.list(a); this.out(b); for (const e of l) this.put(b + e.at.slice(a.length), e); } move(a, b) { const l = this.list(a); this.out(b); this.out(a); for (const e of l) this.put(b + e.at.slice(a.length), e); }
  print() { return [...this.m.values()].map((e) => (e.folder ? e.at.replace(/\\$/, '') + '\\' : e.link ? `${e.at} ${e.door ? '=' : '-'}> ${e.link}` : `${e.at} ${brief(e.bytes)}`)).sort().join('\n'); }
}
const same = (print) => print.split('\n').map((l) => l.replace(/^([CD]:)\\\\$/, '$1\\')).sort().join('\n');              // the disk's own list, in the order of the definition's

/* Deeds by chance. top: the folders in which everything takes place, for example one on each of two drives. */
function chance(seed, { tops, files, today, elsewhere = null }) {
  let s = seed >>> 0; const rnd = (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * n); }, pick = (l) => l[rnd(l.length)], few = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const NAMES = ['a', 'b.txt', 'Read me.md', 'gr\u00fcn', '\u0915\u0925\u093e.txt', 'x.js', '\u6f22\u5b57', 'deep', 'src', 'q w', 'Z', 'it\u2019s (1), a & b.csv', '.hidden', 'new', 'was'], WORDS = ['apple', 'pear', 'plum', 'say "hi"', '\u0915\u0925\u093e', 'x=1', '{today}', 'a|b', '\\n', '#no', '  in']; let n = 0;
  const fill = (t) => t.replaceAll('{today}', today), text = () => (rnd(7) ? few(1 + rnd(6), () => pick(WORDS) + ' ' + rnd(9)).join(pick(['\n', '\r\n'])) : rnd(2) ? '' : few(3000, () => 'long ').join('')), quote = (t) => `"${t.replace(/"/g, '""')}"`;
  /* a small world to begin with */
  function world() { const M = new Plain(), dirs = []; for (const t of tops) { for (let p = t, up = []; ; p = path.dirname(p)) { up.unshift(p); if (path.dirname(p) === p) { for (const x of up) M.put(x, { folder: true }); break; } } dirs.push(t); } for (let i = 0; i < 5 + rnd(9); i++) { const p = path.join(pick(dirs), pick(NAMES)); if (M.has(p)) continue; if (rnd(3)) M.put(p, rnd(8) ? { bytes: Buffer.from(text()) } : { bytes: Buffer.from(text(), 'utf16le') }); else if (elsewhere && rnd(6) === 0) M.put(p, rnd(3) ? { link: elsewhere } : { link: elsewhere, door: true }); else { M.put(p, { folder: true }); dirs.push(p); } } return M; }
  /* what a program does, step by step, within the places it may touch */
  function work(M, root, k) { const steps = []; for (let i = 0; i < k; i++) { const all = M.list(root).filter((e) => !M.list(e.at).some((x) => x.door)), f = all.filter((e) => e.bytes), d = all.filter((e) => e.folder), h = rnd(6), up = d.length ? pick(d).at : null, p = up ? path.join(up, 'made ' + rnd(5)) : root; if ((h < 2 || !all.length) && !M.has(p) && (up || M.has(path.dirname(root))?.folder)) { const b = Buffer.from('by a program ' + rnd(99)); steps.push(['write', p, b]); M.put(p, { bytes: b }); } else if (h === 2 && f.length) { const e = pick(f), b = Buffer.from('changed ' + rnd(99)); steps.push(['write', e.at, b]); M.put(e.at, { bytes: b }); } else if (h === 3 && all.length > 1) { const e = pick(all.filter((x) => key(x.at) !== key(root))); steps.push(['out', e.at]); M.out(e.at); } else if (h === 4 && f.length && up && !M.has(p)) { const e = pick(f); steps.push(['move', e.at, p]); M.move(e.at, p); } else if (h === 5 && up && !M.has(p)) { steps.push(['folder', p]); M.put(p, { folder: true }); } } return steps; }
  const programs = [], add = (p) => programs.push(p) - 1;

  /* One deed: its text, the world after each act, and the act that cannot succeed, if there is one. never: may it have acts that cannot be taken back? */
  function deed(M0, { acts = 2 + rnd(7), wrong = rnd(5) === 0 ? rnd(acts) : -1, never = false, inner = 0, put = true } = {}) {
    let M = new Plain(M0.m); const lines = [`deed By chance ${++n}`], after = [], sends = []; let bad = null, k = 0; const top = pick(tops), any = (f = () => true) => { const l = [...M.m.values()].filter((e) => tops.some((t) => under(e.at, t) && key(e.at) !== key(t)) && f(e)); return l.length ? pick(l) : null; }, up = () => (any((e) => e.folder && !e.link) && rnd(4) ? any((e) => e.folder).at : pick(tops)), place = () => { for (let i = 0; i < 30; i++) { const p = path.join(up(), pick(NAMES) + (rnd(2) ? '' : rnd(9))); if (!M.has(p)) return p; } return path.join(top, 'free ' + n + ' ' + rnd(1e6)); };
    const door = (p) => M.list(p).some((e) => e.door), done = (l) => { lines.push(...[].concat(l)); after.push(new Plain(M.m)); k++; }, fails = (l) => { lines.push(...[].concat(l)); bad = { at: String(k + 1) }; k++; };
    while (k < acts) {
      const w = k === wrong && !bad, h = never && rnd(5) === 0 ? 12 : rnd(put ? 13 : 9), src = any((e) => !e.link), file = any((e) => e.bytes && !e.link); 
      if (w) {                                                                                 // an act that cannot succeed
        const x = rnd(7); if (x === 0) fails(`remove ${quote(path.join(top, 'not there'))}`); else if (x === 1 && src) fails(`copy ${quote(src.at)} to ${quote(any().at)}`); else if (x === 2) fails(`make file ${quote(path.join(top, 'no such', 'folder', 'x'))} with "x"`); else if (x === 3 && file) fails(`change in ${quote(file.at)} "this is not in it" to "x"`); else if (x === 4 && src) fails(`move ${quote(src.at)} to ${quote(path.join(src.at, 'inside'))}`); else if (x === 5 && file) fails(`make folder ${quote(file.at)}`); else if (x === 5) { const e = [...M.m.values()].find((y) => y.door && tops.some((t) => under(y.at, t))); if (e && tops.every((t) => key(t) !== key(path.dirname(e.at)))) fails(`copy ${quote(path.dirname(e.at))} to ${quote(path.join(top, 'copy of a door'))}`); } else if (x === 6) fails(`make file ${quote(place())} with "x"\n  expect "y" in ${quote(top)}`);
        continue;
      }
      if (h === 0) { const p = rnd(4) ? place() : path.join(place(), pick(NAMES), 'deeper'); M.folder(p); done(`make folder ${quote(p)}`); }
      else if (h === 1) { const p = place(), t = text().replace(/\r/g, ''); if (t.includes('\n') || rnd(3) === 0) { const l = t.split('\n'); M.put(p, { bytes: Buffer.from(fill(l.join('\n') + '\n')) }); done([`make file ${quote(p)} with`, ...l.map((x) => `  | ${x}`)]); } else { M.put(p, { bytes: Buffer.from(fill(t)) }); done(`make file ${quote(p)} with ${quote(t)}`); } }
      else if (h === 2 && src) { const p = place(); if (under(p, src.at) || door(src.at)) continue; M.copy(src.at, p); done(`copy ${quote(src.at)} to ${quote(p)}`); }
      else if (h === 3 && src) { const p = place(); if (under(p, src.at) || (door(src.at) && p[0] !== src.at[0])) continue; M.move(src.at, p); done(`move ${quote(src.at)} to ${quote(p)}`); }
      else if (h === 4 && src) { M.out(src.at); done(`remove ${quote(src.at)}`); }
      else if (h === 5 && src) { const t = any((e) => !e.link); if (under(t.at, src.at) || under(src.at, t.at)) continue; const how = rnd(2) ? 'copy' : 'move'; if (door(src.at) && (how === 'copy' || t.at[0] !== src.at[0])) continue; M[how](src.at, t.at); done(`${how} ${quote(src.at)} over ${quote(t.at)}`); }
      else if (h === 6 && file) { const wide = file.bytes.length > 1 && file.bytes.length % 2 === 0 && file.bytes.includes(0), t = file.bytes.toString(wide ? 'utf16le' : 'utf8').split(/\r?\n/), l = t.filter((x) => x && t.join('\n').split(x).length === 2 && !/[\0\ufeff]/.test(x) && !/\{today\}/.test(x)); if (!l.length || wide) continue; const old = pick(l), neu = 'new ' + rnd(99), was = file.bytes.toString('utf8'); if (was.split(old).length !== 2) continue; M.put(file.at, { bytes: Buffer.from(was.replace(old, () => neu)) }); done(`change in ${quote(file.at)} ${quote(old)} to ${quote(neu)}`); }
      else if (h === 7 && src) { const p = path.join(path.dirname(src.at), [...path.basename(src.at)].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('')); if (p === src.at || key(p) !== key(src.at)) continue; M.move(src.at, p); done(`move ${quote(src.at)} to ${quote(p)}`); }
      else if (h === 8) { if (rnd(2)) done(`ask "Is it well? ${rnd(9)}"`); else if (file) done(`wait at most 2 seconds until file ${quote(file.at)} is there`); }
      else if (h === 9 || h === 10) {                                                      // a program, undone by putting back what it may touch; sometimes it fails half way
        const t = rnd(5) && src ? src.at : place(); if (door(t)) continue; const S = new Plain(M.m), steps = work(S, t, 1 + rnd(5)), code = !bad && rnd(9) === 0 && wrong < 0 ? 3 : 0, x = add({ steps, code }), l = [`run prog ${x} in ${quote(pick(tops))}`, `  to undo it put back ${quote(t)}`], e = [...S.m.values()].find((y) => under(y.at, t)); if (code) { fails(l); bad.program = true; continue; } M = S; if (e && rnd(2)) l.push(`  expect ${e.folder ? 'folder' : 'file'} ${quote(e.at)}`); if (!e && rnd(2)) l.push(`  expect nothing at ${quote(t)}`); done(l);
      } else if (h === 11) {                                                                    // a program that brings one file, undone by another that takes it away; or one that only looks
        if (rnd(3)) { const p = place(), b = Buffer.from('brought ' + rnd(99)); M.put(p, { bytes: b }); done([`run prog ${add({ steps: [['write', p, b]], code: 0 })} in ${quote(top)}`, `  expect it ends well`, `  expect ${quote(b.toString())} in ${quote(p)}`, `  to undo it run prog ${add({ steps: [['out?', p]], code: 0 })} in ${quote(top)}`]); } else done([`run prog ${add({ steps: [], code: 0, says: 'all is well' })} in ${quote(top)}`, '  expect it says "is well"', '  there is nothing to undo, because it only looks']);
      } else if (h === 12) {
        if (never && rnd(4)) { const x = add({ steps: [], code: rnd(7) ? 0 : 5, send: true }); sends.push(x); if (programs[x].code) { if (bad || wrong >= 0) { programs[x].code = 0; } else { fails([`run prog ${x} in ${quote(top)}`, '  this cannot be taken back, because it is sent']); bad.program = true; bad.never = true; continue; } } done([`run prog ${x} in ${quote(top)}`, '  this cannot be taken back, because it is sent']); after.at(-1).never = true; }
        else if (inner < 2 && !bad && wrong < 0) { const d = deed(M, { acts: 1 + rnd(4), wrong: -1, never: false, inner: inner + 1, put }); if (d.bad) { inside.push(...d.files); continue; } const f = path.join(files, `inner ${n} ${rnd(1e6)}.deed`); d.files.push([f, d.text]); inside.push(...d.files); M = d.end; k++; lines.push(`do ${quote(f)}`); after.push(new Plain(M.m)); }
      }
    }
    const own = inside.splice(0); return { text: lines.join('\n') + '\n', start: M0, end: M, after, bad, sends, files: own };
  }
  const inside = [];
  return { rnd, pick, world, deed, programs };
}
module.exports = { Plain, chance, same, under };
