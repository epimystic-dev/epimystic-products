/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The window of Mend without a browser, part of buttons.js. mend.js, lib\hand.js and the script in mend.html run here as they are. Only what
 * lies around them is ours: the disk is a world in memory (world.js), nothing goes over a network, the thread is no thread, and the page
 * writes into elements that remember what was written. So thousands of people can press its buttons in a minute.
 *
 *   const w = await open(HOME, world, { now });  await w.enter('I:\\box\\photos');  await w.press('Heal it');  w.screen()
 */
const fs = require('fs'), path = require('path'), LIST = 'C:\\mend\\list.json', turn = () => new Promise((r) => setImmediate(r));

/* as much of an element as the page asks for */
class Element {
  constructor(tag, page) { const l = new Set(); Object.assign(this, { tag, page, kids: [], attrs: {}, words: '', hidden: false, open: false, value: '', className: '', disabled: false, checked: false, onclick: null, classList: { add: (x) => l.add(x), remove: (x) => l.delete(x), contains: (x) => l.has(x), toggle: (x, on = !l.has(x)) => { if (on) l.add(x); else l.delete(x); } } }); }
  get textContent() { return this.words + this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); } set textContent(t) { this.words = String(t); this.kids = []; }
  append(...l) { this.kids.push(...l); } prepend(...l) { this.kids.unshift(...l); } replaceChildren(...l) { this.words = ''; this.kids = l; } remove() {} setAttribute(k, v) { this.attrs[k] = v; } focus() { this.page.activeElement = this; }
  scrollIntoView() {} getBoundingClientRect() { return { top: 10, bottom: 20 }; } closest() { return null; } showModal() {} close() {}
}
function pageOf(html, token) {
  const page = { activeElement: null, addEventListener() {}, ids: {} }, make = (a, b) => new Element(typeof b === 'string' ? b : a, page); page.body = make('body');
  for (const [, tag, before, id, after, text] of html.matchAll(/<([a-z0-9]+)([^>]*?)\sid="([^"]+)"([^>]*)>([^<]*)/g)) { const e = make(tag), rest = `${before} ${after} `; e.hidden = /\shidden[\s>]/.test(rest); e.className = /class="([^"]*)"/.exec(rest)?.[1] || ''; e.words = text; page.ids[id] = e; }
  return Object.assign(page, { createElement: make, createElementNS: make, getElementById: (id) => { if (!page.ids[id]) throw new Error(`the page asks for #${id}, and there is none`); return page.ids[id]; }, querySelector: () => ({ content: token }), querySelectorAll: (q) => (q === '#strengths input' ? page.ids.strengths.kids.map((l) => l.kids[0]) : []) });
}

/* crew: one for all, because each new one asks for memory of its own */
async function open(HOME, W, { now, crew }) {
  const { Mend } = require(path.join(HOME, 'lib', 'mend.js')), said = [], asked = [], shown = [];
  class Ours extends Mend { constructor(o) { super({ ...o, fs: W, now, threads: 0, room: 60e6 }); this.crew = crew; this.disk.patience = 0; } end() { this.disk.shut(); } }
  const run = (file, need, program, log) => new Function('require', 'module', 'exports', '__dirname', '__filename', 'process', 'console', fs.readFileSync(path.join(HOME, file), 'utf8'))(need, { exports: {} }, {}, path.dirname(path.join(HOME, file)), path.join(HOME, file), program, log), copy = (x) => JSON.parse(JSON.stringify(x));
  class Thread { constructor(file, { workerData }) { let hear = null; const to = {}; this.on = (k, f) => { to[k] = f; }; this.postMessage = (m) => { setImmediate(() => hear(copy(m))); }; run('lib/hand.js', (n) => (n === 'worker_threads' ? { workerData, parentPort: { on: (k, f) => { hear = f; }, postMessage: (m) => { const x = copy(m); setImmediate(() => to.message(x)); } } } : n === './mend.js' ? { Mend: Ours } : require(path.join(HOME, 'lib', n))), process, console); } }
  let handler = null; const server = (h) => { handler = h; const on = {}; return { on: (k, f) => { on[k] = f; }, listen: () => { setImmediate(() => on.listening()); }, address: () => ({ port: 8801 }) }; };
  run('mend.js', (n) => ({ http: { createServer: server }, fs: { existsSync: (p) => !!W.at(p, true).node, statSync: (p) => W.statSync(p), readdirSync: (p) => W.readdirSync(p), readFileSync: (p, how) => fs.readFileSync(p, how) }, worker_threads: { Worker: Thread }, child_process: { spawn: (...a) => { shown.push(a[1]); return { on: () => ({ unref() {} }) }; } } }[n] || require(n.startsWith('./') ? path.join(HOME, n) : n)), { argv: ['node', 'mend.js', '--quiet', '--threads', '0'], env: { MEND_DATA: LIST }, platform: 'win32', exit: () => { throw new Error(`mend.js ended: ${said.join(' ')}`); } }, { log: (x) => said.push(x), error: (x) => said.push(x) });
  while (!/\?\S+/.test(said.join(' '))) await turn();
  const call = (method, url, headers, body = '') => new Promise((ok) => { let code = 0; handler({ method, url, headers: { host: '127.0.0.1:8801', ...headers }, setEncoding() {}, async *[Symbol.asyncIterator]() { yield body; } }, { writeHead: (c) => { code = c; }, end: (b) => ok({ code, body: b }), destroy: () => ok({ code: 0, body: '{}' }) }); });
  const html = (await call('GET', '/' + /\?\S+/.exec(said.join(' '))[0], {})).body, page = pageOf(html, /name="mend" content="([^"]+)"/.exec(html)[1]), $ = (id) => page.ids[id]; let busy = 0;
  const get = async (url, { headers, body }) => { busy++; try { const r = await call('POST', url, headers, body); if (!url.endsWith('state')) asked.push({ what: url.split('/').pop(), ...JSON.parse(body), begin: url.endsWith('begin') }); return { ok: r.code === 200, json: async () => JSON.parse(r.body) }; } finally { busy--; } };
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
  new Function('document', 'matchMedia', 'fetch', 'confirm', 'requestAnimationFrame', 'innerHeight', 'setTimeout', 'Date', html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')))(page, () => ({ matches: true }), get, () => true, setImmediate, 900, (f) => setImmediate(f), Clock);
  const settle = async () => { for (let quiet = 0; quiet < 12;) { await turn(); quiet = busy ? 0 : quiet + 1; } }, act = async (f) => { await f({ preventDefault() {}, detail: 1 }); await settle(); }, SECTIONS = ['copy', 'elsewhere', 'protect', 'spread', 'pieces', 'kept']; await settle();
  return {
    asked, settle, type: (id, v) => { $(id).value = v; }, unfold: (id) => { $(id).open = true; }, press: (b) => act(b.onclick), enter: (p) => { $('path').value = p; return act($('ask').onsubmit); }, all: () => act($('all').onclick),
    strength: async (v) => { const l = page.querySelectorAll('#strengths input'), i = l.find((x) => x.value === v); l.forEach((x) => { x.checked = x === i; }); i.onchange(); await settle(); },
    /* what can be pressed now: [{ words, large, ... }], the largest ones as the page draws them */
    buttons: () => [...$('deeds').kids, ...[['doprotect', 'protect'], ['dospread', 'spread'], ['withcopy', 'copy'], ['dothere', 'elsewhere'], ['letgo', 'kept']].filter(([id, s]) => !$(s).hidden && ($(s).open || s === 'kept') && !$(id).hidden).map(([id]) => $(id))].filter((b) => b.tag !== 'p' && !b.disabled).map((b) => ({ words: b.textContent, large: b.className === 'go', onclick: b.onclick })),
    screen: () => ({ title: $('title').textContent, where: $('where').textContent, spare: $('spare').textContent, disk: $('disk').textContent, note: $('note').textContent, lines: $('details').kids.map((k) => k.textContent), kept: $('kept').hidden ? [] : $('keptlist').kids.map((k) => k.textContent), sections: SECTIONS.filter((s) => !$(s).hidden), offer: $('offer').kids.map((k) => k.textContent) }),
  };
}
module.exports = { open, LIST };
