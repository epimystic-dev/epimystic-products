/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Reads back what the page says, part of buttons.js. Each sentence after a look, a healing or a protecting is taken apart and counted a
 * second time on the disk itself: is that file there, is it as it was, are there so many new ones, had so many bytes been wrong? Mend is not
 * asked. A sentence that nobody knows here is a fault as well.
 *
 *   read(what, screen, now, before, thing, help) gives the untrue ones, each with what is so
 *
 * now, before: the world now and before the press. thing: { thing, comp, of, snap } the path of what it is about, its companion, the place of
 * that companion, and what the companion knows: { kind, name, made, files: [{ path, size, time, sha }], folders }.
 */
const { sha } = require('./world.js'), W32 = require('path').win32, low = (p) => p.toLowerCase(), num = (s) => +String(s).replace(/,/g, '');
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), moment = (t) => `${day(t)}, ${new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
/* A list as Mend writes it, taken apart with the names that there can be, for a name may have commas in it: { names, more }, or null when it does not come out. */
function apart(s, names) {
  const l = names.slice().sort((a, b) => b.length - a.length), go = (r) => {
    const m = /^([\d,]+) more$/.exec(r); if (m) return { names: [], more: num(m[1]) };
    for (const n of l) if (low(r).startsWith(low(n))) { const rest = r.slice(n.length); if (!rest) return { names: [n], more: 0 }; for (const sep of [', ', ' and ']) { const x = rest.startsWith(sep) && go(rest.slice(sep.length)); if (x) return { names: [n, ...x.names], more: x.more }; } }
    return null;
  }; return go(s);
}
const sizes = (n) => { if (n < 1000) return `${n} byte${n === 1 ? '' : 's'}`; const v = n / 1000; return `${v < 10 ? Math.round(v * 10) / 10 : Math.round(v)} KB`; };
const SIZE = '[\\d.,]+ (?:bytes?|KB|MB)', BEARS = new RegExp(`^\\d[\\d,]* damaged blocks? of ${SIZE}, wherever (?:they lie|it lies)(?:, or one damage of up to ${SIZE})?$`);
const SILENT = /^(Its date has not changed\. So it is damage, unless you laid another copy there, or a program wrote to it and put the date back\.|Their dates have not changed\. So it is damage, unless you laid other copies there, or a program wrote to them and put the dates back\.)$/;
const SPARE = /^(It bears .+\.|The companion alone cannot bring it back\. Another copy can help.*|(?:[\d,]+ blocks? (?:is|are) (?:lost|lost or changed|other than before)|[\d,]+ blocks? could not be read|Each block that is damaged here was found whole somewhere else, so nothing is lost|Nothing of the (?:folder|file) is lost).*)$/;

function read(what, screen, now, before, { thing, comp, of: place, snap }, help) {
  const out = [], no = (l, why) => { out.push(`${why}: "${l}"`); return true; }, folder = snap.kind === 'folder', at = (q) => (folder ? W32.join(thing, ...q.split('/')) : thing), then = what === 'look' ? now : before, told = new Set(), moved = new Set(); let m;
  const files = snap.files.map((f) => ({ ...f, path: folder ? f.path : W32.basename(thing) })), named = (n) => files.find((f) => low(f.path) === low(n)), file = (w, f) => w.file(at(f.path)), right = (w, f) => { const x = file(w, f); return !!x && sha(x.data) === f.sha; }, tell = (n) => { const f = named(n); if (f) told.add(f); return f; };
  const inside = () => { const l = [], go = (d) => { for (const [, [name, k]] of now.at(d, true).node.kids) { const p = W32.join(d, name); if (k.kids) { if (!help.working(p)) go(p); } else if (!k.link) l.push(p); } }; if (folder && now.isDir(thing)) go(thing); return l.filter((p) => !help.working(p) && !help.aside(p)).map((p) => p.slice(thing.length + 1).split('\\').join('/')); }, link = (p) => !!now.at(p).node?.link;

  /* what a person has done with a file */
  const changed = (l, n, words) => {
    const f = tell(n), x = f && file(then, f); if (!x) return no(l, 'it is not there'); const h = sha(x.data); if (h === f.sha) return no(l, 'it is as it was');
    if ((m = /^now has the content that (.+) had$/.exec(words))) return named(m[1])?.sha === h || no(l, 'it has another'); if (words === 'is as an older companion knows it, and not as this one does') return !!help.older(then, at(f.path), h, snap.made) || no(l, 'none does');
    if (words === 'is whole in itself, and not as this companion knows it') return low(f.path).endsWith('.mend') || no(l, 'it is no companion'); if (words === 'has nothing in common with what the companion knows') return (low(snap.name) !== low(W32.basename(thing)) && !files.some((g) => g.size && right(then, g))) || no(l, 'it has');
    if ((m = /^is an older version, of (.+)$/.exec(words))) return (moment(x.time) === m[1] && x.time < f.time) || no(l, `it is of ${moment(x.time)}`); if ((m = /^was changed on (.+)$/.exec(words))) return (moment(x.time) === m[1] && Math.abs(x.time - f.time) > 2) || no(l, `it is of ${moment(x.time)}`); return no(l, 'nobody knows this sentence');
  };
  const CHANGED = '(now has the content .+|has nothing in common .+|is as an older companion .+|is whole in itself.+|is an older version, of .+|was changed on .+)';
  const damaged = (l, n, words) => {
    const f = tell(n), x = f && file(then, f); if (!x) return no(l, 'it is not there'); if (right(then, f)) return no(l, 'it is whole'); if (Math.abs(x.time - f.time) > 2000) return no(l, `its date has moved, from ${moment(f.time)} to ${moment(x.time)}`);
    const d = f.size - x.data.length, s = new RegExp(`(${SIZE}) too (short|long)`).exec(words); return (d ? s && s[1] === sizes(Math.abs(d)) && (s[2] === 'short') === d > 0 : !s) || no(l, `it has ${x.data.length} bytes, and had ${f.size}`);
  };
  /* what is said after a look and after a healing alike */
  const both = (l) => {
    if ((m = new RegExp(`^(.+?) ${CHANGED}, and was left as it is\\.$`).exec(l))) return changed(l, m[1], m[2]);
    if ((m = /^(.+) is not there under this name\. (.+) holds the same\.$/.exec(l))) { const f = tell(m[1]), x = now.file(at(m[2])); moved.add(low(m[2])); return (f && !file(now, f) && !!x && sha(x.data) === f.sha) || no(l, 'not so'); }
    if ((m = /^A (folder|link|file) stands where (.+) belongs\. Move it away and (?:look|heal) again\.$/.exec(l))) { const p = at((tell(m[2]) || { path: m[2] }).path), { node } = then.at(p); return (m[1] === 'folder' ? !!node?.kids : m[1] === 'link' ? !!node?.link : !!node?.data) || no(l, 'none does'); }
    if ((m = /^(.+) could not be (?:read|healed now)\. Another program holds it, or you have no right to\. Close that program and (?:look|heal) again\.$/.exec(l))) { const f = tell(m[1]); return !f || !!file(then, f)?.lock || no(l, 'nobody holds it'); }
    if ((m = /^([\d,]+) files? (?:is|are) new and not (?:protected yet|in the new place): (.+?)\.(?: Take (?:it|them) there yourself\.)?$/.exec(l))) { const l2 = inside().filter((x) => !named(x) && !moved.has(low(x))), r = apart(m[2], l2); return (r && num(m[1]) === l2.length && new Set(r.names).size + r.more === l2.length) || no(l, `there are ${l2.length}: ${l2.join(', ')}`); }
    if ((m = /^(?:A link is|\d+ links are) not followed and not (?:protected|in the new place|in the pieces): (.+)\.$/.exec(l))) return m[1].split(/, | and /).every((x) => link(at(x))) || no(l, 'not a link');
    if ((m = /^(.+?) (?:is only a link|are only links) now\. What is new behind (?:it|them) is not looked at, and a new companion does not protect what lies there\.$/.exec(l))) return m[1].split(/, | and /).every((x) => link(at(x)) && now.isDir(at(x))) || no(l, 'not a link to a folder');
    if ((m = /^An attempt that was cut off has left (.+)\. When all is whole, delete (?:it|them), unless someone has worked in (?:it|them)\.$/.exec(l))) return !!apart(m[1], help.unfinished()) || no(l, 'not all of them are there');
    return /^And [\d,]+ more\.$/.test(l);
  };

  const LOOK = (l) => {
    if (both(l) || SILENT.test(l) || /^And \d+ more folders?\.$/.test(l) || /^If you took (it|them) away yourself, make a new companion for how it is now\.$/.test(l)) return;
    if ((m = /^The folder (.+) is not there\.$/.exec(l))) return void ((snap.folders.includes(m[1]) && !now.isDir(at(m[1]))) || no(l, 'it is')); if ((m = /^(.+) is not there\.$/.exec(l))) return void ((tell(m[1]) && !now.at(at(named(m[1]).path)).node) || no(l, 'it is'));
    if (/^The (file|folder) .+ is not beside its companion\. If it was moved or has another name now, lay the companion beside it under the same name, and look again\.$/.test(l)) { files.forEach((f) => told.add(f)); return void (now.at(thing).node && no(l, 'it is')); }
    if (/^The companion is damaged in [\d,]+ of its [\d,]+ leaves\.$/.test(l) || new RegExp(`^The companion is ${SIZE} too (long|short)\\. Nothing in it is lost\\.$`).test(l) || l === 'The words at the beginning of the companion are damaged. Nothing else in it is.') return void (help.whole(comp) && no(l, 'it is as it was made'));
    if ((m = /^(?:All ([\d,]+) files are|Its only file is|.+ is) as on (.+), byte for byte, and so is the companion\.$/.exec(l))) return void ((day(snap.made) === m[2] && (!m[1] || num(m[1]) === files.length) && files.every((f) => right(now, f)) && snap.folders.every((d) => now.isDir(at(d))) && help.whole(comp)) || no(l, 'not so'));
    if (/^It holds no file, as on .+, and its companion is whole\.$/.test(l)) return void (files.length && no(l, 'it does'));
    if (/^If that was you, make a new companion for how it is now\.(?: If it was not, or if it was copied without its date, the earlier content can be brought back\.| If it was not, only another copy brings the earlier content back\.)?$/.test(l)) return void (/earlier content/.test(l) && !screen.lines.some((x) => / (was changed on|is an older version|now has the content|has nothing in common|is whole in itself)/.test(x)) && no(l, 'nothing is missing'));
    if ((m = /^Its companion was made for (.+)\. If that was something else, this companion does not belong here\.$/.exec(l))) return void (low(m[1]) === low(W32.basename(thing)) && no(l, 'it was made for this one'));
    if ((m = new RegExp(`^(.+?) ${CHANGED}\\.$`).exec(l))) return void changed(l, m[1], m[2]); if ((m = new RegExp(`^(.+?) is ((?:damaged|not as it was|unreadable|${SIZE} too).*)\\.$`).exec(l))) return void damaged(l, m[1], m[2]); no(l, 'nobody knows this sentence');
  };
  const HEAL = (l) => {
    if (both(l) || l === 'Each healed file was read again from the disk and compared before it took its place.') return;
    if ((m = /^(.+) is again as it was on (.+?)\.(?: ([\d,]+) bytes? in [\d,]+ places? had been (?:other|wrong)\.| (It had been lost)\.)?$/.exec(l))) {
      const f = named(m[1]), a = f && file(now, f), b = f && file(before, f); if (!a || !right(now, f) || day(snap.made) !== m[2]) return void no(l, 'it is not'); if (Math.abs(a.time - f.time) > (a.time % 2000 ? 2 : 2000)) no(l, 'its date is another'); if (b && right(before, f)) no(l, 'it was so before'); if (m[4] && b) no(l, 'it was there');
      if (m[3]) { let n = 0; if (b) for (let i = 0; i < Math.max(a.data.length, b.data.length); i++) if (a.data[i] !== b.data[i]) n++; if (n !== num(m[3])) no(l, `${n} were`); } return;
    }
    if (l === 'The companion was healed as well.') return void (help.whole(now.file(comp) ? comp : place) || no(l, 'it is not')); if (l === 'The companion from before lies beside it again. The later one was put aside, because it does not know what came back.') return void (help.again() || no(l, 'it does not'));
    if ((m = /^The folder (.+) is there again\.$/.exec(l))) return void ((now.isDir(at(m[1])) && !before.isDir(at(m[1]))) || no(l, 'not so')); if ((m = /^(\d+) folders are there again\.$/.exec(l))) return void (snap.folders.filter((d) => !before.isDir(at(d)) && now.isDir(at(d))).length === +m[1] || no(l, 'another number')); no(l, 'nobody knows this sentence');
  };
  const PROTECT = (l) => {
    if (both(l) || new RegExp(`^.+\\.mend lies beside it, ${SIZE}\\. It was read again from the disk and is whole\\.$`).test(l) || /^(None of the files comes back if it is lost completely\. For that it takes more strength\.|Keep the two together: where one goes, the other has to go as well\.|Look at it once in a while\. That is when damage is found early\.)$/.test(l)) return;
    if ((m = /^Each of the ([\d,]+) files comes back even if it is lost completely\.$/.exec(l))) return void (num(m[1]) === files.length || no(l, `there are ${files.length}`)); if ((m = /^A file that is lost completely comes back, except (.+): (?:it is|they are) larger than what is borne\.$/.exec(l))) return void (apart(m[1], files.map((f) => f.path)) || no(l, 'other names'));
    if ((m = /^The new companion knows the (?:files as they are|file as it is) now\. The one before is kept as (.+)\. It is the way back to what was before\.$/.exec(l)) || (m = /^What lay in its place could not be read as a companion, so nobody can say whether something has changed since\. It is kept as (.+)\.$/.exec(l))) return void (now.file(W32.join(W32.dirname(place), m[1])) || no(l, 'it is not there'));
    if (l === 'The companion that Mend knew here is gone, so nobody can say whether something has changed since.') return void (before.file(place) && no(l, 'it was there'));
    if ((m = /^By the companion before, (.+?) (?:is|are) damaged or missing\. From now on that is taken for right\.$/.exec(l))) { const b = help.snap(before, place), r = b && apart(m[1], b.files.map((f) => (folder ? f.path : W32.basename(thing)))); return void (r && r.names.some((x) => { const f = b.files.find((y) => !folder || low(y.path) === low(x)), q = before.file(at(x)); return q && sha(q.data) === f.sha; }) && no(l, 'one of them is as it was')); } no(l, 'nobody knows this sentence');
  };

  for (const l of screen.lines) ({ look: LOOK, heal: HEAL, protect: PROTECT })[what](l);
  /* and what was not said: of each file that is not as it was, something has to be, and of no other */
  const cut = screen.lines.some((l) => /^And [\d,]+ more\.$/.test(l)); if (what === 'look' && !cut) for (const f of files) if (right(now, f) === told.has(f) && !file(now, f)?.lock) no(screen.title, `${f.path} is ${right(now, f) ? '' : 'not '}as it was, and ${told.has(f) ? 'something' : 'nothing'} is said of it`);
  if (what === 'look' && !SPARE.test(screen.spare)) no(screen.spare, 'nobody knows this sentence'); if ((m = /(?:It bears|It could still bear) (.+)\.$/.exec(screen.spare)) && !BEARS.test(m[1])) no(screen.spare, 'nobody knows this sentence');
  if (what === 'heal' && /^It is (healed|whole)/.test(screen.title)) for (const f of files) if (!right(now, f) && !told.has(f)) no(screen.title, `${f.path} is not as it was, and nothing is said of it`);
  if (what === 'protect') { const l = folder ? inside() : [W32.basename(thing)]; if (l.length !== files.length || !files.every((f) => right(now, f))) no(screen.title, `the companion knows ${files.length} files, and there are ${l.length}`); }
  return out;
}
module.exports = { read };
