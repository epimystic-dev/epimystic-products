/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page of Sheaf. All arithmetic is in sheaf.js; this file only shows and asks. Nothing is stored and nothing is sent. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null)); return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const many = (n, one, more) => (n === 1 ? '1 ' + one : n + ' ' + (more || one + 's'));
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  if (!Sheaf.sound()) { document.querySelector('main').replaceChildren(el('p', { className: 'warn', textContent: 'This browser does not calculate as it should. Sheaf will not start, so that no card is made that cannot be read again. Please try another browser.' })); return; }

  const S = { way: 'make', people: [{ name: '', cards: 1 }, { name: '', cards: 1 }, { name: '', cards: 1 }], need: 2, card: null, within: null, sets: [], kept: true, typed: ['', ''], cards: [], opened: [], found: null };
  const count = () => S.people.reduce((s, p) => s + p.cards, 0);
  const nameOf = (i) => S.people[i].name.trim() || 'Person ' + (i + 1);

  /* ---- the ring: people around an empty centre ------------------------------------------- */

  let turn = 0, clock = null;
  function ring(places, needed) {                                        // places: [{ label, here }]
    const n = places.length, R = 104, dots = $('dots'), rays = $('rays');
    dots.replaceChildren(); rays.replaceChildren();
    places.forEach((p, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n, x = R * Math.cos(a), y = R * Math.sin(a);
      rays.append(svg('line', { class: 'ray', x1: x * .9, y1: y * .9, x2: x * .12, y2: y * .12, pathLength: 1 }));
      dots.append(svg('circle', { class: 'place' + (p.here ? ' here' : ''), cx: x, cy: y, r: n > 16 ? 5 : 7.5 }));
      if (p.label && n <= 14) {
        const side = Math.abs(Math.cos(a)) < .3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        const t = svg('text', { x: x + (side === 'middle' ? 0 : side === 'start' ? 14 : -14), y: y + (side === 'middle' ? (y > 0 ? 24 : -16) : 4), 'text-anchor': side });
        t.textContent = p.label.length > 12 ? p.label.slice(0, 11) + '…' : p.label; dots.append(t);
      }
    });
    return { rays: [...rays.children], dots: [...dots.children].filter((d) => d.tagName === 'circle'), needed };
  }
  const light = (fig, on) => { fig.rays.forEach((r, i) => r.classList.toggle('on', on.includes(i))); $('centre').classList.toggle('on', on.length > 0 && on.length >= fig.needed); };

  /* While cards are being made the figure shows what "enough" means: a group comes together, the secret appears; they part, and it is gone. */
  function showMaking() {
    clearInterval(clock); clock = null;
    const places = S.people.flatMap((p, i) => Array.from({ length: p.cards }, (_, j) => ({ label: j ? '' : p.name.trim(), here: true })));
    const fig = ring(places, S.need), n = places.length;
    $('ringsays').textContent = `${n} cards around an empty centre. Any ${S.need} of them bring the secret back.`;
    $('ringtext').textContent = 'No one stands in the middle. What is held appears when enough come together, and is gone when they part.';
    const step = () => {
      const on = turn % 2 ? [] : pickSome(n, S.need, turn / 2); light(fig, on); turn++;
    };
    step();
    if (still.matches) light(fig, pickSome(n, S.need, 0)); else clock = setInterval(step, 2300);
  }
  const pickSome = (n, k, seed) => { const from = (seed * 2) % n, gap = 1 + (seed % Math.max(1, Math.floor((n - 1) / Math.max(1, k - 1)))); const out = new Set(); for (let i = from; out.size < k; i += gap) { while (out.has(i % n)) i++; out.add(i % n); } return [...out]; };

  function showBack(g) {
    clearInterval(clock); clock = null;
    const rank = (o) => (o.text !== undefined ? 2 : o.used ? 0 : 1);          // the set that gave the secret, else one that still waits
    const set = g && g.opened.concat(g.open).sort((a, b) => rank(b) - rank(a)).map((o) => ({ cards: o.used || o.cards, done: !!o.used }))[0];
    if (!set || !set.cards.length) { const fig = ring([{}, {}, {}], 9); light(fig, []); $('ringsays').textContent = 'No card is here yet.'; $('ringtext').textContent = 'The centre stays empty until enough cards are here.'; return; }
    const need = set.cards[0].need, here = set.cards.slice(0, need), places = Array.from({ length: need }, (_, i) => ({ here: i < here.length, label: here[i] ? 'card ' + here[i].number : '' }));
    const fig = ring(places, need); requestAnimationFrame(() => light(fig, set.done ? places.map((_, i) => i) : []));
    $('ringsays').textContent = `${here.length} of ${need} cards are here.`;
    $('ringtext').textContent = set.done ? 'Enough are here.' : `${many(need - here.length, 'card')} more of this set ${need - here.length === 1 ? 'is' : 'are'} needed.`;
  }

  /* ---- making ---------------------------------------------------------------------------- */

  function people() {
    $('people').replaceChildren(...S.people.map((p, i) => {
      const out = el('output', { textContent: p.cards }), unit = el('span', { className: 'unit', textContent: p.cards === 1 ? 'card' : 'cards' });
      const set = (d) => { p.cards += d; refresh(); people(); const [less, more] = $('people').children[i].querySelectorAll('.stepper button'); (d > 0 ? (more.disabled ? less : more) : less.disabled ? more : less).focus(); };
      const remove = () => { S.people.splice(i, 1); refresh(); people(); const next = $('people').children[Math.min(i, S.people.length - 1)].querySelector('.remove'); (next.disabled ? $('addperson') : next).focus(); };
      return el('li', {},
        el('input', { value: p.name, maxLength: 40, placeholder: 'Person ' + (i + 1), autocomplete: 'off', ariaLabel: 'Name of person ' + (i + 1), oninput: (e) => { p.name = e.target.value; refresh(); } }),
        el('span', { className: 'stepper', role: 'group', ariaLabel: 'Cards for person ' + (i + 1), title: 'Someone who keeps more cards carries more weight.' },
          el('button', { type: 'button', textContent: '−', ariaLabel: 'One card less', disabled: p.cards <= 1, onclick: () => set(-1) }), out, unit,
          el('button', { type: 'button', textContent: '+', ariaLabel: 'One card more', disabled: count() >= Sheaf.MOST, onclick: () => set(1) })),
        el('button', { type: 'button', className: 'remove', textContent: '×', ariaLabel: 'Remove person ' + (i + 1), disabled: S.people.length <= 2 && !(S.people.length === 2 && count() - p.cards >= 2), onclick: remove }));
    }));
    $('addperson').disabled = count() >= Sheaf.MOST;
  }

  function refresh() {
    const n = count(); S.need = Math.max(2, Math.min(S.need, n, Sheaf.MOST_NEEDED));
    $('need').textContent = `${S.need}`; $('needless').disabled = S.need <= 2; $('needmore').disabled = S.need >= Math.min(n, Sheaf.MOST_NEEDED);
    const weights = S.people.map((p) => p.cards), groups = Sheaf.enough(weights, S.need), few = groups && groups.length <= 12;
    $('enoughsays').textContent = few ? 'Enough together:' : `Any ${S.need} of the ${n} cards are enough together.`;
    $('enough').replaceChildren(...(few ? groups.map((g) => el('li', { textContent: list(g.map(nameOf)) + (g.length === 1 ? ', alone' : '') })) : []));
    const gone = Sheaf.toEnd(S.need, n), alone = S.people.map((_, i) => i).filter((i) => weights[i] >= S.need), must = gone > 1 ? Sheaf.cannotMiss(weights, S.need) : [];
    $('losssays').textContent = (alone.length ? `${list(alone.map(nameOf))} can ${alone.length > 1 ? 'each ' : ''}bring it back without anyone. ` : 'Anyone else learns nothing. ')
      + (must.length ? `Without ${must.map(nameOf).join(' or without ')} it cannot be brought back. ` : '')
      + (gone === 1 ? 'If a single card is lost, it is lost too.' : `It survives the loss of ${many(gone - 1, 'card')}. If ${gone} are lost, it is lost too.`);
    $('namesrow').hidden = S.people.filter((p) => p.name.trim()).length < 2;
    $('domake').textContent = `Make ${n} cards`;
    let size = ''; const what = S.card || $('what').value;
    try { const w = Sheaf.howLong(what); if (w) size = `${w} words on each card` + (w > 160 ? '. That is much to type back by hand.' : ''); } catch { size = ''; }
    $('size').textContent = size;
    showMaking();
  }

  function make() {
    $('makenote').textContent = '';
    const what = S.card || $('what').value, n = count();
    try {
      const cards = Sheaf.makeCards(what, S.need, n, $('own').value);
      /* before a card leaves the page: is each one whole, do all of them fit together, and do the groups that should be enough really bring it back?
         With very many groups, or a very long secret, it stops after two seconds and says how many it has tried. */
      const same = (r) => !r.problem && !r.wrong.length && (S.card ? r.card && r.card.values.join() === what.values.join() : r.text === what), end = performance.now() + 2000;
      for (const c of cards) { const r = Sheaf.readCard(c.words.join(' ')); if (!r.card || r.changed.length || r.card.values.join() !== c.values.join()) throw new Error('A card came out unreadable. Nothing was made.'); }
      let tried = 0, all = true; const test = (some) => { if (!same(Sheaf.bringBack(some))) throw new Error('The cards do not bring it back. Nothing was made.'); };
      test(cards); for (const some of Sheaf.choose(cards, S.need)) { if (tried === 3000 || performance.now() > end) { all = false; break; } test(some); tried++; }
      const people = S.people.map((p) => ({ name: p.name.trim(), cards: p.cards }));
      const set = { title: $('title').value.trim(), need: S.need, count: n, cards, people, owner: people.flatMap((p, i) => Array(p.cards).fill(i)), say: $('names').checked, within: S.within && { number: S.card.number, title: S.within.title }, date: new Date(),
        tried: S.need === n ? `Putting all ${n} together was tried, and it brought it back.` : `${all ? 'All ' : ''}${tried.toLocaleString('en')} ways of putting ${S.need} together were tried, and each brought it back.` };
      if (S.card) S.card.passed = true;
      S.sets.unshift(set); S.card = null; S.within = null; S.kept = false; $('what').value = ''; $('own').value = ''; whatShown();
      showMade();
    } catch (e) { $('makenote').textContent = e.message; }
  }

  const words = (c) => { const box = el('div', { className: 'words' }); for (let i = 0; i < c.words.length; i += 4) box.append(el('div', {}, el('i', { textContent: i / 4 + 1 }), ...c.words.slice(i, i + 4).map((w) => el('span', { textContent: w })))); return box; };
  const nameFor = (set, i) => (set.again ? '' : set.people[set.owner[i]].name);
  const headOf = (set, c) => `Card ${c.number}` + (set.again ? '' : ` of ${set.count}`);          // a card made again does not know how many there are
  /* What stands on a card besides its words: what it is worth, whom to ask for the others, and what to do with it. */
  function tells(set, c, i) {
    const out = [(set.again ? `Any ${set.need} cards of this set bring` : set.need === set.count ? `All ${set.count} cards of this set together bring` : `Any ${set.need} of the ${set.count} cards of this set bring`) + ' back what they hold. This card alone tells nothing.'];
    if (set.within) out.push(`What they hold is card ${set.within.number} of another set${set.within.title ? ', “' + set.within.title + '”' : ''}. It is needed together with other cards of that set.`);
    if (set.say) {
      const rest = set.people.filter((_, j) => j !== set.owner[i]), named = rest.filter((p) => p.name).map((p) => p.name + (p.cards > 1 ? ` (${p.cards} cards)` : '')), more = rest.length - named.length;
      if (named.length) out.push(`Cards of this set are also kept by ${list(more ? [...named, many(more, 'more person', 'more people')] : named)}.`);
    }
    return [...out, `To bring it back, open Epimystic Sheaf (sheaf.html), choose “Bring it back”, and type the ${c.words.length} words of ${set.need} cards.`];
  }
  const AFTER = 'HOW TO BRING IT BACK WITHOUT THE PROGRAM';              // from here on nothing is read back as words of the card
  function fileOf(set, c, i) {
    const rows = []; for (let r = 0; r < c.words.length; r += 4) rows.push(String(r / 4 + 1).padStart(2) + '  ' + c.words.slice(r, r + 4).join(' '));
    const how = METHOD.flatMap(([head, text, kinds]) => [`${head}. ${text}`, ...(kinds || []).map(([k, base, signs]) => `  kind ${k}, ${base}${k === 15 ? ',' : ':'} ${signs}`), '']);
    const lines = ['EPIMYSTIC SHEAF', ...(set.title ? [set.title] : []), headOf(set, c) + (nameFor(set, i) ? ', kept by ' + nameFor(set, i) : ''), '', ...tells(set, c, i), '', 'WORDS', ...rows, '', '', AFTER, '', ...how];
    return lines.map((t) => t.replace(/(.{1,96})(?: +|$)/g, '$1\r\n').trimEnd()).join('\r\n') + '\r\n';
  }
  function save(name, text) { const a = el('a', { href: 'data:text/plain;charset=utf-8,' + encodeURIComponent(text), download: name }); document.body.append(a); a.click(); a.remove(); }
  const told = (b, text) => { const old = b.dataset.says || b.textContent; b.dataset.says = old; b.textContent = text; setTimeout(() => { b.textContent = old; }, 1600); };
  async function copy(text, b) { try { await navigator.clipboard.writeText(text); told(b, 'Copied'); } catch { told(b, 'Not possible here. Select it by hand.'); } }

  function cardView(set, c, i) {
    const name = nameFor(set, i), box = el('article', { className: 'card' + (c.passed ? ' passed' : '') }, el('header', {}, el('b', { textContent: headOf(set, c) }), el('span', { className: 'soft', textContent: name ? 'for ' + name : '' })), words(c));
    box.append(el('p', { className: 'row' },
      el('button', { type: 'button', className: 'quiet', textContent: 'Copy', onclick: (e) => { S.kept = true; copy(c.words.join(' '), e.target); } }),
      el('button', { type: 'button', className: 'quiet', textContent: 'Save as a file', onclick: () => { S.kept = true; save(`${headOf(set, c).toLowerCase()}${set.title ? ', ' + set.title.replace(/[^\p{L}\p{M}\p{N} _-]/gu, '') : ''}.txt`, fileOf(set, c, i)); } }),
      c.passed ? el('span', { className: 'soft', textContent: 'Now held by further people. Destroy this one.' }) : el('button', { type: 'button', className: 'quiet', textContent: 'Let further people hold this card', onclick: () => within(set, c, i) })));
    return box;
  }
  /* The end of a set is a number, and it stands beside the set it belongs to. */
  function endOf(set) {
    if (set.again) return `If no one had a card ${set.cards[0].number} before, its set has one card more now, and one more must be destroyed to end it. If a lost card is found again, there are two of it, and they count as one.`;
    const gone = Sheaf.toEnd(set.need, set.count), passed = set.cards.filter((c) => c.passed);
    return `This set has ended when ${gone === set.count ? 'all' : 'any ' + gone} of its cards ${gone === 1 ? 'is' : 'are'} destroyed.` + passed.map((c) => ` Card ${c.number} counts as destroyed when the set that holds it has ended.`).join('');
  }
  function showMade() {
    const set = S.sets[0]; go('made');
    $('madesays').textContent = set.again ? `Card ${set.cards[0].number} is made.` : `${set.count} cards are made.`; $('tried').textContent = set.tried; $('print').textContent = set.again ? 'Print the card' : 'Print the cards';
    $('sets').replaceChildren(...S.sets.map((s) => el('div', { className: 'set' }, el('h3', { textContent: (s.again ? 'One card of a set made before' : s.title || 'A set without a name') + (s.within ? ', holding a card of another set' : '') }), el('p', { className: 'soft small', textContent: endOf(s) }), ...s.cards.map((c, i) => cardView(s, c, i)))));
    paper(); clearInterval(clock); clock = null;
    const fig = ring(set.cards.map((c, i) => ({ here: true, label: nameFor(set, i) })), 99); light(fig, []);
    $('ringsays').textContent = set.again ? 'One card of its set.' : `${set.count} cards around an empty centre.`; $('ringtext').textContent = set.again ? 'It belongs to the others and changes nothing in them.' : 'It is with all of them now, and with none of them.';
    $('madesays').focus({ preventScroll: true }); scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  }
  function within(set, c, i) {
    const name = nameFor(set, i); S.card = c; S.within = set; S.people = [{ name: '', cards: 1 }, { name: '', cards: 1 }, { name: '', cards: 1 }]; S.need = 2;
    $('cardsays').textContent = `${headOf(set, c)}${set.title ? ' of “' + set.title + '”' : ''}${name ? ', kept by ' + name : ''}, will be held by further people. Enough of them together stand for this one card.`;
    $('title').value = ((name || headOf(set, c)) + (set.title ? ', ' + set.title : '')).slice(0, 60);
    whatShown(); go('make'); people(); refresh(); scrollTo({ top: 0 });
  }
  const whatShown = () => { $('whatfield').hidden = !!S.card; $('cardfield').hidden = !S.card; };

  function paper() {
    document.body.classList.toggle('cards', S.sets.length > 0);
    $('paper').replaceChildren(...(S.sets[0]?.again ? S.sets.slice(0, 1) : S.sets).flatMap((set) => set.cards.flatMap((c, i) => (c.passed ? [] : [sheet(set, c, i)]))));
  }
  function sheet(set, c, i) {
    const name = nameFor(set, i), day = set.date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), p = (className, textContent) => el('p', { className, textContent });
    return el('div', { className: 'sheet' },
      el('div', { className: 'top' }, el('div', {}, el('b', { textContent: 'EPIMYSTIC SHEAF' }), el('span', { textContent: [set.title, headOf(set, c), day].filter(Boolean).join(', ') }))),
      el('h2', { textContent: set.title || headOf(set, c) }),
      el('p', { textContent: (set.title ? headOf(set, c) : '') + (name ? (set.title ? ', kept by ' : 'Kept by ') + name : '') }),
      words(c), ...tells(set, c, i).map((t) => p('foot', t)),
      el('div', { className: 'method' }, el('h3', { textContent: 'For whoever has to do without the program: how to bring it back' }),
        ...METHOD.flatMap(([head, text, kinds]) => [el('p', {}, el('b', { textContent: head + '. ' }), text), kinds ? el('div', { className: 'kinds' }, ...kinds.map(([k, base, signs]) => el('p', {}, el('i', { textContent: k }), ' ', el('i', { textContent: base }), ' ', el('span', { textContent: signs })))) : null].filter(Boolean))));
  }
  /* The method, for someone who has a card and nothing else. Readers who had only this text wrote programs from it; what they stumbled over is
     said now. The step no check covers has two examples, because one alone lets a mistake pass. Whoever changes sheaf.js has to change this
     too: tests/test.js brings real cards back by these words and by this list of kinds alone. */
  const EX = Sheaf.EXAMPLE, METHOD = [
    ['Words', 'Each word is a number from 0 to 4095: first letter × 256 + second × 64 + third × 4 + fourth. The first and third letters count by their place in b d f g h j k l m n p r s t v z, from 0 to 15, the second and fourth by their place in a i o u, from 0 to 3. Read from left to right, row after row. The small numbers only count the rows.'],
    ['A card', 'Word 1 is 512 + 32 × (cards needed − 1) + the number of the card. Words 2 and 3 are the same on all cards of one set. The last four words serve only to find misread words. The words between are the part of the secret that this card holds.'],
    ['Special arithmetic', 'Only for “Bringing back” and “Misread words”. In it, + is the exclusive or of the bits. To multiply, take the bits of both numbers as coefficients of polynomials in x, the lowest bit as the one without x, multiply these modulo 2, and keep the remainder after division by x^12 + x^6 + x^4 + x + 1, which is the number 4179: 2 × 2048 = 83. To divide by a number, multiply by the one whose product with it is 1: 1 ÷ 2 = 2089.'],
    ['Bringing back', 'Take exactly as many cards of one set as are needed. The factor of a card is the product, over all the other cards taken, of (number of the other card) ÷ (number of this card + number of the other card). For each place between word 3 and the last four words, multiply the word of each card by the factor of that card and add the results. This gives one value for each place.'],
    ['Check', 'The last four values check the others. Take the SHA-256 of the seven signs sheaf-1, one byte each, followed by all the values before these four, two bytes each, high byte first. Its first two bytes, the next two, and so on, four pairs in all, each read high byte first and modulo 4096, are these four values.'],
    ['Reading', 'Write the values before these four as 12 bits each, highest bit first, in one row. The first 4 bits are the kind, the next 13 the count of signs. Then comes one large number, and after it only zeros. It takes as many bits as the largest number with that count of digits in the base of the kind: for 3 digits in base 10 that is 999, which takes 10 bits; in base 16 it is 4095, which takes 12. It can have thousands of bits: reckon with whole numbers of any length. Write it in that base with exactly that count of digits, the highest first, zeros in front included. Digit 0 is the first sign in the list of the kind, digit 1 the second. If digits are left over, or anything but zeros follows the number, the count of bits is wrong. Spaces and new lines at the ends belong to the text. The check does not cover this step: a mistake here gives a wrong text without any warning. So try both examples first.'],
    ['Kinds', 'Each list stands in the order of the digits: the first sign named is digit 0. The numbers of these signs in ASCII, only so that no sign is mistaken for another: new line 10, space 32, # 35, apostrophe 39, comma 44, hyphen 45, full stop 46, slash 47, colon 58, underscore 95.', [
      [0, 'base 256', 'bytes, to be read as UTF-8; the count is that of the bytes'], [1, 'base 10', '0 to 9'], [2, 'base 16', '0 to 9, space, hyphen, full stop, slash, colon, #'], [3, 'base 16', '0 to 9, a to f'], [4, 'base 16', '0 to 9, A to F'], [5, 'base 32', 'a to z, space, full stop, comma, hyphen, apostrophe, new line'],
      [6, 'base 40', '0 to 9, a to z, space, full stop, hyphen, underscore'], [7, 'base 38', '0 to 9, A to Z, space, hyphen'], [8, 'base 64', 'A to Z, a to z, 0 to 9, space, hyphen'], [9, 'base 96', 'the 95 signs of ASCII from space to ~, new line last'],
      [15, 'no text', 'but words 1, 2, 3 and so on of a card of another set, 12 bits each; the count says how many are given. The last four words of that card are not among them and are not needed: here everything after word 3 is its part of the secret. Use it with the cards that have the same words 2 and 3.']]],
    ['Misread words', 'In the special arithmetic all the words of a card, as the coefficients of a polynomial, the first as the highest and the last as the one without x, give 0 at 1, 2, 4 and 8. This finds one or two wrong words. For one word, try all 4096 numbers in each place until all four are 0. For up to four words whose places are known, the four conditions are four linear equations in the special arithmetic; solve them.'],
    ['Examples', `Two cards that are enough together: ${EX.cards.join(', and ')}. They are cards 1 and 3, with the factors 2088 and 2089. The values are ${EX.values.slice(0, -4).join(' ')} and, for the check, ${EX.values.slice(-4).join(' ')}. The kind is 7, the count 7, the large number takes 37 bits and is ${EX.number}. The text is ${EX.holds}. And for the step without a check: the values ${EX.second.values.join(' ')} are of kind 8, the count is 12, the large number takes 72 bits, and the text is ${EX.second.holds}.`],
  ];

  /* ---- bringing back --------------------------------------------------------------------- */

  const rowOf = (p) => `row ${Math.floor(p / 4) + 1}, word ${(p % 4) + 1}`;
  /* What stands in one field: a card as typed, a saved card, a whole sheet copied, or several of them. The method is left out, because its examples
     are cards too. Every sheet is read by itself, and what is only talk around the cards is no card. Gives a list, mostly of one. */
  const EXPLAINED = new RegExp('(?:HOW TO BRING IT BACK )?WITHOUT THE PROGRAM[\\s\\S]*?(?:' + EX.second.holds.replace(/ /g, '\\s+') + '|$)', 'gi');
  function readTyped(text) {
    const reads = text.replace(EXPLAINED, '\n').split(/EPIMYSTIC SHEAF|\bCard \d+/).map((t) => Sheaf.readCard(t.split('WORDS').at(-1))).filter((r) => !r.empty), cards = reads.filter((r) => r.card || r.values.filter((v) => v >= 0).length >= 12);
    return cards.length ? cards : reads.slice(-1);
  }
  function sayCard(r, text, wrong) {
    if (r.problem) {
      const v = r.values, n = v.length, like = n > 2 && S.cards.find((c) => c.values[1] === v[1] && c.values[2] === v[2]), full = like ? like.values.length : 0, lost = v.flatMap((x, p) => (x < 0 ? [p] : []));
      if (/[a-z]$/i.test(text) && lost.at(-1) === n - 1) lost.pop();         // the word that is being typed
      const where = lost.length ? ` Not readable: ${lost.slice(0, 6).map(rowOf).join('; ')}${lost.length > 6 ? ' and more' : ''}.` : '';
      if (full && n !== full) return `${many(n, 'word')}${n < full ? ' so far' : ''}. The cards of this set have ${full}.` + where;
      if (full) return `${n} words, but not a whole card. Too many words are misread, or rows are exchanged.` + where;
      return `${many(n, 'word')} so far. ` + (n % 4 === 0 && n >= 16 ? 'Not a whole card yet: either more rows follow, or too many words are misread.' : 'The card says how many it has.') + where;
    }
    const c = r.card, off = r.cards.filter((k) => wrong.some((w) => w.values.join() === k.values.join()));
    let s = r.cards.length > 1 ? `${r.cards.length} cards are here, and each is whole: ${list(r.cards.map((k) => 'card ' + k.number))}.`
      : (r.unsure ? `Card ${c.number} is filled in, but hardly anything is left to check it with. Compare it with the paper once more.` : `Card ${c.number} is whole.`) + ` ${c.need} of its set are needed.`;
    if (r.slip) s += ` A word was ${r.slip.kind === 'missing' ? 'left out' : 'written twice'} near ${rowOf(r.slip.place)}; that is mended.`;
    else if (r.changed.length) { const w = r.cards.flatMap((k) => k.words); s += ' Mended: ' + r.changed.map((p) => `${rowOf(p)} is ${w[p]}`).join('; ') + '.'; }
    return s + (off.length ? ` ${r.cards.length > 1 ? 'Card ' + off[0].number : 'It'} does not fit the others.` : '');
  }
  const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };           // a screen reader is told only what is new
  /* autocomplete off is not for comfort: without it the browser writes what stands in a field into files of its own, to bring the page back after a crash */
  function field(i) {
    const area = el('textarea', { rows: 3, value: S.typed[i], autocomplete: 'off', autocapitalize: 'off', autocorrect: false, spellcheck: false, ariaLabel: `Words of card ${i + 1}`, placeholder: 'kimu bado sovi lira …' });
    area.addEventListener('input', () => { S.typed[i] = area.value; table(); });
    return el('div', { className: 'typed' }, area, el('p', { role: 'status' }));
  }
  const typedView = () => $('typed').replaceChildren(...S.typed.map((_, i) => field(i)));
  function table() {
    const fields = S.typed.map(readTyped), reads = fields.flat(), cards = S.cards = reads.flatMap((r) => r.cards || []), g = Sheaf.gather(cards), lines = [], wrong = g.opened.flatMap((o) => o.wrong);
    fields.forEach((f, i) => { const p = $('typed').children[i].lastChild; say(p, f.map((r) => sayCard(r, S.typed[i], wrong)).join(' ')); p.classList.toggle('whole', f.length > 0 && f.every((r) => r.card && !r.unsure)); });
    if (cards.length > new Set(cards.map((c) => c.values.join())).size) lines.push('The same card is here twice. It counts once.');
    for (const o of g.opened) {
      if (o.card) lines.push(`${many(o.used.length, 'card')} together stand for card ${o.card.number} of another set. It has been laid with the others.`);
      for (const w of o.wrong) lines.push(`Card ${w.number} does not fit the others${o.twice.includes(w.number) ? ', and a second card with this number does' : ''}. Compare it with the paper once more. If every word is right, it is not a true card of this set.`);
      if (o.unclear) lines.push('Not all of these cards fit together, and the page cannot tell which are false.');
    }
    for (const o of g.open) {
      const weak = reads.filter((r) => r.unsure && o.cards.includes(r.card)).map((r) => r.card.number);
      if (o.problem === 'more') lines.push(`${many(o.need - o.have, 'card')} more ${g.open.length > 1 ? 'of the set of card ' + o.cards[0].number : 'of this set'} ${o.need - o.have === 1 ? 'is' : 'are'} needed.`);
      else if (o.problem === 'two answers') lines.push('These cards can bring back two different things. So one of them is false, and it was made by someone who had seen the secret. Nothing is shown. One more card of the set can tell which it is.');
      else if (o.problem === 'does not close') lines.push(`These cards do not fit together. At least one of them is misread, or is not a true card.${weak.length ? ` Look first at card ${list(weak)}, which could not be checked.` : ''} One more card of the set can tell which it is.`);
      if (o.twice.length) lines.push(`Two different cards say that they are card ${o.twice[0]}. One of them is misread, or is not a true card.`);
    }
    if (g.open.length > 1 && !g.texts.length) lines.push('Cards of different sets do not work together.');
    const was = S.found, back = g.opened.find((o) => o.text !== undefined); S.found = back ? g : null; S.opened = g.opened;
    const more = !back || g.texts.length > 1 || back.wrong.length || back.unclear ? '' : back.count > back.need ? `All ${back.count} cards of this set fit together.` : 'Exactly enough cards are here. One more would also show whether a false one is among them.';
    const said = JSON.stringify([lines, !!back, more]);
    if (S.said !== said) { S.said = said; $('state').replaceChildren(...lines.map((t) => el('p', { textContent: t })), ...(back ? [el('h2', { id: 'foundsays', textContent: 'It is back.' })] : []), ...(more ? [el('p', { className: 'soft', textContent: more })] : [])); }
    $('found').hidden = !back; if (back && (!was || was.texts.join('\0') !== g.texts.join('\0'))) $('texts').replaceChildren(...g.texts.map(textView)); if (!back) $('texts').replaceChildren();
    /* a lost card can be made again as soon as its own set is open, also when that set only stands for a card of another */
    const sets = g.opened.map((o) => o.id).join(); $('lostcard').hidden = !sets; $('ofwhich').hidden = g.opened.length < 2;
    if (S.which !== sets) { S.which = sets; $('which').replaceChildren(...(g.opened.length > 1 ? [el('option', { value: '', textContent: 'Please choose' })] : []), ...g.opened.map((o) => el('option', { value: o.id, textContent: o.card ? `the set that stands for card ${o.card.number} of another set` : 'the set that holds what is back' }))); }
    $('clearback').hidden = !S.typed.some((t) => t.trim());
    if (S.typed.every((t) => t.trim()) && S.typed.length < 40 && !S.found) { S.typed.push(''); $('typed').append(field(S.typed.length - 1)); }      // the other fields stay as they are, and so does the cursor
    showBack(g);
  }
  function textView(text) {
    const pre = el('pre', { className: 'hiddentext', textContent: 'It is covered. Look around you first.' }), show = el('button', { type: 'button', className: 'quiet', textContent: 'Show it' });
    show.onclick = () => { const on = pre.classList.toggle('hiddentext'); pre.textContent = on ? 'It is covered.' : text; show.textContent = on ? 'Show it' : 'Cover it'; };
    return el('div', { className: 'text' }, pre, el('p', { className: 'row' }, show, el('button', { type: 'button', className: 'quiet', textContent: 'Copy it', onclick: (e) => copy(text, e.target) }), el('button', { type: 'button', className: 'quiet', textContent: 'Make new cards for it', onclick: () => anew(text) })));
  }
  function anew(text) { $('what').value = text; $('what').classList.add('covered'); $('cover').textContent = 'Uncover it'; S.card = null; S.within = null; whatShown(); go('make'); refresh(); scrollTo({ top: 0 }); }
  function again() {
    $('againnote').textContent = '';
    try {
      const set = S.opened.length > 1 ? S.opened.find((o) => o.id === $('which').value) : S.opened[0]; if (!set) throw new Error('Say first of which set the card is.');
      const c = Sheaf.cardAgain(set.used, Number($('lost').value));
      S.sets.unshift({ again: true, need: c.need, cards: [c], date: new Date(), tried: `It belongs to the same set. ${c.need} cards are needed, as before.` }); S.kept = false; showMade();
    } catch (e) { $('againnote').textContent = e.message; }
  }

  /* ---- moving about ---------------------------------------------------------------------- */

  function go(way) {
    S.way = way === 'made' ? 'make' : way;
    document.querySelectorAll('.ways button').forEach((b) => b.setAttribute('aria-current', b.dataset.way === S.way));
    $('make').hidden = way !== 'make'; $('back').hidden = way !== 'back'; $('made').hidden = way !== 'made'; $('tocards').hidden = !S.sets.length;
    if (way === 'make') showMaking(); if (way === 'back') { if ($('typed').children.length !== S.typed.length) typedView(); table(); }
  }
  document.querySelectorAll('.ways button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.way === 'make' && S.sets.length && S.way !== 'make' && !S.card) showMade(); else go(b.dataset.way); }));
  $('tocards').firstChild.onclick = () => { S.card = null; S.within = null; whatShown(); showMade(); };
  $('what').addEventListener('input', refresh);
  $('cover').onclick = () => { const on = $('what').classList.toggle('covered'); $('cover').textContent = on ? 'Uncover it' : 'Cover what I type'; };
  $('cardcancel').onclick = () => { S.card = null; S.within = null; whatShown(); refresh(); };
  $('addperson').onclick = () => { S.people.push({ name: '', cards: 1 }); refresh(); people(); $('people').lastChild.querySelector('input').focus(); };
  $('needless').onclick = () => { S.need--; refresh(); }; $('needmore').onclick = () => { S.need++; refresh(); };
  $('domake').onclick = make; $('print').onclick = () => { S.kept = true; print(); };
  /* Clearing cannot be taken back, so it is asked once more, and says what it does not reach. */
  document.querySelectorAll('[data-clear]').forEach((b) => { b.onclick = () => {
    $('suresays').textContent = (S.sets.length ? 'This page cannot show the cards again after that. ' : 'What you typed, and what came back, will be gone from here. ') + (S.sets.length && !S.kept ? 'They have not been printed, saved or copied yet.' : 'What was printed, saved as a file or copied stays where it is.');
    $('sure').showModal();
  }; });
  $('doclear').onclick = () => { S.leaving = true; S.sets = []; S.typed = []; S.found = null; for (const id of ['what', 'own', 'title']) $(id).value = ''; for (const id of ['paper', 'sets', 'typed', 'texts']) $(id).replaceChildren(); location.reload(); };
  addEventListener('beforeunload', (e) => { if (!S.leaving && (!S.kept || (!S.found && S.typed.join('').length > 60))) e.preventDefault(); });      // cards not yet printed, or half typed
  $('another').onclick = () => { S.typed.push(''); $('typed').append(field(S.typed.length - 1)); table(); $('typed').lastChild.firstChild.focus(); };
  $('openfiles').onclick = () => $('files').click();
  /* Files written by other programs may hold two bytes for each letter; the first two bytes tell. */
  const decode = (b) => new TextDecoder(b[0] === 255 && b[1] === 254 ? 'utf-16le' : b[0] === 254 && b[1] === 255 ? 'utf-16be' : 'utf-8').decode(b);
  $('files').onchange = async (e) => {
    const files = [...e.target.files], large = files.filter((f) => f.size > 1e6), texts = await Promise.all(files.filter((f) => f.size <= 1e6).map(async (f) => decode(new Uint8Array(await f.arrayBuffer()))));
    $('filenote').textContent = large.length ? `${list(large.map((f) => f.name))} ${large.length > 1 ? 'are' : 'is'} too large to be a card.` : '';
    S.typed = S.typed.filter((t) => t.trim()).concat(texts); while (S.typed.length < 2) S.typed.push(''); e.target.value = ''; typedView(); table();
  };
  $('again').onclick = again;
  $('openlimits').onclick = () => { $('limits').showModal(); $('limits').scrollTop = 0; };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

  people(); refresh();
})();
