/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Innate: its words, and the numbers of the last good run of the tests. Its picture stands in the README too.   node innate/paper.mjs */
import fs from 'node:fs';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('results/' + f, import.meta.url), 'utf8')), t = read('test.json'), far = read('worlds.json'), way = read('way.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');

/* a picture of the page in a made-up world, after some rows: what holds, what falls, the dust, and the stone that decides */
const b = await open();
try {
  const p = await b.page('innate/innate.html', { width: 1010, height: 760, still: true, scale: 2 });
  await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before { display: none; } #row .gap.here::before { animation: none !important; } .page { padding: 14px 18px 0; grid-template-columns: 13rem minmax(0, 1fr) 13rem; column-gap: 1rem; min-height: 0; } .head, footer, .quiets { display: none !important; } .side { padding-top: 1rem; } .side h2 { font-size: 1.25rem; } .side small { font-size: .95rem; } .mini svg { width: 21px; height: 21px; } #stage { padding-top: 0; } #fits { font-size: 1.05rem; } #says { font-size: 1.2rem; min-height: 3.4em; max-width: 30rem; } #edge { min-height: 0; } #edge p, #edge .two > span { font-size: 1.12rem; }'; document.head.append(s); return document.fonts.ready.then(() => true); });
  await p.run(() => { const go = (sel, i = 0) => document.querySelectorAll(sel)[i].click(); go('#worldname'); document.getElementById('word').value = 'paper'; document.getElementById('depth').value = 3; go('#byword button'); const lay = (row, said) => { if (document.querySelector('#row .s')) go('#clear'); for (const x of row) go('#tray button', x); go(said ? '#yes' : '#no'); }; lay([2, 9], true); lay([8, 1, 3], true); lay([4, 9], true); /* and one that is a single stone away from the first, and answered the other way */ lay([2, 0, 9], false); if (!document.getElementById('edge').textContent) throw new Error('The picture should show two rows that differ by one stone. Choose other rows.'); }); await p.wait(1200);
  const box = await p.run(() => { const m = document.querySelector('.page').getBoundingClientRect(), e = document.getElementById('edge').getBoundingClientRect(); return { x: 0, y: 0, width: m.right, height: e.bottom + 16 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
  fs.mkdirSync(new URL('paper/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('paper/shot.png', import.meta.url), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

/* how many rows each of the first hundred worlds asks of a simple player */
const X = (i) => 26 + i * 4.72, Y = (v) => 96 - v * 3.9, begin = [1, 6, 13, 25, 51];
const figure = `<svg viewBox="0 0 500 118" role="img" aria-label="Rows needed in worlds 1 to 100, rising slowly from about 5 to about 18">${[10, 20].map((v) => `<line x1="22" y1="${Y(v)}" x2="498" y2="${Y(v)}" stroke="#b9b6ad" stroke-width=".5" stroke-dasharray="1.5 3"/><text x="16" y="${Y(v) + 3.2}" text-anchor="end">${v}</text>`).join('')}<line x1="22" y1="96" x2="498" y2="96" stroke="#b9b6ad" stroke-width=".7"/>${way.rows.map((v, i) => `<line x1="${X(i)}" y1="96" x2="${X(i)}" y2="${Y(v)}" stroke="#b9b6ad" stroke-width=".7"/><circle cx="${X(i)}" cy="${Y(v)}" r="1.75" fill="#141412"/>`).join('')}${begin.map((w, i) => `<text x="${X(w - 1)}" y="110" text-anchor="middle">${w}</text>`).join('')}<text x="${X(99)}" y="110" text-anchor="end">100</text></svg>`;

await paper({
  name: 'Innate',
  deck: 'Every number is a world, and every world has a law. No one will tell you what it is.',
  says: ['you lay a row of stones and say whether it will hold', 'the world answers, and the laws that no longer fit fall away', 'no score, no clock, and nothing is lost by being wrong', 'one page that needs no network and tells no one'],
  pages: [
    [
      { tight: true },
      { label: 'What it is', big: 'Innate is a game of finding out.' },
      { text: 'Most of what we know we have been told. Here is something that nobody tells you: a small world with a law about rows of stones. You lay a row and say whether it will hold or fall. The world answers. From what holds and what falls you find its law.' },
      { label: 'A made-up world', shot: 'paper/shot.png', alt: 'In the middle what is left of a cloud of dots, and under it the last row and what the world has said about it. On the left the rows that hold, on the right the rows that fall. At the bottom two rows that differ by one stone, one of which holds and one falls.', note: 'After four rows. Each dot is a law that is still possible.' },
      { label: 'How it goes', steps: ['Lay some stones and say what you expect. The first time you can only guess.', 'The world says whether the row holds, and mostly names a law that can no longer be the one.', 'Look at two rows that differ by a single stone, where one holds and the other falls.', 'When you think you know the law, let the world ask you about six rows you have not seen.', 'If you are right about all six, it opens and says its law. If not, you have six more rows to think about.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Innate was led through all of them together, in twelve steps. In each step a thought had to become something that the game does. Here are seven of them.' },
      { label: 'The thought, and what the game does', left: 36, pairs: [
        ['Nothing outside is needed', 'No account, no clock, no score. Four sentences at the first door, and one or two where something new begins.'],
        ['One, and truly different within', 'The first stones differ in two ways. Small stones and pointed ones come later, each at a depth of its own.'],
        ['What holds and what falls explain each other', 'Both stand side by side. Where a single stone decides, the page lays the two rows next to each other.'],
        ['Weight has its place, and ends there', 'From world 25 on a law may rule only among some of the stones. The others stand in the row, and it does not see them.'],
        ['Only what is done corrects', 'There is no button that only tries. You say first what you expect, and what went against it is marked.'],
        ['Taking away brings to the point', 'The dust is every law that is still possible. It thins as the answers come, until one is left.'],
        ['The one who looks can be looked at', 'When a world is open you see your own search as one line: where you were surprised, and which row told you most.'],
      ] },
      { label: 'Said plainly', text: ['What is known: finding a hidden rule by trying is an old and good kind of game. Robert Abbott made Eleusis in 1956, Kory Heath made Zendo in 2001. To count which ideas are left was described by Tom Mitchell in 1977. That people find *and* sooner than *or*, and *or* sooner than *if*, was shown by Jerome Bruner and others in 1956 and by Lyle Bourne in 1970.', 'What is its own, as far as we have seen, and we did not search everywhere: every try is an expectation, all laws that are still possible lie before your eyes, and the worlds go on and are the same for everyone. That it follows principles proves nothing about the game. For that there are the tests.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: 'The dust is exactly what it says it is.' },
      { text: `In a world of the fifth depth ${n(t.dust[5])} laws are possible. The tests count them a second time in another way and find the same laws, none twice and none missing. A second program, written in another language, reads only the sentences and judges the same rows.` },
      { label: 'What was tried', table: [['What', 'Result'],
        [`${n(t.sentences.laws)} laws on ${n(t.sentences.rows)} rows`, 'the sentence and the law agree on all'],
        [`Worlds 1 to ${n(far.to)}, and ${far.large} very large ones`, 'always the same world, none simpler than its depth says'],
        [`${n(t.telling.rows)} rows that the page laid because they tell much`, `in the worse case half of the laws stay, and never more than ${t.telling.worst} of 100`],
        [`${t.asked.near} ideas that are right for four rows in five or more`, `${t.asked.passed === 0 ? 'none' : t.asked.passed} of them would pass the six questions`],
        [`${t.asked.games} times six questions`, 'never about a case of which the world had shown no example'],
        ['The page in a real browser: six sizes of window, the size of a phone, the keyboard alone, damaged memory', `${page.checks} checks, all held`],
      ], note: 'Numbers of the last run.' },
      { label: 'From world to world', figure, note: 'Worlds 1 to 100. How many rows a player made of a program needs until its idea is right. It always believes the simplest law that still fits.' },
      { label: 'What broke', text: 'Another AI, which had not made Innate, played it and tried to break it, and it broke. After world 24 it was suddenly far too hard. A wrong idea could pass the six questions. Some laws could be read in two ways. A damaged memory could stop the page. All this is repaired, and the tests now look for each of these faults.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'A quiet quarter of an hour, alone or for two.' },
      { text: 'On a train, after work, in a class that talks about how we come to know something. For two at one table: one lays the row, the other says what will happen, and why.' },
      { label: 'What it asks', text: 'That you say what you expect before you know it, and that you let go of an idea when a single row speaks against it.' },
      { label: 'What others do better', text: 'At a table with friends the rule can be about anything, and someone enjoys your surprise. Here the laws are put together from 24 small kinds.' },
      { label: 'What it cannot do', list: [
        'Six right answers are good evidence that you found the law. They are not proof.',
        'From world 101 on there are too many possible laws to count. The dust then shows all simpler ones and many deep ones.',
        `The numbers go as far as 999,999,999,999. Above a hundred, about one world in ${n(Math.round(far.deep / far.twice / 50) * 50)} has the law of an earlier one.`,
        'Whoever reads the program can find the law of any world.',
        'How hard a world is was judged by a rule and by a program, not by people.',
        'Whether it makes anyone better at anything else is not known.',
        'No one outside this project has examined or played it yet.',
      ] },
      { label: 'For someone else', text: 'You can choose a law and get a code. Whoever writes the code into their page is in your world and has to find what you chose.' },
      { label: 'Use', code: ['innate.html'], note: 'Open it with a double click. It is one file. It keeps on your device in which worlds you have been and which rows you laid there, and nothing else.' },
      { one: 'and in the end one is left' },
    ],
  ],
}, import.meta.url);
