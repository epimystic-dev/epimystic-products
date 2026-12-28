/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* The hand behind the page. It does one thing after the other in a thread of its own, so that the page can always ask how far it is.
   After each it lets go of its threads and its memory: a page may stay open for days. */
const { parentPort, workerData } = require('worker_threads'), { Mend } = require('./mend.js'), { fault } = require('./files.js'), say = require('./say.js');
const { data, threads, room, stop } = workerData; let told = 0;
const M = new Mend({ data, threads, room, tell: (share, doing) => { if (share < 1 && Atomics.load(stop, 0)) throw fault('STOPPED', '', 'It was stopped. Nothing was changed.'); const now = Date.now(); if (now - told > 120 || share === 1) { told = now; parentPort.postMessage({ share, doing }); } } });

/* what the page needs to draw the ring: which strokes are open */
const ring = (r) => ({ blocks: r.blocks, leaves: r.leaves.all, block: r.block, gone: r.damaged, goneLeaves: r.leaves.damaged, sure: r.places });
const DO = {
  offer: (o) => { const q = M.offer(o.path, o.strength); return { ...q, say: say.offer(q) }; }, parts: (o) => { const q = M.parts(o.path, o); return { ...q, say: say.parts(q) }; },
  protect: (o) => { const r = M.protect(o.path, o), { blocks, leaves } = r.report || r; return { say: say.protect(r), ring: { blocks, leaves: leaves.all || leaves, gone: [], goneLeaves: [] }, companion: r.companion }; },
  look: (o) => { const r = M.look(o.path, o); return { say: say.look(r), ring: ring(r), name: r.name, path: r.path, companion: r.companion, can: r.can, changed: r.files.some((f) => f.state === 'changed' && !f.own), added: r.added.length, strength: r.strength }; },
  heal: (o) => { const r = M.heal(o.path, o), s = say.heal(r); return { say: s, ring: ring(r.before), done: s.tone !== 'damaged', to: r.to, companion: r.companion }; },
  release: (o) => { const r = M.release(o.path, o.kept, o.since); return { gone: r.gone.length, stays: say.stays(r.stays) }; },
  spread: (o) => { const r = M.spread(o.path, o); return { say: say.spread(r), folder: r.folder, pieces: r.pieces, need: r.need, places: r.places }; },
  pieces: (o) => { const r = M.lookPlaces(o.paths); return { say: say.pieces(r), name: r.name, need: r.need, places: r.places, here: r.here, away: r.away, enough: r.enough, hurt: r.hurt }; },
  gather: (o) => { const r = M.gather(o.paths, o); return { say: say.gather(r), path: r.path, places: r.report.places, need: r.report.need, here: r.report.here }; },
  anew: (o) => { const r = M.anew(o.paths, o.place, o); return { say: say.anew(r), path: r.path, place: r.place }; },
  list: () => ({ things: M.list().map((t) => ({ companion: t.companion, name: t.name, state: t.state, looked: t.looked, there: t.there })), trouble: M.trouble }), forget: (o) => { M.forget(o.companion); return {}; },
};
parentPort.on('message', ({ id, what, with: w }) => { let a; told = 0; try { a = { id, ok: DO[what](w || {}) }; } catch (e) { a = { id, no: e.code ? e.message : `Something went wrong that should not: ${e.message}`, code: e.code, report: e.report && e.report.leaves ? { say: say.look(e.report), ring: ring(e.report) } : null }; } M.end(); Atomics.store(stop, 0, 0); parentPort.postMessage(a); });
