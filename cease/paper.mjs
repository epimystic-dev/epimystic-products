/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Cease: its words, and the numbers of the last good runs of the tests.   node cease/paper.mjs */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f), 'utf8')), logic = read('logic.json'), page = read('page.json'), rates = read('rates.json'), look = read('look.json'), full = read('look-busy.json'), slow = Math.max(...full.looks.map((l) => l.seconds)), real = read('real.json'), exam = read('examined.json'), n = (x) => x.toLocaleString('en'), pct = (a, b) => `${(Math.floor(1000 * a / b) / 10).toFixed(1)}\u00a0%`, W = rates.ways, before = W['with an earlier picture'], name = W['by its name alone'], came = W['by what came between two pictures'];
if (real.missing !== 0) throw new Error('Something was missing on the real computer. The paper must then say something else.');
if (exam.wrong !== 0 || exam.hidden !== 0 || exam.falseEnd !== exam.falseEndTold) throw new Error('The numbers of the examiner have changed. The paper must then say something else.');

/* a picture of the page with its own made-up example */
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'cease-paper-')), child = spawn(process.execPath, [path.join(HERE, 'cease.js'), '--port', '0', '--quiet'], { env: { ...process.env, CEASE_DATA: top }, stdio: ['ignore', 'pipe', 'inherit'] }), address = await new Promise((r) => child.stdout.on('data', (d) => { const x = /(http:\/\/127\.0\.0\.1:\d+\/\?\S+)/.exec(d); if (x) r(x[1]); })), b = await open();
try {
  const p = await b.page(address, { width: 1340, height: 1000, scale: 2 }); await p.run(() => document.getElementById('example').click()); await p.until(() => !document.getElementById('answer').hidden && !document.body.classList.contains('works'), 60000);
  await p.run(() => { document.getElementById('when').textContent = 'by Halden Works'; document.getElementById('made').hidden = true; document.getElementById('advice').hidden = true; document.querySelector('#answer .row').hidden = true; const s = document.createElement('style'); s.textContent = 'body::before { display: none; } main { padding: 1.2rem 2rem; }'; document.head.append(s); }); await p.run(() => document.fonts.ready.then(() => true)); await p.wait(600);
  const box = await p.run(() => { const a = document.querySelector('main').getBoundingClientRect(), f = document.getElementById('figure').getBoundingClientRect().top, z = document.querySelector('#parts section').getBoundingClientRect(); return { x: a.left, y: f, width: a.width, height: z.bottom - f + 18 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } }); fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); child.kill(); await new Promise((r) => { child.on('exit', r); setTimeout(r, 3000); }); fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

await paper({
  name: 'Cease',
  deck: 'Is it really over?',
  says: ['shows what of a program still runs, starts by itself, listens or lies there', 'tells an end from a pause', 'says how you can end each thing yourself, and ends nothing', 'one page to close with, for a program or for anything else'],
  pages: [
    [
      { tight: true },
      { label: 'What it is', big: 'Cease says whether something on your computer has really ended.' },
      { text: 'You remove a program, and its window is gone. But a service may still start with the computer, a task may still run at three in the morning, and a port may still be open. Cease asks Windows what is alive, finds what belongs to the thing you name, and answers in plain sentences.' },
      { label: 'A made-up computer', shot: 'paper/shot.png', alt: 'A circle with three moving dots and one open dot, a line below with three dots at rest, and the answer: Partly ended. One program and one service still run, and one port is open.', note: 'Filled dots are alive and move. The open one rests and will start again. What has stopped lies on the line. When all of it lies there, the circle closes to a full stop.' },
      { label: 'How it goes', steps: ['Write what should be over: a program, a word or a folder. A name that only comes near is asked back.', 'Read the answer: ended, partly ended, only resting, or not enough to tell.', 'Press a line. It says what this is, how it is known that it belongs here, and how you can end it.', 'Look again. What has stopped falls to the line.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Cease was led through all of them together, in twelve steps. In every step a thought had to become something that the program does. A thought that could only be said did not count. These are seven of them.' },
      { label: 'The thought, and what the program does', left: 34, pairs: [
        ['A pause is not an end', '*Only resting* is an answer of its own. It says when the thing starts again, and by what.'],
        ['What was once set going goes on by itself', 'Cease looks for the service, the task and the entry that start a thing when nobody thinks of it any more. The part that keeps others alive is named first.'],
        ['Taking apart is work too', 'While a remover still runs, or files wait for the next restart, nothing is called ended.'],
        ['Each thing in its own place', 'Everything goes to the innermost owner it fits. What others still use is listed apart. No way is shown to end a part of Windows.'],
        ['A word is not the fact', 'A closed window and a missing name in a list are only signs. Each line says how it was known.'],
        ['Whoever checks can be checked', 'An end is looked at a second time by another means of Windows. Nearly every line has a command that shows the same without Cease.'],
        ['Only what is done reaches the world, and its result teaches', 'You end things, not Cease. The next look tells what came of it.'],
      ] },
      { label: 'Said plainly', text: ['What is known: Autoruns by Microsoft lists far more places from which something can start. Regshot and the Attack Surface Analyzer compare pictures from before and after an installation. Uninstallers search for leftovers, and delete them.', 'What is its own: one question with four answers, the pause as one of them, what others use kept apart, plain words for each way out, and that it touches nothing. We did not search everywhere for others who do this. That Cease agrees with our principles does not show that it is good. Only what was measured, and its use, can show that.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: 'It was counted where the truth is known.' },
      { text: 'On a real computer nobody knows for certain what belongs to what. So computers were made up by two hands: by us, and by an examiner who wrote down programs from memory, most of them before reading the rules. The programs are then removed, well or badly. What belongs to what is known there from the making, and Cease does not get to see it.' },
      { label: 'What was tried', table: [['What', 'Result in the last run'],
        [`The examiner: ${exam.programs} programs, nearly all real ones, on two crowded computers, each removed once badly and once well, and asked for in two ways`, `${exam.right} of ${exam.asked} answers right; ${exam.wrong} of ${exam.taken} things taken from others; of ${exam.alive} living leftovers ${exam.found} found and ${exam.unsure + exam.beside} named as uncertain. Called ended ${exam.falseEnd} times while something lived, each time with that said beside it`],
        [`${n(logic.pairs)} pairs of pictures, with ${n(logic.deeds)} things done between them: ended, begun anew, moved, renamed, switched off`, 'each one found, and nothing else'],
        [`${n(logic.compared)} pairs compared a second time, slowly, each thing with every other`, 'the same'],
        [`What was left over on ${n(rates.computers)} made-up computers`, `found ${pct(before.found, before.planted)} with a picture from before the removal, ${pct(name.found, name.planted)} by the name alone`],
        ['Things of other programs, some with nearly the same name', `${n(before.wrong + name.wrong + came.wrong)} of ${n(before.taken + name.taken + came.taken)} taken wrongly`],
        ['The answer to "Is it over?"', `right in ${pct(before.right, before.verdicts)} with such a picture and in ${pct(name.right, name.verdicts)} by the name alone, on ${n(before.verdicts)} computers; ${before.falseEnd + name.falseEnd === 0 ? 'never called ended while something of it was alive' : `called ended although something was alive on ${n(before.falseEnd)} and ${n(name.falseEnd)}`}`],
        [`${before.stray} more computers, on which something was still alive somewhere else under a name that tells nothing`, `found on ${before.strayFound} with such a picture and wrongly called ended on ${before.strayEnd}, ${before.strayTold === before.strayEnd ? 'each time with this thing named in the answer' : `with this thing named in the answer on ${before.strayTold}`}; with pictures from before and after the installation found on ${came.strayFound === came.stray ? 'all' : came.strayFound}`],
        ['A real computer, held against four other commands of Windows', 'nothing was missing'],
        ['The page in a real browser, also with names of 200 letters, with letters twice as large, and by keyboard', `${page.checks} checks, all held`],
      ], note: `While other programs used ${Math.min(...look.looks.map((l) => l.busy))} to ${Math.max(...look.looks.map((l) => l.busy))} % of a real computer, one look at it took ${look.best} seconds at best and ${look.middle} in the middle of five; when they used nearly all of it, up to ${slow}.` },
    ],
    [
      { tight: true },
      { label: 'What broke', text: ['We found first that Cease took an editor with one of its files open for a part of the program, forgot older pictures too soon, and took three planned tasks for one. Then an examiner who had not seen how it was made tried it on other made-up computers. Of 348 questions 298 were answered rightly, and one thing in four that it named belonged to somebody else.', 'Asked about the calculator of Windows, Cease showed how to switch off the virus scanner, because both names begin in the same way. Asked about a program that was gone, it answered about another one with a longer name. It took the shop for a part of each game that came from it, and one version for the other. It called ended what still ran while Windows hid its place, what a planned task started in a folder, what npm had put in, what lay on a drive that was not connected. After its folder was carried to another computer, it said that things had ended which were never there. The final record often said something else than the answer.', 'All this is repaired, and the tests now look for each of these faults.'] },
      { label: 'What this does not show', text: 'The computers were made up by two hands, but both are ours. Real installers have habits that nobody here has thought of. What was found on made-up computers is what Cease can do, not a promise for yours.' },
      { label: 'What it cannot do', list: ['Without administrator rights some programs hide where they lie, and some planned tasks stay unseen. Each answer says so.', 'It does not look at add-ons in a browser or in the Explorer, at firewall rules, printers and other settings, at the rarer places from which something can start, into virtual machines, at other computers, or on the internet.', 'Whose a thing is, it tells by the place, the name and the maker. That is mostly right, and not always. When two programs of one maker share a service and one of them goes, it cannot tell whose it was, and names it beside the answer.', 'Something under a name that tells nothing, in a place of its own and signed by nobody, can only be found with a picture from before and one from after.', 'Of a running program Windows does not tell in which folder it was started. If it names no file there, it cannot be linked with that folder.', 'It does not find what hides on purpose. That is the work of a virus scanner.', 'It is a look at one moment. What runs only between two looks is not seen.', 'Ended means that nothing of it is alive, not that everything about you was deleted.', 'Tried on Windows 11 in English only, and with a Node.js of 64 bits.'] },
    ],
    [
      { label: 'Where it fits', big: 'After a trial, before a handing over, and when something feels too slow.' },
      { text: 'A program was removed and something of it seems to go on. An AI tool or a script has set something up. A work computer is handed on, and someone asks what was closed. For a contract, a project or a club you answer the same questions by hand, and the same rule gives the verdict. It is for programs, projects and contracts, not for people.' },
      { label: 'What it asks of you', list: ['Windows and Node.js, 18 or newer. No account, no network, no administrator rights.', 'A picture from before an installation and one from after it, if you want to be sure to find what goes under a name that tells nothing.', 'That you read the reason in a line before you end something.'] },
      { label: 'What it leaves', text: 'Its pictures and answers lie in one folder beside it. Only the page that Cease opens itself can ask it. It enters nothing into Windows, and when nobody has looked for ten minutes, it ends itself.' },
      { label: 'Use', code: ['cease/CEASE.bat', 'node cease/cease.js over "Example Sync"'], note: 'Double click the first, or drop a folder on it. The second is for the command line, typed in the main folder.' },
      { one: 'when nothing of it is alive, it is over' },
    ],
  ],
}, import.meta.url);
