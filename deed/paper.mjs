/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Deed: its words, and the numbers of the last good runs of the tests.   node deed/paper.mjs */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f + '.json'), 'utf8')), M = read('memory'), W = read('ways'), R = read('real'), S = read('second'), T = read('third'), n = (x) => x.toLocaleString('en');
if (M.begin + M.end + M.stopped < 1000 || !M.between || !R.kills || !S.trouble || T.moments < 1000) throw new Error('Too little was tried for a paper. Run the tests longer first, with KEEP=1.');

/* The same small deed in the paper and in the picture. It works in a folder made for it, and that is shown under a made-up name. */
const DEED = ['deed Move the bakery\'s website', '', 'copy "C:\\bakery\\public" to "C:\\bakery\\next"', 'change in "C:\\bakery\\next\\index.html" "12 Mill Lane" to "3 Market Square"', 'run node list.js in "C:\\bakery"', '  expect file "C:\\bakery\\next\\pages.txt"', '  to undo it put back "C:\\bakery\\next"', 'ask "Is the new address right?"', 'run node send.js in "C:\\bakery"', '  this cannot be taken back, because visitors see it at once'];
const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'deed-paper-'))), home = path.join(top, 'bakery'); fs.mkdirSync(path.join(home, 'public'), { recursive: true }); fs.writeFileSync(path.join(home, 'public', 'index.html'), '<h1>The bakery</h1>\n<p>You find us at 12 Mill Lane.</p>\n'); fs.writeFileSync(path.join(home, 'public', 'bread.html'), '<h1>Bread</h1>\n<p>Rye, spelt and wheat, every morning.</p>\n'); for (const f of ['list.js', 'send.js']) fs.writeFileSync(path.join(home, f), '// only looked at here\n');
fs.writeFileSync(path.join(top, 'bakery.deed'), DEED.join('\n').replaceAll('C:\\bakery', home) + '\n');
const child = spawn(process.execPath, [path.join(HERE, 'deed.js'), path.join(top, 'bakery.deed'), '--port', '0', '--quiet'], { env: { ...process.env, DEED_DATA: path.join(top, 'notes') }, stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((r) => child.stdout.on('data', (d) => { const x = /http:\/\/127\.0\.0\.1:\d+\/#[\w-]+/.exec(d); if (x) r(x[0]); })), b = await open();
try {
  const p = await b.page(url, { width: 1240, height: 1400, scale: 2 }); await p.until(() => document.querySelectorAll('#acts > li').length === 5 && !document.getElementById('do').hidden, 60000);
  await p.run((real) => { const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) t.nodeValue = t.nodeValue.replaceAll(real, 'C:\\bakery'); const s = document.createElement('style'); s.textContent = 'body::before { display: none; } .page { display: block; padding: 1rem 1.6rem; } aside, footer, #programs, #does, #says, #base { display: none !important; } main { max-width: 47rem; padding: 0; } #figure { margin: -8px 0 -6px; }'; document.head.append(s); }, home); await p.run(() => document.fonts.ready.then(() => true)); await p.wait(700);
  const box = await p.run(() => { const a = document.querySelector('main').getBoundingClientRect(), z = document.getElementById('table').getBoundingClientRect(); return { x: a.left - 14, y: a.top - 6, width: a.width + 28, height: z.bottom - a.top + 12 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } }), text = await p.run(() => document.querySelector('main').innerText); if (/[\\/]users[\\/]/i.test(text) || text.includes(top)) throw new Error('Something of this computer stands in the picture.'); fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); child.kill(); await new Promise((r) => { child.on('exit', r); setTimeout(r, 3000); }); fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

/* The line of a deed in its four states. */
const STATES = [['Before', 0, 0], ['It stands', 1, 0], ['Taken apart', -1, 0], ['Closed', 1, 1]], states = `<svg viewBox="0 0 640 128" role="img" aria-label="Four small lines. Before: hollow rings below, empty places above. It stands: filled dots above. Taken apart: filled dots below. Closed: filled dots above and a full stop at the end of the line." style="width:100%;height:auto">${STATES.map(([name, up, end], k) => { const x0 = 4 + k * 164, x = (i) => x0 + 18 + i * 28, Y = 50, D = 32, one = (cx, cy, fill, line) => `<circle cx="${cx}" cy="${cy}" r="4.6" fill="${fill}" stroke="${line}" stroke-width="1.1"/>`; return `<line x1="${x0}" x2="${x0 + 118}" y1="${Y}" y2="${Y}" stroke="black" stroke-width="1.1"/>${[0, 1, 2, 3].map((i) => `<line x1="${x(i)}" x2="${x(i)}" y1="${Y - D + 5}" y2="${end ? Y : Y + D - 5}" stroke="#b9b6ad" stroke-width="1"/>${one(x(i), Y - D, up > 0 ? 'black' : 'none', up > 0 ? 'black' : '#b9b6ad')}${end ? '' : one(x(i), Y + D, up < 0 ? 'black' : 'none', 'black')}`).join('')}${end ? `<circle cx="${x0 + 124}" cy="${Y}" r="6" fill="black"/>` : ''}<text x="${x0}" y="118" font-size="13" fill="#6e6a61">${name}</text>`; }).join('')}</svg>`;

await paper({
  name: 'Deed',
  deck: 'Every deed knows its undoing.',
  says: ['a row of risky steps, written so that anyone can read and approve it', 'shows what each step would do before anything happens', 'if one fails, or the power goes off, nothing is left half done', 'names the step from which there is no way back'],
  pages: [
    [
      { label: 'What it is', big: 'Deed carries out a row of steps, and knows the way back from each of them.' },
      { text: 'Someone moves a website, tidies up an archive or sends out a release. When step 7 fails, steps 1 to 6 have already happened, and nobody knows how to get back. AI agents now do such work too, and faster. Deed is a small plain language for these steps, and a program that carries them out.' },
      { label: 'A deed', code: DEED.filter(Boolean).map((l) => l.replace(/^ {2}/, '\u00a0\u00a0\u00a0')), note: 'One act on each line. Deed undoes its own acts by itself. Only for a program does the deed have to say how it is undone, or that it cannot be.' },
      { label: 'How it goes', steps: ['Write the deed, or let an AI write it. Read what it would do.', 'Carry it out. After each act Deed looks at what really came.', 'If something fails, all is taken apart again, the last act first. The way back ends only at an act that cannot be taken back.', 'Keep it, take it apart later, or close it. Then the way back ends too.'] },
      { label: 'After a power cut', text: 'Deed finds out how far the last act had come, and goes on or takes it apart. It does not ask its own notes alone. It asks the world. If you have worked in the same places in the meantime, it asks you first. Your work is laid aside and named, not replaced.' },
      { label: 'What it leaves', text: 'While a deed is open, a folder named .deed beside its places holds what is kept, and the way back in words. When it is closed, that goes, and only its story stays with Deed.' },
    ],
    [
      { label: 'What you see', big: 'Each act, and beside it what takes it back.' },
      { shot: 'paper/shot.png', alt: 'A line with five places above it for the acts, and below each what takes it back: rings, and for the last one a bar. Under it each act in words, beside its undoing.', note: 'The page of Deed with this deed, before anything has happened. The bar under the last act says that it has no undoing.' },
      { label: 'The line', figure: states, note: 'Above the line is what stands, below it what takes it back. When a deed is taken apart, the dots go down one after the other. When it is closed, nothing is left to take back, and the line ends in a full stop.' },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, all of them together, as one whole.' },
      { text: 'It was led through them in twelve steps. In every step a thought had to become something that the program does. A thought that could only be said did not count. These are seven of them.' },
      { label: 'The thought, and what the program does', left: 35, pairs: [
        ['Beginning and ending belong together', 'No act without its undoing beside it, on the page, in the notes and in the figure.'],
        ['First a shelter, then the world', 'A deed can be imagined as often as one likes and touches nothing. One button is the border.'],
        ['What is whole needs nobody to hold it up', 'A new thing is laid ready whole and compared, and then takes its place by one single step. What has to make way is kept.'],
        ['A whole can be a part of a larger one', 'A deed can be one act of another. If it fails, both find their way back.'],
        ['The result corrects the plan', 'After each act the place itself is looked at. What a program says of itself is one sign among others.'],
        ['Going back is a new step', 'The way back is written down before, and gone step by step. If someone else has worked there in the meantime, a person is asked.'],
        ['A pause is not an end', 'A deed that was cut off says so, and waits. It can be closed only when nothing it started still runs. Then the line gets its full stop.'],
      ] },
      { label: 'Said plainly', text: ['What is known: databases have written down the way back before each step since the 1970s. Pairing a step with one that makes up for it was described in 1987 under the name saga. Installers go back when they fail, and Terraform shows a plan before it acts.', 'What is its own: a text that anyone can read, in which each step on ordinary files carries its undoing, with the point of no return named before. We did not search everywhere for others who do this. That Deed agrees with our principles does not show that it is good. Only the tests and its use can show that.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: `Interrupted ${n(M.cuts)} times. The world was never left in between.` },
      { text: 'Nobody can cut the power of a computer thousands of times. So Deed also runs on a disk made of memory that loses its power after any step. The deeds were made up by chance, and what they should bring was worked out a second time by a plain definition that knows nothing of Deed.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`${n(M.deeds)} deeds made up by chance, with ${n(M.acts)} acts, first imagined and then done`, 'imagining changed nothing, and what came was what had been foretold'],
        [`Interrupted ${n(M.cuts)} times in ${n(M.cutDeeds)} such deeds, mostly by a power cut`, `${n(M.begin)} times as at the beginning, ${n(M.end)} times as it should be at the end, ${n(M.stopped)} times after the act that cannot be taken back, never between`],
        [`Gone back by hand ${n(M.hands)} times, with only the way back in words`, 'each time as at the beginning'],
        [`${n(R.real)} deeds on a real disk with real programs, Deed killed ${n(R.kills)} times in the middle`, 'the same, never between'],
        [`A second judge: ${n(S.cuts + S.twice)} further interruptions, ${n(S.trouble)} times a drive was full, pulled out or a file held`, 'the same, no work lost'],
        [`A third judge: ${n(T.moments)} times a person worked in the same places, at any single step`, `${n(T.named)} times the work was laid aside and named; never lost, but for the moments on the next page`],
        [`${n(M.cases + T.thirdCases)} single cases on the memory disk; on the real one files held open, programs that hang, locked folders`, `all held; ${n(W.checks)} checks on the real disk`],
      ], note: 'Numbers of the last long runs.' },
      { label: 'What broke', text: 'Much, at first. Three AIs that had not made Deed looked for holes, one after the other. The third examined only what the second had mended. It found that work done while a deed was being taken apart could be deleted without a word, and that a program ran although someone had changed it. This and more is repaired.' },
      { label: 'What this does not show', text: 'No real power was cut, and no real drive was full or pulled out. No person has tried to break it yet.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'Before anything that is hard to put right.' },
      { text: 'A website moves. An archive is put in order. An AI agent wants to change many files: it writes the deed, you read what would happen, and with one seal you allow just this, once.' },
      { label: 'What it asks of you', list: ['Windows and Node.js, 18.15 or newer. No account, no network, no administrator rights. Room for what may have to come back.', 'That you read the deed, and that whoever writes it thinks about how each program is undone.'] },
      { label: 'What it cannot do', list: ['It cannot look into a program. What is said of its undoing can be wrong.', 'It cannot know if a deed is good for you, nor who says yes. An AI agent that may run programs can also give the seal by itself.', 'It cannot call back what has left the computer. There the way back ends, and you decide about the rest.', 'A file that arrives at a place in the very instant in which the deed fills it is replaced. Work done beside a running program can be taken for that of the program.', 'What another program holds open cannot be moved. The act fails then, or the way back waits.', 'It keeps files and folders, not databases, the registry or services. In copies the day a thing was first made, its owner, and the dates and marks of folders are lost.', 'It works on drives with a letter. On sticks formatted as FAT and on network drives a power cut can leave more disorder than it can foresee.', 'Tried on Windows 11 only. One deed is carried out at a time.'] },
      { label: 'Use', text: 'Double click `DEED.bat` in the folder `deed`, and the page opens. This line, typed in the main folder, says what a deed would do and changes nothing:', code: ['node deed/deed.js imagine "C:\\my\\move.deed"'] },
      { one: 'every deed knows its undoing' },
    ],
  ],
}, import.meta.url);
