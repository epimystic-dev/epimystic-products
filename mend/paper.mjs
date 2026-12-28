/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Mend, and the picture in its README.   node mend/paper.mjs
 * All numbers come from results/tests.json (written by tests/test.js), judge.json (tests/judge.mjs), person.json (tests/person.js),
 * buttons.json (tests/buttons.js) and speed.json (tests/measure.mjs). */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';
const need = createRequire(import.meta.url), C = need('./lib/companion.js'), { amount } = need('./lib/files.js'), read = (f) => JSON.parse(fs.readFileSync(new URL('./results/' + f, import.meta.url), 'utf8')), T = read('tests.json').parts, J = read('judge.json'), W = read('person.json'), P = read('buttons.json'), V = read('speed.json'), best = (k) => V.best[k], n = (x) => x.toLocaleString('en');

const FAULTS = 32 + 34 + 34;                                           // by hand, at the three examinations

/* the picture in the README: a made-up folder after a look. A picture is hit in two places, a letter is lost, and one leaf of the companion is hit.
 * All of it lies in a folder made for this, and that is shown under a made-up name */
const HERE = path.dirname(fileURLToPath(import.meta.url)), top = fs.mkdtempSync(path.join(os.tmpdir(), 'mend-paper-')), F = path.join(top, 'letters and pictures'), day = new Date('2019-08-04T10:00:00Z');
for (const [name, size] of Object.entries({ 'Anna on the pier.jpg': 412000, 'Our street 1987.jpg': 296000, 'The boat.jpg': 388000, 'Wedding.jpg': 531000, 'letters/From Lena, July.txt': 7400, 'letters/From Lena, May.txt': 6200, 'letters/Grandmother.pdf': 184000 })) { const f = path.join(F, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, crypto.createHash('shake256', { outputLength: size }).update(name).digest()); fs.utimesSync(f, day, day); }
const rot = (f, ...places) => { const { atime, mtime } = fs.statSync(f), x = fs.readFileSync(f); for (const [at, size] of places) x.fill(0, at, at + size); fs.writeFileSync(f, x); fs.utimesSync(f, atime, mtime); };      // the content changes, and the date does not
const child = spawn(process.execPath, [path.join(HERE, 'mend.js'), F, '--port', '0', '--quiet', '--threads', '0'], { env: { ...process.env, MEND_DATA: path.join(top, 'data', 'list.json') }, stdio: ['ignore', 'pipe', 'inherit'] }), url = await new Promise((ok) => { let said = ''; child.stdout.on('data', (d) => { said += d; const m = /http:\S+/.exec(said); if (m) ok(m[0]); }); }), b = await open();
try {
  const p = await b.page(url, { width: 1240, height: 1000, scale: 2, still: true }), says = (t) => p.until((t) => document.getElementById('title').textContent === t, 60000, t), press = (t) => p.run((t) => [...document.querySelectorAll('button')].find((x) => x.offsetParent && x.textContent === t).click(), t);
  await says('letters and pictures is not protected yet.'); await p.until(() => document.querySelectorAll('#offer li').length > 1); await press('Make the companion'); await says('It is protected.');
  fs.rmSync(path.join(F, 'letters', 'From Lena, May.txt')); rot(path.join(F, 'Wedding.jpg'), [70000, 9000], [300000, 700]); rot(F + '.mend', [90000, 300]); await press('Look at it'); await says('It is damaged. It can be healed.');
  await p.run(() => { document.getElementById('where').textContent = 'C:\\my\\letters and pictures'; document.activeElement?.blur(); const s = document.createElement('style'); s.textContent = 'body::before { display: none; } .page { display: block; max-width: none; padding: 0; } aside, footer, .part { display: none !important; } main { max-width: 55rem; padding: 1.4rem 2rem; } .says { min-height: 0; padding-top: .4rem; }'; document.head.append(s); return document.fonts.ready.then(() => true); }); await p.wait(900);
  const text = await p.run(() => document.querySelector('main').innerText); if (text.includes(top) || /[\\/]users[\\/]/i.test(text)) throw new Error('Something of this computer stands in the picture.'); const box = await p.run(() => { const r = document.querySelector('main').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } });
  fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); child.kill(); await new Promise((ok) => { child.on('exit', ok); setTimeout(ok, 3000); }); fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

/* the ring: whole, damaged, and closed again from all others */
function ring(cx, open, chords) {
  const R = 46, N = 60, thin = 10, cy = 54, p = (a, r) => `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`; let s = '';
  for (let i = 0; i < N; i++) { const a = (2 * Math.PI * i) / N + .02, b = a + (2 * Math.PI) / N - .035; if (!open.includes(i)) s += `<path d="M ${p(a, R)} A ${R} ${R} 0 0 1 ${p(b, R)}" fill="none" stroke="#000" stroke-width="${i >= N - thin ? 1.6 : 4.6}"/>`; }
  if (chords !== null) for (let i = 0; i < N; i += 4) if (!open.includes(i)) { const a = (2 * Math.PI * (i + .5)) / N, g = (2 * Math.PI * (chords + .5)) / N; s += `<path d="M ${p(a, R - 4)} L ${p(g, R - 4)}" stroke="#6e6a61" stroke-width=".45"/>`; }
  if (!open.length) s += `<circle cx="${cx}" cy="${cy}" r="3.2" fill="#000"/>`; return s;
}
const rings = `<svg viewBox="0 0 470 128" xmlns="http://www.w3.org/2000/svg">${ring(56, [], null)}${ring(175, [8, 9, 10, 33, 54], null)}${ring(294, [9, 10, 33, 54], 9)}${ring(413, [], null)}<g text-anchor="middle"><text x="56" y="122">whole</text><text x="175" y="122">damaged</text><text x="294" y="122">closed from the others</text><text x="413" y="122">whole again</text></g></svg>`;

const of = (bytes, s) => C.plan({ kind: 'file', name: 'photos', bytes, files: [{ path: 'photos', size: bytes, time: 0 }], folders: [] }, s, '2026-12-23T00:00:00Z'), row = (s) => { const q = of(1e9, s); return [s === 1 ? 'all of it' : `${100 * s}%`, amount(q.size), `${n(q.P)} of ${amount(q.B)}`, amount((q.P - 1) * q.B + 1, true)]; };
const speed = (k, own) => { const v = best(k).speed; return [v, `${n(v)} MB a second`, own]; }, bar = (name, k, own) => { const [v, said, o] = speed(k, own); return [name, v, said, o]; };

await paper({
  name: 'Mend',
  deck: 'A file that can heal.',
  says: ['a small companion lies beside a file or a folder', 'what is damaged comes back exactly, wherever it lies', 'or several places hold it, and enough of them bring it back', 'it says what it can bear, and never more', 'on your own computer, without a network'],
  pages: [
    [
      { label: 'What it is', big: 'Files that are kept for years rot. Mend lets them be made whole again, as long as no more is damaged than their companion bears.' },
      { text: ['A bit flips on an old disk, a stick gets lost, and a photograph or a manuscript does not open any more. One finds out when it is too late. A full copy costs double, and when two copies differ, nobody knows which one is right.', 'Mend lays a small companion beside a file or a folder, for example a tenth of its size. The two hold each other. Whatever is lost, in the file or in the companion itself, comes back from all that is left.'] },
      { figure: rings, note: 'Each stroke is a block of the file, the thin ones are the companion. Damage opens the ring. Every gap is closed from all the others.' },
      { label: 'How it goes', steps: ['*Protect.* You choose how much may be lost. Before anything is made, the page says what the companion takes and what it bears.', '*Look*, once in a while. Mend reads every byte, names what is damaged and says how much more could be borne. What you changed yourself is not called damaged.', '*Heal.* The healed file is written beside the damaged one, read again and compared. Then it takes its place, and the damaged one is kept until you let it go.'] },
      { label: 'The second way', text: 'A file is laid into pieces for several places, for example five, and any three of them bring it back. No place holds more than its piece, and it does not matter which two are lost.' },
    ],
    [
      { label: 'Where it comes from', text: 'Mend was worked out from Epimystic\'s own principles, all of them together, as one whole. Each of them had to become something the product does.' },
      { left: 37, pairs: [
        ['A thing lasts when its parts carry one another.', 'The companion is made of sums that close, each over all blocks. Every block is held by all the others.'],
        ['A part can end, and the whole goes on.', 'A lost block is a gap with a name. Its mark says what was there. In a folder even a whole lost file can come back from the others.'],
        ['No part should be the one on which everything depends.', 'No block is kept in reserve for a certain place. The companion\'s own record lies in no single spot: a few of its leaves, whichever they are, bring all of it back.'],
        ['A part need not be a fragment.', 'A piece for a place is not cut out of the file. It is calculated from all of it, with a number of its own.'],
        ['Going back is a new step.', 'The healed file is a new file with the old content. The damaged one lies beside it with the day in its name. What someone wrote in the meantime stays where it is.'],
        ['A promise has to say where it ends.', 'What it bears is said beforehand, in blocks and in size, and rounded down. What cannot come back exactly is refused, and nothing is touched.'],
        ['Mending a thing does not mend its cause.', 'When a disk shows damage on a second day, Mend says not to trust it any more, and can lay all of it, healed, on another one.'],
        ['What should last must not need its maker.', 'Every companion begins with words that tell how it is built. Twice a program was written from them within this project, by an author who had seen nothing else.'],
      ] },
      { label: 'Known elsewhere', text: 'Sums that give missing values back are known since Reed and Solomon, 1960. The fast way to calculate them was found by Lin, Chung and Han in 2014, and laying data into places by Rabin in 1989. PAR2 has repaired files in this manner for more than twenty years. Mend\'s own part is the plain form: both ways in one, damage told apart from change, the damaged file kept, the disk named, and a companion that explains itself.' },
      { tight: true },
    ],
    [
      { label: 'Proven', big: 'What was promised came back exactly, every time. Beyond the promise it came back exactly or was refused. Nothing was healed wrongly.' },
      { text: 'Every result was compared with a plain copy, byte by byte. The marks by which Mend itself judges were never asked.' },
      { table: [['What was tried', 'What came of it'],
        [`${n(T.heal.rounds)} files and folders made up by chance and damaged by chance: flipped bits, stretches overwritten, ends cut or doubled, bytes put in or cut out, files lost, the companion hit as well`, `${n(T.heal.within)} within the promise, all healed exactly. ${n(T.heal.beyond)} beyond it and healed all the same, ${n(T.heal.refused)} refused with nothing changed. Each of the ${n(T.heal.pieces)} damaged blocks was named, and no other`],
        ['A small file and its companion: every byte, one after the other (of the words at its beginning every sixteenth), and every length at which the file can be cut', `${n(T.each.places)} bytes, ${n(T.each.cuts)} ends, ${n(T.each.runs)} stretches: healed exactly, or beyond the promise and refused`],
        ['Mend taken at its word: as many more damaged blocks as it says it could still bear, anywhere, and then one more in the worst place', `${n(T.bears.more)} times healed, ${n(T.bears.over)} times the one more was too much`],
        ['Lives of files made up by chance: damaged, lost, edited, renamed, replaced by older versions', `${n(T.life.healed)} times healed. None of ${n(T.life.hands)} files that a person had changed was called damaged or replaced unasked, and no content was gone`],
        ['The power cut after every single step', `${n(T.power.cuts)} cuts: every file as before or as it should become, and beginning again finished it`],
        ['Someone who saves, renames or throws away, a refused call or a lost drive, all in the middle of the work', `${n(W.acts)} acts, ${n(W.refused)} refusals, ${n(W.gone)} lost drives: what someone wrote stayed theirs, and was never called damaged`],
        ['Pieces: every choice of enough places, and of one too few', `${n(T.places.choices)} choices brought all of it back, ${n(T.places.few)} choices of one too few were refused`],
        ['Two more programs, written within this project by authors who knew only the words in the companion', `${n(T.python.healed)} healed and ${n(T.python.gathered)} gathered by the first. The second judged ${n(J.companions)} companions and named the same ${n(J.named)} blocks`],
      ], note: `Besides: places a disk cannot read, a full disk at every point, a stick that is pulled out, files that others hold or that can only be read, two windows at once. Someone who only presses the buttons of the page did so ${n(P.presses)} times and lost nothing. ${FAULTS} faults put into copies of Mend on purpose were each noticed by the tests, six only after the tests were mended.` },
      { tight: true },
    ],
    [
      { label: 'What it bears', table: [['Of 1 GB may be lost', 'The companion takes', 'Damaged blocks, anywhere', 'Or one damage of up to'], ...[.05, .1, .25, .5, 1].map(row)], note: 'A single bit takes its whole block with it, and a damage across the border of two blocks takes both. For files of a few pages the companion is larger than the file.' },
      { label: 'Measured', bars: [bar('Mend, four threads', 'arithmetic, 10%, 4 threads', true), bar('Mend, one thread', 'arithmetic, 10%, 1 thread', true), bar('Mend in JavaScript', 'arithmetic, 10%, 1 thread, JavaScript'), bar('the plain way', 'the plain way, 10%, 1 thread')], note: 'The arithmetic alone, in memory, for a companion of 10%. The plain way makes each block of the companion out of each block of the file, with the same instructions of the processor. It was written for this comparison and is no other program. JavaScript and the plain way ran in one thread. The fast way needs a few rounds instead.' },
      { text: [`On a disk, with four threads and a companion of 10%, making it ran at ${n(best('making, 10%, 4 threads').speed)} MB a second, looking at ${n(best('looking, 4 threads').speed)} and healing as many blocks as it bears, spread over the whole file, at ${n(best('healing as much as it bears, 10%, 4 threads').speed)}. These are the best of several runs, and the computer was busy with other work. In the same hours, one thread that only took the check sum of the file reached ${n(best('for comparison: SHA-256 of the file, 1 thread').speed)} MB a second.`, ...(V.large ? [`One file of ${amount(V.large.bytes)} was protected in ${n(Math.round(V.large.making))} seconds, looked at in ${n(Math.round(V.large.looking))}, and after ${amount(V.large.lost)} of it had been overwritten, healed in ${n(Math.round(V.large.healing))}. The program needed ${n(V.large.memory)} MB of memory.`] : [])] },
      { label: 'What others do better', text: 'PAR2 is far better proven, and many programs read its files. Where a form is needed that others can open, take PAR2. It was not run for this paper, so nothing here says which of the two is faster. File systems such as ZFS find and heal rot without being asked, for those who set them up with several disks.' },
      { one: 'it says what it can bear, and never more' },
    ],
    [
      { label: 'Where it fits', text: 'For photographs, letters, recordings and manuscripts that have to last on disks nobody looks at. For two old copies that differ. For an archive that should survive the loss of any two of five places.' },
      { label: 'What it asks', text: 'A computer with Node.js. Room for the companion, and room for a second copy of what is healed. That the file and its companion stay together. And that you look, once in a while. A companion that nobody asks finds nothing.' },
      { label: 'What it cannot do', list: ['It heals only what was protected before the damage.', 'If more is lost than it bears, nothing of that comes back. Then only another copy helps.', 'A companion on the same disk dies with that disk. It is no substitute for a second place.', 'It heals back to the day the companion was made. When a file changes, make a new one.', 'It finds damage only when you look. Nothing runs by itself.', 'It knows damage by a date that has not moved. A program that puts the date back, or a copy that you lay there, looks the same.', 'A piece is not locked. Lock secrets first.', 'It does not help against someone who changes a file and its companion on purpose.', 'A single changed bit uses up a whole block. So many tiny damages can be more than it bears.', 'It was tried on one system only, Windows 11 with NTFS. Three AIs that had not made Mend examined it within this project. No one outside has, and it is young. Do not let it be the only thing between you and a loss.'] },
      { label: 'Use', text: 'Double click `MEND.bat`, or drop a file or a folder on it. A page opens in the browser, and nothing leaves the computer. Or from a command window, in the main folder, the one that holds `mend/`:' },
      { code: ['node mend/mend.js protect "C:\\my\\photos"', 'node mend/mend.js look', 'node mend/mend.js heal "C:\\my\\photos"', 'node mend/mend.js spread "C:\\my\\photos" --places 5 --need 3'] },
      { tight: true },
    ],
  ],
}, import.meta.url);
