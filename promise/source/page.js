/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Promise. All sums are made in promise.js; here they are shown and put into sentences. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), P = Promised;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false && k !== '')); return e; };
  const p = (...kids) => el('p', {}, ...kids), button = (text, onclick, more) => el('button', { type: 'button', textContent: text, onclick, className: 'quiet', ...more });
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  const list = (names, most = 6) => (names.length < 2 ? names.join('') : names.length > most ? `${names.slice(0, most - 1).join(', ')} and ${names.length - most + 1} others` : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)), cap = (s) => s[0].toUpperCase() + s.slice(1);

  /* ---- what is kept on this device ----------------------------------------------------------
     S is what is on the page. While the example is shown, own holds the life of the person, and nothing is written.
     last is what this window has read or written last: when something else stands there, another window has written it. */

  const STORE = 'epimystic-promise', BEFORE = STORE + '-before', UNREAD = STORE + '-unread', NEW = () => ({ v: 1, week: [6, 6, 6, 6, 6, 0, 0], days: [], today: null, promises: [], real: false, money: { unit: '', hand: '', out: [], come: [] } });
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
  let S = NEW(), own = null, last = null, saved = null, full = false, holds = put(STORE + '-try', '1') && put(STORE + '-try', null);
  function load() {
    const t = get(STORE); if (t === null || t === last) return false; last = t; let x; try { x = P.read(JSON.parse(t)); } catch { const u = get(UNREAD) || ''; full = !u.includes(t) && !put(UNREAD, u + t + '\n'); x = NEW(); }      // what cannot be read is put aside, never written over
    if (own) own = x; else S = x; return true;
  }
  const keep = () => { if (own) return; const t = JSON.stringify(S); if (t === last) return; holds = !full && put(STORE, t); if (holds) last = t; };
  const act = (f) => { load(); f(); keep(); refresh(); };              // whatever a person does: first what another window wrote, then this
  const T = () => { const d = new Date(); return P.dayOf(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
  const newId = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

  /* ---- words for days, hours and sums --------------------------------------------------------- */

  const dayWord = (d, long) => { const t = T(); if (d === t) return 'today'; if (d === t + 1) return 'tomorrow'; const date = new Date(d * 86400000), far = Math.abs(d - t) > 300; return date.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', ...(far ? { year: 'numeric' } : {}) }).replace(',', ''); };
  const on = (d) => (d === T() || d === T() + 1 ? dayWord(d) : 'on ' + dayWord(d, true));
  const hours = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return !m ? 'no time' : (h ? h + '\u00a0h' : '') + (h && r ? '\u00a0' : '') + (r ? r + '\u00a0min' : ''); }, are = (m) => (m === 60 ? 'is' : 'are');
  const field = (m) => (m % 15 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : String(m / 60));       // as it stands in a field
  const number = (c) => (c / 100).toLocaleString(/^(₹|rs|inr)/i.test(S.money.unit) ? 'en-IN' : undefined, { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });       // rupees as in India, everything else as the reader's own browser writes numbers
  const sum = (c) => { const u = S.money.unit, word = /^\p{L}/u.test(u); return (word ? '' : u) + number(c) + (word ? '\u00a0' + u : ''); };
  const mark = (s) => (/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(s) ? '\u2068' + s + '\u2069' : s);       // a name written from right to left stays whole within a sentence

  /* ---- from what is written to what is counted ------------------------------------------------- */

  const night = () => { const d = new Date(); return Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 9e5) * 15; };      // minutes until midnight, in whole quarters
  const life = () => { const t = T(), days = Object.fromEntries(S.days.filter((d) => P.dayOf(d.day) !== null).map((d) => [P.dayOf(d.day), Math.round(d.hours * 60)])), L = { today: t, week: S.week.map((h) => Math.round(h * 60)), days }; days[t] = Math.min(night(), S.today && P.dayOf(S.today.day) === t ? Math.round(S.today.hours * 60) : P.can(L, t)); return L; };
  const measured = () => P.measure(S.promises.filter((x) => x.state === 'kept').map((x) => ({ thought: x.thought, took: x.took }))), differs = (m) => m.times && Math.abs(m.times - 1) >= .08;
  const factor = () => { const m = measured(); return S.real && differs(m) ? m.times : 1; };
  const open = () => S.promises.filter((x) => x.state === 'open' || x.state === 'given'), work = (f = factor()) => S.promises.filter((x) => x.state === 'open').map((x) => ({ id: x.id, left: counted(x.left, f), from: P.dayOf(x.from) ?? undefined, by: P.dayOf(x.by), of: x.of }));
  const counted = (m, f) => (f === 1 || !m ? m : Math.max(15, Math.round((m * f) / 15) * 15));      // an estimate of an estimate: no finer than a quarter of an hour
  const of = (id) => S.promises.find((x) => x.id === id), name = (id) => { const x = of(id); return mark(x.what) + (x.to && open().some((y) => y !== x && y.what === x.what) ? ' to ' + mark(x.to) : ''); };       // two invoices are told apart by whom they are for
  let N = null;                                                        // everything that is counted, once for each change
  function count() { const L = life(), W = work(), plan = P.plan(L, W); return { L, W, ...plan, past: W.filter((x) => x.by < L.today), b: P.breaks(L, plan.now), lead: P.leads(L, plan.all).filter((x) => W.some((y) => y.id === x.id)) }; }

  function refresh() {
    const at = document.activeElement, home = at && at.closest('section'); N = count(); shown = clock(); week(); answer(); chart(); promises(); money(); mirror(); honest(); note();
    if (at && at.id && !at.isConnected) back(at.id, home && home.isConnected ? home : null);
  }
  const back = (id, home) => ($(id) || (home && home.querySelector('button')) || $('add')).focus({ preventScroll: true });      // what had the keyboard was drawn anew: give it back

  /* ---- can all of it be kept? ----------------------------------------------------------------- */

  function answer() {
    const { L, W, now, all, again, past, b } = N, out = [], say = (...kids) => { out.push(p(...kids)); }, head = (text) => out.push(el('h2', { textContent: text })), one = W.length === 1;
    if (!S.promises.length) { head('Nothing is promised yet.'); say('Write down what you have promised, with the hours it still takes and the day it is due. Then you see whether all of it can be kept.'); }
    else if (!W.length) { head('Nothing has to be done.'); say(open().length ? 'What is done waits for the others to see it.' : 'Everything you promised has come to its end. The days are yours.'); }
    else {
      head(!b && !past.length ? (one ? 'It can be kept.' : 'All of it can be kept.') : one ? 'It cannot be kept by its day.' : 'Not all of it can be kept.'); const hopeless = P.honest(L, [], 1) === null;
      if (past.length) { const alone = past.length === 1; say(`${cap(list(past.map((x) => name(x.id))))} ${alone ? 'was due ' + on(past[0].by) : 'are past their day'}.${!b && past.length < W.length ? ' All the rest can be kept.' : ''}`); if (!hopeless) { say(alone ? 'The earliest honest day for it:' : 'The earliest honest days for them, all together:'); out.push(moves(again.map((x) => ({ id: x.id, to: x.by })))); } }
      if (b) {
        const short = P.lay(L, now).short, m = P.mends(L, now); say(`${past.length ? 'And ' + on(b.day) : cap(on(b.day))}, ${hours(b.minutes)} ${are(b.minutes)} lacking.${short > b.minutes ? ` In all, ${hours(short)} are lacking.` : ''} ${b.tangled.length > 1 ? `${cap(list(b.tangled.map(name)))} stand in each other’s way.` : `${cap(name(b.tangled[0]))} takes more than there is ${b.day === L.today ? 'left of today' : 'until then'}.`}`);
        if (!hopeless && m.one.length) { say(one ? 'It could be kept by this day:' : 'All the rest can be kept if one of these moves, or is released:'); out.push(moves(m.one)); }
        else if (!hopeless && m.few.length) { say('No single promise mends it. These together would:'); out.push(el('ul', {}, m.few.map((set, k) => el('li', {}, set.flatMap((x, i) => [i ? (i === set.length - 1 ? ' and ' : ', ') : '', move(x, k)]))))); }
        else if (!hopeless) say('More than three promises would have to move. Speak with the people you made them to, and begin with the one who can wait.');
      }
      if (hopeless) say('There are no hours on any day yet. Write them under “My hours”.');
      else if ((past.length || b) && [...past.map((x) => x.id), ...(b ? b.tangled : [])].some((id) => of(id).to)) say(past.length ? 'Say it to them now, with the new day.' : b.day === L.today ? 'Say it to them today.' : 'Say it to them before the day comes.');
      const t = P.least(L, all), bad = b || past.length;
      if (t.minutes) {
        const some = t.parts.slice(0, t.parts.length > 4 ? 3 : 4), more = t.parts.slice(some.length), parts = t.parts.length === 1 ? 'for ' + name(t.parts[0].id) : list([...some.map((x) => `${hours(x.minutes)} for ${name(x.id)}`), ...(more.length ? [`${hours(more.reduce((s, x) => s + x.minutes, 0))} for ${more.length} others`] : [])]);
        say(`${past.length ? `With ${past.length === 1 ? 'this day' : 'these days'}, today` : 'Today'} at least ${hours(t.minutes)}${t.only ? (t.parts.length === 1 ? ' ' : ': ') : ', for example '}${parts}.`);
      } else if (all.some((x) => x.left > 0) && !hopeless) {
        const r = P.rest(L, all), until = dayWord(L.today + r, true); say('Nothing has to be done today. ' + (bad ? (r > 1 ? `Resting until ${until} would not make it worse.` : 'A day of rest would not make it worse.') : r > 1 ? `You could rest until ${until} and still keep everything, if nothing takes longer than you wrote.` : 'You may rest.'));
      } else if (!bad) say('No work is left. What is open only has to be handed over.');
      const m = measured(); if (!S.real && differs(m) && m.times > 1 && !bad && !P.keeps(L, work(m.times))) say(`But things take you ${m.times.toFixed(1)} times as long as you think. Counted like that, not all of it can be kept. `, button('Count with that from now on', () => act(() => { S.real = true; }), { id: 'count' }));
    }
    const box = $('answer'); if (el('div', {}, ...out.map((x) => x.cloneNode(true))).innerHTML !== box.innerHTML) box.replaceChildren(...out);      // what has not changed is not read out again
  }
  /* a promise and the day it could move to. A part cannot move behind the day of its whole: then the whole has to move with it */
  const tooEarly = (id, day) => { const out = []; for (let o = of(id), n = 0; o && n < 99; o = of(o.of), n++) if (o.state === 'open' && P.dayOf(o.by) >= T() && P.dayOf(o.by) < day) out.unshift(o); return out; };       // the wholes, from this one up, that would be over before that day
  function move({ id, to }, k = '') {
    const chain = [...(to === null ? [] : tooEarly(of(id).of, to).map((o) => o.id)), id]; return button(`${name(chain[0])}${chain.length > 1 ? ' with ' + list(chain.slice(1).map(name)) : ''}${to === null ? ', for which there is no day' : ', to ' + dayWord(to)}`, () => edit(chain[0], to), { className: 'link', id: `move${k}-${id}` });
  }
  const moves = (items) => { const li = (x) => el('li', {}, move(x)), five = el('ul', {}, items.slice(0, 5).map(li)); return items.length > 5 ? el('div', {}, five, el('details', {}, el('summary', { textContent: `${items.length - 5} more` }), el('ul', {}, items.slice(5).map(li)))) : five; };

  /* ---- what I can do and what I have promised by each day ---------------------------------------- */

  function chart() {
    const { L, W, b } = N, w = W.filter((x) => x.left > 0), figure = $('chart'), t = L.today, at = (x) => Math.max(x.by, t); if (!w.length) { figure.replaceChildren(); return; }
    /* up to the last promise of the next months, but never without the day on which it breaks and never without any promise */
    const dues = w.map(at), near = dues.filter((d) => d <= t + 150), end = Math.max(b ? b.day : t, near.length ? Math.max(...near) : Math.min(...dues)), last = Math.max(t + 13, end + Math.max(3, Math.round((end - t) * .27))), n = last - t + 1, canBy = [], saidBy = []; let c = 0;
    for (let d = t; d <= last; d++) { c += P.can(L, d); canBy.push(c); saidBy.push(w.reduce((s, x) => (at(x) <= d ? s + x.left : s), 0)); }
    const top = Math.max(60, ...canBy, ...saidBy) / 60; let step = 1; for (let k = 0; top / step > 5; k++) step *= [2, 2.5, 2][k % 3]; const high = Math.ceil(top / step) * step;
    const W0 = Math.max(300, $('answer').clientWidth || 720), H = 250, l = 14 + 7 * String(high).length, r = 2, up = 14, low = 30, X = (i) => l + (W0 - l - r) * i / n, Y = (m) => up + (H - up - low) * (1 - m / 60 / high);
    const pic = svg('svg', { viewBox: `0 0 ${W0} ${H}`, role: 'img', 'aria-label': 'Hours I can do by each day, and hours I have promised by each day. The sentences above say what follows from it.' });
    for (let h = 0; h <= high; h += step) pic.append(svg('line', { class: 'grid', x1: l, x2: W0 - r, y1: Y(h * 60), y2: Y(h * 60) }), svg('text', { x: l - 7, y: Y(h * 60) + 4, 'text-anchor': 'end' }, String(h)));
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W0 - l) / 84)))), date = n > 300 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }; for (let i = 0; i < n; i += every) if (i === 0 || X(i) < W0 - 48) pic.append(svg('text', { x: Math.max(l + 14, X(i + .5)), y: H - 9, 'text-anchor': 'middle' }, i ? new Date((t + i) * 86400000).toLocaleDateString('en-GB', { timeZone: 'UTC', ...date }) : 'today'));
    let can = `M${X(0)} ${Y(0)}`, said = can, over = ''; canBy.forEach((m, i) => { can += ` L${X(i + 1)} ${Y(m)}`; }); saidBy.forEach((m, i) => { if (m !== (saidBy[i - 1] || 0)) said += ` H${X(i + 1)} V${Y(m)}`; }); said += ` H${X(n)}`;
    saidBy.forEach((m, i) => { if (m > canBy[i]) over += `M${X(i + 1)} ${Y(canBy[i])} L${X(Math.min(n, i + 2))} ${Y(canBy[Math.min(n - 1, i + 1)])} V${Y(m)} H${X(i + 1)} Z`; });
    pic.append(svg('path', { class: 'over', d: over }), svg('path', { class: 'can', d: can }), svg('path', { class: 'said', d: said })); if (b && saidBy[b.day - t] > canBy[b.day - t]) { const i = b.day - t; pic.append(svg('line', { class: 'lack', x1: X(i + 1), x2: X(i + 1), y1: Y(saidBy[i]), y2: Y(canBy[i]) })); }
    [...new Set(dues)].filter((d) => d <= last).forEach((d) => pic.append(svg('circle', { class: 'due', cx: X(d - t + 1), cy: Y(saidBy[d - t]), r: 5.5 })));
    /* each name stands at the end of its line, at the nearest place where nothing runs through it */
    const yc = Y(canBy[n - 1]), ys = Y(saidBy[n - 1]), taken = [];
    const label = (y, below, text, more) => {
      const left = W0 - r - 6.5 * text.length, ways = Array.from({ length: 13 }, (_, k) => [-9 - 4 * k, 19 + 4 * k]).flatMap(([a, z]) => (below ? [z, a] : [a, z])); let best = { hits: Infinity };
      for (const v of ways.map((o) => y + o)) {
        const runs = (p, q) => Math.max(p, q) >= v - 12 && Math.min(p, q) <= v + 5; let hits = v < up + 8 || v > H - low - 5 ? 999 : taken.some((u) => Math.abs(u - v) < 17) ? 99 : 0;
        for (let i = 0; i < n; i++) if (X(i + 1) >= left) { const s0 = Y(i ? saidBy[i - 1] : 0), s1 = Y(saidBy[i]); hits += runs(Y(i ? canBy[i - 1] : 0), Y(canBy[i])) + runs(s0, s0) + (s0 !== s1 && runs(s0, s1)); }
        if (hits < best.hits) best = { hits, v };
      }
      taken.push(best.v); pic.append(svg('text', { x: W0 - r, y: best.v, 'text-anchor': 'end', ...more }, text));
    };
    label(yc, yc > ys, 'what I can do'); label(ys, ys >= yc, 'what I have promised', { class: 'ink' });
    const cross = svg('line', { class: 'cross', y1: up, y2: H - low, visibility: 'hidden' }), tip = el('div', { className: 'tip', hidden: true }), none = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); }; pic.append(cross);
    const show = (e) => { const q = pic.getBoundingClientRect(), i = Math.floor(((e.clientX - q.left) / q.width * W0 - l) / (W0 - l - r) * n); if (i < 0 || i >= n) return none(); const x = X(i + 1), due = w.filter((y) => at(y) === t + i), room = canBy[i] - saidBy[i]; cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible'); tip.replaceChildren(el('b', { textContent: cap(dayWord(t + i, true)) }), `${saidBy[i] ? hours(saidBy[i]) : 'nothing'} promised by then, ${hours(canBy[i])} possible` + (room < 0 ? `, ${hours(-room)} lacking` : ''), ...(due.length ? [el('br'), 'due: ' + list(due.map((y) => name(y.id)))] : [])); tip.hidden = false; const px = x / W0 * q.width; tip.style.left = (px > q.width * .6 ? Math.max(0, px - tip.offsetWidth - 12) : px + 12) + 'px'; tip.style.top = '8px'; };
    pic.addEventListener('pointermove', show); pic.addEventListener('pointerdown', show); pic.addEventListener('pointerleave', none);
    /* the picture adds up from today. What is past its day, and what cannot be begun yet, it cannot show as it is, and says so */
    const past = N.past.length, later = w.some((x) => x.from > t);
    figure.replaceChildren(pic, tip, el('figcaption', { className: 'soft small', textContent: `Hours, added up from today. ${past || later ? 'The steps have to stay below the line.' : 'As long as the steps stay below the line, everything can be kept.'}${w.some((x) => x.by < t) ? ' What is past its day stands at today.' : ''}${later ? ' Some of it cannot be begun yet: the picture does not show that, the sentences above count it.' : ''}${dues.some((d) => d > last) ? ' Later promises are not in the picture.' : ''}` }));
  }

  /* ---- the promises --------------------------------------------------------------------------- */

  function promises() {
    const { L, b, lead } = N, f = factor(), slack = new Map(lead.map((x) => [x.id, x])), mine = open(), tops = mine.filter((x) => !x.of || !mine.some((y) => y.id === x.of)), first = (a, b) => (a.by < b.by ? -1 : a.by > b.by ? 1 : 0), stuck = new Set(b ? b.tangled : []);
    const row = (x) => {
      const by = P.dayOf(x.by), s = slack.get(x.id), late = by < L.today && x.state === 'open', bits = [], say = (text, className = '') => { bits.push(el('span', { textContent: text, className })); }, press = (text, key, go) => bits.push(button(text, go, { id: `${key}-${x.id}`, ariaLabel: `${text}: ${x.what}` })), o = of(x.of);
      if (x.state === 'given') { say(`done. Has ${x.to ? mark(x.to) : 'the other one'} seen it?`); press('Yes, it is kept', 'kept', () => act(() => { const y = of(x.id); if (y) Object.assign(y, { state: 'kept', ended: P.isoOf(T()) }); })); press('More is to be done', 'more', () => edit(x.id)); }
      else {
        say(x.left ? `${hours(x.left)} left${f !== 1 ? `, counted as ${hours(counted(x.left, f))}` : ''}` : partsOpen(x).length ? 'no work of its own left' : 'no work left'); if (P.dayOf(x.from) > L.today) say('not before ' + dayWord(P.dayOf(x.from)));
        if (s && !late && !stuck.has(x.id)) say(s.slack >= 15 ? `could take ${hours(s.slack - s.slack % 15)} more` : 'must not take longer'); if (s && !late) { if (!s.wait) say('cannot wait'); else if (s === lead[0] && lead.length > 1 && lead[1].wait > s.wait) say('can wait the least'); }
        if (x.moved) say(x.moved === 1 ? 'moved once' : `moved ${x.moved} times`); if (o && by > P.dayOf(o.by)) say('due after the whole it belongs to', 'warn'); press('Done', 'done', () => done(x.id)); press('Change', 'change', () => edit(x.id)); press('Cannot be kept', 'letgo', () => letGo(x.id));
      }
      return el('div', { className: 'one' + (o && mine.includes(o) ? ' part' : '') + (lead[0] && lead[0].id === x.id ? ' lead' : '') + (late ? ' late' : '') + (x.state === 'given' ? ' given' : '') }, el('div', { className: 'in' }, el('i'), el('div', { className: 'name' }, mark(x.what), x.to ? el('span', { textContent: ', to ' + mark(x.to) }) : null), el('div', { className: 'due', textContent: late ? 'was due ' + dayWord(by) : x.state === 'given' ? '' : 'by ' + dayWord(by) }), el('div', { className: 'more' }, bits)), mine.filter((y) => y.of === x.id).sort(first).map(row));
    };
    $('list').replaceChildren(...(tops.length ? tops.sort(first).map((x) => el('li', {}, row(x))) : [el('li', { className: 'none', textContent: 'Nothing is open.' })]));
  }

  function form(id, fill, check, other) {                              // a dialog that stays open until what is in it makes sense
    const d = $(id), f = d.querySelector('form'), warn = f.querySelector('.warn'), from = document.activeElement && document.activeElement.id; warn.textContent = ''; fill(f);
    f.onsubmit = (e) => { e.preventDefault(); try { load(); check(f); } catch (err) { warn.textContent = err.message; return; } d.close(); keep(); refresh(); }; d.onclose = () => { const at = document.activeElement; if (from && (at === document.body || d.contains(at))) back($(from) ? from : other); }; d.showModal();
  }
  const living = (id) => { const x = of(id); if (!x || (x.state !== 'open' && x.state !== 'given')) throw new Error('This promise has ended in another window.'); return x; };
  const LONG = 10000 * 60, YEARS = 366 * 30;
  function edit(id, to, minutes) {
    form('edit', (f) => {
      const x = id && of(id), e = f.elements; $('edittitle').textContent = !x ? 'A new promise' : x.state === 'given' ? 'What is still to be done' : 'Change this promise'; e.what.value = x ? x.what : ''; e.to.value = x ? x.to || '' : ''; e.hours.value = x && x.state === 'open' ? field(x.left) : minutes ? field(minutes) : ''; e.by.value = to != null ? P.isoOf(to) : x ? x.by : ''; e.from.value = x ? x.from || '' : '';
      const below = (y) => { for (let o = y; o; o = of(o.of)) if (x && o.id === x.id) return true; return false; }; e.of.replaceChildren(el('option', { value: '', textContent: 'nothing larger' }), ...open().filter((y) => y.state === 'open' && !below(y)).map((y) => el('option', { value: y.id, textContent: y.what }))); e.of.value = x && x.of && [...e.of.options].some((o) => o.value === x.of) ? x.of : ''; f.querySelector('details').open = !!(e.from.value || e.of.value);
    }, (f) => {
      const x = id && living(id), e = f.elements, h = P.readHours(e.hours.value), by = P.dayOf(e.by.value), from = e.from.value ? P.dayOf(e.from.value) : null, no = (why) => { throw new Error(why); }, t = T(), what = e.what.value.trim(), whole = tooEarly(e.of.value, by)[0], part = x && open().find((y) => y.of === x.id && y.state === 'open' && P.dayOf(y.by) > by);
      if (!what) no('What do you promise?'); if (h === null) no('How many hours does it still take? For example 6 or 1.5 or 1:30.'); if (h > LONG) no('That is more than five years of work. Write it as several promises.'); if (by === null) no('By which day?'); if (Math.abs(by - t) > YEARS) no('That is more than thirty years away. Is the year right?'); if (from !== null && from > by) no('It would have to be done before it can be begun.');
      /* a whole is not over before its parts are, so it cannot be due before them */
      if (whole) no(`It is a part of “${whole.what}”, and that is due ${on(P.dayOf(whole.by))}.`); if (part && by >= t) no(`“${part.what}” is a part of it and is due later, ${on(P.dayOf(part.by))}.`);
      const data = { what, to: e.to.value.trim(), left: h, by: P.isoOf(by), from: from === null ? null : P.isoOf(from), of: e.of.value || null }; if (!x) { S.promises.push({ id: newId(), state: 'open', thought: h, made: P.isoOf(t), ...data }); $('newhours').value = ''; return; }
      /* on the day it was written down, another day is a slip put right and not a promise that moved. What was thought at first stays: the hours that are left become fewer by working */
      if (data.by > x.by && x.made !== P.isoOf(t)) { x.moved = (x.moved || 0) + 1; (x.was ||= []).push(x.by); } if (!x.thought) x.thought = h; Object.assign(x, data, { state: 'open', took: null, ended: null });
    });
  }
  const partsOpen = (x) => S.promises.filter((y) => y.of === x.id && (y.state === 'open' || y.state === 'given'));
  const check = (text, props) => el('label', { className: 'check' }, el('input', { type: 'checkbox', ...props }), text);
  function done(id) {
    const x = of(id), parts = partsOpen(x); form('end', () => { $('endtitle').textContent = x.what; $('endyes').textContent = parts.length ? 'Close' : 'It is done'; $('endbody').replaceChildren(...(parts.length ? [p(`It is not over yet. ${cap(list(parts.map((y) => mark(y.what))))} ${parts.length === 1 ? 'belongs' : 'belong'} to it and ${parts.length === 1 ? 'is' : 'are'} still open.`)] : [el('div', { className: 'pair' }, el('label', {}, 'How many hours did it take in all?', el('input', { name: 'took', inputMode: 'decimal', autocomplete: 'off' })), el('label', {}, 'And how many did you think at first?', el('input', { name: 'thought', inputMode: 'decimal', autocomplete: 'off', value: field(x.thought) }))), x.to && check(`${cap(mark(x.to))} has it and has seen it.`, { name: 'seen' }), x.to && p('A promise is kept when it has arrived, not when it was sent.')].filter(Boolean))); },
      (f) => { if (parts.length) return; const x = living(id), v = f.elements.took.value.trim(), took = v ? P.readHours(v) : null, thought = P.readHours(f.elements.thought.value || '0'); if ((v && took === null) || thought === null) throw new Error('How many hours? For example 6 or 1.5 or 1:30. You may leave it empty.'); Object.assign(x, { took, thought, left: 0, state: !x.to || f.elements.seen.checked ? 'kept' : 'given', ended: P.isoOf(T()) }); });
  }
  const choose = (value, text) => check(text, { type: 'radio', name: 'how', value, required: true });
  function letGo(id) {
    const x = of(id); form('end', () => { $('endtitle').textContent = x.what; $('endyes').textContent = 'So it is'; $('endbody').replaceChildren(p('What happens with it?'), choose('released', x.to ? `${cap(mark(x.to))} knows and has let me off.` : 'I let it go. It is no longer needed.'), choose('broken', 'I did not keep it.'), p(`${partsOpen(x).length ? 'What belongs to it stays open, each as a promise of its own. ' : ''}If there is another day for it, choose “Change” instead. This cannot be taken back; you can only promise anew.`)); },
      (f) => { const x = living(id); x.state = f.elements.how.value; x.ended = P.isoOf(T()); for (const y of S.promises) if (y.of === x.id && y.state === 'open') y.of = null; });
  }

  /* ---- before you promise ----------------------------------------------------------------------- */

  function honest() {
    const v = $('newhours').value.trim(), m = P.readHours(v), says = $('honest'), b = $('promiseit'), f = factor(); says.classList.toggle('said', !!m); b.hidden = true; if (!m) { says.textContent = v && m === null ? 'How many hours? For example 6 or 1.5 or 1:30.' : 'Say how long it takes, and see the earliest day you can honestly name.'; return; }
    const { L, all, past } = N, need = counted(m, f), d = P.honest(L, all, need); if (d === null) { says.textContent = 'With these hours there is no such day in the next five years.'; return; }
    const alone = P.honest(L, [], need); says.replaceChildren('The earliest honest day is ', el('b', { textContent: dayWord(d, true) }), '.' + (d > alone ? ` Without your other promises it would be ${dayWord(alone, true)}.` : '') + (N.b || past.length ? ' What cannot be kept in time is counted too, because it still has to be done.' : '') + (f !== 1 ? ` Counted as ${hours(need)}, because things take you ${f.toFixed(1)} times as long as you think.` : '')); b.hidden = false; b.onclick = () => edit(null, d, m);
  }

  /* ---- hours of the week ------------------------------------------------------------------------- */

  let later = 0; const soon = (f) => { load(); f(); keep(); clearTimeout(later); later = setTimeout(refresh, 300); };       // kept at once, counted when the hand rests
  const given = (e, f) => { const v = P.readHours(e.target.value || '0'); if (v !== null && v <= 1440) soon(() => f(v / 60)); };
  function week() {
    const show = (x, v) => { if (document.activeElement !== x) x.value = v; }, box = $('different'), t = N ? N.L.today : T(), today = S.today && P.dayOf(S.today.day) === t;
    if (!$('week').children.length) $('week').append(...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => el('label', {}, d, el('input', { inputMode: 'decimal', autocomplete: 'off', oninput: (e) => given(e, (h) => { S.week[i] = h; }), onblur: week }))));
    [...$('week').querySelectorAll('input')].forEach((x, i) => show(x, field(Math.round(S.week[i] * 60)))); show($('left'), today ? field(N.L.days[t]) : ''); $('left').placeholder = field(N.L.days[t]); $('hourssay').textContent = `still ${hours(N.L.days[t])} today`;
    if (!box.contains(document.activeElement)) box.replaceChildren(...S.days.map((d, i) => { const day = P.dayOf(d.day), set = (more) => { if (S.days[i]) Object.assign(S.days[i], more); }; return el('li', {}, el('input', { type: 'date', value: day === null ? '' : P.isoOf(day), ariaLabel: 'Day that is different', oninput: (e) => soon(() => set({ day: e.target.value })) }), el('input', { inputMode: 'decimal', autocomplete: 'off', value: field(Math.round(d.hours * 60)), ariaLabel: 'Hours on that day', oninput: (e) => given(e, (h) => set({ hours: h })) }), 'h', button('×', () => { $('adddifferent').focus({ preventScroll: true }); act(() => S.days.splice(i, 1)); }, { className: 'x', ariaLabel: 'Remove this day' })); }));
  }
  $('different').addEventListener('focusout', (e) => { if (!$('different').contains(e.relatedTarget)) setTimeout(week); });       // while a day is typed, its row stays as it is
  $('left').onblur = week; $('left').oninput = (e) => { if (e.target.value.trim()) given(e, (h) => { S.today = { day: P.isoOf(T()), hours: h }; }); else soon(() => { S.today = null; }); };
  /* the next one follows the last, so that a journey is quickly written */
  $('adddifferent').onclick = () => act(() => { const x = S.days.at(-1), d = x && P.dayOf(x.day); S.days.push(d !== null && d >= T() ? { day: P.isoOf(d + 1), hours: x.hours } : { day: P.isoOf(T() + 1), hours: 0 }); });

  /* ---- money --------------------------------------------------------------------------------------- */

  function money() {
    const M = S.money, t = T(), box = $('moneysays'), rows = (k) => M[k].slice().sort((a, b) => (a.by < b.by ? -1 : 1)), out = [], say = (text) => { out.push(p(text)); }; for (const id of ['hand', 'unit']) if (document.activeElement !== $(id)) $(id).value = M[id];
    const line = (k, x) => { const d = P.dayOf(x.by); return el('li', {}, el('span', { textContent: x.what ? mark(x.what) : '…' }), el('span', { textContent: sum(x.amount) }), button('×', () => settle(k, x.id), { className: 'x', id: 'sum-' + x.id, ariaLabel: `Settle: ${x.what || sum(x.amount)}` }), el('small', { textContent: (d < t ? 'was due ' : 'by ') + dayWord(d) })); }; for (const k of ['out', 'come']) $(k).replaceChildren(...rows(k).map((x) => line(k, x)));
    const hand = P.readSum(M.hand), day = (x) => ({ ...x, by: P.dayOf(x.by) }), who = (id) => M.come.find((x) => x.id === id);
    if (!M.out.length && !M.come.length) { say('What you have promised to pay and what is promised to you. What is only promised to you is not yet money.'); out[0].className = 'soft'; }
    else if (!M.out.length) say('You have promised to pay nothing.');
    else if (hand === null) say(M.hand.trim() ? 'What is in hand cannot be read. Write only the sum, for example 1250.' : 'Write what is in hand now, and see until when it is enough.');
    else {
      const r = P.money(t, hand, M.out.map(day), M.come.map(day));
      if (!r.alone) say('What is in hand is enough for everything you have promised to pay. You lean on no one.'); else if (r.all) say(`Even if everything promised to you comes, ${sum(r.all.lacks)} is lacking ${on(r.all.day)}.`);
      else {
        say(r.alone.day === t ? 'What is in hand is not enough for today. From now on you live on what others have promised you.' : `What is in hand is enough until ${dayWord(r.alone.day, true)}. From then on you live on what others have promised you.`);
        for (const x of r.lean.slice(0, 4)) { const c = who(x.id), d = P.dayOf(c.by); say(`You lean on ${c.what ? mark(c.what) : 'this'}: ${sum(c.amount)}${d < t ? `, which was due ${on(d)}` : ` by ${dayWord(d)}`}. ${x.slack <= 0 ? `It must not come ${d < t ? 'later than today' : 'a day later'}, or` : `If it comes after ${dayWord(x.latest)},`} ${sum(x.lacks)} is lacking ${on(x.day)}.`); }
        if (r.lean.length > 4) say(`You lean on ${r.lean.length - 4} ${r.lean.length === 5 ? 'other' : 'others'} as well.`); if (!r.lean.length) say('No single one of them is needed. If one fails, the others are enough.');
      }
    }
    if (out.map((x) => x.textContent).join() !== [...box.children].map((x) => x.textContent).join()) box.replaceChildren(...out);
  }
  /* what was promised becomes money only when it has come: then it goes into what is in hand, and what is paid goes out of it */
  function settle(k, id) {
    const x = S.money[k].find((y) => y.id === id), out = k === 'out'; form('end', () => { $('endtitle').textContent = `${x.what ? mark(x.what) + ', ' : ''}${sum(x.amount)}`; $('endyes').textContent = 'So it is'; $('endbody').replaceChildren(choose('yes', out ? 'It is paid. Take it out of what is in hand.' : 'It has come. Add it to what is in hand.'), choose('no', out ? 'I no longer have to pay it.' : 'It will not come.')); },
      (f) => { const hand = P.readSum(S.money.hand); if (!S.money[k].some((y) => y.id === id)) return; S.money[k] = S.money[k].filter((y) => y.id !== id); if (f.elements.how.value === 'yes' && hand !== null) S.money.hand = number(hand + (out ? -x.amount : x.amount)); }, 'add' + k);
  }
  for (const k of ['out', 'come']) $('add' + k).onclick = () => form('end', () => { $('endtitle').textContent = k === 'out' ? 'I have promised to pay' : 'Promised to me'; $('endyes').textContent = 'Add it'; $('endbody').replaceChildren(el('label', {}, k === 'out' ? 'For what, or to whom?' : 'By whom?', el('input', { name: 'what', maxLength: 60, autocomplete: 'off' })), el('div', { className: 'pair' }, el('label', {}, 'How much?', el('input', { name: 'amount', inputMode: 'decimal', autocomplete: 'off', required: true })), el('label', {}, 'By which day?', el('input', { name: 'by', type: 'date', required: true })))); },
    (f) => { const a = P.readSum(f.elements.amount.value), by = P.dayOf(f.elements.by.value); if (!a || a < 0) throw new Error('How much? Write only the sum, for example 1250.'); if (by === null) throw new Error('By which day?'); if (Math.abs(by - T()) > YEARS) throw new Error('That is more than thirty years away. Is the year right?'); S.money[k].push({ id: newId(), what: f.elements.what.value.trim(), amount: a, by: P.isoOf(by) }); });
  $('hand').oninput = (e) => { load(); S.money.hand = e.target.value; keep(); money(); note(); }; $('unit').oninput = (e) => { load(); S.money.unit = e.target.value.trim(); keep(); money(); note(); };
  $('hand').onchange = () => act(() => { const v = P.readSum(S.money.hand); if (v !== null) S.money.hand = number(v); });       // shows how it was read

  /* ---- what has ended, seen as one whole --------------------------------------------------------------- */

  function mirror() {
    const past = S.promises.filter((x) => ['kept', 'released', 'broken'].includes(x.state)).sort((a, b) => (a.ended < b.ended ? 1 : a.ended > b.ended ? -1 : 0)), box = $('mirror'); if (!past.length) { box.replaceChildren(); return; }
    const c = (s) => past.filter((x) => x.state === s).length, m = measured(), says = []; const bits = [c('kept') && `${c('kept')} kept`, c('released') && `${c('released')} released`, c('broken') && `${c('broken')} not kept`].filter(Boolean); says.push(p(`${cap(list(bits))}.`)); const moved = past.filter((x) => x.moved).length; if (moved) says.push(p(`${moved === 1 ? 'One of them was' : moved + ' of them were'} moved on the way.`));
    if (m.times) says.push(p(!differs(m) ? `Things take you about as long as you think, seen over ${m.count} promises.` : `Things take you ${m.times.toFixed(1)} times as long as you think, seen over ${m.count} promises.`), differs(m) ? check('Count with that from now on', { id: 'real', checked: S.real, onchange: (e) => { const v = e.target.checked; act(() => { S.real = v; }); } }) : ''); else if (m.count) says.push(el('p', { className: 'soft small', textContent: `When three kept promises say how long they took, you see here how your estimates compare with it. So far ${m.count === 1 ? 'one does' : 'two do'}.` }));
    const WORD = { kept: 'kept', released: 'released', broken: 'not kept' }, li = (x) => el('li', {}, el('span', { textContent: mark(x.what) + (x.to ? ', to ' + mark(x.to) : '') }), el('span', { textContent: WORD[x.state] + (x.state === 'kept' && x.took ? `, thought ${hours(x.thought)}, took ${hours(x.took)}` : '') }));
    box.replaceChildren(el('div', { className: 'titleline' }, el('h2', { textContent: 'What has ended' })), ...says.filter(Boolean), el('ul', {}, past.slice(0, 12).map(li)), ...(past.length > 12 ? [el('details', {}, el('summary', { textContent: `${past.length - 12} earlier` }), el('ul', {}, past.slice(12).map(li)))] : []));
  }

  /* ---- the rest ------------------------------------------------------------------------------------------ */

  function example() {
    const t = T(), d = (n) => P.isoOf(t + n), id = (() => { let i = 0; return () => 'e' + ++i; })(), whole = id();
    return { ...NEW(), week: [6, 6, 6, 6, 4, 0, 0], days: [{ day: d(5), hours: 0 }], promises: [
      { id: whole, state: 'open', what: 'The exhibition', to: 'the museum', thought: 960, left: 960, by: d(24), made: d(-12) }, { id: id(), state: 'open', what: 'Texts for the walls', to: 'the museum', thought: 1200, left: 1080, by: d(13), of: whole, made: d(-12) }, { id: id(), state: 'open', what: 'Plan of the rooms', to: 'the museum', thought: 840, left: 840, by: d(9), of: whole, made: d(-12) },
      { id: id(), state: 'open', what: 'Kitchen shelf', to: 'Meera', thought: 480, left: 480, by: d(6), moved: 1, was: [d(-1)], made: d(-20) }, { id: id(), state: 'open', what: 'Annual accounts', to: 'the tax office', thought: 840, left: 840, by: d(16), from: d(8), made: d(-3) }, { id: id(), state: 'given', what: 'Letter of reference', to: 'Arun', thought: 60, took: 90, left: 0, by: d(-1), ended: d(-1), made: d(-6) },
      { id: id(), state: 'kept', what: 'Garden wall', to: 'Noor', thought: 600, took: 900, left: 0, by: d(-10), ended: d(-9), made: d(-30) }, { id: id(), state: 'kept', what: 'Lecture', to: 'the school', thought: 240, took: 330, left: 0, by: d(-14), ended: d(-14), made: d(-28) }, { id: id(), state: 'kept', what: 'Repair of the lamp', to: 'Meera', thought: 60, took: 60, left: 0, by: d(-17), ended: d(-18), made: d(-20) }, { id: id(), state: 'released', what: 'A second lecture', to: 'the school', thought: 240, left: 240, by: d(-3), ended: d(-8), made: d(-28) }],
      money: { unit: '€', hand: number(185000), out: [{ id: id(), what: 'Rent', amount: 90000, by: d(8) }, { id: id(), what: 'Wood', amount: 64000, by: d(12) }, { id: id(), what: 'Insurance', amount: 58000, by: d(20) }], come: [{ id: id(), what: 'the museum', amount: 150000, by: d(14) }, { id: id(), what: 'Noor', amount: 20000, by: d(3) }] } };
  }
  const save = (text, name) => { const a = el('a', { href: 'data:application/json;charset=utf-8,' + encodeURIComponent(text), download: name }); document.body.append(a); a.click(); a.remove(); }, written = (x) => JSON.stringify(x) !== JSON.stringify(NEW());
  /* one line above everything, when something about the keeping has to be known */
  function note() {
    const box = $('note'), unread = !own && get(UNREAD), text = own ? 'This is an example. What you change in it is not kept.' : !holds ? 'This browser does not keep what you write here. Save it to a file before you close the page.' : unread ? 'What was kept here before cannot be read. It is put aside, and nothing of it is lost.' : ''; $('save').hidden = $('open').hidden = !!own; $('example').textContent = own ? 'Back to my own' : 'Look at an example'; $('before').hidden = !!own || !get(BEFORE); if (box.textContent.startsWith(text) && !!box.textContent === !!text) return;
    box.className = own ? 'soft small' : 'warn small'; box.replaceChildren(text, ...(unread && holds ? [' ', button('Save it to a file', () => save(unread, 'promises that could not be read.txt')), ' ', button('Remove it', () => { if (confirm('Remove it for good?')) { put(UNREAD, null); note(); } })] : []));
  }
  $('newhours').oninput = honest; $('add').onclick = () => edit(null);
  $('save').onclick = () => { save(JSON.stringify(S, null, 1), `promises ${P.isoOf(T())}.json`); saved = JSON.stringify(S); };
  $('open').onclick = () => $('file').click(); $('file').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; let x; try { x = P.read(JSON.parse(await f.text())); } catch (err) { alert(err instanceof SyntaxError ? 'This is not a file of Promise.' : err.message + ' Nothing was changed.'); return; }
    load(); if (written(S) && !(put(BEFORE, JSON.stringify(S)) ? confirm('Open this file? What is on the page now is put aside, and you can bring it back.') : confirm('Open this file? What is on the page now is replaced by it and cannot be brought back. Save it to a file first.'))) return; act(() => { S = x; });
  };
  $('before').onclick = () => { const x = get(BEFORE); if (x) act(() => { const now = JSON.stringify(S); S = P.read(JSON.parse(x)); put(BEFORE, now); }); };
  $('example').onclick = () => { load(); if (own) { S = own; own = null; } else { own = S; S = example(); } fold(); refresh(); };
  $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; }; document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

  /* time goes on while the page is open, and other windows write too */
  let shown = ''; const clock = () => { const L = life(); return L.today + ' ' + L.days[L.today]; }, wake = () => { if (load() || clock() !== shown) refresh(); };
  setInterval(wake, 30000); for (const e of ['storage', 'focus', 'pageshow']) addEventListener(e, wake); document.addEventListener('visibilitychange', wake);
  addEventListener('beforeunload', (e) => { if (!holds && !own && written(S) && JSON.stringify(S) !== saved) e.preventDefault(); });
  const wide = matchMedia('(min-width: 981px)'), fold = () => { $('hours').open = wide.matches || !S.promises.length; $('hours').firstElementChild.tabIndex = wide.matches ? -1 : 0; }; let width = 0; addEventListener('resize', () => { if ($('answer').clientWidth !== width) { width = $('answer').clientWidth; chart(); } });
  load(); S.days = S.days.filter((d) => P.dayOf(d.day) === null || P.dayOf(d.day) >= T()); fold(); wide.onchange = fold; refresh();
})();
