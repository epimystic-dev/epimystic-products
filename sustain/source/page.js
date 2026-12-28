/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Sustain. Everything it says is worked out in sustain.js and put into sentences in words.js; here it is drawn and shown. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), S = Sustain, W = Words, still = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 980px)');
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); return e; };
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };

  let M, st, gone = [], keys, clock = [];
  const n = (i) => M.parts[i].name, C = 340, R = 292;

  /* ---- where everything stands ---------------------------------------------------------------- */

  /* a long name is broken into at most three lines; box: how much room it takes */
  const pen = document.createElement('canvas').getContext('2d');
  function label(name, size) {
    pen.font = `400 ${size}px Inter, system-ui, sans-serif`; const wide = (t) => pen.measureText(t).width, most = size * 11, lines = []; let now = '';
    for (let word of name.split(' ')) { while (wide(word) > most * 1.25) { let k = word.length; while (wide(word.slice(0, k)) > most) k--; if (now) lines.push(now); lines.push(word.slice(0, k)); now = ''; word = word.slice(k); } if (now && wide(now + ' ' + word) > most) { lines.push(now); now = word; } else now = now ? now + ' ' + word : word; }
    if (now) lines.push(now); if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].replace(/.$/u, '') + '\u2026'; }
    return { lines, w: Math.max(...lines.map(wide)), h: lines.length * size * 1.16 };
  }

  /* Parts find their place by what carries them. What comes from outside stands on the rim. size: how large each dot is.
     Few parts stand loosely around the largest ring. The more there are, the more evenly they fill the circle. */
  function places(size, names) {
    const N = M.parts.length, pos = [], links = []; M.parts.forEach((q, i) => (q.needs || []).forEach((g) => g.forEach((x) => links.push([x, i, g.length > 1]))));
    const all = M.parts.map((_, i) => i), inner = all.filter((i) => st[i] !== 'outside'), outer = all.filter((i) => st[i] === 'outside'), loop = S.loops(M).sort((a, b) => b.ring.length - a.ring.length)[0], many = inner.length, inMost = 238;
    const first = loop && loop.ring.length <= 24 ? loop.ring : [], order = [...first, ...inner.filter((i) => !first.includes(i))];
    order.forEach((i, k) => { const on = k < first.length, a = on ? 2 * Math.PI * k / first.length - 2.2 : 2.4 * k, r = on ? 105 : 150 + 9 * (k % 7); pos[i] = { x: C + r * Math.cos(a), y: C + r * Math.sin(a) }; }); outer.forEach((i) => { pos[i] = { x: C, y: C }; });
    const rim = () => { const want = outer.map((i) => { let x = 0, y = 0; for (const [a, b] of links) if (a === i) { x += pos[b].x - C; y += pos[b].y - C; } return [i, Math.atan2(y || .01 * i, x || .01)]; }).sort((a, b) => a[1] - b[1]); const gap = Math.min(.62, 2 * Math.PI / Math.max(1, outer.length)); for (let t = 0; t < 30; t++) for (let k = 0; k < want.length; k++) { const j = (k + 1) % want.length; if (j === k) break; const d = want[j][1] - want[k][1] + (j === 0 ? 2 * Math.PI : 0); if (d < gap) { const s = (gap - d) / 2; want[k][1] -= s; want[j][1] += s; } } want.forEach(([i, a]) => { pos[i].x = C + R * Math.cos(a); pos[i].y = C + R * Math.sin(a); }); };
    const crowd = Math.min(1, Math.max(0, (many - 12) / 20)), near = Math.max(62 - 40 * crowd, 330 / Math.sqrt(Math.max(1, many))), pull = .012 * (1 - crowd) + crowd * .8 * many * near * near * .1265 / (inMost * inMost), turns = Math.min(420, Math.round(9e6 / Math.max(1, many * N))), fx = new Float64Array(N), fy = new Float64Array(N);
    for (let t = 0; t < turns; t++) {
      if (t % 20 === 0) rim(); const cool = 1 - t / turns; for (const i of inner) { fx[i] = (C - pos[i].x) * pull; fy[i] = (C - pos[i].y) * pull; }
      for (const i of inner) { const { x, y } = pos[i]; let u = 0, v = 0; for (let j = 0; j < N; j++) if (i !== j) { const dx = (x - pos[j].x) * .82, dy = y - pos[j].y, k = near * near * .1265 / Math.max(120, dx * dx + dy * dy); u += dx * k; v += dy * k; } fx[i] += u; fy[i] += v; }
      for (const [a, b] of links) { if (a === b) continue; const dx = pos[b].x - pos[a].x, dy = pos[b].y - pos[a].y, d = Math.hypot(dx, dy) || 1, k = (d - near * 1.25) / d * .05 * (1 - .6 * crowd); fx[a] += dx * k; fy[a] += dy * k; fx[b] -= dx * k; fy[b] -= dy * k; }
      for (const i of inner) { const l = Math.hypot(fx[i], fy[i]), m = Math.min(l, 16 * cool + .4) / (l || 1); pos[i].x += fx[i] * m; pos[i].y += fy[i] * m; inside(pos[i], inMost); }
    }
    rim();
    /* where a name would lie on another one, or on a dot, the two make room */
    const box = (i) => { const p = pos[i], r = size[i] + 4, { w, h } = names[i]; if (st[i] !== 'outside') return { x: p.x, y: p.y + h / 2, w: Math.max(w, 2 * r) / 2 + 3, h: (2 * r + h) / 2 + 2 }; const side = p.x < C ? 1 : -1; return Math.abs(p.x - C) <= 60 ? { x: p.x, y: p.y + (p.y < C ? h : -h) / 2, w: w / 2 + 3, h: r + h / 2 + 2 } : { x: p.x + side * (r + w) / 2, y: p.y, w: (r + w) / 2 + 6, h: Math.max(r, h / 2) + 2 }; };
    for (let t = 0; t < 80; t++) { let moved = false; const B = all.map(box); for (const i of inner) for (let j = 0; j < N; j++) { if (i === j || (st[j] !== 'outside' && j < i)) continue; const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, ox = a.w + b.w - Math.abs(dx), oy = a.h + b.h - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; moved = true; const both = st[j] !== 'outside' ? .5 : 1, f = .55 * both; if (oy < ox) { const s = (dy || .1) < 0 ? -1 : 1; pos[i].y -= s * oy * f; if (both < 1) pos[j].y += s * oy * f; } else { const s = (dx || .1) < 0 ? -1 : 1; pos[i].x -= s * ox * f; if (both < 1) pos[j].x += s * ox * f; } } for (const i of inner) inside(pos[i], inMost + 14 * crowd); if (!moved) break; }
    return { pos, links };
  }
  const inside = (p, most) => { const dx = p.x - C, dy = p.y - C, d = Math.hypot(dx, dy); if (d > most) { p.x = C + dx * most / d; p.y = C + dy * most / d; } };

  /* Each name gets the first place beside its dot where it touches nothing; the heaviest parts choose first. A name for which
     there is no room is left out and appears when its dot is touched. */
  function write(pos, size, names, unit) {
    const all = M.parts.map((_, i) => i), taken = all.map((i) => { const r = size[i] + (st[i] === 'lit' ? 4 : 1); return [pos[i].x - r, pos[i].y - r, pos[i].x + r, pos[i].y + r, i]; }), out = [], room = $('picture').getBoundingClientRect(), page = $('picture').closest('main').getBoundingClientRect(), left = -(room.left - page.left) / unit + 2, right = 680 + (page.right - room.right) / unit - 2;
    for (const i of all.sort((a, b) => size[b] - size[a] || a - b)) {
      const { x, y } = pos[i], r = size[i] + (st[i] === 'lit' ? 4 : 0), { w, h } = names[i], under = ['middle', x, y + r + 4, x - w / 2], over = ['middle', x, y - r - 4 - h, x - w / 2], after = ['start', x + r + 6, y - h / 2, x + r + 6], before = ['end', x - r - 6, y - h / 2, x - r - 6 - w], d = r * .75 + 3, low = y + r * .55, high = y - r * .55 - h;
      const corner = [['start', x + d, low, x + d], ['end', x - d, low, x - d - w], ['start', x + d, high, x + d], ['end', x - d, high, x - d - w]];
      const ways = st[i] !== 'outside' ? [under, after, before, ...corner, over] : Math.abs(x - C) <= 60 ? (y < C ? [under, over, after, before] : [over, under, after, before]) : x < C ? [after, before, under, over, ...corner] : [before, after, under, over, ...corner];
      const free = ways.find(([, , top, x0]) => x0 >= left && x0 + w <= right && taken.every((b) => b[4] === i || x0 - 2 >= b[2] || x0 + w + 2 <= b[0] || top >= b[3] || top + h <= b[1])), at = free || ways[0];
      if (free) taken.push([at[3], at[2], at[3] + w, at[2] + h, -1]); out[i] = { anchor: at[0], x: free ? at[1] : Math.min(right - w / 2, Math.max(left + w / 2, at[1])), top: at[2], none: !free };
    }
    return out;
  }

  function draw() {
    const box = $('picture'); box.replaceChildren(); box.classList.remove('near', 'full'); if (!M.parts.length) { $('legend').replaceChildren(); return; }
    const total = Math.max(1, M.parts.length - 1), much = new Map(keys.map((x) => [x.i, x.falls.length])), size = M.parts.map((p, i) => 5 + 7.5 * Math.sqrt((p.whole && st[i] !== 'falls' ? S.fall(M, [i]).ended.length - 1 : much.get(i) || 0) / total));
    const probe = svg('text'); box.append(probe); const letter = parseFloat(getComputedStyle(probe).fontSize) || 13.5, unit = box.getBoundingClientRect().width / 680 || 1; probe.remove();
    const names = M.parts.map((p) => label(p.name, letter)), { pos, links } = places(size, names), text = write(pos, size, names, unit), hidden = text.filter((t) => t.none).length;
    box.classList.toggle('full', M.parts.length > 36); box.append(svg('circle', { class: 'rim', cx: C, cy: C, r: R }));
    const wires = links.map(([a, b, or]) => {
      const A = pos[a], B = pos[b], r = size[b] + (st[b] === 'lit' ? 6.5 : 3); let d, x, y, ux, uy;
      if (a === b) {                                                                                                                       // it needs itself: a loop on the side where nothing else is
        const busy = links.filter((l) => l[0] !== l[1] && (l[0] === a || l[1] === a)).map((l) => { const o = pos[l[0] === a ? l[1] : l[0]]; return Math.atan2(o.y - A.y, o.x - A.x); }).concat(Math.atan2(text[a].top + names[a].h / 2 - A.y, text[a].x + (text[a].anchor === 'start' ? 1 : text[a].anchor === 'end' ? -1 : 0) * names[a].w / 2 - A.x)), free = (t) => Math.min(...busy.map((q) => Math.abs(Math.atan2(Math.sin(t - q), Math.cos(t - q)))));
        let to = 0; for (let k = 1; k < 24; k++) if (free(k * Math.PI / 12) > free(to) + 1e-9) to = k * Math.PI / 12; const one = to - .55, two = to + .55, far = r + 44; x = A.x + r * Math.cos(two); y = A.y + r * Math.sin(two); ux = -Math.cos(two + .12); uy = -Math.sin(two + .12); d = `M${A.x + r * Math.cos(one)} ${A.y + r * Math.sin(one)} C${A.x + far * Math.cos(one)} ${A.y + far * Math.sin(one)} ${A.x + far * Math.cos(two)} ${A.y + far * Math.sin(two)} ${x - ux * 5} ${y - uy * 5}`; }
      else { const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, bend = Math.min(26, l * .13), mx = (A.x + B.x) / 2 - dy / l * bend, my = (A.y + B.y) / 2 + dx / l * bend, ex = B.x - mx, ey = B.y - my, e = Math.hypot(ex, ey) || 1; ux = ex / e; uy = ey / e; x = B.x - ux * r; y = B.y - uy * r; d = `M${A.x} ${A.y} Q${mx} ${my} ${x - ux * 5} ${y - uy * 5}`; }
      const w = svg('path', { class: 'link' + (or ? ' or' : ''), d }), t = svg('path', { class: 'tip', d: `M${x} ${y} L${x - ux * 7 - uy * 2.6} ${y - uy * 7 + ux * 2.6} L${x - ux * 7 + uy * 2.6} ${y - uy * 7 - ux * 2.6} Z` }); box.append(w, t); return { a, b, w, t };
    });
    box.parts = M.parts.map((q, i) => {
      const { x, y } = pos[i], g = svg('g', { class: 'part ' + st[i] + (text[i].none ? ' mute' : ''), tabindex: 0, role: 'button', 'aria-pressed': 'false', 'aria-label': `${q.name}. ${SAID[st[i]]}. Press to see ${st[i] === 'falls' || st[i] === 'open' ? 'why' : 'what ends with it'}.` }), r = size[i];
      const free = Math.min(...pos.map((o, k) => (k === i ? 1e9 : Math.hypot(o.x - x, o.y - y)))) / 2;                                                 // as much room for a finger as the neighbours leave
      g.append(svg('circle', { class: 'touch', cx: x, cy: y, r: Math.max(r + 4, Math.min(36, free)) }), svg('circle', { class: 'hit', cx: x, cy: y, r: Math.max(M.parts.length > 36 ? 12 : 20, r + 10) }), svg('circle', { class: 'dot', cx: x, cy: y, r })); if (st[i] === 'lit') g.append(svg('circle', { class: 'ring', cx: x, cy: y, r: r + 3.8 }));
      g.append(svg('text', { 'text-anchor': text[i].anchor }, ...names[i].lines.map((t, k) => { const s = svg('tspan', { x: text[i].x, y: text[i].top + letter * (.9 + 1.16 * k) }); s.textContent = t; return s; })));
      const mine = wires.filter((w) => w.a === i || w.b === i), near = (on) => { box.classList.toggle('near', on); for (const e of box.querySelectorAll('.on')) e.classList.remove('on'); if (on) { g.classList.add('on'); for (const w of mine) { w.w.classList.add('on'); w.t.classList.add('on'); box.parts[w.a].classList.add('on'); box.parts[w.b].classList.add('on'); } } };
      g.onmouseenter = () => near(true); g.onmouseleave = () => near(false); g.onfocus = () => near(true); g.onblur = () => near(false);
      const press = () => { const h = S.holds(M); gone = gone.includes(i) ? gone.filter((x) => x !== i) : !h[i] || gone.some((x) => !h[x]) ? [i] : [...gone, i]; what(); };
      g.onclick = press; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } else if (e.key === 'Escape') { gone = []; what(); } }; g.dataset.i = i; box.append(g); return g;
    });
    box.wires = wires;
    const mark = (c, t) => { const s = svg('svg', { viewBox: '-9 -9 18 18' });
      if (c === 'rim') s.append(svg('path', { d: 'M-10 2.5 Q 0 -2.5 10 2.5', fill: 'none', stroke: 'var(--soft)' }), svg('circle', { r: 4.5, fill: 'var(--ink)' }));
      else if (c === 'line' || c === 'or') s.append(svg('path', { d: 'M-10 0 H 6', fill: 'none', stroke: 'var(--ink)', 'stroke-dasharray': c === 'or' ? '3 2.6' : 'none' }), svg('path', { d: 'M11 0 L4 -2.6 L4 2.6 Z', fill: 'var(--ink)' }));
      else { s.append(svg('circle', { r: 4.5, fill: c === 'falls' ? 'none' : 'var(--ink)', 'stroke-dasharray': c === 'falls' ? '2 2' : 'none' })); if (c === 'lit') s.append(svg('circle', { r: 8, fill: 'none' })); }
      return el('span', {}, s, t); };
    $('legend').replaceChildren(mark('rim', 'comes from outside'), mark('starts', 'starts by itself'), mark('lit', 'holds, but must be lit once'), st.some((s) => s === 'falls' || s === 'open') ? mark('falls', 'cannot hold') : '', links.length ? mark('line', 'carries') : '', links.some((l) => l[2]) ? mark('or', 'one of these is enough') : '',
      el('span', { textContent: 'The larger, the more would end with it.' + (hidden ? ` ${hidden === 1 ? 'One name has' : hidden + ' names have'} no room here. Point at a dot to see its name.` : '') }));
  }
  const SAID = { outside: 'Comes from outside', starts: 'Starts by itself', lit: 'Holds once it runs, and must be lit once', falls: 'Cannot hold', open: 'No one has said what it needs' };

  /* ---- what is said ------------------------------------------------------------------------------ */

  const times = (rows) => el('dl', { className: 'time' }, rows.flatMap(([when, what]) => [el('dt', { textContent: when }), el('dd', { textContent: what })]));
  const way = (w) => { const li = el('li', { className: 'way' }); w.way.forEach(([name, verb]) => li.append(el('span', { textContent: name }), ' ', el('i', { textContent: verb }), ' ')); li.append(el('span', { textContent: w.end })); return li; };
  const show = (lines) => lines.map((l) => (typeof l === 'string' ? el('p', { textContent: l }) : l.times ? times(l.times) : el('ul', {}, l.list ? l.list.map((t) => el('li', { textContent: t })) : l.ways.map(way))));

  /* if these parts ended. all: show the end at once and not step by step */
  function what(all) {
    clock.forEach(clearTimeout); clock = []; const box = $('if'), pic = $('picture'), parts = pic.parts || [], h = M.parts.length ? S.holds(M) : [];
    parts.forEach((g, i) => { g.classList.remove('ended', 'first'); g.setAttribute('aria-pressed', String(gone.includes(i))); }); (pic.wires || []).forEach((w) => { w.w.classList.remove('cut'); w.t.classList.remove('cut'); });
    if (!gone.length) { box.replaceChildren(M.parts.length ? el('p', { className: 'soft', textContent: 'Press a part to see what would end with it, after how long, and whether it would come back.' }) : ''); return; }
    const said = W.ended(M, gone), stand = el('button', { type: 'button', className: 'quiet', textContent: 'Let it all stand again' });
    if (gone.every((i) => h[i])) {
      const f = S.fall(M, gone), set = (i) => { parts[i].classList.add('ended'); if (gone.includes(i)) parts[i].classList.add('first'); pic.wires.forEach((w) => { if (w.a === i || w.b === i) { w.w.classList.add('cut'); w.t.classList.add('cut'); } }); };
      [...new Set(f.ended.map((e) => e.at))].forEach((t, k) => { const go = () => f.ended.filter((e) => e.at === t).forEach((e) => set(e.i)); if (all || still.matches || !k) go(); else clock.push(setTimeout(go, Math.min(650, 4000 / f.ended.length) * k)); });
      stand.onclick = (e) => { const from = parts[gone[0]]; gone = []; what(); if (!e.detail) from.focus(); };                     // pressed by keyboard: do not lose the place
    }
    box.replaceChildren(el('h2', { textContent: said.title }), ...show(said.lines), stand.onclick ? el('p', { className: 'row' }, stand) : '');
  }

  function refresh() {
    M = S.read($('text').value); st = S.states(M); keys = S.keystones(M); gone = [];
    const said = M.faults.concat(M.notes.map((x) => ({ line: x.line, why: x.say, ask: true }))).sort((a, b) => a.line - b.line), doubts = M.doubts.map(([a, b]) => el('li', { className: 'ask', textContent: `Are \u201c${n(a)}\u201d and \u201c${n(b)}\u201d one thing? They count as two.` }));
    const some = (all, most, more) => (all.length > most ? [...all.slice(0, most - 1), el('li', { className: 'ask', textContent: more(all.length - most + 1) })] : all);      // a pasted letter must not push everything else away
    $('faults').replaceChildren(...some(said.map((f) => el('li', { className: f.ask ? 'ask' : '', textContent: `Line ${f.line + 1}: ${f.why}` })), 8, (k) => `And ${k} more lines like these.`), ...some(doubts, 5, (k) => `And ${k} more pairs of names that are alike.`));
    draw(); what(); $('says').replaceChildren(...(M.parts.length ? W.says(M).map(({ title, lines }) => el('div', {}, el('h3', { textContent: title }), ...show(lines))) : [el('p', { textContent: 'Write what needs what. For example: bread needs flour, oven, baker.' })]));
    $('lines').textContent = $('text').value; try { localStorage.setItem(STORE, $('text').value); } catch { /* a page that keeps nothing works as well */ }
  }

  /* ---- what a person wrote is not lost -------------------------------------------------------------- */

  /* An example, a file or an empty page takes the place of the text. What the person had written before stays under "Look at",
     also when the page is closed and opened again. */
  const STORE = 'epimystic-sustain', BEFORE = STORE + '-before', own = (t) => t.trim() && !S.EXAMPLES.some((x) => x[1].trim() === t.trim()); let before = [], safe = true;
  const kept = () => { try { const b = JSON.parse(localStorage.getItem(BEFORE)); return Array.isArray(b) ? b.filter((t) => typeof t === 'string') : []; } catch { return []; } }; before = kept();
  function keep() { for (let k = before.length; k >= 0; k--) try { localStorage.setItem(BEFORE, JSON.stringify(before.slice(0, k))); return (safe = k > 0); } catch { safe = false; } }      // when there is little room, the newest
  function offer() { $('examples').replaceChildren(el('option', { value: '', textContent: 'an example \u2026' }), ...S.EXAMPLES.map(([t], i) => el('option', { value: i, textContent: t })), ...(before.length ? [el('optgroup', { label: 'What you wrote before' }, before.map((t, i) => { const first = t.trim().split('\n')[0]; return el('option', { value: 'before' + i, textContent: first.length > 38 ? first.slice(0, 36) + '\u2026' : first }); }))] : [])); }
  function put(t) { const old = $('text').value, mine = own(old) && old.trim() !== t.trim(); before = [...new Set([...before, ...kept()])].filter((x) => x.trim() !== t.trim() && x.trim() !== old.trim());                    // also what another window has kept
    if (mine) before.unshift(old); before = before.slice(0, 12); keep(); offer(); $('text').value = t; refresh(); if (mine) tell(`What you wrote before is under \u201cLook at\u201d${safe ? '' : ' until you close this page'}.`); }
  const tell = (t, warn) => $('faults').prepend(el('li', { className: warn ? '' : 'ask', textContent: t }));

  let late = 0; $('text').oninput = () => { clearTimeout(late); late = setTimeout(refresh, 350); };
  $('examples').onchange = (e) => { const v = e.target.value; e.target.value = ''; if (v !== '') put(v.startsWith('before') ? before[+v.slice(6)] : S.EXAMPLES[v][1]); };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 500000) return tell(`\u201c${f.name}\u201d is too large for this page. It takes texts of up to 500 KB.`, true);
    const b = new Uint8Array(await f.arrayBuffer()), read = (code, fatal) => new TextDecoder(code, { fatal }).decode(b); let t;
    if (b[0] === 0xff && b[1] === 0xfe) t = read('utf-16le'); else if (b[0] === 0xfe && b[1] === 0xff) t = read('utf-16be'); else try { t = read('utf-8', true); } catch { t = read('windows-1252'); }      // Excel and old programs write in other ways
    if (/\0/.test(t)) return tell(`\u201c${f.name}\u201d is not a plain text. Save it as plain text first, or copy the lines and paste them here.`, true); put(t.replace(/\r\n?/g, '\n'));
  };
  $('save').onclick = () => { const a = el('a', { href: 'data:text/plain;charset=utf-8,' + encodeURIComponent($('text').value.replace(/\n/g, '\r\n')), download: 'sustain.txt' }); document.body.append(a); a.click(); a.remove(); };
  $('empty').onclick = () => { put(''); $('text').focus(); };
  $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; }; document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

  let old = null; try { old = localStorage.getItem(STORE); } catch { /* as above */ } $('text').value = old && old.trim() ? old : S.EXAMPLES[0][1]; offer(); refresh();
  const again = () => { if (matchMedia('print').matches) return; draw(); what(true); }; narrow.addEventListener('change', again); document.fonts.ready.then(again);                       // names need other room in another size of letters
})();
