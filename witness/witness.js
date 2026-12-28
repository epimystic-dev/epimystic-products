/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Witness from the command line, for commands, scripts and agents. For everything else there is the page, witness.html.
 *
 *   node witness.js do "what I expect" [what can be checked] -- command
 *        --expect-exit 0   --expect-text "42 passing"   --expect-no-text "error"   --expect-file dist/app.js   --expect-same config.json   --expect-gone old.txt
 *        --folder C:\work   where it runs      --lines 0   do not write the last lines of the output      --keep out.txt   keep the whole output
 *   node witness.js begin "what it is about"
 *   node witness.js note "..."  [--corrects 5]
 *   node witness.js file C:\my\draft.docx ["..."]              its name, size and mark, never its content
 *   node witness.js expect "what I expect" [--do "what I am going to do"]        before you do something yourself
 *   node witness.js back "what came back" --as-expected | --not-as-expected | --cannot-tell  [--file photo.jpg]  [--for 12 | --for nothing]
 *                                                              without --for it answers the newest expectation that waits
 *   node witness.js claim "..." [--rests-on 12,14]
 *   node witness.js words [--at 12] [--given "to whom"]        the eight words that hold everything until now
 *   node witness.js show 5 [--at 12] [--to letter.txt]         one entry alone, as a message. In PowerShell take --to: its > changes many letters
 *   node witness.js check [record or message] ["17 kimuba ..."]      ends with 0 when the record holds, or the message that is in the file, else with 1. Writes nothing
 *   node witness.js look [record]                              a second look goes through all of it. Ends with 0 when it finds nothing, else with 1.
 *                                                              Writes what it finds into a record of its own, "<name>, looked over.txt", beside the first
 *   node witness.js end ["..."]                                after that nothing can be added but the words that are given away
 *
 * The record is witness.txt in this folder, or what --in or the variable WITNESS names. It is begun when it is not there. --by "name" says who writes.
 * Several programs may write into one record at the same time.
 *
 * After the two dashes the command stands as you would type it: -- git commit -m "a text". Each word reaches a program exactly as it is, without a shell in
 * between. Batch files, and on Windows npm is one, can only be started by the shell; there every sign is protected. For a pipe or for && give the whole line as
 * one text: -- "npm test && npm run build". In all other commands of Witness, what stands after the two dashes is taken for words, even if it begins with dashes.
 *
 * do ends with 0     when it came as expected, or when only words were expected and the command ended with 0 (the last lines say which)
 *         the number of the command, when the command failed and that was not expected (but 1 instead of 120 or 121, which mean something else here)
 *         1          when something else was not as expected, or when something that you asked to be checked cannot be told
 *         120        when nothing was run, because the expectation could not be closed. Do it again when that is repaired
 *         121        when the command HAS run, but what came back could not be written down. Do not simply run it again
 */
const path = require('path'), fs = require('fs'), D = require('./lib/desk.js'), C = D.C;
for (const s of [process.stdout, process.stderr]) s.on('error', () => {});               // whoever reads may stop reading
const args = process.argv.slice(2), dashes = args.indexOf('--'), command = dashes >= 0 ? args.splice(dashes).slice(1) : [];
const take = (n) => { const i = args.indexOf(n); if (i < 0) return undefined; const v = args.splice(i, 2)[1]; if (v === undefined) throw new Error(`After ${n} something is missing.`); return v; };
const all = (n) => { const o = []; for (let v; (v = take(n)) !== undefined;) o.push(v); return o; }, flag = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0; };
const show = (s) => console.log(C.plain(s)), aside = (s) => process.stderr.write(C.plain(s) + '\n');

let file, who, what = '';
/* everything that is left stands for words of a person. An option that no one knows is not taken for words */
function words(ask) {
  const odd = args.find((a) => /^--\w/.test(a)); if (odd) throw new Error(`I do not know ${odd}. The first lines of witness.js name everything.`);
  const t = [...args.splice(0), ...(what === 'do' ? [] : command.splice(0))].join(' '); if (ask && !t.trim()) throw new Error(ask); return t;
}
/* the record to write in, begun when it is not there */
function ready() {
  if (D.begin(file, `Work in ${path.basename(path.dirname(file)) || path.dirname(file)}`)) aside(`A new record was begun: ${file}`);
  const r = D.open(file), end = r.entries.find((x) => x.is.kind === 'ended'); if (end) throw new Error(`This record was ended with entry ${end.name}. Write into another one, with --in.`);
  if (!r.whole) { const v = C.verdict(C.mendLines(r) || r); aside(`Careful, this record is broken. ${v.title} ${v.text}`); } if (r.mended) aside(`${C.STORED} No word was touched. That is put right with this entry.`);
  return r;
}
function record(p) { const r = D.open(p); if (!r) throw new Error(`There is no record at ${p}`); if (C.kindOf(r.bytes) !== 'record') throw new Error(`${p} is not a record of Witness.`); return r; }
const write = (kind, lines, say = '') => { const x = D.write(file, kind, [...who, ...lines]); show(`Entry ${x.number}${say && ', ' + say}. ${x.file}`); };
const next = () => (args.length ? args : what === 'do' ? [] : command).shift();        // the name of a file, or a number
const entryNumber = (n, r, ask) => { if (!(/^\d+$/.test(n) && +n >= 1 && +n <= r.entries.length)) throw new Error(ask); return +n; };

const DO = {
  async do() {
    const o = { folder: take('--folder'), keep: take('--keep'), quiet: flag('--quiet'), watch: !flag('--no-files'), by: who.length ? who[0].slice(4) : '', checks: C.CHECKS.flatMap((c) => all('--expect-' + c.replace(' ', '-')).map((v) => [c, v])) }, n = take('--lines');
    if (n !== undefined) { if (!/^\d+$/.test(n)) throw new Error('How many of the last lines? --lines takes a number.'); o.lines = +n; }
    if (!command.length) throw new Error('What should run? Write it after two dashes: node witness.js do "what I expect" -- npm test'); o.words = words('What do you expect? Write it first: node witness.js do "what I expect" -- npm test');
    /* one single text with blanks or signs is for the shell, unless it is the name of a file */
    const one = command.length === 1 && command[0], isFile = one && (() => { try { return fs.statSync(path.resolve(o.folder || '.', one)).isFile(); } catch { return false; } })(); o.command = one && !isFile && /[\s&|<>;]/.test(one) ? one : command;
    ready(); o.tell = (_, x) => aside(`Witness: entry ${x.number} is closed: ${o.words}`);
    const r = await D.act(file, o); aside(`Witness: entry ${r.last}, ${r.result}.`); for (const [k, s] of r.answers) aside(`  ${k}: ${s}`); if (r.result === C.AS) aside('  Only this was checked, not the words.');
    const meant = o.checks.some((c) => c[0] === 'exit' && +c[1] === r.exit); process.exitCode = r.result === C.AS || (r.result === C.OPEN && !o.checks.length) ? 0 : r.exit > 0 && !meant && r.exit !== 120 && r.exit !== 121 ? r.exit : 1;
  },
  begin() { const t = words('What is the record about? node witness.js begin "The pump in the garden house"'); if (!D.begin(file, t)) throw new Error(`There is something already at ${file}`); show(`Begun: ${file}`); },
  note() { const c = take('--corrects'), t = words('What should be noted?'), r = ready(); write('note', [...(c === undefined ? [] : [C.field('corrects', String(entryNumber(c, r, `There is no entry ${c} to correct.`)))]), ...C.say(t)]); },
  file() { const p = next(), t = words(); if (!p) throw new Error('Which file? node witness.js file C:\\my\\draft.docx'); const s = D.there(path.resolve(p)); if (!s || !s.isFile()) throw new Error('There is no such file: ' + p); ready(); write('file', D.fileLines(p, file, t), `${path.basename(p)} as it stands now`); },
  expect() { const d = take('--do'), t = words('What do you expect?'); ready(); write('expected', [...(d ? ['do:', ...C.say(d)] : []), 'expect:', ...C.say(t)], 'closed. Now do it. Then: node witness.js back "what came back". If others should believe later that you expected this, give the words away first: node witness.js words --given "to whom"'); },
  back() {
    const given = take('--for'), files = all('--file'), said = [['--as-expected', C.AS], ['--not-as-expected', C.NOT], ['--cannot-tell', C.OPEN]].filter((x) => flag(x[0])).map((x) => x[1]), t = words('What came back?');
    if (said.length !== 1) throw new Error('Did it come as you expected? Add --as-expected, --not-as-expected or --cannot-tell.');
    const shown = files.map((f) => { const p = path.resolve(f), s = D.there(p); if (!s || !s.isFile()) throw new Error('There is no such file: ' + f); const m = D.measure(p); return C.field('file', C.named(D.nameOf(p, file), m.size, m.mark)); });
    const r = ready(), answered = new Set(r.entries.filter((x) => x.is.kind === 'came back').map((x) => x.is.numbers('for')[0])), waits = r.entries.filter((x) => x.is.kind === 'expected' && !answered.has(x.at)), n = given ?? waits.filter((x) => !x.is.get('run')).at(-1)?.at;
    if (n === undefined) throw new Error('No expectation is waiting. If nothing was written down before you did it, add --for nothing. The record will say so.'); if (n !== 'nothing' && !waits.some((x) => x.at === +n)) throw new Error(`Entry ${n} is not an expectation that waits for an answer.`);
    write('came back', [C.field('for', String(n)), ...C.say(t), ...shown, C.field('compared by', 'a person'), C.field('result', said[0])], `${n === 'nothing' ? 'for nothing that was expected' : 'for entry ' + n}, ${said[0]}`);
  },
  claim() { const on = (take('--rests-on') || '').split(',').map((x) => x.trim()).filter(Boolean), t = words('What do you claim?'), r = ready(); on.forEach((n) => entryNumber(n, r, `There is no entry ${n} to rest on.`)); write('claim', [...C.say(t), C.field('rests on', on.length ? on.join(', ') : 'nothing')], on.length ? '' : 'a claim that rests on nothing'); },
  end() { const t = words(); ready(); write('ended', t ? C.say(t) : [], 'the record has ended'); },

  async words() {
    const to = take('--given'), at = take('--at'); words(); const r = record(file), n = at === undefined ? r.entries.length : entryNumber(at, r, `There is no entry ${at}.`); if (!n) throw new Error('There is no entry yet.');
    if (r.breaks.some((x) => x.at <= n)) throw new Error(`${C.verdict(r).title} No words are given for a broken record.`); if (to !== undefined && !to.trim()) throw new Error('To whom?');
    const w = `${n} ${(await C.wordsOf(C.head(C.marks(r), n))).join(' ')}`; show(w); if (to !== undefined) aside(`Entry ${D.write(file, 'given', [...who, C.field('words', w), 'to:', ...C.say(to)]).number} says to whom these words were given.`);
  },
  async show() {
    const at = take('--at'), to = take('--to'), i = next(); words(); const r = record(file), k = entryNumber(i, r, 'Which entry? node witness.js show 5'), held = r.entries.filter((x) => x.is.kind === 'given').map((x) => parseInt(x.is.get('words'), 10)).filter((n) => n >= k && n <= r.entries.length);
    const n = at !== undefined ? entryNumber(at, r, `There is no entry ${at}.`) : held.at(-1) || r.entries.length, m = await C.prove(r, k, n), safe = C.plain(m) === m;
    /* a message must not be altered. Only a terminal would obey the signs that a few texts hold; into a file it goes as it is. The > of PowerShell writes what it takes the letters for */
    if (to) { try { fs.writeFileSync(to, m, { flag: 'wx' }); } catch (e) { throw new Error(e.code === 'EEXIST' ? `There is something already at ${to}` : `It cannot be written into ${to}: ${e.code}`); } aside(`It lies in ${path.resolve(to)}`); } else process.stdout.write(safe || !process.stdout.isTTY ? m : C.plain(m)); if (!to && !safe && process.stdout.isTTY) aside('\nThis entry holds signs that a terminal would obey. They are not shown here, so this copy does not hold. Write it into a file: node witness.js show ' + k + ' --to letter.txt'); aside(`\nThis shows entry ${k} to whoever has the words after entry ${n}. The others are not shown.`);
  },
  async check(look = false) {
    const p = args.length && D.there(path.resolve(args[0])) ? path.resolve(args.shift()) : command.length && D.there(path.resolve(command[0])) ? path.resolve(command.shift()) : file, t = words(), said = t ? C.readWords(t) : null; if (!D.there(p)) throw new Error(`There is no record at ${p}`);
    if (said && said.problem) throw new Error(`"${t}" is neither a file that is there nor the eight words. Each word has three syllables, such as kimuba.`); const b = fs.statSync(p).isFile() ? D.load(p) : null; if (!b) throw new Error(`${p} is not a file.`);
    if (C.kindOf(b) === 'message') { if (look) throw new Error(`${p} is a single entry and no record. Use check for it.`); return message(C.decode(b), said); }
    const r = record(p), m = r.mended ? null : C.mendLines(r), v = C.verdict(m || r); show(r.title); if (r.mended || m) show(`${C.STORED} ${r.mended ? 'No word was touched. ' : ''}With that put right:`); show([v.title, v.text, v.who].filter(Boolean).join(' ')); let good = v.good;
    if (said) { const u = C.verdictWords(m || r, await C.place(m || r, said, { tell: patience() })); show(`${u.title} ${u.text}`); good = good && u.good; }
    if (look) { const x = await D.look(p, { by: who.length ? who[0].slice(4) : '' }); found(x); good = good && !x.found.length; } process.exitCode = good ? 0 : 1;
  },
  look() { return DO.check(true); },
};
/* Looking for the moment that words hold can take long in a large record, for they are made slowly. Then it is said how far it is. */
function patience() { const from = Date.now(); let last = 0; return (x) => { if (Date.now() - from > 4000 && x - last >= .05) { last = x; aside(`Looking for the moment they hold ... ${Math.round(100 * x)} percent`); } }; }
/* one entry shown alone */
async function message(t, said) {
  const k = await C.checkProof(t); process.exitCode = 1; if (!k.holds) { const v = C.notShown(k); return show(`${v.title} ${v.text}`); }
  const right = said && !C.inside.unlike(said.words, k.words).length; show(`${k.text.trim()}\n\nIt is entry ${k.i} of a record of ${k.n}, held in these words:\n${k.n} ${k.words.join(' ')}`);
  show(!said ? 'It stood there if these are the words that you were given by another way. Whether what it says is true, they do not show.' : right ? 'They are the words you gave. It stood there exactly so. Whether what it says is true, they do not show.' : 'They are not the words you gave. So it is not shown that it stood in the record whose words you have.'); if (!k.alone) show('The file holds other text too. That is not a part of the message, and it was not looked at.'); process.exitCode = said && !right ? 1 : 0;
}
/* what the second look says */
function found(x) {
  const a = x.acts, sum = [[a[C.AS], C.AS], [a[C.NOT], C.NOT], [a[C.OPEN], C.OPEN], [a.waiting, 'still waiting']].filter((y) => y[0]).map((y) => `${y[0]} ${y[1]}`), rest = x.entries - x.held; if (sum.length) show(`Acts: ${sum.join(', ')}.`);
  show(x.found.length ? `A second look finds:\n${x.found.map((f) => '  ' + C.sentence(f)).join('\n')}` : 'A second look finds nothing.');
  show(x.held ? `By its own account, words were given away after entry ${x.held}.${rest === 1 ? ' The one after it is held by this file alone.' : rest ? ` The ${rest} after it are held by this file alone.` : ''}` : 'By its own account, no words were given away. Whoever has the file can write all of it anew.');
  if (x.out) show(`This look is entry ${x.number} of ${x.out}`); if (x.fault) aside(`This look could not be written down: ${x.fault}`);
}

async function main() {
  file = path.resolve(take('--in') || process.env.WITNESS || 'witness.txt'); const by = take('--by') || process.env.WITNESS_BY || ''; what = args.shift() || ''; who = by ? [C.field('by', by)] : [];
  if (what && Object.hasOwn(DO, what)) return DO[what]();
  const head = fs.readFileSync(__filename, 'utf8').replace(/^.*\r?\n/, ''); show(head.slice(head.indexOf('/*') + 3, head.indexOf('*/')).replace(/^ \* ?/gm, '').trim()); if (what && !['help', '--help', '-h'].includes(what)) { aside(`\nI do not know "${what}".`); process.exitCode = 1; }
}
main().catch((e) => { aside(e.message); process.exitCode = what === 'do' || (!what && process.argv.includes('do')) ? (e.ran === undefined ? 120 : 121) : 1; });
