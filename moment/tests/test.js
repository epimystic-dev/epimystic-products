/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* What Moment must do, tried many times, and what dishonest people try.   node tests/test.js */
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const M = require('../source/moment.js'), I = M.inside;
let good = 0; const bad = [], out = [], N = {}; const ok = (c, what) => { if (c) good++; else bad.push(what); };
/* the cases are made by chance from a fixed seed, so that every run tries the same; the keys inside Moment are new each time. The generator is mulberry32 by Tommy Ettinger, in the public domain */
let seed = 20261223; const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = (n) => Math.floor(next() * n), bytes = (n) => Buffer.from(Array.from({ length: n }, () => rnd(256))), pick = (a) => a[rnd(a.length)], shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NAMES = ['Meera', 'Arun', 'Devi', 'Kiran', 'Noor', 'Tomás', 'Yuki', 'Olá', 'अनु', 'Sam', 'Lea', 'Jon'];
const WORDS = 'the river is wide and we should cross it before the rain comes back again tomorrow'.split(' ');
const say = () => Array.from({ length: 1 + rnd(30) }, () => pick(WORDS)).join(' ') + pick(['', '.', ' 🙂', ' क', '\nsecond line']);
const ask = (kind, n, more = {}) => M.question({ ask: 'How long will it take?', kind, people: shuffle(NAMES).slice(0, n), options: ['by train', 'by bus', 'on foot'], unit: 'days', ...more });
const answer = (q) => (q.kind === 'words' ? say() : q.kind === 'number' ? (rnd(4000) - 2000) / pick([1, 10, 4]) : q.kind === 'choice' ? rnd(q.options.length) : null);
const device = (q, me, a) => { const d = { q, me, seals: [], keys: [], fixed: null, mine: M.seal(q, me, a) }; d.seals.push(d.mine.code); return d; };
const seals = (codes) => M.read([].concat(codes).join('\n')).seals, keys = (codes) => M.read([].concat(codes).join('\n')).keys;
const throws = (f) => { try { f(); return false; } catch (e) { return e; } };

ok(M.sound(), 'the page would refuse to start');
for (let n = 0; n < 300; n++) { const b = bytes(n < 150 ? n : rnd(2000)); ok(Buffer.from(I.sha256(b)).equals(crypto.createHash('sha256').update(b).digest()), 'sha256'); const s = I.spell(b); ok(/^[0-9A-Za-z]*$/.test(s) && Buffer.from(I.unspell(s)).equals(b), 'letters and digits, and back'); }

/* A second reader, written only from the description, with other tools. It opens a whole moment from its codes. */
function second(text) {
  const sha = (...p) => crypto.createHash('sha256').update(Buffer.concat(p.map((x) => Buffer.from(x)))).digest(), sign = (c) => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.indexOf(c), size = { 11: 8, 10: 7, 9: 6, 7: 5, 6: 4, 5: 3, 3: 2, 2: 1 };
  const bytes = (s) => Buffer.concat(s.match(/.{1,11}/g).map((g) => Buffer.from([...g].reduce((n, c) => n * 62n + BigInt(sign(c)), 0n).toString(16).padStart(2 * size[g.length], '0'), 'hex')));
  const codes = [...text.matchAll(/moment([QSK])(....)([0-9A-Za-z]+)/g)].map((m) => { if ([...m[2]].reduce((n, c) => n * 62 + sign(c), 0) !== m[3].length) throw new Error('length'); const b = bytes(m[3]); if (!sha('moment-code' + m[1], b.subarray(4)).subarray(0, 4).equals(b.subarray(0, 4))) throw new Error('check'); return [m[1], b.subarray(4)]; });
  const raw = codes.find((c) => c[0] === 'Q')[1], q = JSON.parse(raw), mark = sha('moment-question', raw), n = q.people.length, S = [], key = [];
  for (const [k, b] of codes) if (k !== 'Q' && b.subarray(0, 16).equals(mark.subarray(0, 16))) { if (k === 'S') S[b[16]] = b; else key[b[16]] = b; }
  const seen = sha('moment-seen', mark, ...S.map((b) => sha('moment-id', b))).toString('hex');
  const answers = S.map((b, i) => {
    const k = key[i].subarray(17, 33), c = b.subarray(49), stream = Buffer.concat(Array.from({ length: c.length / 32 }, (_, j) => sha('moment-stream', k, [j >> 8, j & 255]))), body = Buffer.from(c.map((x, j) => x ^ stream[j]));
    if (!sha('moment-seal', mark, [i], k, body).equals(b.subarray(17, 49)) || key[i].subarray(33).toString('hex') !== seen) throw new Error('does not open'); return body.subarray(2, 2 + body.readUInt16BE(0)).toString('utf8');
  });
  const root = sha('moment-chance', mark, ...key.map((b) => b.subarray(17, 33))), chance = (use) => { let j = 0, w = []; return (m) => { for (;;) { if (!w.length) { const h = sha('moment-lot', root, [j >> 8, j & 255], use); j++; w = Array.from({ length: 8 }, (_, i) => h.readUInt32BE(4 * i)); } const x = w.shift(); if (x < Math.floor(2 ** 32 / m) * m) return x % m; } }; };
  const mix = (use) => { const c = chance(use), a = [...Array(n).keys()]; for (let i = n - 1; i; i--) { const j = c(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }; let drawn;
  if (q.kind === 'draw') { if (q.draw === 'one') drawn = { one: chance('draw')((q.options || q.people).length) }; else { const o = mix('draw'); drawn = q.draw === 'order' ? { order: o } : { to: q.people.map((_, i) => o[(o.indexOf(i) + 1) % n]) }; } }
  return JSON.stringify([answers, mix('order'), drawn]);
}

/* Every person on their own device. Some copy the whole chat, some only the last message; there is chatter between, and some comes twice.
   No one sees anything before the last seal and the last key, and then all see the same, which the second reader sees too. */
let moments = 0;
for (let round = 0; round < 500; round++) {
  const q0 = ask(pick(['words', 'number', 'choice', 'draw']), 2 + rnd(7), { draw: pick(['one', 'order', 'gift']) }), n = q0.people.length, chat = ['so, here it is: ' + M.questionCode(q0)], post = (c) => chat.push(pick(['', 'here: ', '> ', '[19:40] Arun: ']) + c + pick(['', ' 👍', '\nok?', '\nsee you at 7']));
  const said = q0.people.map(() => answer(q0)), all = q0.people.map((_, i) => { const q = M.read(chat.join('\n')).questions[0]; ok(JSON.stringify(q) === JSON.stringify(q0), 'the question arrives as it was'); return device(q, i, said[i]); }), given = new Set(); let early = false, full = false;
  const look = (d) => { const v = M.stand(d); if (v.state === 'open' ? given.size < n : v.answers) early = true; return v; };
  for (const d of shuffle(all)) { post(d.mine.code); const e = pick(all); M.take(e, chat.join('\n')); look(e); } if (rnd(2)) post(pick(all).mine.code);
  for (const d of all) if (!M.stand(d).sealed.every(Boolean)) ok(M.give(d) === null && !d.fixed, 'no key while a seal is missing');
  for (const [i, d] of shuffle(all).entries()) { M.take(d, full && rnd(2) ? chat.at(-1) : chat.join('\n')); const g = M.give(d); given.add(d); ok(g && look(d).state === (i < n - 1 ? 'opening' : 'open'), 'everyone gives a key, and it opens with the last'); look(pick(all)); full = !!rnd(3); post((full ? g.all : g.own).join(pick(['\n', ' ']))); }          // when the last message carries everything, it is enough
  for (const d of all) M.take(d, chat.join('\n')); const views = all.map(look), one = views[0];
  ok(!early, 'nothing is shown before the last seal and the last key'); ok(views.every((v) => v.state === 'open' && !v.late.length && !v.twice.length), 'open for everyone');
  ok(views.every((v) => v.answers.every((a, i) => M.meant(q0, a) === M.meant(q0, said[i]))), 'every answer as it was written');
  ok(new Set(views.map((v) => JSON.stringify([v.answers, v.order, v.drawn]))).size === 1, 'the same on every device');
  const whole = [M.questionCode(q0), ...one.seals.map((s) => s.code), ...all.map((d) => M.give(d).key)].join('\n'), plain = JSON.stringify([one.answers.map((a) => (q0.kind === 'draw' ? '' : M.meant(q0, a))), one.order, one.drawn]); ok(second(whole) === plain, 'the second reader sees the same'); moments++;
}
N.moments = moments; out.push(`${moments} moments of 2 to 8 people, each on their own device: opened the same for all, never before the last seal and the last key, and the same for a second reader`);

/* One bit changed anywhere in a sealed answer or a key, by someone who also sets the check right. */
let flips = 0;
for (let round = 0; round < 60; round++) {
  const q = ask('words', 3), said = [say(), say(), say()], d = said.map((a, i) => device(q, i, a)), S = d.map((x) => x.mine.code), SS = seals(S), K = d.map((x, i) => M.keyCode(q, i, x.mine.key, SS)), v0 = M.look(q, SS, keys(K)); ok(v0.state === 'open' && v0.answers.every((a, i) => a === said[i].trim()), 'every answer as it was written');
  for (let i = 0; i < 40; i++) { const w = rnd(3), inKey = rnd(2), kind = inKey ? 'K' : 'S', b = Buffer.from(I.uncode(kind, (inKey ? K : S)[w].slice(7))); b[rnd(b.length)] ^= 1 << rnd(8); const c = I.code(kind, b), v = M.look(q, inKey ? SS : seals(S.map((x, j) => (j === w ? c : x))), inKey ? keys(K.map((x, j) => (j === w ? c : x))) : keys(K)); ok(v.state !== 'open' && !v.answers, 'a changed seal or key opens nothing'); flips++; }
  const c = S[0], at = 11 + rnd(c.length - 11), broken = c.slice(0, at) + (c[at] === 'a' ? 'b' : 'a') + c.slice(at + 1); ok(M.read(broken).broken === 1 && !M.read(broken).seals.length, 'a damaged code is noticed');
  const again = M.seal(q, 1, 'I have thought again'), late = SS.concat(seals(again.code)), v = M.look(q, late, keys(K)); ok(v.state === 'open' && v.answers[1] === said[1].trim() && v.late[0] === 1, 'a seal exchanged after keys were given does not count, and is told');
  const agreed = M.look(q, late, []).seals, k2 = keys([d[0].mine, again, d[2].mine].map((x, i) => M.keyCode(q, i, x.key, agreed))); ok(M.look(q, late, k2).answers[1] === 'I have thought again', 'a seal exchanged before, seen by all, counts');
  const q2 = M.question({ ...q, ask: 'How long will it take you?' }), foreign = seals(M.seal(q2, 0, 'x').code); ok(M.look(q, foreign.concat(SS.slice(1)), []).state === 'sealing', 'an answer to another question is no answer to this one');
  const b = Buffer.from(I.uncode('S', M.seal(q2, 0, 'x').code.slice(7))); Buffer.from(I.markOf(q)).copy(b, 0, 0, 16); const x = M.look(q, seals(I.code('S', b)).concat(SS.slice(1)), keys(K)); ok(x.state === 'broken' && !x.answers, 'nor when the front of its mark is made to look the same');
  for (const few of [0, 1, 2]) { const m = M.look(q, SS, keys(K.slice(0, few))); ok(m.state === 'opening' && !m.answers, 'nothing is shown while a key is missing'); }
}
N.flips = flips; out.push(`${flips} single bits changed in sealed answers and keys: nothing opened`);
{ const q = ask('words', 2), a = M.seal(q, 0, 'no').code, b = M.seal(q, 0, 'a much longer answer, but still under sixty').code, k = M.keyCode(q, 0, '00'.repeat(16), seals([a, M.seal(q, 1, 'x').code])); ok(a.length === b.length, 'a short length is covered'); ok(M.seal(q, 0, 'no').code.slice(60) !== a.slice(60), 'never twice the same'); ok(seals(a)[0].id.length === 64 && keys(k)[0].seen.length === 64, 'the marks are whole, 256 bits: two seals with one mark cannot be searched for'); N.sealSigns = a.length; N.keySigns = k.length; }

/* The dishonest one, move by move. */
const three = (kind = 'words', more) => { const q = ask(kind, 3, more), d = [0, 1, 2].map((i) => device(q, i, answer(q))), chat = [M.questionCode(q), ...d.map((x) => x.mine.code)]; return { q, d, chat, seen: () => d.forEach((x) => M.take(x, chat.join('\n'))) }; };
for (let i = 0; i < 40; i++) {
  const { q, d, chat, seen } = three(pick(['words', 'draw'])), [A, B, X] = d, first = X.mine; seen(); chat.push(M.give(A).own.join('\n'), M.give(B).all.join('\n')); seen();
  const two = M.seal(q, 2, 'now that I have read you'), T = [...M.stand(A).seals]; T[2] = seals(two.code)[0]; const all = [two.code, M.keyCode(q, 0, A.mine.key, T), M.keyCode(q, 1, B.mine.key, T), M.keyCode(q, 2, two.key, T)].join('\n');
  chat.push(all); seen(); for (const h of [A, B]) { const v = M.stand(h), g = M.give(h); ok(v.state === 'broken' && !v.answers && v.late[0] === 2, 'who changes the answer after reading the others, and writes all keys again, opens nothing'); ok(g.key === M.give(h).key && keys(g.key)[0].seen === I.seenMark(I.markOf(q), M.stand(A).seals), 'a key is never given for other seals'); }
  const lone = device(q, 0, 'x'); Object.assign(lone, { me: -1, mine: null, seals: [] }); M.take(lone, chat.join('\n')); ok(!M.stand(lone).answers, 'nor for one who only looks on');
  chat.pop(); chat.push(two.code, M.keyCode(q, 2, first.key, M.stand(A).seals)); A.keys = []; B.keys = []; A.seals = [A.mine.code, ...chat.slice(1, 4)]; B.seals = A.seals.slice(); seen(); for (const h of [A, B]) { const v = M.stand(h); ok(v.state === 'open' && v.seals[2].code === first.code && v.late[0] === 2, 'with the key to the first answer it opens, and the second is told'); }
}
for (let i = 0; i < 40; i++) {
  const { q, d, chat, seen } = three(), [A, B] = d; seen(); chat.push(M.give(A).key); chat.push(...d.slice(1).map((x) => (seen(), M.give(x).key))); chat.push(M.keyCode(q, 0, '11'.repeat(16), M.stand(A).seals)); seen(); ok(d.every((x) => M.stand(x).state === 'open'), 'rubbish in the name of another holds no one up');
  const t = three(), W = t.d[0], fake = M.seal(t.q, 0, 'I am someone else'); t.chat.push(fake.code); t.seen(); ok(M.stand(W).twin && M.give(W) === null, 'someone sealed in my name after me: my key stays here'); t.chat.push(W.mine.code); t.seen(); ok(!M.stand(W).twin && M.give(W) !== null, 'sent once more, mine is the later one'); void B;
}
for (let i = 0; i < 40; i++) {                                                 // two people, and only the last message is copied
  const q = ask(pick(['words', 'draw']), 2), A = device(q, 0, 'mine'), X = device(q, 1, 'first'); M.take(A, X.mine.code); M.take(X, M.give(A).all.join('\n')); const two = M.seal(q, 1, 'after reading'), T = [M.stand(A).seals[0], seals(two.code)[0]]; M.take(A, [two.code, M.keyCode(q, 0, A.mine.key, T), M.keyCode(q, 1, two.key, T)].join('\n'));
  const v = M.stand(A); ok(v.state === 'broken' && !v.answers && v.late[0] === 1 && v.seals[1].code === X.mine.code, 'when my key is out, a later answer does not count, whatever the last message says');
}
{ /* sealed by a changed program, and no answer at all */
  const raw = (q, who, text) => { const b = Buffer.from(text), body = Buffer.alloc(Math.max(64, 64 * Math.ceil((b.length + 2) / 64))); body.writeUInt16BE(b.length); b.copy(body, 2); const key = crypto.randomBytes(16), sha = (...p) => crypto.createHash('sha256').update(Buffer.concat(p.map((x) => Buffer.from(x)))).digest(), mark = I.markOf(q), stream = Buffer.concat(Array.from({ length: body.length / 32 }, (_, j) => sha('moment-stream', key, [j >> 8, j & 255]))); return { code: I.code('S', Buffer.concat([mark.subarray(0, 16), Buffer.from([who]), sha('moment-seal', mark, [who], key, body), Buffer.from(body.map((x, j) => x ^ stream[j]))])), key: key.toString('hex') }; };
  for (const [kind, text, fine] of [['number', '7', true], ['words', 'yes', true], ['choice', '1', true], ['number', 'abc'], ['number', ''], ['number', 'NaN'], ['number', 'Infinity'], ['number', '1e400'], ['number', '07'], ['choice', ''], ['choice', '99'], ['choice', '-1'], ['choice', '0.5'], ['words', ''], ['words', ' '], ['words', 'x'.repeat(2001)], ['words', 'x'.repeat(60000)], ['draw', 'I win']]) {
    const q = ask(kind, 3, { draw: 'one' }), m = [M.seal(q, 0, answer(q)), M.seal(q, 1, answer(q)), raw(q, 2, text)], s = seals(m.map((x) => x.code)), v = M.look(q, s, keys(m.map((x, i) => M.keyCode(q, i, x.key, s)))); ok(fine ? v.state === 'open' : v.state === 'broken' && !v.answers && v.trouble[0].what === 'no answer', `sealed ${kind} "${text.slice(0, 9)}"`); }
}
{ /* questions that this page would not have made */
  const base = ask('words', 3), send = (o) => M.read(I.code('Q', Buffer.from(JSON.stringify({ ...base, ...o })))), p = ['Arun', 'Devi', 'Meera'], fine = M.read(M.questionCode(base)).questions.length === 1; ok(fine, 'a good question is taken');
  for (const [what, o] of Object.entries({ 'one name twice': { people: ['Arun', 'arun', 'Devi'] }, 'a name with a sign that does not show': { people: ['Arun', 'Arun\u200b', 'Devi'] }, 'a joiner in a name': { people: ['Arun', 'Arun\u200d', 'Devi'] }, 'a name that turns the writing around': { people: ['Arun\u202e', 'Devi', 'Meera'] }, 'the same choice twice': { people: p, kind: 'choice', options: ['yes', 'yes'] }, 'a unit that is no text': { kind: 'number', unit: { a: 1 } }, 'a draw of no kind': { kind: 'draw', draw: 'mine' }, 'earlier answers that are no numbers': { kind: 'number', before: ['a', null, {}] }, 'earlier choices that are not in the list': { kind: 'choice', options: ['a', 'b'], before: [0, 1, 2] }, 'too few earlier answers': { before: ['a', 'b'] }, 'saying back oneself': { before: ['a', 'b', 'c'], pairs: [0, 1, 2] }, 'saying back one twice': { before: ['a', 'b', 'c'], pairs: [1, 0, 0] }, 'pairs without answers': { pairs: [1, 2, 0] }, 'a round that is text': { round: 'x' }, 'something hidden': { hidden: 'only for you' }, 'no question': { ask: '' }, 'a question without end': { ask: 'x'.repeat(200000) }, 'nothing': { people: null } })) { const r = send(o); ok(!r.questions.length && r.broken === 1, 'refused: ' + what); }
  const later = send({ v: 3 }); ok(later.edition === 3 && !later.broken && !later.questions.length, 'a question of a later edition is known as that');
}

/* A dishonest one who knows everything public, against devices that do what the page does: seals again after reading, writes the keys of others
   again for other seals, sends privately, repeats old codes, puts rubbish in every name. Honest people copy the whole chat before they give their key,
   and after that often only one message, as the page tells them. */
{
  let shut = 0, open = 0, late = 0, differ = 0, false_ = 0, moves = 0; const RUNS = 160;
  for (let run = 0; run < RUNS; run++) {
    const n = 2 + rnd(3), X = rnd(n), q = M.question({ ask: 'x?', kind: pick(['words', 'draw']), draw: 'one', people: ['A', 'B', 'C', 'D'].slice(0, n) }), chat = [M.questionCode(q)], dev = q.people.map((_, i) => ({ q, me: i, seals: [], keys: [], fixed: null, priv: [], sent: false })), honest = dev.filter((d) => d.me !== X), own = [], born = new Map(), known = new Map(), results = new Set(); let now = 0, first = Infinity;
    const act = (d) => {
      if (!d.mine) { if (rnd(2)) M.take(d, [...d.priv, ...chat].join('\n')); d.mine = M.seal(q, d.me, 'said by ' + d.me); d.seals.push(d.mine.code); chat.push(d.mine.code); return; }
      if (!d.fixed || rnd(3) === 0) M.take(d, [...d.priv, ...chat].join('\n')); else M.take(d, pick([chat.at(-1), chat.at(-1), d.priv.at(-1) || '', pick(chat)])); const g = M.give(d); if (g && !d.sent) { d.sent = true; chat.push((rnd(2) ? g.all : g.own).join('\n')); first = Math.min(first, now); known.set(d.me, d.mine.key); }
      const v = M.stand(d); if (v.state === 'open') { results.add(JSON.stringify([v.answers, v.order, v.drawn])); if (born.get(v.seals[X].code) >= first) late++; if (q.kind === 'words' && honest.some((h) => v.answers[h.me] !== 'said by ' + h.me)) false_++; } else if (v.answers) false_++;
    };
    const cheat = () => {
      moves++; const parts = seals(chat).concat(own.flatMap((m) => m.parts)), of = (i) => parts.filter((s) => s.who === i), some = () => { const s = q.people.map((_, i) => (of(i).length ? pick(of(i)) : null)); return s.every(Boolean) ? s : null; }, tell = (t) => { if (rnd(3)) chat.push(t); else pick(dev).priv.push(t); };
      const make = () => { const s = M.seal(q, X, 'knowing ' + known.size); s.parts = seals(s.code); born.set(s.code, now); own.push(s); return s; }, all = (set) => q.people.map((_, i) => { const k = i === X ? own.find((m) => m.code === set[X].code)?.key : known.get(i); return k && M.keyCode(q, i, k, set); }).filter(Boolean), move = rnd(9), set = some();
      if (move < 2 || !own.length) tell(make().code); else if (move === 2) tell(pick(own).code); else if (move === 3) tell(pick(chat)); else if (!set) return;
      else if (move === 4) tell(M.keyCode(q, X, pick(own).key, set)); else if (move === 5) tell(all(set).join('\n')); else if (move === 7) tell(M.keyCode(q, rnd(n), crypto.randomBytes(16).toString('hex'), set));
      else { const s = move === 6 ? make() : pick(own); set[X] = s.parts[0]; tell([s.code, ...(move === 6 ? all(set) : [M.keyCode(q, X, s.key, set)])].join('\n')); }
    };
    for (now = 1; now < 40; now++) if (rnd(3) === 0) cheat(); else act(pick(honest)); const h = honest.find((d) => d.fixed); if (h && rnd(4)) { const T = M.stand(h).seals, m = own.find((s) => s.code === T[X].code); if (m) chat.push(M.keyCode(q, X, m.key, T)); } for (let i = 0; i < 2; i++) honest.forEach(act);
    if (results.size) open++; else shut++; if (results.size > 1) differ++;
  }
  ok(!late, 'an answer made after a key was known was shown: ' + late); ok(!differ, 'two honest people saw different results: ' + differ); ok(!false_, 'an honest answer was shown wrongly: ' + false_); ok(open > 5 && shut > 5, `the trial says something: ${open} opened, ${shut} stayed shut`);
  Object.assign(N, { attacked: RUNS, moves, attackedOpen: open, attackedShut: shut }); out.push(`${RUNS} moments with one dishonest person, ${moves} dishonest moves: ${open} opened with honest answers and the same for all, ${shut} stayed shut; no answer made after reading the others was ever shown`);
}

/* Codes as they come out of real chats. */
{
  const wrap = (t, n, nl) => t.replace(new RegExp(`.{${n}}(?=.)`, 'g'), (x) => x + nl), cutUp = (c, n) => wrap(c, n, '\u0000').split('\u0000');
  const STYLES = {
    'WhatsApp in the browser': (m) => m.map(([n, c], i) => `[19:4${i}, 23/12/2026] ${n}: ${c}`).join('\n'), 'WhatsApp on a phone': (m) => m.map(([n, c], i) => `[23/12, 7:4${i} pm] ${n}: ${c}`).join('\n'), 'WhatsApp, saved as a file': (m) => m.map(([n, c], i) => `\u200e[23.12.26, 19:4${i}:12] ${n}: \u200e${c}`).join('\r\n'),
    'Slack': (m) => m.map(([n, c], i) => `${n}\u00a0\u00a07:4${i} PM\n${c}\n`).join('\n'), 'the time glued behind': (m) => m.map(([n, c], i) => `${n}\n${c}19:4${i}`).join('\n'), 'the name glued in front': (m) => m.map(([n, c]) => n + c).join('\n'),
    'e-mail, 76 signs in a line': (m) => m.map(([n, c]) => `${n} wrote:\n${wrap(c, 76, '\n')}\n`).join('\n'), 'e-mail, quoted twice': (m) => m.map(([n, c]) => `> ${n} wrote:\n${cutUp(c, 72).map((l) => '> > ' + l).join('\n')}`).join('\n'), 'e-mail as raw text': (m) => m.map(([n, c]) => `${n}:\n${wrap(c, 75, '=\r\n')}`).join('\r\n'), 'a narrow window': (m) => m.map(([n, c]) => `${n}:\n    ${wrap(c, 40, '\n    ')}`).join('\n'),
    'signs that do not show': (m) => m.map(([n, c]) => `${n}: ${wrap(c, 30, '\u200b')}`).join('\n'), 'soft hyphens': (m) => m.map(([n, c]) => `${n}: ${wrap(c, 24, '\u00ad')}`).join('\n'), 'blanks inside': (m) => m.map(([n, c]) => `${n}: ${wrap(c, 50, ' ')}`).join('\n'),
    'SMS in parts': (m) => m.map(([n, c]) => { const p = cutUp(c, 140); return p.map((x, i) => `${n} 19:40\n(${i + 1}/${p.length}) ${x}`).join('\n'); }).join('\n'), 'a long message cut in two': (m) => m.map(([n, c]) => cutUp(c, 400).map((x, i) => `[19:4${i}, 23/12/2026] ${n}: ${x}`).join('\n')).join('\n'),
    'no line between codes': (m) => m.map((x) => x[1]).join(''), 'all on one line': (m) => m.map(([n, c]) => `${n}: ${c}`).join(' '), 'every code five times': (m) => [1, 2, 3, 4, 5].map((i) => (i % 2 ? m : m.slice().reverse()).map((x) => x[1]).join('\n')).join('\n'), 'quotation signs and stars': (m) => m.map(([n, c]) => `${n}: “*${c}*”`).join('\n'),
  };
  let read = 0; const styles = Object.entries(STYLES);
  for (let i = 0; i < 12; i++) {
    const n = pick([2, 3, 5]), q = ask('words', n), other = ask('number', n), said = q.people.map((_, j) => (j === 1 ? 'Because the roof is new. '.repeat(1 + rnd(40)) : say())), d = said.map((a, j) => device(q, j, a)), S = d.map((x) => x.mine.code); d.forEach((x) => M.take(x, S.join('\n')));
    const m = [M.questionCode(q), ...S, ...d.map((x) => M.give(x).key)].map((c, j) => [q.people[j % n], c]), foreign = [['Eve', M.questionCode(other)], ['Eve', M.seal(other, 0, 5).code]];
    for (const [what, f] of styles) { const r = M.read(f(i % 2 ? m : [...m.slice(0, 2), ...foreign, ...m.slice(2)])), v = M.look(r.questions.find((x) => x.id === q.id) || q, r.seals, r.keys); ok(r.questions.some((x) => x.id === q.id) && v.state === 'open' && v.answers.every((a, j) => a === said[j].trim()) && !r.broken, 'out of a chat: ' + what); read++; }
  }
  const c = M.seal(ask('words', 2), 0, 'x').code; for (const [t, b] of [[c.slice(0, 90) + '… Read more\n[19:41] Arun: hello', 1], [c.slice(0, -1), 1], ['hello momentS there', 0], ['the momentS of ' + 'life '.repeat(3), 0], ['', 0]]) { const r = M.read(t); ok(r.broken === b && !r.seals.length, 'cut off: ' + t.slice(0, 20)); }
  const t0 = Date.now(), big = M.read('momentSzzzz' + 'a1 '.repeat(200000) + '\n' + ('momentS' + 'b'.repeat(30) + ' ').repeat(3000)); ok(!big.seals.length && Date.now() - t0 < 20000, 'a very long text of rubbish holds nothing up');
  Object.assign(N, { styles: styles.length, chats: read }); out.push(`${read} chats in ${styles.length} forms (WhatsApp, Slack, e-mail, SMS and others as they are copied): every code found, also with another moment in between`);
}

/* Chance: even, whoever comes last. The others' keys are fixed; only the last person's key changes. */
const even = (counts, n) => { const each = n / counts.length, chi = counts.reduce((s, c) => s + (c - each) ** 2 / each, 0), d = counts.length - 1; return Math.abs(chi - d) / Math.sqrt(2 * d); };
{
  const q = ask('draw', 5, { draw: 'one', options: [] }), mark = I.markOf(q), fixed = Array.from({ length: 4 }, () => bytes(16)), n = 60000, who = new Array(5).fill(0), first = new Array(5).fill(0), pairs = new Array(20).fill(0), orders = new Map(); let selfs = 0, circles = 0;
  for (let i = 0; i < n; i++) {
    const luck = I.chanceFrom(mark, [...fixed, bytes(16)]); who[I.draw(q, luck).one]++; const shown = luck('order').order(4).join(''); orders.set(shown, (orders.get(shown) || 0) + 1);
    first[I.draw({ ...q, draw: 'order' }, luck).order[0]]++; const to = I.draw({ ...q, draw: 'gift' }, luck).to; to.forEach((t, p) => { if (t === p) selfs++; else pairs[p * 4 + (t > p ? t - 1 : t)]++; });
    let at = 0, steps = 0; do { at = to[at]; steps++; } while (at && steps < 9); if (steps === 5) circles++;
  }
  const z = [even(who, n), even(first, n), even(pairs, 5 * n), even([...orders.values()], n)]; ok(z.every((x) => x < 5) && orders.size === 24, 'chance is even: ' + z.map((x) => x.toFixed(1))); ok(!selfs && circles === n, 'one circle, no one gives to themselves');
  N.draws = n; N.even = z.map((x) => +x.toFixed(1)); out.push(`60,000 draws with four of five keys fixed: who is drawn, who comes first, who gives to whom, and all 24 orders in which four answers can be shown: all even (${z.map((x) => x.toFixed(1)).join(', ')} standard deviations)`);
}

/* Numbers as people write them, in six ways of writing. Either the reading is right, or it asks. */
{
  let asked = 0, right = 0; const say = [new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 }), new Intl.NumberFormat('de-DE', { maximumFractionDigits: 6 }), new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 }), new Intl.NumberFormat('de-CH', { maximumFractionDigits: 6 }), new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 }), new Intl.NumberFormat('hi-IN-u-nu-deva', { maximumFractionDigits: 6 }), new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 6 })];
  for (let i = 0; i < 6000; i++) { const x = (rnd(2) ? 1 : -1) * (rnd(10 ** (1 + rnd(9))) / 10 ** rnd(5)), t = pick(say).format(x), r = I.readings(t).map(Number); if (r.length === 1 ? r[0] === x + 0 : r.length === 2 && r.includes(x) && /^[^\p{Nd}]*\p{Nd}{1,3}[^\p{Nd}]\p{Nd}{3}$/u.test(t)) right++; else bad.push(`${t} was read as ${r}, not ${x}`); if (r.length === 2) asked++; }
  ok(right === 6000, 'numbers as they are written elsewhere'); const e = throws(() => M.meant(ask('number', 2), '1,200')); ok(e && e.ways.join() === '1200,1.2', '1,200 is never taken for 1.2 without asking');
  for (const [t, x] of [['3,5', '3.5'], [' 1 200 ', '1200'], ['.5', '0.5'], ['5.', '5'], ['+5', '5'], ['\u22125', '-5'], ['1.200,50', '1200.5'], ['1,00,000', '100000'], ['५', '5'], ['0.0000001', '0.0000001'], ['999999999999999', '999999999999999'], ['-0', '0'], [3.141, '3.141'], [1e-7, '0.0000001']]) ok(M.meant(ask('number', 2), t) === x && I.opened({ kind: 'number' }, x) === Number(x), 'number ' + t);
  for (const t of ['many', '5 days', '5 6', '1/2', '23.12.2026', '1.2.3', '', '-', '.', '1e3', '1234567890123456', NaN, Infinity, 1e15]) ok(throws(() => M.meant(ask('number', 2), t)), 'no number: ' + t); N.numbers = 6000; N.numbersAsked = asked; out.push(`6,000 numbers in seven ways of writing: all read rightly; for ${asked} that can be read in two ways it asks`);
}
for (const [f, what] of [[() => M.question({ ask: '', people: ['a', 'b'] }), 'no question'], [() => M.question({ ask: 'x', people: ['a'] }), 'one person'], [() => M.question({ ask: 'x', people: Array.from({ length: 41 }, (_, i) => 'p' + i) }), '41 people'], [() => M.question({ ask: 'x', people: ['Ann', 'ann'] }), 'one name twice'], [() => M.question({ ask: 'x', kind: 'choice', people: ['a', 'b'], options: ['y', 'y'] }), 'one thing to choose'], [() => M.seal(ask('words', 2), 0, '  '), 'nothing written'], [() => M.seal(ask('choice', 2), 0, 7), 'no such choice'], [() => M.seal(ask('words', 2), 5, 'x'), 'no such person']]) ok(throws(f), 'refuses: ' + what);

/* What is said of numbers, each sentence counted again in a plain and slow way: whole and broken numbers, below zero, years, very large ones, all equal, two people. */
{
  let sentences = 0; const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), num = '(-?[\\d.]+)', span = (v) => Math.max(...v) - Math.min(...v), mid = (v) => { const s = v.slice().sort((a, b) => a - b); return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2; }, off = (v) => v.reduce((s, x) => s + Math.abs(x - mid(v)), 0);
  const groups = (v) => v.length >= 4 && v.some((a) => v.some((b) => b >= a && 3 * (b - a) <= span(v) * (1 + 1e-9) && span(v) > 0 && v.filter((x) => x >= a && x <= b).length >= (2 * v.length) / 3));
  const makers = [() => 10 + rnd(4), () => (rnd(3) ? 10 + rnd(4) : rnd(60)), () => rnd(100) - 50, () => 2020 + rnd(60), () => 999999999999000 + rnd(999), () => rnd(1000) / 1000, () => 5, () => rnd(3) * 1000000];
  for (let i = 0; i < 6000; i++) {
    const n = 2 + rnd(9), make = pick(makers), v = Array.from({ length: n }, make), before = rnd(2) ? Array.from({ length: n }, rnd(4) ? make : (_, j) => v[j]) : null, q = { people: NAMES.slice(0, n), before }, says = M.tell(q, v), text = says.join(' '); sentences += says.length;
    const all = new RegExp(`^(All|Both) said ${num}\\.`).exec(text), range = new RegExp(`^From ${num} to ${num}\\. The middle is ${num}\\.`).exec(text); ok(all ? v.every((x) => near(x, +all[2])) && (all[1] === 'Both') === (n === 2) : range && +range[1] === Math.min(...v) && +range[2] === Math.max(...v) && near(+range[3], mid(v)), 'from, to, middle: ' + v + ' ' + text);
    const g = new RegExp(`(\\d+) of (\\d+) (?:lie between ${num} and ${num}|said ${num})\\.`).exec(text), a = g && +(g[3] ?? g[5]), b = g && +(g[4] ?? g[5]); ok(!!g === groups(v), 'whether they gather: ' + v + ' ' + text);
    if (g) {
      const inside = v.filter((x) => x >= a && x <= b).sort((x, y) => x - y), gap = Math.max(0, ...inside.slice(1).map((x, j) => x - inside[j])), apart = /([^.]*) stands? apart/.exec(text), named = q.people.filter((p) => apart && apart[1].split(/, | and /).map((x) => x.trim()).includes(p));
      ok(inside.length === +g[1] && +g[2] === n && inside.length >= (2 * n) / 3 && 3 * (b - a) <= span(v) * (1 + 1e-9), 'who gathers: ' + v); ok(named.join() === q.people.filter((_, j) => a - v[j] > gap || v[j] - b > gap).join(), 'who stands apart: ' + v + ' ' + text);
    }
    if (/do not gather/.test(text)) ok(!groups(v) && Math.min(...v) >= 0 && span(v) > mid(v), 'that they do not gather: ' + v); ok(!/close together/.test(text), 'nothing is called close that the page cannot know');
    if (before) { const same = v.every((x, j) => x === before[j]); ok(/No one has changed/.test(text) === same, 'no one has changed'); if (/come closer/.test(text)) ok(span(v) < span(before) && off(v) < off(before), 'closer: ' + before + ' to ' + v); if (/moved further/.test(text)) ok(span(v) > span(before) && off(v) > off(before), 'further'); if (!same && span(v) < span(before) && off(v) < off(before) * .999) ok(/come closer/.test(text), 'closer is said'); }
    const c = pick([-3000, 7, 2026]), s = M.together(v.map((x) => x + c)).gather, t = M.together(v).gather; if (Math.abs(v[0]) < 1e6 && v.every(Number.isInteger)) ok(JSON.stringify(s && [s.who, s.apart]) === JSON.stringify(t && [t.who, t.apart]), 'it does not matter where zero is: ' + v);
  }
  const years = M.tell({ people: NAMES }, [2030, 2045, 2050, 2070]).join(' '); ok(years === 'From 2030 to 2070. The middle is 2047.5.', 'years: ' + years); ok(!/apart/.test(M.tell({ people: NAMES }, [0, 1, 1, 1, 3.5, 4.5, 12]).join(' ').replace('Yuki stands apart', '')), 'one step beyond the group is not apart'); N.sentences = sentences; out.push(`${sentences.toLocaleString('en')} sentences about numbers, each counted again in a plain way: all true`);
}

/* What follows from a moment is the same for everyone, and nothing of an answer is lost on the way. */
for (let i = 0; i < 60; i++) {
  const { q, d, chat, seen } = three(pick(['words', 'number', 'choice'])); seen(); chat.push(...d.map((x) => M.give(x).key)); seen(); const v = d.map((x) => M.stand(x)), each = (f) => new Set(v.map((m) => JSON.stringify(f(m)))).size === 1, again = M.next.again(q, v[0]), back = M.next.back(q, v[0]);
  ok(each((m) => M.next.again(q, m)) && each((m) => M.next.back(q, m)) && JSON.stringify(M.next.back(q, v[0])) === JSON.stringify(back), 'everyone who takes the same step has the same question, at any time'); ok(again.round === 2 && JSON.stringify(again.before) === JSON.stringify(v[0].answers) && new Set([again.id, back.id, q.id]).size === 3, 'once more, seeing what was');
  ok(back.pairs.every((p, j) => p !== j) && new Set(back.pairs).size === 3 && JSON.stringify(M.read(M.questionCode(back)).questions[0]) === JSON.stringify(back) && M.good(again), 'each says back another');
  const e = again.people.map((_, i) => device(again, i, answer(again))), S = e.map((x) => x.mine.code).join('\n'); e.forEach((x) => M.take(x, S)); const K = e.map((x) => M.give(x).key).join('\n'); e.forEach((x) => M.take(x, K)); const w = e.map((x) => M.stand(x)), third = w.map((m) => M.next.again(again, m)); ok(third.every((x) => x.round === 3 && x.id === third[0].id && x.id !== again.id && JSON.stringify(x.before) === JSON.stringify(w[0].answers)), 'and a third time, the same for all');
}
{ const long = 'It is a long story. '.repeat(90) + 'And this is the end.', q = ask('words', 3), d = [long, 'no', 'yes\nand no'].map((a, i) => device(q, i, a)), S = d.map((x) => x.mine.code).join('\n'); d.forEach((x) => M.take(x, S)); const K = d.map((x) => M.give(x).key).join('\n'); d.forEach((x) => M.take(x, K)); const v = M.stand(d[0]), c = M.next.choose(q, v, 'Which one?'); ok(c.options.length === 3 && c.options.includes(long) && c.options.includes('yes and no') && M.good(c), 'choose among them, and none is cut'); }
{ /* a table where some have gone */
  for (let i = 0; i < 40; i++) { const q = ask(pick(['words', 'number', 'choice']), 6, {}), t = { q, seals: [], keys: [], held: [] }, said = []; for (const j of shuffle([0, 1, 2, 3, 4, 5]).slice(0, 2 + rnd(4))) { said[j] = answer(q); const s = M.seal(q, j, said[j]); t.seals.push(s.code); t.held[j] = s.key; } const here = [0, 1, 2, 3, 4, 5].filter((j) => said[j] !== undefined), w = M.without(t), s = M.stand({ ...w, keys: [] }), K = w.q.people.map((_, j) => M.keyCode(w.q, j, w.held[j], s.seals)), v = M.stand({ ...w, keys: K }); ok(v.state === 'open' && w.q.id !== q.id && w.q.people.join() === here.map((j) => q.people[j]).join() && v.answers.every((a, j) => M.meant(q, a) === M.meant(q, said[here[j]])), 'going on without those who are gone: nobody writes twice'); } }
{ /* forty people with all they may write, in another writing */
  const q = M.question({ ask: 'क्या करें?', people: Array.from({ length: 40 }, (_, i) => 'व्यक्ति ' + i) }), a = q.people.map((_, i) => ('हम सब मिलकर तय करेंगे। '.repeat(100).slice(0, 1990) + i).trim()), d = a.map((x, i) => device(q, i, x)), S = d.map((x) => x.mine.code).join('\n'); M.take(d[0], S); M.give(d[0]); const s = M.stand(d[0]).seals; M.take(d[0], d.map((x, i) => M.keyCode(q, i, x.mine.key, s)).join('\n')); const v = M.stand(d[0]), nq = M.next.again(q, v); ok(v.state === 'open' && v.answers.every((x, i) => x === a[i]), 'forty long answers'); ok(M.read(M.questionCode(nq)).questions[0].before[39] === a[39], 'and all of them in the next question'); N.longest = M.questionCode(nq).length; }

out.forEach((o) => console.log(o)); N.checks = good;
console.log(bad.length ? `\n${bad.length} FAILED, for example: ${[...new Set(bad)].slice(0, 6).join('; ')}` : `\n${good.toLocaleString('en')} checks, all held`); process.exitCode = bad.length ? 1 : 0;
if (!bad.length) { const dir = path.join(__dirname, '..', 'results'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'test.json'), JSON.stringify(N, null, 1) + '\n'); }
