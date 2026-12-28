/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The stage of Innate. What holds and what falls is decided in innate.js. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), I = Innate, still = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); return e; };
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  const num = (n) => n.toLocaleString('en'), many = (n, one, more) => (n === 1 ? '1 ' + one : num(n) + ' ' + (more || one + 's'));
  const nameOf = (i) => { const s = I.STONES[i]; return `${s.size} ${s.shade} ${s.form} stone`; };

  function stone(i) {
    const s = I.STONES[i], r = s.size === 'large' ? 17 : 9.5, e = svg('svg', { viewBox: '-20 -20 40 40', 'aria-hidden': 'true' }), a = { class: 'stone ' + s.shade };
    e.append(s.form === 'round' ? svg('circle', { ...a, r }) : s.form === 'square' ? svg('rect', { ...a, x: -r * .92, y: -r * .92, width: r * 1.84, height: r * 1.84, rx: 1.2 }) : svg('path', { ...a, d: `M0 ${-r * 1.02} L${r * 1.08} ${r * .84} L${-r * 1.08} ${r * .84} Z` }));
    return e;
  }
  const spoken = (row, at = -1) => row.map((x, i) => (i === at ? 'here: ' : '') + nameOf(x)).join(', ');
  const mini = (row, at = -1) => el('span', { className: 'mini', role: 'img', ariaLabel: spoken(row, at) }, row.map((x, i) => el('span', { className: i === at ? 'is' : '' }, stone(x))));

  /* ---- what is kept: where you are, the rows laid in every world, and which worlds are open --- */

  const STORE = 'epimystic-innate', SIGN = 'abcdefghijkl', nameId = (id) => (id && typeof id === 'object' ? id.code || `${id.word} · ${id.depth}`.toLowerCase() : String(id));
  const written = (s) => s.row.map((x) => SIGN[x]).join('') + (s.said ? '+' : '-');
  /* What was kept may be damaged, or come from another form of the worlds. Only what can be right is taken. */
  const read = (text, stones) => String(text).split(' ').filter((t) => /^[a-l]{1,7}[+-]$/.test(t)).map((t) => [[...t.slice(0, -1)].map((c) => SIGN.indexOf(c)), t.endsWith('+')]).filter(([r]) => r.every((x) => stones.includes(x)));
  const kept = { at: 1, been: [] };
  function recall() { try { const k = JSON.parse(localStorage.getItem(STORE)); if (k && k.at) kept.at = k.at; if (k && k.form === I.FORM && Array.isArray(k.been)) kept.been = k.been.filter((b) => b && b.id); } catch { /* a page that keeps nothing works as well */ } }
  recall();
  function save() {                                                    // read anew before writing: the page may be open twice, and neither may undo what was laid in the other
    recall(); kept.at = W.id; if (seen.length) kept.been = [...kept.been.filter((b) => nameId(b.id) !== nameId(W.id)), { id: W.id, rows: seen.map(written).join(' '), open: known }].slice(-300);
    try { localStorage.setItem(STORE, JSON.stringify({ form: I.FORM, ...kept })); } catch { /* as above */ }
  }

  let W, P, seen, tried, chance, row, caret, known, ready, timer;
  const title = (id) => (typeof id === 'number' ? 'World ' + num(id) : id.code ? 'A world made for you' : 'The world ' + id.word);
  const BEGIN = 'This world has a law that no one will tell you. A row that keeps it will hold, any other will fall. Lay some stones and say what you expect. At first you can only guess.';
  const DEEPER = ['', '', 'From here on stones may be small.', 'From here on there are pointed stones too.', 'From here on a law rules only among some of the stones. The others stand there, and it does not see them.', 'From here on a law is made of two. Both have to be true, or one of them is enough, or the one asks for the other.', 'From here on laws lie within laws. There is no deepest one.'];
  /* said at the door of a world: the beginning until one world is open, and what is new until one of that depth is */
  function door() {
    const open = kept.been.filter((b) => b.open).map((b) => (typeof b.id === 'number' ? I.depthOf(b.id) : Number(b.id.depth) || 0));
    return known ? '' : [open.length ? '' : BEGIN, W.depth > Math.max(1, ...open) ? DEEPER[Math.min(W.depth, 6)] : ''].filter(Boolean).join(' ');
  }

  function enter(id) {
    const w = I.world(id); W = w; P = I.possible(W); seen = []; tried = new Map(); row = []; caret = 0; ready = null; chance = I.luck('page ' + Date.now()); clearTimeout(timer); timer = null;
    const b = kept.been.find((x) => nameId(x.id) === nameId(W.id)); for (const [r, said] of read(b?.rows ?? '', W.stones)) if (!tried.has(r.join())) note(r, said); known = !!(b && b.open === true && seen.length);
    $('worldname').textContent = $('stage').ariaLabel = title(W.id); $('worldname').title = 'Go to another world'; document.title = title(W.id) + ', Epimystic Innate'; $('ask').textContent = known ? 'Show me its law again' : 'I know its law. Ask me';
    tray(); lists(); $('edge').replaceChildren(); dust.begin(P); if (known) opened(); else { show('play'); changed(); fits(); } save();
  }

  function note(r, said) { const holds = W.holds(r), was = P.left, gone = P.see(r, holds), s = { row: r.slice(), holds, said, was, left: P.left, gone, out: P.out }; seen.push(s); tried.set(r.join(), s.row); return s; }

  /* ---- the row ------------------------------------------------------------------------------ */

  function drawRow() {
    const box = $('row'), at = [...box.querySelectorAll('.s')].indexOf(document.activeElement); box.className = ''; box.replaceChildren();
    const gap = (i) => { const g = el('button', { type: 'button', className: 'gap' + (i === caret ? ' here' : ''), tabIndex: -1, ariaLabel: i < row.length ? `Put the next stone before the ${nameOf(row[i])}` : 'Put the next stone at the end' }); g.onclick = () => { caret = i; drawRow(); }; return g; };
    if (!row.length) box.append(el('span', { className: 'empty', textContent: 'Lay a stone.' })); else row.forEach((x, i) => { const b = el('button', { type: 'button', className: 's', title: 'Take it away', ariaLabel: nameOf(x) + ', take it away' }, stone(x)); b.style.setProperty('--lean', (i % 2 ? 11 : -8) + 'deg'); b.onclick = () => { row.splice(i, 1); caret = Math.min(caret > i ? caret - 1 : caret, row.length); changed(); }; box.append(gap(i), b); });
    if (row.length) box.append(gap(row.length)); if (at >= 0) (box.querySelectorAll('.s')[Math.min(at, row.length - 1)] || $('tray').firstChild).focus({ preventScroll: true });
    $('yes').disabled = $('no').disabled = !row.length || tried.has(row.join()); $('clear').disabled = !row.length; document.querySelectorAll('#tray button').forEach((b) => { b.disabled = row.length >= I.LONGEST; });
  }
  function changed() {
    clearTimeout(timer); timer = null; drawRow(); const old = row.length ? seen.find((s) => s.row.join() === row.join()) : null;
    $('says').textContent = old ? `You have laid this row. It ${old.holds ? 'holds' : 'falls'}. Change one stone and see.` : seen.length ? '' : door();
  }
  function lay(x) { if (row.length >= I.LONGEST) return; row.splice(caret, 0, x); caret++; changed(); }
  function put(r) { row = r.slice(); caret = row.length; changed(); }
  function tray() { $('tray').replaceChildren(...W.stones.map((x) => { const b = el('button', { type: 'button', ariaLabel: 'Lay a ' + nameOf(x), title: nameOf(x) }, stone(x)); b.onclick = () => lay(x); return b; })); $('tray').style.maxWidth = W.stones.length > 8 ? '21.6rem' : '15rem'; }

  /* What an answer has done to the laws. One that is out is named: so one learns what a law can be. */
  function told(s) {
    const deep = W.depth > 5, law = s.out && I.say(s.out);
    if (s.gone) return `${many(s.gone, 'law')} ${s.gone === 1 ? 'is' : 'are'} out${law.length > 90 ? '.' : (s.gone === 1 ? ': ' : ', for example: ') + law}`;
    return s.left === 1 ? `The one law ${deep ? 'still counted here' : 'that is left'} says the same.` : `All ${num(s.left)} laws ${deep ? 'still counted here' : 'that are left'} say the same.`;
  }
  function tryIt(said) {
    if (!row.length || tried.has(row.join())) return;
    const s = note(row, said), box = $('row'); lists(s); fits(); dust.now(); save(); $('yes').disabled = $('no').disabled = true;
    box.className = s.holds ? 'held' : 'fell'; box.querySelectorAll('.gap').forEach((g) => g.classList.remove('here'));
    $('says').replaceChildren(el('b', { textContent: s.holds ? 'It holds' : 'It falls' }), (said === s.holds ? ', as you said. ' : '. You did not expect that. ') + told(s));
    edge(s); clearTimeout(timer); timer = setTimeout(() => { timer = null; drawRow(); }, still.matches ? 700 : 1500);
  }
  function edge(s) {
    const e = I.edges(seen).filter((x) => x.holds === s.row || x.falls === s.row).sort((a, b) => (a.kind === 'other' ? 0 : 1) - (b.kind === 'other' ? 0 : 1))[0]; if (!e) { $('edge').replaceChildren(); return; }
    const inH = e.kind === 'other' || e.in === 'holds', inF = e.kind === 'other' || e.in === 'falls';
    $('edge').replaceChildren(el('p', { textContent: 'One stone decides between these two:' }), el('p', { className: 'two' }, el('span', {}, mini(e.holds, inH ? e.at : -1), 'holds'), el('span', {}, mini(e.falls, inF ? e.at : -1), 'falls')));
  }
  function lists(last) {
    for (const [id, h] of [['holds', true], ['falls', false]]) $(id).querySelector('ul').replaceChildren(...seen.filter((s) => s.holds === h).reverse().map((s) => { const b = el('button', { type: 'button', title: 'Lay this row again, to change it' }, mini(s.row), s.said !== s.holds ? el('small', { textContent: 'unexpected' }) : null); b.onclick = () => { if ($('play').hidden) return; put(s.row); }; return el('li', { className: s === last ? 'new' : '' }, b); }));
  }
  function fits() {
    const deep = W.depth > 5, all = num(P.total);
    $('fits').textContent = $('play').hidden && known ? '' : !seen.length ? (deep ? `The dust is ${all} of the laws it could have.` : `The dust is ${all} laws this world could have.`) : P.left === 1 ? (deep ? 'Only one of these laws still fits.' : 'Only one law still fits what you have seen.') : `${num(P.left)} of ${all} still fit what you have seen.`;
  }

  /* ---- the dust: every law that is still possible --------------------------------------------- */

  const dust = (() => {
    const cv = $('dust'), g = cv.getContext('2d'); let p, dots = [], n = 0, frame = 0, size = 1, want = 1, grain = 1, coarse = 1, done = false;
    const colour = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(), go = () => { if (!frame) frame = requestAnimationFrame(step); };
    function begin(possible) { p = possible; n = Math.min(p.total, 1500); done = false; dots = Array.from({ length: n }, (_, i) => { const a = i * 2.399963, r = Math.sqrt((i + .5) / n); return { x: r * Math.cos(a), y: r * Math.sin(a), k: 1, to: 1 }; }); size = .2; now(); grain = coarse; }
    function now() {
      const alive = new Float32Array(n), all = new Float32Array(n); for (let i = 0; i < p.total; i++) { all[i % n]++; if (p.alive[i]) alive[i % n]++; }
      /* where a dot stands for many laws it grows pale as they go; the fewer are left, the larger and clearer is each */
      coarse = Math.max(.9, Math.min(2.6, 34 / Math.sqrt(alive.reduce((s, x) => s + (x > 0), 0) || 1))); const pale = p.left === 1 ? 1 : p.left < n ? .7 : .25; dots.forEach((d, i) => { d.to = done ? 0 : alive[i] ? Math.max(pale, Math.sqrt(alive[i] / all[i])) : 0; }); want = done ? .3 : p.total > 1 ? .3 + .7 * Math.log(Math.max(1, p.left)) / Math.log(p.total) : 1; go();
    }
    function step() {
      frame = 0; const s = Math.round(cv.clientWidth * devicePixelRatio); if (cv.width !== s) cv.width = cv.height = s;
      const c = s / 2, R = c * .94, fast = still.matches ? 1 : .09; let moving = false; size += (want - size) * fast; if (Math.abs(want - size) > .002) moving = true; g.clearRect(0, 0, s, s); g.fillStyle = colour();
      grain += (coarse - grain) * fast; if (Math.abs(coarse - grain) > .02) moving = true; const dot = grain * devicePixelRatio, one = p.left === 1 || done;
      dots.forEach((d) => { d.k += (d.to - d.k) * Math.min(1, fast * 1.3); if (Math.abs(d.to - d.k) > .01) moving = true; if (d.k < .02) return; const last = one && d.to > 0, q = last ? Math.max(0, 1 - (1 - size) * 1.43) * .15 : size; g.globalAlpha = Math.min(1, d.k); g.beginPath(); g.arc(c + d.x * R * q, c + d.y * R * q, last ? dot + (8.4 * devicePixelRatio - dot) * Math.min(1, Math.max(0, 1 - size) / .7) : dot, 0, 7); g.fill(); });
      if (done) { g.globalAlpha = 1; g.beginPath(); g.arc(c, c, Math.max(0, (1 - size) * 14 * devicePixelRatio), 0, 7); g.fill(); }
      g.globalAlpha = 1; if (moving) go();
    }
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => p && go()); addEventListener('resize', () => p && go());
    return { begin, now, finish: () => { done = true; now(); } };
  })();

  /* ---- the world asks ------------------------------------------------------------------------ */

  function ask() {
    if (known) { opened(); $('law').focus({ preventScroll: true }); return; }
    ready = I.asks(W, P, tried, chance);
    $('questions').replaceChildren(...ready.map((q, i) => el('li', {}, mini(q.row), el('span', { className: 'either', role: 'radiogroup', ariaLabel: spoken(q.row) + '. Does this row hold?' }, [['holds', '1'], ['falls', '0']].map(([t, v]) => el('label', {}, el('input', { type: 'radio', name: 'q' + i, value: v, onchange: whole }), el('span', { textContent: t })))))));
    whole(); show('asked'); document.querySelector('#asked h2').focus({ preventScroll: true }); toTop();
  }
  const given = () => ready.map((_, i) => document.querySelector(`input[name=q${i}]:checked`)?.value), whole = () => { $('answer').disabled = given().some((v) => v === undefined); }, toTop = () => scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  function answer() {
    const v = given(), right = ready.filter((q, i) => (v[i] === '1') === q.holds).length; let last; ready.forEach((q, i) => { last = note(q.row, v[i] === '1'); });
    lists(last); if (right === ready.length) { known = true; save(); $('ask').textContent = 'Show me its law again'; opened(); $('law').focus({ preventScroll: true }); return; }
    save(); show('play'); fits(); dust.now(); put([]); $('edge').replaceChildren(); $('says').textContent = `${right} of ${ready.length} were right. The world has laid all six with the others; the unexpected ones have the most to tell.`; $('stage').focus({ preventScroll: true }); toTop();
  }

  /* where the way goes on: the next number, or back to the numbers after a word or a made world */
  function onward() { if (typeof W.id === 'number') return W.id < I.LAST ? W.id + 1 : 1; const b = kept.been.filter((x) => Number.isInteger(x.id)).at(-1); return b ? Math.min(I.LAST, b.id + (b.open ? 1 : 0)) : 1; }
  const lawOf = (w) => (w.depth > 5 ? I.lines(w.law) : [{ deep: 0, text: w.says }]).map((l) => { const d = el('span', { className: 'l', textContent: l.text }); d.style.paddingLeft = l.deep * 1.4 + 'em'; return d; });
  function opened() {
    show('open'); fits(); dust.finish(); const deep = W.depth > 5, others = P.left - 1;
    $('opensays').textContent = `${title(W.id)} is open. This is its law:`; $('law').className = deep ? 'deep' : ''; $('law').replaceChildren(...lawOf(W));
    const also = others ? I.say(P.lawAt(P.some(9, chance).find((i) => i !== P.own))) : '', aside = I.aside(W.law);
    $('same').textContent = (aside ? aside + ' ' : '') + (deep ? 'More laws are possible here than were counted, and another one may fit all these rows too. Six right answers are good evidence, not proof.' : others ? `${others === 1 ? 'One other law still fits' : num(others) + ' other laws still fit'} all these rows${also.length > 90 ? '.' : (others === 1 ? ': ' : ', for example: ') + also} Six right answers are good evidence, not proof.` : 'No other law that such a world could have fits all these rows. Your own words for it may be different. If they are right for every possible row, they say the same law.');
    path(); $('next').textContent = (typeof W.id === 'number' ? 'World ' : 'Back to world ') + num(onward()); toTop();
  }
  /* The way you searched, seen as one whole. */
  function path() {
    const n = seen.length, X = 430, Y = 92, at = (i) => (n ? 6 + (X - 12) * i / n : 6), y = (l) => 8 + (Y - 16) * (1 - Math.log(l) / Math.log(Math.max(2, P.total))), pic = svg('svg', { viewBox: `0 0 ${X} ${Y + 22}`, role: 'img', 'aria-label': `How many laws were still possible after each row: ${[P.total, ...seen.map((s) => s.left)].join(', ')}` });
    let d = `M${at(0)} ${y(P.total)}`; seen.forEach((s, i) => { d += ` L${at(i + 1)} ${y(s.left)}`; }); pic.append(svg('path', { d, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.2 }));
    seen.forEach((s, i) => pic.append(svg('circle', { cx: at(i + 1), cy: y(s.left), r: 3.2, fill: s.said !== s.holds ? 'var(--field)' : 'var(--ink)', stroke: 'var(--ink)', 'stroke-width': 1.2 })));
    pic.append(svg('text', { x: 0, y: Y + 18 }, `${num(P.total)} laws`), svg('text', { x: X, y: Y + 18, 'text-anchor': 'end' }, `${num(P.left)} left after ${many(n, 'row')}`));
    const best = seen.slice().sort((a, b) => a.left / a.was - b.left / b.was)[0], off = seen.filter((s) => s.said !== s.holds).length;
    $('path').replaceChildren(pic, el('p', { textContent: off ? `${many(off, 'row')} went against what you expected (open ${off === 1 ? 'dot' : 'dots'}).` : 'Nothing went against what you expected.' }), el('p', { className: 'told' }, 'This one told you most:', mini(best.row), best.holds ? 'holds' : 'falls'));
  }

  function show(what) { for (const id of ['play', 'asked', 'open']) $(id).hidden = id !== what; }

  /* ---- hands and keys -------------------------------------------------------------------------- */

  $('yes').onclick = () => tryIt(true); $('no').onclick = () => tryIt(false); $('ask').onclick = ask; $('answer').onclick = answer; $('notyet').onclick = () => { show('play'); $('stage').focus({ preventScroll: true }); }; $('clear').onclick = () => put([]);
  $('tell').onclick = () => {
    const most = P.left > 1 ? I.telling(W, P, tried, chance) : null, turn = most ? null : I.turning(W, tried, chance); if (!most && !turn) { $('says').textContent = 'No row can tell you more. You have seen enough to know its law.'; return; }
    const hold = most ? P.splits(most, P.some(P.total, chance)) : 0, go = (n, what = '') => `${num(n)}${what} ${n === 1 ? 'goes' : 'go'}`;          // if it holds, those go that say it falls
    put(most || turn); $('says').textContent = most ? `If this row holds, ${go(P.left - hold, W.depth > 5 ? ' of the laws still counted here' : P.left - hold === 1 ? ' law' : ' laws')}. If it falls, ${go(hold)}.` : 'No row can take away more laws. But this one differs by a single stone from one that you have laid, and that stone may show you the law.';
  };
  $('stay').onclick = () => { show('play'); fits(); dust.begin(P); changed(); $('stage').focus({ preventScroll: true }); };
  $('next').onclick = () => { enter(onward()); $('stage').focus({ preventScroll: true }); toTop(); };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || $('play').hidden) return;
    if (e.key === 'ArrowLeft' && caret > 0) { caret--; drawRow(); } else if (e.key === 'ArrowRight' && caret < row.length) { caret++; drawRow(); } else if (e.key === 'Backspace' && caret > 0) { row.splice(--caret, 1); changed(); e.preventDefault(); } else if (e.key === 'Delete' && row.length) put([]); else if (e.key === 'h' || e.key === 'H') tryIt(true); else if (e.key === 'f' || e.key === 'F') tryIt(false);
  });
  const go = (id) => { try { enter(id); $('worlds').close(); $('stage').focus({ preventScroll: true }); toTop(); } catch (e) { $('worldnote').textContent = e.message; } };
  $('worldname').onclick = () => { recall(); $('number').value = typeof W.id === 'number' ? W.id : ''; $('worldnote').textContent = ''; $('been').hidden = !kept.been.length; $('been').open = false; $('worlds').showModal(); }; for (const id of ['about', 'limits']) $('open' + id).onclick = () => $(id).showModal();
  $('bynumber').onsubmit = (e) => { e.preventDefault(); go(Math.floor(Number($('number').value))); }; $('byword').onsubmit = (e) => { e.preventDefault(); go({ word: $('word').value, depth: Number($('depth').value) || 2 }); }; $('bycode').onsubmit = (e) => { e.preventDefault(); go({ code: $('code').value }); };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  /* the worlds entered so far, the last one first: what is open with its law, what is not with the rows that wait there */
  $('been').ontoggle = () => {
    if (!$('been').open) return; $('been').querySelector('ul').replaceChildren(...kept.been.slice(-60).reverse().map((b) => { let w; try { w = I.world(b.id); } catch { return null; } const n = read(b.rows, w.stones).length;
      const e = el('button', { type: 'button' }, title(w.id) + (typeof w.id === 'object' ? w.id.code ? ', ' + w.id.code : ', depth ' + w.id.depth : ''), b.open === true ? lawOf(w) : el('span', { className: 'l', textContent: `Not open yet. ${n === 1 ? '1 row waits' : num(n) + ' rows wait'} there.` })); e.onclick = () => go(b.id); return el('li', {}, e); }).filter(Boolean));
  };
  /* the small laws are only needed here once someone makes a world */
  let laws = null; $('makeit').closest('details').ontoggle = () => { if (laws) return; laws = I.smallLaws(); for (const id of ['one', 'two']) $(id).replaceChildren(...laws.map((l, i) => el('option', { value: i, textContent: I.say(l) })).sort((a, b) => a.textContent.localeCompare(b.textContent))); };
  const unmade = () => { $('made').textContent = $('madenote').textContent = ''; }; $('one').onchange = $('two').onchange = unmade; $('how').onchange = () => { $('twolabel').hidden = !$('how').value; unmade(); };
  $('makeit').onclick = () => { unmade(); try { const code = I.makeCode(laws[$('one').value], $('how').value || null, laws[$('two').value]); $('made').textContent = code; $('madenote').textContent = /^http/.test(location.protocol) ? `Send this code, or this address: ${location.href.split('#')[0]}#${code}` : 'Send them this code. They write it into the line above.'; } catch (e) { $('madenote').textContent = e.message; } };

  /* a world can stand in the address: innate.html#7, innate.html#innate-xxxxxxx */
  function named() { const m = /^#(?:(\d{1,12})|(innate-[a-z0-9]{7}))$/i.exec(location.hash); if (m) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays as it is */ } return m && (m[1] ? Number(m[1]) : { code: m[2] }); }
  addEventListener('hashchange', () => { const id = named(); if (id) try { enter(id); } catch { /* stay where you are */ } });
  for (const id of [named(), kept.at, 1]) if (id) try { enter(id); break; } catch { /* then the next */ }
})();
