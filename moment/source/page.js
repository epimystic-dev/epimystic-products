/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Moment. What is sealed, opened and drawn is decided in moment.js; this file shows it and asks. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), stage = $('stage');
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); return e; };
  const p = (text, className = '') => el('p', { textContent: text, className });
  const button = (text, onclick, className = 'go') => el('button', { type: 'button', textContent: text, onclick, className });
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  const word = (t) => (S.q && S.q.kind === 'draw' ? t.replace(/\banswer(s?)\b/g, 'share$1') : t);                    // in a draw no one answers; each gives a share of chance
  const list = Moment.list, names = (who) => list(who.map((i) => S.q.people[i])), those = (flags, want) => flags.map((_, i) => i).filter((i) => !!flags[i] === want);
  const num = (x) => x.toLocaleString(undefined, { maximumFractionDigits: 15, useGrouping: 'min2' }), short = (s, n = 60) => { const c = [...s]; return c.length > n ? c.slice(0, n).join('').trim() + '…' : s; };

  if (!Moment.sound()) { stage.replaceChildren(p('This browser does not calculate as it should. Moment will not start. Please try another browser.', 'warn')); return; }

  /* What this device knows of the present moment: the device of moment.js (q, me, mine, seals, keys, fixed) and what the page needs beside it.
     At a table one device holds the keys of all (held). said: one's own words, in case a moment has to begin again. sent: one's own key was seen in the chat. */
  const NEW = () => ({ q: null, mode: 'apart', asker: false, me: null, mine: null, seals: [], keys: [], fixed: null, held: [], said: '', draft: '', again: null, sent: false, follows: false, opened: null, at: 0 });
  let S = NEW(), form = { ask: '', kind: 'words', unit: '', options: '', draw: 'one', people: '', mode: 'table' }, way = 'ask', last = null;

  /* Every moment is kept under its own name until it is left, so that a second question or a page loaded again costs nothing. Over a chat it stays on this
     device when the page is closed; what was sealed at a table goes with the page, because others may use the device after. */
  const STORE = 'epimystic-moment-', FORM = 'epimystic-form', CARRY = 'epimystic-carry';
  const get = (k, shelf = 'localStorage') => { try { return JSON.parse(window[shelf].getItem(k)); } catch { return null; } };
  const put = (k, v, shelf = 'localStorage') => { try { if (v) window[shelf].setItem(k, JSON.stringify(v)); else window[shelf].removeItem(k); return true; } catch { return false; } };
  const SHELVES = ['localStorage', 'sessionStorage'], shelf = (x) => SHELVES[+(x.mode === 'table')];
  let keeps = true; const keep = () => { keeps = !S.q || put(STORE + S.q.id, Object.assign(S, { at: Math.max(Date.now(), S.at + 1) }), shelf(S)); }, forget = () => { if (S.q) put(STORE + S.q.id, null, shelf(S)); };
  const kept = () => SHELVES.flatMap((w) => { try { return Object.keys(window[w]).filter((k) => k.startsWith(STORE)).map((k) => get(k, w)); } catch { return []; } }).filter((x) => x && Moment.good(x.q)).sort((a, b) => b.at - a.at);
  /* The same moment may stand in two tabs. What the other one has done is taken over before anything is done here. */
  const sync = () => { const x = S.q && get(STORE + S.q.id, shelf(S)); if (!x || x.at <= S.at) return false; S = Object.assign(NEW(), x); return true; };

  /* ---- the line ---------------------------------------------------------------------------- */

  function people(m) {
    const all = S.q ? S.q.people : namesOf(form.people), n = all.length, k = m ? (m.state === 'sealing' ? m.sealed : m.opened).filter(Boolean).length : 0, table = S.mode === 'table', are = k === 1 ? 'is' : 'are';
    $('people').className = (n ? '' : 'ghost') + (m && m.state === 'open' ? ' open' : '');
    $('people').replaceChildren(...(n ? all : ['', '', '']).map((name, i) => el('li', { className: (m && m.sealed[i] ? 'sealed' : '') + (m && table && S.me === i && m.state === 'sealing' ? ' now' : '') }, el('i'), el('span', { textContent: name + (m && !table && S.me === i ? ' (you)' : '') }))));
    $('stand').textContent = !m ? (n ? '' : 'Everyone stands on one line. No one is first.') : m.state === 'open' ? 'Opened at the same moment.' : m.state !== 'sealing' ? 'All are sealed.' + (table ? '' : ` ${k} of ${n} keys ${are} here.`) : table && !k ? 'No one has sealed yet.' : table ? `${k} of ${n} ${k === 1 ? 'has' : 'have'} sealed.` : word(`${k} of ${n} sealed answers ${are} here.`);
  }

  /* ---- asking ------------------------------------------------------------------------------ */

  const namesOf = (s) => s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean), linesOf = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const ways = () => el('nav', { className: 'ways' }, [['ask', 'Ask something'], ['asked', 'I was asked']].map(([w, t]) => { const b = button(t, () => { way = w; show(); }, ''); b.setAttribute('aria-current', way === w); return b; }));
  function pickOne(name, label, value, choices, onpick) { const g = el('div', { className: 'pick', role: 'radiogroup' }, choices.map(([v, t, more]) => el('label', {}, el('input', { type: 'radio', name, value: v, checked: v === value, onchange: () => onpick(v) }), el('span', {}, t, more ? el('small', { textContent: ' ' + more }) : null)))); g.setAttribute('aria-label', label); return g; }
  const field = (label, control, hint) => { const id = 'f' + Math.random().toString(36).slice(2); control.id = id; return el('div', {}, el('label', { htmlFor: id, textContent: label }), control, hint ? p(hint, 'soft small') : null); };
  /* the moments that still stand on this device, and the one just left by a slip */
  function waiting() {
    const w = kept(); return w.length || last ? el('div', { className: 'waiting' }, w.length ? p('On this device:', 'soft small') : null, w.map((x) => button(short(x.q.ask), () => { S = Object.assign(NEW(), x); show(true); }, 'quiet')), back()) : null;
  }
  const back = () => (last && !S.mine && !S.held.length ? button('Back to the answers of before', () => { forget(); S = last; last = null; keep(); show(true); }, 'quiet') : null);

  function askView() {
    const note = p('', 'warn'), extra = el('div'), set = (k) => (e) => { form[k] = e.target ? e.target.value : e; put(FORM, form, 'sessionStorage'); };
    const more = () => {
      extra.replaceChildren();
      if (form.kind === 'number') extra.append(field('Of what? You may leave it out.', el('input', { value: form.unit, maxLength: 24, placeholder: 'days', autocomplete: 'off', oninput: set('unit') })));
      if (form.kind === 'choice') extra.append(field('What is there to choose from? One on each line.', el('textarea', { rows: 4, value: form.options, placeholder: 'by train\nby bus\non foot', oninput: set('options') })));
      if (form.kind === 'draw') extra.append(pickOne('draw', 'What is drawn?', form.draw, [['one', 'Draw one'], ['order', 'Draw an order of everyone'], ['gift', 'Draw who gives to whom', 'one circle, no one gets themselves']], (v) => { set('draw')(v); more(); }), form.draw === 'one' ? field('Draw from what? One on each line. Empty: from the people.', el('textarea', { rows: 3, value: form.options, oninput: set('options') })) : '');
    };
    more();
    const begin = () => {
      try { start(Moment.question({ ask: form.ask || (form.kind === 'draw' ? 'A draw' : ''), kind: form.kind, unit: form.unit, options: linesOf(form.options), draw: form.draw, people: namesOf(form.people) }), form.mode, { asker: true }); } catch (e) { note.textContent = e.message; }
    };
    return [ways(), waiting(),
      p('When people answer one after another, the first voice bends the rest. Here nobody sees anything until everyone has sealed their answer.'),
      field('What do you want to ask?', el('textarea', { rows: 2, value: form.ask, placeholder: 'How long will it really take?', maxLength: 1000, oninput: set('ask') })),
      el('div', {}, p('What kind of answer?', 'label'), pickOne('kind', 'What kind of answer?', form.kind, [['words', 'In words'], ['number', 'A number'], ['choice', 'One of these'], ['draw', 'None: draw lots', 'the same chance for each']], (v) => { set('kind')(v); more(); })), extra,
      field('Who takes part? A comma between the names.', el('textarea', { rows: 2, value: form.people, placeholder: 'Meera, Arun, Devi', autocomplete: 'off', oninput: (e) => { set('people')(e); people(); } })),
      el('div', {}, p('Where are you?', 'label'), pickOne('mode', 'Where are you?', form.mode, [['table', 'Together', 'this device goes from hand to hand'], ['apart', 'Apart', 'each on their own device, over any chat']], set('mode'))),
      note, el('p', {}, button('Begin', begin))];
  }
  const BROKEN = 'One code in it was cut off or changed on the way. If the chat shows “Read more” under a message, press that first. Then copy it again.';
  function askedView(hint) {
    const note = el('div', { className: 'warn found' }), area = pasteArea('Paste the message with the question here. The whole chat is fine too.', (text) => {
      const r = Moment.read(text), qs = [...new Map(r.questions.map((q) => [q.id, q])).values()].reverse(); if (qs.length === 1) return start(qs[0], 'apart', { text });
      note.replaceChildren(p(qs.length ? 'There is more than one question in this text. Which one?' : r.edition ? 'This question was made with a newer Moment. Ask for the newest file.' : r.broken ? BROKEN : r.seals.length + r.keys.length ? 'There are sealed answers or keys in this text, but no question. Copy the message with the question too.' : text.trim() ? 'There is no question in this text.' : ''), ...qs.map((q) => button(short(q.ask), () => start(q, 'apart', { text }), 'quiet')));
    });
    if (hint) note.append(p(hint)); return [ways(), waiting(), area, note];
  }
  /* a field for what was copied, with a button for those who do not know how to paste */
  function pasteArea(label, take) {
    const area = el('textarea', { rows: 4, placeholder: 'Paste here', autocomplete: 'off', spellcheck: false, ariaLabel: 'Paste here what you copied', oninput: () => take(area.value) });
    const b = navigator.clipboard && navigator.clipboard.readText ? button('Paste', async () => { try { area.value = await navigator.clipboard.readText(); take(area.value); } catch { area.focus(); b.textContent = 'Press long in the field, then choose Paste'; } }, 'quiet') : null;
    return el('div', {}, label ? field(label, area) : area, b);
  }

  function start(q, mode, { asker = false, text = '', me = null, follows = false } = {}) {
    const there = get(STORE + q.id, shelf({ mode })), before = kept().find((x) => !x.opened && x.said && x.q.id !== q.id && x.q.ask === q.ask && x.q.kind === q.kind);
    S = there && Moment.good(there.q) ? Object.assign(NEW(), there) : Object.assign(NEW(), { q, mode, asker, me, follows });
    if (!there && mode === 'apart' && before) { const name = before.q.people[before.me], i = q.people.indexOf(name); S.again = [name, before.said]; if (!asker && i >= 0) { S.me = i; S.draft = before.said; } }       // begun again: nobody has to write twice
    if (!there && mode === 'table' && q.kind === 'draw') q.people.forEach((_, i) => hold(i, null));
    if (text) S.sent = Moment.take(S, text).key || S.sent; keep(); show(true);
  }
  const hold = (i, answer) => { const s = Moment.seal(S.q, i, answer); S.seals.push(s.code); S.held[i] = s.key; };

  /* ---- answering --------------------------------------------------------------------------- */

  const who = (some) => el('p', { className: 'row names' }, some.map((i) => button(S.q.people[i], () => { S.me = i; if (S.again && S.again[0] === S.q.people[i]) S.draft = S.again[1]; keep(); show(true); }, 'quiet')));
  const look = () => button('I only look on', () => { S.me = -1; keep(); show(true); }, 'quiet');
  const title = () => el('p', { className: 'question', textContent: S.q.pairs ? 'Say back what another one meant.' : S.q.ask });
  function questionView() {
    const q = S.q, other = q.pairs && q.pairs[S.me]; if (q.pairs) return [el('p', { className: 'question', textContent: `What did ${q.people[other]} mean? Say it in your own words.` }), el('div', { className: 'reading' }, p(q.before[other]), p(`${q.people[other]}, on “${q.ask}”`, 'soft small'))];
    if (!q.before) return title();
    const mixed = Moment.inside.chanceFrom(Moment.inside.markOf(q), [])('shown').order(q.people.length).map((i) => q.before[i]);           // no one comes first here either
    const was = q.kind === 'words' ? mixed : q.kind === 'number' ? [mixed.sort((a, b) => a - b).map(num).join(', ') + (q.unit ? ' ' + q.unit : '')] : [q.options.map((o, i) => [o, q.before.filter((a) => a === i).length]).filter((x) => x[1]).map(([o, k]) => `${o} (${k})`).join(', ')];
    return [title(), el('div', { className: 'reading' }, p('You all have seen what came the last time:', 'soft small'), was.map((t) => p(t)))];
  }
  function answerView(m) {
    const q = S.q, name = q.people[S.me], table = S.mode === 'table', note = el('p', { className: 'warn row' }), draft = (v) => { if (!table) { S.draft = v; keep(); } }; let read, control;
    if (q.kind === 'number') { const i = el('input', { inputMode: 'decimal', autocomplete: 'off', ariaLabel: 'Your number', value: S.draft, oninput: () => draft(i.value), onkeydown: (e) => { if (e.key === 'Enter') go(); } }); read = () => i.value; control = el('div', { className: 'number' }, i, q.unit ? el('span', { textContent: q.unit }) : null); }
    else if (q.kind === 'choice') { let v = S.draft || null; read = () => { if (v === null) throw new Error('Choose one of them.'); return v; }; control = pickOne('answer', 'Your answer', v, q.options.map((o, i) => [String(i), o]), (x) => { v = x; draft(x); }); }
    else if (q.kind === 'draw') { read = () => ''; control = p('There is nothing to write. By sealing you add your share of chance.', 'soft'); }
    else { const t = el('textarea', { rows: 5, maxLength: Moment.LONGEST, ariaLabel: 'Your answer', value: S.draft, oninput: () => draft(t.value) }); read = () => t.value; control = t; }
    const go = (sure) => {
      try {
        const a = sure ?? read(); if (sync() && S.mine) { show(true); return; }                              // it was answered in another tab
        if (table) { hold(S.me, a); S.me = null; } else { const s = Moment.seal(q, S.me, a); Object.assign(S, { mine: s, said: String(a), draft: '' }); S.seals.push(s.code); } put(CARRY, null); keep(); show(true);
      } catch (e) { note.replaceChildren(e.message, ...(e.ways || []).map((x) => button('Seal ' + num(x), () => go(x), 'quiet'))); }
    };
    const carry = get(CARRY), used = carry && carry.kind === q.kind && !q.pairs ? button(`Take the answer of the finished moment: ${short(carry.text, 50)}`, () => { const f = control.querySelector('input') || control; f.value = carry.value; draft(f.value); }, 'quiet') : null;
    const given = m.opened.some(Boolean), not = button(`I am not ${name}`, () => { S.me = null; S.draft = ''; keep(); show(true); }, 'quiet');
    const there = !table && m.seals[S.me] ? el('div', { className: 'found' }, p('There is a sealed answer in your name already. If it is yours, go on in the browser where you wrote it, because its key is only there. ' + (given ? 'Keys have been given, so a new answer cannot count any more.' : 'If you seal a new one here, the later one counts.'), 'warn'), look()) : null;
    if (there && given) return [el('p', { className: 'row soft' }, name, not), questionView(), there, foot()];
    return [el('p', { className: 'row soft' }, `${name}, ${table ? 'only you are looking now.' : 'you answer alone.'}`, not), questionView(), S.follows ? p('The others press the same line under their answers. Then they have this question too.', 'soft small') : null, there, control, used, note,
      el('p', { className: 'row' }, button('Seal it', () => go()), el('span', { className: 'soft small', textContent: 'After that it cannot be changed.' })), table ? null : foot()];
  }

  function tableView(m) {
    const q = S.q, left = those(m.sealed, false), draw = q.kind === 'draw';
    if (!left.length) return [el('h2', { textContent: draw ? 'Ready to draw.' : 'All are sealed.' }), p(draw ? `This device draws. ${q.options ? 'Each thing on the list' : 'Everyone'} has the same chance.` : 'Nothing can be changed any more, and no one has seen anything yet.'), el('p', {}, button(draw ? 'Draw' : 'Open', () => { S.keys = q.people.map((_, i) => Moment.keyCode(q, i, S.held[i], m.seals)); keep(); show(true); }))];
    if (S.me !== null) return answerView(m); const first = left.length === q.people.length;
    return [p(q.pairs ? 'Say back what another one meant.' : q.ask, 'soft'), el('h2', { textContent: first ? 'Who begins?' : 'Sealed. Who is next?' }), p('Give the device to them and look away. Press your own name when you have it.'), who(left), back(), trouble(m, left)];
  }

  /* ---- over a chat -------------------------------------------------------------------------- */

  /* What is sent stands above its button. first: what has to happen before it may be sent. */
  function send(label, text, first) {
    const box = el('div', { className: 'code', textContent: text, hidden: !text });
    const ready = () => { if (!text) { text = first(); box.textContent = text; box.hidden = !text; if (!text) show(); } return !!text; };
    const after = () => { if (!first) return; const m = Moment.stand(S); if (m.state === 'open') show(true); else people(m); };
    const b = button(label, async () => {
      if (!ready()) return; let done = true; try { await navigator.clipboard.writeText(text); } catch { const r = document.createRange(), s = getSelection(); r.selectNodeContents(box); s.removeAllRanges(); s.addRange(r); done = document.execCommand('copy'); }
      b.textContent = done ? 'Copied. Now paste it into the chat.' : 'It is marked. Copy it by hand.'; setTimeout(() => { b.textContent = label; }, 4000); after();
    });
    const share = navigator.share && matchMedia('(pointer: coarse)').matches ? button('Send it', async () => { if (!ready()) return; try { await navigator.share({ text }); } catch { /* not sent after all */ } after(); }, 'quiet') : null;
    return el('div', {}, box, el('p', { className: 'row' }, b, share));
  }
  function questionText() {
    const q = S.q, code = Moment.questionCode(q), all = list(q.people), site = /^https?:/.test(location.protocol) && location.href.split('#')[0], link = site && code.length < 1800 ? site + '#' + code : null;
    return `“${short(q.ask, 300)}”\n${all}: ${q.kind === 'draw' ? 'take part in this draw.' : q.pairs ? 'each says back what another one meant.' : 'answer this alone. No one sees an answer until all have answered.'}\n${link || `Open ${site || 'moment.html'}, press “I was asked” and paste this message.\n` + code}`;
  }
  const sealText = () => word('Sealed answer of ') + `${S.q.people[S.me]}. No one can read it yet.\n${S.mine.code}`;
  /* The message with the key carries all sealed answers and keys that are here, as long as it stays short enough for a chat. */
  function keyText() {
    const was = S.fixed, g = Moment.give(S); if (!g) return ''; if (!was) keep(); const m = Moment.stand(S), left = those(m.opened, false), all = g.all.join('\n'), whole = all.length < 3500 && m.state !== 'broken', name = S.q.people[S.me];
    return `${!whole ? `Key of ${name}, with ${word('the sealed answer')} once more.` : left.length ? `Key of ${name}. Still missing: ${left.length === 1 ? 'the key' : 'the keys'} of ${names(left)}. Copy this message and paste it into Moment.` : 'All keys are in this message. Copy it and paste it into Moment: everything opens.'}\n${whole ? all : g.own.join('\n')}`;
  }

  function apartView(m, hint) {
    const q = S.q, me = S.me, part = me !== null && me >= 0, steps = el('ol', { className: 'steps' }), step = (text, past, ...kids) => steps.append(el('li', { className: past ? 'past' : '' }, el('h3', { textContent: word(text) }), ...kids.filter(Boolean)));
    if (me === null) {
      if (S.asker) step('Send this question into the chat.', false, send('Copy the question', questionText()), location.protocol === 'file:' ? p('The others need the file moment.html too. Send it along the first time.', 'soft small') : null);
      step(S.asker ? 'Then answer it yourself. Who are you?' : 'Who are you?', false, who(q.people.map((_, i) => i)), look());
      return [title(), S.asker ? null : p(q.kind === 'draw' ? 'Everyone adds a share of chance. When all have done so, the lots are drawn, the same for everyone.' : 'Everyone answers alone. Nobody sees anything until all have answered. Then all of it opens at once.'), steps, foot()];
    }
    if (part && !S.mine) return answerView(m);
    const all = m.sealed.every(Boolean), left = those(all ? m.opened : m.sealed, false).filter((i) => !(all && i === me)), may = S.fixed || (part && all && !m.trouble.length && !m.twin), note = el('p', { className: 'small' }), have = those(m.opened, true).filter((i) => i !== me);
    const area = () => el('div', {}, pasteArea('', (text) => {
      if (!text.trim()) return; sync(); const r = Moment.take(S, text); if (r.key) S.sent = true; if (r.codes) { keep(); show(false, hintOf(r)); } else { note.className = 'small warn'; note.textContent = hintOf(r); }
    }), note);
    if (hint) { note.className = 'small warn'; note.textContent = hint; } else if (left.length && (may || !part || !all)) { note.className = 'small soft'; note.textContent = `Not here yet: ${all ? (left.length === 1 ? 'the key of ' : 'the keys of ') : ''}${names(left)}.${!all && m.opened.some(Boolean) ? ' But someone has given a key already, so all sealed answers must be in the chat. Copy the whole chat.' : ''}`; }
    if (part && (!all || m.twin)) step(m.twin ? 'Send your sealed answer once more.' : 'Your answer is sealed. Send it into the chat.', false, send(word('Copy my sealed answer'), sealText()));
    if (all && !m.twin) step(m.trouble.length ? 'All sealed answers are here.' : 'All sealed answers are here. Nothing can be changed any more.', true);
    if (part && may) step(m.trouble.length ? 'Your key, if you have not sent it yet.' : left.length ? 'Now send your key into the chat.' : 'All other keys are here. Send yours, and everything opens.', false, S.fixed ? null : p(word('Your key opens your answer. It has not left this device until now. Your sealed answer goes with it.') + (left.length && q.people.length > 2 ? ` ${have.length ? `Keys that are here: ${names(have)}. If the chat shows another one` : 'No other key is here yet. If the chat shows one'}, paste that message too before you send yours.` : ''), 'soft small'), send('Copy my key', S.fixed ? keyText() : '', keyText));
    if (!all || left.length || !may) step(!all ? 'When the others have sent theirs, copy the whole chat and paste it here, or one message after the other.' : may || !part ? 'When the others have sent their keys, copy the last message and paste it here. If something is still missing, copy the whole chat.' : 'Copy the whole chat once more and paste it here.', false, area());
    return [title(), trouble(m), steps, p(keeps ? 'You may close this page. The moment waits in this browser, on this device.' : 'This browser keeps nothing. Leave the page open until the moment has opened.', 'soft small'), foot()];
  }
  /* what was in the pasted text, where that needs a word */
  function hintOf(r) {
    const m = Moment.stand(S), says = []; if (m.state === 'open') return '';
    if (r.broken) says.push(BROKEN);
    if (r.other) says.push(r.codes ? 'Some of it belongs to another question and was left out.' : 'This belongs to another question. Compare the words of the question with the others.');
    if (r.codes && !r.fresh) says.push('There was nothing new in it.'); if (!r.codes && !r.other && !r.broken) says.push('There is no code in this text.');
    if (m.state === 'sealing' && S.mine && r.codes > 1 && !r.mine) says.push(word('Your own sealed answer was not in it. Have you sent it?'));
    const left = those(m.state === 'sealing' ? m.sealed : m.opened, false).filter((i) => m.state === 'sealing' || i !== S.me); if (says.length && left.length) says.push(`Not here yet: ${names(left)}.`); return says.join(' ');
  }
  /* what does not agree, and who sealed twice */
  function trouble(m, absent) {
    const of = (what) => names(m.trouble.filter((t) => t.what === what).map((t) => t.who)), late = names(m.late), twice = names(m.twice.filter((i) => !m.late.includes(i))), x = of('no answer') || of('does not open') || of('not in step'); let say = '', stuck = true;
    if (m.twin) { say = 'There is another sealed answer in your name, and it came later than yours. If it was you, in another browser, go on there. If not, ask in the chat who sent it, send yours once more, because the later one counts, and paste the whole chat again. Until then your key stays here.'; stuck = false; }
    else if (m.state === 'broken' && late) say = `Another sealed answer in the name of ${late} came after a key had been given. It does not count, and the keys do not fit together any more. Nothing is opened.`;
    else if (of('no answer')) say = `What was sealed in the name of ${x} is not an answer to this question. It was not made with this page. Nothing is opened.`;
    else if (of('does not open')) say = `The key in the name of ${x} does not open the sealed answer. Ask ${x} to send the key once more. Until then nothing is opened.`;
    else if (of('not in step')) say = `The key in the name of ${x} was given for other sealed answers than the ones here. Copy the whole chat and paste it once more. If this stays, begin it again. Until then nothing is opened.`;
    else if (late) say = `Another sealed answer in the name of ${late} came after a key had been given. It does not count.`;
    else if (m.twice.includes(S.me) && S.mine) say = 'There are two sealed answers in your name. Yours came later and counts.'; else if (twice && m.state !== 'open') say = `There is more than one sealed answer in the name of ${twice}. The later one counts. Ask in the chat who sent them.`; if (!m.trouble.length) stuck = false;
    if (!absent) return [say ? p(word(say), 'warn') : null, stuck ? el('p', {}, button('Begin it again', anew, 'quiet')) : null];
    return el('details', {}, el('summary', { textContent: 'Someone is not here' }), p('A moment opens only with everyone who is in it. You can go on without those who have not sealed. What is sealed stays sealed.', 'soft'), el('p', { className: 'row' }, S.q.people.length - absent.length > 1 && !S.q.pairs ? button(`Go on without ${names(absent)}`, () => { const w = Moment.without(S); forget(); S = Object.assign(NEW(), w, { mode: 'table' }); keep(); show(true); }, 'quiet') : null, button('Begin it again', anew, 'quiet'), leave()));
  }
  /* the same question from the start: with the same people when it looks back on something, else open to be changed */
  function anew() {
    const q = S.q; if (q.before) { start(Moment.question({ ...q, id: null }), S.mode, { asker: true }); return; }
    form = { ask: q.ask, kind: q.kind, unit: q.unit || '', options: (q.options || []).join('\n'), draw: q.draw || 'one', people: q.people.join(', '), mode: S.mode }; put(FORM, form, 'sessionStorage'); S = NEW(); way = 'ask'; show(true);
  }
  const leave = () => button('Leave this moment', () => { if (!confirm(S.mine ? 'Leave it for good? This device then forgets your key, and without your key no one can open this moment.' : S.held.length ? 'Leave it? What has been sealed so far is lost.' : 'Leave it? This device then forgets this moment.')) return; forget(); S = NEW(); show(true); }, 'quiet');
  const foot = () => [back(), el('details', {}, el('summary', { textContent: 'Something is missing or went wrong' }), S.me === null && S.asker ? null : [p('Someone has not got the question? Send it once more.', 'soft'), send('Copy the question', questionText())], p('Someone does not answer, or has lost their key? A moment opens only with everyone who is in it. Begin it again, without them if you like. The others then send their answers once more.', 'soft'), el('p', { className: 'row' }, button('Begin it again', anew, 'quiet'), leave())), button('Ask or answer something else', () => { S = NEW(); show(true); }, 'quiet')];

  /* ---- open -------------------------------------------------------------------------------- */

  function openView(m) {
    const q = S.q, time = new Date(S.opened).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }), nth = ['', '', 'second', 'third'][q.round] || q.round + 'th';
    return [S.mine && !S.sent ? el('div', { className: 'reading' }, p('Paste your key into the chat now, if you have not done so. Without it the others cannot open this.', 'warn'), send('Copy my key', keyText()), button('It is sent', () => { S.sent = true; keep(); show(); }, 'quiet')) : null,
      el('p', { className: 'question', textContent: q.pairs ? 'What each understood' : q.ask }), p(q.kind === 'draw' ? `Drawn at ${time}.` : `Opened at ${time}, all at once.${q.round ? ` The ${nth} time this was asked.` : ''}`, 'soft small'), trouble(m),
      q.kind === 'draw' ? drawnView(m) : q.kind === 'number' ? numberView(m) : q.kind === 'choice' ? chosenView(m) : wordsView(m), S.mine && S.sent ? el('details', {}, el('summary', { textContent: 'The others cannot open it yet?' }), p('Send this once more. Everything is in it.', 'soft'), send('Copy all keys', keyText())) : null, afterView(m)];
  }
  function wordsView(m) {
    const q = S.q, by = (i) => q.people[i], one = (i) => (q.pairs ? [el('p', { className: 'old', textContent: `${by(q.pairs[i])} wrote: ${q.before[q.pairs[i]]}` }), p(m.answers[i]), p(`${by(i)} understood it so. ${by(q.pairs[i])}, is that what you meant?`, 'by')]
      : [p(m.answers[i]), p(by(i), 'by'), q.before ? el('p', { className: 'old', textContent: q.before[i] === m.answers[i] ? 'The same as before.' : 'Before: ' + q.before[i] }) : null]);
    return el('ul', { className: 'answers' }, m.order.map((i) => el('li', {}, one(i))));
  }
  function numberView(m) {
    const q = S.q, v = m.answers, g = Moment.together(v).gather, unit = q.unit ? ' ' + q.unit : '', all = q.before ? v.concat(q.before) : v, lo = Math.min(...all), hi = Math.max(...all), order = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
    const W = Math.max(300, Math.min(576, stage.clientWidth || 576)), crowd = v.length > 12, R = crowd ? 4 : 6, at = (x) => (hi === lo ? W / 2 : 14 + ((W - 28) * (x - lo)) / (hi - lo)), pen = document.createElement('canvas').getContext('2d'); pen.font = '12.5px Inter, sans-serif';
    /* names stand in rows where they would touch; a crowd is dots upon dots, and its names are in the list below */
    const rows = [], place = [], name = (i) => short(q.people[i], 26), step = crowd ? 2 * R + 1.5 : 21;
    for (const i of order) { const w = crowd ? 2 * R + 1 : pen.measureText(name(i)).width + 14, c = crowd ? at(v[i]) : Math.max(w / 2, Math.min(W - w / 2, at(v[i]))); let r = 0; while (rows[r] > c - w / 2) r++; rows[r] = c + w / 2; place[i] = { r, c, w }; }
    const base = (crowd ? 12 : 34) + step * rows.length, pic = svg('svg', { class: 'axis', viewBox: `0 0 ${W} ${base + 42}`, role: 'img', 'aria-label': 'All answers on one line. They are written out below.' }), line = (x1, y1, x2, y2, more) => pic.append(svg('line', { x1, y1, x2, y2, 'stroke-width': 1, ...more }));
    if (g) pic.append(svg('rect', { class: 'gather', x: at(g.from) - 12, y: 0, width: at(g.to) - at(g.from) + 24, height: base + 12, rx: 6 }));
    line(0, base, W, base);
    if (q.before && !crowd) v.forEach((x, i) => { const a = at(q.before[i]), b = at(x); if (a !== b) pic.append(svg('path', { class: 'old', d: `M${a},${base + 7} C${a},${base + 20} ${b},${base + 20} ${b},${base + 7}` }), svg('circle', { cx: a, cy: base, r: 3.5, fill: 'var(--field)', stroke: 'var(--soft)' })); });
    if (!crowd) { v.forEach((x, i) => { if (place[i].r) line(at(x), base - 8, at(x), base - 14 - step * place[i].r, { 'stroke-width': .5, opacity: .35 }); }); v.forEach((x, i) => pic.append(svg('text', { class: 'name' + (place.some((o, j) => o.r > place[i].r && Math.abs(at(v[j]) - place[i].c) < place[i].w / 2) ? (g && g.who.includes(i) ? ' over in' : ' over') : ''), x: place[i].c, y: base - 18 - step * place[i].r, 'text-anchor': 'middle' }, name(i)))); }
    const dots = v.map(() => svg('circle', { class: 'dot', cx: W / 2, cy: base, r: R })); pic.append(...dots, svg('text', { x: 0, y: base + 38 }, num(lo) + unit), svg('text', { x: W, y: base + 38, 'text-anchor': 'end' }, hi === lo ? '' : num(hi) + unit));
    requestAnimationFrame(() => requestAnimationFrame(() => dots.forEach((d, i) => { const x = at(v[i]), y = base - (crowd ? step * place[i].r : 0); d.style.cx = x + 'px'; d.style.cy = y + 'px'; d.setAttribute('cx', x); d.setAttribute('cy', y); })));
    return [pic, p(Moment.tell(q, v, num).join(' ')), el('ul', { className: 'list' }, order.map((i) => el('li', { textContent: `${num(v[i])}${unit}, ${q.people[i]}${q.before && q.before[i] !== v[i] ? ` (before: ${num(q.before[i])})` : ''}` })))];
  }
  function chosenView(m) {
    const q = S.q, by = q.options.map((o, i) => ({ o, i, who: those(m.answers.map((a) => a === i), true) })), was = (j) => (q.before && q.before[j] !== m.answers[j] ? ` (before: ${short(q.options[q.before[j]], 40)})` : '');
    return el('ul', { className: 'chosen' }, by.sort((a, b) => b.who.length - a.who.length || a.i - b.i).map((x) => el('li', {}, el('span', { textContent: x.o }), el('span', { className: 'dots' }, x.who.length ? x.who.map((j) => el('b', { textContent: q.people[j] + was(j) })) : 'no one'))));
  }
  function drawnView(m) {
    const q = S.q, d = m.drawn, n = q.people, fair = p(S.mode === 'table' ? 'Drawn by this device. Each had the same chance.' : 'Made from everyone’s share of chance together. No one could choose it.', 'soft small'), whole = d.to && d.to.map((t, i) => el('li', { textContent: `${n[i]} gives to ${n[t]}` }));
    if (q.draw === 'one') return [el('p', { className: 'drawn', textContent: (q.options || n)[d.one] }), fair];
    if (q.draw === 'order') return [el('ol', { className: 'list' }, d.order.map((i) => el('li', { textContent: n[i] }))), fair];
    if (S.mode === 'apart' && S.me !== null && S.me >= 0) return [el('p', { className: 'drawn', textContent: `You give to ${n[d.to[S.me]]}.` }), p('Keep it to yourself. The others see their own name first as well.', 'soft'), el('details', {}, el('summary', { textContent: 'Show the whole circle' }), el('ul', { className: 'list' }, whole)), fair];
    const box = el('div'), cover = () => box.replaceChildren(p('Press your own name. The others look away.'), el('p', { className: 'row names' }, n.map((x, i) => button(x, () => box.replaceChildren(el('p', { className: 'drawn', textContent: `${x} gives to ${n[d.to[i]]}.` }), el('p', {}, button('Cover it', cover))), 'quiet'))));
    cover(); return [box, fair];
  }

  function afterView(m) {
    const q = S.q, box = el('div', { className: 'after' }), add = (text, f) => box.append(button(text, f, 'quiet')), apart = S.mode === 'apart';
    const go = (nq) => { last = S; forget(); start(nq, last.mode, { me: apart ? last.me : null, follows: apart }); }, end = (f) => () => { last = S; forget(); S = NEW(); f(); show(true); };
    if (q.kind !== 'draw' && !q.pairs) add('Ask once more, now that all have seen this', () => go(Moment.next.again(q, m)));
    if (q.kind === 'words' && !q.pairs) add('Let each say back what another one meant', () => go(Moment.next.back(q, m)));
    let choose = null; if (q.kind === 'words' && !q.pairs) try { choose = Moment.next.choose(q, m, `Which of these answers do you choose? (${short(q.ask, 300)})`); add('Choose among these answers', () => go(choose)); } catch { /* all said the same */ }
    if (q.kind !== 'draw' && !q.pairs) add('Take this answer into a wider moment', end(() => {
      const t = Moment.together(q.kind === 'number' ? m.answers : [0]).middle, text = q.kind === 'number' ? num(t) + (q.unit ? ' ' + q.unit : '') : q.kind === 'choice' ? most(q, m) : `all ${q.people.length} answers`;
      put(CARRY, { kind: q.kind === 'number' ? 'number' : 'words', value: q.kind === 'number' ? Moment.inside.plain(t) : q.kind === 'choice' ? text : m.order.map((i) => m.answers[i]).join('\n').slice(0, Moment.LONGEST), text }); Object.assign(form, { ask: q.ask, kind: q.kind === 'number' ? 'number' : 'words', unit: q.unit || '', people: '' }); way = 'ask';
    }));
    add('Keep a record', () => record(m)); add('Begin something new', end(() => { put(CARRY, null); })); return box;
  }
  const most = (q, m) => { const c = q.options.map((_, i) => m.answers.filter((a) => a === i).length), top = Math.max(...c); return q.options.filter((_, i) => c[i] === top).join(' or '); };
  function record(m) {
    const q = S.q, n = q.people, time = new Date(S.opened), key = S.mine && Moment.give(S).key, L = ['EPIMYSTIC MOMENT', '', q.pairs ? 'What each understood: ' + q.ask : q.ask, 'Opened ' + time.toLocaleString(), ''];
    if (q.kind === 'draw') L.push(m.drawn.to ? m.drawn.to.map((t, i) => `${n[i]} gives to ${n[t]}`).join('\n') : 'Drawn: ' + (m.drawn.order ? m.drawn.order.map((i) => n[i]).join(', ') : (q.options || n)[m.drawn.one]));
    else m.order.forEach((i) => L.push(n[i] + (q.pairs ? ', saying back ' + n[q.pairs[i]] : '') + ': ' + Moment.said(q, m.answers[i])));
    const words = L.join('\n').replace(/moment(?=[QSK][0-9A-Za-z]{9})/g, 'moment ');                 // whatever someone wrote, only the codes below are codes
    const text = [words, '', 'This is a record. It is not the people, and not the moment. To check it, open Moment, press “I was asked” and paste all of this. Everything opens again from the sealed answers and their keys.', '', Moment.questionCode(q), ...m.seals.map((s) => s.code), ...m.fit, ...(key ? [key] : [])].join('\n').replace(/\r?\n/g, '\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })), a = el('a', { href: url, download: `moment ${[time.getFullYear(), time.getMonth() + 1, time.getDate(), time.getHours(), time.getMinutes()].map((x) => String(x).padStart(2, '0')).join('-')}.txt` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---- showing ----------------------------------------------------------------------------- */

  function show(jump, hint) {
    let view, m = null; if (!S.q) view = way === 'asked' ? askedView(hint) : askView();
    else { m = Moment.stand(S); if (m.state === 'open') { if (!S.opened) { S.opened = Date.now(); keep(); } view = openView(m); } else view = S.mode === 'table' ? tableView(m) : apartView(m, hint); }
    people(m); stage.replaceChildren(...[view].flat(9).filter(Boolean)); const carry = !S.q && way === 'ask' && get(CARRY); if (carry) $('stand').textContent = `Your group now answers with one voice: ${carry.text}. Its answer is offered to whoever writes for the group.`;
    if (jump) { scrollTo({ top: 0 }); const f = stage.querySelector('textarea, .number input'); if (S.q && f && !matchMedia('(max-width: 860px)').matches) f.focus(); else stage.focus({ preventScroll: true }); }
  }
  $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

  /* a question may come with the link, also into a page that is open already */
  function arrive() {
    const text = location.hash, r = Moment.read(text); if (!/^#moment/.test(text)) return false; history.replaceState(null, '', location.pathname + location.search);
    if (r.questions.length) start(r.questions[0], 'apart', { text }); else { S = NEW(); way = 'asked'; show(true, r.edition ? 'This question was made with a newer Moment. Ask for the newest link.' : 'This link was cut off on the way. Copy it again, or paste the whole message here.'); } return true;
  }
  addEventListener('hashchange', arrive); addEventListener('storage', (e) => { if (S.q && e.key === STORE + S.q.id && sync()) show(); });
  for (const x of kept()) if (x.opened && Date.now() - x.at > 30 * 86400000) put(STORE + x.q.id, null);
  form = Object.assign(form, get(FORM, 'sessionStorage')); if (!arrive()) { S = Object.assign(NEW(), kept()[0]); show(); }
})();
