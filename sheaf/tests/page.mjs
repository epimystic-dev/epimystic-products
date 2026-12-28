/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The page itself, in a real browser: cards made, misread, nested, lost, brought back, printed.   node tests/page.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open } from '../../studio/browser.mjs';
const out = process.argv[2];                                            // a folder for pictures, if wanted
const b = await open(); let good = 0; const bad = []; const ok = (c, what) => { if (c) good++; else bad.push(what); };
try {
  const p = await b.page('sheaf/sheaf.html');
  const type = (sel, v, i = 0) => p.run((sel, v, i) => { const e = document.querySelectorAll(sel)[i]; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, sel, v, i);
  const click = (sel, i = 0) => p.run((sel, i) => document.querySelectorAll(sel)[i].click(), sel, i);
  const say = (id) => p.run((id) => document.getElementById(id).textContent, id);
  const secret = 'The blue key is under the third stone. 4711';
  await type('#what', secret); await type('#title', 'House safe');
  for (const [i, n] of ['Meera', 'Arun', 'Devi'].entries()) await type('#people input', n, i);
  await click('#addperson'); await type('#people input', 'Kiran', 3);
  await p.run(() => document.querySelectorAll('#people li')[0].querySelectorAll('.stepper button')[1].click()); await click('#needmore');
  ok(JSON.stringify(await p.run(() => [...document.querySelectorAll('#enough li')].map((x) => x.textContent))) === JSON.stringify(['Meera and Arun', 'Meera and Devi', 'Meera and Kiran', 'Arun, Devi and Kiran']), 'who is enough');
  if (out) await p.shot(path.join(out, 'sheaf-make.png'));
  await click('#domake'); ok(await say('madesays') === '5 cards are made.' && !(await say('makenote')), 'made'); ok((await say('tried')).startsWith('All 10 ways'), 'tried');
  ok(await p.run(() => document.getElementById('what').value) === '', 'the secret has left the field');
  const cards = await p.run(() => [...document.querySelectorAll('.card')].map((c) => [...c.querySelectorAll('.words span')].map((s) => s.textContent)));
  ok(cards.length === 5 && cards.every((c) => c.length % 4 === 0), 'five cards in full rows');
  if (out) { await p.shot(path.join(out, 'sheaf-made.png')); await p.pdf(path.join(out, 'sheaf-cards.pdf')); }

  /* card 5 is held by further people */
  await p.run(() => [...document.querySelectorAll('.card')][4].querySelectorAll('button')[2].click());
  ok((await say('cardsays')).startsWith('Card 5 of 5 of “House safe”, kept by Kiran'), 'a card is to be held'); await click('#domake');
  const inner = await p.run(() => [...document.querySelectorAll('.set')][0].querySelectorAll('.card').length); ok(inner === 3, 'three cards for one card');
  const deep = await p.run(() => [...[...document.querySelectorAll('.set')][0].querySelectorAll('.card')].map((c) => [...c.querySelectorAll('.words span')].map((s) => s.textContent)));

  await click('.ways button', 1); await type('.typed textarea', cards[0].join(' '), 0);
  ok((await p.run(() => document.querySelector('.typed p').textContent)) === 'Card 1 is whole. 3 of its set are needed.', 'one card is whole');
  ok((await say('state')).includes('2 cards more of this set are needed'), 'two more');
  const misread = cards[2].slice(); misread[6] = 'baba' === misread[6] ? 'bado' : 'baba'; misread[17] = '?';
  await type('.typed textarea', misread.map((w, i) => (i % 4 ? w : (i / 4 + 1) + '. ' + w.toUpperCase())).join(' '), 1);
  ok((await p.run(() => document.querySelectorAll('.typed p')[1].textContent)) === `Card 3 is whole. 3 of its set are needed. Mended: row 2, word 3 is ${cards[2][6]}; row 5, word 2 is ${cards[2][17]}.`, 'misread and mended');
  await type('.typed textarea', deep[0].join(' '), 2); await type('.typed textarea', deep[2].join(' '), 3);
  await p.until(() => !document.getElementById('found').hidden);
  ok((await say('state')).includes('2 cards together stand for card 5 of another set'), 'the nested card came back');
  ok(!(await say('texts')).includes('blue key'), 'covered until asked');
  await p.run(() => document.querySelector('.text button').click()); ok((await p.run(() => document.querySelector('.text pre').textContent)) === secret, 'the secret is back');
  await p.wait(1400); if (out) await p.shot(path.join(out, 'sheaf-back.png'));

  /* a lost card again */
  await type('#lost', '4'); await p.run(() => { const w = document.getElementById('which'); w.value = [...w.options].find((o) => o.textContent.includes('holds what is back')).value; }); await click('#again'); ok(JSON.stringify(await p.run(() => [...document.querySelector('#sets .card').querySelectorAll('.words span')].map((s) => s.textContent))) === JSON.stringify(cards[3]), 'card 4 again, word for word');

  /* a false card among true ones */
  await click('.ways button', 1); await p.run(() => { document.querySelectorAll('.typed textarea').forEach((t) => { t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); }); });
  const liar = await p.run((c) => { const I = Sheaf.inside, v = c.map(I.fromWord).slice(0, -4); v[5] ^= 77; return v.concat(I.mendWords(v)).map(I.toWord); }, cards[1]);
  for (const [i, c] of [cards[0], liar, cards[2], cards[3]].entries()) { await p.until((i) => document.querySelectorAll('.typed textarea').length > i, 3000, i); await type('.typed textarea', c.join(' '), i); }
  ok((await say('state')).includes('Card 2 does not fit the others'), 'the false card is named'); ok(!(await p.run(() => document.getElementById('found').hidden)), 'and the secret is back all the same');

  /* ---- what an examiner who had not made it broke, on 23 December 2026. Every one of these once went wrong. ---- */
  const cardsOn = () => p.run(() => [...document.querySelectorAll('#sets .card')].map((c) => [...c.querySelectorAll('.words span')].map((s) => s.textContent).join(' '))), press = (name, i = 0) => p.run((name, i) => { const e = [...document.querySelectorAll('button')].filter((b) => b.textContent === name && b.getClientRects().length)[i]; if (e) e.click(); return !!e; }, name, i), fresh = async () => { await p.run(() => { history.replaceState(null, ''); }); await p.go(await p.run(() => location.href)); };
  const sheets = () => p.run(() => [...document.querySelectorAll('#paper .sheet')].map((s) => s.textContent)), shown = (id) => p.run((id) => document.getElementById(id).getClientRects().length > 0, id);
  const lay = async (card, i) => { if (await p.run((i) => document.querySelectorAll('.typed textarea').length <= i, i)) await click('#another'); await type('.typed textarea', card, i); };
  /* without this the browser writes what stands in a field into its own files (tried: a field without it was found there again) */
  ok(await p.run(() => ['#what', '#own', '#title', '#people input', '.typed textarea'].every((q) => document.querySelectorAll(q).length && [...document.querySelectorAll(q)].every((e) => e.getAttribute('autocomplete') === 'off'))), 'the browser is told not to keep what is typed');
  /* a card made again says neither how many there are nor "1 of 1", and the cards made before are still there */
  await fresh(); await type('#what', secret); for (const [i, n] of ['Meera', 'Arun', 'Devi'].entries()) await type('#people input', n, i); await click('#domake'); const own = await cardsOn();
  ok((await sheets())[0].includes('Any 2 of the 3 cards') && (await sheets())[0].includes('Cards of this set are also kept by Arun and Devi.'), 'a sheet says who keeps the others');
  await click('.ways button', 1); await click('.ways button', 0); ok((await cardsOn()).join() === own.join() && await shown('made') && p.faults.length === 0, 'going back to the cards shows them again, without a fault');
  ok(await press('Let further people hold this card') && !(await shown('made')) && await press('Go back to the cards that are made') && await shown('made') && (await cardsOn()).length === 3, 'a way back from holding a card further');
  await click('.ways button', 1); await type('.typed textarea', own[1], 1); await p.run(() => document.querySelector('.typed textarea').focus()); await type('.typed textarea', own[0].slice(0, 1), 0); ok(await p.run(() => document.activeElement === document.querySelector('.typed textarea') && document.querySelectorAll('.typed textarea')[1].value.length > 60), 'typing the second card first: the cursor stays in the first field'); await type('.typed textarea', own[0], 0);
  ok(await p.run(() => document.querySelector('#state[aria-live] #foundsays')?.textContent === 'It is back.') && (await say('state')).includes('Exactly enough cards are here'), 'a screen reader is told that it is back');
  await type('#lost', '7'); await click('#again'); const again = (await sheets()); ok(again.length === 1 && again[0].includes('Any 2 cards of this set bring back') && !/ of 1\b|of the 7/.test(again[0]) && (await cardsOn()).length === 4 && (await p.run(() => document.querySelector('.set > p').textContent)).includes('one more must be destroyed'), 'one card more: true on paper, true about the end, and the others are still there');
  /* a lost card of a set that only stands for a card: that one is made, not one of the outer set */
  await fresh(); await type('#what', secret); await click('#domake'); const outer = await cardsOn(); await press('Let further people hold this card', 2); await click('#domake'); const held = (await cardsOn()).slice(0, 3); await click('.ways button', 0); ok(await shown('whatfield') && !(await shown('cardfield')), 'after that the page asks for a new secret again');
  await click('.ways button', 1); await type('.typed textarea', held[0], 0); await type('.typed textarea', held[2], 1); await lay(outer[0], 2); await type('#lost', '2'); await click('#again'); ok((await say('againnote')).startsWith('Say first of which set'), 'of which set?');
  await p.run(() => { const w = document.getElementById('which'); w.value = [...w.options].find((o) => o.textContent.includes('stands for card 3')).value; }); await click('#again'); ok((await cardsOn())[0] === held[1], 'the lost inner card, word for word');
  /* someone who had seen the secret forges card 1: nothing false is given out, and no honest card is accused */
  await fresh(); await type('#what', 'The will is with Dr. Rao'); await click('#addperson'); await click('#domake'); const will = await cardsOn(), forged = await p.run((c) => { const I = Sheaf.inside, v = c.split(' ').map(I.fromWord).slice(0, -4), is = I.toBody('The will is with Dr. Rao'), want = I.toBody('The will is with Mr. Fox'), f = I.div(2, 3); is.forEach((x, w) => { v[3 + w] ^= I.div(x ^ want[w], f); }); return v.concat(I.mendWords(v)).map(I.toWord).join(' '); }, will[0]);
  await click('.ways button', 1); await type('.typed textarea', forged, 0); await type('.typed textarea', will[1], 1); await lay(will[2], 2); ok(!(await shown('found')) && (await say('state')).includes('two different things'), 'a forged card stops it'); await lay(will[3], 3);
  ok(await shown('found') && (await say('state')).includes('Card 1 does not fit the others') && !/Card [234] does not/.test(await say('state')), 'and one card more names it'); await press('Show it'); ok((await p.run(() => document.querySelector('.text pre').textContent)) === 'The will is with Dr. Rao', 'and the true secret is back');
  /* what cannot be read is named, and a card that nothing checks is not called whole */
  await fresh(); await click('.ways button', 1); const w = will[0].split(' '), full = w.length; await type('.typed textarea', will[1], 0); await type('.typed textarea', w.map((x, i) => (i < 5 ? 'qx' + i : x)).join(' '), 1); ok((await p.run(() => document.querySelectorAll('.typed p')[1].textContent)).includes('Not readable: row 1, word 1'), 'unreadable words are named by their place');
  await type('.typed textarea', w.slice(0, full - 4).join(' ') + ' ', 1); ok((await p.run(() => document.querySelectorAll('.typed p')[1].textContent)).startsWith(`${full - 4} words so far. The cards of this set have ${full}.`), 'a row is missing'); await type('.typed textarea', w.map((x, i) => ([4, 6, 9, 11].includes(i) ? '?' : x)).join(' '), 1); ok((await p.run(() => document.querySelectorAll('.typed p')[1].textContent)).startsWith('Card 1 is filled in, but hardly anything is left to check it with.'), 'four unreadable words');
  /* saved files: they carry the method, and come back in one file, in two bytes for each letter, and with a word misread */
  await fresh(); await type('#what', secret); await type('#title', 'WORDS of the house'); await click('#domake'); const files = await p.run(async () => { const got = []; HTMLAnchorElement.prototype.click = function () { got.push(decodeURIComponent(this.href.slice(this.href.indexOf(',') + 1))); }; for (const b of document.querySelectorAll('#sets button')) if (b.textContent === 'Save as a file') b.click(); return got; }); ok(files.length === 3 && files.every((f) => f.includes('DOOR 47') && f.includes('type the 40\r\nwords of 2 cards') | f.includes('type the 40 words of 2 cards')), 'a saved card says how to bring it back, with and without the program');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sheaf-test-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.txt'), Buffer.from('\ufeff' + files[0].replace(/( 3  )\w+/, '$1baba'), 'utf16le')); fs.writeFileSync(path.join(dir, 'b.txt'), files[1] + files[2]); fs.writeFileSync(path.join(dir, 'film.txt'), Buffer.alloc(1100000));
    await fresh(); await click('.ways button', 1); const { root } = await p.send('DOM.getDocument'), { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#files' }); await p.send('DOM.setFileInputFiles', { nodeId, files: ['a.txt', 'b.txt', 'film.txt'].map((f) => path.join(dir, f)) });
    await p.until(() => !document.getElementById('found').hidden); ok((await say('state')).includes('All 3 cards of this set fit together.') && (await p.run(() => document.querySelectorAll('.typed p')[1].textContent)) === 'Card 2 is whole. 2 of its set are needed. Card 3 is whole. 2 of its set are needed.' && (await say('filenote')) === 'film.txt is too large to be a card.', 'three cards from two files, one of them of another program');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  /* clearing asks first, reaches everything in the page, and is there when the secret is back */
  await press('Show it'); await press('Clear this page'); ok(await p.run(() => document.getElementById('sure').open && document.activeElement.textContent === 'Not yet'), 'clearing asks first'); await press('Not yet'); ok(await shown('found'), 'not yet'); await press('Clear this page'); await p.run(() => { window.old = true; document.getElementById('doclear').click(); }); await p.until(() => !window.old && document.readyState === 'complete' && !!document.getElementById('what'));
  ok(await p.run((s) => ![...document.querySelectorAll('body *:not(script)')].some((e) => (e.value || '').includes(s) || (e.children.length === 0 && e.textContent.includes(s))) && [...document.querySelectorAll('textarea, #title, #own, #people input')].every((e) => !e.value) && localStorage.length + sessionStorage.length === 0, secret), 'nothing is left in the page');
  /* on paper: a long card names itself on every page; without cards the page itself is printed. By keyboard: the place is kept */
  await p.send('Emulation.setEmulatedMedia', { media: 'print' }); ok(await p.run(() => getComputedStyle(document.querySelector('.page')).display !== 'none'), 'without cards the page itself is printed'); await type('#what', secret); await click('#domake'); ok(await p.run(() => getComputedStyle(document.querySelector('.page')).display === 'none' && getComputedStyle(document.querySelector('.sheet')).display === 'table' && getComputedStyle(document.querySelector('.sheet .top')).display === 'table-header-group' && document.querySelector('.sheet .top').textContent.includes('Card 1 of 3')), 'the line at the top of a sheet stands on every page of it'); await p.send('Emulation.setEmulatedMedia', { media: '' });
  await fresh(); await p.run(() => document.querySelectorAll('#people .remove')[0].focus()); await p.run(() => document.activeElement.click()); ok(await p.run(() => document.activeElement !== document.body), 'after removing a person the keyboard keeps its place');
  await type('#people input', 'Meera', 0); await type('#people input', 'Arun', 1); await p.run(() => { for (let i = 0; i < 2; i++) document.querySelectorAll('#people li')[0].querySelectorAll('.stepper button')[1].click(); }); await click('#needmore'); ok((await say('losssays')).includes('Without Meera it cannot be brought back.'), 'who cannot be missed');

  const dark = await b.page('sheaf/sheaf.html', { width: 390, height: 844, dark: true, mobile: true }); if (out) await dark.shot(path.join(out, 'sheaf-phone.png'));
  ok(await dark.run(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling on a phone');
  ok(p.faults.length + dark.faults.length === 0, 'faults in the page: ' + p.faults.concat(dark.faults).join('; '));
} finally { await b.close(); }
if (!bad.length) { const dir = new URL('../results/', import.meta.url); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(new URL('page.json', dir), JSON.stringify({ checks: good })); }
console.log(bad.length ? `${bad.length} FAILED: ${bad.join('; ')}` : `${good} checks in the browser, all held`); process.exitCode = bad.length ? 1 : 0;
