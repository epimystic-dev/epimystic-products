/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Sheaf: its words, and the numbers of the last good run of the tests.   node sheaf/paper.mjs */
import fs from 'node:fs';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('results/' + f, import.meta.url), 'utf8')), t = read('test.json'), secrecy = read('secrecy.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');
const mended = Object.values(t.mended).reduce((a, b) => a + b, 0);

/* a picture of a made-up example: the people around an empty centre, and one of their cards */
const b = await open();
try {
  const p = await b.page('sheaf/sheaf.html', { width: 920, height: 900, still: true, scale: 2 });
  const put = (sel, v, i = 0) => p.run((sel, v, i) => { const e = document.querySelectorAll(sel)[i]; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, sel, v, i), press = (sel, i = 0) => p.run((sel, i) => document.querySelectorAll(sel)[i].click(), sel, i);
  await put('#what', 'Blue safe in the cellar: 27 04 81'); await put('#title', 'House safe'); await press('#addperson'); for (const [i, name] of ['Meera', 'Arun', 'Devi', 'Kiran'].entries()) await put('#people input', name, i);
  await press('#people li:first-child .stepper button', 1); await press('#needmore'); await press('#domake');
  await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before { display: none; } .page { display: grid !important; grid-template-columns: 330px 1fr; gap: 0 46px; align-items: center; max-width: none; min-height: 0; padding: 14px 18px; } aside { position: static !important; display: block !important; } aside .band, aside h1, .deck, #ringtext, .ways, .after, .set > h3, .set > p, .card + .card, .card > .row, footer { display: none !important; } #ring { margin: 0; max-width: none; } #ring text { display: block !important; font-size: 12px; } main { padding: 0 !important; max-width: none; } .set, .card { margin: 0 !important; }'; document.head.append(s); document.activeElement.blur(); return document.fonts.ready.then(() => true); }); await p.wait(500);
  const box = await p.run(() => { const r = document.querySelector('.page').getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, width: r.width, height: r.height }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } });
  fs.mkdirSync(new URL('paper/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('paper/shot.png', import.meta.url), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

await paper({
  name: 'Sheaf',
  deck: 'A secret held by several people, and by no one alone.',
  says: ['a password or a few lines become cards for people you trust', 'enough cards together bring it back, fewer learn nothing', 'says by name who is enough, and when it is over', 'one page that needs no network, and the whole method on every card'],
  pages: [
    [
      { label: 'What it is', big: 'Sheaf turns a secret into cards. Enough of them together bring it back.' },
      { text: ['There is a password, a code or a place that someone will have to know when you can no longer be asked. Whoever you tell it to today knows it today. If you tell no one, it goes with you.', 'Sheaf turns it into cards for people you trust. You choose how many must come together. Any that many bring the secret back. Fewer learn nothing about it but roughly how long it is. A sheaf is a bundle of stalks: tied together they stand, one alone falls.'] },
      { label: 'A made-up example', shot: 'paper/shot.png', alt: 'A ring of five dots with the names Meera, Meera, Arun, Devi and Kiran around an empty centre. Beside it the first of five cards: rows of four short words.', note: 'Five cards for four people, and three are needed. Meera keeps two. The words can be read aloud, typed and mended.' },
      { label: 'How it goes', steps: ['Write what should be held, and what it opens.', 'Name the people. Whoever should carry more weight keeps more than one card.', 'Choose how many cards must come together. The page says who is enough, up to twelve groups by name, and who cannot be missed.', 'Print the cards or save them. Give each one by its own way, and a copy of the page with it.', 'On the day it matters, type enough cards into the page. It is back.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Sheaf was led through all of them together, in twelve steps. In each step a thought had to become something that the page does. Here are six of them.' },
      { label: 'The thought, and what the page does', left: 33, pairs: [
        ['No one stands in the middle', 'There is no main card, no reserve key and no recovery by us. No card is a copy of another, and none is a piece cut from the secret.'],
        ['A whole can stand inside a whole', 'A card can itself be held by further people, as deep as you like: one branch of a family, two of three in an office.'],
        ['First shelter, then the world', 'Before you see the cards, the page reads each one back and tries the ways of putting enough together. What is given then cannot be called back.'],
        ['Whoever checks can be checked', 'With one card more than needed, a false one shows itself. A second program, written apart, reads the same cards.'],
        ['What begins also has to end', 'The page says how many cards must be destroyed until no one can bring it back. New cards do not end the old ones.'],
        ['What carries itself holds', 'The cards need no one\'s memory. Each one carries the whole method, for the day when the page no longer runs anywhere.'],
      ] },
      { label: 'Said plainly', text: ['What is known: how to divide a secret so that any few of many parts bring it back was shown by Adi Shamir and by George Blakley in 1979. The mending of misread words goes back to Reed and Solomon, 1960. The words themselves are made like the proquint of Daniel S. Wilkerson, 2009, from the same letters. Some wallets for digital money use written cards of this kind, called SLIP-39. The two cannot be mixed.', 'What is its own: any text and not only keys, saying by name who is enough, the counted end, cards held by further people without a fixed depth, and the method on every card. We did not search everywhere for others who do this. That it follows our principles does not show that it is good.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: 'Too few cards tell nothing. That was counted.' },
      { text: 'Take one card of a set that needs two. Every case was gone through. Whatever stands on the card, each of the 4,096 possible words of the secret leads there in exactly one way. So the card favours none of them, and no computer can change that. For up to sixteen cards needed it was shown by solving the equations.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`One card too few: ${n(secrecy.counted)} cases counted, ${n(secrecy.choices)} choices of cards solved`, 'every secret fits in exactly one way'],
        [`${t.sets} sets, and all ${n(t.subsets)} ways of choosing enough`, 'all brought the secret back'],
        [`${n(mended)} cards with words misread, unreadable, left out or written twice`, 'all mended'],
        [`${n(t.refused)} cards with three to seven wrong words`, 'none gave out a wrong secret'],
        [`One false card, and one card more than needed, ${t.named} times`, 'named each time'],
        [`A card forged by someone who had seen the secret, ${t.forged} times`, 'one card more: nothing given out. Two more: named each time'],
        [`The printed method alone, done step by step, on ${t.byHandOf} sets`, `${t.byHand} brought back`],
        ['The page in a real browser: cards nested, lost, false, saved, printed, cleared', `${page.checks} checks, all held`],
      ], note: 'Numbers of the last run.' },
      { label: 'What broke', text: 'Another AI, which had not made Sheaf, had the task to break it, and it broke. A forged card brought back something false, and the honest cards were accused. A card with four unreadable words was called whole, whatever else was wrong with it. Six readers who had only the printed method, AIs as well, brought every set back, and showed places that could be read so that a wrong password came out without a sign. All this is repaired, and the tests now look for each fault.' },
      { label: 'What others do better', text: 'A notary asks who you are and why you come. Some password programs let in a person you have named, after a time you have set, and you can still change your mind. What is given with Sheaf cannot be called back.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'For what others must be able to reach when one of you is gone.' },
      { text: 'The master key of a password store. The code of an alarm. The place where a will lies. The origin key of Vessel, another Epimystic product.' },
      { label: 'What it asks', text: 'That you give each card by its own way, never all of them together. That each person types the card once to see that it is whole, and again once a year. That you make new cards when the password changes, and destroy the old ones.' },
      { label: 'What it cannot do', list: [
        'Whoever makes the cards knows the secret at that moment, and so does the device. If the device is watched, the secret is seen before it is held.',
        'Whoever brings enough cards together knows the secret from then on, and can make a false card that brings back something else. With exactly enough cards no one can notice. One card more shows that something is wrong. Two more show which card is false.',
        'A few cards tell roughly how long the secret is. A part of one card more, together with them, tells a part of it.',
        'If more cards are lost than can be missed, it is lost for good.',
        'Cards do not know whether what they open still exists.',
        'It rests on the device giving true chance, and on a page that no one has changed. A source of chance that is dead is noticed. A weak one is not.',
        'Clearing the page does not reach what was printed, saved as a file or copied.',
        'It was tried in Chrome and Edge on Windows, not in Safari or Firefox, and not on a real phone.',
        'No one outside this project has examined or used it.',
      ] },
      { label: 'Use', code: ['sheaf.html'], note: 'Open it with a double click. It is one file, needs no network and saves nothing. Keep a copy, and give one to each person who keeps a card.' },
      { one: 'together it stands' },
    ],
  ],
}, import.meta.url);
