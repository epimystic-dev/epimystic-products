/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Sustain: its words, and the numbers of the last good run of the tests.   node sustain/paper.mjs */
import fs from 'node:fs';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('results/' + f, import.meta.url), 'utf8')), count = read('test.json'), says = read('says.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');

/* a picture of the page with its own made-up bakery, the oven ended: the picture at the left, what is said beside it */
const b = await open();
try {
  const p = await b.page('sustain/sustain.html', { width: 960, height: 900, still: true, scale: 2 });
  await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before { display: none; } .page { display: block; max-width: none; padding: 0; } aside, footer, #says, #paper, #if .row { display: none !important; } main { max-width: 930px; display: grid; grid-template-columns: 28rem 1fr; gap: 0 1.6rem; align-items: center; padding: 16px; } #picture { max-width: none; } #legend { font-size: .95rem; gap: .2rem 1rem; } #if { margin: 0; font-size: 1.1rem; } .time, .time dd { font-size: 1.1rem !important; }'; document.head.append(s); return document.fonts.ready.then(() => true); });
  await p.run(() => { const g = document.getElementById('picture').parts.find((x) => x.getAttribute('aria-label').startsWith('oven. ')); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await p.wait(900);
  const box = await p.run(() => { const r = document.querySelector('main').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
  fs.mkdirSync(new URL('paper/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('paper/shot.png', import.meta.url), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

await paper({
  name: 'Sustain',
  deck: 'What holds itself, what has to be fed, and what must be lit once.',
  says: ['says from a few plain lines what would end, and when', 'finds the fewest parts that must be carried once so that it starts', 'tells you what still needs you, and when you can hand it over', 'one page that needs no network and tells no one'],
  pages: [
    [
      { label: 'What it is', big: 'Sustain shows what holds itself, and what does not.' },
      { text: 'We see that a shop, a school or a choir runs. We do not see whether it carries itself, who feeds it, and what would never come back if it stopped. In Sustain you write in plain lines what needs what. It counts what follows from them, and says it in sentences.' },
      { label: 'A made-up bakery', shot: 'paper/shot.png', alt: 'A circle with nine parts of a bakery. The oven has ended, and bread, customers, wage, repair and baker have faded. Beside it stands what ends at once, after two weeks and after 44 days, and that everything would stand again if the oven came back within 44 days.', note: 'The oven has ended. What stands on the outer circle comes from outside and stays. An arrow leads from what carries to what it carries.' },
      { label: 'How it goes', steps: ['Write what needs what: bread needs flour, oven, baker.', 'Write what comes from outside, and how long a part lasts when something it needs has ended.', 'Read what starts by itself, what only holds as long as everything runs, and what must be lit: someone carries it once so that it starts.', 'Press a part in the picture. The page says what would end with it, after how long, and until when it could come back.', 'Write yourself into it. The page then says what needs only you.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Sustain was led through all of them together, in twelve steps. In each step a thought had to become something that the page does. Here are six of them.' },
      { label: 'The thought, and what the page does', left: 36, pairs: [
        ['What carries itself holds', 'A part holds when each of its needs is met by a part that holds. The page finds the largest group in which this is so, and its rings.'],
        ['To begin is not the same as to go on', 'What can start is one question, what can hold is another. Where something holds and cannot start, the page finds the fewest parts someone has to carry once.'],
        ['What comes from outside is named', 'It stands on the outer circle, where everyone sees it.'],
        ['Going back is a new step', 'The page says until when everything would come back without help, and what has to be lit again after that.'],
        ['The result teaches', 'Whoever has seen something end writes down what followed. The page holds it against the lines and says what they lack.'],
        ['Whoever checks can be checked', 'The page asks whether you are in it yourself. If you are, it says what needs only you.'],
      ] },
      { label: 'Said plainly', text: ['What is known: what can start and what can hold are the smallest and the largest answer to one rule. Mathematics has known both since Knaster and Tarski. Stuart Kauffman, and later Mike Steel and Wim Hordijk, asked the same of the first life. Lighting a dead power grid is called a black start.', 'What is its own: to ask all of it from the same few plain lines, and to answer in sentences. We did not search everywhere for others who do. That it follows principles proves nothing about the page. For that there are the tests.'] },
    ],
    [
      { label: 'Proven', big: 'Every sentence it says was counted a second time.' },
      { text: 'The page counts quickly. The tests count slowly: they look at every possible group of parts, and a clock goes through the days one by one. Then they take the sentences of the page apart again, the names, the numbers and the times, and ask of each one whether it is true.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`${n(count.things)} things made up by chance, up to nine parts each`, 'what starts, what holds, what must be lit: the same as every possible group of parts gives'],
        [`${n(count.endings)} endings, and a return on each of ${n(count.daysOfReturn)} days`, 'what falls, when, and what stands again: the same as the clock gives'],
        [`${n(says.sentences)} sentences about ${n(says.things)} more such things, written down as people write`, 'every sentence true'],
        [`${says.known} things described as people would, from a clinic to a war economy, ${says.about} sentences`, 'every sentence true'],
        [`${count.lines} lines as people write and paste them, ${n(count.rubbish)} lines of rubbish`, 'understood as meant, said back, or named as not understood'],
        ['The page in a real browser: a handover, 60 parts in one picture, the size of a phone, the keyboard alone, paper, files of other programs', `${page.checks} checks, all held`],
      ], note: 'Numbers of the last run.' },
      { label: 'What broke', text: 'Another AI, which had not made Sustain, tried to break it, and it broke. The page said that a part would have to be lit again, and left out that this is so only after a while. It read "shop doesn\'t need founder" as a part that needs the founder, and "1,000 hours" as one hour. It could lose what a person had written. All this is repaired, and the tests now look for each of these faults.' },
      { label: 'What others do better', text: 'Programs for fault trees know how likely it is that something fails. Programs for stocks and flows know how much there is of a thing, and how it grows and shrinks. Sustain knows only whether something is there, and how long it stays.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'Before you begin something, and before you leave it.' },
      { text: 'An association whose founder wants to stop. A school on a grant. A small business, or a group that does not get going. A class at a pond.' },
      { label: 'What it asks', text: 'That you write down what needs what, also what seems too plain to be mentioned. And that you correct it when the world shows you something else.' },
      { label: 'What it cannot do', list: [
        'It knows only what you wrote. A support you did not think of is missing here too, and those are often the ones that matter.',
        'It counts whether something is there, not how much of it. Half a wage counts as a wage.',
        'It cannot say that two out of three are enough.',
        'The days are the ones you gave. What can come back comes back at once here. In the world that takes its time.',
        'With very many parts in one tangle it does not try every way to light it. Then it says that perhaps fewer would do.',
        'That a part carries much does not say what it is worth.',
        'People are not parts. A line about a person speaks of what they do in this thing, and never of them.',
        'No one outside this project has examined or used it yet.',
      ] },
      { label: 'For a handover', text: 'Write what needs you: *keys need me*. For each part the page then names, write who could do it instead: *keys need me or Anna*, and *Anna comes from outside*. If the one you name lives from your own work, the page says so. When nothing would end without you, it says that you can hand it over.' },
      { label: 'Use', code: ['sustain.html'], note: 'Open it with a double click. It is one file, and keeps what you write on your device only. Printed, it is the picture, what it says, and your lines.' },
      { one: 'what holds when you let go' },
    ],
  ],
}, import.meta.url);
