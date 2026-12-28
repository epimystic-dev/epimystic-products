/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * What Mend remembers between two days: where the companions are and when each was last looked at, which files are still
 * kept, and which disk has shown damage before. It is one small file on this computer. Without it everything still
 * works, but nobody could say that a disk shows damage for the second time.
 *
 * Several may write in it: the page that is open since the morning, and the look of the system's own scheduler. So it is read
 * again before each act and each change. And because it is a file that is kept for years, a copy of it lies beside it.
 */
const path = require('path'), { key, day } = require('./files.js'), COPY = '.copy';

class Diary {
  constructor(disk, file) { this.disk = disk; this.file = file; this.d = { things: [], disks: {}, kept: [] }; this.lost = null; this.load(); }
  /* unknown: neither it nor its copy can be read, so nobody knows what was in it. */
  load() {
    let d = null, broken = false; if (this.file) for (const f of [this.file, this.file + COPY]) try { const x = JSON.parse(this.disk.fs.readFileSync(f, 'utf8')); if (!Array.isArray(x.things) || !x.disks || !Array.isArray(x.kept)) throw new Error('this is something else'); d = x; break; } catch (e) { if (e.code !== 'ENOENT') broken = true; }
    if (d) this.d = d; this.unknown = broken && !d && !this.d.things.length; this.aside = new Map(this.d.kept.map((k) => [key(k.kept), k]));
  }
  save() {
    if (!this.file) return;
    try {
      this.disk.makeFolder(path.dirname(this.file)); if (this.unknown) this.disk.move(this.file, this.file + '.damaged', this.disk.face(this.file + '.damaged')); const all = Buffer.from(JSON.stringify(this.d, null, 1));
      for (const f of [this.file, this.file + COPY]) { const t = this.file + '.new', h = this.disk.create(t); try { this.disk.write(h, all, 0); this.disk.press(h); } finally { this.disk.close(h); } this.disk.move(t, f, this.disk.face(f)); }
      this.lost = null; this.unknown = false;
    } catch (e) { this.lost = `Mend could not write down what it has seen: ${e.message}`; }      // the work itself does not depend on it
  }
  change(f) { this.load(); f(this.d); this.save(); }

  thing(companion) { return this.d.things.find((t) => key(t.companion) === key(companion)); }
  put(companion, facts) { this.change((d) => { const t = this.thing(companion); if (t) Object.assign(t, facts); else d.things.push({ companion, ...facts }); }); }
  forget(companion) { this.change((d) => { d.things = d.things.filter((t) => key(t.companion) !== key(companion)); }); }

  /* Damage that nobody caused by writing. The same damage seen again is not a second one, and what is found on one day may have one cause.
     Gives on how many days this disk has shown damage. */
  damage(dev, companion, name, numbers, when) {
    let l, fresh; this.change((d) => { const t = this.thing(companion), before = new Set((t && t.hurt) || []); fresh = numbers.filter((n) => !before.has(n)).length; l = (d.disks[dev] ||= []); const e = l.at(-1); if (fresh) { if (e && e.name === name && day(e.when) === day(when)) e.places += fresh; else l.push({ when, name, places: fresh }); } if (t) t.hurt = numbers; if (!l.length) delete d.disks[dev]; });
    return { times: new Set(l.map((e) => day(e.when))).size, events: l.slice(-6), fresh };
  }

  /* What was put aside: [{ of: companion, path, kept: its new name, size, time, when }]. It is noted before it is done, so nothing lies about that nobody knows of. */
  keep(entries) { if (entries.length) this.change((d) => { const names = new Set(entries.map((k) => key(k.kept))); d.kept = [...d.kept.filter((k) => !names.has(key(k.kept))), ...entries]; }); }
  kept(companion) { return this.d.kept.filter((k) => (!companion || key(k.of) === key(companion)) && this.disk.there(k.kept)); }
  isKept(p) { return this.aside.has(key(p)); }
  /* Is it still as it was put aside? What someone has gone on working in is theirs again. */
  asKept(p) { const k = this.aside.get(key(p)); return !!k && this.disk.as(p, k); }
  /* Forgets the notes of what is not there any more. Of a drive that is away nobody knows that: as long as the folder is not seen, the note stays. */
  tidy(companion) { const gone = (k) => { try { return key(k.of) === key(companion) && !this.disk.there(k.kept) && !!this.disk.there(path.dirname(k.kept)); } catch { return false; } }; if (this.d.kept.some(gone)) this.change((d) => { d.kept = d.kept.filter((k) => !gone(k)); }); }
}
module.exports = { Diary };
