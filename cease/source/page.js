/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Cease. It shows what the program on this computer saw. It asks, it shows, and it copies a line of text; it ends nothing. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), TOKEN = document.querySelector('meta[name=cease]').content, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false && k !== '')); return e;
  };
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, attrs = {}, ...kids) => {
    const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e;
  };
  const size = (s) => (
    !s ? ''
      : (s.more ? 'more than ' : '') + (
        s.size < 1000 ? s.size + ' B' : s.size < 1e6 ? Math.round(s.size / 1e3) + ' KB' : s.size < 1e9 ? Math.round(s.size / 1e6) + ' MB' : (s.size / 1e9).toFixed(1) + ' GB'
      )
  ),
    wait = (ms) => new Promise((r) => setTimeout(r, ms)), list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)),
    some = (l, n) => (l.length > n ? list([...l.slice(0, n), `${l.length - n} more`]) : list(l)), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const time = (ms) => {
    const d = new Date(ms), t = new Date(), at = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === t.toDateString() ? 'today at ' + at : d.toDateString() === new Date(t - 864e5).toDateString() ? 'yesterday at ' + at
      : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() === t.getFullYear() ? {} : { year: 'numeric' }) })} at ${at}`;
  };
  let ex = false, over = false, A = null, R = null, state = { pictures: [], asked: [], records: [] }, working = 0;

  async function ask(what, body = {}) {
    let r;
    try {
      r = await fetch('/api/' + what, { method: 'POST', headers: { 'x-cease': TOKEN }, body: JSON.stringify({ ...body, example: ex }) });
    } catch { farewell(); throw new Error('Cease has ended. Open it again with CEASE.bat.'); }
    const j = await r.json(); if (!r.ok) throw new Error(j.no || 'It did not answer.'); return j;
  }
  /* A long look: the page says what is being looked at, and takes no second wish meanwhile. */
  async function work(f, say) {
    if (working) return; working = 1; document.body.classList.add('works');
    const from = Date.now(), press = document.querySelectorAll('.go, #picture, #compare, #choose, #example, #from, #to'), was = [...press].map((b) => b.disabled);
    press.forEach((b) => { b.disabled = true; });
    const see = async () => {
      while (working) {
        try {
          const s = await ask('busy');
          if (working && s.busy) {
            const n = Math.round((Date.now() - from) / 1000), t = `Looking at ${s.busy.what || 'this computer'} …`; if ($('busy').firstChild.data !== t) $('busy').firstChild.data = t;
            $('seconds').textContent = n > 2 ? ` ${n} seconds` : '';
          }
        } catch { return; }
        await wait(500);
      }
    };
    /* the seconds are for the eye: read aloud each time they would only disturb */
    $('busy').replaceChildren('Looking …', el('span', { id: 'seconds', ariaHidden: 'true' })); see();
    for (const id of ['asknote', 'note']) $(id).textContent = '';
    try { await f(); } catch (e) { $(say || 'asknote').textContent = e.message; } finally {
      working = 0; $('busy').textContent = ''; press.forEach((b, i) => { b.disabled = was[i]; }); document.body.classList.remove('works');
    }
  }
  /* What goes wrong is said. */
  const told = (f, say = 'asknote') => async () => { try { await f(); } catch (e) { $(say).textContent = e.message; } };
  const VIEWS = ['empty', 'answer', 'whole', 'between', 'record'], show = (v) => { for (const n of VIEWS) $(n).hidden = n !== v; $('made').hidden = !ex; }, title = (id) => {
    $(id).focus({ preventScroll: true }); if (innerWidth < 981) $('figure').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
  };

  /* ---- the figure ---------------------------------------------------------------------------------------- */

  /* A circle for what was named. What is alive moves in it, what only rests stands still in it, what may belong sits on its edge.
     What has stopped lies on the line. When all of it lies there, the circle closes to a full stop. */
  const CX = 320, CY = 128, RAD = 112, LINE = 278, STOP = [606, LINE - 7], F = { dots: new Map(), ties: [], ring: null, from: 0, to: 0, t0: 0, frame: 0 },
    ease = (k) => (k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
  function draw(parts, { verdict = '', ties = [], say = '', press = null } = {}) {
    const s = $('figure'), old = F.dots, now = performance.now(), inside = parts.filter((p) => ['runs', 'rests', 'undoing'].includes(p.mode)).slice(0, 70),
      edge = parts.filter((p) => p.mode === 'perhaps').slice(0, 30), low = parts.filter((p) => p.mode === 'fallen').slice(0, 60), shut = verdict === 'ended',
      text = svg('text', { x: 620, y: LINE + 19, 'text-anchor': 'end' });
    text.textContent = low.length || shut ? 'at rest' : '';
    F.ring = svg('circle', { class: 'scope' + (verdict === 'unknown' ? ' open' : ''), cx: CX, cy: CY, r: RAD });
    s.replaceChildren(svg('line', { class: 'line', x1: 20, x2: 620, y1: LINE, y2: LINE }), text, F.ring);
    s.setAttribute('aria-label', say || 'A circle for what was named, and below it the line of what is at rest'); F.dots = new Map(); F.ties = [];
    const tied = svg('g'); s.append(tied);
    const put = (p, x, y, r, i) => {
      const o = old.get(p.key), g = svg('g', press && p.key ? { tabindex: 0, role: 'button', 'aria-label': `${p.name}, ${p.tell}` } : {}), t = svg('title');
      t.textContent = `${p.name}, ${p.tell}`; g.append(t, svg('circle', { class: 'd ' + p.mode, r }), svg('circle', { class: 'hit', r: Math.max(11, r) }));
      if (press && p.key) { g.onclick = () => press(p.key); g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(p.key); } }; } s.append(g);
      const fall = p.mode === 'fallen' && o;
      F.dots.set(
        p.key || 'n' + i + p.mode,
        {
          g, mode: p.mode, x: o ? o.x : x, y: o ? o.y : y, x0: o ? o.x : x, y0: o ? o.y : y, x1: x, y1: y, t0: now + (fall ? i * 60 : 0), ms: calm.matches ? 0 : fall ? 1100 : o ? 700 : 0,
          fall, p: i * 1.9
        }
      );
    };
    const n = inside.length, r = Math.max(4, Math.min(8, 40 / Math.sqrt(n || 1)));
    inside.forEach((p, i) => {
      const a = i * 2.399963, d = n === 1 ? 0 : Math.sqrt((i + .5) / n) * RAD * .76; put(p, CX + d * Math.cos(a), CY + d * Math.sin(a), p.lead ? r * 1.45 : r, i);
    });
    edge.forEach((p, i) => { const a = -.6 + i * .33; put(p, CX + RAD * Math.cos(a), CY + RAD * Math.sin(a), 5.5, i); }); const step = Math.min(17, 540 / Math.max(1, low.length));
    low.forEach((p, i) => put(p, 34 + i * step, LINE - 5.2, 4.6, i));
    for (const [a, b] of ties) if (F.dots.has(a) && F.dots.has(b)) { const l = svg('line', { class: 'tie' }); tied.append(l); F.ties.push([l, a, b]); }
    F.from = F.to; F.to = shut ? 1 : 0; F.t0 = now + (shut && !calm.matches ? 500 + low.length * 60 : 0); F.ms = calm.matches ? 0 : 1300; if (!F.frame) F.frame = requestAnimationFrame(tick);
  }
  function tick(t) {
    let on = false;
    for (const d of F.dots.values()) {
      let x = d.x1, y = d.y1; if (d.mode === 'runs' && !calm.matches) { x += 6 * Math.sin(t / 1700 + d.p); y += 6 * Math.sin(t / 2100 + d.p * 1.7); on = true; }
      const k = d.ms ? Math.max(0, Math.min(1, (t - d.t0) / d.ms)) : 1; if (k < 1) { on = true; const e = ease(k); x = d.x0 + (x - d.x0) * e; y = d.y0 + (y - d.y0) * (d.fall ? k * k : e); }
      d.x = x; d.y = y; d.g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    }
    for (const [l, a, b] of F.ties) {
      const p = F.dots.get(a), q = F.dots.get(b); l.setAttribute('x1', p.x); l.setAttribute('y1', p.y); l.setAttribute('x2', q.x); l.setAttribute('y2', q.y);
    }
    const k = F.ms ? Math.max(0, Math.min(1, (t - F.t0) / F.ms)) : 1, c = F.from + (F.to - F.from) * ease(k); if (k < 1) on = true; F.ring.setAttribute('r', RAD + (7 - RAD) * c);
    F.ring.setAttribute('cx', CX + (STOP[0] - CX) * c); F.ring.setAttribute('cy', CY + (STOP[1] - CY) * c); F.ring.style.fill = c > .9 ? 'var(--ink)' : '';
    F.frame = on ? requestAnimationFrame(tick) : 0;
  }
  calm.addEventListener('change', () => { if (!F.frame) F.frame = requestAnimationFrame(tick); });
  const fresh = () => { F.dots = new Map(); F.ties = []; F.to = 0; };
  const idle = () => draw(
    [...Array(5)].map((_, i) => ({ mode: 'runs', key: 'i' + i, name: '', tell: '' })).concat([...Array(4)].map((_, i) => ({ mode: 'fallen', key: 'f' + i, name: '', tell: '' }))),
    { say: 'A circle with moving dots for what is alive, and a line with dots at rest for what has stopped' }
  );

  /* ---- the left side ---- */

  const all = new Set(), few = (id, rows, n) => {
    const cut = rows.length > n + 1 && !all.has(id);
    $(id).replaceChildren(
      ...(cut ? rows.slice(0, n) : rows),
      ...(cut ? [el('li', {}, el('button', { type: 'button', textContent: `Show all ${rows.length}`, className: 'soft', onclick: told(async () => { all.add(id); await lists(); $(id).children[n]?.querySelector('button')?.focus(); }) }))] : [])
    );
  };
  /* A list is never cut without a way to the rest of it. */
  const long = (l, n, make, tag = 'ul') => {
    const u = el(tag, { className: 'things' }, l.slice(0, n).map(make)); if (l.length <= n) return [u];
    const b = el('button', { type: 'button', className: 'quiet', textContent: `Show all ${l.length}` }); b.onclick = () => { const more = l.slice(n).map(make); u.append(...more); b.remove(); (more[0].querySelector('button') || u).focus(); };
    return [u, el('p', {}, b)];
  };
  const row = (big, small, on, open, forget) => {
    const b = el('button', { type: 'button' }, el('b', { textContent: big }), el('small', { textContent: small })), li = el('li', {}, b); b.setAttribute('aria-current', !!on);
    b.onclick = open; if (forget) li.append(el('button', { type: 'button', className: 'quiet x', textContent: 'Delete', ariaLabel: `Delete ${big}`, onclick: forget })); return li;
  };
  /* the pictures of this computer. A folder of Cease may have been carried here */
  const here = () => state.pictures.filter((p) => !p.other);
  async function lists() {
    state = await ask('state');
    const P = state.pictures.slice().reverse(), forget = (kind, id, then) => told(async () => {
      if (!confirm(kind === 'picture' ? 'Delete this picture? What it knew of earlier things is then gone.' : 'Delete this? It cannot be taken back.')) return;
      const at = [...document.querySelectorAll('aside .x')].indexOf(document.activeElement); await ask('forget', { kind, id }); if (then) then(); await lists();
      /* what had the focus is gone; it goes on at the same place in the list */
      const l = [...document.querySelectorAll('aside .x')]; (l[Math.min(Math.max(at, 0), l.length - 1)] || $('what')).focus();
    });
    few('pictures', P.map((p) => row(p.name || 'A picture', `${time(p.at)}, ${p.n} things${p.other ? ', of another computer or person' : ''}`, false, () => work(() => whole(p.id)), ex ? null : forget('picture', p.id))), 4);
    if (state.lost) $('pictures').append(el('li', {}, el('small', { textContent: `${many(state.lost, 'picture')} cannot be read and ${state.lost === 1 ? 'is' : 'are'} left aside.` })));
    $('compare').hidden = here().length < 2; $('askedbox').hidden = !state.asked.length;
    few('asked', state.asked.slice().sort((a, b) => b.at - a.at).map((q) => row(q.name, `${q.head}, ${time(q.at)}`, A && A.id === q.id && !$('answer').hidden, told(async () => answer(await ask('asked', { id: q.id }))), ex ? null : forget('asked', q.id, () => { if (A && A.id === q.id) { A = null; show('empty'); idle(); } }))), 5);
    few(
      'records',
      state.records.slice().reverse().map((r) => row(r.title, `${r.head}, ${time(r.at)}`, R && R.id === r.id && !$('record').hidden, told(async () => record(await ask('read', { id: r.id }))))), 5
    );
  }

  /* ---- the answer ---- */

  const PARTS = [
    ['runs', 'Still alive', ''], ['again', 'Will start again', 'Nothing of this runs now, but something will start it.'], ['undoing', 'The taking apart is not finished', ''],
    ['open', 'Still installed', ''], ['perhaps', 'May belong to it', 'Not certain. Look at the reason and decide.'], ['ended', 'Has ended', ''], ['lies', 'Lies there and does nothing', ''],
    ['stays', 'Outlives it', 'Kept on purpose, or used by others.']
  ];
  const KIND = {
    run: 'program', service: 'service', driver: 'driver', task: 'planned task', start: 'starts with you', port: 'open port', program: 'installed', path: 'PATH', folder: 'folder',
    pending: 'waiting files'
  },
    PLACE = {
      taskmgr: 'Open the Task Manager', services: 'Open the services', tasks: 'Open the Task Scheduler', startup: 'Open Startup in the Settings', apps: 'Open Installed apps',
      environment: 'Open the PATH', folder: 'Open the folder'
    },
    KEPT = { documents: 'your documents', settings: 'your settings', data: 'data, licences and logs', own: 'its data in your own folder' };
  const code = (text) => {
    const b = el('button', { type: 'button', className: 'quiet', textContent: 'Copy' }), c = el('code', { textContent: text });
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch {
        const r = document.createRange(); r.selectNodeContents(c); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Marked';
      }
      setTimeout(() => { b.textContent = 'Copy'; }, 1600);
    };
    return el('div', { className: 'code' }, c, b);
  };
  function more(x, part) {
    const w = x.ways || {},
      d = el(
        'div', { className: 'more' },
        el(
          'p',
          {
            textContent: [
              x.what, x.why,
              x.size && x.size.files ? `${many(x.size.files, 'file')} in it, together ${size(x.size)}. The newest is from ${new Date(x.size.changed).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''
            ].filter(Boolean).join(' ')
          }
        ),
        x.used && x.used.length ? el('p', { textContent: x.guess || `Also used by ${some(x.used, 5)}.` }) : '', (x.warn || []).map((t) => el('p', { className: 'warn', textContent: t }))
      );
    if (w.where && !(x.used && x.used.length)) {
      d.append(el('h4', { textContent: part === 'lies' || part === 'stays' ? 'If you want it gone' : 'How you can end it' }), el('p', { textContent: w.where }));
      const row = el('p', { className: 'row' });
      if (ex) row.append(el('button', { type: 'button', className: 'quiet', textContent: 'Do this in the example', onclick: async (e) => {
        const b = e.target; b.disabled = true; await ask('done', { key: x.key }); b.textContent = 'Done. Now look again.';
      } }));
      else if (w.open) row.append(el('button', { type: 'button', className: 'quiet', textContent: PLACE[w.open], onclick: async () => {
        try { await ask('open', w.open === 'folder' ? { folder: x.at } : { place: w.open }); } catch (e) { $('note').textContent = e.message; }
      } }));
      if (row.childNodes.length) d.append(row);
      if (w.command) d.append(el('p', { className: 'soft small', textContent: `Or as a command.${w.rights ? ' ' + w.rights : ''}` }), code(w.command));
      if (w.back) d.append(el('p', { className: 'small soft', textContent: w.back })); if (w.last) d.append(el('p', { className: 'small soft', textContent: w.last }));
    } if (w.see) d.append(el('h4', { textContent: 'See it without Cease' }), el('p', { className: 'soft small', textContent: 'In a command window: press the Windows key, type cmd, press Enter. It only shows, and changes nothing.' }), code(w.see)); return d;
  }
  function line(x, part) {
    const small = part === 'ended' || x.brief || x.key.startsWith('second|') ? x.what : part === 'perhaps' ? x.why : part === 'stays' ? (
      x.used && x.used.length ? `${x.guess ? 'perhaps ' : ''}used by ${some(x.used, 3)}` : KEPT[x.where] || ''
    ) : (x.when || []).length ? (part === 'runs' ? 'is started again ' : '') + x.when[0].text : '',
      li = el('li', { className: x.lead ? 'first' : '' }),
      b = el(
        part === 'ended' ? 'div' : 'button', { className: 'head' }, el('b', { textContent: x.name }),
        el('small', { className: 'kind', textContent: [KIND[x.k], size(x.size)].filter(Boolean).join(', ') }), small ? el('small', { textContent: small }) : ''
      );
    li.dataset.key = x.key; li.append(b);
    if (part !== 'ended') {
      b.type = 'button'; b.setAttribute('aria-expanded', false);
      b.onclick = () => { const m = li.querySelector('.more'); if (m) m.remove(); else li.append(more(x, part)); b.setAttribute('aria-expanded', !m); };
    }
    return li;
  }
  const reach = (key) => {
    const li = [...document.querySelectorAll('#parts li')].find((l) => l.dataset.key === key); if (!li) return; const b = li.querySelector('button.head');
    if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); li.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
    if (b) b.focus({ preventScroll: true });
  };
  function answer(a) {
    const same = A && A.id === a.id; A = a; if (!same) fresh(); show('answer'); $('name').textContent = a.name;
    $('when').textContent = `${a.maker ? `by ${a.maker}, ` : ''}looked at ${time(a.at)}`; $('verdict').textContent = a.head;
    $('line').textContent = [...a.line, a.turn].filter(Boolean).join(' '); $('advice').textContent = (a.advice || []).join(' ');
    const dots = [
      ...a.runs.map((x) => ['runs', x, 'alive']), ...a.again.map((x) => ['rests', x, 'will start again']), ...a.open.map((x) => ['rests', x, 'still installed']),
      ...a.undoing.map((x) => ['undoing', x, 'not finished']), ...a.perhaps.map((x) => ['perhaps', x, 'may belong to it']),
      ...a.ended.filter((x) => x.active).map((x) => ['fallen', x, 'has ended'])
    ].map(([mode, x, tell]) => ({ mode, key: x.key, name: x.name, tell, lead: x.lead })),
      lead = [...a.runs, ...a.again].find((x) => x.lead);
    draw(
      dots,
      {
        verdict: a.verdict, ties: lead ? lead.holds.map((k) => [lead.key, k]) : [], press: reach,
        say: `${a.head}. ${many(a.runs.length, 'thing')} alive, ${a.again.length + a.open.length} at rest that can start again, ${a.ended.filter((x) => x.active).length} ended.`
      }
    );
    $('parts').replaceChildren(...PARTS.filter(([k]) => a[k].length).map(([k, h, why]) => {
      const l = a[k];
      return el(
        'section', {}, el('h3', {}, k === 'undoing' && a.installed ? 'Waits for the next restart' : h, el('span', { textContent: l.length > 1 ? l.length : '' })),
        why ? el('p', { className: 'why', textContent: why }) : '', long(l, 40, (x) => line(x, k))
      );
    }));
    $('around').textContent = a.around.length ? `Not meant by this, and still there: ${some(a.around, 8)}.` : '';
    $('dark').replaceChildren(...a.dark.map((t) => el('p', { textContent: t }))); $('history').hidden = a.looks.length < 2;
    $('history').lastElementChild.replaceChildren(...(a.looks.length > 13 ? [el('li', { textContent: `${a.looks.length - 12} earlier looks` })] : []), ...a.looks.slice(a.looks.length > 13 ? -12 : 0).map((l) => el('li', { textContent: `${time(l.at)}: ${l.head.toLowerCase()}` })));
    $('again').textContent = 'Look again'; lists(); title('name');
  }
  const pose = (text, way) => work(async () => {
    const r = await ask('ask', way ? { way } : { text }); if (r.choose) return pick(r.near ? `No program is called exactly "${r.word}". Do you mean ${r.choose.length > 1 ? 'one of these' : 'this one'}?` : `"${r.word}" fits several programs. Which one do you mean?`, r.choose, r.word); $('what').value = '';
    answer(r);
  });
  function pick(head, l, word) {
    $('picktitle').textContent = head; $('filter').value = ''; $('filter').hidden = l.length < 9;
    const fill = () => {
      const f = $('filter').value.toLowerCase().trim(), fit = l.filter((x) => !f || (x.name + ' ' + x.maker).toLowerCase().includes(f));
      $('picks').replaceChildren(
        ...fit.slice(0, 300).map(
          (x) => row(
            x.name, [x.maker, x.now ? '' : `no longer installed, it was on ${time(x.seen || x.at)}`].filter(Boolean).join(', ') || 'installed', false,
            () => { $('picker').onclose = null; $('picker').close(); pose('', x.way); }
          )
        ), ...(fit.length > 300 ? [el('li', {}, el('small', { textContent: `and ${fit.length - 300} more. Write a part of the name above.` }))] : [])
      );
    };
    $('filter').oninput = fill; fill(); $('theword').hidden = !word; $('theword').textContent = word ? `${l.length > 1 ? 'None of these' : 'No'}. Look for "${word}" itself` : '';
    $('theword').onclick = () => { $('picker').onclose = null; $('picker').close(); pose('', { word }); };
    /* the button that led here was switched off while Cease looked, so the browser does not find back by itself */
    $('picker').onclose = () => { (word ? $('what') : $('choose')).focus(); }; if (!$('picker').open) $('picker').showModal();
  }
  $('ask').onsubmit = (e) => {
    e.preventDefault(); if ($('what').value.trim()) pose($('what').value); else $('asknote').textContent = 'Write what should be over: a program, a word or a folder.';
  };
  $('choose').onclick = () => work(async () => { const r = await ask('programs'); lists(); pick('Installed now, or in an earlier picture', r.list); });
  $('again').onclick = () => work(async () => { answer(await ask('again', { id: A.id })); }, 'note');
  $('example').onclick = async () => { ex = true; await work(async () => { let r; try { r = await ask('example'); } catch (e) { ex = false; throw e; } answer(r); }); };
  $('leave').onclick = async () => { ex = false; A = R = null; show('empty'); fresh(); idle(); await lists(); };

  /* ---- before and after ---- */

  $('picture').onclick = () => work(async () => {
    const p = await ask('picture', {}); await lists(); const was = here().at(-2); if (p.silent.length) $('asknote').textContent = `Not everything could be read: ${p.silent.join(', ')}.`;
    if (was) await between(was.id, p.id); else await whole(p.id);
  });
  /* one picture as a whole: everything that is alive or lies there, by kind */
  const KINDS = [
    ['run', 'Programs that run'], ['service', 'Services'], ['port', 'Open ports'], ['task', 'Planned tasks'], ['start', 'What starts with you'], ['driver', 'Drivers'],
    ['program', 'Installed programs'], ['path', 'The PATH'], ['folder', 'Folders of programs'], ['pending', 'What waits for the next restart']
  ];
  async function whole(id) {
    const x = await ask('see', { id }), n = x.n, out = new Set(); show('whole'); fresh(); $('wwhen').textContent = `${x.name ? x.name + ', ' : ''}${time(x.at)}`;
    const q = (k, w) => (k ? many(k, w) : `no ${w}s`);
    $('wline').textContent = `${q(n.programs, 'program')} and ${q(n.services, 'service')} run, ${q(n.ports, 'port')} ${n.ports === 1 ? 'is' : 'are'} open, and ${n.starts ? `${many(n.starts, 'thing')} ${n.starts === 1 ? 'starts' : 'start'}` : 'nothing starts'} without being asked.`.replace(/^./, (c) => c.toUpperCase()) + ` The parts of Windows are not counted.${state.pictures.length < 2 ? ' Take another picture later, and Cease shows what came.' : ''}`;
    $('wfilter').value = ''; $('wall').checked = false;
    draw(
      ['run', 'service', 'port'].flatMap((k) => (x.kinds[k] || []).filter((t) => t.on && !t.windows).map((t) => ({ mode: 'runs', key: t.key, name: t.name, tell: KIND[k] }))),
      { say: $('wline').textContent }
    );
    const fill = () => {
      const f = $('wfilter').value.toLowerCase().trim(), w = $('wall').checked;
      $('wkinds').replaceChildren(...KINDS.map(([k, h]) => {
        const l = (x.kinds[k] || []).filter((t) => (w || !t.windows) && (!f || (t.name + ' ' + t.of + ' ' + t.what).toLowerCase().includes(f))); if (!l.length) return '';
        const isOpen = f || out.has(k), b = el('button', { type: 'button', className: 'fold' }, el('b', { textContent: h }), el('span', { textContent: l.length }));
        b.setAttribute('aria-expanded', !!isOpen);
        b.onclick = () => { if (out.has(k)) out.delete(k); else out.add(k); fill(); [...document.querySelectorAll('#wkinds .fold')].find((e) => e.textContent.startsWith(h))?.focus(); };
        return el(
          'section', {}, b,
          isOpen ? el(
            'ul', { className: 'things' },
            l.slice(0, 200).map(
              (t) => el(
                'li', {}, el('b', { textContent: t.name }), el('small', { textContent: t.of }),
                el('small', { textContent: [t.what, t.when ? `It starts ${t.when}.` : ''].filter(Boolean).join(' ') })
              )
            ),
            l.length > 200 ? el('li', {}, el('small', { textContent: `and ${l.length - 200} more. Search for them above.` })) : ''
          ) : ''
        );
      }).filter(Boolean));
    };
    $('wfilter').oninput = $('wall').onchange = fill; fill(); $('wdark').replaceChildren(...x.dark.map((t) => el('p', { textContent: t })));
    $('whole').querySelector('h2').focus({ preventScroll: true });
  }
  const compare = (from, to) => work(() => between(from, to)); $('compare').onclick = () => compare(here().at(-2).id, here().at(-1).id);
  $('from').onchange = $('to').onchange = () => { if ($('from').value !== $('to').value) compare($('from').value, $('to').value); };
  async function between(from, to) {
    const P = state.pictures, name = (p) => `${p.name ? p.name + ', ' : ''}${time(p.at)}`;
    for (const [id, v] of [['from', from], ['to', to]]) { $(id).replaceChildren(...P.map((p) => el('option', { value: p.id, textContent: name(p), selected: p.id === v }))); }
    const fill = (x) => {
      const n = x.came.reduce((s, g) => s + g.things.length, 0), m = x.gone.reduce((s, g) => s + g.things.length, 0);
      $('count').textContent = n || m ? `${n ? `${many(n, 'thing')} came or changed` : ''}${n && m ? ', and ' : ''}${m ? `${many(m, 'thing')} went` : ''}.`
        : 'Nothing came and nothing went, apart from what changes by itself.';
      draw(
        x.came.flatMap((g) => g.things).map(
          (t) => ({ mode: ['run', 'port', 'service'].includes(t.k) ? 'runs' : 'rests', key: t.key, name: t.name, tell: KIND[t.k] })
        ).concat(x.gone.flatMap((g) => g.things).map((t) => ({ mode: 'fallen', key: t.key, name: t.name, tell: 'went' }))),
        { say: $('count').textContent }
      );
      const group = (g, went) => el(
        'section', { className: 'group' },
        el(
          'h3', {}, el('span', {}, g.name),
          went ? '' : el('button', { type: 'button', className: 'quiet', textContent: 'Is it over?', onclick: () => pose('', { ids: g.ids, name: g.name, from: x.to.id }) })
        ),
        el('p', { textContent: `${[went ? 'Went' : g.before ? 'Was there before, and has changed' : 'Came', g.maker ? `by ${g.maker}` : ''].filter(Boolean).join(', ')}.` }),
        long(
          g.things, 60,
          (t) => el(
            'li', {}, el('b', { textContent: t.name }), el('small', { textContent: KIND[t.k] }),
            el('small', { textContent: [t.text, t.tie && t.tie !== 'it belongs to the same program' ? `Here because ${t.tie}.` : ''].filter(Boolean).join(' ') })
          )
        )
      );
      $('groups').replaceChildren(
        ...(
          x.came.length > 1
            ? [
              el(
                'p', {},
                el(
                  'button',
                  {
                    type: 'button', className: 'quiet', textContent: 'Is all of it over?',
                    onclick: () => pose('', { ids: x.came.flatMap((g) => g.ids), name: `What came until ${time(x.to.at)}`, from: x.to.id })
                  }
                )
              )
            ]
            : []
        ),
        ...x.came.map((g) => group(g)), ...x.gone.map((g) => group(g, true))
      );
      const why = new Map(); for (const l of x.left) why.set(l.why, [...(why.get(l.why) || []), l]);
      const box = el('div', { className: 'group' }),
        b = el(
          'button',
          {
            type: 'button', className: 'quiet',
            textContent: `${many(x.left.length, 'more change')} left aside, because such things change by themselves. Show ${x.left.length === 1 ? 'it' : 'them'}`
          }
        );
      b.onclick = () => {
        b.remove();
        for (const [w, l] of why) box.append(
          el(
            'section', { className: 'group' }, el('h3', {}, w, el('span', { textContent: l.length })),
            long(
              l, 200,
              (t) => el(
                'li', {}, el('b', { textContent: t.name }), el('small', { textContent: { came: 'came', gone: 'went', changed: 'changed', moved: 'moved', again: 'begun anew' }[t.what] })
              )
            )
          )
        );
      };
      box.append(b); $('left').replaceChildren(x.left.length ? box : '');
    }; const x = await ask('between', { from, to }); fresh(); show('between'); fill(x); title2();
  }
  const title2 = () => $('between').querySelector('h2').focus({ preventScroll: true });

  /* ---- the final record: the same questions, by hand ---- */

  const ASKS = [
    ['ended', 'What of it has stopped?', ['what', 'since when'], 'the project team, the weekly meeting'],
    ['runs', 'What still runs? Also what others do for it, and what goes on by itself.', ['what', 'who does it', 'until when'], 'a subscription, a standing order'],
    ['undoing', 'What of the closing itself is not finished?', ['what', 'who does it', 'until when'], 'the last invoice, the keys'],
    ['rests', 'What only rests, and what would start it again?', ['what', 'what starts it', 'when'], 'a contract that renews itself'],
    ['stays', 'What remains, and with whom?', ['what', 'with whom'], 'papers, money, debts, keys, what was learned'],
    ['unknown', 'What could not be found out?', ['what', 'who may know it'], '']
  ];
  const TELL = {
    ended: 'Everything named here has stopped. It is ended, and that is enough.', partly: 'It is over when what still runs and what is not finished has stopped too.',
    resting: 'Nothing of it runs, but something can start it again. A pause is not an end.', unknown: 'This cannot be said yet. Something is not known, or nothing is named that has stopped.'
  };
  function record(r) {
    R = r; show('record'); fresh(); $('rhead').textContent = 'Final record'; $('drop').hidden = !r.id; $('rnote').textContent = '';
    const f = $('rform'), input = (v, ph, name) => el('input', { value: v || '', placeholder: ph, ariaLabel: name || ph }); let late = 0;
    const top = [
      ['title', 'What has ended?', 'the thing itself, as exactly as you can say it'],
      ['not', 'What is not meant by this, and goes on?', 'the wider whole: the firm, the family, the other programs']
    ].map(([k, q, ph]) => {
      const i = input(r[k], ph, q); i.id = 'r' + k; return el('fieldset', {}, el('label', { htmlFor: 'r' + k, textContent: q }), i);
    });
    const sets = ASKS.map(([state, q, cols, ph]) => {
      const box = el('div', {}), add = (p = {}) => {
        const row = el('div', { className: 'part' + (cols.length < 3 ? ' two' : '') }, cols.map((c, i) => {
          const n = input(i === 0 ? p.text : (cols[i].includes('when') ? p.when : p.who), i === 0 ? ph || 'what' : c, i === 0 ? q : c);
          n.dataset.f = i === 0 ? 'text' : cols[i].includes('when') ? 'when' : 'who'; return n;
        }), el('button', { type: 'button', className: 'quiet', textContent: 'Remove', onclick: () => { row.remove(); weigh(); } }));
        row.dataset.state = state; box.append(row); return row;
      };
      r.parts.filter((p) => p.state === state).forEach(add); if (!box.childNodes.length && r.kind !== 'computer') add();
      return el(
        'fieldset', {}, el('legend', { textContent: q }), box,
        el('button', { type: 'button', className: 'quiet small', textContent: 'Add a line', onclick: () => add().querySelector('input').focus() })
      );
    });
    const note = el('textarea', { id: 'rfree', rows: 3, value: r.note || '' }), by = input(r.by, 'your name', 'Who says so?'); by.id = 'rby';
    f.replaceChildren(
      ...top, ...sets, el('fieldset', {}, el('label', { htmlFor: 'rfree', textContent: 'What else should be known?' }), note),
      el('fieldset', {}, el('label', { htmlFor: 'rby', textContent: 'Who says so?' }), by)
    );
    const read = () => (
      {
        ...(R.id ? { id: R.id } : {}), kind: r.kind, at: r.at, title: $('rtitle').value, not: $('rnot').value, note: note.value, by: by.value,
        parts: [...f.querySelectorAll('.part')].map((p) => ({ state: p.dataset.state, ...Object.fromEntries([...p.querySelectorAll('input')].map((i) => [i.dataset.f, i.value])) }))
      }
    );
    const weigh = async () => {
      const v = await ask('weigh', read());
      $('rline').textContent = v.title || v.parts.length ? `${v.head}. ${TELL[v.verdict]}`
        : 'Fill in what you know. The verdict comes from what stands here, by the same rule as for a program.';
      draw(
        v.parts.map(
          (p, i) => (
            {
              mode: { ended: 'fallen', runs: 'runs', undoing: 'undoing', rests: 'rests', unknown: 'perhaps', stays: '' }[p.state], key: p.state + '|' + i + p.text, name: p.text,
              tell: p.who || p.state
            }
          )
        ).filter((p) => p.mode),
        { verdict: v.title || v.parts.length ? v.verdict : '', say: $('rline').textContent }
      );
      return v;
    };
    f.oninput = () => { clearTimeout(late); late = setTimeout(weigh, 350); $('rnote').textContent = ''; };
    $('keep').onclick = async () => {
      try { R = { ...R, ...(await ask('keep', read())) }; $('rnote').textContent = 'It is kept.'; $('drop').hidden = false; await lists(); } catch (e) { $('rnote').textContent = e.message; }
    };
    $('drop').onclick = told(async () => {
      if (!confirm('Delete this record? It cannot be taken back.')) return; await ask('forget', { kind: 'record', id: R.id }); R = null; show('empty'); idle(); await lists();
    }, 'rnote');
    $('print').onclick = async () => {
      const v = await weigh(), p = $('rprint'), par = (h, t) => (t ? [el('h3', { textContent: h }), el('p', { textContent: t })] : []);
      p.replaceChildren(el('h1', { textContent: v.title || 'Final record' }), el('p', { className: 'v', textContent: `${v.head}. ${TELL[v.verdict]}` }), el('p', { textContent: `Looked at on ${new Date(v.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` }), ...par('Not meant by this, and going on', v.not), ...ASKS.flatMap(([s]) => {
        const l = v.parts.filter((x) => x.state === s);
        return l.length
          ? [
            el(
              'h3',
              {
                textContent: {
                  ended: 'Has stopped', runs: 'Still has to stop', undoing: 'Of the closing itself, not finished', rests: 'Only rests', stays: 'Remains, and with whom', unknown: 'Not known'
                }[s]
              }
            ),
            el('ul', {}, l.map((x) => el('li', { textContent: [x.text, x.who, x.when].filter(Boolean).join(', ') })))
          ]
          : [];
      }), ...par('Also', v.note), ...par('Said by', v.by));
      fit(p); print();
    };
    weigh(); title('rhead'); lists();
  }
  /* The record is one page. What is long is written smaller until it fits, but never so small that nobody can read it: then it is two. */
  function fit(p) {
    p.style.cssText = 'display:block;position:absolute;left:-9999px;top:0;width:172mm;font-size:11pt'; const high = 263 * 96 / 25.4; let s = 11;
    while (p.scrollHeight > high - 12 && s > 8) { s -= .25; p.style.fontSize = s + 'pt'; } p.style.cssText = `font-size:${s}pt`;
  }
  $('byhand').onclick = () => record({ kind: 'other', at: Date.now(), title: '', not: '', by: '', note: '', parts: [] });
  $('torecord').onclick = told(async () => record(await ask('record', { id: A.id })), 'note');

  /* ---- the end of Cease itself ---- */

  function farewell(data) {
    if (over) return; over = true; working = 0; document.querySelectorAll('button, input, select, textarea').forEach((b) => { b.disabled = true; }); $('asknote').textContent = '';
    draw([], { verdict: 'ended', say: 'Cease has ended' }); for (const n of VIEWS) $(n).hidden = true; $('made').hidden = true; $('empty').hidden = false;
    $('empty').replaceChildren(
      el('p', { textContent: 'Cease has ended. Nothing of it runs any more, and nothing of it will start by itself.' }),
      el(
        'p',
        {
          className: 'soft',
          textContent: `${data ? `Its pictures and answers lie in ${data}.` : 'Its pictures and answers lie in its folder data.'} You can close this page. CEASE.bat opens it again.`
        }
      )
    );
  }
  $('end').onclick = async () => { try { const r = await ask('end'); farewell(r.data); } catch { farewell(); } };
  /* Whoever opens the page as a file has only the page. The eyes are in the program. */
  if (TOKEN.length < 20) {
    over = true; idle(); document.querySelectorAll('button:not(#openlimits):not([data-close]), input').forEach((b) => { b.disabled = true; });
    $('empty').replaceChildren(
      el('p', { textContent: 'This page alone cannot look at the computer. Close it, and double click CEASE.bat in the same folder.' }),
      el('p', { className: 'soft', textContent: 'CEASE.bat starts the program that looks, and opens this page with it.' })
    );
    $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; }; document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); }); return;
  }
  /* While this page is open it holds a line to the program. When the line breaks, the program has ended. */
  (async () => {
    try { const r = (await fetch('/api/stay', { method: 'POST', headers: { 'x-cease': TOKEN } })).body.getReader(); while (!(await r.read()).done); } catch { /* the same */ }
    if (!over) farewell();
  })();

  $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; }; document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); }); idle();
  lists().then(() => ask('first')).then((r) => { if (r.first) $('what').value = r.first; }).catch(() => {});
})();
