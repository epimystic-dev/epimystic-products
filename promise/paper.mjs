/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Promise: its words, and the numbers of the last good run of the tests.   node promise/paper.mjs */
import fs from 'node:fs';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('results/' + f, import.meta.url), 'utf8')), logic = read('logic.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');

/* a picture of the page with its own made-up example, always on the same day */
const b = await open();
try {
  const p = await b.page('about:blank', { width: 1340, height: 1000, scale: 2 }); await p.send('Emulation.setLocaleOverride', { locale: 'en-GB' });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, off = new R('2026-12-23T09:00') - R.now(); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }; })()` });
  await p.go(new URL('promise.html', import.meta.url).href); await p.run(() => { document.getElementById('example').click(); document.getElementById('count').click(); document.getElementById('note').textContent = ''; document.querySelector('#chart figcaption').remove(); const s = document.createElement('style'); s.textContent = 'body::before { display: none; }'; document.head.append(s); }); await p.run(() => document.fonts.ready.then(() => true));
  const box = await p.run(() => { const a = document.getElementById('answer').getBoundingClientRect(), c = document.querySelector('#chart svg').getBoundingClientRect(); return { x: a.left - 26, y: a.top - 18, width: a.width + 52, height: c.bottom - a.top + 30 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
  fs.mkdirSync(new URL('paper/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('paper/shot.png', import.meta.url), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

await paper({
  name: 'Promise',
  deck: 'What have I promised, and can all of it be kept?',
  says: ['says whether everything you promised fits into your days', 'names the earliest day you can honestly promise', 'says each morning what has to be done, or that you may rest', 'one page that needs no network and tells no one'],
  pages: [
    [ { tight: true },
      { label: 'What it is', big: 'Promise says whether you can keep everything you have promised.' },
      { text: 'We promise because each single thing seems possible, and find out too late that all of them together are not. In Promise you write what you have promised, how many hours it still takes, and by which day. It puts all of it into the hours you really have, and says in plain sentences what follows.' },
      { label: 'A made-up life', shot: 'paper/shot.png', alt: 'The page says that not all of it can be kept, names the day on which it breaks and three ways to mend it, each with a new day. Below, a line of what can be done and steps of what was promised.', note: 'The line is what this person can do, added up from today. The steps are what was promised by each day. Where a step stands above the line, there is too much.' },
      { label: 'How it goes', steps: ['Write the hours you can really give on each day of the week.', 'Write what you have promised: what, to whom, the hours it still takes, and the day.', 'Read the first line. If not all of it can be kept, the page says where it breaks, and what would mend it.', 'Before you promise something new, write how long it takes, and read the earliest honest day.', 'When something is done, say how long it took, and whether the other one has it.'] },
    ],
    [ { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Promise was led through all of them together, in twelve steps. In each step a thought had to become something that the page does. Here are seven of them.' },
      { label: 'The thought, and what the page does', left: 36, pairs: [
        ['One life, and many promises in it', 'All of them live from the same hours, so they are counted together.'],
        ['First shelter, then the world', 'Something new is tried against all the others before it is promised. You see the day first.'],
        ['Only what is done reaches the world, and its result teaches', 'When something is done, the page asks how long it took. After three answers it knows how far your estimates lie from what things take.'],
        ['Weight only where it belongs', 'The promise that can wait the least leads today. That does not say that it matters most.'],
        ['A word is not the fact', 'Money that is promised to you is not yet money. The page says on whom you lean, and how late theirs may come.'],
        ['Nothing is undone', 'What is late does not vanish. It still takes its hours, and the next honest day counts them.'],
        ['Complete for its purpose, free to grow', 'When nothing has to be done today, the page says that you may rest, and until when.'],
      ] },
      { label: 'Said plainly', text: ['What is known: whether works with hours and days fit is an old question of scheduling, solved since the 1950s. The rule to do first what is due first goes back to J. R. Jackson. In factories the honest day is called capable to promise.', 'What is its own: to put this into plain sentences for one single life, together with rest, with letting go, with asking whether a thing has arrived, and with leaning on the money of others. We did not search everywhere for others who do. That it follows principles proves nothing about the page. For that there are the tests.'] },
    ],
    [
      { label: 'Proven', big: 'Everything it says was counted a second time, in another way.' },
      { text: 'The page goes through the days and does first what is due first. The tests count the same as water. From every promise a pipe leads to every day on which one may work on it, and through each day goes as much as it has hours. What gets through at most is what can be kept. The two ways share nothing but the question.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`${n(logic.lives)} lives with one to six promises, ${n(logic.tooMuch)} of them with too many`, 'what fits, where it breaks, what mends it, the honest day, today and rest: the same in all'],
        [`${n(logic.livesWithLate)} lives with something past its day or a part of something larger, ${n(logic.hoursInThem)} hours in them`, 'every hour is counted in the day that is named'],
        [`${n(page.lives)} lives shown by the page, and ${n(page.sentences)} sentences read back from it`, 'every sentence true'],
        [`${n(logic.money)} cases of money`, 'the same as the plain definition in all'],
        [`${n(logic.damaged)} damaged files`, `${n(logic.refused)} refused with a reason, ${n(logic.taken)} still right enough to be counted`],
        ['The page in a real browser: midnight, other time zones, two windows, a full store, the keyboard alone, the size of a phone', `${n(page.checks)} checks, all held`],
      ], note: 'Numbers of the last run. The lives and the cases of money were made up by chance.' },
      { label: 'What broke', text: 'Another AI, which had not made Promise, tried to break it within this project, and it broke. The page told a person with forty hours overdue that something new could be done today. It read "90 min" as nine hours. It could write the example over one\'s own promises. All this is repaired, and the tests now look for each of these faults.' },
      { label: 'What others do better', text: 'A calendar knows the hours of the day and reminds you. A project planner knows which thing waits for which, and several people can work in it. Promise reminds no one and shares nothing.' },
    ],
    [ { tight: true },
      { label: 'Where it fits', big: 'For the moment before you say yes.' },
      { text: 'And for every morning, when you want to know what has to be done. It is made for one person who has promised things to several people: someone who works for many clients, a carpenter, a student, someone who looks after a family.' },
      { label: 'What it asks', text: 'That you write honestly how many hours you have and how many each thing still takes, and that you write it again when it has changed. It needs a browser and nothing else. What you write stays on your device.' },
      { label: 'What it cannot do', list: ['It knows only the promises you wrote down.', 'The hours are your own estimates.', 'It treats work as something that can be divided over the days. What has to be done in one piece may need more room than it shows.', 'It does not know that one thing has to be finished before another can begin, except by the day you give.', 'What cannot be begun yet is counted exactly, but the picture does not show it. The page says so.', 'It says what fits. It does not say what matters, and it does not choose what you give up.', 'It is no financial advice.', 'Your browser keeps what you write, unsealed, until its data are cleared. You can save it to a file.', 'It was tried in one browser on one computer, and not yet on a real phone or with a real screen reader.', 'No one outside this project has examined or used it yet.'] },
      { label: 'Use', text: 'Open `promise.html` with a double click. *Look at an example* shows a full life, and your own is not touched by it.' },
      { one: 'promise what your days can hold' },
    ],
  ],
}, import.meta.url);
