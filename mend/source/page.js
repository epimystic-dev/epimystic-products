/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Mend. It shows and asks. What it says comes from the program on this computer, which looked at the files. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), TOKEN = document.querySelector('meta[name=mend]').content, still = matchMedia('(prefers-reduced-motion: reduce)'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null)); return e; };
  const svg = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const button = (text, act, go = false) => el('button', { type: 'button', className: go ? 'go' : 'quiet', textContent: text, onclick: deed(act) }), base = (p) => p.split(/[\\/]/).filter(Boolean).at(-1) || p;
  async function ask(what, body = {}) { let r, j; try { r = await fetch('/api/' + what, { method: 'POST', headers: { 'x-mend': TOKEN }, body: JSON.stringify(body) }); j = await r.json(); } catch { throw new Error('Mend does not answer. Is its window still open?'); } if (!r.ok) throw Object.assign(new Error(j.no || 'It did not answer.'), { code: j.code }); return j; }

  /* One deed after the other. The second click of a double click does nothing: it would do the same twice, or hit what has come under the
     hand in between. When the button that was pressed is gone at the end, one goes on from the title. */
  let doing = false, hit = -9999; document.addEventListener('click', (e) => { if (!e.target.closest('button, summary')) return; hit = e.timeStamp; if (e.detail > 1 && !e.target.closest('.stepper')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('mousedown', (e) => { if (e.detail > 1 && e.timeStamp - hit < 700) e.preventDefault(); }, true);      // nor does it mark half the page
  const deed = (f) => async (e) => {
    if (e && e.preventDefault) e.preventDefault(); if (doing) { $('note').textContent = 'Something is being done. Wait until it has ended, or stop it.'; return; } doing = true;
    try { await f(); } catch (x) { trouble(x); } finally { doing = false; if (!document.activeElement || document.activeElement === document.body) $('title').focus({ preventScroll: true }); }
  };

  /* ---- the ring: one stroke for each block of the file, thin ones for the companion ---------------------------- */

  const R = 128, MOST = 240; let strokes = [], turn = 0;
  function arc(from, to) { const p = (a) => `${(R * Math.sin(a)).toFixed(2)} ${(-R * Math.cos(a)).toFixed(2)}`; return `M ${p(from)} A ${R} ${R} 0 ${to - from > Math.PI ? 1 : 0} 1 ${p(to)}`; }
  /* parts: [{ thin, open, half, name }] in their order around the ring */
  function draw(parts) {
    turn++; const n = parts.length, whole = 2 * Math.PI, gap = Math.min(.3 * whole / n, .05), breaks = parts.findIndex((p) => p.thin), rest = breaks > 0 ? .05 : 0, step = (whole - 2 * rest) / n; $('lines').replaceChildren(); $('names').replaceChildren();
    strokes = parts.map((p, i) => { const a = i * step + (breaks > 0 && i >= breaks ? rest : 0) + gap / 2 + rest / 2, path = svg('path', { d: arc(a, a + step - gap), class: (p.thin ? 'c' : '') + (p.half ? ' half' : '') + (p.open ? ' open' : '') }); if (p.name) { const m = a + (step - gap) / 2, t = svg('text', { x: 150 * Math.sin(m), y: -150 * Math.cos(m) + 4 }); t.textContent = p.name; $('names').append(t); } return { ...p, path, at: a + (step - gap) / 2 }; });
    $('strokes').replaceChildren(...strokes.map((s) => s.path)); $('dot').classList.remove('on');
  }
  /* Many blocks share a stroke when there are more of them than strokes. A stroke is open as soon as one of its blocks is. */
  function shares({ blocks, leaves, gone, goneLeaves }) {
    const all = blocks + leaves, n = Math.min(MOST, all), thin = Math.max(Math.min(leaves, 3), Math.round(n * leaves / all)), thick = Math.max(blocks ? 1 : 0, n - thin), open = (many, of, l) => { const s = new Set(l.map((j) => Math.floor(j * many / of))); return Array.from({ length: many }, (_, i) => s.has(i)); };
    return { parts: [...open(thick, blocks, gone).map((o) => ({ open: o })), ...open(thin, leaves, goneLeaves).map((o) => ({ thin: true, open: o }))], each: Math.max(1, Math.round(blocks / Math.max(1, thick))) };
  }
  const closed = () => { $('dot').classList.toggle('on', strokes.length > 0 && !strokes.some((s) => s.open)); };
  /* sure: the ring closes only where a companion stands behind it */
  function show(ring, sure = true) { const { parts, each } = shares(ring), later = parts.map((p) => p.open); draw(parts.map((p) => ({ ...p, open: false }))); requestAnimationFrame(() => requestAnimationFrame(() => { strokes.forEach((s, i) => { s.open = later[i]; s.path.classList.toggle('open', later[i]); }); if (sure) closed(); })); return each; }
  /* how far the work is: strokes that were not reached yet are pale */
  function progress(share) { const n = Math.round(share * strokes.length); strokes.forEach((s, i) => s.path.classList.toggle('wait', i >= n)); }
  /* The gaps close one after the other, and each is closed from many of the others. */
  async function close() {
    const me = turn, gaps = strokes.filter((s) => s.open), sound = strokes.filter((s) => !s.open), every = Math.max(1, Math.ceil(gaps.length / 14)); if (!gaps.length) return closed();
    for (let i = 0; i < gaps.length; i += every) {
      const some = gaps.slice(i, i + every); if (me !== turn) return;
      if (!still.matches && sound.length) {
        const g = some[0], from = Array.from({ length: Math.min(16, sound.length) }, (_, k) => sound[Math.floor((k + .5) * sound.length / Math.min(16, sound.length))]), r = R - 8, l = from.map((s) => svg('line', { x1: r * Math.sin(s.at), y1: -r * Math.cos(s.at), x2: r * Math.sin(g.at), y2: -r * Math.cos(g.at), pathLength: 1 }));
        $('lines').append(...l); await wait(20); l.forEach((x) => x.classList.add('on')); await wait(gaps.length > 6 ? 230 : 420); if (me !== turn) return; l.forEach((x) => x.classList.add('off')); setTimeout(() => l.forEach((x) => x.remove()), 400);
      }
      for (const s of some) { s.open = false; s.path.classList.remove('open'); } sound.push(...some);
    }
    await wait(still.matches ? 0 : 300); if (me === turn) closed();
  }
  /* While nothing is asked, the ring shows what this is about. */
  async function example() {
    const ring = { blocks: 66, leaves: 14, gone: [], goneLeaves: [] }; show(ring); if (still.matches) return; let me = turn;
    for (let r = 0; me === turn; r++) { await wait(2600); if (me !== turn) return; [7 + 13 * r, 8 + 13 * r, 30 + 7 * r, 71 + 3 * r].forEach((i, k) => { const s = strokes[k === 3 ? 66 + (i % 14) : i % 66]; s.open = true; s.path.classList.add('open'); }); closed(); await wait(1500); if (me !== turn) return; await close(); }
  }

  /* ---- what is looked at now -------------------------------------------------------------------------------------- */

  let now = null, seen = null, shown = [], shownAt = 0, strength = .1, need = 3, places = 5, asked = 0;
  const parts = ['copy', 'elsewhere', 'protect', 'spread', 'pieces', 'kept'], only = (...ids) => parts.forEach((p) => { $(p).hidden = !ids.includes(p); });
  function tell({ title, where = '', spare = '', lines = [], disk = '', text = '', deeds = [], kept = [], unsaid = '' }) {
    $('title').textContent = title; $('where').textContent = where; $('spare').textContent = spare; $('disk').textContent = [disk, unsaid].filter(Boolean).join(' '); $('ringtext').textContent = text; $('deeds').replaceChildren(...deeds); $('details').replaceChildren(...lines.map((l) => el('li', { textContent: l })));
    shown = kept; shownAt = Date.now(); $('keptlist').replaceChildren(...kept.map((k) => el('li', {}, button(base(k), () => ask('show', { path: k }))))); $('kept').hidden = !kept.length; $('letgo').hidden = false;
  }
  const trouble = (e) => { $('note').textContent = e.message; };
  const front = () => { const t = $('title'); t.focus({ preventScroll: true }); const r = t.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) t.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); };
  const strokesSay = (each) => (each > 1 ? `Each stroke of the ring stands for about ${each} blocks. The thin ones are the companion.` : 'Each stroke of the ring is a block. The thin ones are the companion.');

  const showing = (path, go = false) => button('Show it in its folder', () => ask('show', { path }), go);

  /* Long work: the ring fills while it goes on. Gives the answer, or throws what went wrong. What has only just been asked for can be stopped as well. */
  let going = Promise.resolve();
  function begun(title) {
    $('note').textContent = ''; const stop = el('button', { type: 'button', className: 'quiet', textContent: 'Stop', onclick: () => { stop.disabled = true; going.then(() => ask('stop')).catch(trouble); } }); only(); tell({ title, where: now && now.path, deeds: [stop], text: ' ' }); $('title').focus({ preventScroll: true });
    if (strokes.length < 25) show({ blocks: 66, leaves: 14, gone: [], goneLeaves: [] }, false); $('dot').classList.remove('on'); strokes.forEach((s) => { s.open = false; s.path.classList.remove('open'); }); progress(0);
  }
  async function follow(id) {
    const me = turn; for (let ms = 60; ; ms = Math.min(300, ms * 1.4)) { await wait(ms); const s = await ask('state'); if (s.work && s.work.id === id) { if (me === turn) progress(s.work.share || 0); $('ringtext').textContent = s.work.share ? `${s.work.doing}: ${Math.floor(100 * s.work.share)}%` : ' '; continue; } if (me === turn) progress(1); if (s.last && s.last.id === id) { if (s.last.no !== undefined) throw Object.assign(new Error(s.last.no), { code: s.last.code, report: s.last.report }); return s.last.ok; } throw new Error('The answer was lost. Look again.'); }
  }
  async function work(what, body, title) { begun(title); going = ask('begin', { what, ...body }); return follow((await going).id); }
  const fail = (e, back) => { const where = now && now.path; seen = e.report || null; if (e.report) { const each = show(e.report.ring); tell({ ...e.report.say, where, text: strokesSay(each), ...(e.code === 'BEYOND' ? {} : { spare: e.message }), deeds: [button('Look again', back)] }); } else { draw([]); tell({ title: e.code === 'STOPPED' ? 'It was stopped.' : 'This did not work.', where, spare: e.code === 'STOPPED' ? 'Nothing was changed.' : e.message, deeds: back ? [button('Look again', back)] : [] }); } known(); front(); };

  async function look(others = []) {
    const me = now, at = Date.now(); try { const r = seen = await work('look', { path: me.companion || me.path, others }, `Looking at ${me.name} …`); r.at = at; me.path = r.path; me.companion = r.companion; me.others = others; const each = show(r.ring), s = r.say, deeds = [], tone = s.tone;
      if (tone === 'damaged') deeds.push(button('Heal it', () => heal(), true)); if (tone === 'changed' || (tone === 'whole' && r.added)) deeds.push(button('Make a new companion', protect, true)); if (tone === 'changed' && r.can && r.changed) deeds.push(button('Bring back the earlier content', () => heal(true))); if (tone === 'damaged' && r.changed) deeds.push(button('Heal it, and bring back what was changed too', () => heal(true)));
      deeds.push(button('Look again', () => look(others)), showing(r.companion)); only(...{ damaged: ['copy', 'protect'], beyond: ['copy', 'protect'], away: ['copy'], held: [], changed: r.can ? ['protect', 'spread'] : ['copy', 'protect', 'spread'] }[tone] || ['protect', 'spread'], ...(s.disk && ['whole', 'damaged'].includes(tone) ? ['elsewhere'] : []));
      $('copy').open = tone === 'beyond' || tone === 'away'; $('elsewhere').open = $('protect').open = $('spread').open = false; $('protectname').textContent = { damaged: 'Is it right as it is now? Make a new companion', beyond: 'Lay a new companion beside what is left' }[tone] || 'Make a new companion, stronger or weaker'; tell({ ...s, where: r.path, deeds, text: strokesSay(each) });
      offer(r.strength); front();
    } catch (e) {                                                        // from the list one comes with the path of the companion. The new one belongs beside the thing, and not beside the ruined companion
      fail(e, () => look()); if (e.code === 'OTHER') { only('copy'); $('copy').open = true; $('other').focus(); } if (e.code === 'UNREADABLE') { const thing = me.path.replace(/\.mend$/i, ''); if (thing !== me.path) await ask('what', { path: thing }).then(() => { me.path = thing; }, () => {}); only('protect'); $('protect').open = true; $('protectname').textContent = 'Lay a new companion beside it'; offer(); }
    }
    known();
  }
  /* to: a folder on another disk. Then all of it is laid there, and nothing is changed here. What was seen may be hours old: a file that someone has changed since is not brought back. */
  async function heal(changed = false, to = null) {
    const me = now, before = seen; try { const r = await work('heal', { path: me.companion || me.path, changed, since: before && before.at, to, others: me.others || [] }, to ? `Laying ${me.name} into its new place …` : `Healing ${me.name} …`), { parts: p, each } = shares(!to && before && before.ring ? before.ring : { ...r.ring, ...(to ? { gone: [], goneLeaves: [] } : {}) }); if (!to) { seen = null; me.companion = r.companion; } draw(p); tell({ ...r.say, where: me.path, text: strokesSay(each), deeds: to ? [showing(r.to, true), button('Look again', () => look())] : [button('Look again', () => look())] }); known(); if (!to) only(...(r.done ? ['protect', 'spread'] : []), ...(r.say.kept.length ? ['kept'] : [])); $('protect').open = $('spread').open = false; $('protectname').textContent = 'Make a new companion, stronger or weaker'; front(); if (r.done) close();      // nobody has to wait for the ring
    } catch (e) { fail(e, () => look()); }
  }
  /* Only who has seen that it is damaged can say that it is right as it is. Otherwise damage that came since would be taken for right. */
  async function protect() {
    const me = now, anew = !!seen && !['whole', 'changed'].includes(seen.say.tone); try { const r = await work('protect', { path: me.path, strength, anew }, `Laying a companion beside ${me.name} …`); me.companion = r.companion; const each = show(r.ring); only('spread'); $('spread').open = false; tell({ ...r.say, where: me.path, text: strokesSay(each), deeds: [button('Look at it', () => look()), showing(r.companion)] }); known(); front();
    } catch (e) { fail(e, () => (me.companion ? look() : enter(me.path))); if (e.code !== 'STOPPED' && !e.report) { only('protect', 'spread'); $('protect').open = true; } }
  }

  /* ---- offers: what it would cost and bear ---------------------------------------------------------------------------- */

  const lines = (id, l, bad) => $(id).replaceChildren(...l.map((t) => el('li', { textContent: t, className: bad ? 'warn' : '' })));
  async function offer(known) {
    if (known) { strength = [.05, .1, .25, .5, 1].reduce((a, b) => (Math.abs(b - known) < Math.abs(a - known) ? b : a)); document.querySelectorAll('#strengths input').forEach((i) => { i.checked = +i.value === strength; }); } if (!now || $('protect').hidden) return; const me = now, q = ++asked;
    try { const r = await ask('offer', { path: me.path, strength }); if (q === asked && me === now) { lines('offer', r.say); $('doprotect').disabled = false; } } catch (e) { if (q === asked && me === now) { lines('offer', [e.message], true); $('doprotect').disabled = true; } }
    await pieceOffer();
  }
  async function pieceOffer() { $('places').textContent = places; $('need').textContent = need; $('needless').disabled = need <= 2; $('needmore').disabled = need >= places; $('placesless').disabled = places <= 2; $('placesmore').disabled = places >= 20; if (!now || $('spread').hidden || !now.path) return; const me = now; try { const r = await ask('parts', { path: me.path, need, places }); if (me === now) { lines('parts', r.say); $('dospread').disabled = false; } } catch (e) { if (me === now) { lines('parts', [e.message], true); $('dospread').disabled = true; } } }

  /* ---- places --------------------------------------------------------------------------------------------------------------- */

  const piecePaths = () => $('paths').value.split('\n').map((p) => p.trim().replace(/^"|"$/g, '')).filter(Boolean);
  /* one wide stroke for each place; the dot in the middle is there when enough have come together */
  function drawPlaces({ places: n, here, hurt = [] }, enough) { draw(Array.from({ length: n }, (_, i) => ({ open: !here.includes(i + 1), half: hurt.includes(i + 1), name: n <= 24 ? String(i + 1) : '' }))); requestAnimationFrame(() => $('dot').classList.toggle('on', enough)); }
  async function pieces() {
    const me = now; me.paths = piecePaths(); if (!me.paths.length) return; try { const r = await work('pieces', { paths: me.paths }, 'Looking at the pieces …'); drawPlaces(r, r.enough); only('pieces'); const again = [...r.away, ...r.hurt].sort((a, b) => a - b).slice(0, 8);
      tell({ ...r.say, where: r.name, text: 'Each stroke is a place. When enough are here, the dot in the middle appears.', deeds: r.enough ? [button('Bring it back', gather, true), ...again.map((x) => button(`Make piece ${x} again`, () => anew(x)))] : [] }); front();
    } catch (e) { fail(e, pieces); only('pieces'); }
  }
  async function gather() { const me = now; try { const r = await work('gather', { paths: me.paths, to: $('into').value.trim() || null }, 'Bringing it back …'); drawPlaces(r, true); only(); tell({ ...r.say, text: 'Each stroke is a place. Enough have come together.', deeds: [showing(r.path, true), button('Back to the pieces', pieces)] }); front(); } catch (e) { fail(e, pieces); only('pieces'); } }
  async function anew(place) { const me = now; try { const r = await work('anew', { paths: me.paths, place }, `Making piece ${place} again …`); if (!me.paths.some((p) => r.path.toLowerCase().startsWith(p.toLowerCase()))) $('paths').value += '\n' + r.path; const s = r.say; await pieces(); $('details').prepend(...s.lines.map((l) => el('li', { textContent: `${s.title} ${l}` }))); } catch (e) { fail(e, pieces); only('pieces'); } }
  async function spread() {
    const me = now; try { const r = await work('spread', { path: me.path, need, places }, `Laying ${me.name} into places …`); drawPlaces({ places: r.places, here: Array.from({ length: r.places }, (_, i) => i + 1) }, true); only(); tell({ ...r.say, where: me.path, text: 'Each stroke is a place.', deeds: [button('Show the pieces', () => ask('show', { path: r.pieces[0] }), true), button('Look at them', () => { now = { kind: 'pieces', name: me.name }; $('paths').value = r.folder || r.pieces.join('\n'); return pieces(); })] }); front();
    } catch (e) { fail(e, () => enter(me.path)); }
  }

  /* ---- finding out what was named --------------------------------------------------------------------------------------------- */

  async function enter(path) {
    $('note').textContent = ''; let w; try { w = await ask('what', { path }); } catch (e) { return trouble(e); } now = w; seen = null; $('path').value = w.path || path;
    if (w.kind === 'pieces') { $('paths').value = w.paths.join('\n'); return pieces(); } if (w.kind === 'protected') return look();
    show({ blocks: 66, leaves: 0, gone: [], goneLeaves: [] }, false); only('protect', 'spread'); $('protect').open = true; $('spread').open = false; $('protectname').textContent = 'Lay a companion beside it'; const s = await known(), gone = s && s.things && s.things.some((t) => t.companion.toLowerCase() === `${w.path}.mend`.toLowerCase());
    tell({ title: gone ? `The companion of ${w.name} is not there any more.` : `${w.name} is not protected yet.`, where: w.path, spare: gone ? 'If it lies somewhere else, lay it beside it again. If not, make a new one.' : 'Two ways are open. A companion heals damage where the file lies. Places keep it even when whole disks are lost.' }); offer(); front();
  }
  const called = (t, all) => (all.some((x) => x !== t && x.name === t.name) ? `${t.name}, in ${t.companion.replace(/[\\/][^\\/]*$/, '')}` : t.name);      // two may have the same name
  const ago = (t) => { const d = Math.floor((Date.now() - t) / 86400000); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 60 ? `${d} days ago` : `${Math.floor(d / 30.4)} months ago`; }, SAYS = { beyond: 'damaged beyond healing', held: 'could not be looked at fully', away: 'not beside its companion', unreadable: 'its companion cannot be read' }, NOT = 'not here now. Its disk may not be connected';
  async function known() {
    let s; try { s = await ask('state'); } catch (e) { return trouble(e); } if (!s.things) return s; $('known').hidden = !s.things.length && !s.trouble; $('listtrouble').textContent = s.trouble || ''; $('all').hidden = !s.things.length;
    $('list').replaceChildren(...s.things.slice().reverse().map((t) => { const old = Date.now() - t.looked > 100 * 86400000, bad = t.there && !['whole', 'changed'].includes(t.state), b = el('button', { type: 'button', title: t.companion }, el('b', { textContent: called(t, s.things) }), el('small', { className: bad ? 'warn' : '', textContent: t.there ? `${SAYS[t.state] || t.state}, looked at ${ago(t.looked)}${old ? '. It is time to look again' : ''}` : NOT })), li = el('li', {}, b); b.disabled = !t.there; b.setAttribute('aria-current', !!now && now.companion === t.companion); b.onclick = deed(() => enter(t.companion)); if (!t.there) { const f = button('Take it from the list', async () => { await ask('forget', { companion: t.companion }); await known(); }); f.setAttribute('aria-label', `Take ${t.name} from the list`); li.append(f); } return li; })); return s;
  }
  /* One after the other. What was not looked at is said as well: only when each of them was, and each is whole, the ring closes. */
  async function all() {
    const s = await known(), things = (s && s.things) || [], l = things.filter((t) => t.there), said = []; for (const t of l) { now = { path: t.companion, name: t.name, companion: t.companion }; try { const r = await work('look', { path: t.companion }, `Looking at ${t.name} …`); said.push([t, r.say.tone === 'whole' ? 'whole' : r.say.title, r.say.disk]); } catch (e) { if (e.code === 'STOPPED') break; said.push([t, e.message]); } }
    now = null; const bad = said.filter((x) => x[1] !== 'whole'), rest = things.filter((t) => !said.some((x) => x[0] === t)).map((t) => [t, t.there ? 'not looked at, because it was stopped' : NOT]), rows = [...said, ...rest]; show({ blocks: rows.length * 8, leaves: 0, gone: rows.flatMap((x, i) => (x[1] === 'whole' ? [] : [8 * i, 8 * i + 1, 8 * i + 2])), goneLeaves: [] }); only();
    tell({ title: bad.length ? `${bad.length === 1 ? 'One needs' : `${bad.length} need`} you.` : rest.length ? 'Not all of them were looked at.' : said.length === 1 ? 'It is whole.' : `All ${said.length} are whole.`, disk: (said.find((x) => x[2] && x[2].startsWith('This disk has')) || [])[2] || '', lines: rows.map(([t, w]) => `${called(t, things)}: ${w}`), deeds: bad.slice(0, 4).map(([t]) => button(`Look at ${called(t, things)}`, () => enter(t.companion))) }); known(); front();
  }

  $('ask').onsubmit = deed(async () => { if ($('path').value.trim()) await enter($('path').value); else $('path').focus(); });
  const choose = (what, then) => deed(async () => { const { paths } = await ask('choose', { what }); if (paths.length) await then(paths); }); $('file').onclick = choose('file', ([p]) => enter(p)); $('folder').onclick = choose('folder', ([p]) => enter(p)); $('morepieces').onclick = choose('files', (l) => { $('paths').value = [...piecePaths(), ...l].join('\n'); return pieces(); });
  $('all').onclick = deed(all); $('withcopy').onclick = deed(async () => { const p = $('other').value.trim(); if (p) await look([p]); else $('other').focus(); }); $('dothere').onclick = deed(async () => { const p = $('there').value.trim(); if (p) await heal(false, p); else $('there').focus(); }); $('doprotect').onclick = deed(protect); $('dospread').onclick = deed(spread); $('lookpieces').onclick = deed(async () => { if (piecePaths().length) await pieces(); else $('paths').focus(); });
  $('strengths').replaceChildren(...[.05, .1, .25, .5, 1].map((v) => { const i = el('input', { type: 'radio', name: 'strength', value: v, checked: v === strength, onchange: () => { strength = v; offer(); } }); return el('label', {}, i, el('span', { textContent: v === 1 ? 'all of it' : `${100 * v}%` })); }));
  for (const [id, f] of [['placesless', () => { places--; need = Math.min(need, places); }], ['placesmore', () => { places++; }], ['needless', () => { need--; }], ['needmore', () => { need++; }]]) $(id).onclick = () => { f(); pieceOffer(); };
  $('letgo').onclick = deed(async () => { if (!confirm('Let them go? They are deleted and cannot be brought back. What is in their place stays.')) return; const { stays } = await ask('release', { path: now.companion || now.path, kept: shown, since: shownAt }); $('keptlist').replaceChildren(...stays.map((k) => el('li', { textContent: k }))); $('kept').hidden = !stays.length; $('letgo').hidden = true; known(); front(); });
  $('openlimits').onclick = () => $('limits').showModal(); document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  /* At the start: work may be going on, begun before the page was loaded again; or something was dropped on the bat file. */
  (async () => {
    pieceOffer(); const s = await known(); if (!s || doing || now) return;                // someone was quicker
    if (s.work) return deed(async () => { begun('Mend is at work …'); try { const r = await follow(s.work.id); only(); tell({ ...r.say, deeds: r.companion ? [button('Look again', () => enter(r.companion))] : [] }); known(); } catch (e) { fail(e, null); } })();
    if (!s.given) return example(); if (s.given.length === 1) return deed(() => enter(s.given[0]))(); if (s.given.every((p) => /\.place$/i.test(p))) { now = { kind: 'pieces', name: '' }; $('paths').value = s.given.join('\n'); return deed(pieces)(); }
    draw([]); tell({ title: 'One at a time.', spare: `${s.given.length} files or folders were given. Put them into one folder and give Mend that folder, or give them one after the other.` });
  })();
})();
