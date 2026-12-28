/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Moment: its words, and the numbers of the last good run of the tests.   node moment/paper.mjs */
import fs from 'node:fs';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('results/' + f, import.meta.url), 'utf8')), t = read('test.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');

/* a picture of the page with a made-up question, just opened: the people at the left, what they said at the right */
const b = await open();
try {
  const p = await b.page('moment/moment.html', { width: 900, height: 760, still: true, scale: 2 });
  await p.run(() => {
    const type = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, all = (s) => [...document.querySelectorAll(s)], press = (x) => all('button').find((e) => e.textContent === x).click();
    document.querySelector('input[value=number]').click(); type(all('textarea')[0], 'How many days will it really take?'); type(document.querySelector('main input:not([type=radio])'), 'days'); type(all('textarea').at(-1), 'Meera, Arun, Devi, Kiran, Noor'); press('Begin');
    for (const [name, v] of [['Meera', 5], ['Arun', 6], ['Devi', 5.5], ['Kiran', 21], ['Noor', 7]]) { press(name); type(document.querySelector('.number input'), String(v)); press('Seal it'); } press('Open');
    const s = document.createElement('style'); s.textContent = 'body::before, .band, aside h1, .deck, .after, .list, .question + p { display: none !important; } .page { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr); gap: 0 1.8rem; min-height: 0; max-width: 800px; margin: 0; padding: 26px 30px 22px; } aside { position: static; } main { padding: 0; max-width: none; } #people { margin: 0 0 .6rem; }'; document.head.append(s); return document.fonts.ready.then(() => true);
  }); await p.wait(900);
  const box = await p.run(() => { const r = document.querySelector('.page').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
  fs.mkdirSync(new URL('paper/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('paper/shot.png', import.meta.url), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

await paper({
  name: 'Moment',
  deck: 'Each writes alone. All of it opens at once.',
  says: ['no one sees an answer until everyone has sealed theirs', 'no one can change their answer after reading the others', 'draws lots too, and no one can choose the result', 'one page that works over any chat, without a server or an account'],
  pages: [
    [
      { label: 'What it is', big: 'Moment lets several people answer one question before they hear each other.' },
      { text: 'When people answer one after another, the first voice bends the rest, and nobody finds out what each of them would have said alone. With Moment everyone writes for themselves and seals what they wrote. When all have done so, all of it opens.' },
      { label: 'A made-up question', shot: 'paper/shot.png', alt: 'Five people on one line. They were asked how many days it will really take. Four of the five answers lie between 5 and 7 days, and one stands at 21.', note: 'Five people have answered and all of it has just opened. The one who stands apart may know something the others do not.' },
      { label: 'How it goes', steps: ['Someone writes a question and who takes part. The answers can be words, a number, or one of several things. Or lots are drawn.', 'Each answers alone and seals the answer. A sealed answer goes into any chat. No one can read it there.', 'When all sealed answers are there, each sends a key.', 'With the last key everything opens, the same for everyone.', 'Then the group can ask once more, say back what another one meant, or choose among the answers.'] },
      { text: 'Around one table a single device goes from hand to hand, and there are no keys to send.', soft: true },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Moment was led through all of them together, in twelve steps. In each step a thought had to become something that the page does. Here are seven of them.' },
      { label: 'The thought, and what the page does', left: 36, pairs: [
        ['Nothing outside is needed', 'No server, no account, and no one who sees more than the others. The chat carries the answers and cannot read them.'],
        ['One, and truly different within', 'One question for all, word for word. The answers stay apart, and their middle is never called their opinion.'],
        ['What carries itself holds', 'A page gives out its key only when it has every sealed answer. After that no other one counts.'],
        ['Whoever checks can be checked', 'Every key says which sealed answers its owner had. If two people had different ones, nothing opens.'],
        ['The result teaches', 'The group can answer once more. The page shows how each has moved.'],
        ['Nothing is undone', 'What is sealed stays as it is. A second answer is told to everyone.'],
        ['No one is first', 'Answers in words are shown in an order that is drawn from the keys of all together.'],
      ] },
      { label: 'Said plainly', text: ['What is known: to seal first and open later is called a commitment. Manuel Blum showed in 1981 how to toss a coin over the telephone with it. To ask a group again after it has seen its first answers is the Delphi method, from the 1950s. Software teams do it with their estimates and call it planning poker.', 'What is its own: that it needs no service, that sealed answers can travel through any chat, and that asking again, saying back and choosing grow out of one moment. We did not search everywhere for others. That it follows principles proves nothing about the page. For that there are the tests.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: 'Whoever has read the others can no longer change their own answer.' },
      { text: 'A sealed answer hides what was written, and it binds the one who wrote it. The tests play a dishonest person who sees everything that is sent, seals again after reading, writes the keys of others again, and sends some people something else in private. The honest ones do what the page tells them.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`${n(t.moments)} moments of 2 to 8 honest people, each on their own device`, 'all opened, the same for all, none before the last key. A second reader, written from the description, agrees'],
        [`${n(t.attacked)} moments with a dishonest person, ${n(t.moves)} dishonest moves`, `${n(t.attackedOpen)} opened with the honest answers, the same for all, ${n(t.attackedShut)} stayed shut. No answer made after reading was shown`],
        [`${n(t.flips)} single bits changed in sealed answers and keys`, 'nothing opened'],
        [`${n(t.draws)} draws in which only the last person's key changes`, 'who is drawn, who comes first, who gives to whom: all even'],
        [`${n(t.chats)} chats in ${t.styles} forms known from mail and chat programs`, 'every sealed answer and key found'],
        [`${n(t.sentences)} sentences about numbers`, 'each counted again, all true'],
        ['The page in a real browser: at a table, over a chat, as a link, 40 people, the keyboard alone, a dishonest person', `${n(page.checks)} checks, all held`],
      ], note: 'Numbers of the last run.' },
      { label: 'What broke', text: 'Another AI, which had not made Moment, had the task to break it, and it broke. The last one could read all answers, exchange their own and write the keys of the others again, and every page opened as if nothing had happened. The last one to seal could not send their answer. A second question took away the key of the first. 1,200 was taken for 1.2. All this is repaired, and the tests now look for each of these faults.' },
      { label: 'What others do better', text: 'A service on the internet needs one press from each person, reminds those who are late, and can hide the names. Here each person sends two messages, and no one is reminded.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'Before the discussion, and not instead of it.' },
      { text: 'A team that has to say how long something takes. A family with a house. A board, a class, a choir. Friends who draw who gives to whom.' },
      { label: 'What it asks', text: 'That everyone takes part. One who stays away holds up all the others. You can then begin again without them, and what you wrote is still there.' },
      { label: 'What it cannot do', list: [
        'Whoever gives out their key last could read the others first, with a changed program. They cannot change their answer any more. They can refuse to open it, and everyone sees who did.',
        'In a draw the last one could therefore see the result first and stay away. They cannot choose it.',
        'It shows that an answer belongs to a name. The chat says who sent it.',
        'Whoever copies only one message out of the chat sees only what its sender has put into it. The whole chat is safer.',
        'A sealed answer shows roughly how long it is. When the keys are out, everyone who can read the chat can open it.',
        'On one device, whoever controls the device could look.',
        'The key is only in the browser where you wrote. If that is cleared, it is lost.',
        'Answers given at the same moment are free of each other. They are not therefore right.',
        'The page speaks only English, and it always shows the names.',
        'It was tried in one browser on one computer, not yet on real phones or inside real chat programs.',
        'No one outside this project has examined or used it.',
      ] },
      { label: 'Use', code: ['moment.html'], note: 'Open it with a double click, and send the same file to everyone who takes part. Phones often show a file only as a preview. For them, put it on a website and send the link.' },
      { one: 'each alone, and all at once' },
    ],
  ],
}, import.meta.url);
