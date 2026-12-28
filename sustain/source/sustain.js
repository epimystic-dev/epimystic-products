/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Sustain: what holds itself, what has to be fed, and what must be lit once.
 *
 * A thing is described in plain lines: what needs what, what comes from outside, how long each part lasts without its
 * support. From that alone it follows
 *
 *   what can start      from what comes in from outside, step by step
 *   what can hold       once everything is running, because the parts support one another
 *   what must be lit    it can hold and cannot start: someone has to carry it once, and then never again
 *   what cannot hold    and which missing support would change that
 *   what would fall     if a part ended, in which order and after how long, and what would come back by itself if it returned
 *
 * Nothing here is weighed or guessed. A part holds when each of its needs is met by at least one part that holds. The rest
 * is counting, and tests/test.js counts it a second time in the slowest and plainest way. words.js puts it into sentences.
 *
 * Nothing is imported. DESIGN.md tells what stands behind it.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Sustain = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---- reading ----------------------------------------------------------------------------- */

  /* People write as they speak, and paste from everywhere. What can be meant in one way only is understood. What can be
     meant in two ways is read in one of them, and that is said. Everything else is a complaint that shows a way out. The
     one thing that must not happen is that a line is misread and nobody hears of it. */
  const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], NUMBER = COUNT.slice(1).join('|');
  const DAYS = { minute: 1 / 1440, min: 1 / 1440, hour: 1 / 24, hr: 1 / 24, h: 1 / 24, day: 1, week: 7, wk: 7, fortnight: 14, month: 30, year: 365, yr: 365 };
  const ABOUT = '(?:(?:for|about|around|roughly|nearly|almost|only|up to|at most|at least) )*', LONG = new RegExp(`^${ABOUT}(\\d[\\d.,]*|half|an?|a couple of|${NUMBER}) ?(?:an? )?(${Object.keys(DAYS).join('|')})s?$`, 'i');
  /* "2 weeks" -> 14. In "1,000 hours" the comma is no decimal one. null: this is not a length of time. Half a year is six months. */
  function days(s) {
    const m = LONG.exec(s.trim()); if (!m) return null; const w = m[1].toLowerCase(), unit = DAYS[m[2].toLowerCase()];
    const v = /^[1-9]\d{0,2}([.,]\d{3})+$/.test(w) ? +w.replace(/[.,]/g, '') : /^\d+([.,]\d+)?$/.test(w) ? +w.replace(',', '.') : w === 'half' ? .5 : /^an?$/.test(w) ? 1 : /^a c/.test(w) ? 2 : COUNT.indexOf(w);
    return v < 0 ? null : unit === 365 ? Math.floor(v) * 365 + Math.round((v % 1) * 360) : exact(v * unit);
  }
  const exact = (d) => Math.round(d * 1440) / 1440;                     // whole minutes, so that equal times are equal

  /* the words that make a sentence here, each kind in its own bracket */
  const VERB = new RegExp(' (?:(needs?|requires?|depends? (?:up)?on|rel(?:y|ies) on|lives? (?:on|from))|((?:(?:comes?(?: in)?|is|are) )?from (?:the )?outside|(?:is|are) given)|(comes? from)|((?:is|are) made (?:up )?of|consists? of)|'
    + `((?:lasts?|keeps? going|goes? on)(?= ${ABOUT}(?:\\d|half |a couple|an? |(?:${NUMBER}) ))))(?=[ :]|$)`, 'gi'), KINDS = ['', 'need', 'outside', 'from', 'made', 'last'];
  const MANY = /^(?:need|require|depend|rely|live|come|are|consist|last|keep|go)\b/i;
  const BULLET = /^\s*(?:(?:[-\u2013\u2014*+\u2022\u00b7\u25cf\u25cb\u25aa\u25ab\u25a0\u25a1\u25e6\u2023\u2043\u2219\u25ba\u25b6\u27a4\u2192\u2705\u2713\u2714\u2610-\u2612\uf000-\uf0ff\u00a7]\s+|o\t\s*|\(?\d{1,3}[.)]\s+|\d{1,2}(?:\.\d{1,2})+\.?\s+|\d{1,3}\t\s*|\(?(?:[a-z]|[ivx]{2,4})\)\s+)(?:\[[ x]?\]\s+)?|\[[ x]?\]\s+)/i;
  const SHORT = /^(?:dr|mr|mrs|ms|st|prof|no|nr|inc|ltd|co|vs|e\.g|i\.e|\p{L})$/iu;                                                     // a full stop after these ends no sentence
  const SMALL = new RegExp('^(?:the|a lot of|a few|a couple of|an?|its|their|our|some|any|enough|many|much|more|several|sufficient|plenty of|lots of|every|each|own|also|only|just|even|especially|mainly|mostly|of course|both|either) ', 'i'), ALL = /^(?:all|All) (?:of )?(?:the )?(?=\p{Ll})/u;
  const SURE = / (?:also|still|always|really|only|just|now|then|certainly|definitely|actually|constantly|urgently|clearly|therefore|in turn|all|both|each|even|again|currently|too|itself|themselves)$/i, UNSURE = / (?:sometimes|rarely|seldom|hardly|probably|perhaps|maybe|often|usually)$/i, WILL = / (?:will|would|must|do|does)$/i, MAY = / (?:may|might|can|could|should)$/i;
  const NOT = /(?:^| )(?:not|never|no longer|no more|neither|nor|cannot)(?= |$)|n't(?= |$)/i, NOBODY = /^(?:it|they|them|this|that|these|those|which|who|whom|what|whatever|there|everything|everyone|everybody|all|nothing|nobody|no one|none|something|someone|somebody|anything|anyone|anybody|one|the rest|the others)$/i;
  const CLAUSE = /(?:^| )(?:because|if|when|while|until|unless|although|though|which|who|whom|whose|that|but|except|without|needs?|either|both|every)(?: |$)| (?:is|are|was|were|has|have|had|can|could|will|would|should|must|might|does) \S|^(?:to|for|in|at|on|by|with|from|during|after|before|since|as) \S| [-\u2013\u2014]+ |: | (?!(?:fami|supp|assemb|ita|jel|ju|f|rep|al|ral|li|bel|but+erf)ly$)\w+ly$/i, REST = /^(?:etc|and so on|and so forth|others|more)$/i;
  const TONGUE = / (?:und|oder|et|ou|och|eller|e|o|y|\u0438|\u0438\u043b\u0438|\u0914\u0930|\u092f\u093e|\u0924\u0925\u093e) /i;                                     // and, or in other languages: names may be in any of them, the words between are English
  const SAME = { i: 'me', myself: 'me', 'my work': 'me', we: 'us', ourselves: 'us', 'our work': 'us', he: 'him', she: 'her' }, key = (s) => { const k = s.toLowerCase(); return Object.hasOwn(SAME, k) ? SAME[k] : k; };
  const JOIN = /\s*[,;\uff0c\uff1b\u3001\u060c\u061b]\s*(?:(?:and|&|\+|but also|but|as well as|plus) )?| (?:and also|and|&|\+|but also|as well as|plus) /i, OR = / (?:and\/or|or) /i;
  const say = (names, last) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' ' + last + ' ' + names.at(-1));

  /* Gives { parts, wholes, seen, faults, notes, doubts }.
     A part: { name, needs: [[i, ...], ...] or null, outside, lasts (days), line, many (said of several), me, given }. */
  function read(text) {
    const parts = [], at = new Map(), wholes = [], seen = [], faults = [], notes = [], later = [];
    const part = (name, line) => {
      const k = key(name); if (!at.has(k)) { at.set(k, parts.length); parts.push({ name, needs: null, outside: false, lasts: 0, line, me: k === 'me' || k === 'us' }); }
      const p = parts[at.get(k)]; if (p.name !== name && p.name.toLowerCase() === name.toLowerCase() && name.replace(/\p{Lu}/gu, '').length > p.name.replace(/\p{Lu}/gu, '').length) p.name = name;      // "Bread" was only the start of a line
      return at.get(k);
    };
    String(text).normalize('NFC').split(/\r\n|[\n\r\v\f\u0085\u2028\u2029]/).forEach((raw, n) => {
      const kept = [], keep = (x) => '\u0001' + (kept.push(x) - 1) + '\u0002', back = (x) => { while (/\u0001/.test(x)) x = x.replace(/\u0001(\d+)\u0002/g, (_, i) => kept[i]); return x; }; let bound = false;                    // bound: someone has put brackets
      let s = raw.replace(/[\0-\x08\x0e-\x1f\x7f\u200b\u2060\ufeff\u00ad]/g, '').replace(/[\u201c\u201d\u201e\u201f\u00ab\u00bb]/g, '"').replace(/[\u2018\u2019\u201b]/g, "'").replace(/(^|\s)(#(?!\d)|\/\/).*$/, '').replace(BULLET, '').trim(); if (!s) return;
      const wrong = (why) => faults.push({ line: n, text: raw.trim(), why });
      s = s.replace(/^"([^"]*)"$/, '$1').replace(/(^|[\s,(])'([^']*\s[^']*)'(?=[\s,.)]|$)/g, '$1"$2"').replace(/\s*\t\s*/g, ' , ').replace(/( (?:needs?|requires?|on|of|from|lasts?|going)) , /gi, '$1 ');      // in a table what stands after the verb is a list
      if ((s.match(/"/g) || []).length % 2) return wrong('A quotation mark is missing.');
      s = s.replace(/"\s*"/g, ' ').replace(/"([^"]+)"/g, (_, q) => keep(q.trim())); while (/\([^()]*\)/.test(s)) s = s.replace(/\([^()]*\)/g, keep); if (/[()]/.test(s)) return wrong('A bracket is missing.'); s = s.replace(/\s+/g, ' ');
      s.replace(/(\S+)[.!\u0964\u3002] /g, (all, word) => (SHORT.test(word) ? all : word + '\n')).split('\n').forEach((one) => { one = one.replace(/[\s.!:,;\u0964\u3002\u2026]+$/, ''); if (!one) return;
        try { const all = /^(?:seen|when)\b/i.test(one) ? [one] : apart(one); if (!all) throw 'This line says more than one thing. Write each on a line of its own. A name with a word like “needs” in it stands in quotation marks.'; all.forEach(take); } catch (e) { if (typeof e !== 'string') throw e; wrong(e); } });

      /* "flour, the oven and a baker" -> [flour] [oven] [baker].  "wage, bread or rice" -> [wage] [bread, rice].  Of each group one
         is enough, and all groups are needed. "(bread and butter) or cake" says the same as [bread, cake] [butter, cake]. */
      function names(t, self) {
        const count = new RegExp(`^(?:at least )?(?:\\d+|${NUMBER}|most|half) of `, 'i').exec(t); if (count && !/^(?:at least )?one of /i.test(count[0]) && JOIN.test(t)) throw 'How many of them are enough cannot be said here. If one is enough, write “or” between them. If all are needed, write “and”.';
        t = t.replace(/^(?:(?:and|or|but|&|\+)(?: |$))+/i, '').replace(/(?: (?:and|or|but|&|\+))+$/i, '');                                      // while someone is still typing
        const any = /^(?:at least )?(?:any )?(?:one|any|either) of /i.exec(t), first = any ? t.slice(any[0].length) : t, out = []; let open = /^either /i.test(t) && !OR.test(t.split(JOIN)[0]);
        for (let bit of first.split(JOIN)) {
          const or = /^(?:and )*or(?: |$)/i.test(bit); bit = bit.replace(/^(?:(?:and|or|but)(?: |$))+/i, '').replace(/(?:(?:^| )(?:and|or|but))+$/i, ''); const group = bit.split(OR), more = out.length && (or || any || open); if (group.length > 1) open = false;
          const all = group.map((x) => inner(x.trim(), self)).filter((x) => x.length); if (!all.length) continue; if (more) all.unshift(out.pop());
          out.push(all.reduce((a, b) => a.flatMap((g) => b.map((h) => [...new Set([...g, ...h])])))); if (out.at(-1).length > 60) throw 'This line is too tangled. Write it as several lines.';
        }
        return out.flat();
      }
      function inner(x, self) { const k = /^(?:either |both )?\u0001(\d+)\u0002$/i.exec(x); if (k && kept[k[1]][0] === '(') { bound = true; return names(kept[k[1]].slice(1, -1).trim(), self); } const one = name(x, self); return one ? [[one]] : []; }
      function name(x, self) {
        x = x.replace(/[\s.!:\u2026]+$/, '').trim(); if (/^(?:our|my)(?: own)? work$/i.test(x)) return x.replace(/ own/i, '');
        for (let was = ''; was !== x;) { was = x; x = x.replace(SMALL, '').replace(ALL, '').replace(/ (?:too|as well|also|again|etc|and so on|please|of course|badly|urgently|desperately|very much|right now|all the time|at all times)$/i, '').trim(); }
        if (!x || REST.test(x)) return ''; if (/^(?:itself|themselves|himself|herself)$/i.test(x) && self) return self; if (/^\u0001\d+\u0002$/.test(x)) return back(x);
        if (NOBODY.test(x)) throw `Who or what is “${x}”? Write the name itself.`; if (/^no /i.test(x) || NOT.test(x)) throw NO; if (/^(?:from )?(?:the )?outside$/i.test(x)) throw 'Write this on a line of its own: flour comes from outside.';
        if (/^\u0001\d+\u0002$/.test(x.split(' ').at(-1)) && /^\(/.test(back(x.split(' ').at(-1))) && (VERB.lastIndex = 0, VERB.test(back(x).replace('(', '( ').replace(')', '')))) throw 'What stands in brackets is not read here. Write it on a line of its own.';
        const whole = back(x); if (TONGUE.test(x)) note(`“${whole}” is taken as one name. Between two names stands “and” or “or”.`); else if (CLAUSE.test(x) || / \/ |^\S+\/\S+$|\((?:[^)]*(?:,| and | or )|(?:and|or) )/i.test(whole) || whole.split(' ').length > 10) note(`“${whole}” is taken as one name. Put behind a # what does not belong to it.`); return whole;
      }
      function note(t) { if (!notes.some((x) => x.line === n && x.say === t)) notes.push({ line: n, say: t }); }
      function take(t) {
        let m;
        if (/\?$/.test(t)) throw 'This is a question. Write what you know, or put a # before it.'; if (/^(?:seen|when)\b/i.test(t)) return watched(t);
        if ((m = /^(?:comes? )?(?:from )?(?:the )?outside ?: ?(.+)$/i.exec(t))) { const w = names(m[1]).flat(); return void w.forEach((x) => { parts[part(x, n)].outside = true; }); }
        VERB.lastIndex = 0; const v = VERB.exec(t), kind = v && KINDS[v.findIndex((x, i) => i && x)];
        if (!v) { if (/ (?:needs?|requires?)$/i.test(' ' + t)) throw 'What does it need? Nothing stands after it.'; if (/ (?:lasts?|keeps? going|goes on)(?: |$)/i.test(t)) throw 'Say how long, with one number: customers last 2 weeks.'; throw 'I do not understand this line. For example: bread needs flour, oven, baker.'; }
        let who = t.slice(0, v.index).replace(/[\s:,=>\u2192\u2013\u2014-]+$/, ''); const rest = t.slice(v.index + v[0].length).replace(/^[\s:,=>\u2192\u2013\u2014-]+/, ''), verb = v[0].trim(); let much = /^from/i.test(verb) ? undefined : MANY.test(verb); if (NOT.test(who) || (kind === 'need' && /^not /i.test(rest))) throw NO;
        for (let was = ''; was !== who;) { was = who; if (UNSURE.test(who) || (much && MAY.test(who))) throw 'Here a thing is needed or it is not. Write “needs”, or leave the line out.'; who = who.replace(SURE, ''); if (much && WILL.test(who)) { who = who.replace(WILL, ''); much = undefined; } }
        const subject = names(who); if (!subject.length) throw 'Who or what is meant? Begin with a name.'; if (subject.some((g) => g.length > 1)) throw 'Say it of each one on a line of its own.'; const each = subject.flat();
        const told = (i) => { if (each.length === 1 && parts[i].many === undefined) parts[i].many = much; return parts[i]; };                              // "customers need": said of several
        if (kind === 'from') { const from = say(names(rest).flat(), 'and'); throw from ? `If ${from} is a part here, write: ${each[0]} ${much ? 'need' : 'needs'} ${from}. If not: ${each[0]} ${much ? 'come' : 'comes'} from outside.` : 'Where from? For example: flour comes from outside.'; }
        if (kind === 'outside') { if (rest && (/given$/i.test(verb) || JOIN.test(rest) || OR.test(' ' + rest))) throw 'Write it so: flour and water come from outside.'; for (const x of each) told(part(x, n)).outside = true; return; }
        if (kind === 'last') { const [long, not] = rest.split(/ without /i), d = days(long); if (d === null) throw 'Say how long, with one number: customers last 2 weeks.'; if (not) note(`Read as ${long}, whatever is missing.`); for (const x of each) { const p = told(part(x, n)); p.lasts = d; p.lastsLine = n; } return; }
        if (kind === 'made') { const of = names(rest); if (!of.length) throw 'What is it made of? Nothing stands after it.'; if (of.some((g) => g.length > 1)) throw 'A whole is made of all its parts. Write “and” instead of “or”.'; later.push(() => each.forEach((x) => { let w = wholes.find((y) => key(y.name) === key(x)); if (!w) wholes.push(w = { name: x, parts: [], line: n }); w.parts = [...new Set([...w.parts, ...of.flat().map((y) => part(y, n))])]; })); return; }
        const nothing = /^nothing(?: else| more)?$/i.test(rest), need = nothing ? [] : names(rest, each.length === 1 ? each[0] : null); if (!nothing && !need.length) throw 'What does it need? Nothing stands after it.';
        if (!bound && need.length > 1 && need.some((g) => g.length > 1)) note(`Read as ${say(need.map((g) => (g.length > 1 ? `(${say(g, 'or')})` : g[0])), 'and')}. If any one of them is enough, write “or” between all.`);
        for (const x of each) { const i = part(x, n), p = told(i); p.needs ||= []; p.needsLine = n; for (const g of need) p.needs.push([...new Set(g.map((y) => part(y, n)))]); }
      }
      /* something really ended, and someone watched what followed */
      function watched(t) {
        const m = /^(?:seen|when) ?:? ?(.+?) (?:has |had |have )?(?:ended|stopped|failed|fell|left|broke(?: down)?|closed|died|disappeared|(?:was|were|is|are) (?:gone|missing|away|ill|sick|closed|broken|empty|off|out|down)) ?[:;,] ?(.+)$/i.exec(t); if (!m) throw 'Write it so: when the oven stopped: bread ended, customers stayed.';
        const first = names(m[1]), ended = [], stayed = []; let wait = []; if (first.some((g) => g.length > 1)) throw 'Write one line for each of them.';
        for (const bit of m[2].split(/\s*[,;]\s*(?:(?:and|but|while) )?| (?:and|but|while) /i)) { const b = /^(.+?) (?:has |have |had )?(ended|stopped|fell|failed|left|broke|closed|died|stayed|remained|went on|kept going|held|goes on|survived)$/i.exec(bit); wait.push(...names(b ? b[1] : bit).flat()); if (b) { (/^(?:stayed|remained|went|kept|held|goes|survived)/i.test(b[2]) ? stayed : ended).push(...wait); wait = []; } }
        if (wait.length) throw 'Say of each part whether it ended or stayed.';
        later.push(() => seen.push({ line: n, what: first.flat().map((x) => part(x, n)), ended: ended.map((x) => part(x, n)), stayed: stayed.map((x) => part(x, n)) }));
      }
    });
    later.forEach((f) => f());
    /* a whole that is used as a part stands for all its parts, besides what it needs itself */
    for (const w of wholes) { const i = at.get(key(w.name)); w.at = i ?? -1; if (i === undefined || parts[i].outside) continue; w.parts = w.parts.filter((x) => x !== i); parts[i].needs = [...(parts[i].needs || []), ...w.parts.map((x) => [x])]; parts[i].whole = true; }
    for (const p of parts) {
      const name = p.name, more = p.many ?? /s$/i.test(name);
      if (p.me && !p.needs && !p.outside) p.outside = p.given = true;                                                                       // whoever writes is there, as long as nothing else is said
      if (p.outside && p.needs?.length) { notes.push({ line: p.needsLine, say: `As ${name} ${more ? 'come' : 'comes'} from outside, what ${more ? 'they need' : 'it needs'} does not count. If it should count, take away that ${more ? 'they come' : 'it comes'} from outside.` }); p.needs = null; }
      if (p.lasts && !p.whole && (p.outside || (p.needs && !p.needs.length))) { notes.push({ line: p.lastsLine, say: p.me ? 'How long you last does not count, because no line says what you need.' : `That ${name} ${more ? 'last' : 'lasts'} a while does not count, because no line says what ${more ? 'they need' : 'it needs'}. A store is written so: ${name} ${more ? 'need' : 'needs'} delivery, delivery comes from outside.` }); p.lasts = 0; }
    }
    const doubts = [], looks = parts.map((p) => look(key(p.name))); for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (alike(looks[i], looks[j])) doubts.push([i, j]);
    return { parts, wholes, seen, faults, notes: notes.sort((a, b) => a.line - b.line), doubts };
  }
  const NO = 'Here you write only what is so. This line does not count.';

  /* Takes apart a line that says several things: "bread needs flour, flour needs a mill", "batteries need power and last 8 hours".
     Only where it can be done in one way; otherwise null. */
  function apart(s) {
    const verbs = (t) => (t.match(VERB) || []).length; if (verbs(s) < 2) return [s];
    const out = []; let who = [], what = null, more = [];
    for (const bit of s.split(/\s*[,;]\s*(?:(?:and|but) )?| (?:and|but) /i)) {
      const v = verbs(' ' + bit); if (v > 1) return null; if (!v) { (what === null ? who : more).push(bit); continue; }
      VERB.lastIndex = 0; const own = VERB.exec(' ' + bit).index > 0;                                                                       // begins with a name, or goes on about the same one
      if (what === null) what = [...who, bit].join(own ? ', ' : ' '); else { if (own && more.length) return null; out.push([what, ...more].join(', ')); more = []; if (own) what = bit; else { VERB.lastIndex = 0; const v = VERB.exec(what); what = (v ? what.slice(0, v.index) : '') + ' ' + bit; } }
    }
    out.push([what, ...more].join(', ')); return out;
  }
  /* Two names that may mean one thing: baker and bakers, 3 nurses and nurses, hall and hall for rehearsals, volunteers and voluntears.
     Pump 1 and pump 2 are two. */
  const FIRST = new RegExp(`^(?:\\d[\\d.,/%]*|${NUMBER}|my|your|his|her|new|good) `), look = (s) => ({ s, stem: s.replace(FIRST, '').replace(/ ?\(.*\)$/, '').replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1'), row: /^(.*) (?:\d+|\p{L})$/u.exec(s)?.[1], bare: s.replace(/\d/g, '') });
  const MORE = /^(?:\d\S*|for|to|at|in|of|with|from|by|on|every|per|during|badly|daily|as) /;
  function alike(a, b) {
    if (a.stem === b.stem) return a.s !== b.s; const [x, y] = a.s.length < b.s.length ? [a.s, b.s] : [b.s, a.s]; if (y.startsWith(x + ' ') && MORE.test(y.slice(x.length + 1) + ' ')) return true;
    return x.length > 5 && y.length - x.length < 2 && near(x, y) && !(a.row && a.row === b.row) && a.bare !== b.bare;
  }
  const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j <= 1; };

  /* ---- holding and starting ------------------------------------------------------------------ */

  /* Each need has a number. of: whose need it is; first, many: which needs a part has; by: in which needs a part stands. Made
     once for each description, as is what holds when nothing has ended. */
  const made = new WeakMap();
  function uses(m) {
    let u = made.get(m.parts); if (u) return u; const n = m.parts.length, of = [], first = new Int32Array(n), many = new Int32Array(n), by = m.parts.map(() => []);
    m.parts.forEach((p, i) => { first[i] = of.length; many[i] = p.needs ? p.needs.length : 0; (p.needs || []).forEach((g) => { new Set(g).forEach((x) => by[x].push(of.length)); of.push(i); }); });
    made.set(m.parts, u = { of, first, many, by }); return u;
  }
  const free = (m, i, given) => m.parts[i].outside || !!(given && given.has(i));

  /* What can hold: begin with everything, and take away what lacks a support, until nothing more has to go.
     without: parts that are gone. given: parts that are carried from outside. only: nothing beyond these parts exists. */
  function holds(m, { without, given, only } = {}) {
    const n = m.parts.length, { of, first, many, by } = uses(m), on = new Array(n), left = new Int32Array(of.length), go = [];
    for (let i = 0; i < n; i++) { const p = m.parts[i]; on[i] = !(without && without.has(i)) && (!only || only.has(i)) && (p.outside || !!p.needs || !!(given && given.has(i))); if (on[i]) for (const k of by[i]) left[k]++; }
    for (let i = 0; i < n; i++) if (on[i] && !free(m, i, given)) for (let k = first[i]; k < first[i] + many[i]; k++) if (!left[k]) { on[i] = false; go.push(i); break; }
    while (go.length) for (const k of by[go.pop()]) if (--left[k] === 0 && on[of[k]] && !free(m, of[k], given)) { on[of[k]] = false; go.push(of[k]); }
    return on;
  }
  /* What can start: begin with what comes from outside, and add what has all its supports. Gives the step at which each part
     forms, or -1. */
  function starts(m, { without, given } = {}) {
    const n = m.parts.length, { of, many, by } = uses(m), step = new Array(n).fill(-1), met = new Uint8Array(of.length), todo = many.slice(); let now = [], next = [];
    for (let i = 0; i < n; i++) if (!(without && without.has(i))) { if (free(m, i, given)) { step[i] = 0; now.push(i); } else if (m.parts[i].needs && !many[i]) next.push(i); }
    for (let s = 1; now.length || next.length; s++) { for (const i of now) for (const k of by[i]) { const j = of[k]; if (step[j] < 0 && !met[k]) { met[k] = 1; if (--todo[j] === 0 && !(without && without.has(j))) next.push(j); } } for (const i of next) step[i] = s; now = next; next = []; }
    return step;
  }
  const list = (on) => on.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);

  /* outside: comes in. starts: forms by itself from that. lit: holds once it runs, cannot start. falls: cannot hold. open: nobody has said what it needs. */
  function states(m) { const h = holds(m), s = starts(m); return m.parts.map((p, i) => (p.outside ? 'outside' : !p.needs ? 'open' : !h[i] ? 'falls' : s[i] >= 0 ? 'starts' : 'lit')); }

  /* The fewest parts someone has to carry once so that everything that can hold is running. Among them may be one that cannot
     hold by itself, like a match or a loan: it has done its work when the others run. A whole is not carried, its parts are.
     sets: all smallest answers, up to a limit; more: there are others (null: it was not found out). exact: every
     smaller choice was tried or ruled out. work: how much counting is allowed, so that the same lines say the same on every computer. */
  function sparks(m, { most = 6, work = 4e6 } = {}) {
    const h = holds(m), s = starts(m), n = m.parts.length, todo = list(h).filter((i) => s[i] < 0); if (!todo.length) return { size: 0, sets: [], exact: true, more: false };
    const price = n + uses(m).of.length; let left = work; const lit = (set) => { left -= price; return starts(m, { given: new Set(set) }); }, full = (set) => { const t = lit(set); return todo.every((i) => t[i] >= 0); };
    let can = m.parts.map((_, i) => i).filter((i) => s[i] < 0 && !m.parts[i].whole); if (!full(can)) can = m.parts.map((_, i) => i).filter((i) => s[i] < 0);
    const alone = can.filter((i) => full([i])); if (alone.length) return { size: 1, sets: alone.map((i) => [i]), exact: true, more: false };
    const tried = (from, size, found) => (function pick(k, set) { if (left < 0) return false; if (set.length === size) return !full(set) || found(set.slice()) !== false; for (let i = k; i <= from.length - (size - set.length); i++) { set.push(from[i]); const on = pick(i + 1, set); set.pop(); if (!on) return false; } return true; })(0, []);
    /* whoever lights less than another, and nothing else, need not be tried when only the number is asked */
    const reach = can.map((i) => new Set(list(lit([i]).map((x) => x >= 0)))), strong = can.filter((_, a) => !can.some((_, b) => b !== a && reach[b].has(can[a]) && (reach[a].size < reach[b].size || b < a)));
    for (let size = 2; size <= strong.length; size++) {
      let one = null; const done = tried(strong, size, (set) => { one = set; return false; });
      if (one) {
        const sets = []; let more = false; const all = tried(can, size, (set) => (sets.length < most ? sets.push(set) > 0 : !(more = true))); if (all || more) return { size, sets, exact: true, more };
        /* too many: at least those that differ from the one found in a single part */
        const known = new Set(sets.map(String)); more = null; for (const x of [null, ...one]) for (const i of can) { const set = one.map((y) => (y === x ? i : y)).sort((a, b) => a - b); if (new Set(set).size < size || known.has(String(set)) || !full(set)) continue; known.add(String(set)); if (sets.length < most) sets.push(set); else more = true; }
        return { size, sets, exact: true, more };
      }
      if (!done) break;
    }
    /* too many to try all: always the one that lights most */
    const set = []; for (;;) { const t = lit(set), left = todo.filter((i) => t[i] < 0); if (!left.length) break; let best = null; for (const i of can) { if (t[i] >= 0) continue; const x = lit([...set, i]), k = todo.filter((j) => x[j] >= 0).length; if (!best || k > best.k) best = { i, k }; } set.push(best.i); }
    for (let i = set.length - 1; i >= 0; i--) { const less = set.filter((_, j) => j !== i); if (full(less)) set.splice(i, 1); }
    return { size: set.length, sets: [set], exact: false, more: true };
  }

  /* ---- ending and returning ------------------------------------------------------------------- */

  /* a whole that ends takes its parts with it */
  const withParts = (m, gone) => { const all = new Set(gone); for (const i of all) if (m.parts[i].whole) for (const w of m.wholes) if (w.at === i) w.parts.forEach((x) => all.add(x)); return all; };

  /* If these parts ended now: what ends with them and when (in days), what stays, and what would come back by itself if they
     returned after everything had fallen. What does not come back has to be lit again. */
  function fall(m, gone) {
    const f = ending(m, gone), { ended, stays, out } = f, back = after(m, stays, out);
    return { ended, stays, back: ended.filter((e) => !out.has(e.i) && back[e.i]).map((e) => e.i), again: ended.filter((e) => !out.has(e.i) && !back[e.i]).map((e) => e.i), returns: gone.filter((i) => back[i]) };
  }
  function ending(m, gone) {
    const u = uses(m), { of, by } = u, before = u.before ||= holds(m), out = withParts(m, gone), n = m.parts.length, end = new Array(n).fill(null), wait = [];
    if (!u.left) { u.left = new Int32Array(of.length); for (let i = 0; i < n; i++) if (before[i]) for (const k of by[i]) u.left[k]++; }
    const left = u.left.slice(), due = new Array(n).fill(false); for (const i of out) { due[i] = true; if (before[i]) wait.push([0, i]); }
    while (wait.length) {
      let first = 0; for (let k = 1; k < wait.length; k++) if (wait[k][0] < wait[first][0]) first = k; const [t, i] = wait.splice(first, 1)[0]; end[i] = t;
      for (const k of by[i]) { const j = of[k]; if (--left[k] === 0 && before[j] && !due[j] && !m.parts[j].outside) { due[j] = true; wait.push([exact(t + m.parts[j].lasts), j]); } }
    }
    return { ended: list(end.map((e) => e !== null)).sort((a, b) => end[a] - end[b] || a - b).map((i) => ({ i, at: end[i] })), stays: list(before).filter((i) => end[i] === null), out };
  }
  /* what forms again from what is still there and from what is carried back, and then holds */
  const after = (m, still, out) => holds(m, { only: new Set(list(starts(m, { given: new Set([...still, ...out]) }).map((s) => s >= 0))) });
  /* When they are carried back matters: whatever is still there at that moment helps the rest up again. Gives the stretches of
     time { until (days), lost: what would not stand again }, from soon to late; the last one has no end. */
  function returns(m, gone) {
    const f = ending(m, gone), { out } = f, before = [...f.ended.map((e) => e.i), ...f.stays].sort((a, b) => a - b), times = [...new Set(f.ended.map((e) => e.at))], all = [];
    times.forEach((t, k) => { const on = after(m, [...f.stays, ...f.ended.filter((e) => e.at > t && !out.has(e.i)).map((e) => e.i)], out), lost = before.filter((i) => !on[i]), was = all.at(-1); if (was && was.lost.length === lost.length) was.until = times[k + 1] ?? Infinity; else all.push({ until: times[k + 1] ?? Infinity, lost }); });
    return all;
  }
  /* Every part by how much would go with it. */
  const known = new WeakMap();
  const keystones = (m, within) => { if (within) return weigh(m, within); if (!known.has(m.parts)) known.set(m.parts, weigh(m)); return known.get(m.parts); };
  const weigh = (m, within) => { const can = list(holds(m)).filter((i) => !m.parts[i].whole); return can.map((i) => { const { ended } = ending(m, [i]); return { i, falls: ended.map((e) => e.i).filter((x) => x !== i && !m.parts[x].whole && (!within || within.has(x))), last: ended.at(-1).at }; }).sort((a, b) => b.falls.length - a.falls.length || a.i - b.i); };
  /* What does not hold: which single support, if it were there, would let most of it hold? */
  function missing(m) {
    const h = holds(m), not = m.parts.map((_, i) => i).filter((i) => !h[i] && !m.parts[i].whole);
    return not.map((i) => { const g = holds(m, { given: new Set([i]) }); return { i, lets: not.filter((j) => j !== i && g[j]) }; }).filter((x) => x.lets.length || !m.parts[x.i].needs).sort((a, b) => b.lets.length - a.lets.length || a.i - b.i);
  }

  /* ---- loops ----------------------------------------------------------------------------------- */

  /* The rings of support among what holds: every group of parts in which each one supports, over some way, every other. */
  function loops(m) {
    const h = holds(m), n = m.parts.length, to = m.parts.map((p, i) => (h[i] && !p.outside && p.needs ? [...new Set(p.needs.flat())].filter((x) => h[x] && !m.parts[x].outside) : []));
    const index = new Array(n).fill(-1), low = [], stack = [], on = new Array(n).fill(false), out = []; let c = 0;
    const visit = (v) => { index[v] = low[v] = c++; stack.push(v); on[v] = true; for (const w of to[v]) { if (index[w] < 0) { visit(w); low[v] = Math.min(low[v], low[w]); } else if (on[w]) low[v] = Math.min(low[v], index[w]); } if (low[v] === index[v]) { const g = []; let w; do { w = stack.pop(); on[w] = false; g.push(w); } while (w !== v); if (g.length > 1 || to[v].includes(v)) out.push(g.sort((a, b) => a - b)); } };
    for (let v = 0; v < n; v++) if (h[v] && index[v] < 0) visit(v);
    return out.map((g) => ({ parts: g, ring: ring(to, g) })).sort((a, b) => b.parts.length - a.parts.length);
  }
  function ring(to, g) {                                               // a shortest closed way; each one is needed by the next
    const inside = new Set(g); let best = null;
    for (const s of g) { const from = new Map([[s, null]]), q = [s]; let hit = null; while (q.length && hit === null) { const v = q.shift(); for (const w of to[v]) { if (!inside.has(w)) continue; if (w === s) { hit = v; break; } if (!from.has(w)) { from.set(w, v); q.push(w); } } } if (hit !== null) { const way = []; for (let v = hit; v !== null; v = from.get(v)) way.push(v); if (!best || way.length < best.length) best = way; } }
    return best || g;
  }

  /* ---- a whole within the whole ----------------------------------------------------------------- */

  /* A whole within the whole: what crosses its border, whether it would hold with only that carried, and who leads inside.
     What a whole inside it is made of is inside as well. leads: all that lead equally. */
  function whole(m, w) {
    const inside = new Set(w.parts), h = holds(m), takes = new Set(), gives = new Set(), own = w.at >= 0 && m.parts[w.at].whole ? [w.at] : [];
    for (const i of inside) for (const v of m.wholes) if (v !== w && v.at === i && m.parts[i].whole) v.parts.forEach((x) => { if (x !== w.at) inside.add(x); });
    for (const i of [...inside, ...own]) for (const x of (m.parts[i].needs || []).flat()) if (!inside.has(x) && x !== w.at) takes.add(x);
    m.parts.forEach((p, i) => { if (!inside.has(i) && !p.whole) for (const x of (p.needs || []).flat()) if (inside.has(x)) gives.add(x); });
    const all = [...inside, ...own], apart = holds(m, { only: new Set([...all, ...list(m.parts.map((p) => p.outside))]) }), k = keystones(m, inside).filter((x) => inside.has(x.i) && x.falls.length), leads = k.filter((x) => x.falls.length === k[0].falls.length);
    return { name: w.name, parts: w.parts, inside: [...inside], takes: [...takes], gives: [...gives], holds: all.every((i) => h[i]), apart: all.every((i) => apart[i]), leads, lacks: all.filter((i) => !h[i] && !own.includes(i)) };
  }

  /* ---- held against the world --------------------------------------------------------------------- */

  /* Something really ended, and someone watched what followed. Where the description says otherwise, it lacks something:
     what stayed although it should have fallen has a support that is not written down (support: it should have gone at once;
     later: only after some time, and the watching may have been shorter). What fell although it should have stayed has a need
     that is not written down (need). What does not stand by the lines in the first place cannot be compared: never (it stayed),
     unsaid (it ended). base: what was watched does not stand by the lines itself. */
  function against(m, s) {
    const h = holds(m), base = s.what.filter((i) => !h[i]), f = fall(m, s.what), fell = new Map(f.ended.map((e) => [e.i, e.at])), other = (i) => !s.what.includes(i);
    return { what: s.what, line: s.line, base, agree: s.ended.filter((i) => fell.has(i)).length + s.stayed.filter((i) => h[i] && !fell.has(i)).length, support: s.stayed.filter((i) => fell.get(i) === 0), later: s.stayed.filter((i) => fell.get(i) > 0).map((i) => ({ i, at: fell.get(i) })), never: s.stayed.filter((i) => !h[i]), need: s.ended.filter((i) => h[i] && !fell.has(i) && other(i)), unsaid: s.ended.filter((i) => !h[i] && other(i)) };
  }

  const EXAMPLES = [
    ['A bakery', 'bread needs flour, oven, baker\nbaker needs wage\nwage needs customers\ncustomers need bread, street\noven needs power, repair\nrepair needs wage\nflour, power and street come from outside\n\nbaker lasts 30 days\ncustomers last 2 weeks\noven lasts 6 months\n\nshop is made of bread, oven, baker'],
    ['A sourdough', 'starter needs flour, water, warmth, starter\nbread needs starter, flour, oven\nflour, water, warmth and oven come from outside\n\nstarter lasts 10 days'],
    ['A power grid after a blackout', 'power needs station, lines\nstation needs fuel, cooling, control\ncooling needs power\ncontrol needs power or batteries\nlines need crew\ncrew needs radio\nradio needs power or batteries\nfuel comes from outside\nbatteries need power\n\nbatteries last 8 hours\ncooling lasts 1 hour'],
    ['A market place', 'sellers need buyers, stalls\nbuyers need sellers, trust\ntrust needs buyers, honest weights\nstalls need fees\nfees need sellers\nhonest weights need inspector\ninspector needs fees\n\nsellers last 4 weeks\nbuyers last 2 weeks\ntrust lasts 3 months'],
    ['A school on a grant', 'lessons need teacher, room, pupils\nteacher needs salary\nsalary needs grant\nroom needs rent\nrent needs grant or fees\npupils need lessons, meals\nmeals need cook\ncook needs salary\ngrant comes from outside\n\nteacher lasts 60 days\npupils last 3 weeks\nrent lasts 1 month\n\n# fees are written down, and no one has said where they come from'],
    ['A founder who does everything', 'product needs team, founder\nteam needs salary, founder\nsalary needs income\nincome needs customers\ncustomers need product, support\nsupport needs founder or handbook\nfounder needs sleep, salary\nsleep comes from outside\nhandbook needs founder\n\ncustomers last 2 months\nteam lasts 1 month\nhandbook lasts 1 year\n\ncompany is made of product, team, support, handbook'],
    ['A pond', 'algae need light, nutrients\nwater fleas need algae, oxygen\nsmall fish need water fleas, oxygen\nplants need light, nutrients\noxygen needs plants or algae\nnutrients need mud life\nmud life needs dead matter\ndead matter needs plants or algae or small fish\nlight comes from outside'],
  ];

  return { read, days, holds, starts, states, sparks, fall, returns, keystones, missing, loops, whole, against, list, EXAMPLES };
});
