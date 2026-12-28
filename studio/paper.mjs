/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Makes the paper of a product: a few printed pages in the house look, as PDF.
 *
 *   import { paper } from '../studio/paper.mjs';
 *   await paper({ name: 'Kin', deck: '...', says: ['...'], pages: [[...], ...] }, import.meta.url);
 *
 * How to write one is told in PAPER.md. The function stops with a clear message when something does not fit on its
 * page, when a sentence breaks one of the few house rules, or when a page is missing. It writes
 *   <product>/paper/<product>.html                 the pages as a web page
 *   <product>/<Name> - Epimystic.pdf              the paper
 *   <product>/paper/page-1.png ...                 a picture of every page, to be looked at
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open } from './browser.mjs';
import { FONT, NOTE } from './build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* The page has the same fine grain as the screens. Printed, a filter would become one large picture for each page,
 * so it is made here once as a small tile and laid under every page. */
function grain() {
  const N = 440, raw = Buffer.alloc(N * (1 + N * 2)); let x = 0x5eed5eed;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let r = 0, p = 0; r < N; r++) { raw[p++] = 0; for (let c = 0; c < N; c++) { const a = Math.round((.5 * ((rnd() + rnd() + rnd()) / 3) - .14) * 255); raw[p++] = 20; raw[p++] = a < 0 ? 0 : a > 255 ? 255 : a; } }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, 'latin1'), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0); return Buffer.concat([len, body, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(N, 0); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 4;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* plain text in, safe page out: *strong*, `code`; everything else is taken as it stands */
const line = (s) => esc(s).split(/`([^`]+)`/).map((t, i) => i % 2 ? `<code>${t}</code>` : t.replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<b>$1</b>').replace(/(^|[\s(])&quot;/g, '$1&ldquo;').replace(/&quot;/g, '&rdquo;').replace(/'/g, '&rsquo;')).join('');
const paras = (t) => [].concat(t).map((p) => `<p>${line(p)}</p>`).join('');

/* the pieces a page is made of */
const PIECES = {
  big: (b) => `<p class="big">${line(b.big)}</p>${b.under ? `<p class="soft under">${line(b.under)}</p>` : ''}`,
  text: (b) => `<div class="t${b.soft ? ' soft' : ''}">${paras(b.text)}</div>`,
  list: (b) => `<ul class="plain">${b.list.map((x) => `<li>${line(x)}</li>`).join('')}</ul>`,
  steps: (b) => `<ol class="steps">${b.steps.map((x) => `<li><span>${line(x)}</span></li>`).join('')}</ol>`,
  pairs: (b) => `<div class="pairs" style="grid-template-columns:minmax(0,${b.left || 44}%) minmax(0,1fr)">${b.pairs.map(([a, c]) => `<span class="a">${line(a)}</span><span class="b">${line(c)}</span>`).join('')}</div>`,
  table: (b) => `<table><thead><tr>${b.table[0].map((h) => `<th>${line(h)}</th>`).join('')}</tr></thead><tbody>${b.table.slice(1).map((r) => `<tr>${r.map((c) => `<td>${line(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${b.note ? `<p class="cap">${line(b.note)}</p>` : ''}`,
  bars: (b) => { const max = Math.max(...b.bars.map((r) => r[1])); return `<div class="chart">${b.bars.map(([n, v, said, own]) => `<div class="bar${own ? ' own' : ''}"><span class="n">${line(n)}</span><span class="track"><i style="width:${(100 * v / max).toFixed(2)}%"></i></span><span class="v">${line(said ?? v)}</span></div>`).join('')}</div>${b.note ? `<p class="cap">${line(b.note)}</p>` : ''}`; },
  figure: (b) => `<figure>${b.figure}</figure>${b.note ? `<p class="cap">${line(b.note)}</p>` : ''}`,
  shot: (b) => `<figure class="shot"><img src="${b.src}" alt="${esc(b.alt || '')}"></figure>${b.note ? `<p class="cap">${line(b.note)}</p>` : ''}`,
  code: (b) => `<p class="code">${[].concat(b.code).map(esc).join('<br>')}</p>${b.note ? `<p class="soft">${line(b.note)}</p>` : ''}`,
};
function block(b, home) {
  if (b.one) return `<div class="row one"><span></span><p class="big">${line(b.one)}<span class="dot"></span></p></div>`;
  if (b.legal) return `<div class="row"><span></span><p class="legal">${line(b.legal)}</p></div>`;
  const kinds = Object.keys(PIECES).filter((k) => b[k] !== undefined);
  if (!kinds.length) throw new Error('A piece of the paper has nothing in it that is known: ' + JSON.stringify(b).slice(0, 120));
  const body = kinds.map((k) => { if (k === 'shot') { const file = path.resolve(home, b.shot); b = { ...b, src: 'data:image/png;base64,' + fs.readFileSync(file).toString('base64') }; } return PIECES[k](b); }).join('');
  return `<div class="row sec"><p class="lab">${b.label ? line(b.label) : ''}</p><div>${body}</div></div>`;
}

const CSS = `
  @page { size: A4; margin: 0; }
  :root { --ink: #141412; --soft: #6e6a61; --rule: #b9b6ad; --gut: 40mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { color: var(--ink); font: 400 13.6px/1.6 Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; } .bar .v, .pn { font-variant-numeric: tabular-nums; }   /* only where figures stand in a column: elsewhere they would push hyphens apart */
  .page { position: relative; width: 210mm; height: 297mm; padding: 17mm 19mm 16mm; overflow: hidden; break-after: page; display: flex; flex-direction: column; }
  .page:last-child { break-after: auto; }
  .page::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5; background-image: url("GRAIN"); background-size: 220px 220px; }
  .page > * { position: relative; }
  .dot { display: inline-block; border-radius: 50%; background: var(--ink); flex: none; }
  .top, .foot { display: flex; justify-content: space-between; align-items: center; font-size: 11px; letter-spacing: .02em; color: var(--soft); }
  .top b, .foot b { font-weight: 500; letter-spacing: .34em; color: var(--ink); }
  .foot .pn { letter-spacing: .08em; }
  main { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-bottom: 6mm; }
  .row { display: grid; grid-template-columns: var(--gut) minmax(0, 1fr); }
  .lab { margin: 0; font-size: 9.6px; line-height: 1.5; letter-spacing: .3em; text-transform: uppercase; color: var(--soft); padding: .42em 4mm 0 0; }
  p { margin: 0; } .t p + p { margin-top: .85em; } b { font-weight: 600; } .soft { color: var(--soft); }
  .big { font-size: 25px; line-height: 1.27; letter-spacing: -.012em; } .big .dot { width: 7px; height: 7px; margin-left: 6px; } .under { margin-top: 8px; }
  ul.plain, ol.steps { margin: 0; padding: 0; list-style: none; color: var(--soft); } ul.plain li { padding: 2.5px 0; }
  ol.steps { counter-reset: s; color: var(--ink); } ol.steps li { counter-increment: s; display: grid; grid-template-columns: 7mm minmax(0, 1fr); padding: 3px 0; } ol.steps li::before { content: counter(s); color: var(--soft); }
  sup.tm { font-size: .36em; vertical-align: top; position: relative; top: .5em; margin-left: .06em; letter-spacing: 0; }
  .cover .head { margin-top: 74mm; align-items: center; } .cover .head .dot { width: 18px; height: 18px; } .cover h1 { margin: 0; font-size: 60px; font-weight: 400; line-height: 1; letter-spacing: -.035em; white-space: nowrap; }
  .cover .deck { grid-column: 2; margin: 26px 0 0; font-size: 27px; line-height: 1.25; letter-spacing: -.012em; color: var(--soft); } .cover .when { grid-column: 2; margin: 22px 0 0; font-size: 11px; letter-spacing: .02em; color: var(--soft); }
  .cover main { padding: 0; } .cover .says { margin-top: auto; margin-bottom: 20mm; } .cover .says li { padding: 4px 0; font-size: 14.4px; }
  .sec { margin: 0 0 8.5mm; } .first { margin-top: 13mm; } .tight .sec { margin-bottom: 5.6mm; } .tight .first { margin-top: 9mm; } .sec > div > * + * { margin-top: 3.4mm; }
  .pairs { display: grid; column-gap: 7mm; row-gap: 6.4px; } .pairs .b { color: var(--soft); }
  table { border-collapse: collapse; width: 100%; font-size: 12.4px; line-height: 1.45; } th { font-weight: 400; color: var(--soft); text-align: left; } th, td { padding: 5px 4mm 5px 0; border-bottom: .7px solid var(--rule); vertical-align: top; } th:last-child, td:last-child { padding-right: 0; } td + td { color: var(--soft); }
  .bar { display: flex; align-items: center; min-height: 16px; color: var(--soft); font-size: 12px; } .bar .n { flex: none; width: 40mm; padding-right: 3mm; line-height: 1.3; } .bar .track { flex: 1; position: relative; height: 1px; } .bar .track i { position: absolute; left: 0; top: 0; height: 1px; background: var(--soft); } .bar .track i::after { content: ""; position: absolute; right: -2.5px; top: -2px; width: 5px; height: 5px; border-radius: 50%; background: var(--soft); } .bar .v { flex: none; min-width: 16mm; padding-left: 3mm; text-align: right; }
  .bar.own { color: var(--ink); font-weight: 500; } .bar.own .track i { height: 2px; top: -.5px; background: var(--ink); } .bar.own .track i::after { right: -4px; top: -3px; width: 8px; height: 8px; background: var(--ink); }
  .cap { font-size: 11.4px; line-height: 1.5; color: var(--soft); } figure { margin: 0; } figure svg { display: block; max-width: 100%; height: auto; overflow: visible; } figure svg text { font: 400 9.6px Inter, sans-serif; fill: var(--soft); }
  .shot img { display: block; width: 100%; border: .7px solid var(--rule); border-radius: 2mm; }
  .code { font: 500 12.4px/1.7 Inter, sans-serif; overflow-wrap: anywhere; } code { font: 500 .97em Inter, sans-serif; }   /* a paper holds no typeface but the one it brings along */
  .one { margin-top: auto; padding-top: 5mm; margin-bottom: 7mm; } .one + .row .legal { margin-top: 0; } .legal { font-size: 10.4px; line-height: 1.55; color: var(--soft); margin-top: 7mm; }
`;

/* what a paper must not say, because it could not be shown */
const NEVER = [/\bunique\b/i, /\bunbreakable\b/i, /\bunhackable\b/i, /\brevolution/i, /\bgroundbreaking\b/i, /\bseamless/i, /\bcutting.edge\b/i, /\bworld.?s first\b/i, /\bguaranteed?\b/i, /!(?=\s|$)/, /\u2014/];

export async function paper(P, from) {
  const home = path.dirname(fileURLToPath(from)), id = P.name.toLowerCase(), n = P.pages.length + 1, all = JSON.stringify([P.deck, P.says, P.pages.map((p) => p.map(({ figure, code, ...rest }) => rest))]);
  for (const no of NEVER) { const m = no.exec(all); if (m && !(P.allow || []).includes(m[0])) throw new Error(`The paper says "${m[0]}" (… ${all.slice(Math.max(0, m.index - 40), m.index + 40)} …). Say what is shown, plainly. PAPER.md tells why.`); }
  if (P.says.length < 3 || P.says.length > 5) throw new Error('The cover carries three to five short lines.');
  const last = P.pages.at(-1); if (!last.some((b) => b.legal)) last.push({ legal: `Epimystic ${P.name} is a trade mark claimed by Epimystic. The program is open source under the Apache License 2.0: github.com/epimystic-dev/epimystic-products. Every figure in this paper was made with the program itself on one computer. No one else has checked them.` });
  if (!P.pages.some((p) => p.some((b) => b.one))) throw new Error('One page ends in one short line: { one: "..." }.');
  const top = `<header class="top"><b>EPIMYSTIC</b><span>epimystic ${id}&trade;</span></header>`, foot = (i) => `<footer class="foot"><b>EPIMYSTIC</b><span>epimystic.com</span><span class="pn">${i} / ${n}</span></footer>`;
  const html = `<!doctype html>\n${NOTE(P.name)}\n<html lang="en"><head><meta charset="utf-8"><title>Epimystic ${P.name}</title><meta name="author" content="Epimystic"><style>${FONT()}${CSS.replace('GRAIN', grain())}</style></head><body>
<section class="page cover">${top}<main><div class="row head"><span class="dot"></span><h1>Epimystic ${P.name}<sup class="tm">&trade;</sup></h1><p class="deck">${line(P.deck)}</p><p class="when">An Epimystic product &nbsp;&middot;&nbsp; ${P.when || 'December 2026'}</p></div><div class="row says"><span></span><ul class="plain">${P.says.map((s) => `<li>${line(s)}</li>`).join('')}</ul></div></main>${foot(1)}</section>
${P.pages.map((page, i) => `<section class="page${page.some((b) => b.tight) ? ' tight' : ''}">${top}<main>${page.filter((b) => !b.tight).map((b) => block(b, home)).join('').replace('class="row sec"', 'class="row sec first"')}</main>${foot(i + 2)}</section>`).join('\n')}
<script>/* a long name is set a little smaller, so that it stays in its column */ document.fonts.ready.then(() => { const h = document.querySelector('h1'); for (let s = 60; h.scrollWidth > h.clientWidth && s > 30; s -= .5) h.style.fontSize = s + 'px'; document.body.dataset.ready = '1'; });</script>
</body></html>`;
  const dir = path.join(home, 'paper'), web = path.join(dir, id + '.html'), out = path.join(home, `${P.name} - Epimystic.pdf`); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(web, html);
  const b = await open();
  try {
    const p = await b.page(pathToFileURL(web).href, { width: 794, height: 1123, scale: 1.5 }); await p.until(() => document.body.dataset.ready === '1' && [...document.images].every((i) => i.complete));
    /* does everything fit? the lowest ink of each page is compared with its foot, and every line with its column */
    const over = await p.run(() => [...document.querySelectorAll('.page')].map((page, i) => { const m = page.querySelector('main'), foot = page.querySelector('.foot').getBoundingClientRect().top; let low = 0, wide = ''; const edge = page.querySelector('.top').getBoundingClientRect().right + 1; for (const e of m.querySelectorAll('h1, p, li, td, th, img, svg, span')) { const r = e.getBoundingClientRect(); low = Math.max(low, r.bottom); if (r.width && (r.right > edge || e.scrollWidth > e.clientWidth + 1 && r.left + e.scrollWidth > edge)) wide = (e.textContent || e.getAttribute('alt') || e.tagName).slice(0, 60); } return { page: i + 1, over: Math.round(low - foot + 14), left: Math.round(foot - low), wide }; }));
    for (const o of over) { if (o.over > 0) throw new Error(`Page ${o.page} is too full by ${o.over} points of about 1000. Say less, move a piece to another page, or put { tight: true } into that page.`); if (o.wide) throw new Error(`Page ${o.page}: something is too wide: ${o.wide}`); }
    await p.pdf(out); await p.run(() => { const s = document.createElement('style'); s.textContent = '.page::before { display: none !important; } .page { background: #f4f4f2; }'; document.head.append(s); });   /* the pictures are only for looking and need no grain */
    for (const old of fs.readdirSync(dir)) if (/^page-\d+\.png$/.test(old)) fs.rmSync(path.join(dir, old));
    for (let i = 0; i < n; i++) { const box = await p.run((i) => { const r = document.querySelectorAll('.page')[i].getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; }, i); const { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } }); fs.writeFileSync(path.join(dir, `page-${i + 1}.png`), Buffer.from(data, 'base64')); }
    if (p.faults.length) throw new Error(p.faults.join('; ')); console.log(`${out}  ${n} pages, ${(fs.statSync(out).size / 1024).toFixed(0)} KB. Free room under each page: ${over.map((o) => o.left).join(', ')}. Look at the pictures in ${dir}`);
  } finally { await b.close(); }
  return out;
}
