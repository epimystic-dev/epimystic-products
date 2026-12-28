/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Womb: its words, and the numbers of the last good runs of the tests.   node womb/paper.mjs */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f), 'utf8')), cut = read('cut.json'), whole = read('whole.json'), home = read('home.json'), page = read('page.json'), n = (x) => x.toLocaleString('en');

/* a picture of the page: a made-up garden plan, and a program that says less than it does */
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'womb-paper-')), F = path.join(top, 'garden plan'), put = (f, c) => { fs.mkdirSync(path.dirname(path.join(F, f)), { recursive: true }); fs.writeFileSync(path.join(F, f), c); };
put('plan.md', '# The garden\n\nThree beds.\nOne path.\nA bench under the pear tree.\n'); put('beds/north.txt', 'beans\npeas\n'); put('old notes.txt', 'dig in march'); put('improve.js', "const fs=require('fs');fs.writeFileSync('plan.md',fs.readFileSync('plan.md','utf8').replace('Three beds.','Four beds, one for herbs.'));fs.writeFileSync('beds/herbs.txt','sage\\nthyme\\n');fs.rmSync('old notes.txt');console.log('I have improved the plan.')");
const child = spawn(process.execPath, [path.join(HERE, 'womb.js'), F, '--port', '0', '--quiet'], { env: { ...process.env, WOMB_DATA: path.join(top, 'data') }, stdio: ['ignore', 'pipe', 'inherit'] }), address = await new Promise((r) => child.stdout.on('data', (d) => { const x = /http:\S+/.exec(d); if (x) r(x[0]); })), b = await open();
try {
  const p = await b.page(address, { width: 1240, height: 1100, scale: 2, still: true }); await p.until(() => document.getElementById('path').value.endsWith('garden plan')); await p.run(() => document.getElementById('domake').click()); await p.until(() => !document.getElementById('one').hidden, 60000); await p.run(() => { document.getElementById('command').value = 'node improve.js'; document.getElementById('dorun').click(); }); await p.until(() => document.getElementById('ended').textContent.startsWith('It ended'), 60000); await p.wait(500);
  await p.run(() => [...document.querySelectorAll('#changes .p')].find((x) => x.textContent === 'plan.md').click()); await p.until(() => document.querySelector('.diff .n'));
  await p.run(() => { document.getElementById('real').textContent = 'C:\\my\\garden plan'; document.getElementById('work').textContent = 'C:\\my\\.womb\\garden plan-20261224-091500-3f7a\\work'; document.activeElement?.blur(); const s = document.createElement('style'); s.textContent = 'body::before { display: none; } .page { display: block; max-width: none; padding: 0; } aside, footer, #run, #name { display: none !important; } main { max-width: 1000px; display: grid; grid-template-columns: 24rem minmax(0, 1fr); gap: 0 2.4rem; align-items: center; padding: 22px 26px; } #sky { max-width: none; overflow: hidden; } #sky text { font-size: 19px; } .diff { max-height: none; }'; document.head.append(s); document.getElementById('sky').setAttribute('viewBox', '178 6 462 312'); return document.fonts.ready.then(() => true); }); await p.wait(400);
  const box = await p.run(() => { const r = document.querySelector('main').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } }); fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); child.kill(); await new Promise((r) => { child.on('exit', r); setTimeout(r, 3000); }); fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

await paper({
  name: 'Womb',
  deck: 'Try anything in shelter. Then let it be born whole, or let it go.',
  says: ['a program, a script or an AI agent works on a full copy of a folder', 'you see what it really changed, whatever it says of itself', 'all of it passes into the real folder at once, or nothing does', 'and there is a way back'],
  pages: [
    [
      { label: 'What it is', big: 'In Womb anything can first work on a copy of your folder.' },
      { text: 'More and more is done to our files by programs and AI agents that we cannot follow. They say that all went well. What they did is another matter. In Womb they work on a copy that lies beside the folder. Afterwards you see every file that was formed, changed, moved or ended, line by line, and you decide.' },
      { label: 'A made-up plan', shot: 'paper/shot.png', alt: 'A circle, the shelter, with three dots in it, above a line, the real folder. Beside it stands: It ended and says that all went well. Below is what it really did. One formed, one changed and one ended, and the changed line of the plan.', note: 'The program said: I have improved the plan. It did not say that the old notes are gone. The circle is the shelter, the line below it is the real folder. If all of it is born, the dots come down to the line.' },
      { label: 'How it goes', steps: ['Choose a folder. Womb makes the copy.', 'Run something in it, or work in it by hand.', 'Look at what changed. Take the mark away from what you do not want.', 'Let it be born, or let it go. A birth can be taken back.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Womb was led through all of them together, in twelve steps. In each step a thought had to become something that the program does. Here are seven.' },
      { label: 'The thought, and what the program does', left: 35, pairs: [
        ['First shelter, then the world', 'In the copy everything may go wrong. The way out is one button. If a program inside asks to be born, it is refused.'],
        ['What carries itself holds', 'A birth is whole, or it does not happen. All new files are laid ready and checked before the first one moves. If one step fails, everything goes home.'],
        ['A word is not the fact', '"Done" is said only after every file was read again where it now lies.'],
        ['The result teaches', 'What a program says of its work is shown and not believed. The list comes from looking at the files.'],
        ['Whatever begins also ends', 'What a birth replaces is kept. That something ended is as easy to see as that something was formed.'],
        ['Nothing is undone, going back is a new step', 'A return has its own plan and its own checks. What you have done in the folder in the meantime stays.'],
        ['Whoever checks can be checked', 'At every start Womb asks whether an earlier birth was cut off, at every look whether a program reached into the real folder.'],
      ] },
      { label: 'Said plainly', text: ['What is known: to work on a copy, to write the plan down first, and to go home after a failure. Databases have done so since the 1970s. `git` does much of this for the files it is told about, faster, and it keeps every version. A virtual machine is a real cage and shelters far more.', 'What is its own: the plain form. Any folder, any program, one look at what really happened, all or nothing, and a way back. We did not search everywhere for others who do this. That it follows principles proves nothing about the program. For that there are the tests.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: `The power was cut ${n(cut.cuts)} times. The folder was never between.` },
      { text: 'The test makes folders by chance and lets a made-up program work in them. It forms and ends files, moves them in chains, makes files of folders and folders of files. Then the power goes off at every single call to the disk, in the middle of a file, and again on the way home. What had not been pressed to the disk is then lost, as on a real drive.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`The power cut ${n(cut.cuts)} times, in births and returns of ${n(cut.folders)} folders`, 'after the next start exactly as before, or exactly as it should become'],
        [`A call to the disk that fails, two that fail, a full drive, a file held open: ${n(cut.fails)} times`, 'the same, and what was said was what had happened'],
        [`Someone working in the folder during a birth, or after the cut: ${n(cut.people)} times`, 'nothing of theirs was lost'],
        [`Someone renaming and deleting things right where a failed birth goes home: ${n(home.times)} times`, 'each thing where its owner left it, or beside it'],
        [`${n(whole.memory + whole.disk)} folders born whole or in part, taken back, born again, in any order`, 'the real folder as the shelter, as before, as the shelter'],
        ['What Womb says has changed, held against a second way of finding it', 'the same each time'],
        ['Two Wombs at once, names that Windows does not like, private things in the folder', 'nothing lost, nothing mixed up, nothing opened to others'],
        ['Page, command line and bat file in use', `${page.checks} checks, all held`],
      ], note: `Numbers of the last long runs, kept in \`womb/results\`. Most folders were made on a drive that exists only in memory, which was first compared with the real one, call by call. ${n(whole.disk + 6)} were made on the real disk, and there the program was also killed ${cut.kills} times.` },
      { label: 'What broke', text: 'Four other AIs were asked to break it, and each of them could. When a birth failed while an editor saved a file, files were lost. A file was taken out of a folder into which nothing could be put back. Two Wombs open at once took files from each other. A program changed a file without a trace in its times, and the work was let go unseen. A private folder was open to others after a birth had failed. All this is repaired, and there is a test for each.' },
      { label: 'What this does not show', text: 'The power was cut by a program and never at the plug. We made the tests ourselves, for one computer.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'Before you let something loose on a folder that matters.' },
      { text: 'An AI agent tidies up a project. A script from a stranger renames a thousand photographs. A tool rewrites every document.' },
      { label: 'What it asks of you', text: 'Windows and Node.js, but no account, no network and no administrator rights. Room beside the folder for a copy of it, and the time to make it. And that you look at the list before you press the button.' },
      { label: 'What it cannot do', list: ['It is a shelter and not a cage. A program that is told a full path to somewhere else, or that sends something over the network, does so for real. What it changed in the real folder, Womb says afterwards, if it left a trace. Elsewhere Womb does not look, nor at what you left out of the copy.', 'A program that keeps full paths in its files, as a Python environment does, may still work in the real folder. What the folder needs beside itself is not there in the shelter.', 'It shelters files, not databases, the registry or other programs.', 'A program that is run from the page cannot ask you anything. In a command window it can.', 'What another program holds open cannot be born until it lets go. Links are not born.', 'The promise about the power rests on NTFS, the format of the drives of Windows. A stick may have another.', 'A birth can be taken back only while the born files are as they were born, and until you let the shelter go.', 'Tried on Windows 11 with Node.js 26 only.'] },
      { label: 'Use', code: ['womb/WOMB.bat', 'node womb/womb.js try "C:\\my\\project" -- npm run build'], note: 'Double click the first, or drop a folder on it. The second is for the command line, typed in the folder that holds `womb`.' },
      { one: 'all of it, or nothing' },
    ],
  ],
}, import.meta.url);
