/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Naught: its words, and the numbers of the last good runs of the tests.   node naught/paper.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f), 'utf8')), T = read('logic.json'), S = read('second.json'), P = read('page.json'), F = read('found.json'), V = read('speed.json'), Y = read('says.json'), n = (x) => x.toLocaleString('en'), pc = (x) => `${(100 * x).toFixed(1)} %`, sec = (ms) => (ms / 1000).toFixed(1);

/* a picture of the page with its own made-up example, after the questions were answered */
fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); const b = await open();
try {
  const p = await b.page('naught/naught.html', { width: 1500, height: 1000, scale: 2 }); await p.run(() => { const e = document.getElementById('examples'); e.value = 0; e.dispatchEvent(new Event('change')); }); await p.until(() => !document.getElementById('picture').hidden && !document.body.classList.contains('busy'), 20000);
  await p.run(async () => { const want = [['Children is empty where', 'There can be none here.'], ['Donation', 'There is one, and it was not recorded.'], ['Age', 'There is one, and it was not recorded.'], ['Children is empty in one more', 'There is one, and it was not recorded.'], ['Left on', 'It has not come yet.'], ['Newsletter', 'Someone looked, and there is none.'], ['Reason', 'There is one, and it was not recorded.']]; for (const [q, a] of want) { const h = [...document.querySelectorAll('#ask .asked > button')].find((x) => x.textContent.startsWith(q)); if (h.getAttribute('aria-expanded') !== 'true') h.click(); [...document.querySelectorAll('.asked.now .option')].find((x) => x.textContent.startsWith(a)).click(); await new Promise((r) => setTimeout(r, 30)); } });
  await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before { display: none; } main { padding: 1.4rem 1.6rem; max-width: 56rem; } .page { max-width: 94rem; } #note { display: none; } .switch { display: none !important; }'; document.head.append(s); }); await p.run(() => document.fonts.ready.then(() => true)); await p.wait(700); await p.run(() => { document.activeElement.blur(); dispatchEvent(new Event('resize')); }); await p.wait(500);
  const box = await p.run(() => { const a = document.querySelector('main').getBoundingClientRect(), one = [...document.querySelectorAll('#figures .one')].find((x) => x.querySelector('h3').textContent === 'Age').querySelector('.ruler').getBoundingClientRect(), z = document.getElementById('picture').getBoundingClientRect(); void one; return { x: a.left, y: a.top + scrollY, width: a.width, height: z.bottom - a.top + 20 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); }

/* the signs, as on the page */
const ink = 'stroke="#141412" stroke-width="1.3" fill="none"', full = 'fill="#141412"', at = (x, k) => { const y = 14, r = 8, ring = `<circle cx="${x}" cy="${y}" r="${.84 * r}" ${ink}/>`, arc = (cy, q, a, z) => `<path d="M${x + q * Math.cos(a)} ${cy + q * Math.sin(a)} A${q} ${q} 0 0 1 ${x + q * Math.cos(z)} ${cy + q * Math.sin(z)}" ${ink}/>`, l = (a, u, z) => `<line x1="${x + a * r}" y1="${y + u * r}" x2="${x + z * r}" y2="${y + u * r}" ${ink}/>`; return { cannot: () => l(-.92, 0, .92), yet: () => [...Array(8).keys()].map((i) => `<circle cx="${x + .8 * r * Math.cos(i * Math.PI / 4)}" cy="${y + .8 * r * Math.sin(i * Math.PI / 4)}" r="1.3" ${full}/>`).join(''), unknown: () => arc(y + .4 * r, r, Math.PI, 2 * Math.PI) + `<circle cx="${x}" cy="${y + .4 * r}" r="2.4" ${full}/>`, zero: () => ring, cancelled: () => ring + l(-.84, 0, .84), ended: () => arc(y - .42 * r, .95 * r, 0, Math.PI) + l(-1.05, -.42, 1.05), unsure: () => arc(y, .86 * r, -.3 * Math.PI, .3 * Math.PI) + arc(y, .86 * r, .7 * Math.PI, 1.3 * Math.PI) }[k](); };
const signs = `<svg viewBox="0 0 500 44" xmlns="http://www.w3.org/2000/svg">${[['cannot', 'cannot be here'], ['yet', 'not yet'], ['unknown', 'not recorded'], ['zero', 'really nothing'], ['cancelled', 'cancelled out'], ['ended', 'has ended'], ['unsure', 'unsure']].map(([k, w], i) => at(35 + i * 71.5, k) + `<text x="${35 + i * 71.5}" y="40" text-anchor="middle">${w}</text>`).join('')}</svg>`;

await paper({
  name: 'Naught',
  deck: 'An empty cell is not always nothing.',
  says: ['finds the empty cells of a table, and most values that only stand for one', 'asks a few plain questions about those that belong together', 'shows what each figure really is, as one number or as two exact limits', 'gives the table back with a name for every nothing in it'],
  pages: [
    [
      { tight: true },
      { label: 'What it is', big: 'Naught tells apart the nothings in a table, and shows what they do to its figures.' },
      { text: 'Every table has empty cells, zeros, dashes, *n/a*, 999 and 1900-01-01. One is empty because the question does not arise, one because the thing has not come yet, one because nobody wrote it down. Programs count them as the same or skip them. Then averages and totals are wrong, and nobody sees it.' },
      { label: 'Six kinds, and one more', figure: signs },
      { label: 'A made-up club', shot: 'paper/shot.png', alt: 'A field of dots, ten lines for ten columns. Full dots are values. In some lines stand long rows of hollow signs.', note: 'Each line is a column of the table. Full dots are values, hollow signs are nothings. Rows that lack the same things lie together, so that a pattern is seen at a glance.' },
      { label: 'How it goes', steps: ['Drop a table on the page, or paste it. CSV, TSV or .xlsx. Nothing leaves the page. It says what it took for granted in reading, and one press changes it.', 'Answer the questions. *Children is empty where Has children is no, in 35 rows. What is it?* Every answer changes the field and the figures at once.', 'Read what the figures are, and what an ordinary spreadsheet would have said.', 'Take the table with you. The old cells are as they were. Beside them stands what each nothing is.'] },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'All of them were taken together, and none alone. Each had to become something the page does. Eight of them:' },
      { label: 'The thought, and what the page does', left: 36, pairs: [
        ['What is taken for granted has to be said', 'That a place is empty is never taken as a sign that nothing can be there. Another column has to say so.'],
        ['Only a few differences matter, and these stay apart', 'Six kinds, each with a sign of its own. What nobody has said is called *unsure* and stays so.'],
        ['A gap is understood by what could stand in it', 'A question is not about a cell but about *no end date where the status is open*.'],
        ['A sign counts only where it stands', '999 is a sign among ages and a price among 199 and 299. NA is a country among DE and FR.'],
        ['An answer is worth more than a guess', 'The page suspects and asks. Only an answer changes what is counted.'],
        ['Whoever counts can be checked', 'Beside every figure stands what a spreadsheet says, and beside the mean how wrong that is.'],
        ['Adding and taking away can leave a zero', 'As much in as out is told apart from nothing in and nothing out, and from a zero that is a mistake.'],
        ['What nobody knows is not made up', 'No gap is filled with a likely value. Instead there are two limits.'],
      ] },
      { label: 'Said plainly', text: ['What is known: databases, health records and surveys have codes for missing values. Statistics has limits for what is not known (Manski), estimates for it (Rubin, Little) and the test for chance used here (Fisher). Pearson described values in disguise in 2006; the program FAHES looks for them.', 'What is its own: all of it on one page for people who are no statisticians, asked about groups, with the three zeros kept apart. We did not search everywhere for others who do this. That the page follows from these principles does not show that it is good. The tests on the next page show what it can do.'] },
    ],
    [
      { tight: true },
      { label: 'Proven', big: `The gaps were filled in ${n(T.limits.ways + T.written.ways + T.below.ways)} ways.` },
      { text: 'If four ages are not known, the true mean lies somewhere between two limits. Naught computes them. To see whether they are exact, a second program filled the gaps of small tables in one way after the next, and looked at the smallest and the largest figure that came out.' },
      { label: 'What was tried', table: [['What', 'Result'],
        [`Count, sum, mean and middle of ${n(T.limits.columns + T.written.tables + T.below.columns)} small columns, filled in all these ways`, 'the limits are the smallest and the largest of all ways'],
        [`Rules such as *empty where open*: ${n(T.rules.tables)} tables, searched a second time slowly and plainly`, `the same ${n(T.rules.rules)} rules, none missing and none too many`],
        [`${n(T.chance.tables)} tables with gaps anywhere, where no rule is true`, `a rule was told in ${T.chance.told || 'none'}; ${T.chance.allowed} would have been allowed`],
        [`What the page says about ${n(Y.tables)} tables and ${n(Y.columns)} columns with signs, read back by a second program and counted again`, `${n(Y.sentences + Y.reasons)} sentences, all true`],
        [`${n(T.text.tables)} tables with different separators, marks and line ends; ${n(T.lands.columns)} columns of figures as nine countries write them; ${T.damaged.files} damaged workbooks`, `read as they were written; ${T.lands.open} columns can be read in two ways and say so; the damaged ones were read or refused in plain words`],
        [`A second program in Python: ${S.csv} text files, ${S.workbooks} workbooks, ${S.columns} long columns, and what Naught gives back`, `${S.checks} checks, all held`],
        ['The page in Chrome: dropping, pasting, answering, a phone, only the keys', `${P.checks} checks, all held`],
      ] },
      { label: 'Signs in disguise', bars: [['planted once', F.planted.byShare['one cell'].rate, pc(F.planted.byShare['one cell'].rate), true], ['in 2 of 100 rows', F.planted.byShare['2 %'].rate, pc(F.planted.byShare['2 %'].rate), true], ['in 5 of 100 rows', F.planted.byShare['5 %'].rate, pc(F.planted.byShare['5 %'].rate), true], ['in 20 of 100 rows', F.planted.byShare['20 %'].rate, pc(F.planted.byShare['20 %'].rate), true]], note: `How many of ${n(F.planted.columns)} planted signs (999, -1, 0, 1900-01-01 and the like) were found, in columns of 400 rows. An honest value was doubted in ${pc(F.honest.plain.rate)} of ${n(F.honest.plain.columns)} ordinary columns. Not found is what no counting can tell: a 0 among ratings from 1 to 5, a single 99 among ages. Where honest zeros are far more frequent than small values (rain, days ill), the page asks in ${pc(F.honest.asked.rate)} of the cases for nothing. The same can happen where most members of a club share one postal code.` },
      { label: 'With Excel itself', text: 'Excel opened what Naught writes without a complaint, and no cell became a formula. Two workbooks written by Excel were read with the same value in every cell. Not tried: browsers other than Chrome, and other spreadsheets.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', text: 'Before a mean is taken, a report is written or a decision rests on a table. For lists of members and orders, for surveys in which not everyone was asked everything, for readings from a device that was off now and then, and for tables that come from someone else.' },
      { label: 'What it asks of you', text: 'Some answers. The page knows where the empty places lie together, and you know why. It also asks between which bounds an unknown value may lie. Without an answer it takes the smallest and the largest value of the column.' },
      { label: 'What it cannot do', list: [
        'It cannot know why a place is empty. If you give a wrong answer, the figures follow you.',
        'The limits hold only if the unknown values lie between the bounds. What was left out because it was very high or very low may lie outside.',
        'It finds no rule that needs two columns at once, and does not know the reason behind a rule.',
        'Part totals between the rows are counted like rows.',
        'In a CSV that it writes, a cell that begins with = is a formula for a spreadsheet. In .xlsx it stays text.',
        'It gives no likely value for a missing one, no test and no forecast. It is no statistics program.',
        'Its words for *unknown* and *not yet* come from some forty languages and are not complete.',
        'It gives no advice about people. That something was not recorded says nothing about the person in that row.'] },
      { label: 'How fast', text: `A table with ${n(V.rows)} rows and ${V.columns} columns took ${sec(V.best.csv)} seconds as CSV and ${sec(V.best.xlsx)} as .xlsx, from the drop to the picture. It is the best of ${['', 'one', 'two', 'three', 'four', 'five', 'six'][V.csv.length]} tries, on a computer that was busy with other work.` },
      { label: 'How to start', code: ['naught.html'], note: 'Open it with a double click. It is one file and needs no network and no account. Three made-up tables are inside.' },
      { one: 'an empty cell is a question' },
    ],
  ],
}, import.meta.url);
