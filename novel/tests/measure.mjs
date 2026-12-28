/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * How well does Novel tell apart what was said before and what is new? And why does it need two measures?
 *
 *   node tests/measure.mjs            all of it, writes results/planted.json, marked.json, two.json and speed.json
 *
 * Into a text sentences are laid that it said already: word for word, with one, two or three words in ten exchanged for other
 * words of the same text, with words added, with a part moved. And sentences it never said. Each is held against the text as if
 * it came next. The texts:
 *   five     the texts in tests/samples.js, in five languages, made up for this
 *   manual   the manual pages of Git in English, if Git is installed on this computer: plain technical English by others. The
 *            borders between new and said before were set while looking at this one
 *   python   the descriptions in Python's own library, if Python is installed. This one was not looked at before it was measured
 * A sentence of these two counts as really new when, by plain counting, it shares less than half of its words with every
 * other sentence. This count knows nothing of relations and is no part of Novel.
 */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url), N = require('../source/novel.js'), S = require('./samples.js'), out = path.join(HERE, '..', 'results'); fs.mkdirSync(out, { recursive: true });
let seed = 20261223; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); }, pick = (l) => l[rnd(l.length)], mix = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = rnd(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }, pc = (a, b) => (!b ? '-' : a === b ? '100%' : `${(Math.floor(1000 * a / b) / 10).toFixed(1)}%`), median = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];

/* a text that has been read, and a way to lay single sentences before it as if they came next */
function bench(sentences) {
  const ids = new Map(), names = [], id = (w) => { let i = ids.get(w); if (i === undefined) { i = names.length; ids.set(w, i); names.push(w); } return i; }, row = [], from = [], to = []; for (const s of sentences) { from.push(row.length); for (const w of s) row.push(id(w)); to.push(row.length); } const known = names.length, strange = []; while (strange.length < 3000) { let s = ''; for (let i = 5 + rnd(7); i; i--) s += pick([...names[rnd(known)]]); if (!ids.has(s)) { id(s); strange.push(s); } }      // words of the letters of this text that are none of its words
  const web = new N.Web(Int32Array.from(row), from, to, names); for (let s = 0; s < from.length; s++) web.keep(s); return { names, id, has: (w) => ids.has(w) && ids.get(w) < known, strange: () => pick(strange), any: () => names[pick(row)], look: (s) => web.ask(s.map(id)), row };
}
const change = { same: (s) => s.slice(), exchanged: (s, b, q) => { const o = s.slice(); for (const i of mix([...s.keys()]).slice(0, Math.max(1, Math.round(q * s.length)))) { let w; do w = b.any(); while (w === s[i]); o[i] = w; } return o; }, added: (s, b, q) => { const o = s.slice(); for (let k = Math.max(1, Math.round(q * s.length)); k; k--) o.splice(rnd(o.length + 1), 0, b.any()); return o; }, moved: (s) => { const l = 1 + rnd(Math.max(1, Math.round(s.length * .3))), o = s.slice(), a = rnd(s.length - l + 1), x = o.splice(a, l); let at; do at = rnd(o.length + 1); while (at === a); o.splice(at, 0, ...x); return o; } };
const KINDS = [['word for word', 'same', 0], ['1 word in 10 exchanged', 'exchanged', .1], ['2 words in 10 exchanged', 'exchanged', .2], ['3 words in 10 exchanged', 'exchanged', .3], ['1 word added to every 5', 'added', .2], ['a part moved', 'moved', 0]];

function planted(name, sentences, fresh, rounds) {
  const b = bench(sentences), can = sentences.map((s, i) => i).filter((i) => sentences[i].length >= 5), t = { sentences: sentences.length, words: sentences.reduce((a, s) => a + s.length, 0), kinds: {} };
  for (const [what, how, q] of KINDS) { const c = { of: 0, seen: 0, place: 0, half: [] }; for (let r = 0; r < rounds; r++) for (const i of rounds > 1 ? can : mix(can).slice(0, 2000)) { const s = change[how](sentences[i], b, q), x = b.look(s); c.of++; if (x.fresh < N.NEW) c.seen++; if (x.places.some((p) => p.s === i || (p.two && p.s + 1 === i) || sentences[p.s].join() === sentences[i].join())) c.place++; c.half.push(x.fresh); } c.half = +median(c.half).toFixed(2); t.kinds[what] = c; }
  const c = { of: fresh.length, seen: 0 }; for (const s of fresh) if ((s.apart || b).look(s.words || s).fresh >= N.NEW) c.seen++; t.new = c; const m = { of: 0, seen: 0 }; for (let k = 0; k < Math.min(2000, can.length * rounds); k++) { m.of++; if (b.look(sentences[pick(can)].map(() => b.any())).fresh >= N.NEW) m.seen++; } t.made = m;
  console.log(`\n${name}: ${t.sentences} sentences, ${t.words.toLocaleString('en')} words`); for (const [what, c] of Object.entries(t.kinds)) console.log(`  ${what.padEnd(26)} seen as said before ${pc(c.seen, c.of).padStart(6)} of ${String(c.of).padStart(5)}   led to its place ${pc(c.place, c.of).padStart(6)}   new in it, half have less than ${c.half}`); console.log(`  ${'never said'.padEnd(26)} seen as new         ${pc(t.new.seen, t.new.of).padStart(6)} of ${String(t.new.of).padStart(5)}\n  ${'its words by chance'.padEnd(26)} seen as new         ${pc(m.seen, m.of).padStart(6)} of ${String(m.of).padStart(5)}`); return t;
}

/* ---- the manual of Git, sentence by sentence, each only once ---- */
const DOC = ['C:/Program Files/Git/mingw64/share/doc/git-doc', '/usr/share/doc/git-doc', '/usr/share/doc/git/html'].find((d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => f.endsWith('.html')));
function manual(most) { const l = [], seen = new Set(); let n = 0; for (const f of fs.readdirSync(DOC).filter((f) => f.endsWith('.html') && !f.startsWith('RelNotes')).sort()) { const c = N.cut(N.web(fs.readFileSync(path.join(DOC, f), 'utf8'))); for (const [a, b, k] of c.parts) { if (c.blocks[k].kind === 'code' || c.blocks[k].kind === 'head') continue; const w = N.wordsOf(c.text.slice(a, b)), key = w.join(' '); if (w.length < 6 || w.length > 60 || seen.has(key)) continue; seen.add(key); l.push(w); n += w.length; } if (n > most) break; } return l; }

/* ---- the descriptions in Python's library, sentence by sentence, each only once; examples of program text are left out ---- */
function python(most) {
  const code = `import ast,os,json
root=os.path.dirname(os.__file__); out=[]
for d,ds,fs in os.walk(root):
    ds[:]=sorted(x for x in ds if x not in('test','tests','site-packages','idlelib','lib2to3','__pycache__'))
    for f in sorted(fs):
        if not f.endswith('.py'): continue
        try: t=ast.parse(open(os.path.join(d,f),encoding='utf-8').read())
        except Exception: continue
        for n in ast.walk(t):
            if isinstance(n,(ast.Module,ast.FunctionDef,ast.ClassDef)):
                s=ast.get_docstring(n)
                if s: out.append(s)
print(json.dumps(out))`; let docs; try { docs = JSON.parse(execFileSync('python', ['-X', 'utf8', '-c', code], { encoding: 'utf8', maxBuffer: 1 << 28 })); } catch { return null; }
  const l = [], seen = new Set(); let n = 0; for (const d of docs) { const c = N.cut(d.replace(/^.*(>>>|^\s*\.\.\. ).*$/gm, '')); for (const [a, b, k] of c.parts) { if (c.blocks[k].kind !== 'text') continue; const w = N.wordsOf(c.text.slice(a, b)), key = w.join(' '); if (w.length < 6 || w.length > 60 || seen.has(key)) continue; seen.add(key); l.push(w); n += w.length; } if (n > most) break; } return l;
}
/* four of five sentences are the text, the fifth is held back; of these, those that by plain counting share less than half of their words with every one of the text */
function parted(l) { const base = [], rest = []; for (const s of l) (rnd(5) ? base : rest).push(s); const bags = base.map((s) => new Set(s)); return [base, rest.filter((s) => { const b = [...new Set(s)]; return bags.every((x) => { let n = 0; for (const w of b) if (x.has(w)) n++; return n < b.length / 2; }); }).slice(0, 1500)]; }

const all = {}; { /* five languages: a sentence that is really new is each of its own, taken out and laid before the rest */
  const sum = { kinds: Object.fromEntries(KINDS.map(([w]) => [w, { of: 0, seen: 0, place: 0 }])), new: { of: 0, seen: 0 }, made: { of: 0, seen: 0 } }; for (const [name, text] of Object.entries(S)) { const l = text.split('\n').filter(Boolean).map(N.wordsOf), t = planted(name, l, l.map((words, i) => ({ words, apart: bench(l.filter((_, j) => j !== i)) })), 20); all[name] = t; for (const [w, c] of Object.entries(t.kinds)) for (const k of ['of', 'seen', 'place']) sum.kinds[w][k] += c[k]; for (const w of ['new', 'made']) for (const k of ['of', 'seen']) sum[w][k] += t[w][k]; } all['the five together'] = sum; console.log('\nThe five together: ' + Object.entries(sum.kinds).map(([w, c]) => `${w} ${pc(c.seen, c.of)}`).join(', ') + `; never said ${pc(sum.new.seen, sum.new.of)}, by chance ${pc(sum.made.seen, sum.made.of)}`);
}
let base = null, fresh = null; if (DOC) { [base, fresh] = parted(manual(75000)); all['the manual of Git'] = planted('The manual of Git', base, fresh, 1); }
const lib = python(75000); if (lib && lib.length > 500) { const [b, f] = parted(lib); all["Python's library"] = planted("Python's library", b, f, 1); }
fs.writeFileSync(path.join(out, 'planted.json'), JSON.stringify(all, null, 1));

/* ---- is every small change marked? ---- */
/* The second version of a text is held against the first, as in the page. In every third sentence one small thing is changed: a
   word is exchanged, left out, put in or moved, a number is another one, or a small word is turned around, such as with into
   without. What was changed is known, so it can be asked: is it dark, or does a dot stand there? A changed sentence may by chance
   stand word for word somewhere else in the first version. Then it was rightly called said before; this is found by plain comparing. */
{
  const TURN = { not: 'also', and: 'or', or: 'and', with: 'without', must: "mustn't", may: 'must', before: 'after', after: 'before', all: 'some', first: 'last', last: 'first', if: 'unless', always: 'never', never: 'always', is: "isn't", should: "shouldn't", does: "doesn't", can: 'cannot', mit: 'ohne', ohne: 'mit', kein: 'ein', und: 'oder', nicht: 'auch' };
  const NUMBERS = [['1250', '1255'], ['1000', '10000'], ['12:30', '12:35'], ['420', '240'], ['3.5', '35'], ['2026', '2027'], ['10,000', '10,050']], out = {}, held = (list, solid, rounds) => {
    const c = {}; for (let r = 0; r < rounds; r++) {
      const l = list.filter((s) => s.length >= 5 && s.every((w) => /^[\p{L}\p{M}\p{N}'.,:]+$/u.test(w))), first = [], second = [], changed = []; l.forEach((s, i) => {
        let was = s.slice(), now = s.slice(), what = '', word = null; if (i % 3 === r % 3) { const at = rnd(s.length), k = rnd(6), turn = s.findIndex((w) => Object.hasOwn(TURN, w)); if (k === 0 && turn >= 0) { what = 'a small word turned around'; now[turn] = word = TURN[s[turn]]; } else if (k <= 1) { what = 'a word exchanged'; do word = pick(pick(l)); while (word === s[at]); now[at] = word; } else if (k === 2) { what = 'a word left out'; now.splice(at, 1); } else if (k === 3) { what = 'a word put in'; now.splice(at, 0, word = pick(pick(l))); } else if (k === 4) { const n = 1 + rnd(2), x = now.splice(rnd(s.length - n), n); what = 'a part moved'; now.splice(rnd(now.length + 1), 0, ...x); } else { const [a, b] = pick(NUMBERS); what = 'another number'; was.splice(at, 0, a); now.splice(at, 0, word = b); } if (now.join() === was.join()) what = ''; }
        first.push(was); second.push(now); changed.push([what, word]); });
      const say = (l) => l.map((s) => s.join(solid ? '' : ' ') + (solid ? '\u3002' : '.')).join('\n\n'), x = N.read({ text: say(second), earlier: [{ name: 'the first version', text: say(first) }] }), stood = new Set(first.map((s) => s.join(' '))); if (x.S !== second.length) throw new Error('not every line is one sentence: ' + x.S + ' of ' + second.length);
      changed.forEach(([what, word], i) => { if (!what) return; const k = c[what] ||= { of: 0, marked: 0, elsewhere: 0 }, f = x.fresh[0][i]; k.of++; if (f <= N.SAME) { if (stood.has(second[i].join(' '))) k.elsewhere++; return; } const p = N.pieces(x.text, x.a[i], x.b[i], x.newAt[0].subarray(x.newFrom[0][i], x.newFrom[0][i + 1])), dark = new Set(p.filter((q) => q[0] === 'new').flatMap((q) => N.wordsOf(q[1]))); if (f >= N.NEW || (word ? dark.has(word) : p.some((q) => q[0]))) k.marked++; });
    } return c; };
  const all = Object.entries(S).map(([name, t]) => held(t.split('\n').filter(Boolean).map(N.wordsOf), name === 'Chinese', 12)), sum = {}; for (const c of all) for (const [k, v] of Object.entries(c)) for (const w of ['of', 'marked', 'elsewhere']) (sum[k] ||= { of: 0, marked: 0, elsewhere: 0 })[w] += v[w]; out['the five together'] = sum; if (base) out['the manual of Git'] = held(base, false, 1); if (lib && lib.length > 500) out["Python's library"] = held(lib, false, 1);
  console.log('\nOne small change in every third sentence of a second version. Is it marked?'); for (const [name, c] of Object.entries(out)) { const t = Object.values(c).reduce((a, v) => ({ of: a.of + v.of, marked: a.marked + v.marked, elsewhere: a.elsewhere + v.elsewhere }), { of: 0, marked: 0, elsewhere: 0 }); c.together = t; console.log(`  ${name.padEnd(20)} ${t.marked} of ${t.of}, ${t.elsewhere} more stand word for word elsewhere in the first version, ${t.of - t.marked - t.elsewhere} unmarked   ` + Object.entries(c).filter(([k]) => k !== 'together').map(([k, v]) => `${k} ${v.marked}/${v.of}`).join(', ')); }
  fs.writeFileSync(path.join(HERE, '..', 'results', 'marked.json'), JSON.stringify(out, null, 1));
}

/* ---- why two measures: what each of them cannot see ---- */
{
  /* Old sentences in which some words are exchanged for words that never stood in the text; sentences put together from rows of
     four words that stand in different places; and new sentences all of whose words stood in the text before: in the manual by
     others, in the five short texts, where there are none, its words by chance. */
  const texts = [['the five languages', Object.values(S).map((t) => [t.split('\n').filter(Boolean).map(N.wordsOf), null])], ...(base ? [['the manual of Git', [[base, fresh]]]] : [])], two = {};
  for (const [name, list] of texts) {
    const kinds = { plain: [], rare1: [], rare2: [], rare3: [], turns: [] }; for (const [l, others] of list) {
      const b = bench(l), many = others ? 400 : 80, long = l.filter((s) => s.length >= 7), whole = l.flat(), known = others && others.filter((s) => s.every(b.has));
      const lay = (into, sentences) => { for (let i = 0; i < sentences.length; i += 40) { const part = sentences.slice(i, i + 40), row = Int32Array.from([...b.row, -1, ...part.flatMap((s) => [...s.map(b.id), -1])]), bits = N.foreseen(row, b.names); let at = b.row.length + 1; for (const s of part) { let x = 0; for (let j = 0; j < s.length; j++) x += bits[at + j]; at += s.length + 1; into.push([b.look(s).fresh, x / s.length]); } } }, times = (f, n = many) => Array.from({ length: n }, f);
      lay(kinds.plain, known ? mix(known).slice(0, many) : times(() => pick(long).map(() => b.any()))); [.1, .2, .3].forEach((q, k) => lay(kinds['rare' + (k + 1)], times(() => { const s = pick(long).slice(); for (const i of mix([...s.keys()]).slice(0, Math.max(1, Math.round(q * s.length)))) s[i] = b.strange(); return s; }))); lay(kinds.turns, times(() => { const n = pick(long).length, s = []; while (s.length < n) { const i = rnd(whole.length - 3); s.push(...whole.slice(i, i + 4)); } return s; }));
    }
    /* of two sentences, how often does a measure call the right one newer? 50% means it cannot tell them apart */
    const wins = (a, c, k) => { let n = 0; for (const x of a) for (const y of c) n += x[k] > y[k] ? 1 : x[k] === y[k] ? .5 : 0; return Math.floor(1000 * n / a.length / c.length) / 10; }, row = (k) => ({ relations: wins(kinds.plain, kinds[k], 0), foreseen: wins(kinds.plain, kinds[k], 1) }), middle = (l) => ({ relations: +median(l.map((x) => x[0])).toFixed(2), bits: +median(l.map((x) => x[1])).toFixed(1) });
    two[name] = { new: kinds.plain.length, others: kinds.rare1.length, against: { 'an old sentence, 1 word in 10 exchanged for a rare one': row('rare1'), 'an old sentence, 2 words in 10 exchanged for rare ones': row('rare2'), 'an old sentence, 3 words in 10 exchanged for rare ones': row('rare3'), 'a sentence made of known turns of phrase': row('turns') }, middle: Object.fromEntries(Object.entries(kinds).map(([k, l]) => [k, middle(l)])) };
    console.log(`\nTwo measures, ${name}. A new sentence of known words (${kinds.plain.length}) is called newer than`); for (const [k, v] of Object.entries(two[name].against)) console.log(`  ${k.padEnd(56)} by new relations ${String(v.relations).padStart(5)}%, by what could be foreseen ${String(v.foreseen).padStart(5)}%`); console.log('  in the middle:', JSON.stringify(two[name].middle));
  } fs.writeFileSync(path.join(out, 'two.json'), JSON.stringify(two, null, 1));
}

/* ---- how long ---- */
if (DOC) {
  let text = '', n = 0; for (const f of fs.readdirSync(DOC).filter((f) => f.endsWith('.html')).sort()) { const t = N.web(fs.readFileSync(path.join(DOC, f), 'utf8')); text += t + '\n\n'; n += N.wordsOf(t).length; if (n >= 300000) break; } const speed = { words: 0, sentences: 0, seconds: [], processor: [] };
  for (let k = 0; k < 3; k++) { const t = performance.now(), c = process.cpuUsage(), r = N.read({ text }), u = process.cpuUsage(c); speed.words = r.words; speed.sentences = r.S; speed.seconds.push(+((performance.now() - t) / 1000).toFixed(1)); speed.processor.push(+((u.user + u.system) / 1e6).toFixed(1)); } console.log(`\n${speed.words.toLocaleString('en')} words, ${speed.sentences.toLocaleString('en')} sentences: ${speed.seconds.join(', ')} seconds on the clock, ${speed.processor.join(', ')} seconds of the processor`); fs.writeFileSync(path.join(out, 'speed.json'), JSON.stringify(speed, null, 1));
}
