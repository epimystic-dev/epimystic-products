/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * What Sustain says. sustain.js counts; here it is put into plain sentences, and page.js only shows them. The sentences stand
 * apart from the page so that tests/test.js can hold every one of them against a second count.
 *
 *   says(m)          everything that follows from the lines: [{ title, lines }]
 *   ended(m, gone)   what would happen if these parts ended: { title, lines }
 *
 * A line is a text, { list: [text, ...] }, { times: [[when, what], ...] } or { ways: [{ way: [[name, verb], ...], end }] }.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./sustain.js')); else root.Words = make(root.Sustain);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';

  /* ---- small words ---------------------------------------------------------------------------- */

  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], number = (n) => NUM[n] || String(n), count = (n, one, more) => number(n) + ' ' + (n === 1 ? one : more || one + 's');
  const join = (names, last = 'and') => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' ' + last + ' ' + names.at(-1)), cap = (s) => s.replace(/^(\u201c?)(.)/u, (_, q, c) => q + c.toUpperCase());

  /* A length of time in words, never rounded, because a rounded one would be another than the person wrote: 14 -> two weeks,
     44 -> 44 days, 242 -> eight months and two days, 540 -> 18 months. A month has 30 days here and a year 365. */
  function span(d) {
    const all = Math.round(d * 1440), day = Math.floor(all / 1440), h = Math.floor(all / 60) % 24, min = all % 60, words = (...x) => x.filter(([n]) => n).map(([n, unit]) => count(n, unit)), rest = words([h, 'hour'], [min, 'minute']);
    if (!day) return join(rest) || 'no time'; if (day === 1 && h) return join(words([24 + h, 'hour'], [min, 'minute'])); if (day % 7 === 0 && day <= 56) return join([count(day / 7, 'week'), ...rest]); if (day <= 120 && day % 30) return join([count(day, 'day'), ...rest]);
    const long = words([Math.floor(day / 365), 'year'], [Math.floor((day % 365) / 30), 'month'], [(day % 365) % 30, 'day']), months = words([Math.floor(day / 30), 'month'], [day % 30, 'day']); return join([...(months.length < long.length ? months : long), ...rest]);
  }
  const time = (d) => (d <= 0 ? 'at once' : 'after ' + span(d));

  /* One or several? The person has shown it: they wrote "gas needs" or "algae need". Only where they did not, the name is asked. */
  const SEVERAL = /(?:^|\s)(?:people|children|(?:\w*wo|fisher|fire|police|sales|crafts|trades)?men|police|cattle|teeth|feet|mice|geese|algae|larvae|bacteria)$/i, SINGLE = /(?:ss|us|is|ics|(?:^|\s)(?:news|gas|lens|bias|atlas|canvas|chaos|christmas|series|corps|\w+'s))$/i;
  const several = (m, i) => { const p = m.parts[i]; return p.me ? false : p.many ?? (SEVERAL.test(p.name) || (/s$/i.test(p.name) && !SINGLE.test(p.name))); };
  /* The page speaks to whoever wrote the lines. "me" is what they do here, not they themselves. */
  function name(m, i) {
    const p = m.parts[i]; if (p.me) return m.parts.some((q, j) => q.me && j !== i) && /^(?:we|us|ours)/i.test(p.name) ? 'your shared work' : 'your work';
    const s = p.name.replace(/^my /i, 'your '); return /,| and | or /i.test(s) || /^(?:you|he|she|him|her)$/i.test(s) ? `\u201c${s}\u201d` : s;
  }
  /* a list of names; a very long one ends in how many there are besides */
  const names = (m, ids, last, most = 16) => (ids.length <= most ? join(ids.map((i) => name(m, i)), last) : ids.slice(0, most - 1).map((i) => name(m, i)).join(', ') + ` ${last || 'and'} ${last === 'or' ? 'one of ' : ''}${number(ids.length - most + 1)} others`);
  /* How the rest of a sentence agrees with a name. A single one is named again and never called "it": it may be a person. */
  const agree = (m) => { const more = (ids) => ids.length > 1 || several(m, ids[0]); return { v: (ids, one, many) => (more(ids) ? many : one), it: (ids) => (more(ids) ? 'them' : name(m, ids[0])), they: (ids) => (more(ids) ? 'they' : name(m, ids[0])) }; };

  /* ---- what follows from the lines --------------------------------------------------------------- */

  function says(m) {
    const out = [], add = (title, ...lines) => { lines = lines.flat(2).filter(Boolean); if (lines.length) out.push({ title, lines }); }; if (!m.parts.length) return out;
    const { v, it, they } = agree(m), N = (ids, last, most) => names(m, ids, last, most), n = (i) => name(m, i), all = m.parts.map((_, i) => i);
    const h = S.holds(m), st = S.states(m), keys = S.keystones(m), of = (s) => all.filter((i) => st[i] === s && !m.parts[i].whole), lit = of('lit'), starts = of('starts'), outside = of('outside'), falls = of('falls'), open = of('open');
    const full = lit.length + starts.length, bad = falls.length + open.length > 0, ALL = bad ? 'everything that holds and does not come from outside' : 'everything that does not come from outside';
    /* "bread and wage would end, the last after two weeks", "17 other parts would end at once" */
    const lost = (k, part) => { const end = S.fall(m, [k.i]).ended.filter((e) => k.falls.includes(e.i)).map((e) => e.at), same = end[0] === end.at(-1), rest = full - (part ? 1 : 0); return `${k.falls.length === rest && rest > 1 ? ALL : k.falls.length <= 5 ? N(k.falls) : count(k.falls.length, 'other part')} would end${same ? '' : ', the last'} ${time(end.at(-1))}`; };

    if (lit.length) {
      const sp = S.sparks(m), run = bad ? (lit.length === 1 ? n(lit[0]) + v(lit, ' runs', ' run') : 'they all run') : 'everything runs', one = sp.sets.map((s) => s[0]), group = sp.size === 2 ? 'pairs' : 'groups';
      const how = sp.size === 1 ? [`It is enough to carry ${one.length === 1 ? n(one[0]) : lit.length > 3 && one.length === lit.length && one.every((i) => lit.includes(i)) ? 'any one of them' : `one of these`} once${one.length === 1 || (lit.length > 3 && one.length === lit.length && one.every((i) => lit.includes(i))) ? '' : ': ' + N(one, 'or')}. Then ${run}, and nothing has to be carried again.`]
        : !sp.exact ? [`One is not enough. It is enough to carry these ${number(sp.size)} at the same time, once: ${N(sp.sets[0], 'and', 99)}. Perhaps fewer would do. There are too many ways to try them all.`]
          : sp.sets.length === 1 && sp.more === false ? [`One is not enough. At least ${number(sp.size)} have to be carried at the same time, once: ${N(sp.sets[0])}. Then ${run}, and nothing has to be carried again.`]
            : [`One is not enough. At least ${number(sp.size)} have to be carried at the same time, once. Each of these ${group} is enough:`, { list: sp.sets.map((s) => N(s)) }, `${sp.more ? `There are more such ${group}. ` : sp.more === null ? `There may be more such ${group}. ` : ''}Then ${run}, and nothing has to be carried again.`];
      add('What must be lit once', `${cap(N(lit))} ${v(lit, 'holds', 'hold')} as long as everything runs, but cannot start ${v(lit, 'alone', 'by themselves')}.`, how);
    }

    const rings = S.loops(m), more = (l) => { const k = l.parts.length - l.ring.length; return k ? ` ${cap(count(k, 'more part'))} ${k === 1 ? 'is' : 'are'} bound into it.` : ''; };
    if (rings.length) add('What carries itself', { ways: rings.slice(0, 6).map((l) => (l.ring.length === 1 ? { way: [], end: `${cap(n(l.ring[0]))} ${v(l.ring, 'carries itself', 'carry themselves')}.${more(l)}` } : { way: l.ring.map((i) => [n(i), v([i], 'carries', 'carry')]), end: n(l.ring[0]) + '.' + more(l) })) }, rings.length > 6 && `There are ${number(rings.length - 6)} more such rings.`);

    const given = outside.filter((i) => m.parts[i].given), come = outside.filter((i) => !m.parts[i].given), fed = [];
    if (come.length) fed.push(`${cap(N(come))} ${v(come, 'comes', 'come')} from outside.`); else if (h.some(Boolean)) fed.push(`You have named nothing that comes from outside${given.length ? ' but your own work' : ''}. That is rare. Is it so?`);
    if (given.length) fed.push(`${cap(N(given))} ${v(given, 'is', 'are')} taken as always there, because no line says what ${v(given, 'it needs', 'they need')}.`);
    if (outside.length) {
      const k = keys.filter((x) => st[x.i] === 'outside' && x.falls.length), top = k.filter((x) => x.falls.length === k[0].falls.length), ids = top.map((x) => x.i), same = (f) => top.every((x) => f(x) === f(top[0]));
      if (!top.length) fed.push(`Nothing that holds here depends on ${outside.length === 1 ? it(outside) : 'one of them alone'}.`);
      else if (top.length === 1) fed.push(`${outside.length === 1 ? 'Without' : `Most depends on ${n(ids[0])}: without`} ${it(ids)} ${lost(top[0])}.`);
      else fed.push(`Most depends on ${N(ids)}, on ${ids.length === 2 ? 'one as much as on the other' : 'each as much as on the others'}. If only one of them ended, ${top[0].falls.length === full && full > 1 ? ALL : same((x) => String(x.falls)) && top[0].falls.length <= 5 ? N(top[0].falls) : count(top[0].falls.length, 'other part')} would end.`);
    }
    add('What has to be fed', fed);

    if (starts.length) { const still = starts.filter((i) => !m.parts[i].needs.length), form = starts.filter((i) => m.parts[i].needs.length); add('What starts by itself', form.length && `${cap(N(form))} ${v(form, 'forms', 'form')} step by step from ${still.length || !outside.length ? 'what is there already' : join([come.length && 'what comes from outside', given.length && N(given)].filter(Boolean))}.`, still.length && `${cap(N(still))} ${v(still, 'needs', 'need')} nothing, and ${v(still, 'is', 'are')} simply there.`); }

    if (bad) {
      const help = S.missing(m).filter((x) => x.lets.length), best = help.filter((x) => x.lets.length === help[0].lets.length).slice(0, 3);
      add('What cannot hold', open.length && `No one has said what ${N(open)} ${v(open, 'needs', 'need')}, or that ${they(open)} ${v(open, 'comes', 'come')} from outside. Until then nothing can rest on ${it(open)}.`,
        falls.length && `${cap(N(falls))} cannot hold. Something needed is missing. ${best.length ? best.map((x) => `If ${n(x.i)} were there, ${N(x.lets)} would hold.`).join(' ') : 'No single support would change that.'}`);
    }

    const top = keys.filter((x) => x.falls.length && st[x.i] !== 'outside'), every = top.filter((x) => x.falls.length === full - 1), some = top.filter((x) => x.falls.length < full - 1), three = some.slice(0, 3), tie = some.slice(3).filter((x) => x.falls.length === three[2].falls.length).length;
    add('What carries most', every.length > 1 ? `${every.length === full ? 'Every single part carries' : cap(N(every.map((x) => x.i))) + ' each carry'} all the others: if ${every.length === full ? 'any one' : 'one of them'} ended, ${ALL} would end too.` : every.length === 1 && full > 2 ? `${cap(n(every[0].i))} ${v([every[0].i], 'carries', 'carry')} all the others. Without ${it([every[0].i])} ${lost(every[0], true)}.` : '',
      (three.length || (every.length === 1 && full === 2)) && { list: (three.length ? three : every).map((x) => `If ${n(x.i)} ended, ${lost(x, true)}.`) }, tie && `${cap(count(tie, 'other part'))} ${tie === 1 ? 'carries' : 'carry'} as much as ${three[0].falls.length === three[2].falls.length ? 'each' : 'the last'} of these.`);

    for (const w of m.wholes) {
      const o = S.whole(m, w), a = o.leads.map((x) => x.i), b = keys.filter((x) => x.falls.length === keys[0].falls.length).map((x) => x.i), equal = (ids) => (ids.length > 1 ? ' equally' : '');
      add(cap(w.name), o.holds ? `It holds${o.takes.length ? `, fed by the rest with ${N(o.takes)}` : ' without anything from the rest'}${o.gives.length ? `, and gives ${N(o.gives)} to it` : ''}.` : `It cannot hold, because ${o.lacks.length ? N(o.lacks) + ' cannot' : 'something it needs is missing'}.`,
        o.holds && !o.apart && 'Cut off from the rest, with only what comes from outside, it would not hold.', a.length && `Within it ${N(a)} ${v(a, 'leads', 'lead')}${equal(a)}${String(a) === String(b) ? ', and in the whole as well' : `; in the whole ${N(b)} ${v(b, 'does', 'do')}`}.`);
    }

    add('Held against the world', m.seen.map((s) => {
      const a = S.against(m, s), W = N(a.what), bits = [], hidden = (ids) => `Something carries ${it(ids)} that you have not written down.`;
      if (a.base.length) return `You saw what followed when ${W} ended. By your lines ${N(a.base)} ${v(a.base, 'does', 'do')} not hold in the first place, so they cannot tell what should have followed.`;
      if (a.support.length) bits.push(`${cap(N(a.support))} stayed when ${W} ended. By your lines ${they(a.support)} should have gone at once. ${hidden(a.support)}`);
      for (const t of [...new Set(a.later.map((x) => x.at))]) { const ids = a.later.filter((x) => x.at === t).map((x) => x.i); bits.push(`${cap(N(ids))} stayed when ${W} ended. By your lines ${they(ids)} would have gone ${time(t)}. If you watched for longer than that, something carries ${it(ids)} that you have not written down.`); }
      if (a.never.length) bits.push(`${cap(N(a.never))} stayed when ${W} ended. By your lines ${they(a.never)} cannot hold at all. ${hidden(a.never)}`);
      if (a.need.length) bits.push(`${cap(N(a.need))} ended with ${W}. By your lines ${they(a.need)} should have stayed. There is a need you have not written down.`);
      const no = a.unsaid.filter((i) => st[i] === 'open'), not = a.unsaid.filter((i) => st[i] !== 'open');
      if (no.length) bits.push(`${cap(N(no))} ended with ${W}, and no one has said what ${they(no)} ${v(no, 'needs', 'need')}. Perhaps you should write: ${N(no)} ${v(no, 'needs', 'need')} ${W}.`);
      if (not.length) bits.push(`${cap(N(not))} ended with ${W}. By your lines ${they(not)} could not hold before that either.`);
      return bits.join(' ') || `What you saw when ${W} ended is what your lines say.`;
    }));

    const mine = all.filter((i) => m.parts[i].me && !m.parts[i].whole); if (!mine.length) add('And you?', 'No line says \u201cI\u201d or \u201cme\u201d. Whoever describes a thing easily leaves out their own work. Does anything here need you?'); else add('And you?', mine.map((i) => you(m, i, h)));
    return out;
  }

  /* What still needs whoever writes? This is what a handover asks. */
  function you(m, i, h) {
    const W = name(m, i), N = (ids) => names(m, ids), { v } = agree(m); if (!h[i]) return `By your lines ${W} cannot hold. Something needed is missing.`;
    const f = S.fall(m, [i]), rest = f.ended.filter((e) => e.i !== i && !m.parts[e.i].whole), stay = new Set(f.stays), need = m.parts.map((_, j) => j).filter((j) => h[j] && j !== i && !m.parts[j].whole && !m.parts[j].outside && m.parts[j].needs.some((g) => g.includes(i)));
    const others = (j) => m.parts[j].needs.filter((g) => g.includes(i)).map((g) => g.filter((x) => x !== i && h[x])), alone = need.filter((j) => others(j).some((g) => !g.length)), weak = (j) => m.parts[j].needs.filter((g) => g.includes(i) && !g.some((x) => x !== i && h[x])).flat().filter((x) => x !== i), bare = alone.filter((j) => m.parts[j].needs.some((g) => g.length === 1 && g[0] === i)), named = alone.filter((j) => !bare.includes(j)), trap = need.filter((j) => !alone.includes(j) && others(j).some((g) => !g.some((x) => stay.has(x)))), on = need.filter((j) => stay.has(j)), back = S.returns(m, [i])[0];
    const by = new Map(); for (const j of on) { const who = names(m, [...new Set(others(j).flat().filter((x) => stay.has(x)))], 'or'); by.set(who, [...(by.get(who) || []), j]); } const go = [...by].map(([who, js]) => `${cap(N(js))} would go on with ${who}.`);
    if (!rest.length) return [`By your lines nothing would end without ${W}.`, ...go, 'You can hand it over.'].join(' ');
    const first = rest[0].at, last = rest.at(-1).at;
    return [bare.length && `${cap(N(bare))} ${v(bare, 'needs', 'need')} ${W}, and nothing is named that could take its place.`, ...named.slice(0, 3).map((j) => { const g = [...new Set(weak(j))]; return `${cap(name(m, j))} could turn to ${names(m, g, 'or')}, but by your lines ${v(g, name(m, g[0]) + ' does', 'they do')} not hold.`; }),
      ...trap.slice(0, 3).map((j) => { const g = others(j).find((x) => !x.some((y) => stay.has(y))); return `${cap(name(m, j))} could turn to ${names(m, g, 'or')}, but ${v(g, name(m, g[0]), 'they')} would end with ${W} as well.`; }),
      `If ${W} ended, ${rest.length <= 8 ? N(rest.map((e) => e.i)) : count(rest.length, 'other part')} would end${first === last ? ' ' + time(last) : `, the first ${time(first)} and the last ${time(last)}`}.`, go.join(' '),
      !back.lost.length && back.until < Infinity && `If you were away for less than ${span(back.until)}, everything would stand again without help when you came back.`, bare.length && `To hand it over, name ${bare.length > 1 ? 'for each of them ' : ''}who or what could do it instead. For example in two lines:`, bare.length && { list: [`${m.parts[bare[0]].name} ${v([bare[0]], 'needs', 'need')} ${m.parts[i].name.replace(/^(?:i|myself)$/i, 'me').replace(/^we$/i, 'us')} or Anna`, 'Anna comes from outside'] }].filter(Boolean);
  }

  /* ---- if it ended ---------------------------------------------------------------------------------- */

  function ended(m, gone) {
    const { v, it, they } = agree(m), N = (ids, last) => names(m, ids, last), h = S.holds(m), not = gone.filter((i) => !h[i]);
    if (not.length) { const i = not[0], open = !m.parts[i].needs; return { title: cap(name(m, i)), lines: [open ? `No one has said what ${name(m, i)} ${v([i], 'needs', 'need')}, or that ${they([i])} ${v([i], 'comes', 'come')} from outside. So nothing can rest on ${it([i])}, and nothing can end with ${it([i])}.` : `By your lines ${name(m, i)} ${v([i], 'does', 'do')} not hold, so nothing can end with ${it([i])}. Something needed is missing.`] }; }
    const W = N(gone), f = S.fall(m, gone), rest = f.ended.filter((e) => !gone.includes(e.i)), lines = [];
    if (rest.length) lines.push('This would end too:', { times: [...new Set(rest.map((e) => e.at))].map((t) => [time(t), names(m, rest.filter((e) => e.at === t).map((e) => e.i), 'and', 99)]) }); else lines.push('Nothing else would end.');
    lines.push(!f.stays.length ? 'Nothing would stay.' : f.stays.length > 12 ? `The other ${f.stays.length} would stay.` : `${cap(N(f.stays))} would stay.`);
    /* when they come back matters: what is still there at that moment helps the rest up again */
    const back = S.returns(m, gone), said = ({ lost }) => {
      const again = lost.filter((i) => !gone.includes(i)), own = lost.filter((i) => gone.includes(i)), up = rest.map((e) => e.i).filter((i) => !lost.includes(i)), few = (ids, other) => (ids.length <= 8 ? N(ids) : other ? count(ids.length, 'other part') : 'everything that ended with ' + W); if (!lost.length) return 'everything would stand again without help.';
      return [up.length && `${few(up, true)} would come back without help.`, again.length && `${few(again, up.length)} would have to be lit again.`, own.length && `${again.length ? `without ${again.length > 8 && !up.length ? 'that' : it(again)} ` : ''}${N(own)} would end again.`].filter(Boolean).map((x, k) => (k ? cap(x) : x)).join(' ');
    };
    if (back.length > 1) lines.push(`And if ${W} came back?`, { times: back.map((w) => [w.until < Infinity ? 'within ' + span(w.until) : 'later', said(w)]) }); else if (rest.length || back[0].lost.length) lines.push(`And if ${W} came back? However ${back[0].lost.length ? 'soon' : 'late'}, ${said(back[0])}`);
    return { title: `If ${W} ended`, lines };
  }

  /* everything as one text, for the tests and for whoever wants to read it without a page */
  const plain = (lines) => lines.map((l) => (typeof l === 'string' ? l : (l.list || l.times?.map((t) => t.join(': ')) || l.ways.map((w) => [...w.way.flat(), w.end].join(' '))).join('\n'))).join('\n');

  return { says, ended, span, time, name, several, plain };
});
