/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Abide.   node abide/paper.mjs
   The numbers are read from results/ : what measure.mjs wrote, and what the tests said when they were last run (tests.txt).
   The picture is taken here from a made-up example, two weeks in a garden. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { paper } from '../studio/paper.mjs'; import { open } from '../studio/browser.mjs'; import { garden } from './tests/garden.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), A = createRequire(import.meta.url)('./lib/abide.js'), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f + '.json'), 'utf8'));

/* ---- the numbers ---- */
const tests = fs.readFileSync(path.join(HERE, 'results', 'tests.txt'), 'utf8'), num = (re) => { const m = re.exec(tests); if (!m) throw new Error('The tests did not say: ' + re); return Number(m[1].replace(/,/g, '')).toLocaleString('en-US'); };
const T = { stores: num(/whole: (\d+) stores by chance/), kept: num(/whole: \d+ stores by chance, (\d+) moments kept/), cuts: num(/it went off (\d+) times/), bytes: num(/damage: (\d+) bytes changed/), harm: num(/(\d+) times larger harm/), kills: num(/(\d+) programs killed in the middle/), refused: num(/refused: (\d+) calls/) };
const mb = (n) => (n < 1e6 ? `${(n / 1e3).toFixed(0)} KB` : `${(n / 1e6).toFixed(1)} MB`), sec = (n) => (n < 9.95 ? `${n.toFixed(1)} s` : `${n.toFixed(0)} s`), SETS = [['pages', (R) => `${R.files[0]} large web pages, before and after an update. 2 moments.`], ['translations', (R) => `About ${R.files[0]} small text files, before and after an update. 2 moments.`], ['diary', (R) => `A writer's folder over ${R.moments} days, made up, with a few small changes each day. ${R.moments} moments.`]].map(([f, what]) => { const R = read(f); return { ...R, what: what(R) }; });
const bars = (R) => { const w = R.ways; return [['Plain copies', w['plain copies'].bytes], ['A zip of each moment', w['a zip of each moment, strongest'].bytes], ['git, packed', Math.min(w['git gc'].bytes, w['git gc --aggressive'].bytes)], ['Abide, as kept', w['Abide, as kept'].bytes, true], ['Abide, after a rest', w['Abide, rested'].bytes, true], ['One 7-Zip archive of all', w['one solid 7-Zip archive of all'].bytes]].map(([n, v, own]) => [n, v, mb(v), !!own]); };
const P = SETS[0].ways, C = read('condensing').rows, row = (id) => C.find((x) => x.id === id), order = Math.round((1 - row('side by side, zstd 6').bytes / row('as they come, in bundles of 4 MB, zstd 6').bytes) * 100), strength = Math.round((1 - row('as they come, zstd 19').bytes / row('as they come, zstd 6').bytes) * 100);

/* ---- the picture ---- */
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'abide-paper-')), F = path.join(top, 'work', 'Garden plan'), ST = path.join(top, 'Abide'), env = { ...process.env, ABIDE_DATA: path.join(top, 'data'), ABIDE_DISKS: '{}' }; fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true });
try {
  garden(A, F, ST); fs.mkdirSync(env.ABIDE_DATA); fs.writeFileSync(path.join(env.ABIDE_DATA, 'places.json'), JSON.stringify({ stores: [ST], folders: {} }));
  const child = spawn(process.execPath, [path.join(HERE, 'abide.js'), '--port', '0', '--quiet'], { env, stdio: ['ignore', 'pipe', 'inherit'] }), url = await new Promise((r) => { let t = ''; child.stdout.on('data', (d) => { t += d; const x = /http:\/\/127\.0\.0\.1:\d+\/\?\S+/.exec(t); if (x) r(x[0]); }); }), b = await open();
  try {
    const p = await b.page(url, { width: 1300, height: 1100, scale: 2, still: true }), L = 40000; await p.until(() => document.querySelectorAll('#changes button').length === 1, L); await p.run(() => document.querySelector('#changes button').click()); await p.until(() => document.querySelectorAll('#life li').length === 5, L); await p.run(() => [...document.querySelectorAll('#life button')].find((x) => x.textContent.startsWith('Moment 5')).click()); await p.until(() => document.getElementById('which').textContent.startsWith('Moment 5') && document.querySelector('#content .n'), L); await p.wait(600); await p.run(() => scrollTo(0, 0));
    const r = await p.run(() => { const b = document.getElementById('rings').getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect(); return { x: b.left + b.width / 2 - m.width / 2, y: b.top - 6, width: m.width, height: b.height + 4 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 1 } }); fs.writeFileSync(path.join(HERE, 'paper', 'rings.png'), Buffer.from(data, 'base64'));
  } finally { await b.close(); child.kill(); await new Promise((r) => { child.on('exit', r); setTimeout(r, 2000); }); }
} finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); }

/* ---- the words ---- */
await paper({
  name: 'Abide',
  deck: 'Every moment of a folder, kept whole.',
  says: ['keep a folder before you change it, or at the end of a day', 'only what is new takes room, and each moment is complete', 'go back in time, look, compare, and bring back what you need', 'what comes back comes beside what you have today'],
  pages: [
    [
      { label: 'What it is', big: 'Abide keeps a folder as it is at this moment, and gives any moment back.' },
      { text: ['People change what they have made and lose how it was before. Against that they keep copies with names such as "final 2 new". The copies fill the disk, and nobody finds anything in them.', 'With Abide you keep the whole folder whenever you like. You can look at any moment, find a file in it, compare it with another, and have it back.'] },
      { shot: 'paper/rings.png', alt: 'Ten rings around one centre. The fifth is black. A line with five marks runs from the inside to the outside.', note: 'A made-up example, two weeks in a garden. Each ring is a moment, and inwards is back in time. The rings lie close where little changed. The line is the life of one file: at the full mark it was formed, at the open ones it changed.' },
      { label: 'How it goes', steps: ['Drop a folder on `KEEP.bat`. Its moment is kept.', 'Later, start `ABIDE.bat` and go back in time.', 'Press a file. You see its life, and line by line what changed in it.', 'Bring back one file or the whole moment, to its old place or to another.'] },
      { one: 'what you have is never written over' },
    ],
    [
      { label: 'Where it comes from', big: "Abide was worked out from Epimystic's own principles, all of them together, as one whole." },
      { left: 40, pairs: [
        ['To keep the same thing twice tells nobody anything.', 'Each different piece of a file is stored once. A moment is an arrangement of pieces.'],
        ['Beginning and ending belong together.', 'The life of a file shows both. A deleted file is found by its name like any other.'],
        ['What carries itself needs no guard.', 'Every piece and every moment is named by a mark made from its own content. If one byte of them changes, a name no longer fits.'],
        ['A whole can lie in a larger whole and stay whole.', 'Pieces lie in files, files in folders, folders in moments. No moment rests on the one before it, so any moment can go.'],
        ['A new thing needs shelter first.', 'A moment is there completely or not at all, even if the power goes.'],
        ['Whoever checks can be checked.', 'Before the check is believed, it is given a damage made on purpose, and it must see it.'],
        ['A word is not the fact.', 'Abide says what a moment does not hold: a file it could not read, and all that happened in between.'],
        ['Nothing is undone. Going back is a new step.', 'What comes back stands beside the present. The present stays.'],
      ] },
      { label: 'Known elsewhere', text: 'Storing a content once under a mark made from it, and cutting files where the content decides, has been known for more than twenty years. git is built on the first, restic, borg and kopia on both.' },
      { label: 'Its own', text: 'The plain form. A folder is dropped, its moments are rings, one file can be followed through them, a return counts only when it has the same mark as the moment, and a damage is told by the names of the files it touches.' },
    ],
    [
      { tight: true }, { label: 'Room', big: 'The same moments, kept in six ways.' },
      ...SETS.map((R) => ({ text: R.what, soft: true, bars: bars(R) })),
      { label: 'What it shows', text: [`After a rest Abide takes less room than git in ${['none', 'one', 'two', 'all three'][SETS.filter((R) => R.ways['Abide, rested'].bytes < Math.min(R.ways['git gc'].bytes, R.ways['git gc --aggressive'].bytes)).length]} of these rows of moments. *One 7-Zip archive of everything is smaller still.* But such an archive has to be made again for each new moment.`, `A rest lays the old and the new pieces of each file side by side. That alone saved ${order} percent on the pages. A stronger setting without it saved ${strength} percent.`] },
      { label: 'Time', text: `Keeping the pages twice took ${sec(P['Abide, as kept'].seconds.keep)}, git took ${sec(P['git, as committed'].seconds.keep)}. The rest took ${sec(P['Abide, rested'].seconds.rest)}, packing with git only ${sec(P['git gc'].seconds.rest)}. Bringing one moment back took ${sec(P['Abide, rested'].seconds.back)}, from a zip ${sec(P['a zip of each moment'].seconds.back)}. The writer's 40 moments took ${sec(SETS[2].ways['Abide, as kept'].seconds.keep)}, and ${sec(SETS[2].ways['git, as committed'].seconds.keep)} with git, which was started anew for each. Other work ran on the computer, so all times are too long. The best of several runs counts.` },
    ],
    [
      { label: 'Proven', big: 'What must never happen was tried, many thousand times.' },
      { left: 46, pairs: [
        [`*${T.stores} stores* made up by chance, with ${T.kept} moments kept, let go, rested and returned in any order`, 'Every moment came back exactly, compared byte by byte with a plain copy.'],
        [`*The power cut ${T.cuts} times*, after every single thing the program does to the disk. What was not yet pressed to the disk was lost`, 'Every finished moment was whole each time. There was never half a moment.'],
        [`*The disk refused ${T.refused} times*, one call after the other`, 'It was done all the same, or it was said that it was not. No moment was recorded that is not whole.'],
        [`*${T.bytes} bytes changed*, every byte of two small stores, one after the other`, 'Each change was seen. The files that could not be returned were named, and no others.'],
        [`*Larger harm*, ${T.harm} times: files cut short, emptied, taken away`, 'Rightly named each time. What still stood in the folder, or in a second store, was mended from there.'],
        ['*Files of the store lost*, exchanged, emptied, or held shut by another program', 'It was seen. What still lay anywhere in the store, or in a second one, was found again.'],
        [`*Programs killed* in the middle, ${T.kills} times, and two at work at once`, 'No moment was harmed.'],
        ['*A second reader*, in another language, written only from the text that lies in every store', 'It read every file of every moment.'],
      ] },
      { label: 'Not worth it', text: `Our own condenser Seed makes old pieces about a third to a half smaller again. One megabyte then took ${sec(row('one bundle of 1 MB, side by side, Seed 7').open)} to open where it had taken a few thousandths of a second. A store that takes so long to read is not checked any more, and a store that nobody checks is not safe. So Seed was left out.` },
      { label: 'Not shown', text: 'It was tried on one computer with Windows 11, with 20,000 small files and with a folder of 2.5 gigabytes. Larger ones were not tried. A damage in the store can cost the files it touches, if they stand nowhere else any more.' },
    ],
    [
      { tight: true }, { label: 'Where it fits', text: ['For everyone whose files change: texts, plans, tables, pictures, a website, the papers of a club. Keep before a big change, and at the end of a day.', 'It is not a full backup. For that take *restic*, *borg* or *kopia*. They can lock the store with a password and keep it on other computers, and have been used by many people for years. For program code, *git* is the better choice. *Windows File History* keeps versions by itself every hour. Abide does not.'] },
      { label: 'What it asks', list: ['A computer with Windows and a browser, and Node.js 22.15 or later, which is free. Nothing else, and no network.', 'A place for the store, best on another disk than the folder.', 'That you keep a moment when it counts. Abide does nothing by itself.'] },
      { label: 'What it cannot do', list: ['*A store on the same disk dies with that disk.* Two drive letters can be one disk. Abide looks and tells you.', 'What happened between two moments is not known.', 'The store has no password. Whoever can open it can read it.', 'A file that another program holds shut is named and missing. A file that is being written may be a mixture of two states, and with some databases Windows does not even show it. Close databases and mailboxes before.', 'Special rights, the hidden sign and hidden extra streams of Windows files are not kept. Links are kept as links.', 'What you let go of is gone for good.'] },
      { label: 'Use', steps: ['Get it at github.com/epimystic-dev/epimystic-products.', 'Drop a folder on `KEEP.bat`. Double click `ABIDE.bat` to see the moments.', 'From time to time press *Read everything and check it*, and copy the store to another disk.'] },
      { label: 'By command', code: ['node abide/abide.js keep C:\\my\\folder --word "before the big change"', 'node abide/abide.js return C:\\my\\folder 3 plan.md'], note: 'Typed in the main folder, the one that holds `abide`.' },
    ],
  ],
}, import.meta.url);
