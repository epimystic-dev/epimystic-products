/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* The paper of Kin: its words, and the numbers of the last good run of the tests and measurements.   node kin/paper.mjs */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open } from '../studio/browser.mjs';
import { paper } from '../studio/paper.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, 'results', f + '.json'), 'utf8')), n = (x) => x.toLocaleString('en'), python = read('python'), manuals = read('manuals'), answers = read('answers'), test = read('test'), page = read('page'), speed = read('speed'), o = test.tried.otherWords;

/* a picture of the page over a made-up household of notes */
const NOTES = {
  'Flat/Lease Mill Street': 'The flat is let to the tenant from the first of March. The rent is 620 a month and is due on the first day of each month. The tenant pays a deposit of two months. The landlord keeps it in an account of its own and gives it back within six weeks after the keys have been returned, less the cost of damage.\n\nSmall repairs up to 80 are paid by the tenant. All other repairs in the flat are paid by the landlord. Either side may end the lease with three months notice in writing. The tenant airs and heats the rooms so that no mould comes.',
  'Flat/Letter about the damp wall': 'Dear Mrs Falk, the wall behind the wardrobe is damp again and there is mould near the window. We air the rooms twice a day and heat them. Please send someone who looks at it. The lease says that the landlord pays for such repairs. Until the wall is dry we ask for a lower rent.',
  'Flat/Moving out': 'What is left to do before we hand over the flat. Fill the holes in the walls and paint the small room white. Clean the oven and the windows. Read the meters together with the landlord and write the numbers down. Give back all four keys and ask for a receipt. The deposit comes back after that.',
  'Garden/Spring': 'Cut the roses when the forsythia flowers. Loosen the soil of the beds and mix in compost. Sow peas and spinach outside, tomatoes on the window sill. Set the potatoes when the soil is no longer cold. Cover the young plants when the night brings frost.',
  'Garden/Roses': 'The climbing rose at the fence had black spots on its leaves last summer. Take the leaves off the soil and do not leave them on the compost. Water the roses at the root and not over the leaves. Give them compost in spring and stop feeding in August.',
  'Garden/Compost': 'Kitchen scraps, leaves and cut grass in thin layers, never too wet. Turn the heap twice a year. After nine months the soil at the bottom is dark and smells of the forest. Sieve it and spread it on the beds. No bones, no cooked food, no leaves with spots.',
  'Kitchen/Bread': 'Mix 500 grams of flour, a little yeast, salt and water. Knead the dough for ten minutes. Let it rise in a warm place until it has doubled. Fold it, shape a loaf and let it rest again. Bake it in a hot oven at 230 degrees for forty minutes. It is done when it sounds hollow.',
  'Kitchen/Plum cake': 'Knead flour, butter, sugar and an egg to a dough and let it rest in the cold. Roll it out, lay it on the tin and cover it with halved plums. Bake it in the oven at 190 degrees for fifty minutes. Dust it with sugar and cinnamon while it is warm.',
  'Kitchen/Soup for twelve': 'Fry onions and carrots in butter. Add potatoes, leek and four litres of broth and let it simmer for half an hour. Season it with salt, pepper and nutmeg. Serve it with bread. What is left can be frozen. For twelve people two large pots are needed.',
  'Club/Minutes of May': 'Nine members were there. The treasurer reported on the money: 1,240 in the account, 310 owed for the jetty. The members voted to raise the fee to 45 a year. Jonas looks after the boat until autumn. The summer party is on the first Saturday of July. The next meeting is in June.',
  'Club/Minutes of June': 'Eleven members were there. The jetty is paid. The boat leaks at the stern. Jonas asks two builders what it costs to mend it. The members voted to spend up to 600. If it costs more, the club decides again. Three new members came in and paid their fee.',
  'Club/The old boat': 'The boat was built in 1971 of oak and has been with the club for thirty years. The stern was mended in 1994, the mast is newer. Two planks near the keel are soft. A builder said that they have to be changed before the boat goes into the water again. Sails and ropes lie dry in the shed.',
  'Health/Knee': 'The doctor looked at the knee and found nothing torn. It needs rest for two weeks, then slow exercise every day. No running before autumn. The next appointment is on the ninth. Bring the pictures from the clinic. If it swells again, cool it and call the practice.',
  'Health/What the insurance pays': 'The insurance pays the doctor and the clinic, and nine tenths of the medicine. For exercise with a therapist it pays ten hours a year if the doctor writes them down first. Glasses are paid up to 120 every second year. Send in the bills within three months.',
  'Health/Vaccinations': 'Tetanus was given in 2019 and is due again after ten years. The doctor advises the one against ticks before the summer in the forest. It takes three appointments. The practice keeps the list, the yellow booklet lies in the drawer with the passports.',
  'Letters/To Anna in August': 'Dear Anna, the garden is so dry that we carry water every evening. The tomatoes like it, the roses do not. Your brother spends every free hour at the lake with the boat. Come before the plums are over, then there is cake. The small room is yours for as long as you wish.',
  'Letters/To Anna in October': 'Dear Anna, thank you for the days with you. We have told Mrs Falk that we are leaving in spring. Nobody wants another winter with that wall. We look for something with a garden. Until then we go through every drawer and throw away what we have not touched for years.',
};
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kin-paper-')), set = path.join(home, 'Papers'); for (const [f, t] of Object.entries(NOTES)) { const p = path.join(set, f + '.txt'); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); fs.utimesSync(p, new Date('2026-05-12'), new Date(Date.UTC(2025, f.length % 12, 3 + f.length % 24))); }
const kin = spawn(process.execPath, [path.join(HERE, 'kin.js'), '--port', '0', '--data', path.join(home, 'data'), '--quiet'], { stdio: ['ignore', 'pipe', 'inherit'] }), url = await new Promise((r) => { let s = ''; kin.stdout.on('data', (d) => { s += d; const m = /http:\S+/.exec(s); if (m) r(m[0]); }); }), b = await open();
try {
  const p = await b.page(url, { width: 900, height: 1200, still: true, scale: 2 }); await p.until(() => document.getElementById('state').textContent.startsWith('Give it')); await p.run((d) => { document.getElementById('path').value = d; document.getElementById('add').click(); }, set); await p.until(() => /read at/.test(document.getElementById('state').textContent), 30000); await p.run(() => { const s = document.createElement('style'); s.textContent = 'body::before, aside, footer { display: none !important; } .page { padding: 1.2rem 1.4rem 0 !important; min-height: 0 !important; } main { max-width: none !important; padding: 0 !important; } #results > li:nth-child(n+3) { display: none; } #results > li:last-child, #results > li:nth-child(2) { border: 0 !important; padding-bottom: .4rem !important; } #rest { display: none; }'; document.head.append(s); const q = document.getElementById('q'); q.value = 'deposit back from the landlord'; q.dispatchEvent(new Event('input')); q.blur(); }); await p.until(() => document.querySelectorAll('#results > li').length > 1, 9000); await p.wait(700);
  const box = await p.run(() => { const r = document.querySelector('main').getBoundingClientRect(), l = document.querySelectorAll('#results > li')[1].getBoundingClientRect(); return { x: r.left - 18, y: r.top - 14, width: r.width + 36, height: l.bottom - r.top + 14 }; }), { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } }); fs.mkdirSync(path.join(HERE, 'paper'), { recursive: true }); fs.writeFileSync(path.join(HERE, 'paper', 'shot.png'), Buffer.from(data, 'base64')); if (p.faults.length) throw new Error(p.faults.join('; '));
} finally { await b.close(); kin.kill(); await new Promise((r) => { kin.on('exit', r); setTimeout(r, 3000); }); for (let i = 0; i < 20; i++) { try { fs.rmSync(home, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 200)); } } }

const best = (s) => Object.entries(s.rows).find(([k]) => k.startsWith('BM25, its best'))[1], usual = (s) => Object.entries(s.rows).filter(([k]) => /^BM25, (exact|English)/.test(k)).map((x) => x[1]).sort((a, b) => b.mrr - a.mrr)[0], row = (name, s) => [name, `${usual(s).ten}`, `${best(s).ten}`, `*${s.rows.Kin.ten}*`, s.againstBest.byChance > .05 ? 'no clear difference' : s.againstBest.difference > 0 ? 'Kin is better' : 'Kin is worse'];
await paper({
  name: 'Kin',
  deck: 'Finds what belongs together in your own files.',
  says: ['can find a place even if its words are not the ones you remember', 'learns which words belong together, from your files alone', 'shows how your files stand together, and which one leads', 'one program that needs no network, and forgets when it ends'],
  pages: [
    [
      { tight: true },
      { label: 'What it is', big: 'You know that you kept it. You do not know what you called it.' },
      { text: 'We look for a paper by the words we remember, but the paper uses others. Kin reads the files in a folder and learns from them which words keep the same company. Then you say what you are looking for, as you would say it to a person, and it shows the places.' },
      { label: 'A made-up household', shot: 'paper/shot.png', alt: 'The question: deposit back from the landlord. Two passages are found, one in a lease and one in a list for moving out. Words of the question are bold.', note: 'What was found is bold. What is missing stands below the passage. At the right stands when the file was last changed.' },
      { label: 'How it goes', steps: ['Start it and give it a folder. It reads text, web pages, PDF, Word, OpenDocument, PowerPoint, Excel, EPUB and RTF, and changes nothing. What it left out, and why, stands beside your folders.', 'Say what you are looking for. For a PDF it names the page. Words in quotation marks have to stand together as you wrote them.', 'Say *More like this* or *Not this*, and everything is looked at again.', 'Or ask nothing. Then you see your files as they stand together, in circles within circles, each named by what its files say more often than the others.'] },
      { label: 'What it keeps', text: 'The list of your folders, and nothing else. No file is changed. When you close the window that `KIN.bat` opened, everything it learned is gone.' },
    ],
    [
      { tight: true },
      { label: 'Where it comes from', big: 'Worked out from Epimystic\'s own principles, as one whole.' },
      { text: 'Kin was led through all of them together, in twelve steps. In each step a thought had to become something that the program does. Here are seven.' },
      { label: 'The thought, and what Kin does', left: 36, pairs: [
        ['Nothing outside is needed', 'It brings no dictionary, no grammar and no trained model. What it knows about words it has from your files.'],
        ['What is there is judged beside what is not', 'Every result says which of your words stand in it, and which do not. Small words are passed over.'],
        ['What carries itself holds', 'A word is known by the words it keeps company with, those by theirs, and so on around. No list holds them.'],
        ['A whole within a whole, and weight only where it belongs', 'Files that keep the same company form a circle, and within it there are further ones. One file is named as leading only where it really stands out, and only in its circle.'],
        ['First shelter, then the world', 'It only reads. No file is changed, moved or marked, and the page can be reached from your computer alone.'],
        ['Whoever checks can be checked', 'Kin takes passages out of your files, lays them before itself and counts how often it finds their file again.'],
        ['A word is not the fact', 'It knows which words belong together and not what they mean. It shows places and answers no question.'],
      ] },
      { label: 'Said plainly', text: ['What is known: to weigh words by their rarity (Karen Spärck Jones, 1972), to count them in a passage (Stephen Robertson and others, 1994), and to learn a space in which words of the same company stand close (Scott Deerwester and others, 1990).', 'What is its own: to judge families of words by the company they and their endings keep, to say what is missing beside what is there, and to let the program measure itself on your own files. We did not search everywhere for others who do. That it follows principles proves nothing about it. For that there are the measurements.'] },
    ],
    [
      { tight: true },
      { label: 'Measured', big: 'Level with the best twice, worse once.' },
      { text: 'The other side is BM25, the method most search engines rest on. It was run in 180 ways, with and without a knowledge of English, and is credited with the best of them for each set. In use nobody can know that one beforehand. Kin has one setting, and it knows no English.' },
      { label: 'Among the first ten', table: [['Asked for', 'BM25, usual', 'BM25, best', 'Kin', 'Difference to the best'], row(`${python.texts} descriptions of functions in Python, by their first sentence`, python), row(`${manuals.texts} manual pages, each by its own line of description`, manuals), row(`${answers.texts} answers about Python, by the question that people asked`, answers)], note: 'In how many of a hundred cases the right text was among the first ten. People wrote all the questions, for other purposes. Kin was made while looking at the first set and at other texts.' },
      { text: [`On the descriptions Kin was better than the best of BM25 for ${python.againstBest.better} questions and worse for ${python.againstBest.worse}, on the manual pages better for ${manuals.againstBest.better} and worse for ${manuals.againstBest.worse}, on the answers better for ${answers.againstBest.better} and worse for ${answers.againstBest.worse}.`, 'Kinship adds nothing on these sets that can be told from chance. The texts are short, or people ask for them in the words that stand there. What it gives beside that, the circles and what stands close, was not measured.', `It does bring up places that have none of the asked words. Of ${o.asked} words, asked one by one of ninety made-up notes, ${o.bringOthers} did so: ${o.others} notes, ${o.sameSubject} of them about the same subject. By chance it would be ${o.byChance}.`] },
      { label: 'What was tried', text: `${n(test.checks)} checks and ${page.checks} more in a real browser, with ${test.tried.damagedFiles} damaged files, words in seven kinds of writing, and ${n(test.tried.resultsHeldAgainstTheText)} results held against the bare text. Once, by hand: 20,000 files, and 60 million letters.` },
      { label: 'What broke', text: 'Another AI, which had not made Kin, tried to break it, and it broke. From some PDFs it took almost no words. One damaged file could hold it up for ever, and a request that was cut off ended it. Another program on the same computer could have read files through it. All this is repaired, and the tests look for it.' },
      { label: 'What others do better', text: 'Programs with large language models know words from the whole web. With little text to learn from they will find better. We did not measure them.' },
    ],
    [
      { tight: true },
      { label: 'Where it fits', big: 'The papers of many years, in one folder.' },
      { text: 'Someone who writes. A family with letters, contracts and minutes. A small association. A researcher whose PDFs may not leave the computer.' },
      { label: 'What it asks', text: `A computer with Node.js 22 or later, and patience at the start: it reads everything anew each time. To learn from ${(speed.words / 1e6).toFixed(1)} million words took ${speed.learnSeconds.toFixed(0)} seconds on a busy computer. Kin was tried on Windows only.` },
      { label: 'What it cannot do', list: [
        'It learns from your files alone. In a few short files there is little to learn, and it finds by words, as any search does.',
        'Your word, or a form of it, has to stand somewhere in your files. If it stands in none, Kin says so and finds nothing by it.',
        'A place that has none of your words comes up mostly for a question of one or two words, and after the places that have them.',
        'It knows which words keep the same company. It does not know what they mean, and it answers no question.',
        'What stands close may contradict. Two texts can be kin and disagree.',
        'It cannot read scanned pages, sealed files, mail, pictures, sound and film. In a PDF, widely spaced headings are read letter by letter.',
        'It does not see a changed or new file until you press *Look again*.',
        'It holds everything in memory. More than about 200 million letters are too much for it. It was tried with 60 million.',
        'With only a few files, above all in several languages, it takes some small words for important ones, as it does with *from* on page 2.',
        'No one outside this project has examined or used it.',
      ] },
      { label: 'Use', code: ['KIN.bat'], note: 'Start it with a double click. The page opens in your browser, at an address that is made for you at this start and that nobody else knows. On other systems than Windows, `node kin/kin.js` starts it and prints this address.' },
      { one: 'what belongs together' },
    ],
  ],
}, import.meta.url);
