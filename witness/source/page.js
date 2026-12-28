/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Witness. Everything is checked in core.js; this file only shows and asks. Nothing is sent anywhere. */
(() => {
  'use strict';
  const W = Witness, $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
  /* a text of a million letters would hold the browser up for minutes. Its beginning is shown, and that there is more */
  const short = (s, most = 20000) => (typeof s === 'string' && s.length > most ? `${s.slice(0, most).replace(/[\ud800-\udbff]$/, '')} ... and ${N(s.length - most)} more signs. They stand in the file.` : s);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props, props.textContent ? { textContent: short(props.textContent) } : {}); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false && k !== '').map((k) => short(k))); return e; };
  const svg = (tag, attrs = {}, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  const N = (n) => n.toLocaleString('en'), same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  if (!W.sound()) { document.querySelector('main').replaceChildren(el('p', { className: 'warn', textContent: 'This browser does not calculate as it should, so nothing can be checked here. Please try another one.' })); return; }

  /* r: the open record. shown: the same, or the copy that someone tries things on. others: files that were dropped beside it. fit: where the typed words belong.
     file: { name, handle (when this page may write into it), saved (it stands there as it is here), sent (it was only handed to the browser, and no page can see whether it arrived),
     was (an earlier state of it lies in a file), mine (something was written here), id (of its copy in this browser), busy (entries that are being closed) }
     own: the entry of this very record from which the words were taken that are being tried */
  const S = { r: null, shown: null, file: null, proof: null, others: new Map(), fit: null, own: 0, chosen: 0, form: '', drafts: {}, by: '', all: false, was: new Set(), words: '' };
  const Big = (s) => s.replace(/^./, (c) => c.toUpperCase()), glide = () => (still.matches ? 'auto' : 'smooth'), base = (name) => String(name || '').split(/[\\/]/).pop();
  /* When what was pressed goes away, whoever works without a mouse would stand nowhere. Then the cursor goes on from here */
  const goOn = (e) => { const a = document.activeElement; if (e && (!a || a === document.body || !a.getClientRects().length)) e.focus({ preventScroll: true }); }, kindButton = (k) => $('kinds').querySelector(k ? `[data-k="${k}"]` : 'button') || $('name');

  /* ---- the chain ------------------------------------------------------------------------------------- */

  const BIG = 33;                                                                       // the greatest ring
  const rad = (d) => d * Math.PI / 180, arc = (x, y, r, a, b) => `M${x + r * Math.cos(rad(a))} ${y + r * Math.sin(rad(a))}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x + r * Math.cos(rad(b))} ${y + r * Math.sin(rad(b))}`;
  /* One entry: a ring around a dot, joined to the ring before it. When it is not closed to that one any more, the side that faces it swings open. */
  function ring(x, y, r, { open, waits, title, n } = {}) {
    const g = svg('g', { class: 'e' + (waits ? ' waits' : '') }), a = rad(206), arm = svg('path', { class: 'arm', d: arc(x, y, r, 154, 206) }); arm.style.transformOrigin = `${x + r * Math.cos(a)}px ${y + r * Math.sin(a)}px`;
    g.append(svg('path', { class: 'ring', d: arc(x, y, r, 206, 514) }), arm, svg('circle', { class: 'dot', cx: x, cy: y, r: Math.max(1.5, r * .2) }), svg('circle', { class: 'hit', cx: x, cy: y, r })); if (title) g.append(svg('title', {}, title)); if (n) g.dataset.n = n;
    if (open) { if (S.was.has(n) || still.matches) g.classList.add('open'); else requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('open'))); } return g;
  }
  /* which entries are drawn when there are too many for one line: the first, the last, and all around what matters */
  function chosenFew(r, width) {
    const n = r.entries.length, room = width > 500 ? 24 : 15; if (n <= width / 18) return r.entries.map((x) => x.at);
    const want = [...r.breaks.slice(0, 4).flatMap((x) => [x.at, x.at - 1, x.at + 1]), ...(S.fit && S.fit.at ? [S.fit.at, S.fit.at + 1] : []), S.chosen, 1, 2, n, ...Array.from({ length: room }, (_, i) => n - i)], out = new Set(); for (const k of want) if (k >= 1 && k <= n && out.size < room) out.add(k); return [...out].sort((a, b) => a - b);
  }
  const thick = (s, R) => { s.style.setProperty('--thin', Math.max(.8, Math.min(1.3, R * .06)) + 'px'); s.style.setProperty('--thick', Math.max(1.7, Math.min(3.4, R * .13)) + 'px'); s.style.setProperty('--big', Math.max(2.6, R * .3) + 'px'); };
  function chain() {
    const s = $('chain'), width = Math.max(260, s.getBoundingClientRect().width || 640), kids = []; if (S.proof) return tree(s, width);
    const r = S.shown; if (!r) return sleeping(s, width);
    const few = chosenFew(r, width), extra = new Set((S.fit && S.fit.at ? S.fit.extra : r.breaks.filter((x) => x.state === 'twice')).map((x) => x.at)), cells = []; let last = 0;
    for (const at of few) {
      const x = r.entries[at - 1]; if (at > last + 1) cells.push({ more: at - last - 1, step: 3.2 }); last = at;
      if (x.state === 'missing') { const gone = x.is.number - x.last - 1; for (let i = 0; i < Math.min(3, gone); i++) cells.push({ gone, step: 2.2 }); cells.push({ x, step: 2.2 }); } else cells.push({ x, step: x.state === 'holds' ? 1.62 : 2.6 });
    }
    const units = cells.reduce((n, c, i) => n + (i ? c.step : 0), 2.2), R = Math.min(BIG, (width - 8) / Math.max(units, 1)), y = R * (extra.size ? 3.3 : r.breaks.length ? 1.55 : 1.1) + 6, at = new Map(); let x = 3 + R * 1.1 - (cells[0] ? cells[0].step * R : 0), end = 0; thick(s, R);
    for (const c of cells) {
      x += c.step * R; if (c.more) { const from = x - R * 1.9, to = x + R * .3; kids.push(svg('line', { class: 'veil', x1: from, x2: to, y1: y, y2: y }), svg('line', { class: 'rest', x1: from + 3, x2: to - 2, y1: y, y2: y })); if (R > 12) kids.push(svg('text', { x: (from + to) / 2, y: y + R + (r.breaks.length ? 20 : 4), 'text-anchor': 'middle' }, N(c.more) + ' more')); continue; } if (c.gone) { kids.push(svg('circle', { class: 'gone', cx: x, cy: y, r: R }), svg('title', {}, `${N(c.gone)} missing here`)); continue; }
      const e = c.x, up = extra.has(e.at) ? R * 1.9 : 0, waits = e.is.kind === 'expected', g = ring(x, y - up, R, { n: e.at, waits, open: e.state !== 'holds', title: `Entry ${e.name}, ${e.is.kind}${e.state === 'holds' ? '' : ': ' + W.why(e, r)}` }); at.set(e.at, x); if (e.at === S.chosen) g.classList.add('chosen');
      if (S.fit && S.fit.at >= e.at && !S.fit.moved && e.state === 'holds') { const on = () => g.classList.add('held'); if (still.matches) on(); else setTimeout(on, 40 + 900 * e.at / S.fit.at); }
      g.onclick = () => choose(e.at); kids.push(g); if (e.state !== 'holds' && width > 420) kids.push(svg('text', { x, y: y + R + 20, 'text-anchor': 'middle' }, e.is.number || e.at)); end = x + R;
    }
    const h = S.fit && S.fit.at && !S.fit.moved ? S.fit.at : 0; let low = y + R + (r.breaks.length ? 26 : cells.some((c) => c.more) ? 12 : 8);
    if (h && at.has(h)) { const y2 = low + 6; kids.push(svg('line', { class: 'span', x1: at.get(few[0]) - R, x2: at.get(h) + R, y1: y2, y2 }), svg('text', { x: at.get(few[0]) - R, y: y2 + 18 }, 'held by these words')); if (h < r.entries.length && end - at.get(h) - R > 130) kids.push(svg('text', { x: end, y: y2 + 18, 'text-anchor': 'end' }, 'not reached by them')); low = y2 + 24; }
    if (r.tail.length) kids.push(svg('line', { class: 'way', x1: end + R * .7, x2: Math.min(width - 2, end + R * 2.4), y1: y, y2: y }));
    S.was = new Set(r.breaks.map((b) => b.at)); s.setAttribute('viewBox', `0 0 ${width} ${low}`); s.style.height = low + 'px';
    $('chainsays').textContent = r.entries.length ? `A chain of ${W.many(r.entries.length, 'ring')}, one for each entry. ${r.breaks.length ? `It is open at entry ${W.list(r.breaks.slice(0, 8).map((b) => b.name))}.` : 'All of them are closed.'}` : 'A chain without a ring.'; s.replaceChildren($('chainsays') || el('title'), svg('line', { class: 'line', x1: 0, x2: width, y1: y, y2: y }), ...kids);
  }
  /* before anything is open: a chain that grows. A few more rings close, and then it rests */
  let grown = 4, growing = null;
  function sleeping(s, width) {
    const R = Math.min(BIG, width / 9), y = R * 1.55 + 6, high = y + R + 8, most = Math.min(11, Math.floor((width - 10) / (R * 1.62)) - 1), rings = Array.from({ length: Math.min(grown, most) }, (_, i) => ring(3 + R * 1.1 + i * R * 1.62, y, R, {})); s.setAttribute('viewBox', `0 0 ${width} ${high}`); s.style.height = high + 'px'; $('chainsays').textContent = 'A chain. Each ring is closed to the one before it.'; const t = $('chainsays'); thick(s, R); s.replaceChildren(t, svg('line', { class: 'line', x1: 0, x2: width, y1: y, y2: y }), ...rings); clearTimeout(growing); if (still.matches || grown >= most) return;
    const g = ring(3 + R * 1.1 + grown * R * 1.62, y, R, {}); g.classList.add('open'); g.style.opacity = 0; g.style.transition = 'opacity .6s'; growing = setTimeout(() => { if (S.shown || S.proof) return; s.append(g); requestAnimationFrame(() => requestAnimationFrame(() => { g.style.opacity = 1; setTimeout(() => { g.classList.remove('open'); grown++; growing = setTimeout(() => { if (!S.shown && !S.proof) sleeping(s, width); }, 1100); }, 800); })); }, 700);
  }
  /* one entry alone: the others are only places. From its ring the way leads up to the one point that the words hold */
  function tree(s, width) {
    const { i, n } = S.proof, levels = Math.max(1, Math.ceil(Math.log2(n))), step = Math.min(26, 150 / levels), room = Math.min(n, Math.floor(width / 9)), R = Math.min(15, (width - 10) / (2.2 + 1.62 * (room - 1))), y = levels * step + 24 + R, X = (k) => 3 + R * 1.1 + (n > room ? (k - 1) / Math.max(1, n - 1) * (width - 6 - 2.2 * R) : (k - 1) * R * 1.62), kids = [];
    const places = n > room ? Array.from({ length: room }, (_, k) => 1 + Math.round(k * (n - 1) / (room - 1))) : Array.from({ length: n }, (_, k) => k + 1); for (const k of places) if (k !== i) kids.push(svg('circle', { class: 'faint', cx: X(k), cy: y, r: R }));
    const half = (m) => { let k = 1; while (2 * k < m) k *= 2; return k; }, ways = []; (function up(from, m) { if (m === 1) return { x: X(from), y: y - R, low: 0 }; const k = half(m), left = i < from + k, a = left ? up(from, k) : up(from + k, m - k), other = left ? [from + k, from + m - 1] : [from, from + k - 1], low = a.low + 1, p = { x: (X(from) + X(from + m - 1)) / 2, y: y - R - low * step, low }, b = { x: (X(other[0]) + X(other[1])) / 2, y: a.low ? a.y : y - R }; ways.push([a, p, b]); return p; })(1, n);
    for (const [a, p, b] of ways) kids.push(svg('line', { class: 'faint', x1: b.x, y1: b.y, x2: p.x, y2: p.y }), svg('line', { class: 'way', x1: a.x, y1: a.y, x2: p.x, y2: p.y }), svg('circle', { class: 'side', cx: b.x, cy: b.y, r: 2.6 })); const tip = ways.length ? ways.at(-1)[1] : { x: X(1), y: y - R };
    kids.push((thick(s, R), ring(X(i), y, R, { title: `Entry ${i}` })), svg('circle', { class: 'dot', cx: tip.x, cy: tip.y, r: 4.6 }), svg('text', { x: tip.x + 11, y: tip.y + 4 }, 'the eight words')); const g = kids.at(-3); if (S.proof.right) g.classList.add('held'); if (S.proof.right === false) g.classList.add('open'); s.setAttribute('viewBox', `0 0 ${width} ${y + R + 6}`); s.style.height = y + R + 6 + 'px'; const t = $('chainsays'); t.textContent = `Entry ${i} of ${n}, and the way from it to the eight words. The others are not shown.`; s.replaceChildren(t, svg('line', { class: 'line', x1: 0, x2: width, y1: y, y2: y }), ...kids);
  }

  /* ---- what is said about it ---------------------------------------------------------------------------- */

  const ON_RECORD = ['now', 'second', 'try', 'listname', 'listhelp', 'earlier'];
  function show() {
    document.body.classList.remove('sheet'); $('who').textContent = ''; const r = S.shown, open = !!r || !!S.proof; $('start').hidden = !!r; $('desk').hidden = !r; $('empty').hidden = open; $('state').hidden = !open; for (const id of ON_RECORD) $(id).hidden = !r;
    chain(); if (S.proof) return showProof(); if (!r) return shelf();
    const v = W.verdict(r), m = S.trying ? W.mendLines(r) : null; $('verdict').textContent = v.title; $('reason').textContent = v.text; $('who').textContent = v.who || '';
    $('mended').textContent = S.mended && !S.trying ? `${W.STORED} ${r.whole ? 'No word was touched. ' : ''}That is put right here.` : m && m.whole ? 'Only line ends or blanks were changed. No word was touched.' : '';
    $('try').hidden = !!S.trying || r.bytes.length > 200000; $('trying').hidden = !S.trying; $('saidlabel').textContent = 'Were words given away earlier? Type them here'; desk(); words(); second(); entries(); tellFit();
  }
  /* The words for this moment. They are made slowly on purpose, so they come a little later. Until then there are none to copy or to print. */
  let turnWords = 0;
  async function words() {
    const r = S.shown, n = r.entries.length, turn = ++turnWords, buttons = ['copywords', 'printwords', 'givewords'].map($); S.words = ''; $('now').hidden = !r.whole || !n || !!S.trying; if ($('now').hidden) return;
    buttons.forEach((b) => { b.disabled = true; }); $('nowsays').textContent = n === 1 ? 'These eight words hold the first entry' : `These eight words hold all ${N(n)} entries`; $('words').replaceChildren(el('span', { className: 'soft', textContent: '...' }));
    const w = await W.wordsOf(W.head(W.marks(r), n)); if (turn !== turnWords || S.shown !== r) return;
    $('words').replaceChildren(...w.map((x) => el('span', { textContent: x }))); S.words = `${n} ${w.join(' ')}`; buttons.forEach((b) => { b.disabled = false; });
  }
  const tellWords = (a, b = '') => { $('fits').textContent = a; $('fitsmore').textContent = b; }, counted = (q) => `There are eight words. Here ${q.have === 1 ? 'is one' : 'are ' + q.have}.`;
  let asked = 0;
  async function fit() {
    const q = W.readWords($('said').value), turn = ++asked, r = S.shown; S.fit = null;
    if (S.proof) { S.proof.right = q.problem ? undefined : q.words.join(' ') === S.proof.words.join(' '); chain(); return showProof(q); }
    if (!r) return; if (q.problem) { tellWords(q.problem === 'none' ? '' : q.problem === 'count' ? counted(q) : `Word ${W.list(q.which.map(String))} ${q.which.length === 1 ? 'is' : 'are'} not of this kind. Each has three syllables, such as kimuba.`); return chain(); }
    const hint = !q.count && r.entries.length > 40 ? 'Write the number of entries before the words, if you know it. Then it goes at once.' : ''; tellWords('Looking for the moment they hold ...', hint);
    const f = await W.place(r, q, { tell: (x) => { if (turn === asked && x > 0) tellWords(`Looking for the moment they hold ... ${Math.round(100 * x)} percent`, hint); } }); if (turn !== asked || S.shown !== r) return; S.fit = f; tellFit(); chain();
  }
  function tellFit() { if (S.fit) { const v = W.verdictWords(S.shown, S.fit, S.own); tellWords(v.title, v.text); } }
  const noWords = () => { S.fit = null; S.own = 0; asked++; $('said').value = ''; tellWords(''); };

  /* What a second look finds. Files are looked at when someone dropped them beside the record. They are known by their marks; a name is only a name. */
  const marksOf = (e) => (e.kind === 'file' ? [e.get('mark')] : [...e.all('file'), ...e.all('kept'), ...e.files.map((f) => f[1])].map((v) => W.unname(v).mark)).filter(Boolean);
  let turnLook = 0;
  async function second() {
    const r = S.shown, turn = ++turnLook, dropped = [...S.others.values()], have = new Set(dropped.map((o) => o.mark)), named = new Set(r.entries.flatMap((x) => marksOf(x.is))); $('second').hidden = !r.entries.length; $('savelook').hidden = !!S.trying; $('savelook').disabled = true;
    const know = { now: Date.now(), ...(dropped.length ? { handed: true, inner: (name) => dropped.find((o) => o.bytes && o.name === base(name))?.bytes || null, stands: (name, mark) => (have.has(mark) ? 'stands' : dropped.some((o) => o.name === base(name) && !named.has(o.mark)) ? 'changed' : 'unknown') } : {}) };
    const res = await W.lookOver(r, know); if (turn !== turnLook || S.shown !== r) return; S.look = res; $('savelook').disabled = false;
    const a = res.acts, sum = [[a[W.AS], W.AS], [a[W.NOT], W.NOT], [a[W.OPEN], W.OPEN], [a.waiting, 'still waiting']].filter((x) => x[0]).map((x) => `${N(x[0])} ${x[1]}`), all = a[W.AS] + a[W.NOT] + a[W.OPEN] + a.waiting, files = new Set(r.entries.flatMap((x) => (x.is.kind === 'file' ? [x.is.get('name')] : x.is.kind === 'came back' ? x.is.all('file') : []))).size, one = files === 1;
    $('acts').textContent = all === 1 ? `One act, ${sum[0].replace(/^1 /, '')}.` : all ? `${N(all)} acts: ${W.list(sum)}.` : '';
    $('found').replaceChildren(...res.found.slice(0, 60).map((x) => el('li', {}, x.at ? el('button', { type: 'button', textContent: `Entry ${x.name}: ${short(x.what, 1000)}.`, onclick: () => choose(x.at, true) }) : Big(x.what) + '.')), ...(res.found.length > 60 ? [el('li', { textContent: `And ${N(res.found.length - 60)} more.` })] : res.found.length ? [] : [el('li', { textContent: 'It finds nothing.' })]));
    $('foundfiles').textContent = files && !dropped.length ? `${Big(W.many(files, 'file'))} ${one ? 'is' : 'are'} named in it. Drop ${one ? 'it' : 'them'} here to see whether ${one ? 'it still stands' : 'they still stand'} as written.` : S.beside || '';
    const given = r.entries.filter((x) => x.is.kind === 'given').at(-1), to = given && short(given.is.said('to').replace(/\s+/g, ' ').replace(/[.]$/, ''), 300), rest = r.entries.length - res.held;
    $('heldsays').textContent = !r.whole ? '' : res.held ? `By its own account, words were given away after entry ${N(res.held)}${to ? `, to ${to}` : ''}. Ask there for them.${rest > 1 ? ` The ${N(rest)} entries after that are held by this file alone.` : ''}` : 'By its own account, no words were given away yet. So far only this file holds it.';
  }

  /* ---- entry by entry --------------------------------------------------------------------------------------- */

  const LABEL = { by: 'Written by', corrects: 'Corrects entry', size: 'Size', run: 'Command', in: 'In the folder', exit: 'It ended with', took: 'It took', output: 'Output', files: 'Files meanwhile', kept: 'The output was kept in', record: 'Record', entries: 'Entries', links: 'Links', found: 'Found', 'rests on': 'It rests on entry', 'not looked into': 'Not looked into', 'words given': 'Words given away', 'files not named here': 'More files', 'still open': 'Still open', text: 'Expected in the output', 'no text': 'Expected not in the output', file: 'Expected file', same: 'Expected to stay as it is', gone: 'Expected to be gone' };
  const NAME = { begun: 'Begun', note: 'Note', file: 'A file as it stood', expected: 'Expected', 'came back': 'Came back', claim: 'Claim', given: 'Words given away', 'looked over': 'Looked over', ended: 'Ended' }, MONTH = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const SKIP = new Set(['compared by', 'result', 'mark', 'head', 'name', 'for', 'words', 'place', 'chance', 'yes', 'no', 'open']), SAYS = { yes: 'Yes', no: 'No', open: 'Open' }, SIGN = { '+': 'formed', '~': 'changed', '-': 'ended' };
  const when = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)/.exec(s); return m ? `${+m[3]} ${MONTH[m[2] - 1] || '?'} ${m[1]}, ${m[4]}` : ''; };
  const p = (className, textContent) => (textContent ? el('p', { className, textContent }) : null), line = (k, v) => el('p', { className: 'f' }, k + ' ', el('span', { textContent: v })), rows = (l) => (l.length ? el('ul', { className: 'answers' }, ...l.map((x) => el('li', { className: 'f' }, x))) : null), quiet = (textContent, onclick, more = '') => el('button', { type: 'button', className: 'quiet' + more, textContent, onclick });
  /* what stands in an entry, in the order in which a person asks for it. Only for entries of the known form; all others are shown as they stand */
  function inside(e) {
    const f = (v) => { const u = W.unname(v); return u.size === undefined ? v : `${u.name}, ${W.bytes(u.size)}`; }, more = e.fields.filter(([k, v]) => !SKIP.has(k) && v);
    return [e.kind === 'came back' && p('f', `${e.numbers('for').length ? 'For entry ' + e.get('for') : 'Nothing was expected before it'}${e.get('compared by') ? ', compared by ' + e.get('compared by') : ''}`), e.kind === 'file' && p('said', e.get('name')),
      ...(e.said('do') ? [p('lab', 'To be done'), p('said', e.said('do'))] : []), ...(e.said('expect') ? [(e.said('do') || e.get('run')) && p('lab', 'What should come back'), p('said', e.said('expect'))] : []), p('said', e.said()), ...(e.kind === 'given' ? [line('To', e.said('to')), p('said', e.get('words'))] : []),
      ...more.map(([k, v]) => (e.kind === 'came back' && k === 'file' ? line('To be looked at:', f(v)) : line(LABEL[k] || k, f(v).replace(/, mark [0-9a-f]{64}$/, '')))), e.kind === 'file' && p('mark', e.get('mark')), e.out.length ? el('pre', { textContent: e.out.join('\n') }) : null, rows(e.files.map(([s, v]) => `${SIGN[s]}: ${f(v)}`)),
      rows(e.fields.filter(([k]) => SAYS[k]).map(([k, v]) => [`${SAYS[k]}: `, el('span', { textContent: v })])), e.get('compared by') === 'Witness' && e.get('result') === W.AS && p('f', 'Only this was checked. Whether the words of the expectation came true, it does not say.'), rows([...e.found.slice(0, 60), ...(e.found.length > 60 ? [`And ${N(e.found.length - 60)} more. They stand in the file.`] : [])])];
  }
  function entryView(x, r) {
    const e = x.is, on = x.at === S.chosen, kind = !e.form ? 'Not written as Witness writes. This is all of it' : e.kind === 'came back' ? `Came back, ${e.get('result') || 'and it is not said how'}` : NAME[e.kind], b = el('div', { className: 'b' }), li = el('li', { id: 'e' + x.at, className: on ? 'chosen' : '' }, el('span', { className: 'n', textContent: e.number || x.at }), b);
    b.append(el('header', {}, el('button', { type: 'button', className: 'kind', textContent: kind, ariaExpanded: String(on), onclick: () => choose(S.chosen === x.at ? 0 : x.at) }), el('time', { textContent: when(e.stamp), title: e.stamp })));
    const later = r.entries.find((y) => y.at > x.at && y.is.numbers('corrects')[0] === x.at), back = e.kind === 'expected' && r.entries.find((y) => y.is.kind === 'came back' && y.is.numbers('for')[0] === x.at), raw = quiet('As it stands in the file', () => { const p = li.querySelector('.raw'); if (p) p.remove(); else b.append(el('pre', { className: 'raw', textContent: `${x.text.trim()}\nclosed ${x.mark ? W.hex(x.mark) : '(damaged)'}` })); });
    b.append(...[x.state !== 'holds' && p('open', Big(W.why(x, r)) + '.'), ...(e.form ? inside(e) : [el('pre', { textContent: x.text.trim() })]), later && line('Corrected by entry', String(later.is.number)), back && line('Answered by entry', `${back.is.number}, ${back.is.get('result') || ''}`),
      r.entries.length && x.state === 'holds' && p('f more', x.at === 1 ? 'It is closed as the first one.' : `It is closed to entry ${r.entries[x.at - 2].name}.`), el('p', { className: 'row' }, r.whole && !S.trying && e.form ? quiet('Show only this one', () => alone(x.at)) : null, raw),
      e.kind === 'given' && e.form && r.entries.length && el('p', {}, quiet('Try these words', () => { S.own = x.at; $('said').value = e.get('words'); fit(); $('earlier').scrollIntoView({ block: 'center', behavior: glide() }); }, ' small'))].filter(Boolean)); return li;
  }
  function entries() {
    const r = S.shown, n = r.entries.length, few = S.all || n <= 60 ? r.entries : r.entries.slice(-50); $('older').hidden = few.length === n; $('older').textContent = `Show the ${N(n - few.length)} earlier ones too`; $('entries').replaceChildren(...few.map((x) => entryView(x, r)));
    if (r.tail.length) $('entries').append(el('li', {}, el('span'), el('div', { className: 'b' }, p('open', 'After the last closed entry stands text that was never closed.'), el('pre', { textContent: W.text(r.tail.slice(0, 4000)).trim() }))));
  }
  function choose(at, far) {
    S.chosen = at; if (at && !$('e' + at)) { S.all = true; entries(); } const opens = (e, on) => { e.classList.toggle('chosen', on); const k = e.querySelector('.kind'); if (k) k.ariaExpanded = String(on); };
    document.querySelectorAll('#entries .chosen, #chain .chosen').forEach((e) => opens(e, false)); const e = $('e' + at), g = document.querySelector(`#chain [data-n="${at}"]`); if (g) opens(g, true); if (e) { opens(e, true); e.scrollIntoView({ block: far ? 'center' : 'nearest', behavior: glide() }); if (far) e.querySelector('.kind').focus({ preventScroll: true }); }
  }

  /* ---- what this browser keeps -------------------------------------------------------------------------------- */

  /* Every record that was written in here has a copy of its own in the browser until it is put away. So nothing is lost with the window, with another record, or with a second window. */
  const KEEP = 'witness.keep.', b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const idOf = (r) => W.hex(r.entries[0].mark).slice(0, 16), stored = (id) => { try { const v = JSON.parse(localStorage.getItem(KEEP + id)); return v && { ...v, id, bytes: unb64(v.data) }; } catch { return null; } };
  /* The copy in this browser may be further on, from another window or an earlier day. Then the record goes on from there. If it went on in another way, it stays as it is, and this
     one gets a place of its own. So no copy is ever put in the place of one that holds more. */
  function meet() {
    const f = S.file, k = f.id && stored(f.id), r = k && !begins(S.r.bytes, k.bytes) ? W.read(k.bytes) : null; if (!r) return;
    if (r.whole && begins(k.bytes, S.r.bytes)) { S.r = S.shown = r; Object.assign(f, { saved: k.saved, sent: k.sent, was: k.was || f.was, name: f.handle ? f.name : k.name }); } else f.id = `${idOf(S.r)}.${Date.now()}`;
  }
  /* is all of the open record in the copy of this browser, at this moment? Another window may have put it away */
  const kept = () => { const k = S.file.id && stored(S.file.id); return !!k && begins(k.bytes, S.r.bytes); };
  function keep() {
    const f = S.file; if (!S.r || !f.mine) return; f.id ||= idOf(S.r); meet();
    try { localStorage.setItem(KEEP + f.id, JSON.stringify({ name: f.name, title: S.r.title, n: S.r.entries.length, saved: f.saved, sent: f.sent, was: f.was, time: Date.now(), data: b64(S.r.bytes) })); } catch { /* it is full, or keeps nothing. kept() sees that */ }
    if (f.handle && f.held !== f.handle) { f.held = f.handle; keepHandle(f.id, f.handle); }
  }
  const lies = (f) => (f.sent ? `saved as ${f.name}` : f.saved ? `in the file ${f.name}` : f.was ? 'not all of it in a file yet' : 'not in a file yet');
  /* where a record lies can be kept as well, so that it goes on in the same file later */
  const drawer = (mode, f) => new Promise((ok, no) => {
    const q = indexedDB.open('witness', 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onerror = () => no(q.error);
    q.onsuccess = () => { try { const t = q.result.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => { q.result.close(); ok(r.result); }; t.onerror = t.onabort = () => no(t.error); } catch (e) { no(e); } };
  }), keepHandle = (id, h) => drawer('readwrite', (s) => (h ? s.put(h, id) : s.delete(id))).catch(() => {}), handleOf = (id) => drawer('readonly', (s) => s.get(id)).catch(() => null);
  function shelf() {
    let l = []; try { l = Object.keys(localStorage).filter((k) => k.startsWith(KEEP)).map((k) => { let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch { /* it is damaged, and that is said */ } return { time: 0, ...v, id: k.slice(KEEP.length) }; }).sort((a, b) => b.time - a.time); } catch { /* a browser that keeps nothing */ }
    $('here').hidden = !l.length; $('kept').replaceChildren(...l.map((k) => el('li', {}, el('button', { type: 'button', onclick: () => reopen(k.id) }, short(k.title || k.name || 'A record without a name', 300), el('small', { textContent: k.n > 0 && typeof k.data === 'string' ? `${Big(W.many(k.n, 'entry', 'entries'))}, ${lies(k)}` : 'This copy is damaged.' })))));
  }
  async function reopen(id) { const k = stored(id); if (!k) { show(); $('hint').textContent = 'This copy in the browser is damaged. Nothing can be opened from it. Look for the file of this record.'; return; } const handle = (await handleOf(id)) || undefined; open(k.bytes, { name: k.name, handle, held: handle, saved: k.saved, sent: k.sent, was: k.was, mine: true, id }); if (handle && handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) === 'granted') { await catchUp().catch((e) => { $('note').textContent = e.message; }); show(); } }
  /* May what is open be left? Only what is neither in a file nor kept here would be lost, and what is typed and not closed. */
  const typing = () => { draft(); return Object.values(S.drafts).some((d) => Object.entries(d).some(([k, v]) => k !== 'f-by' && v.trim())); };
  /* Is it really in its file, up to the last entry? Then its copy here can go. */
  async function arrived() { const f = S.file; if (!f.saved || f.sent) return false; if (!f.handle) return true; try { const b = await reading(f.handle); return !!b && begins(asRecord(b).bytes, S.r.bytes); } catch { return false; } }
  const BUSY = 'An entry is just being closed. If you go on, it is not written. Go on?', busy = () => !!S.file && S.file.busy > 0;
  function leave() {
    if (busy() && !confirm(BUSY)) return false; const f = S.file;
    if (S.r && f.mine && (!f.saved || f.sent) && !kept() && !confirm(f.sent && f.saved ? `This page cannot see whether ${f.name} is there, and this browser does not keep the record. Look first. Go on?` : `"${S.r.title}" is not in a file yet, and this browser does not keep it. If you go on, what you wrote is gone. Go on?`)) return false;
    return !(S.r && typing()) || confirm('You have typed something that is not closed yet. If you go on, it is gone. Go on?');
  }

  /* ---- writing ------------------------------------------------------------------------------------------------ */

  const KINDS = [['note', 'Write a note'], ['file', 'Hold a file as it stands now'], ['expected', 'Before I do something'], ['claim', 'Claim something']];
  const waits = () => { const back = new Set(S.r.entries.filter((x) => x.is.kind === 'came back').map((x) => x.is.numbers('for')[0])); return S.r.entries.filter((x) => x.is.kind === 'expected' && !x.is.get('run') && !back.has(x.at)).at(-1); };
  function desk() {
    const r = S.r, n = r.entries.length, w = waits(), f = S.file, ended = r.entries.some((x) => x.is.kind === 'ended'), list = [...(w ? [['came back', 'Write what came back']] : []), ...KINDS, ['ended', 'End this record']];
    $('name').textContent = short(r.title || f.name, 300); $('where').textContent = `${Big(W.many(n, 'entry', 'entries'))}, ${f.example ? 'an example' : lies(f) + (f.saved || !f.mine ? '' : kept() ? '. This browser keeps it until then.' : ', and this browser does not keep it. Save it now.')}`; $('saving').hidden = f.saved || !!f.example;
    $('waiting').hidden = !w; if (w) $('waits').textContent = short(w.is.said('expect'), 2000); $('kinds').hidden = !r.whole || !!S.trying || ended;
    if ($('kinds').hidden && S.form) { draft(); const t = Object.entries(S.drafts[S.form] || {}).filter(([k, v]) => k !== 'f-by' && v.trim()).map((x) => x[1].trim()).join('\n'); if (ended && t) $('note').textContent = `This record was ended meanwhile. What you had typed was not written: ${t}`; S.form = ''; }
    $('kinds').replaceChildren(...list.map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, ariaExpanded: String(S.form === k), onclick: () => { draft(); S.form = S.form === k ? '' : k; $('note').textContent = ''; desk(); form(true); goOn(kindButton(k)); } }); b.dataset.k = k; return b; })); if (!S.form) form();
  }
  /* what is typed and not closed yet stays, also when one looks at another form in between */
  function draft() { if (S.form && $('form').childElementCount) S.drafts[S.form] = Object.fromEntries([...$('form').querySelectorAll('textarea, input:not([type])')].map((e) => [e.id, e.value])); }
  function form(fresh) {
    const F = $('form'), k = S.form; F.hidden = !k; if (!k) return F.replaceChildren(); if (!fresh) return;
    const label = (id, textContent) => el('label', { htmlFor: id, textContent }), area = (id, text, rows = 2) => [label(id, text), el('textarea', { id, rows })], file = (text) => [label('f-file', text), el('input', { type: 'file', id: 'f-file' })], one = (id, text, placeholder = '') => [label(id, text), el('input', { id, placeholder, autocomplete: 'off' })];
    const radio = ([value, t]) => el('label', {}, el('input', { type: 'radio', name: 'f-result', value }), t);
    const parts = {
      note: () => [area('f-text', 'What should be noted?', 3), one('f-corrects', 'Does it correct an earlier entry? Its number')], file: () => [file('Which file? Only its name, size and mark are written, never what stands in it.'), area('f-text', 'A remark, if you like')],
      expected: () => [area('f-do', 'What are you going to do?'), area('f-text', 'What do you expect to come back?')], claim: () => [area('f-text', 'What do you claim?'), one('f-on', 'On which entries does it rest?', '4, 7')], ended: () => [area('f-text', 'A last word, if you like. After that nothing can be added.')],
      'came back': () => [area('f-text', 'What came back?', 3), el('fieldset', {}, el('legend', { className: 'label', textContent: 'Compared with what you expected' }), ...[[W.AS, 'As expected'], [W.NOT, 'Not as expected'], [W.OPEN, 'I cannot tell']].map(radio)), file('A file that shows it, if there is one')],
    }[k]().flat();
    F.replaceChildren(...parts, ...one('f-by', 'Who writes, if it matters'), el('p', {}, el('button', { className: 'go', textContent: k === 'expected' ? 'Close it, then do it' : 'Close it' })), el('p', { className: 'small soft', textContent: 'Once closed it cannot be changed. A later entry can correct it.' }));
    $('f-by').value = S.by; for (const [id, v] of Object.entries(S.drafts[k] || {})) if ($(id)) $(id).value = v; F.querySelector('textarea, input').focus();
  }
  const val = (id) => ($(id) ? $(id).value.trim() : ''), bytesOf = async (f) => new Uint8Array(await f.arrayBuffer());
  async function measure(file, tell) { const h = new W.Sha(), reader = file.stream().getReader(); let done = 0; for (;;) { const { value, done: end } = await reader.read(); if (end) break; h.add(value); done += value.length; if (tell && file.size > 2e7) tell(done / file.size); } return { name: file.name, size: file.size, mark: W.hex(h.end()) }; }
  async function fileLines(file) {                                                       // the page never learns where a file lies, and says so
    const m = await measure(file, (x) => { $('note').textContent = `Reading ${file.name}, ${Math.round(100 * x)} percent`; }); $('note').textContent = '';
    const b = m.size < 2e7 ? await bytesOf(file) : null, r = b && W.kindOf(b) === 'record' ? W.read(b) : null; return { m, l: [W.field('name', W.nameSafe(m.name)), W.field('size', W.bytes(m.size)), W.field('mark', m.mark), W.field('place', 'not known'), ...(r && r.whole && r.entries.length ? [W.field('entries', String(r.entries.length)), W.field('head', W.hex(W.head(W.marks(r))))] : [])] };
  }
  /* what was typed becomes the lines of an entry. An error says what is still needed */
  const need = (c, s) => { if (!c) throw new Error(s); };
  async function lines(k) { const by = S.by ? [W.field('by', S.by)] : []; return [...by, ...(await said(k))]; }
  async function said(k) {
    const t = val('f-text'), n = S.r.entries.length, file = $('f-file') && $('f-file').files[0], numbers = (s, ask) => { const l = s.split(/[,\s]+/).filter(Boolean); need(l.every((x) => /^\d+$/.test(x) && +x >= 1 && +x <= n), `${ask} There are entries 1 to ${n}.`); return l; };
    if (k === 'note') { need(t, 'There is nothing to note yet.'); const c = numbers(val('f-corrects'), 'Which entry does it correct?'); return [...(c.length ? [W.field('corrects', c[0])] : []), ...W.say(t)]; }
    if (k === 'file') { need(file, 'Choose a file first.'); return [...(await fileLines(file)).l, ...(t ? W.say(t) : [])]; }
    if (k === 'expected') { need(t, 'Write what you expect to come back.'); return [...(val('f-do') ? ['do:', ...W.say(val('f-do'))] : []), 'expect:', ...W.say(t)]; }
    if (k === 'claim') { need(t, 'Write what you claim.'); const on = numbers(val('f-on'), 'On which entries does it rest?'); return [...W.say(t), W.field('rests on', on.length ? on.join(', ') : 'nothing')]; }
    if (k === 'ended') return t ? W.say(t) : [];
    const w = waits(), r = document.querySelector('[name=f-result]:checked'); need(w, 'Nothing is waiting for an answer any more. It was answered elsewhere. Write this as a note.'); need(t, 'Write what came back.'); need(r, 'Choose how it compares with what you expected.'); const m = file && (await fileLines(file)).m;
    return [W.field('for', String(w.at)), ...W.say(t), ...(m ? [W.field('file', W.named(m.name, m.size, m.mark))] : []), W.field('compared by', 'a person'), W.field('result', r.value)];
  }
  async function close(k) { const f = S.file, typed = () => JSON.stringify(S.drafts[k]); draft(); const was = typed(); S.by = val('f-by'); await allowed(); const l = await lines(k); if (S.file !== f) return; await put(k, l); if (S.file !== f) return;
    /* a file may take long to be read. Whatever was typed into another form, or anew into this one, stays */
    draft(); if (typed() === was) { delete S.drafts[k]; if (S.form === k) { S.form = ''; $('form').replaceChildren(); } } show(); goOn(kindButton());
  }

  const begins = (a, b) => a.length >= b.length && same(a.subarray(0, b.length), b), asRecord = (b) => { const r = W.read(b), m = r.whole ? null : W.mendLines(r); return m && m.whole ? m : r; };
  /* The browser asks once whether this page may write into the file. It asks only soon after someone has pressed a button, so this comes before anything that takes time. */
  async function allowed() { const { handle: h, name } = S.file; if (!h || !h.requestPermission) return; let a = ''; try { a = await h.requestPermission({ mode: 'readwrite' }); } catch { /* it was too late to ask */ } need(a === 'granted', `This page was not allowed to write into ${name}. Nothing was written.`); }
  /* What stands in a file at this moment, or null when it is not there any more. While a program is just writing into it, the browser refuses to read it. That passes. */
  async function reading(h) { for (let i = 0; ; i++) try { return await bytesOf(await h.getFile()); } catch (e) { const gone = e.name === 'NotFoundError'; if (gone && i > 1) return null; if (i > 6 || e.name === 'NotAllowedError' || e.name === 'SecurityError') throw e; await wait(30 * 2 ** i); } }
  /* from here on the record and its file go their own ways */
  function apart(was, says) { Object.assign(S.file, { handle: undefined, held: undefined, saved: false, was }); if (S.file.id) keepHandle(S.file.id, null); $('note').textContent = says; }
  /* The open record may have gone on elsewhere: in its file, by a program, or in another window. Then it goes on from there. */
  async function catchUp() {
    const f = S.file; let b = null; await allowed();
    if (f.handle) try { b = await reading(f.handle); if (!b && S.file === f) apart(false, `${f.name} is not there any more. Save the record as a file again.`); } catch { if (S.file === f) apart(true, `${f.name} cannot be read. Nothing was written there. The record goes on here. Save it under another name.`); } if (S.file !== f) return;
    if (b && !begins(S.r.bytes, b)) { const r = asRecord(b); if (begins(S.r.bytes, r.bytes)) { /* only the ends of lines are otherwise there */ } else if (r.whole && begins(r.bytes, S.r.bytes)) S.r = S.shown = r; else apart(true, `${f.name} was changed by someone and does not hold this record any more. Nothing was written there. The record goes on here. Save it under another name.`); }
    f.id ||= idOf(S.r); meet();
  }
  /* Puts a record into its file. The old one stays until the new one is whole. False when something else stands there by now than what was known. */
  async function into(h, bytes, known) {
    const w = await h.createWritable(); let mine = false; try { await w.write(bytes); const now = await reading(h); mine = !now || begins(known, asRecord(now).bytes); } catch (e) { await w.abort().catch(() => {}); throw e; }
    if (mine) await w.close(); else await w.abort(); return mine;
  }
  async function put(kind, l) {
    const f = S.file; let r, there = false;
    for (let i = 0; !there; i++) {
      await catchUp(); if (S.file !== f) return; need(kind === 'given' || !S.r.entries.some((x) => x.is.kind === 'ended'), 'This record was ended meanwhile. Nothing was written.'); r = W.read(W.add(S.r, kind, l).bytes); if (!f.handle) break; need(i < 5, 'A program writes into this file again and again. Nothing was written. Try it once more in a moment.');
      try { there = await into(f.handle, r.bytes, S.r.bytes); } catch { if (S.file === f) apart(true, `It could not be written into ${f.name}. Save it as a file.`); break; }
    }
    if (S.file !== f) return;                                                              // the person has left it in the meantime, and was asked
    S.r = S.shown = r; Object.assign(f, { mine: true, saved: there, sent: false, was: f.was || there, example: false }); S.mended = false; noWords(); keep();
  }
  const clean = (s) => s.replace(/[\\/:*?"<>|\0-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'record';
  function download(name, data) { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  /* Some browsers can write into the file itself. In others every saving gives a new file. A name that is in use is never suggested: the browser empties a file that
     is chosen to be written over before this page can look into it. */
  async function save(ask = true) {
    const f = S.file, had = S.r; $('note').textContent = ''; meet(); if (S.r !== had) show(); const r = S.r, name = f.was ? `${f.name.replace(/(, \d+ entries)?(\.txt)?$/i, '')}, ${r.entries.length} entries.txt` : f.name; let h = f.handle; if (h) try { await allowed(); } catch (e) { $('note').textContent = e.message; return; } else if (window.showSaveFilePicker) try { h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Record', accept: { 'text/plain': ['.txt'] } }] }); } catch (e) { if (S.file === f && e.name === 'AbortError') return desk(); }
    if (S.file !== f) return; if (h) try {
      const there = await into(h, r.bytes, r.bytes); if (S.file !== f) return; if (there) { Object.assign(f, { handle: h, name: h.name, saved: S.r === r, sent: false, was: true }); keep(); } else $('note').textContent = `${h.name} holds something else. Nothing was written there. Choose another name.`;
    } catch { f.handle = undefined; $('note').textContent = `It could not be written into ${h.name}. Choose another place.`; } else if (ask) { download(name, r.bytes); Object.assign(f, { name, saved: true, sent: true, was: true }); keep(); }
    desk();
  }

  /* ---- opening ------------------------------------------------------------------------------------------------------ */

  function open(bytes, file) {
    const raw = W.read(bytes), m = raw.whole ? null : W.mendLines(raw); Object.assign(S, { r: m || raw, mended: !!m, file, proof: null, chosen: 0, form: '', drafts: {}, all: false, trying: false, was: new Set(), beside: '' });
    S.shown = S.r; S.others.clear(); $('form').replaceChildren(); $('note').textContent = ''; noWords(); show(); arrive();
  }
  /* on a narrow screen what was opened lies further down. Words that were there before it are held against it now */
  function arrive() { if (S.early) { $('said').value = S.early; S.early = ''; fit(); } $('verdict').focus({ preventScroll: true }); if (innerWidth <= 980 && S.moved) $('chain').scrollIntoView({ behavior: glide() }); S.moved = true; }
  /* what someone sent as text: one entry, or a whole record */
  async function openText(t) { const b = W.utf8(t); if (W.kindOf(b) !== 'record') return openProof(t); if (!leave()) return; $('pastebox').open = false; $('paste').value = ''; S.moved = true; open(b, { name: `${clean(asRecord(b).title)}.txt` }); }
  async function openProof(t) {
    const k = await W.checkProof(t); if (!leave()) return; $('pastebox').open = false; $('paste').value = ''; S.moved = true; Object.assign(S, { proof: k.holds ? k : null, r: null, shown: null, file: null, drafts: {}, form: '', trying: false }); S.others.clear(); noWords(); show(); shelf(); if (k.holds) return arrive();
    $('empty').hidden = true; $('state').hidden = false; $('trying').hidden = true; $('mended').textContent = ''; $('entries').replaceChildren(); const v = W.notShown(k); $('verdict').textContent = v.title; $('reason').textContent = v.text; arrive();
  }
  function showProof(q) {
    const k = S.proof, right = k.right, x = { at: k.i, is: k.entry, text: k.text, mark: k.mark, state: 'holds', name: String(k.i) }; $('start').hidden = $('earlier').hidden = false; $('trying').hidden = true; $('verdict').textContent = `Entry ${N(k.i)} of ${N(k.n)}, shown alone.`;
    $('reason').textContent = 'The entry, its marks and the words in the message belong together. Whether it stood in the record depends on the words: they must be the ones that you were given by another way. Words that stand only in the message prove nothing.'; $('mended').textContent = [k.mended ? 'The message was changed a little on its way, in its blanks or line ends. That was put right.' : '', k.alone ? '' : 'There was other text around it. That is not a part of the message, and it was not looked at.', S.beside || ''].filter(Boolean).join(' ');
    $('saidlabel').textContent = 'Type the words you were given by another way'; $('entries').replaceChildren(entryView(x, { entries: [], whole: false }));
    if (right) tellWords(`This entry stood at place ${N(k.i)} when these words were given away.`, `At that time the record had ${W.many(k.n, 'entry', 'entries')}. Whether what the entry says is true, the words do not show.`);
    else if (right === false) tellWords('These are not the words in the message.', `So it is not shown that the entry stood in the record whose words you have. Look at each word again. The message says: ${k.n} ${k.words.join(' ')}`); else tellWords(q && q.problem === 'count' ? counted(q) : '');
  }
  /* Takes whatever was chosen or dropped: a record is opened, a single entry is read, words are held against what is open, and any other file against its entries. */
  async function take(list) {
    $('note').textContent = ''; const records = [], files = [];
    for (const { file, handle } of list) {
      const b = file.size < 2e7 || (await file.slice(0, W.FIRST.length).text()) === W.FIRST ? await bytesOf(file) : null, kind = b ? W.kindOf(b) : ''; if (kind === 'message') return openProof(W.decode(b)); if (kind === 'record') { records.push({ name: file.name, size: file.size, mark: W.hex(W.sha(b)), bytes: b, handle }); continue; }
      const t = b && b.length < 2000 && list.length === 1 ? W.decode(b) : '', q = t ? W.readWords(t) : { problem: 'none' }; if (q.problem) { files.push(await measure(file)); continue; }
      if (S.shown || S.proof) { S.own = 0; $('said').value = t.trim(); return fit(); } S.early = t.trim(); $('hint').textContent = `These are the eight words${q.count ? ` after entry ${N(q.count)}` : ''} of a record. They say nothing by themselves. Now drop the record, or a single entry of it.`; return;
    }
    /* a record may speak of another one, as every look does. Then that one belongs beside it */
    const speaksOf = (r) => new Set(r.entries.flatMap((x) => (x.is.kind === 'looked over' ? [x.is.get('record')] : x.is.get('head') ? [x.is.get('name')] : [])).map(base)), about = S.r ? speaksOf(S.r) : new Set(), beside = records.filter((r) => S.r && r.name !== S.file.name && about.has(r.name)), rest = records.filter((r) => !beside.includes(r));
    const first = rest.find((r) => { const s = speaksOf(W.read(r.bytes)); return rest.some((o) => o !== r && s.has(o.name)); }) || rest[0]; if (first) { if (!leave()) return; open(first.bytes, { name: first.name, handle: first.handle, saved: true, was: true }); }
    const others = [...files, ...beside, ...rest.filter((r) => r !== first)]; for (const o of others) S.others.set(o.name, o); if (!others.length) return; if (!S.shown && !S.proof) { $('hint').textContent = `${others[0].name} is not a record. Open the record first, then drop the file beside it.`; return; }
    const E = S.proof ? [{ at: S.proof.i, is: S.proof.entry }] : S.shown.entries; S.beside = files.map((o) => { const at = E.filter((x) => marksOf(x.is).includes(o.mark)).map((x) => String(x.at)); return at.length ? `${o.name} is exactly the file named in entry ${W.list(at)}.` : `${o.name} is not the same as any file named in it.`; }).join(' '); show(); if (!S.proof) $('foundfiles').scrollIntoView({ block: 'center' });
  }

  /* ---- one entry alone, the look as a record, the sheet with the words ------------------------------------------------- */

  async function alone(i) {
    const r = S.r, n = r.entries.length, held = r.entries.filter((x) => x.is.kind === 'given').map((x) => parseInt(x.is.get('words'), 10)).filter((k) => k >= i && k <= n), all = [...new Set([...held, n])].sort((a, b) => b - a), text = $('alonetext'), of = $('alonefor'); $('alonename').textContent = `Entry ${i}, alone`;
    of.replaceChildren(...all.map((k) => el('option', { value: k, textContent: `${k}${held.includes(k) ? ', given away' : ', the last one'}` }))); of.value = held.length ? Math.max(...held) : n;
    const make = async () => { text.value = '...'; try { text.value = await W.prove(r, i, +of.value); } catch (e) { text.value = e.message; } }; of.onchange = make; $('alonecopy').onclick = (e) => copy(text.value, e.target); $('alonesave').onclick = () => download(`Entry ${i} of ${clean(r.title)}.txt`, text.value); $('alone').showModal(); await make();
  }
  async function copy(text, b) { const was = (b.dataset.says ||= b.textContent); try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Not possible here. Select it by hand.'; } await wait(1500); b.textContent = was; }
  function saveLook() { const r = S.r, name = S.file.name.replace(/\.txt$/i, ''), a = W.read(W.begin(`Looked over: ${r.title || name}`).bytes); download(`${clean(name)}, looked over.txt`, W.add(a, 'looked over', W.lookLines(S.file.name, r, S.look)).bytes); }
  const METHOD = ['The record is a text file. Its first line is EPIMYSTIC WITNESS 1. What follows is cut after every line that begins with the word closed and a blank. Each piece is an entry: its text, all bytes before that line, and its mark, the 64 hex digits in that line.', 'The mark is SHA-256 of one byte 0, the 32 bytes of the mark before it (32 zero bytes for the first), and the text. The top of one mark is the mark. The top of several is SHA-256 of one byte 1, the top of the left part and the top of the right part; the left part has as many marks as the greatest power of two smaller than their number. The head is SHA-256 of one byte 2, the number of entries as eight bytes, highest first, and the top of all.', 'The words are 18 bytes of PBKDF2-HMAC-SHA-256 with the head as password, Epimystic Witness 1 as salt and 1,048,576 rounds. Every six bits are a syllable: four choose from b d f g h j k l m n p r s t v z, two from a i o u.'];
  function sheet() {
    if (!S.words) return; const n = S.r.entries.length, day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), text = (t) => el('p', { textContent: t });
    $('paper').replaceChildren(el('p', { className: 'top' }, el('b', { textContent: 'EPIMYSTIC WITNESS' }), el('span', { textContent: day })), el('h2', { textContent: S.r.title }), text(`These words hold ${n === 1 ? 'the first entry' : `the first ${N(n)} entries`} of this record, exactly as ${n === 1 ? 'it stands' : 'they stand'} today.`), el('div', { className: 'eight' }, ...S.words.split(' ').slice(1).map((w) => el('span', { textContent: w }))),
      text(`Please keep this sheet, with the day on which you got it. If someone shows you the record later, open Epimystic Witness (witness.html), drop the record on it and type: ${n}, and the eight words, row by row. The page says whether everything up to there still stands as it stood. Use a copy of the page that did not come from the person who shows you the record.`), text('The words say nothing about what stands in the record, or whether it is true.'), el('div', { className: 'method' }, el('h3', { textContent: 'For whoever has to do without the program' }), ...METHOD.map(text))); document.body.classList.add('sheet'); print();
  }

  /* ---- an example --------------------------------------------------------------------------------------------------------- */

  async function example() {
    const day = (d, h, m) => new Date(2026, 9, d, h, m, 7 * m % 60), mark = (s) => W.hex(W.sha(W.utf8(s))); let r = W.read(W.begin('The pump in the garden house', day(5, 8, 2)).bytes); const add = (t, k, ...l) => { r = W.read(W.add(r, k, l.flat(), t).bytes); }, act = (t, does, expects) => add(t, 'expected', 'do:', W.say(does), 'expect:', W.say(expects)), came = (t, n, says, result, ...file) => add(t, 'came back', W.field('for', n), W.say(says), file, W.field('compared by', 'a person'), W.field('result', result));
    add(day(5, 8, 6), 'note', W.field('by', 'Arun'), W.say('It has been standing still since Monday. The fuse is whole.')); add(day(5, 8, 11), 'file', W.field('name', 'pump before.jpg'), W.field('size', W.bytes(2104332)), W.field('mark', mark('before')), W.field('place', 'not known'));
    act(day(5, 8, 20), 'I clean the filter.', 'The pump runs again.'); came(day(5, 9, 5), '4', 'It hums and does not turn.', W.NOT); act(day(6, 17, 30), 'I change the capacitor.', 'It starts at once, and the humming is gone.'); came(day(6, 17, 52), '6', 'It starts at once. No humming.', W.AS, W.field('file', W.named('pump running.mp4', 18220417, mark('running')))); add(day(6, 17, 55), 'claim', W.say('It was the capacitor.'), W.field('rests on', '7'));
    add(day(6, 18, 3), 'given', W.field('words', `8 ${(await W.wordsOf(W.head(W.marks(r)))).join(' ')}`), 'to:', W.say('Meera, by letter')); add(day(27, 8, 0), 'note', W.say('Three weeks later it still runs.')); if (leave()) open(r.bytes, { name: 'example', example: true });
  }

  /* ---- what a hand can do -------------------------------------------------------------------------------------------------- */

  const again = () => { if ($('said').value.trim()) fit(); }, trouble = (e) => { $(S.r ? 'note' : 'hint').textContent = e.message; };
  $('begin').onsubmit = async (e) => { e.preventDefault(); const t = $('title').value.trim(); if (!t) return $('title').focus(); open(W.begin(t).bytes, { name: clean(t) + '.txt', mine: true }); $('title').value = ''; keep(); desk(); await save(false); };
  $('open').onclick = async () => { if (window.showOpenFilePicker) try { const l = await window.showOpenFilePicker({ multiple: true }); return await take(await Promise.all(l.map(async (handle) => ({ handle, file: await handle.getFile() })))); } catch (e) { if (e.name === 'AbortError') return; } $('pick').click(); };
  $('pick').onchange = (e) => { const l = [...e.target.files].map((file) => ({ file })); e.target.value = ''; take(l).catch(trouble); }; $('example').onclick = example; $('readpaste').onclick = () => { if ($('paste').value.trim()) openText($('paste').value).catch(trouble); };
  const guarded = (F, f) => async (e) => { e.preventDefault(); const b = F.querySelector('.go'), file = S.file, r = S.r; if (b.disabled) return; b.disabled = true; file.busy = (file.busy || 0) + 1; $('note').textContent = ''; try { await f(); } catch (x) { if (S.file === file) { $('note').textContent = x.message; if (S.r !== r) show(); } } b.disabled = false; file.busy--; };      // one press, one entry
  $('form').onsubmit = guarded($('form'), () => close(S.form)); $('give').onsubmit = guarded($('give'), async () => { const t = $('towhom').value.trim(); need(t && S.words, 'To whom do you give them?'); const f = S.file; await put('given', [...(S.by ? [W.field('by', S.by)] : []), W.field('words', S.words), 'to:', ...W.say(t)]); if (S.file !== f) return; $('towhom').value = ''; $('give').hidden = true; show(); goOn($('nowsays')); }); $('save').onclick = async () => { await save(); goOn($('name')); };
  $('away').onclick = async () => {
    const f = S.file, sure = !f.mine || (await arrived()); if (S.file !== f || (sure ? !leave() : (busy() && !confirm(BUSY)) || !confirm(f.saved ? `This page cannot see whether ${f.name} is there and holds all of it. Look first. Put the record away now? Then this browser does not have it any more.` : 'This record is not in a file yet. Put it away all the same? Then it is gone.'))) return;
    /* what another window has written into it meanwhile stays */
    const k = f.id && stored(f.id); if (k && begins(S.r.bytes, k.bytes)) { try { localStorage.removeItem(KEEP + f.id); } catch { /* nothing was kept */ } keepHandle(f.id, null); }
    Object.assign(S, { r: null, shown: null, file: null, form: '', drafts: {}, trying: false, was: new Set() }); S.others.clear(); $('form').replaceChildren(); noWords(); grown = 4; show(); $('title').focus();
  };
  let later = 0; const soon = (f, ms) => { clearTimeout(later); later = setTimeout(f, ms); }, tried = () => { S.shown = W.read(W.utf8($('tried').value)); S.fit = null; show(); again(); };
  $('try').onclick = () => { draft(); S.form = ''; S.trying = true; $('tried').value = W.text(S.r.bytes); show(); $('tried').focus(); $('tried').setSelectionRange(0, 0); $('tried').scrollTop = 0; }; $('tried').oninput = () => soon(tried, 120); $('tryend').onclick = () => { clearTimeout(later); S.trying = false; S.shown = S.r; S.fit = null; S.was = new Set(); show(); again(); goOn($('try')); };
  $('said').oninput = () => { S.own = 0; soon(fit, 250); }; $('copywords').onclick = (e) => copy(S.words, e.target); $('printwords').onclick = sheet; $('givewords').onclick = () => { $('give').hidden = !$('give').hidden; if (!$('give').hidden) $('towhom').focus(); };
  $('savelook').onclick = saveLook; $('older').onclick = () => { S.all = true; entries(); goOn(document.querySelector('#entries .kind')); }; $('openlimits').onclick = () => { const d = $('limits'); d.showModal(); d.querySelector('h2').focus(); d.scrollTop = 0; };      // else the browser goes to the button at its end
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  let deep = 0; const over = (on) => document.body.classList.toggle('over', on); addEventListener('dragenter', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { deep++; over(true); } }); addEventListener('dragleave', () => { if (--deep <= 0) { deep = 0; over(false); } }); addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', async (e) => {
    e.preventDefault(); deep = 0; over(false); const items = [...(e.dataTransfer?.items || [])].filter((i) => i.kind === 'file').map((i) => ({ file: i.getAsFile(), handle: i.getAsFileSystemHandle ? i.getAsFileSystemHandle().catch(() => null) : null })), list = [];
    for (const i of items) { const handle = await i.handle; if (i.file && !(handle && handle.kind === 'directory')) list.push({ file: i.file, handle: handle || undefined }); } if (list.length) await take(list).catch(trouble);
  });
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; chain(); } }); addEventListener('beforeunload', (e) => { if (S.r && (busy() || (S.file.mine && (!S.file.saved || S.file.sent) && !kept()) || typing())) e.preventDefault(); });
  /* the sheet with the words is printed by its button alone. Whoever prints in the way of the browser gets what stands on the screen */
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => document.body.classList.remove('sheet'), true);
  /* another window has written into the same record, or put it away */
  addEventListener('storage', (e) => { const f = S.file; if (!S.r) { if (!S.proof) shelf(); return; } if (!f.mine || S.trying || !f.id || e.key !== KEEP + f.id) return; const was = S.r; if (e.newValue) meet(); if (S.r === was) desk(); else show(); });
  show();
})();
