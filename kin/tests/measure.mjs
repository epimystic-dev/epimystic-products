/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * How well does Kin find, against the method most search engines rest on (BM25)?   node tests/measure.mjs [python|manuals|answers]
 *
 *   python   descriptions of functions in Python's own library, each asked for by its first sentence, which is taken out
 *            of the text that is searched.
 *   manuals  the manual pages of Git, npm and Perl that come with Git and Node.js, each asked for by its own line of
 *            description, which is taken out as well.
 *   answers  the questions and answers that come with Python: each answer is asked for by its question. People wrote both.
 *
 * python was among the texts that were looked at while Kin was made and changed. manuals and answers were added by its
 * examiner and measured only before the changes and after them, so nothing was fitted to them.
 *
 * BM25 gets its best chance: on exact words, on English stems (the stemmer of Martin Porter, 1980) and on such stems without
 * a list of small English words; on whole texts, on passages, and on both together; each with twenty settings of its two
 * numbers. For every set it is credited with the best of these 180 ways, found by looking at the answers. In use nobody can
 * know the best beforehand. Kin has one setting for everything. Writes results/<name>.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url)), { Kin, wordsOf, passages, share } = createRequire(import.meta.url)('../lib/kin.js');

/* ---- the sets: [{ name, ask, text }] ---- */
const python = (code) => execFileSync('python', ['-X', 'utf8', '-c', code], { encoding: 'utf8', maxBuffer: 1 << 28 }), once = (l) => { const n = new Map(); for (const d of l) { const k = wordsOf(d.ask).join(' '); n.set(k, (n.get(k) || 0) + 1); } return l.filter((d) => n.get(wordsOf(d.ask).join(' ')) === 1); };
const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…' }, plain = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|h\d|td|th|tr|li|dt|dd|div|pre|section)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(\w+);/g, (m, n) => SIGNS[n] ?? m).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const SETS = {
  python() { return JSON.parse(python(`import ast,sys,os,json
root=os.path.dirname(os.__file__); out=[]; seen=set()
for d,ds,fs in os.walk(root):
    ds[:]=[x for x in ds if x not in('test','tests','site-packages','idlelib','lib2to3','__pycache__')]
    for f in sorted(fs):
        if not f.endswith('.py'): continue
        try: t=ast.parse(open(os.path.join(d,f),encoding='utf-8').read())
        except Exception: continue
        for n in ast.walk(t):
            if isinstance(n,(ast.FunctionDef,ast.ClassDef)):
                s=ast.get_docstring(n)
                if not s: continue
                a,_,b=s.partition('\\n\\n'); a=' '.join(a.split()); b=b.strip()
                if 5<=len(a.split())<=30 and len(b.split())>=40 and a not in seen: seen.add(a); out.append({'name':f[:-3]+'.'+n.name,'ask':a,'text':b})
print(json.dumps(out))`)); },
  manuals() {
    const out = [], git = 'C:/Program Files/Git', html = git + '/mingw64/share/doc/git-doc', npm = path.join(path.dirname(process.execPath), 'node_modules/npm/docs/content'), add = (name, ask, text) => { const n = wordsOf(ask).length; if (n >= 3 && n <= 30 && wordsOf(text).length >= 60) out.push({ name, ask, text }); };
    if (fs.existsSync(html)) for (const f of fs.readdirSync(html).filter((n) => /^git.*\.html$/.test(n))) { const h = fs.readFileSync(path.join(html, f), 'utf8'), m = /<h2 id="_name">NAME<\/h2>\s*<div class="sectionbody">\s*<p>([\s\S]*?)<\/p>\s*<\/div>\s*<\/div>/.exec(h); if (!m) continue; const line = plain(m[1]).replace(/\s+/g, ' '), k = line.indexOf(' - '); if (k > 0) add('git ' + f.slice(0, -5), line.slice(k + 3), plain(h.slice(m.index + m[0].length).replace(/<div id="footer">[\s\S]*$/, ''))); }
    if (fs.existsSync(npm)) for (const d of fs.readdirSync(npm)) for (const f of fs.readdirSync(path.join(npm, d))) { const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(fs.readFileSync(path.join(npm, d, f), 'utf8').replace(/\r/g, '')), a = m && /^description: (.*)$/m.exec(m[1]); if (a) add('npm ' + f.slice(0, -3), a[1].replace(/^["']|["']$/g, ''), m[2]); }
    const walk = function* (d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) yield* walk(p); else if (/\.(pm|pod)$/.test(e.name)) yield p; } }, pod = (t) => { let on = false; const l = []; for (const x of t.replace(/\r/g, '').split('\n')) { if (/^=cut\b/.test(x)) on = false; else if (/^=[a-z]/.test(x)) { on = !/^=(begin|for|encoding)\b/.test(x); l.push(x.replace(/^=\w+\s*(\*|\d+)?\s*/, '')); } else if (on) l.push(x); } let s = l.join('\n'); for (let i = 0; i < 4; i++) s = s.replace(/[A-Z]<<+ ([\s\S]*?) >>+/g, '$1').replace(/\bE<(\w+)>/g, (m, e) => ({ lt: '<', gt: '>', verbar: '|', sol: '/' }[e] ?? ' ')).replace(/\bL<(?:[^<>|]*\|)?([^<>]*)>/g, '$1').replace(/\b[BCFIXSZ]<([^<>]*)>/g, '$1'); return s; }, seen = new Set();
    for (const root of ['/usr/share/perl5', '/usr/lib/perl5'].map((x) => git + x).filter((x) => fs.existsSync(x))) for (const p of walk(root)) { const m = /^NAME\s*\n([\s\S]*?)\n(?=[A-Z][A-Z ]{3,}\n)([\s\S]*)$/m.exec(pod(fs.readFileSync(p, 'latin1'))); if (!m) continue; const line = m[1].trim().replace(/\s+/g, ' '), k = / --? /.exec(line), t = m[2].trim(); if (k && !seen.has(t)) { seen.add(t); add('perl ' + line.slice(0, k.index), line.slice(k.index + k[0].length), t); } } return once(out);
  },
  answers() { const d = path.join(python('import sys; print(sys.prefix)').trim(), 'Doc/html/faq'), out = []; if (fs.existsSync(d)) for (const f of fs.readdirSync(d).filter((n) => n.endsWith('.html') && n !== 'index.html')) for (const m of fs.readFileSync(path.join(d, f), 'utf8').matchAll(/<h[23]><a class="toc-backref"[^>]*>([\s\S]*?)<\/a><a class="headerlink"[\s\S]*?<\/h[23]>([\s\S]*?)(?=<section id=|<\/section>)/g)) { const ask = plain(m[1]), text = plain(m[2]); if (/\?/.test(ask) && wordsOf(text).length >= 20) out.push({ name: f.slice(0, -5), ask, text }); } return once(out); },
};

/* ---- BM25, written apart from Kin ---- */
const SMALL = new Set('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its may me more most my no nor not of on or our out over own she so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your about after again all also am any because before being below between both down during each few further here itself just ll only other re same should ve'.split(' '));
/* Porter's stemmer, from its published description */
export function porter(w) {
  if (w.length < 3 || !/^[a-z]+$/.test(w)) return w; const cons = (w, i) => !/[aeiou]/.test(w[i]) && (w[i] !== 'y' || i === 0 || !cons(w, i - 1)), form = (w) => [...w].map((_, i) => (cons(w, i) ? 'c' : 'v')).join(''), m = (w) => form(w).replace(/^c+/, '').match(/v+c+/g)?.length ?? 0, vowel = (w) => form(w).includes('v'), twin = (w) => w.at(-1) === w.at(-2) && cons(w, w.length - 1), cvc = (w) => /cvc$/.test(form(w)) && !/[wxy]$/.test(w);
  const step = (l, least) => { const hit = l.filter(([a]) => w.endsWith(a)).sort((a, b) => b[0].length - a[0].length)[0]; if (hit) { const s = w.slice(0, -hit[0].length); if (m(s) > least && (hit[0] !== 'ion' || /[st]$/.test(s))) w = s + (hit[1] ?? ''); } }; w = w.replace(/sses$/, 'ss').replace(/ies$/, 'i').replace(/([^s])s$/, '$1');
  let cut = false; if (w.endsWith('eed')) { if (m(w.slice(0, -3)) > 0) w = w.slice(0, -1); } else for (const e of ['ed', 'ing']) if (!cut && w.endsWith(e) && vowel(w.slice(0, -e.length))) { w = w.slice(0, -e.length); cut = true; } if (cut) { if (/(at|bl|iz)$/.test(w)) w += 'e'; else if (twin(w) && !/[lsz]$/.test(w)) w = w.slice(0, -1); else if (m(w) === 1 && cvc(w)) w += 'e'; } if (w.endsWith('y') && vowel(w.slice(0, -1))) w = w.slice(0, -1) + 'i';
  step([['ational', 'ate'], ['tional', 'tion'], ['enci', 'ence'], ['anci', 'ance'], ['izer', 'ize'], ['abli', 'able'], ['alli', 'al'], ['entli', 'ent'], ['eli', 'e'], ['ousli', 'ous'], ['ization', 'ize'], ['ation', 'ate'], ['ator', 'ate'], ['alism', 'al'], ['iveness', 'ive'], ['fulness', 'ful'], ['ousness', 'ous'], ['aliti', 'al'], ['iviti', 'ive'], ['biliti', 'ble']], 0); step([['icate', 'ic'], ['ative'], ['alize', 'al'], ['iciti', 'ic'], ['ical', 'ic'], ['ful'], ['ness']], 0); step('al ance ence er ic able ible ant ement ment ent ion ou ism ate iti ous ive ize'.split(' ').map((x) => [x]), 1);
  if (w.endsWith('e')) { const s = w.slice(0, -1); if (m(s) > 1 || (m(s) === 1 && !cvc(s))) w = s; } if (m(w) > 1 && twin(w) && w.endsWith('l')) w = w.slice(0, -1); return w;
}
/* one text after the other, so that the words of all never lie in memory together */
function index(N, unit, ids) { const len = new Float64Array(N), P = []; for (let i = 0; i < N; i++) { const u = unit(i); len[i] = u.length; const m = new Map(); for (const w of u) { let d = ids.get(w); if (d === undefined) ids.set(w, d = ids.size); m.set(d, (m.get(d) || 0) + 1); } for (const [d, c] of m) (P[d] ||= []).push(i, c); } return { N, len, mean: len.reduce((a, b) => a + b, 0) / N, P: Array.from(P, (x) => x && Int32Array.from(x)) }; }
function bm25(I, q, k1, b) { const s = new Float64Array(I.N); for (const d of q) { const p = I.P[d]; if (!p) continue; const n = p.length / 2, idf = Math.log(1 + (I.N - n + .5) / (n + .5)); for (let i = 0; i < p.length; i += 2) s[p[i]] += idf * p[i + 1] * (k1 + 1) / (p[i + 1] + k1 * (1 - b + b * I.len[p[i]] / I.mean)); } return s; }

/* ---- the measurement ---- */
const rank = (s, t) => { let above = 0, level = 0; for (let i = 0; i < s.length; i++) if (s[i] > s[t]) above++; else if (s[i] === s[t] && i !== t) level++; return 1 + above + level / 2; };      // texts that stand level share their places
const round = (x, n = 4) => +x.toFixed(n), sum = (r) => { const part = (k) => round(100 * r.filter((x) => x <= k).length / r.length, 1); return { mrr: round(r.reduce((a, x) => a + 1 / x, 0) / r.length), first: part(1), five: part(5), ten: part(10) }; };
/* Is the difference more than chance? If the two were equal, each question could as well have fallen the other way: how often do coins thrown for all of them give a difference as large as this? And within what bounds does the difference lie when the questions are drawn anew? */
function compare(a, b) { let x = 88172645; const chance = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }, d = a.map((r, i) => 1 / r - 1 / b[i]), n = d.length, mean = d.reduce((s, y) => s + y, 0) / n, T = 10000; let far = 0; const drawn = []; for (let t = 0; t < T; t++) { let s = 0, u = 0; for (let i = 0; i < n; i++) { s += chance() < .5 ? d[i] : -d[i]; u += d[Math.floor(chance() * n)]; } if (Math.abs(s / n) >= Math.abs(mean) - 1e-12) far++; drawn.push(u / n); } drawn.sort((p, q) => p - q); let better = 0, worse = 0; a.forEach((r, i) => { if (r < b[i]) better++; else if (r > b[i]) worse++; }); return { difference: round(mean), from: round(drawn[Math.floor(T * .025)]), to: round(drawn[Math.floor(T * .975)]), byChance: round((far + 1) / (T + 1), 5), better, worse, same: n - better - worse }; }

export async function measure(which) {
  const D = await SETS[which](); if (D.length < 50) return console.log(`${which}: these texts are not on this computer.`); const ids = D.map((_, i) => i), ways = {}, own = [], cut = D.flatMap((d, i) => passages(d.text).map(([a, b]) => { own.push(i); return d.text.slice(a, b); })), top = (s) => { const o = new Float64Array(D.length); for (let i = 0; i < s.length; i++) if (s[i] > o[own[i]]) o[own[i]] = s[i]; return o; };
  const cuts = { 'exact words': (t) => wordsOf(t), 'English stems': (t) => wordsOf(t).map(porter), 'English stems without small words': (t) => wordsOf(t).filter((w) => !SMALL.has(w) && w.length > 1).map(porter) }; for (const [name, w] of Object.entries(cuts)) { const all = new Map(), whole = index(D.length, (i) => w(D[i].text), all), part = index(cut.length, (i) => w(cut[i]), all), Q = D.map((d) => [...new Set(w(d.ask))].map((x) => all.get(x)).filter((x) => x !== undefined));
    for (const k1 of [.8, 1.2, 2, 3.5, 6]) for (const b of [.3, .5, .75, .9]) { const r = [[], [], []]; for (const i of ids) { const x = bm25(whole, Q[i], k1, b), y = top(bm25(part, Q[i], k1, b)); r[0].push(rank(x, i)); r[1].push(rank(y, i)); r[2].push(rank(x.map((v, j) => v + y[j]), i)); } ['whole texts', 'passages', 'both'].forEach((h, j) => { ways[`${name}, ${h}, k1 ${k1}, b ${b}`] = r[j]; }); } }
  const best = Object.entries(ways).map(([n, r]) => [n, r, sum(r).mrr]).sort((a, b) => b[2] - a[2])[0], usual = 'k1 1.2, b 0.75', t0 = performance.now(), kin = new Kin(); D.forEach((d) => kin.add({ path: d.name, folder: '', text: d.text })); kin.weigh(); const t1 = performance.now(); await kin.bind(); const t2 = performance.now(); const run = (o) => ids.map((i) => rank(kin.find(D[i].ask, { limit: 1, ...o }).scores ?? new Float64Array(D.length), i));
  const rows = { [`BM25, exact words, both, ${usual}`]: ways[`exact words, both, ${usual}`], [`BM25, English stems without small words, both, ${usual}`]: ways[`English stems without small words, both, ${usual}`], [`BM25, its best of ${Object.keys(ways).length} ways: ${best[0]}`]: best[1], 'Kin, by words alone': run({ onlyWords: true }) }; const t3 = performance.now(); rows.Kin = run({}); const each = (performance.now() - t3) / D.length, shares = {}; for (const s of [.05, .3, .5]) { share(s); shares[s] = sum(run({})).mrr; } share(.15);
  const out = { set: which, texts: D.length, words: D.reduce((s, d) => s + wordsOf(d.text).length, 0), passages: kin.N, seconds: { reading: round((t1 - t0) / 1000, 1), kinship: round((t2 - t1) / 1000, 1) }, millisecondsPerQuestion: round(each, 1), rows: Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, sum(r)])), againstBest: compare(rows.Kin, best[1]), againstExact: compare(rows.Kin, Object.entries(ways).filter(([n]) => n.startsWith('exact')).sort((a, b) => sum(b[1]).mrr - sum(a[1]).mrr)[0][1]), againstWordsAlone: compare(rows.Kin, rows['Kin, by words alone']), otherShares: shares };
  fs.mkdirSync(path.join(HERE, '..', 'results'), { recursive: true }); fs.writeFileSync(path.join(HERE, '..', 'results', which + '.json'), JSON.stringify(out, null, 1)); console.log(`${which}: ${out.texts} texts, ${out.words.toLocaleString('en')} words, ${out.passages} passages. Learning took ${out.seconds.kinship} s, one question ${out.millisecondsPerQuestion} ms`); for (const [k, r] of Object.entries(out.rows)) console.log(`  ${k.padEnd(82)} MRR ${r.mrr.toFixed(3)}   first ${r.first}%   in five ${r.five}%   in ten ${r.ten}%`);
  for (const [k, n] of [['againstBest', 'the best of BM25'], ['againstExact', 'the best of BM25 on exact words'], ['againstWordsAlone', 'Kin by words alone']]) { const c = out[k]; console.log(`  against ${n}: MRR ${c.difference >= 0 ? '+' : ''}${c.difference.toFixed(3)} (between ${c.from.toFixed(3)} and ${c.to.toFixed(3)}); better for ${c.better}, worse for ${c.worse}, the same for ${c.same}; by chance alone in ${(100 * c.byChance).toFixed(2)}% of the cases`); } console.log(`  kinship counted with other shares: ${Object.entries(shares).map(([s, m]) => `${s}: ${m.toFixed(3)}`).join(', ')}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const which = process.argv[2] || 'python'; if (!SETS[which]) { console.error('Which set? python, manuals or answers'); process.exit(1); } await measure(which); console.log(`  most memory used: ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`); }
