/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Makes the page of all products: index.html beside the product folders.   node studio/family.mjs
 *
 * A product appears when its folder has what the line below says it starts with. Each has a sign of its own, drawn only
 * with dots, lines and circles, that shows what it does. The products are ordered by what a person
 * wants to do.
 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { FONT } from './build.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..');

/* ---- the signs, each in a square of 72 ---- */
const n = (x) => +x.toFixed(2), dot = (x, y, r = 3, c = '') => `<circle class="d ${c}" cx="${n(x)}" cy="${n(y)}" r="${r}"/>`, o = (x, y, r = 3, c = '') => `<circle class="o ${c}" cx="${n(x)}" cy="${n(y)}" r="${r}"/>`, l = (a, b, c, d, k = '') => `<line class="${k}" x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}"/>`, p = (d, c = '') => `<path class="${c}" d="${d}"/>`, at = (i, of, r, from = -90) => { const a = (from + 360 * i / of) * Math.PI / 180; return [36 + r * Math.cos(a), 36 + r * Math.sin(a)]; }, range = (k) => [...Array(k).keys()];
const arc = (a, b, r) => { const [x, y] = at(a, 360, r), [u, v] = at(b, 360, r); return `M${n(x)} ${n(y)}A${r} ${r} 0 ${(b - a) % 360 > 180 ? 1 : 0} 1 ${n(u)} ${n(v)}`; };
const SIGN = {
  seed: () => [[6, 66], [12, 62], [15, 40], [19, 36], [22, 33]].map(([a, b], i) => l(a, 10 + i * 11, b, 10 + i * 11)).join('') + dot(27.5, 65, 3.4),
  abide: () => [30, 23, 19.5, 11].map((r) => o(36, 36, r)).join('') + dot(36, 36, 3.6),
  mend: () => p(arc(28, 332, 27)) + p(arc(-28, 28, 27), 'f') + range(8).filter((i) => i).map((i) => dot(...at(i, 8, 27), 3)).join('') + o(...at(0, 8, 27), 3),
  kin: () => o(36, 36, 31) + o(25, 29, 13) + o(47, 44, 12) + dot(20, 26, 2.6) + dot(29, 27, 2.6) + dot(25, 35, 2.6) + dot(43, 42, 2.6) + dot(51, 46, 2.6) + dot(45, 18, 2.6) + dot(27, 54, 2.6),
  womb: () => o(36, 28, 22) + dot(36, 28, 3.6) + l(6, 62, 66, 62),
  deed: () => l(6, 36, 60, 36) + [12, 24, 36, 48].map((x) => l(x, 36, x, 22, 'f') + dot(x, 20, 3) + l(x, 36, x, 50, 'f') + o(x, 52, 3)).join('') + dot(62, 36, 3.6),
  cease: () => p(arc(-150, 150, 25)) + dot(36, 61, 3.6) + o(28, 30, 2.8, 'f') + o(42, 24, 2.8, 'f') + o(45, 40, 2.8, 'f'),
  vessel: () => p('M12 20V44A16 16 0 0 0 28 60H44A16 16 0 0 0 60 44V20') + l(8, 14, 64, 14) + l(25, 47, 36, 33, 'f') + l(36, 33, 47, 47, 'f') + l(25, 47, 47, 47, 'f') + dot(25, 47, 3.6) + dot(36, 33, 3.6) + dot(47, 47, 3.6),
  sheaf: () => range(5).map((i) => { const soft = i === 1 || i === 4, x = 10 + i * 13, w = 29 + i * 3.5; return p(`M${x} 13L${w} 42L${18 + i * 9} 64`, soft ? 'f' : '') + dot(x, 12, 3.4, soft ? 'soft' : ''); }).join('') + l(26, 42, 46, 42),
  moment: () => l(6, 50, 66, 50) + [[12, 12], [24, 26], [36, 8], [48, 20], [60, 14]].map(([x, y]) => l(x, y, x, 50, 'f') + dot(x, 50, 3.2)).join(''),
  promise: () => l(6, 54, 66, 54) + l(20, 12, 20, 60, 'f') + dot(32, 46, 6) + dot(44, 48.5, 3.6) + dot(58, 44, 8) + o(9, 50, 3.4),
  remain: () => range(6).map((i) => { const [x, y] = at(i, 6, 27, -90), gone = i === 1 || i === 4; return l(36 + (x - 36) * .22, 36 + (y - 36) * .22, x, y, gone ? 'f' : '') + (gone ? o(x, y, 3.2, 'f') : dot(x, y, 3.2)); }).join('') + o(36, 36, 5),
  witness: () => range(5).map((i) => (i === 3 ? '' : o(10 + i * 13, 36, 7.6))).join('') + p('M41.6 32.6A7.6 7.6 0 1 1 46.6 43.4', '') + range(5).map((i) => dot(10 + i * 13, 36, 2)).join(''),
  sustain: () => o(30, 32, 20) + range(3).map((i) => { const a = (-90 + 120 * i) * Math.PI / 180; return dot(30 + 20 * Math.cos(a), 32 + 20 * Math.sin(a), 4); }).join('') + l(50.6, 45.6, 62, 60, 'f') + o(64, 62, 3.4),
  naught: () => range(16).map((i) => { const x = 13.5 + (i % 4) * 15, y = 13.5 + (i >> 2) * 15; return i === 5 ? o(x, y, 4) : i === 10 ? l(x - 4, y, x + 4, y) : i === 6 ? '' : i === 13 ? o(x, y, 4) + l(x - 2.8, y + 2.8, x + 2.8, y - 2.8) : dot(x, y, 4); }).join(''),
  novel: () => p('M12 45C18 14 46 14 50 44', 'f') + dot(12, 50, 5) + dot(25, 50, 3.6) + dot(37, 50, 5.6) + dot(50, 50, 2, 'soft') + dot(61, 50, 4.6),
  avail: () => l(6, 36, 66, 36) + [12, 24, 36, 48, 60].map((x, i) => dot(x, [20, 14, 23, 11, 17][i], 3) + o(x + 0, [47, 55, 51, 46, 53][i], 3)).join(''),
  innate: () => [[1, 0, 1, 1], [0, 1, 1, 0, 0], [1, 1, 0]].map((r, j) => r.map((k, i) => (k ? dot : o)(12 + i * 12.5, 16 + j * 20, [[5, 3.4, 3.4, 5], [3.4, 5, 3.4, 5, 3.4], [5, 5, 3.4]][j][i])).join('')).join(''),
};

/* ---- the products, by what a person wants to do ---- */
const GROUPS = [
  ['With your files', [
    ['Abide', 'Every moment of a folder, kept whole.', 'ABIDE.bat'],
    ['Seed', 'A file made smaller and given back exactly.', 'CONDENSE.bat', 'Drop a file on CONDENSE.bat'],
    ['Mend', 'A file or a folder that can heal when it is damaged.', 'MEND.bat'],
    ['Kin', 'Finds what belongs together in your own files.', 'KIN.bat'],
    ['Womb', 'Try anything in shelter. Then let it be born whole, or let it go.', 'WOMB.bat'],
    ['Deed', 'A row of steps that knows its way back.', 'DEED.bat'],
    ['Cease', 'Is it really over? What is left of a program on this computer.', 'CEASE.bat'],
  ]],
  ['With other people', [
    ['Sheaf', 'A secret held by several, and by no one alone.', 'sheaf.html'],
    ['Moment', 'Everyone answers the same question alone. All of it opens at once.', 'moment.html'],
    ['Vessel', 'A small private place to talk and to share files.', 'VESSEL.bat'],
    ['Promise', 'What have I promised, and can all of it be kept?', 'promise.html'],
    ['Witness', 'What was expected and what came back. Eight words that you give away show every later change to what was written before.', 'witness.html'],
    ['Remain', 'What remains when you are gone, and who can go on with it.', 'remain.html'],
  ]],
  ['To see what is there', [
    ['Sustain', 'What holds itself, what has to be fed, and what would end without you.', 'sustain.html'],
    ['Naught', 'What the empty cells of a table mean, and what they do to its sums.', 'naught.html'],
    ['Novel', 'Shows where a text says something new.', 'novel.html'],
    ['Avail', 'Find out whether a small change really helps you.', 'avail.html'],
    ['Innate', 'A game of endless worlds, each with a law of its own.', 'innate.html'],
  ]],
];
const PAPER = { Vessel: 'overview/Vessel-overview.pdf' };
const NEXT = [
  'A calendar for a family in which every plan carries its own way of being called off.',
  'A tool that shows which rule in a set of rules really leads, and where its reach ends.',
  'A page on which two people in a quarrel each write what the other said, until both agree that it is right.',
  'A meter for a machine or a house that tells what still draws current when everything is off.',
  'A way to hand a language, a craft or a recipe on, so that the one who learns can go on without the one who taught.',
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), url = (s) => s.split('/').map(encodeURIComponent).join('/'), there = (...a) => fs.existsSync(path.join(ROOT, ...a)), missing = [], count = { all: 0 };
const item = ([name, deck, start, say]) => { const id = name.toLowerCase(); if (!there(id, start)) { missing.push(name); return ''; } count.all++; const paper = PAPER[name] || `${name} - Epimystic.pdf`; if (!there(id, paper)) missing.push(name + ' (paper)');
  return `<li><svg viewBox="0 0 72 72" aria-hidden="true">${SIGN[id]()}</svg><h3>${name}</h3><p>${esc(deck)}</p><p class="do">${start.endsWith('.html') ? `<a href="${url(id + '/' + start)}">Open it</a>` : `<span>${say || 'Double click ' + start} in the folder <b>${id}</b></span>`}${there(id, paper) ? `<a href="${url(id + '/' + paper)}">Read the paper</a>` : ''}</p></li>`; };
const body = GROUPS.map(([title, list]) => { const items = list.map(item).join('\n'); return items.trim() ? `<section><h2>${title}</h2><ul class="all">\n${items}\n</ul></section>` : ''; }).join('\n');
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'], many = WORDS[count.all] || String(count.all);
const html = `<!doctype html>
<!--
  Epimystic products. Copyright 2026 Epimystic. Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0
  Source: https://github.com/epimystic-dev/epimystic-products
  The typeface in this file is Inter, Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter), under the SIL Open Font License 1.1: https://openfontlicense.org
  Its licence asks to be handed on with it. Here it is:

${fs.readFileSync(path.join(HERE, 'inter.LICENSE.txt'), 'utf8').trim()}
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>Epimystic products</title>
<style>
${FONT()}
${fs.readFileSync(path.join(HERE, 'house.css'), 'utf8')}
.page { max-width: 76rem; margin: 0 auto; padding: 2rem 1.75rem 1.4rem; }
header { max-width: 46rem; padding: 5.5rem 0 1rem; } header p { margin-top: 1.4rem; font-size: 1.35rem; line-height: 1.34; letter-spacing: -.012em; color: var(--soft); }
section { margin-top: 5rem; } section > h2 { margin-bottom: 2.4rem; }
.all { display: grid; grid-template-columns: repeat(auto-fill, minmax(15.5rem, 1fr)); gap: 3.4rem 2.6rem; }
.all li { display: flex; flex-direction: column; align-items: flex-start; } .all svg { width: 6.2rem; height: 6.2rem; margin-bottom: 1.1rem; overflow: visible; }
.all h3 { font-size: 1.3rem; font-weight: 500; letter-spacing: -.014em; } .all p { margin-top: .25rem; line-height: 1.42; max-width: 19rem; text-wrap: balance; } .all .do { margin-top: .7rem; display: flex; flex-wrap: wrap; gap: .1rem 1.1rem; font-size: .9rem; color: var(--soft); } .do a { color: var(--ink); text-decoration-color: var(--rule); } .do a:hover { text-decoration-color: currentColor; } .do b { font-weight: 500; color: var(--ink); }
svg line, svg path { stroke: var(--ink); stroke-width: 1.35; fill: none; } svg .d { fill: var(--ink); } svg .o { fill: var(--field); stroke: var(--ink); stroke-width: 1.35; } svg .o[r="30"], svg .o[r="31"], svg .o[r="27"] { fill: none; } svg .f { stroke: color-mix(in srgb, var(--soft) 55%, var(--field)); } svg .soft { fill: color-mix(in srgb, var(--soft) 55%, var(--field)); }
.words { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 3rem 4rem; } .words > div { max-width: 34rem; } .words p + p { margin-top: .9rem; } .words h2 { margin-bottom: 1rem; } .next li { position: relative; padding: .35rem 0 .35rem 1.6rem; } .next li::before { content: ""; position: absolute; left: 0; top: .95rem; width: .56rem; height: .56rem; border: 1.35px solid var(--ink); border-radius: 50%; }
footer.band { margin-top: 5rem; border-top: 1px solid var(--rule); padding-top: .9rem; }
@media (max-width: 640px) { .page { padding: 1.3rem 1.2rem; } header { padding-top: 3rem; } section { margin-top: 3.6rem; } .all { grid-template-columns: minmax(0, 1fr); gap: 2.4rem; } .all li { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr); column-gap: 1.2rem; } .all svg { grid-row: 1 / 4; width: 4.6rem; height: 4.6rem; margin: 0; } }
</style>
</head>
<body>
<div class="page">
<p class="band"><b>EPIMYSTIC</b><span>December 2026</span></p>
<header><h1>Products</h1><p>${many[0].toUpperCase() + many.slice(1)} tools, each for one need. Each was worked out from Epimystic&rsquo;s own principles, all of them together. They run on your own computer, without an account, and they are open source.</p></header>
<main>
${body}
<section class="words">
<div><h2>How far they can be trusted</h2><p>Every product says itself what it cannot do, and its paper says how it was tried. No one outside this project has examined any of them.</p><p>All but Seed and Vessel were given to another AI, which had not made them, with the task to break them. Every one of them broke, and what broke was repaired. Those that change your files (Womb, Mend, Abide and Deed) went through this several times. Such an examination finds much, but not everything. Keep a second copy of what matters to you.</p><p>Vessel has a cipher of its own that is unproven. Read its notes before you put anything into it whose exposure would do harm.</p><p>The names were not checked against registered trade marks.</p></div>
<div><h2>What may come next</h2><ul class="next">${NEXT.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
<div><h2>How one is made</h2><p>In the folder <b>studio</b> lie the twelve steps by which all but the two oldest, Seed and Vessel, were formed (<b>THE WHOLE</b>), the guide for making a further one (<b>HOW TO MAKE A PRODUCT</b>), and the guide for breaking and mending it (<b>HOW TO EXAMINE A PRODUCT</b>). A person or an AI can follow them.</p><p>Everything here is open source: the typeface Inter under the SIL Open Font License 1.1, all the rest under the Apache License 2.0. You may use it, change it and hand it on, as long as you keep the notices.</p></div>
</section>
</main>
<footer class="band"><b>EPIMYSTIC</b><span>epimystic.com</span></footer>
</div>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'index.html'), html); console.log(`index.html: ${count.all} products.${missing.length ? ' Not there yet: ' + missing.join(', ') + '.' : ''}`);
