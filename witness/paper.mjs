/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Witness: its words, and the numbers of the last run of the tests.   node witness/paper.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), said = Object.fromEntries(['test', 'desk', 'command', 'page', 'speed'].map((n) => [n, fs.readFileSync(path.join(HERE, 'results', n + '.txt'), 'utf8')]));
for (const n of ['test', 'desk', 'command', 'page']) if (!/all held/.test(said[n]) || /FAILED/.test(said[n])) throw new Error(`results/${n}.txt does not say that all held.`);
const n = (x) => x.toLocaleString('en'), num = (s) => +s.replace(/,/g, ''), get = (file, re) => { const m = re.exec(said[file]); if (!m) throw new Error(`Not found in results/${file}.txt: ${re}`); return m.slice(1); };
const [bits] = get('test', /changed: ([\d,]+) changes, all found/), [other] = get('test', /Other bytes in their place: ([\d,]+), all found/), [cases, right] = get('test', /described rightly (\d+) times of (\d+)/).reverse(), [mixed, ends] = get('test', /([\d,]+) records damaged[^]*?except (\d+) that were a true record without its end/), [anew] = get('test', /in all (\d+) cases, never wrongly/), [saidOf, sentences] = get('test', /about ([\d,]+) records that were changed in one to four of \d+ ways was held against the plain definition: ([\d,]+) sentences, all true/), [single] = get('test', /all (\d+) of records with 1 to 33/), [words, parts] = get('test', /; ([\d,]+) times the words of another moment, and (\d+) messages/), [refused] = get('test', /: ([\d,]+) refused, \d+ put right/), [letters, wholes] = get('test', /([\d,]+) messages and ([\d,]+) whole records quoted/), [signs] = get('test', /by a message of ([\d,]+) signs/), [agree, of] = get('test', /same result for (\d+) of (\d+) records/);
const [killed] = get('desk', /and (\d+) times by killing/), [four] = get('desk', /same time: (\d+) of 48/), [planted, kinds] = get('desk', /second look: (\d+) faults of (\d+) kinds/), [table] = get('command', /came back: ([\d,]+) different cases/), [checks] = get('page', /(\d+) checks in the browser/), [added] = get('speed', /10,000 entries [^]*?pressed to the disk in ([\d.]+)/);
/* the reckoning for eight words. A graphics card with 20 thousand million SHA-256 a second is assumed, from memory */
const CARD = 2e10, hours = 1.2533 * 2 ** 48 / CARD / 3600, quick = 1.2533 * 2 ** 72 / CARD / 3.156e7, years = quick * 2 ** 21, part = (words) => 1.2533 * 2 ** (9 * words + 21) / CARD / 3600;      // part: hours, when only so many of the eight are compared

/* how one entry is shown alone: from its ring the way leads up to the one point that the words hold. Beside the way stand the marks that are sent along */
function tree(count, i) {
  const X = (k) => 24 + 56 * (k - 1), Y = [120, 86, 54, 22], line = (a, b, c, w) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}"/>`, ring = (x, y, r, c, w, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="${w}"/>`; let s = '', from = i, at = [X(i), Y[0] - 11];
  for (let k = 1; k <= count; k++) s += k === i ? ring(X(k), Y[0], 11, '#000', 1.6) + ring(X(k), Y[0], 2.6, '#000', 0, '#000') : ring(X(k), Y[0], 11, '#b9b6ad', 1);
  for (let level = 1, span = 1; span < count; level++, span *= 2) { const first = from - ((from - 1) % (2 * span)), mid = (X(first) + X(first + 2 * span - 1)) / 2, left = (from - 1) % (2 * span) < span, other = left ? first + span : first, side = [(X(other) + X(other + span - 1)) / 2, level === 1 ? Y[0] - 11 : Y[level - 1]], up = [mid, Y[level]]; s += line(side, up, '#b9b6ad', 1) + line(at, up, '#000', 1.4) + ring(...side, 3, '#6e6a61', 1, '#fff'); at = up; from = first; }
  return `<svg viewBox="0 0 440 150" width="440" height="150" role="img" aria-label="Eight rings in a row. From the third one a line leads up to a single point, the eight words.">${s}${ring(...at, 4.6, '#000', 0, '#000')}<text x="${at[0]}" y="${at[1] - 11}" text-anchor="middle">the eight words</text><text x="${X(i)}" y="146" text-anchor="middle">entry ${i}</text></svg>`;
}

/* a picture of the page: in its example one word was changed after the eight words had been given away */
const b = await open();
try {
  const p = await b.page('witness/witness.html', { width: 860, height: 1200, still: true, scale: 2 }), LONG = 90000; await p.run(() => document.getElementById('example').click()); await p.until(() => document.querySelectorAll('#words span').length === 8, LONG);
  await p.run(() => [...document.querySelectorAll('#entries button')].find((x) => x.textContent === 'Try these words').click()); await p.until(() => /These words hold/.test(document.getElementById('fits').textContent), LONG);
  await p.run(() => { document.getElementById('try').click(); const t = document.getElementById('tried'); t.value = t.value.replace('since Monday', 'since Sunday'); t.dispatchEvent(new Event('input')); }); await p.until(() => /was changed after they were given/.test(document.getElementById('fits').textContent), LONG);
  await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before, aside, footer, #trying, #second, #entries, #listname, #listhelp, #older, #now, #mended, .row:has(#try) { display: none !important; } .page { display: block !important; padding: 1.2rem 1.4rem .6rem !important; min-height: 0 !important; } main { max-width: none !important; }'; document.head.append(s); document.activeElement.blur(); scrollTo(0, 0); document.getElementById('fits').textContent = ''; document.getElementById('tried').dispatchEvent(new Event('input')); }); await p.until(() => /was changed after they were given/.test(document.getElementById('fits').textContent), LONG); await p.wait(500);      // drawn once more, in the new width
  const box = await p.run(() => { const r = document.querySelector('main').getBoundingClientRect(), l = document.getElementById('fitsmore').getBoundingClientRect(); return { x: r.left - 16, y: r.top - 12, width: r.width + 32, height: l.bottom - r.top + 26 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
  fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

await paper({
  name: 'Witness',
  deck: 'What was expected, what was done, what came back.',
  says: ['a record in one plain text file, each entry closed to the one before it', 'what you expect is closed before the act, and what came back after it', 'eight spoken words, given away, hold all you wrote until then', 'one page that needs no program and no network'],
  pages: [
    [
      { tight: true },
      { label: 'What it is', big: 'Later nobody can say what was really expected.' },
      { text: ['When something is over, we write down how it went, and by then we know how it should have been. Records are made afterwards, and they are changed. Witness keeps one while you go along: for a repair, an experiment, a handover, a manuscript, or the work of an AI agent.', 'Every entry is closed to the one before it by a mark, a long number that is worked out from its text and from the mark before it. If one is changed or exchanged, taken out of the middle or put in between, the chain opens at that place. Someone who knows how can close everything after it anew. So Witness makes eight words from all that is written so far. Give them away, and later they show whether it still stands as it stood.'] },
      { label: 'One word was changed', shot: 'paper/shot.png', alt: 'A chain of ten rings. The ring of the second entry stands open. The page says: It opens at entry 2. Below, eight words were typed, and it says: These words hold entries 1 to 8, and entry 2 was changed after they were given.', note: 'In entry 2 someone changed Monday to Sunday, after Meera had got the words by letter.' },
      { label: 'How it goes', steps: ['Before you do something, write what you expect and close it. Then do it, and write what came back.', 'Hold a text or a picture as it stands today. Only its name, its size and its mark are written, never what is in it.', 'Give the eight words to someone, best before you act: by letter, in a message, on a page that others see.', 'Later, whoever has the words drops the record on the page and types them. It says up to where everything stands as it stood.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Witness was led through all of them together, in twelve steps. In each step a thought had to become something that the program does. Here are seven.' },
      { label: 'The thought, and what Witness does', left: 36, pairs: [
        ['Nothing outside is needed', 'No service stamps the time, no authority keeps the record, and the page allows itself no connection. The file can still be read when Witness is long gone.'],
        ['What carries itself holds', 'No one guards the record. Every mark is made from the one before it, so each entry holds all that was written up to itself.'],
        ['Only what is done reaches the world, and its result teaches', 'The expectation is closed first. Only then does the command run. What came back is held against it.'],
        ['Whoever checks can be checked', 'A second look goes through the record, the results of the program included. It is a record too, and a third look can repeat it.'],
        ['A word is not the fact', 'When a command says that all went well, that is its own word. That an entry stood there does not make it true.'],
        ['Nothing is undone; going back is a new step', 'There is no way to change or delete an entry. A correction is a new entry that names the old one.'],
        ['What has ended can still be seen', 'An entry that was taken out leaves an empty place in the chain, and it is said how many are missing.'],
      ] },
      { label: 'Said plainly', text: ['What is known: trees of marks (Ralph Merkle, 1979), documents closed to one another (Stuart Haber and Scott Stornetta, 1991), records in which a later change shows (Bruce Schneier and John Kelsey, 1998), and short proofs from them (Scott Crosby and Dan Wallach, 2009). The letters of the eight words, and their order, are those of the proquint (Daniel S. Wilkerson, 2009).', 'What is its own: expectation, act and return in one record; a picture that opens where something was changed; a second look that can be looked over; and that it says only what the marks show. We did not search exhaustively. That it follows principles proves nothing about it.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: 'Every change was found: by the file alone, or by the words.' },
      { text: `Two programs that do not know each other were asked. The second was written in another language, by another AI, from the description alone; an examiner added to it. On ${of} records and messages, whole, damaged and forged, both said the same ${agree} times.` },
      { label: 'What was tried', table: [['What', 'Result'],
        ['Every bit of three records changed, and other bytes put in their place', `${n(num(bits) + num(other))} changes, all found and shown at their place`],
        ['Entries taken out, doubled, exchanged, moved, put in', `${cases} cases, all found and described rightly`],
        ['Messages and whole records quoted, wrapped and bent as mails do', `${letters} and ${wholes}, all read as they were. One word changed besides was found every time`],
        ['Records damaged by chance in one to four ways', `${mixed}, all found but ${ends} that only lacked their end. Later words show those`],
        ['Is every sentence true that is said about a broken record?', `${sentences} sentences about ${saidOf} records, each held against the plain rule: all true`],
        ['All written anew from one place on, by someone who knows how', `closed in itself. Words given away before show it in all ${anew} cases`],
        ['Single entries shown alone', `${single} hold for their words. ${words} times other words, ${parts} made-up messages and ${refused} changed bits were refused`],
        ['The power cut after every step of writing', `also by killing the program, ${killed} times. The last entry was whole or not there`],
        ['Four programs writing at once', `all ${four} entries are there`],
        ['Faults planted for the second look', `${planted} of ${kinds} kinds, all found and nothing else`],
        ['What came back against what was expected', `${table} cases, each as a plain table says`]],
      note: `And ${checks} checks of the page in a real browser. A message that shows one entry of a thousand is ${signs} signs long.` },
      { label: 'What others do better', text: 'Services that stamp the time give a day that many already trust. Programs like `git` keep the contents too, and not only their marks. Witness needs one person who keeps your words.' },
    ],
    [
      { tight: true },
      { label: 'Eight words', big: 'How sure are they?' },
      { text: 'Whoever wants another record for words that were given away has to try about 2^144 times. No one can. The keeper of a record has an easier way: to make two records with the same words *beforehand*, and to show later the one that suits. So the words are longer than they would have to be for everyone else, and every try is made slow on purpose.' },
      { table: [['Eight words', 'Tries to make such a pair', 'One graphics card needs about'], ['of four letters, made quickly', '2^48', `${Math.round(hours)} hours`], ['of six letters, made quickly', '2^72', `${n(Math.round(quick / 1000) * 1000)} years`], ['*of six letters, each try slowed by a million rounds*', '2^72', `*${Math.round(years / 1e9)} thousand million years*`], ['the same, but only *three* or *four* of the eight are compared', '2^27 or 2^36', `${Math.round(part(3))} hours or ${Math.round(part(4) / 240) * 10} days`]], note: 'Reckoned for a card that makes 20 thousand million SHA-256 in a second; that number is from memory. So all eight are compared, and a slip of the ear is told but not let pass.' },
      { label: 'One entry alone', figure: tree(8, 3), note: 'You can show someone the third entry and nothing of the others but how many there are. The message holds this entry and the three marks beside its way up. With them, whoever has the eight words can work out that it stood there.' },
      { label: 'What broke', text: ['Another AI, which had not made Witness, tried to break it three times and named 50 faults. A forged record could carry a true message inside it and pass. Two windows could lose entries to one another.', 'Then an examiner, an AI again, named 49 more. A record with other line ends was condemned at every entry when one word was changed. An entry shown alone was called true. Words out of the record itself passed for a proof. An honest message was refused because a mail had wrapped it. All this is repaired or stands among the limits, and the tests look for it.'] },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'For whatever may be asked about later.' },
      { label: 'What it asks', text: 'A browser, on a computer or a phone. For commands and agents Node.js 22 or later. And one person who will still have your eight words.' },
      { label: 'What it cannot do', list: [
        'Whoever holds the file can write all of it anew and close it again, or cut off its end. Only words that were given away can show that.',
        'The words do not show that a record was the only one. Someone can keep ten of them with ten forecasts, and later show the one that suits.',
        'The clock of your own computer proves nothing to others. What counts is the day on which someone else had the words.',
        'It sees what is written, and not what happened. Whoever writes down afterwards what they expected is not found out. Only when Witness runs a command itself is the order sure.',
        'A mark shows that a file is the same, and not that it is true or who made it. A lost file cannot be brought back from it, but what stands in a very short one can be found by guessing.',
        'The words of a command and the last lines of its output stand in the record. Do not put a password there.',
        `It is made for thousands of entries. With ten thousand, one more took ${added} seconds on a busy computer. If the page and a program write in the same instant, one can be lost.`,
        'Some browsers throw away after some days what a page keeps, so save the record as a file. Check with your own copy of Witness, never with one from the person whose record you check.',
        'Tried on Windows 11 with Chrome and Node.js 26 only. No one outside this project has examined or used it.',
      ] },
      { label: 'Use', code: ['witness.html'], note: 'It opens with a double click and has an example. For commands and agents there is `witness.js`.' },
      { one: 'whoever has the words can look' },
    ],
  ],
}, import.meta.url);
