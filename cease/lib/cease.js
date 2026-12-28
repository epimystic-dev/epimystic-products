/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Cease answers one question: is it really over?
 *
 * A picture (look.js) is a plain list of things that are alive on this computer or lie there. Four things are done with pictures:
 *
 *   differ     what came, went, changed, moved or began anew between two pictures. Exact; nothing is left out
 *   sift       takes aside what changes by itself all the time, and says for each thing why. Nothing is thrown away
 *   over       for one named thing: what of it is still alive, what will start again, what lies there, what outlives it, and the verdict
 *   record     the final record: what has stopped, what is left and with whom, what still has to stop
 *
 * The verdict, in judge(), is one rule for a program and for a contract or a club. Ended means that within what was named nothing runs,
 * nothing listens, nothing will start again, and the taking apart is finished too. A pause is not an end. What could not be seen is not
 * called ended. What only lies there is not alive. What others still use is not a leftover.
 *
 * To say what belongs to the named thing, everything in the picture is given to the one it fits best: first by its place (it lies in
 * a folder of its own), then by its name, then by its maker. So a thing of another program is not taken because its name is alike.
 * The further down this goes, the less is said: one word of a name is only a guess, and what is known by its maker alone may be needed
 * by another program or by a device. A part of Windows is given to nobody, and no way is shown to end it.
 *
 * Nothing is imported but the sibling file. DESIGN.md tells how it was formed.
 */
const { placesOf, lies, vague, within, low, base, PROGRAM, HAND, hand: carrying } = require('./look.js');

const key = (t) => t.k + '|' + t.id, stem = (p) => base(p).replace(/\.[a-z0-9]{1,5}$/i, ''), full = (p) => /^[a-z]:\\/i.test(p || ''),
  list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)),
  some = (l, n = 4) => (l.length > n ? list([...l.slice(0, n), `${l.length - n} more`]) : list(l)), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;

/* ==== names =============================================================================================== */

const set = (s) => new Set(s.trim().split(/\s+/));
/* words that say what kind of thing something is, and never whose it is */
const GENERIC = set(`
  service services svc srv update updates updater updating upgrade helper helpers desktop client server servers agent manager management launcher host
  hosts app apps application applications tool tools toolkit toolbox utility utilities suite studio player viewer editor reader writer driver drivers
  runtime redistributable component components plugin plugins addon add on extension extensions sdk api framework library libraries package packages
  edition version pro professional home free lite plus premium enterprise community standard personal business basic beta preview stable release user
  users per machine system win windows bit x arm amd en us uk the a an for of and by with to my new core main base daemon background startup start auto
  autostart tray notifier notification notifications scheduler scheduled schedule task tasks job worker container engine module modules data cloud sync
  drive online web net network video audio music photo photos picture pictures media mail email chat game games browser security control controller
  center centre monitor monitoring remote assistant setup install installer installation uninstall uninstaller uninst unins cleanup maintenance support
  common shared file files folder index run script scripts cli bin gui ui exe dll task check checker crash report reporter reporting handler broker
  proxy bridge connect connector connection local global default public private daily hourly weekly logon login elevated elevation process program
  programs display device devices input output text test config configuration settings workplace works work kit pack set box hub link view time open
  source hlp upd drv ctl mgr flt tap ua adapter adapters filter miniport interface`);
/* words that belong to every company */
const COMPANY = set(`
  inc incorporated llc ltd limited gmbh ag sa sas sarl bv nv oy oyj ab as aps kk co corp corporation company companies software technologies technology
  systems solutions labs lab laboratories studios group international foundation project team developers development contributors community
  communications computer computing digital interactive entertainment holdings plc pty srl spa sro kft ev the and or its affiliates global of www com
  org net io authors`);
/* "GoogleChromeUpdateTask" is google, chrome, update, task; "MySQL80" is my, sql, 80 */
const memo = (f) => {
  const m = new Map(); return (s) => { s = String(s || ''); let v = m.get(s); if (v === undefined) { if (m.size > 60000) m.clear(); m.set(s, (v = f(s))); } return v; };
};
const words = memo(
  (s) => s.normalize('NFKC').replace(/([\p{Ll}\p{M}\d])(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2').replace(/(\p{L}[\p{M}]*)(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
);
const tight = (w) => w.join(''), number = (w) => /^\d+$/.test(w), plain = (w) => GENERIC.has(w) || number(w);
/* a name without version, language and what stands in brackets: "Example 7.2.0 (64-bit)" is "Example" */
const title = memo((n) => {
  const s = n.normalize('NFKC');
  return s.replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/\s(?:version\s+)?v?\d+(?:[.+]\d+)+\S*/gi, ' ').replace(/\s(?:amd64|x64|x86|arm64|win(?:32|64)|(?:32|64)[- ]?bit)(?=\s|$)/gi, ' ').replace(/\s-\s*[a-z]{2}-[a-z]{2}\b.*$/i, ' ').replace(/\s+/g, ' ').replace(/[\s\-:,]+$/, '').trim()
    || s.trim();
});
/* the numbers in a name, written together: "MySQL80" and "MySQL Server 8.0" are both 80. What only tells how many bits it has is left out */
const digits = (w) => w.filter((x) => number(x) && !['64', '32', '86'].includes(x)).join('');
/* a name with its version, for two versions that stand side by side */
const versioned = (t) => { const s = String(t.name || '').replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/\s+/g, ' ').trim(); return digits(words(s)) || !t.version ? s : `${s} ${t.version}`; };
/* Two entries of one name are two installations if they stand in one list with different versions. One after the other, they are the same program brought up to date. */
const twins = (a, b) => a.id !== b.id && !a.part && !b.part && !a.store === !b.store && low(title(a.name)) === low(title(b.name)) && sameMaker(makerKey(a.maker), makerKey(b.maker))
  && !`${b.version}.`.startsWith(`${a.version}.`) && !`${a.version}.`.startsWith(`${b.version}.`);
const makerWords = memo((m) => { const w = words(m).filter((x) => x.length > 1 && !COMPANY.has(x) && !number(x)); return w.length ? w : words(m).filter((x) => x.length > 1).slice(0, 2); });
/* named: a folder is called like the maker, and not like one of its programs */
const makerKey = memo((m) => tight(makerWords(m))), sameMaker = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))),
  named = (a, b) => sameMaker(a, b) && Math.abs(a.length - b.length) < 4;

/* A file that is handed to a program to be carried out, and not only to be read or written. */
const carried = (p) => PROGRAM.test(p)
  || (
    /\.[a-z][a-z0-9]{0,4}$/i.test(p)
      && !/\.(log|txt|ini|cfg|conf|config|json|xml|ya?ml|toml|dat|data|db\w*|sqlite\w*|lock|pid|tmp|etl|dmp|csv|sock|pem|key|crt|cache|bak|old|manifest|plist|md|html?|ico|png|d)$/i.test(p)
  );
/* what Windows runs under names that hide their place */
const OWN = set(`
  system registry secure memory smss csrss wininit winlogon services lsass lsaiso svchost fontdrvhost wudfhost dwm spoolsv audiodg dllhost wmiprvse
  searchindexer searchprotocolhost searchfilterhost taskhostw conhost trustedinstaller tiworker mousocoreworker ctfmon sihost msmpeng
  mpdefendercoreservice nissrv securityhealthservice sgrmbroker dashost unsecapp wlanext logonui userinit backgroundtaskhost runtimebroker
  compattelrunner usoclient wuauclt ngciso vmmem vmcompute vmms mpcmdrun sppsvc aggregatorhost`);
/* A part of Windows itself: it lies in the folder of Windows, comes from the maker of Windows, and works with nothing from elsewhere. The virus scanner of Windows is one too. */
function ofWindows(t, win) {
  if (t.k === 'program' || t.k === 'path' || t.k === 'folder' || t.k === 'start') return false; if (/^[a-z]:\\programdata\\microsoft\\windows defender\\/i.test(t.at || '')) return true;
  if ((t.oem && !makerKey(t.maker).startsWith('microsoft')) || t.mute || (t.uses || []).some((p) => full(p) && !within(low(p), win))) return false;
  if (t.k === 'task') return /^\\microsoft\\/i.test(t.name) && (!t.at || within(low(t.at), win)); if (t.k === 'port' && t.by === 'System') return true;
  if (t.maker) return makerKey(t.maker).startsWith('microsoft') && within(low(t.at || ''), win);
  return t.at ? within(low(t.at), win)
    : OWN.has(
      words(stem(t.name || t.by || ''))[0] === 'secure' ? 'secure' : low(stem(t.k === 'port' ? t.by || '' : t.name)).split(' ')[0]
    ) || !!(t.serves && t.serves.length && /^svchost/i.test(t.name));
}

/* ==== the difference between two pictures ==================================================================== */

/* what may change in a thing while it stays the same thing */
const TRAITS = {
  run: ['at'], service: ['on', 'start', 'at'], driver: ['on', 'start', 'at'], task: ['enabled', 'at', 'again'], start: ['enabled', 'at'], port: ['open'], program: ['version', 'at'],
  path: ['dead'], folder: [], pending: ['n']
};
/* By what a thing is known again although its name or its place is another. The first mark that fits exactly one gone and one come thing counts;
   if several fit, nothing is guessed: they are called gone and come. */
const works = (t) => (t.uses || []).map(vague).join('|'), renewable = (id) => (vague(id) === id ? '' : vague(id)),
  newer = (f) => (a, b) => (a.id !== b.id && vague(a.id) === vague(b.id) ? 'renewed' : f(a, b)), MARKS = {
  run: [
    (t) => t.at && (
      carrying(t.at) ? (t.uses || []).some(carried) : t.maker || !words(stem(t.at)).every(plain)
    ) && low(base(t.at)) + '|' + (t.uses || []).map((u) => low(base(u))).join('|') + '|' + (t.maker || '') + '|' + (t.product || ''),
    (t) => t.at && t.says && low(t.at.slice(0, t.at.lastIndexOf('\\'))) + '|' + t.says + '|' + t.maker + '|' + works(t)
  ],
  service: [(t) => t.at && !/\\svchost\.exe$/i.test(t.at) && vague(t.at) + '|' + works(t)], driver: [(t) => t.at && vague(t.at)],
  task: [(t) => t.at && (!carrying(t.at) || (t.uses || []).length) && vague(t.at) + '|' + works(t) + '|' + (t.again || []).join(), (t) => renewable(t.id)],
  start: [(t) => t.at && vague(t.at) + '|' + works(t), (t) => renewable(t.id)], port: [(t) => !t.given && t.name], program: [(t) => low(title(t.name)) + '|' + makerKey(t.maker)],
  path: [(t) => t.at && low(t.at), (t) => renewable(t.id)], folder: [(t) => t.made && String(t.made), (t) => renewable(t.id)], pending: [] };
const HOW = {
  run: (a, b) => (low(base(a.at)) === low(base(b.at)) ? 'moved' : 'renamed'), service: () => 'renamed', driver: () => 'renamed',
  task: newer((a, b) => (low(base(a.name)) === low(base(b.name)) ? 'moved' : 'renamed')), start: newer((a, b) => (low(a.name) === low(b.name) ? 'moved' : 'renamed')),
  port: () => 'passed on', program: () => 'renewed', path: newer(() => 'moved'),
  folder: newer((a, b) => (low(a.at.slice(0, a.at.lastIndexOf('\\'))) === low(b.at.slice(0, b.at.lastIndexOf('\\'))) ? 'renamed' : 'moved'))
};
const flat = (v) => (Array.isArray(v) ? v.join() : v === undefined || v === false ? '' : String(v));
/* begun anew: none of its numbers is one it had before */
const anew = (a, b) => {
  const p = (t) => (t.k === 'service' ? (t.pid ? [t.pid] : []) : t.pids || []), q = p(b);
  return (b.k === 'run' || b.k === 'service') && p(a).length > 0 && q.length > 0 && !q.some((x) => p(a).includes(x));
};

/* Without administrator rights a program of the system hides its place, and so it goes by another sign than with them. Its number and the moment of its start tell that it is the same one. */
const sameRun = (a, b) => a.k === 'run' && b.k === 'run' && low(a.name) === low(b.name) && (a.pids || []).some((p, i) => { const j = (b.pids || []).indexOf(p); return j >= 0 && Math.abs(((a.since || [])[i] || 0) - ((b.since || [])[j] || 0)) < 2000; }),
  samePort = (a, b) => a.k === 'port' && b.k === 'port' && a.proto === b.proto && low(a.by) === low(b.by) && (a.given && b.given || a.ports.some((p) => b.ports.includes(p)));

function differ(a, b) {
  const A = new Map(a.things.map((t) => [key(t), t])), B = new Map(b.things.map((t) => [key(t), t])), d = { came: [], gone: [], changed: [], moved: [], again: [] };
  for (const [k, now] of B) {
    const was = A.get(k); if (!was) { d.came.push(now); continue; } const what = TRAITS[now.k].filter((f) => flat(was[f]) !== flat(now[f]));
    if (what.length) d.changed.push({ was, now, what }); else if (anew(was, now)) d.again.push({ was, now });
  }
  for (const [k, was] of A) if (!B.has(k)) d.gone.push(was);
  if (!a.admin !== !b.admin) {
    const g = d.gone, c = d.came, one = (t, l) => { const x = l.filter((o) => o.k === 'run' && !o.hidden !== !t.hidden && low(o.name) === low(t.name)); return x.length === 1 ? x[0] : null; },
      twin = (t, l, back) => l.some((o) => sameRun(o, t) || samePort(o, t)) || (t.k === 'run' && !!one(t, l) && one(one(t, l), back) === t);
    d.gone = g.filter((t) => !twin(t, c, g)); d.came = c.filter((t) => !twin(t, g, c));
  }
  for (let n = 0; n < 2; n++) {
    const by = new Map(), put = (t, side) => {
      const f = MARKS[t.k][n], m = f && f(t); if (!m) return; const k = t.k + '|' + m; if (!by.has(k)) by.set(k, [[], []]); by.get(k)[side].push(t);
    };
    d.gone.forEach((t) => put(t, 0)); d.came.forEach((t) => put(t, 1));
    const paired = new Set();
    for (const [g, c] of by.values()) if (g.length === 1 && c.length === 1) { d.moved.push({ was: g[0], now: c[0], how: HOW[g[0].k](g[0], c[0]) }); paired.add(g[0]); paired.add(c[0]); }
    d.gone = d.gone.filter((t) => !paired.has(t)); d.came = d.came.filter((t) => !paired.has(t));
  }
  return d;
}

/* ---- what changes by itself ---- */

const WHY = {
  cease: 'This is Cease itself while it looks.', again: 'The same program, begun anew. Only its number is another.', windows: 'A part of Windows. Such parts come and go by themselves.',
  before: 'It comes and goes: it was already like this in an earlier picture.',
  brief: 'It ran only for a moment, while the earlier picture was taken.', program: 'It belongs to a program that was installed before and is so still. It was only opened, begun or ended.',
  state: 'It was there before and is there still. It was only started or ended.', update: 'A new version of something that was there before.',
  rights: 'Such a task may only be seen with administrator rights, and one of the two pictures was taken without them. So nothing can be said about it.',
  inside: 'It lies in the folder of a program that was there before.', count: 'Only how many files wait has changed.' };
/* earlier: the pictures taken before the first of the two. Each fact gets a reason to be left aside, or none. */
function sift(d, a, b, earlier = []) {
  const win = placesOf(b.folders).win, past = earlier.map((p) => new Map(p.things.map((t) => [key(t), t]))),
    facts = [
      ...d.came.map((now) => ({ what: 'came', now })), ...d.gone.map((was) => ({ what: 'gone', was })),
      ...d.changed.map(({ was, now, what }) => ({ what: 'changed', was, now, fields: what })), ...d.moved.map((x) => ({ what: 'moved', ...x })),
      ...d.again.map((x) => ({ what: 'again', ...x }))
    ];
  const here = atlas(b), there = atlas(a), lists = [a, b].map((p) => p.things.filter((t) => t.k === 'program')), one = (o) => {
      const t = o.t || o, k = low(title(t.name)) + '|' + makerKey(t.maker); return lists.some((l) => l.some((x) => twins(t, x))) ? k + '|' + low(versioned(t)) : k;
    }, old = new Set(lists[0].map(one)),
    still = new Set(lists[1].map(one)), staid = (o) => !!o && old.has(one(o)) && still.has(one(o)),
    owner = (f) => { const A = f.now ? here : there, t = f.now || f.was; return A.lent(t) ? null : A.whose(t); };
  const why = (f) => {
    const t = f.now || f.was, passing = t.k === 'run' || t.k === 'port'; if ((f.now && f.now.own) || (f.was && f.was.own)) return 'cease'; if (f.what === 'again') return 'again';
    const o = owner(f); if (o && !staid(o) && f.what === 'came') return ''; if (ofWindows(t, win) && (!f.was || ofWindows(f.was, win))) return 'windows';
    if (t.k === 'task' && ((f.what === 'came' && b.admin && !a.admin) || (f.what === 'gone' && a.admin && !b.admin)) && !past.some((p, i) => !earlier[i].admin && p.has(key(t)))) return 'rights';
    if (f.what === 'changed') {
      if (t.k === 'pending') return 'count'; if (t.k === 'program' || (f.fields.every((x) => x === 'at') && vague(f.was.at || '') === vague(f.now.at || ''))) return 'update';
      if (past.some((p) => { const o = p.get(key(t)); return o && f.fields.every((x) => flat(o[x]) === flat(f.now[x])); })) return 'before';
      if (f.fields.every((x) => x === 'on')) return 'state'; if (passing && staid(owner(f))) return 'program'; return '';
    }
    if (f.what === 'moved') return f.how === 'renewed' ? 'update' : f.how === 'passed on' && past.some((p) => p.has(key(f.now))) ? 'before'
      : passing && staid(owner(f)) && staid(there.whose(f.was)) ? 'program' : '';
    if (passing) {
      if (f.what === 'came' ? past.some((p) => p.has(key(t))) : past.some((p) => !p.has(key(t)))) return 'before'; if (t.once && f.what === 'gone') return 'brief';
      if (staid(owner(f))) return 'program';
    }
    if (t.k === 'folder') {
      if (staid(owner(f))) return 'inside'; if (/\\(microsoft|temp|packages\\microsoft[^\\]*)\\/i.test(t.at + '\\') && lies(t.at, placesOf(b.folders)).second) return 'windows';
    }
    return '';
  };
  const shown = [], left = []; for (const f of facts) { const w = why(f); if (w) left.push({ ...f, why: w }); else shown.push(f); } return { shown, left };
}

/* ==== whose is what =========================================================================================== */

/* What pip or npm has put in is called by the folder behind node_modules or site-packages, or stands behind -m. */
const tool = (u) => (/^-m (.+)/.exec(u) || /\\(?:node_modules|site-packages)\\(?:@[^\\]+\\)?([^\\]+)/i.exec(u) || [])[1] || '',
  RUNTIME = /\b(node\.?js|python|conda|anaconda|miniconda|miniforge|ruby|perl|php)\b/i,
  /* npm and pip themselves belong to Node.js and Python */
  GUEST = /^-m (?!pip$)|\\(node_modules\\(?!(npm|corepack)\\)|site-packages\\(?!pip\\)|scripts\\(?!pip[\d.]*\.exe$))/i;
/* the names under which a thing goes */
function names(t, win) {
  if (t.k === 'port' || t.k === 'path' || t.k === 'pending') return []; if (t.k === 'folder') return [t.name]; if (t.k === 'program') return [title(t.name)];
  const hand = !!t.at && (within(low(t.at), win) ? !t.maker || makerKey(t.maker).startsWith('microsoft') : carrying(t.at)),
    out = [
      t.k === 'run' ? (hand || (!t.at && carrying(t.name)) ? '' : stem(t.name)) : t.k === 'task' ? t.name.replace(/\\/g, ' ').replace(/S-1-5[-\d]+|\{[^}]*\}/gi, ' ') : t.name.replace(/\{[^}]*\}|_[0-9a-f]{16,}/gi, ' '),
      ...(t.uses || []).filter((u) => carried(u) && !carrying(u) && (!t.at || !within(low(t.at), win) || carrying(t.at))).map(stem), ...[t.at || '', ...(t.uses || [])].map(tool)
    ];
  if (t.k === 'service' || t.k === 'driver') out.push(t.says); if (!hand) { if (t.k === 'run' || t.k === 'start') out.push(t.says); out.push(t.product); } return out.filter(Boolean);
}
/* "Example Connector for Sync" goes by Example. What stands behind "for" is the name of another program. */
const own = (w) => { const i = w.indexOf('for'); return i > 0 && !w.slice(0, i).every(plain) ? i : w.length; };
/* every run of up to six neighbouring words, written together: this is where "Example Sync" is found in "ExampleSyncUpdateTask" */
const joined = new WeakMap(), beside = (w, s) => {
  for (let i = 0; i < w.length; i++) { let q = ''; for (let j = i; j < w.length && q.length < s.length; j++) if ((q += w[j]) === s) return [...w.slice(0, i), ...w.slice(j + 1)]; } return [];
};
function runs(w) {
  const had = joined.get(w); if (had) return had; const o = new Set(), end = own(w); joined.set(w, o);
  for (let i = 0; i < end; i++) { let s = ''; for (let j = i; j < Math.min(w.length, i + 6); j++) o.add((s += w[j])); } return o;
}

const wide = (p, places) => !p || places.list.some(([, top]) => p === top || top.startsWith(p + '\\')) || p.length <= 3;
function ownerOf(t) {
  const W = words(title(t.name)), M = makerWords(t.maker), rest = W.filter((w, i) => !(M.includes(w) && i < M.length)),
    /* A remover tells where a program lies if nothing else does, or if it lies there too. The remover of a game is often the shop it came from, and that one lives on. */
    [at, icon, rem] = [t.at, t.icon, t.remove].map((p) => (full(p) ? low(p) : '')), up = (p) => p.slice(0, p.lastIndexOf('\\')),
    near = rem && (/\\\{[0-9a-f-]{36}\}/.test(rem) || (at ? within(rem, at) : !icon || within(rem, up(icon)) || (/\.exe$/.test(icon) && within(icon, up(rem))))) ? rem : '';
  return {
    id: t.id, name: title(t.name), maker: t.maker || '', mk: makerKey(t.maker), W, rest, own: rest.slice(0, own(rest)).filter((w) => !plain(w)),
    key: /^\{/.test(t.key || '') ? (t.key.match(/^\{[^}]*\}/) || [''])[0] : t.store ? t.key : '', part: !!t.part, dead: !!t.dead, seats: [at].filter(Boolean),
    paths: [at, icon, near].filter(Boolean), near, vers: [digits(words(t.version || '')), digits(words(t.name))].filter(Boolean),
    exes: [icon, near].filter((p) => /\.exe$/.test(p)).map(stem).filter((e) => !plain(words(e)[0]) && !HAND.has(e)), t
  };
}

/*
 * The atlas of a picture: for every thing, to which program it belongs, how surely, and by what it is known. With a scope S, S is one of the
 * owners, and the programs that are part of it no longer stand against it.
 */
function atlas(pic, S = null) {
  if (!S && pic.atlas) return pic.atlas;
  const places = placesOf(pic.folders), win = places.win, P = pic.things, owners = P.filter((t) => t.k === 'program' && !(S && S.member(t))).map(ownerOf);
  if (S) { owners.unshift(S); S.unsure = []; }
  /* If one of two has gone and both had the same remover, it is the one that is still there who needs it. */
  if (S && S.near && owners.some((o) => o !== S && o.near === S.near)) { const n = low(stem(S.near)); S.paths = S.paths.filter((p) => p !== S.near); S.exes = S.exes.filter((e) => e !== n); }
  /* Two versions of one program side by side: what carries a number belongs to the one whose number it is. */
  for (const o of owners) { let n = o.W.length; while (n > 1 && number(o.W[n - 1])) n--; o.core = tight(o.W.slice(0, n)); }
  const pair = (x, o) => x !== o && !x.part && x.core === o.core && (sameMaker(x.mk, o.mk) || !x.mk || !o.mk); for (const o of owners) o.paired = !!(o.vers || []).length && owners.some((x) => pair(x, o));
  const fitting = (o, n) => !n || o.vers.some((v) => v.startsWith(n) || n.startsWith(v)), agrees = (o, w) => !o.paired || fitting(o, digits(w)),
    /* of all names of a thing only one may carry the number: the service is called "postgresql-x64-16", and in its file stands "PostgreSQL" */
    goes = (o, t) => { const l = o.paired ? (W.get(t) || []).map(digits).filter(Boolean) : []; return !l.length || l.some((n) => fitting(o, n)); };
  /* A word marks an owner only if nobody else goes by it. So it is counted who uses which word. */
  const use = new Map(), note = (w, who) => { if (!use.has(w)) use.set(w, new Set()); use.get(w).add(who); }, W = new Map();
  for (const t of P) {
    const n = names(t, win).map(words); W.set(t, n); if (t.k === 'folder') continue;
    const who = ofWindows(t, win) ? 'windows' : makerKey(t.maker) || (t.k === 'program' ? 'p:' + low(title(t.name)) : '');
    if (who) for (const l of n) for (const w of l.slice(0, own(l))) note(w, who);
  }
  const keyed = new Map(), exact = new Map(), filed = new Map(), enter = (m, k, o) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(o); }, shared = new Map();
  for (const o of owners) for (const w of new Set(o.W.filter((x) => !plain(x)))) shared.set(w, (shared.get(w) || new Set()).add(o.name.toLowerCase() + o.mk));
  const alone = (w, o) => {
    const by = [...(use.get(w) || [])];
    return (o.typed && o.W.length === 1)
      || ((shared.get(w) || new Set()).size < 2 && (o.mk ? by.every((u) => sameMaker(u, o.mk) || u === 'p:' + low(o.name)) : by.length < 2 && by[0] !== 'windows'));
  };
  const wholes = new Map(); for (const o of owners) enter(wholes, tight(o.W), o);
  /* the beginning of one name may be the whole of another, or its beginning as well. Then it tells of neither */
  const others = (w, o) => [...(wholes.get(tight(w)) || []), ...owners.filter((x) => [x.W, x.rest].some((y) => y.length > w.length && w.every((z, i) => y[i] === z)))].some(
    (x) => x !== o && x.name.toLowerCase() !== o.name.toLowerCase() && !(o.paired && pair(x, o))
  );
  for (const o of owners) {
    o.keys = new Set();
    const add = (w, whole) => {
      const k = tight(w); if (!k || (o.mk && k === o.mk && !o.typed && k !== tight(o.W))) return; if (whole || k.length < 3 || number(k)) enter(exact, k, o);
      else { enter(keyed, k, o); o.keys.add(k); }
    };
    const telling = o.own.filter((w) => alone(w, o)); if (o.W.length === 1 && !o.typed && !telling.length) add(o.W, true); else add(o.W);
    if (o.W.length > 1 && number(o.W.at(-1))) {
      let w = o.W; while (w.length > 1 && number(w.at(-1))) w = w.slice(0, -1); if (!w.every(plain) && !others(w, o)) add(w, w.length === 1 && !telling.length);
    }
    for (let n = 2; n < o.W.length; n++) {
      const w = o.W.slice(0, n); if (w.some((x) => telling.includes(x)) || w.filter((x) => o.rest.includes(x)).length > 1) { if (!others(w, o)) add(w); }
    }
    for (let n = 2; n <= o.rest.length; n++) if (o.rest.slice(0, n).some((x) => !plain(x)) && !others(o.rest.slice(0, n), o)) add(o.rest.slice(0, n));
    /* one short word of several tells too little as long as nobody knows the maker: "Far" of Far Cry */
    if (!o.ids) for (const w of telling) if (w.length > (o.mk || o.own.length < 2 ? 2 : 3)) add([w]); for (const e of o.exes) enter(filed, tight(words(e)), o); for (const k of o.more || []) enter(keyed, k, o);
  }
  /* the folders of each owner: where it says it is, and what is called like it */
  const homes = new Map(), home = (p, o) => { p = low(p).replace(/\\$/, ''); if (!wide(p, places)) enter(homes, p, o); }, folders = P.filter((t) => t.k === 'folder'), fits = (n, o) => {
    const w = words(n);
    for (let k = w.length; k; k--) { if (!w.slice(k).every(plain)) break; const s = tight(w.slice(0, k)); if (o.keys.has(s) || [exact, filed].some((m) => (m.get(s) || new Set()).has(o))) return agrees(o, w); }
    return false;
  }, makers = new Set(owners.map((o) => o.mk).filter((m) => m.length > 2)), ofMaker = (n, mk) => !!mk && named(tight(makerWords(n)), mk);
  for (const o of owners) {
    for (const p of o.homes || []) home(p, o);
    for (const p of o.paths) {
      const l = lies(p, places), n1 = l.first && base(l.first), n2 = l.second && base(l.second); if (l.where === 'windows') continue; if (o.paired && o.seats.includes(p)) home(p, o); if (n1 && fits(n1, o)) home(l.first, o);
      else if (n2 && (fits(n2, o) || (o.key && n2.includes(o.key)))) home(l.second, o); else o.unsure = [...(o.unsure || []), p];
    }
  }
  const taken = (p) => { for (let q = p; q.includes('\\'); q = q.slice(0, q.lastIndexOf('\\'))) if (homes.has(q)) return homes.get(q); return null; };
  const alien = (d, o) => owners.some((x) => x !== o && x.paths.some((q) => within(q, d))), wish = [];
  /* who comes first must not take it all: each says what it would like, and then all of them get it */
  for (const o of owners) for (const p of o.unsure || []) {
    /* A picture or a remover that lies deeper tells of the program's folder: the one inside the maker's folder, or else the outermost in which nobody else is. */
    const l = lies(p, places);
    if (l.where === 'program' || l.where === 'local') {
      const d = [ofMaker(base(l.first), o.mk) ? '' : l.first, l.second].find((q) => q && q !== p && !PLAINFILE.test(q) && !taken(q) && !alien(q, o) && (!o.seats.includes(p) || p.split('\\').length - q.split('\\').length < 2)); if (d) { wish.push([d, o]); continue; }
    }
    const seat = o.seats.includes(p), dir = seat ? p : p.slice(0, p.lastIndexOf('\\')); if (!taken(dir) && !ofMaker(base(dir), o.mk)) wish.push([dir, o]);
    else if (seat && !wide(p, places) && !ofMaker(base(p), o.mk)) wish.push([p, o]); } for (const [d, o] of wish) home(d, o);
  const dirs = new Set(folders.map((t) => low(t.at))), kept = new Set(P.filter((t) => ofWindows(t, win)).flatMap((t) => [t.at, ...(t.uses || [])]).filter(full).map((p) => lies(p, places).first));
  /* a folder inside the folder of Windows in which nothing of Windows lies, as some agents and watchers make it */
  const lodger = (l) => l.where === 'windows' && !!l.first && !PLAINFILE.test(l.first) && !kept.has(l.first) && !/\\(system32|syswow64|temp|installer|winsxs|servicing|systemapps)$/.test(l.first);
  for (const t of P) if (t.k !== 'folder') for (const p of [t.at, t.in, ...(t.uses || [])]) if (full(p)) {
    const l = lies(p, places), q = low(p); if (lodger(l)) dirs.add(l.first);
    if (l.where !== 'windows') for (const d of [l.first, l.second]) if (d && (d !== q || ((t.k === 'pending' || t.k === 'path' || p === t.in) && !PLAINFILE.test(d)))) dirs.add(d);
  }
  for (const deep of [false, true]) for (const p of dirs) {
    const l = lies(p, places), n = base(p); if (!!l.second !== deep || (deep && p !== l.second)) continue; const w = words(n);
    if (n.startsWith('{')) { for (const o of owners) if (o.key && n === o.key) home(p, o); continue; }
    for (let k = w.length; k; k--) {
      if (!w.slice(k).every(plain)) break; const s = tight(w.slice(0, k)), sure = [...(keyed.get(s) || []), ...(exact.get(s) || [])], /* where a program lies it says itself; only its data may be called like its file */ hit = new Set(sure.length || homes.has(p) || l.where === 'program' ? sure : filed.get(s)); if (!hit.size) continue;
      if (!deep || s.length > 4 || l.where === 'program' || ofMaker(base(l.first), [...hit][0].mk)) {
        const over = deep && taken(l.first); for (const o of hit) if ((!over || over.has(o)) && agrees(o, w)) home(p, o);
      }
      break;
    }
    /* one folder for all versions, and in it one for each, called only by its number */
    if (deep && /^\d[\d.]*$/.test(n)) for (const o of taken(l.first) || []) if (o.paired && agrees(o, w)) home(p, o);
    if (!deep || !homes.has(p)) for (const o of owners) if (o.key && !o.key.startsWith('{') && n === o.key) home(p, o);
  }
  /* who lives in the very folder that was asked for is no stranger to it */
  if (S && S.exactly) for (const [p, h] of homes) if (S.homes.some((q) => within(p, q))) for (const o of h) if (o !== S) o.same = S;
  /* A folder in which only this one lives, beside folders with names that say nothing (Update, bin), is this one's as a whole. */
  if (S && !S.exactly) for (const p of [...homes.keys()]) {
    if (!homes.get(p).has(S)) continue; const l = lies(p, places);
    if (!l.second || p !== l.second || ['windows', 'documents', 'own', 'drive', 'elsewhere'].includes(l.where) || homes.has(l.first) || PLAINFILE.test(base(l.first))) continue;
    if (owners.some((o) => o !== S && (ofMaker(base(l.first), o.mk) || o.paths.some((q) => within(q, l.first))))) continue;
    if ([...dirs].every((d) => !within(d, l.first) || d === l.first || (homes.has(d) ? homes.get(d).has(S) : words(base(d)).every(plain)))) home(l.first, S);
  }
  const hostOf = (t) => !!t.at && (within(low(t.at), win) || carrying(t.at));
  /* the best claim on a thing: its place first, then its name, then its maker. { score, who: [owners], by, key } */
  const claim = new Map(), also = new Map(), better = (t, c) => {
    const o = claim.get(t); if (!o || c.score > o.score) claim.set(t, c); else if (c.score === o.score) for (const w of c.who) if (!o.who.includes(w)) o.who.push(w);
  };
  const byPlace = (p) => {
    for (let q = low(p); q.includes('\\'); q = q.slice(0, q.lastIndexOf('\\'))) { const h = homes.get(q); if (h) return { who: [...h], at: q, deep: q.split('\\').length }; } return null;
  };
  const heads = new Set([...keyed.keys()].map((k) => k.slice(0, 3)));
  /* clear: what stands beside the name says nothing of its own. "Example Helper" goes by Example; "ExampleIt" or "Example Commander" may be quite another thing. */
  const quiet = (x, o) => plain(x) || COMPANY.has(x) || x.length < 2 || o.W.includes(x) || makerWords(o.maker).includes(x) || /^(?=.*\d)[0-9a-f]{6,}$/.test(x);
  const byName = (t) => {
    let best = null; const take = (hit, k, w, rest) => {
      const who = hit ? [...hit].filter((o) => goes(o, t)) : []; if (!who.length || (best && k.length < best.key.length)) return;
      const clear = rest.every((x) => who.some((o) => quiet(x, o))) || who.some((o) => o.W.length > 1 && k === tight(o.W)), b = { who, key: k, whole: !rest.length, clear };
      if (!best || k.length > best.key.length || (clear && !best.clear)) best = b; else if (k === best.key && clear === best.clear) { best.whole ||= b.whole; for (const o of who) if (!best.who.includes(o)) best.who.push(o); }
    };
    for (const w of W.get(t) || []) {
      const all = tight(w); take(exact.get(all), all, w, []); if (!best || best.key.length < all.length) take(filed.get(all), all, w, []); for (const s of runs(w)) if (keyed.has(s)) take(keyed.get(s), s, w, beside(w, s));
      for (const x of new Set([...w, all])) if (x.length > 3 && !plain(x) && heads.has(x.slice(0, 3))) for (let i = x.length - 1; i > 2; i--) {
        const hit = keyed.get(x.slice(0, i)), end = x.slice(i); if (hit && (plain(end) || COMPANY.has(end) || end.length < 4 || i > 7)) { /* "mysqld" goes by MySQL, but "farm" does not go by Far */ take(hit, x.slice(0, i), w, [...(x === all ? [] : w.filter((y) => y !== x)), end.length < 2 && i < 5 ? '?' + end : end]); break; }
      }
    }
    return best;
  };
  const makerOf = (t) => (hostOf(t) && makerKey(t.maker).startsWith('microsoft') ? '' : makerKey(t.maker)), ofPlace = new Map(), makerPlace = (p) => {
    const l = lies(p, places); if ((l.where === 'windows' && !lodger(l)) || !l.first) return '';
    if (!ofPlace.has(l.first)) { const m = tight(makerWords(base(l.first))); ofPlace.set(l.first, [...makers].find((x) => named(x, m)) || ''); } return ofPlace.get(l.first);
  };
  function look(t) {
    if (t.k === 'port') return; if (S && S.ids && S.ids.has(key(t))) better(t, { score: 300, who: [S], by: 'came' });
    if (S && S.member && t.k === 'program' && S.member(t)) return better(t, { score: 300, who: [S], by: 'listed' });
    if (t.k === 'program') { const o = owners.find((x) => x.id === t.id); return o && better(t, { score: 200, who: [o], by: 'itself' }); }
    if (S && S.known && S.known.has(key(t))) better(t, { score: 90, who: [S], by: 'known' });
    if (S && S.knows && t.k === 'run') { const n = S.knows(t); if (n) better(t, { score: n, who: [S], by: n > 80 ? 'known' : 'called' }); } if (S && S.came && S.came.has(key(t))) better(t, { score: 90, who: [S], by: 'came' });
    const uses = (t.uses || []).filter(full), hand = !!t.at && carrying(t.at), at = t.at && byPlace(t.at), windows = ofWindows(t, win);
    /* What Node.js or Python carries out for somebody, and what was put into their folders, is theirs only as long as nothing says whose it is. */
    const other = (p) => { const h = byPlace(p); return !h || !h.who.some((o) => at.who.includes(o)); },
      guest = !!at && ((at.who.every((o) => RUNTIME.test(o.name)) && [t.at, ...(t.uses || [])].some((u) => GUEST.test(u))) || (hand && [t.in, ...uses].some((p) => full(p) && other(p))));
    if (at && !(windows && at.who.every((o) => !o.exactly))) better(t, { score: guest ? 61 : 120 + at.deep, who: at.who, by: 'place', at: at.at, guest });
    const home = t.in && byPlace(t.in); if (home) better(t, { score: 84, who: home.who, by: 'in', at: home.at });
    /* A program that is given another program's file to carry out does that one's work. If it is only given its folder or a file to read, it may be a part
       of it or somebody's editor: then what started it will tell, and until then it is no more than a guess, and for a tool of Windows not even that. */
    for (const u of uses) {
      const h = byPlace(u); if (!h || (at && h.at === at.at)) continue; const c = { score: 140 + h.deep, who: h.who, by: 'works', at: h.at }; if (hand || carried(u)) better(t, c);
      else { if (t.k === 'run') also.set(t, { ...c, score: 95 + h.deep }); if (!at && !hostOf(t)) better(t, { ...c, score: 38 }); }
    }
    if (t.family) for (const o of owners) if (o.key === t.family) better(t, { score: 130, who: [o], by: 'place' });
    for (const g of (t.uses || []).filter((u) => u.startsWith('{'))) for (const o of owners) if (o.key === g) better(t, { score: 100, who: [o], by: 'number' });
    if (t.k === 'folder' || t.k === 'path' || t.k === 'pending') {
      if (!claim.has(t)) { const m = makerPlace(t.at || ''); if (m) better(t, { score: 40, who: owners.filter((o) => sameMaker(o.mk, m)), by: 'maker' }); } return;
    }
    const n = windows ? null : byName(t), mk = makerOf(t);
    if (n) {
      const against = mk && n.who.every((o) => o.mk && !sameMaker(o.mk, mk)), clear = n.clear || (mk && (n.who.some((o) => sameMaker(o.mk, mk)) || makerWords(t.maker).includes(n.key) || (n.key.length > 3 && mk.startsWith(n.key))));
      /* another maker and only a part of the name: that is somebody else */
      const inner = at && !guest && !hand && clear && !against && n.whole && S && S.typed && n.key === tight(S.W) && !at.who.some((o) => o === S || o.keys.has(n.key) || tight(o.W).startsWith(n.key));
      if (inner) better(t, { score: 121 + at.deep, who: [S, ...at.who], by: 'name', key: n.key }); else if (clear || !against) better(
        t, { score: !clear || (against && !(n.whole && n.key.length > 4)) ? 35 : 60 + Math.min(20, n.key.length) + (n.whole ? 3 : 0), who: n.who, by: 'name', key: n.key, against: against ? t.maker : '', loose: !clear, firm: n.whole || n.who.some((o) => [o.W, o.rest].some((w) => w.length > 1 && n.key === tight(w))) }
      );
    }
    if (!windows) {
      /* who made Node.js or Python does not tell whose work it does */
      const m = hand ? [t.at, ...uses].map(makerPlace).find(Boolean) : mk || (t.at ? makerPlace(t.at) : '') || uses.filter(carried).map(makerPlace).find(Boolean);
      if (m) {
        const who = owners.filter((o) => sameMaker(o.mk, m)); if (who.length) better(t, { score: 40, who, by: 'maker' });
        else if (mk && !claim.has(t)) better(t, { score: 30, who: [], by: 'maker' });
      }
    }
  }
  P.forEach(look);
  /* If only a name was given, its finds may tell the maker, and so may the folder around its own one: then what else comes from that maker can be judged too. */
  if (S && !S.mk && !S.ids && !S.exactly) {
    const m = new Map(), signed = new Map(); for (const t of P) if (t.maker && !makerKey(t.maker).startsWith('microsoft')) signed.set(makerKey(t.maker), t.maker);
    for (const [p, h] of homes) if (h.has(S) && h.size === 1) {
      const l = lies(p, places), n = p === l.second && ['program', 'common', 'data', 'local', 'settings'].includes(l.where) ? tight(makerWords(base(l.first))) : '';
      if (signed.has(n)) m.set(n, signed.get(n));
    }
    for (const [t, c] of claim) if (c.who[0] === S && c.score >= 60 && t.maker && !hostOf(t) && !makerKey(t.maker).startsWith('microsoft')) m.set(makerKey(t.maker), t.maker);
    if (m.size === 1) { [[S.mk, S.maker]] = m; makers.add(S.mk); ofPlace.clear(); P.forEach((t) => { if (!claim.has(t) || claim.get(t).score < 60) look(t); }); }
  }
  /* What is surely known by its name tells of a folder too, if nobody else has it: the folder of its program is then its own. And what comes from its
     maker is as sure, if that maker has nothing else here. */
  const only = S && S.mk && !S.mk.startsWith('microsoft') && !owners.some((o) => o !== S && !o.part && sameMaker(o.mk, S.mk));
  if (S && !S.exactly) for (let turn = 0; turn < 4; turn++) { let more = false; for (const [t, c] of claim) {
    if ((c.score < 60 && !(only && c.by === 'maker' && c.score === 40)) || c.who[0] !== S || c.who.length > 1 || c.by === 'place' || t.k === 'folder' || t.k === 'program' || (t.k === 'run' && ['known', 'called'].includes(c.by))) continue;
    for (const p of [hostOf(t) ? '' : t.at, ...(t.uses || [])]) {
      if (!full(p) || byPlace(p)) continue; const l = lies(p, places); if (['windows', 'documents', 'drive', 'elsewhere'].includes(l.where) && !(l.where === 'drive' && l.second)) continue;
      /* the folder of all that npm or pip has put in is nobody's own; the one of this tool in it is */
      const pack = /^.*?\\(?:node_modules|site-packages)\\(?:@[^\\]+\\)?[^\\]+/i.exec(p), d = pack ? low(pack[0]) : GUEST.test(p) ? '' : l.first && (makerPlace(p) || l.where === 'common' || l.where === 'own' ? l.second : l.first);
      if (!d || PLAINFILE.test(base(d)) || wide(d, places) || (ofMaker(base(d), S.mk) && owners.some((o) => o !== S && sameMaker(o.mk, S.mk)))) continue; home(d, S); more = true;
    }
  }
    /* A program may call itself otherwise in its folders: "Example Hub" lies in EXHUB. What its own folder is called is then a name of it too. */
    for (const [p, h] of [...homes]) {
      const l = lies(p, places); if (!h.has(S) || h.size > 1 || (p !== l.first && p !== l.second) || !['program', 'local'].includes(l.where) || PLAINFILE.test(base(p))) continue;
      let w = words(base(p));
      for (let n = 1; n < w.length; n++) if (S.mk && named(tight(w.slice(0, n)), S.mk)) { w = w.slice(n); break; }
      while (w.length > 1 && plain(w.at(-1))) w = w.slice(0, -1);
      const k = tight(w); if (k.length < 4 || w.every(plain) || keyed.has(k) || exact.has(k) || (S.mk && sameMaker(k, S.mk))) continue; enter(exact, k, S);
      for (const d of dirs) { const m = lies(d, places); if (!homes.has(d) && (d === m.first || (d === m.second && !taken(m.first))) && fits(base(d), S)) { home(d, S); more = true; } }
    }
    if (!more) break; P.forEach((t) => { if (!claim.has(t) || claim.get(t).score < 60) look(t); }); }
  /* What Windows has set up for a device, and what is known only by its maker or by one word of its name, belongs to the device. "Intel" is the maker of half the computer.
     Windows also brings drivers of many makers along for devices that are not there; those do not run. */
  const theirs = new Set(P.filter((s) => s.k === 'service' && s.device && s.pid).map((s) => s.pid)), device = (t) => !!t.device || (t.k === 'run' && !!(t.pids || []).length && t.pids.every((p) => theirs.has(p)));
  for (const [t, c] of claim) if ((c.by === 'maker' || (c.by === 'name' && !c.firm)) && c.score >= 40 && (device(t) || (t.k === 'driver' && !t.on))) { c.score = 40; c.device = true; }
  if (only) for (const c of claim.values()) if (c.by === 'maker' && c.score === 40 && c.who[0] === S && !c.device) c.score = 60;
  /* A folder of data whose name only begins like it is no more than a guess. */
  if (S && !S.exactly) for (const t of folders) if (!claim.has(t) && ['own', 'documents', 'settings', 'local', 'data'].includes(t.where)) {
    const w = words(t.name);
    for (let k = w.length - 1; k > 0; k--) { const s = tight(w.slice(0, k)); if (s.length > 5 && S.keys.has(s)) { claim.set(t, { score: 34, who: [S], by: 'begins' }); break; } }
  }
  /* A program whose place is hidden is known by the name of its file, if a file of that name lies with the owner. */
  const files = new Map(); for (const [t, c] of claim) if (c.score >= 60 && c.who.length === 1 && t.at && !hostOf(t)) enter(files, low(base(t.at)), c.who[0]);
  for (const t of P) if (t.k === 'run' && t.hidden && (!claim.has(t) || claim.get(t).score < 60)) {
    const h = files.get(low(t.name)), mute = words(stem(t.name)).every(plain) || /^(crashpad|unins)/i.test(t.name);
    if (h && h.size === 1) better(t, { score: mute ? 36 : 65, who: [...h], by: 'file' });
  }
  /* what a program has started belongs to it, if it is nobody's else; and a port belongs to the one who holds it */
  const byPid = new Map(); for (const t of P) if (t.k === 'run') for (const p of t.pids || []) byPid.set(p, t); const serving = new Map();
  for (const t of P) if (t.k === 'service' && t.pid) serving.set(t.pid, [...(serving.get(t.pid) || []), t]);
  for (const t of P) if (t.k === 'run' && (!claim.has(t) || claim.get(t).score < 60)) for (const p of t.pids || []) {
    const s = serving.get(p);
    if (
      s && s.every((x) => claim.has(x) && claim.get(x).score >= 60 && claim.get(x).who[0] === claim.get(s[0]).who[0])
    ) better(t, { score: 88, who: [claim.get(s[0]).who[0]], by: 'service', at: s[0].says || s[0].name });
  }
  for (const [t, c] of also) {
    const up = (t.up || []).map((p) => byPid.get(p));
    if (up.length && up.every((u) => u && claim.has(u) && claim.get(u).score >= 60 && claim.get(u).who.some((o) => c.who.includes(o)))) claim.set(t, c);
  }
  for (let turn = 0; turn < 12; turn++) {
    let more = false;
    for (const t of P) {
      if (t.k !== 'run' || (claim.has(t) && claim.get(t).score >= 36)) continue; if (!hostOf(t) && t.maker) continue;
      if (hostOf(t) && (t.uses || []).some((u) => full(u) && !within(low(u), win))) continue; const up = (t.up || []).map((p) => byPid.get(p));
      if (
        !up.length || !up.every((u) => u && u !== t && claim.has(u) && claim.get(u).score >= 60 && claim.get(u).who.length === 1 && claim.get(u).who[0] === claim.get(up[0]).who[0])
      ) continue;
      /* what Node.js starts is not of Node.js; but what a program starts with a runtime of its own is */
      if (up.some((u) => carrying(u.name) && claim.get(u).by === 'place' && (claim.get(u).guest || RUNTIME.test(claim.get(u).who[0].name)))) continue; better(t, { score: 70, who: [claim.get(up[0]).who[0]], by: 'parent', at: up[0].name });
      more = true;
    }
    if (!more) break;
  }
  for (const t of P) if (t.k === 'port') {
    const c = (t.pids || []).map((p) => byPid.get(p)).filter(Boolean).map((r) => claim.get(r)).find(Boolean); if (c) better(t, { ...c, who: [...c.who], by: 'port', at: t.by });
  }
  /* a folder in which nothing lies but what belongs to one owner is that owner's */
  const inner = new Map(); for (const t of folders) { const l = lies(t.at, places); if (l.second && low(t.at) === l.second) inner.set(l.first, [...(inner.get(l.first) || []), t]); }
  for (const t of folders) {
    const c = claim.get(t), kids = inner.get(low(t.at)); if ((c && c.score >= 60) || !kids) continue; const o = claim.get(kids[0]);
    if (
      o && o.score >= 60 && o.who.length === 1 && kids.every((k) => claim.has(k) && claim.get(k).score >= 60 && claim.get(k).who.length === 1 && claim.get(k).who[0] === o.who[0])
    ) claim.set(t, { score: 62, who: [o.who[0]], by: 'holds' });
  }
  if (S) for (const c of claim.values()) if (c.who.includes(S) && c.who.length > 1) c.who = c.who.filter((o) => o.same !== S);
  const A = { owners, claim, homes, places, win, byPid, serving, hostOf, byPlace, inner, device, lent: (t) => !!(claim.get(t) || {}).guest, whose: (t) => {
    const c = claim.get(t); return c && c.score >= 60 && c.who.length ? c.who[0] : null;
  } };
  if (!S) Object.defineProperty(pic, 'atlas', { value: A, enumerable: false }); return A;
}
const PLAINFILE = /\.[a-z0-9]{1,4}$/i;

/* ==== what is meant ============================================================================================== */

/* the named thing, from what the person chose: { program: id } | { word } | { folder } | { ids: [...], name } */
function scopeOf(way, pics) {
  const S = { id: 'scope', way, homes: [], seats: [], paths: [], exes: [], W: [], rest: [], own: [], maker: '', mk: '', key: '', member: () => false };
  if (way.program) {
    let t = null; for (const p of pics) if ((t = p.things.find((x) => x.k === 'program' && x.id === way.program))) break; t ||= way.entry;
    if (!t) throw new Error('This program is in none of the pictures.'); const o = ownerOf(t), name = low(o.name), other = new Set();
    /* another version that stood beside it in one picture is another installation */
    for (const p of pics) { const l = p.things.filter((x) => x.k === 'program'); if (l.some((x) => x.id === t.id)) for (const x of l) if (twins(t, x)) other.add(x.id); }
    const mine = (x) => { const n = digits(words(x.name)); return !other.size || !n || o.vers.some((v) => v.startsWith(n) || n.startsWith(v)); };
    Object.assign(S, o, { id: 'scope', t: undefined, program: t.id, listed: t, ...(other.size ? { name: versioned(t) } : {}) });
    /* the same program under the number of another version, and the hidden parts that came with it */
    S.member = (x) => x.id === t.id || (!other.has(x.id) && low(title(x.name)) === name && (sameMaker(makerKey(x.maker), o.mk) || !x.maker || !o.maker))
      || (x.part && sameMaker(makerKey(x.maker), o.mk) && low(title(x.name)).startsWith(name + ' ') && mine(x));
    return S;
  }
  S.self = !!(way.word && /^\s*(epimystic\s+)?cease\s*$/i.test(way.word)) || !!(way.folder && within(low(__dirname), low(way.folder).replace(/\\+$/, '')));
  if (way.folder) {
    const f = low(way.folder).replace(/\\+$/, ''); if (!full(f + '\\') || f.length < 4) throw new Error('A whole drive is too much to ask for. Name a folder on it.');
    if (pics.some((p) => wide(f, placesOf(p.folders)))) throw new Error('This folder holds the things of many programs. Name the one inside it that you mean.');
    if (pics[0].things.some((t) => t.at && within(low(t.at), f) && ofWindows(t, placesOf(pics[0].folders).win))) throw new Error('Parts of Windows itself lie in this folder. They are meant to stay.');
    return Object.assign(
      S, { name: base(way.folder.replace(/\\+$/, '')), homes: [f], exactly: true, folder: way.folder, member: (x) => [x.at, x.icon, x.remove].some((p) => p && within(low(p), f)) }
    );
  }
  if (way.ids) {
    const from = pics.find((p) => p.id === way.from), ids = new Set(way.ids), T = way.things || (from || pics[0]).things.filter((t) => ids.has(key(t))),
      progs = T.filter((t) => t.k === 'program').map(ownerOf), own = progs.map((o) => o.id);
    return Object.assign(
      S,
      {
        name: way.name, maker: progs[0] ? progs[0].maker : way.maker || '', mk: makerKey(progs[0] ? progs[0].maker : way.maker || ''), ids, W: words(title(way.name)),
        rest: words(title(way.name)), own: words(title(way.name)).filter((w) => !plain(w)), homes: T.filter((t) => t.k === 'folder').map((t) => low(t.at)),
        seats: progs.flatMap((o) => o.seats), paths: progs.flatMap((o) => o.paths), exes: progs.flatMap((o) => o.exes), more: [], key: progs[0] ? progs[0].key : '',
        member: (x) => own.includes(x.id) || progs.some((o) => low(title(x.name)) === low(o.name) && sameMaker(makerKey(x.maker), o.mk))
      }
    );
  }
  const bare = String(way.word).trim().replace(/\.(exe|msi|lnk|dll|sys)$/i, ''), w = words(bare);
  if (
    !w.length || (w.length === 1 && w[0].length < 2) || w.every(plain)
  ) throw new Error(`"${way.word}" fits too many things. Say more exactly what should be over: the name of a program or a folder.`);
  const k = tight(w);
  /* The name may begin with its maker, as in "Google Drive". A maker that the pictures know is taken for one; otherwise the word would stand for everything of that maker. */
  const makers = new Map(); for (const p of pics) for (const t of p.things) if (t.maker) makers.set(makerKey(t.maker), t.maker); let maker = '';
  for (let n = w.length; n && !maker; n--) {
    const head = tight(w.slice(0, n));
    if (head.length > 2) for (const [m, name] of makers) {
      const rest = makerWords(name).slice(n); if (m === head || (head.length > 3 && m.startsWith(head) && (rest.every(plain) || m.length - head.length < 4))) { maker = name; break; }
    }
  }
  return Object.assign(S, ownerOf({ name: bare, maker }), { id: 'scope', t: undefined, name: way.word.trim(), typed: true, member: (x) => tight(words(title(x.name))) === k || tight(words(versioned(x))) === k });
}
/* The programs that are listed now or were in an earlier picture, each once. Two versions that stood side by side are two, and then the version stands in the name. */
function listed(pics) {
  const out = new Map(), of = (t) => low(title(t.name)) + '|' + makerKey(t.maker), all = pics.map((p) => p.things.filter((t) => t.k === 'program' && !t.part)), two = new Set();
  for (const l of all) { const had = new Map(); for (const t of l) { const k = of(t), o = had.get(k); if (o && twins(o, t)) two.add(k); had.set(k, t); } }
  all.forEach((l, n) => { for (const t of l) {
    const name = two.has(of(t)) ? versioned(t) : title(t.name), id = low(name) + '|' + makerKey(t.maker); if (!out.has(id)) out.set(id, { way: { program: t.id }, name, maker: t.maker || '', now: n === 0, seen: pics[n].at });
  } });
  return [...out.values()];
}
/* Are there pictures from before and from after a program came, then what came together with it is known, also under a name that tells nothing. */
function arrival(S, pics) {
  const has = (p) => p.things.some((t) => t.k === 'program' && S.member(t)); if (!S.program) return null;
  for (let i = pics.length - 1; i > 0; i--) if (!has(pics[i]) && has(pics[i - 1])) {
    const b = pics[i - 1], own = new Set(b.things.filter((t) => t.k === 'program' && S.member(t)).map(key)), g = between(pics[i], b, pics.slice(i + 1)).came.find((x) => x.ids.some((k) => own.has(k))); return new Set(g ? g.ids : []);
  }
  return null;
}
/* What a person may mean by a word. rank 0: this is its name, also without its maker and its version ("chrome" is Google Chrome). All others only come near:
   "Opera" is not Opera GX. Whoever has removed the one must not get an answer about the other, so these are asked back. */
const EDITION = set('x bit amd arm win user users version edition stable release en us uk');
function choices(word, pics) {
  const want = low(String(word || '').normalize('NFKC').trim()), k = tight(words(want)), out = []; if (!want) return [];
  for (const c of listed(pics)) {
    const l = low(c.name), W = words(c.name), M = makerWords(c.maker), n = M.every((w, i) => W[i] === w) ? M.length : 0, cores = new Set();
    for (const w of [W, W.slice(n)]) for (let i = w.length; i; i--) { if (i === W.length || !w.slice(0, i).every(plain)) cores.add(tight(w.slice(0, i))); if (!number(w[i - 1]) && !EDITION.has(w[i - 1])) break; }
    const rank = l === want || (k && cores.has(k)) || (/\d/.test(want) && l.startsWith(want + '.')) ? 0 : l.startsWith(want) ? 1 : runs(W).has(k) ? 2 : l.includes(want) ? 3 : low(c.maker).includes(want) ? 4 : 9;
    if (rank < 9) out.push({ ...c, rank });
  }
  return out.sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : 1));
}

/* ==== the verdict ================================================================================================= */

/* The one rule. runs: active now. undoing: the taking apart itself is not finished. again: it will be started by something. open: it can still be opened,
   because it was never closed. perhaps: something that may belong to it is active. maybe: something that may belong to it will start. blind: what is needed to
   say so could not be seen. known: it is certain that it was once there. */
function judge({ runs = 0, undoing = 0, again = 0, open = 0, perhaps = 0, maybe = 0, blindNow = 0, blind = 0, known = false }) {
  if (runs || undoing) return 'partly'; if (perhaps || blindNow) return 'unknown'; if (again || open) return 'resting'; if (maybe || blind || !known) return 'unknown'; return 'ended';
}
const HEAD = { ended: 'Ended', partly: 'Partly ended', none: 'Not ended', resting: 'Only resting', unknown: 'Not enough to tell' };

const DAY = 864e5, clock = (ms) => {
  const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}, MONTH = 'January February March April May June July August September October November December'.split(' ');
const day = (ms) => { const d = new Date(ms); return `${d.getDate()} ${MONTH[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()}`; };
function moment(ms, now) {
  const a = new Date(now), b = new Date(ms), n = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
  return (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : 'on ' + day(ms)) + ' at ' + clock(ms);
}

/* when, and by what, a resting thing begins again: { at (0: no fixed time), text } in the order in which it comes */
function when(t, now) {
  if (t.k === 'program') return [{ at: 0, rank: 9, text: 'when you or another program opens it' }];
  if (t.k === 'start') return [{ at: 0, rank: 2, text: /Once$/.test(t.how) ? 'once more, when you sign in' : 'when you sign in' }];
  if (t.k === 'service' || t.k === 'driver') return [
    ...(['boot', 'system', 'auto'].includes(t.start) ? [{ at: 0, rank: 1, text: t.late ? 'a little after the computer has started' : 'when the computer starts' }] : []),
    ...(t.waits ? [{ at: 0, rank: 4, text: 'when Windows calls for it' }] : [])
  ];
  return (t.again || []).map(
    (b) => (
      b === 'time' ? { at: t.next, rank: t.next - now < 7 * DAY ? 0 : 3, text: moment(t.next, now) }
        : {
          at: 0, rank: { boot: 1, signin: 2 }[b] || 5,
          text: {
            boot: 'when the computer starts', signin: 'when you sign in', unseen: 'at a time that cannot be seen without administrator rights'
          }[b] || 'when something happens in Windows that it waits for'
        }
    )
  ).sort((x, y) => x.rank - y.rank || x.at - y.at);
}
const BY = { service: 'a service', driver: 'a driver', task: 'a planned task', start: 'an entry under Startup', program: 'you' };

/* a path as people see it, without the name of the person in it */
function short(p, f) {
  const l = low(p);
  for (
    const [d, s] of [
      [f.LocalApplicationData, 'AppData\\Local'], [f.ApplicationData, 'AppData\\Roaming'], [f.UserProfile && f.UserProfile + '\\AppData', 'AppData'], [f.MyDocuments, 'Documents'],
      [f.UserProfile, 'your folder']
    ]
  ) if (d && within(l, low(d))) return s + p.slice(d.length);
  return p;
}
const shown = (n) => String(n || '').replace(/S-1-5[-\d]+/g, '…').replace(/\{[0-9a-f-]{36}\}/gi, '…');

/* a program that only carries out another file is named together with it */
function carrier(t) {
  const u = (t.uses || []).find((p) => carried(p) && (carrying(t.name) || (full(p) && t.at && !within(low(p), low(t.at.slice(0, t.at.lastIndexOf('\\')))))));
  const g = u ? '' : (t.uses || []).map(tool).find(Boolean); return u || g ? `${t.name}, ${u ? base(u) : g}` : t.name;
}
/* What a thing is, in plain words. */
function say(t, pic) {
  const f = pic.folders, since = (l) => { const s = Math.min(...(l || []).filter(Boolean)); return Number.isFinite(s) ? `, since ${moment(s, pic.at).replace(/^today at |^on /, '')}` : ''; };
  switch (t.k) {
    case 'run': return `A program that runs${t.n > 1 ? ` ${t.n} times at once` : ''}${since(t.since)}. ${t.hidden ? 'Its place is hidden without administrator rights.' : `It lies in ${short(t.at.slice(0, t.at.lastIndexOf('\\')), f)}.`}${t.uses && t.uses.some((u) => /\.\w+$/.test(u)) && carrying(t.name) ? ` It carries out ${short(t.uses.find((u) => /\.\w+$/.test(u)), f)}.` : ''}`;
    case 'service': return `A service: a program without a window that Windows starts. It ${t.on ? 'runs' : 'does not run'} now. ${{ auto: 'It is set to start with the computer.', manual: t.waits ? 'It is started when Windows calls for it.' : 'It is started when another program asks for it.', disabled: 'It is switched off.' }[t.start] || ''}`.trim();
    case 'driver': return `A driver: a part that Windows itself loads for a device or a program. It is ${t.on ? 'loaded' : 'not loaded'} now.`;
    case 'task': return `A planned task${t.on ? '. It runs now' : ''}${t.enabled ? '' : '. It is switched off'}. ${t.ran ? `It last ran ${moment(t.ran, pic.at)}.` : 'It has not run yet.'}`;
    case 'start': return `An entry that starts ${t.at ? base(t.at) : 'it'} ${/Once$/.test(t.how) ? 'once more ' : ''}when ${t.who === 'machine' ? 'anyone signs in' : 'you sign in'}${t.enabled ? '' : '. It is switched off'}.`;
    case 'port': return `${t.by || 'A program'} listens on ${t.proto.toUpperCase()} port ${some(t.ports.map(String), 3)}. ${t.open ? 'Other computers in the network can reach it, unless the firewall stops them.' : 'Only programs on this computer can reach it.'}`;
    case 'program': return t.dead ? 'Windows still lists it as installed, but its files are gone. Only the name is left.'
      : `Windows lists it as installed${t.version ? `, version ${t.version}` : ''}.`;
    case 'path': return `An entry in the PATH, the list of places where Windows looks for programs.${t.dead ? ' The folder it names is gone.' : ''}`;
    case 'folder': return `${{ program: 'A folder with the program itself', common: 'A folder for parts that several programs may use', data: 'A folder with data for everyone on this computer, often licences and logs', local: 'A folder with data and copies kept on this computer', settings: 'A folder with your settings for it', own: 'A folder in your own folder', documents: 'A folder in your documents', drive: 'A folder on the drive' }[t.where] || 'A folder'}${t.made ? `, made ${moment(t.made, pic.at).replace(/^on | at .*$/g, '')}` : ''}.`;
    default: return `${many(t.n, 'file')} of it ${t.n === 1 ? 'waits' : 'wait'} for the next restart of the computer, to be ${t.goes ? 'deleted' : 'moved'}. Until then the work on it is not finished.`;
  }
}
/* by what it is known that a thing belongs here */
function reason(c, t, S, f) {
  const real = c.at && [t.at, ...(t.uses || [])].find((p) => full(p) && within(low(p), c.at)), lair = () => short(real ? real.slice(0, c.at.length) : c.at, f); switch (c.by) {
    case 'called': return 'A program of this name belonged to it in an earlier picture.'; case 'came': return 'It came together with the rest.'; case 'listed': return 'This is its own entry.'; case 'known': return 'It belonged to it in an earlier picture.';
    case 'place': return t.k === 'folder'
      ? S.exactly && low(t.at) === S.homes[0] ? 'You asked about this folder.' : (
        low(t.at) === c.at
          ? (
            runs(words(base(t.at))).has(tight(S.rest.length ? S.rest : S.W)) || (S.own.length && words(base(t.at)).includes(S.own[0])) ? 'It carries its name.'
              : 'The program itself names this folder as its place.'
          )
          : `It lies in its folder ${lair()}.`
      )
      : t.family ? 'It belongs to this app from the store.' : `It lies in its folder ${lair()}.`;
    case 'in': return `It begins its work in its folder ${short(t.in.slice(0, c.at.length), f)}.`; case 'works': return `It works with what lies in its folder ${lair()}.`; case 'number': return 'It carries the number under which the program was installed.';
    case 'name': return c.against
      ? (c.score < 60 ? `Its name fits, but it comes from another maker, ${c.against.replace(/\.$/, '')}.` : `It goes by its name, though it is signed by ${c.against.replace(/\.$/, '')}.`)
      : c.loose ? `Its name holds the word, and something else beside it${t.maker ? `. It was made by ${t.maker.replace(/\.$/, '')}` : ''}.` : 'It goes by its name.';
    case 'begins': return 'Its name begins in the same way.'; case 'maker': return `It comes from the same maker${S.maker ? `, ${S.maker.replace(/\.$/, '')}` : ''}.`;
    case 'file': return 'A program file of this name lies in its folder.';
    case 'service': return `Windows runs it for the service ${c.at}.`; case 'parent': return `${c.at} has started it.`; case 'port': return `${c.at} belongs to it.`;
    case 'holds': return 'Nothing else lies in this folder.'; default: return '';
  }
}

/* ---- how a person can end it ---- */

/* Names come from outside and go into a command that someone will copy. A name with a sign that means something to a command line gets no command. */
const safe = (n) => !/["%$`\u201c\u201d\u201e\u2018\u2019\u201a\u201b\p{Cc}]/u.test(n) && n.length < 300;
const ADMIN = 'Open a command window as administrator for it: press the Windows key, type cmd, choose Run as administrator.',
  GUARD = /\b(anti-?virus|antimalware|malware|defender|firewall|endpoint protection|security (service|center|health)|encrypt|bitlocker|vpn kill)/i;
const RUNKEY = {
  'machine|Run': 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'machine|Run32': 'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run',
  'person|Run': 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'machine|RunOnce': 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce',
  'machine|Run32Once': 'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\RunOnce', 'person|RunOnce': 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce',
  'machine|Policy': 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer\\Run', 'person|Policy': 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer\\Run'
}, UNINSTALL = 'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\', STORE = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\',
  SESSION = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager';
/* the same without Cease, for what stands in a list of Windows */
const query = (key, name) => (safe(key + (name || '')) ? `reg query "${key}"${name ? ` /v "${name}"` : ''}` : '');
/* { where, open: a place of Windows the page may open, command, admin, back, last: how it goes for good, see: how to look at it without Cease } */
function ways(t) {
  const n = t.name, ok = safe(n), w = {};
  switch (t.k) {
    case 'run': {
      /* the first ones are those that started the others */
      const p = t.pids[0], first = t.pids.filter((_, i) => !t.pids.includes((t.up || [])[i])), all = [...first, ...t.pids.filter((q) => !first.includes(q))],
      g = safe(t.name); Object.assign(
        w,
        {
          where: `Close it in its own window or in its picture near the clock, if it has one. Otherwise: Ctrl+Shift+Esc opens the Task Manager. Under Details, choose ${n}${t.n > 1 ? '' : ` with the number ${p}`} and End task.`,
          open: 'taskmgr', command: g ? all.slice(0, 4).map((q) => `taskkill /f /fi "PID eq ${q}" /fi "IMAGENAME eq ${n}"`).join('\n') : '',
          back: `${all.length > 4 ? `It runs ${all.length} times. The command ends four of them, first those that started the others. The rest usually ends with them. ` : ''}What it has not saved is lost. The program itself stays and can be opened again.`, see: g ? `tasklist /fi "IMAGENAME eq ${n}"` : ''
        }
      ); break;
    }
    case 'service': Object.assign(
      w,
      {
        where: `Press the Windows key, type services.msc, and open it. Choose ${t.says || n}, then Properties: press Stop, and set Startup type to Disabled.`, open: 'services', admin: true,
        command: ok ? [...(t.on ? [`sc.exe stop "${n}"`] : []), `sc.exe config "${n}" start= disabled`].join('\n') : '',
        back: `This can be taken back: set Startup type to ${{ auto: t.late ? 'Automatic (Delayed Start)' : 'Automatic', manual: 'Manual' }[t.start] || 'what it was'} again.`,
        last: 'Its own uninstaller takes it away for good. If that is gone, leave it switched off: then it does nothing.', see: ok ? `sc.exe query "${n}"` : ''
      }
    );
    break;
    case 'driver': Object.assign(
      w,
      {
        where: `Leave it to the uninstaller of its maker${t.maker ? `, ${t.maker}` : ''}. If that is gone, install the program once more and remove it again.`,
        see: ok ? `sc.exe query "${n}"` : ''
      }
    );
    break;
    case 'task': {
      const cut = n.lastIndexOf('\\'); Object.assign(
        w,
        {
          where: `Press the Windows key, type taskschd.msc, and open it. ${cut > 0 ? `In the folder ${n.slice(1, cut)}` : 'In the Task Scheduler Library'}, choose ${shown(n.slice(cut + 1))} and Disable.`,
          open: 'tasks', command: ok ? `schtasks /change /tn "${n}" /disable` : '', back: 'This can be taken back: choose Enable in the same place.',
          last: 'Delete, in the same place, takes it away for good. That cannot be taken back.', see: ok ? `schtasks /query /tn "${n}"` : ''
        }
      ); break;
    }
    case 'start': {
      const k = RUNKEY[`${t.who}|${t.how}`]; Object.assign(
        w,
        /Once$/.test(t.how)
          ? { where: 'It runs once at the next sign-in and is then gone by itself. Often it is the last step of an installation or a removal. Sign in anew and look again.' }
          : t.how === 'Policy' ? { where: 'The administrator of this computer has set it. Ask that person.' } : {
          /* Windows shows there what stands in the program file, and not the name of the entry */ where: `Open Settings, Apps, Startup, and switch ${t.says && low(t.says) !== low(n) ? `${t.says} off. It may also stand there as ${n}` : `${n} off`}.`, open: 'startup', back: 'This can be taken back: switch it on again in the same place.',
          last: t.how === 'Folder' ? `To take it away for good, press Windows+R, type ${t.who === 'machine' ? 'shell:common startup' : 'shell:startup'}, and delete ${n} there.` : ''
        },
        { see: k ? query(k, n) : t.how === 'App' && t.family ? query(`${STORE}SystemAppData\\${t.family}`) + ' /s'
          : t.how === 'Folder' ? `dir "${t.who === 'machine' ? '%ProgramData%' : '%AppData%'}\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"` : '' }
      ); break;
    }
    case 'port': Object.assign(w, { where: `It closes when ${t.by || 'the program that holds it'} ends.`, see: `netstat -ano | findstr ":${t.ports[0]} "` }); break;
    case 'program': if (t.part) Object.assign(
      w,
      {
        where: 'Settings does not show it, because it is a hidden part of a program. It goes when that program is removed.', command: /^\{[0-9a-f-]{36}\}$/.test(t.key || '') && !t.remove ? `msiexec /x ${t.key}` : '',
        last: 'The command is only for the case that the program itself is gone. It cannot be taken back.'
      }
    ); else Object.assign(
      w,
      {
        where: `Open Settings, Apps, Installed apps. Choose ${n} and Uninstall.${t.dead ? ' If Windows says that it is already gone, let it remove the entry.' : ''}`, open: 'apps',
        last: 'This cannot be taken back except by installing it again.'
      }
    );
    { const [where, ...k] = String(t.id || '').split('|'); w.see = !k.length ? '' : where === 'store' ? `${query(STORE + 'Repository\\Packages')} /k /f "${k[0].replace(/_[^_]*$/, '')}"`
      : query(`${where === 'person' ? 'HKCU' : 'HKLM'}\\${where === 'machine32' ? UNINSTALL.replace('Software', 'Software\\WOW6432Node') : UNINSTALL}${k.join('|')}`, 'DisplayName'); }
    break;
    case 'path': Object.assign(
      w,
      {
        where: `It does no harm. To remove it: press the Windows key, type environment, choose Edit environment variables for your account${t.who === 'machine' ? ' (or Edit the system environment variables)' : ''}, open Path, and take out this line.`,
        open: 'environment', back: 'This can be taken back: write the same line in again.', see: query(t.who === 'machine' ? SESSION + '\\Environment' : 'HKCU\\Environment', 'Path')
      }
    );
    break;
    case 'folder': Object.assign(
      w,
      {
        where: ['documents', 'own', 'settings', 'data'].includes(t.where) ? 'Open it and look what is in it. Keep it if you may need it. Otherwise delete it there.'
          : 'Open it and look whether something in it is yours. If not, delete it there.',
        open: 'folder', back: 'Deleted folders lie in the Recycle Bin for a while. A very large one may be deleted at once; Windows then says so.', see: safe(t.at) ? `dir "${t.at}"` : ''
      }
    );
    break;
    default: Object.assign(w, { where: 'Restart the computer, then look again. Choose Restart and not Shut down: after a shutdown Windows often only continues.', see: query(SESSION, 'PendingFileRenameOperations') });
  }
  if (w.command && (w.admin || t.hidden)) w.rights = ADMIN; return w;
}
/* what could go wrong by ending it */
function warnings(t, pic, A, inScope) {
  const o = [], win = A.win, text = [t.name, t.says, t.product].join(' '); if (ofWindows(t, win)) o.push(t.k === 'run' && (t.serves || []).length ? 'This is a part of Windows. It ends with the service that it runs.' : 'This is a part of Windows. Leave it as it is.');
  if (t.away) o.push(`It lies on drive ${t.away}, which is not connected now. Together with the drive it can start.`);
  if (GUARD.test(text)) o.push('It protects this computer or what is on it. End it only if something else does this now.');
  if (t.k === 'driver') o.push('A driver that is removed in the wrong way can keep Windows from starting.');
  if (t.k === 'service' || t.k === 'driver') {
    const need = pic.things.filter((x) => (x.k === 'service' || x.k === 'driver') && x !== t && (x.needs || []).includes(low(t.name)) && !inScope(x));
    if (need.length) o.push(`Not only this needs it: ${some(need.map((x) => x.says || x.name))}. Without it ${need.length === 1 ? 'that' : 'those'} cannot run.`);
  }
  return o;
}

/* ---- is it over? ---- */

const alive = (t) => (t.k === 'run' || t.k === 'port' || t.k === 'task' || t.k === 'service' || t.k === 'driver') && !!t.on,
  UNDO = /^(unins\w*|uninst\w*|au_|un_[a-z]|\w*uninstall\w*|remove\w*)$/i;
/* will it be started again by something else than a person? */
const comes = (t) => !t.dead
  && (
    (t.k === 'service' || t.k === 'driver') ? ['boot', 'system', 'auto'].includes(t.start) || (t.waits && t.start !== 'disabled') : t.k === 'task'
      ? !!t.enabled && (t.again || []).length > 0 : t.k === 'start' ? !!t.enabled : false
  );

/*
 * now: the newest picture. earlier: older ones, the newest first; they tell what belonged to it and what of that has stopped.
 * extra: { ran: [names] } what a second look with other means of Windows still saw; { parts } what the question itself remembers from its earlier
 * looks, so that it still knows what belonged to it when the pictures are gone; { there } the folder that was asked for exists.
 */
function over(S, now, earlier = [], extra = {}) {
  /* what belonged to it before. A thing that was given to it once is known by that, even if nothing else tells of it any more */
  S.came = arrival(S, [now, ...earlier]); const was = new Map(), plainly = new Set(earlier.filter((p) => !p.admin).flatMap((p) => p.things.filter((t) => t.k === 'task' || t.k === 'run').map(key))),
    /* high: it was only ever seen like this with administrator rights */
    keep = (t, at, high) => {
      const o = was.get(key(t)), up = !!high && !plainly.has(key(t)) && (!o || !!o.high); if (!o || (!alive(o.t) && !comes(o.t) && (alive(t) || comes(t)))) was.set(key(t), { t, at, ...(up ? { high: true } : {}) }); else if (!up) delete o.high;
    };
  for (const p of earlier) { const A = atlas(p, S); for (const [t, c] of A.claim) if (c.who[0] === S && c.who.length === 1 && c.score >= 60 && !t.own) keep(t, p.at, p.admin); }
  for (const x of extra.parts || []) keep(x.t, x.at, x.high);
  S.known = new Set([...was].filter(([, v]) => ['service', 'driver', 'task', 'start', 'program'].includes(v.t.k) || (v.t.k === 'folder' && !['common'].includes(v.t.where))).map(([k]) => k));
  /* What ran for it in an earlier picture and runs still is a part of it, also if everything else of it is gone. If its place is hidden and it was begun anew since, only its name tells; that may be a guess, and one that many programs bring along (crashpad) tells nothing. */
  const ran = [...was.values()].filter((v) => v.t.k === 'run'); S.knows = (t) => {
    const l = ran.filter((v) => low(v.t.name) === low(t.name)); if (!l.length) return 0; if (l.some((v) => sameRun(v.t, t) || (!t.hidden && key(v.t) === key(t)))) return 90;
    return t.hidden && !carrying(t.name) && !/^(crashpad|unins)/i.test(t.name) && l.some((v) => key(v.t) === key(t) || (v.high && !now.admin)) ? (words(stem(t.name)).every(plain) ? 36 : 65) : 0;
  };
  const A = atlas(now, S), f = now.folders, mine = new Map(), inScope = (x) => {
    const c = A.claim.get(x); return !!c && c.who.includes(S) && c.score >= 60;
  }, present = new Set(now.things.map(key)), others = A.owners.filter((o) => o !== S && !o.dead), kin = S.mk ? others.filter((o) => !o.part && sameMaker(o.mk, S.mk)) : [],
    big = S.mk.startsWith('microsoft');
  const item = (t, c, more = {}) => (
    t.own
      ? {
        ...plainItem(t, c, more), what: 'This is Cease itself. It runs only as long as you look.', ways: { where: 'Press End Cease at the bottom of its page, or close its window.' },
        warn: []
      }
      : plainItem(t, c, more)
  ),
    plainItem = (t, c, more) => (
      {
        key: key(t), k: t.k,
        name: t.k === 'folder' ? short(t.at, f) : t.k === 'port' ? `${t.proto.toUpperCase()} port ${some(t.ports.map(String), 3)}` : t.k === 'service' || t.k === 'driver'
          ? t.says || t.name : t.k === 'pending' ? short(t.at, f) : t.k === 'path' ? short(t.at || t.name, f) : shown(
          t.k === 'task' ? t.name.replace(/^\\/, '') : t.k === 'run' ? carrier(t) : t.name
        ),
        id: t.k === 'service' || t.k === 'driver' ? t.name : '', what: say(t, now), why: t.k === 'folder' && c.by === 'maker' ? '' : reason(c, t, S, f), /* no way is shown to end a part of Windows */ ways: ofWindows(t, A.win) ? { see: ways(t).see } : ways(t),
        warn: warnings(t, now, A, inScope), ...(t.part ? { part: true } : {}), pids: t.pids || (t.pid ? [t.pid] : []), ...(t.k === 'folder' ? { at: t.at, where: t.where } : {}), ...more
      }
    );
  const out = { runs: [], again: [], open: [], undoing: [], perhaps: [], lies: [], stays: [], ended: [] };
  /* A word may name a part of Windows. That is alive too, but it has no end to look for, and no way is shown to end it. */
  const inside = !S.typed ? [] : now.things.filter((t) => ofWindows(t, A.win) && (alive(t) || comes(t)) && [...names(t, A.win), t.k === 'run' ? stem(t.name) : ''].some((n) => runs(words(title(n))).has(tight(S.W))));
  /* who else works with something in a place of this scope. An editor of Windows that has a file of it open does not count */
  const usersOf = (p) => {
    const u = new Set();
    for (const t of now.things) {
      if (t.own || t.k === 'folder' || t.k === 'port' || t.k === 'path' || t.k === 'pending') continue; const c = A.claim.get(t);
      if (!c || !c.who.length || c.who.includes(S) || c.score < 60) {
        if (
          !c && !(A.hostOf(t) && !carrying(t.at)) && [t.at, ...(t.uses || [])].some((x) => full(x) && within(low(x), p)) && !(S.folder || S.typed)
        ) u.add(t.says || shown(t.name));
        continue;
      }
      if ([t.at, t.icon, t.remove, ...(t.uses || [])].some((x) => full(x) && within(low(x), p))) u.add(c.who[0].name);
    }
    return [...u];
  };
  let met = false;
  for (const [t, c] of A.claim) {
    if (!c.who.includes(S) || (t.own && !S.self)) continue; if (c.score >= 60 && c.who.length === 1) met = true; let used = c.who.filter((o) => o !== S).map((o) => o.name), sure = c.score >= 60 && !used.length;
    /* known only by its maker: if the maker has other programs here, it may be theirs as well; if it was set up for a device, it may serve that; if not, it is left over from this one */
    const guess = c.device ? 'It may serve a device of this maker.' : c.by === 'maker' && kin.length > 0 && `It comes from the same maker as ${some(kin.map((o) => o.name))}, and may be used there.`;
    if (c.by === 'maker' || c.device) { if (big || (S.typed && !S.mk)) continue; sure = !guess; if (guess) used = c.device ? ['a device of this maker'] : kin.map((o) => o.name); }
    if (c.score >= 60 && used.length && c.by !== 'maker') { const same = c.who.filter((o) => o !== S).every((o) => o.part || o.dead); if (same) { sure = true; used = []; } }
    if (t.k === 'folder' && sure) {
      const u = usersOf(low(t.at)).filter((n) => n !== S.name);
      if (u.length) { used = u; sure = false; } else {
        const l = lies(t.at, A.places), kids = (A.inner.get(low(t.at)) || []).filter((k) => { const d = A.claim.get(k); return d && d.score >= 60 && !d.who.includes(S); });
        if (low(t.at) === l.first && kids.length) { used = [...new Set(kids.map((k) => A.claim.get(k).who[0].name))]; sure = false; }
      }
    }
    const act = alive(t), back = comes(t);
    /* What runs or will start, and lies in its own folder or goes by its own name, is a part of it, also if another program shares it. Otherwise it would be called ended while that goes on. */
    const both = !sure && used.length && c.by !== 'maker' && c.score >= 60 && (act || back) ? { used, warn: [`${some(used)} may need it too. Look at that before you end it.`] } : null;
    if (both) sure = true;
    if (!sure) {
      if (used.length) {
        if (act || back || t.k === 'folder') out.stays.push(
          item(t, c, { used, guess, when: back ? when(t, now.at) : [], on: act, ...(t.k === 'folder' && c.by === 'maker' ? { what: 'A folder of its maker.' } : {}) })
        );
      } else if (act || back || t.once || c.by === 'begins') out.perhaps.push(
        item(t, c, { on: act || !!t.once, brief: !act && !back && c.by !== 'begins', still: c.by === 'begins', when: back ? when(t, now.at) : [] })
      );
      continue;
    }
    mine.set(t, c); const undo = (t.k === 'run' && (UNDO.test(stem(t.name)) || (/^msiexec/i.test(t.name) && c.by === 'number'))) || t.goes === true || t.k === 'pending';
    if (undo && (act || t.k === 'pending' || t.goes)) out.undoing.push(
      item(
        t, c,
        t.k === 'service' || t.k === 'driver' ? {
          what: 'A service that is marked to be deleted. It goes when the last program lets go of it, at the latest at the next restart of the computer.',
          ways: { where: 'Restart the computer, then look again.', see: ways(t).see }
        } : { on: act }
      )
    );
    else if (act) out.runs.push(item(t, c, { on: true, when: back ? when(t, now.at) : [], ...both })); else if (back) out.again.push(item(t, c, { when: when(t, now.at), ...both }));
    else if (t.start === 'unseen') out.perhaps.push(
      item(t, c, { on: false, what: 'A service whose settings cannot be read without administrator rights. It does not run now. Whether it starts by itself is not known.' })
    );
    else if (t.k === 'program' && !t.dead) out.open.push(item(t, c, { when: when(t, now.at) }));
    else if (t.once && t.k === 'run') out.perhaps.push(
      item(t, c, { on: true, brief: true, what: 'It ran while Cease looked, and a moment later it had gone again. Something starts it. Look again.' })
    );
    else if (t.k === 'folder' && ['settings', 'own', 'documents', 'data'].includes(t.where)) out.stays.push(item(t, c, { used: [] }));
    else out.lies.push(
      item(
        t, c,
        t.k === 'folder' && c.by === 'maker' ? { what: 'A folder of its maker.' } : t.dead && t.k !== 'path' && t.k !== 'program'
          ? { what: 'An order to start something that is no longer there. It does nothing.' } : { asked: t.k === 'service' && t.start === 'manual' }
      )
    );
  }
  if (!out.open.some((x) => !x.part)) for (const x of out.open.splice(0)) out.lies.push({ ...x, when: [], what: 'Windows still keeps an entry for a hidden part of it.' });
  /* A program file of it may do the work of another program, as Java does for what is written in Java. Then it is not over, and without it the other one stops. */
  for (const t of now.things) if (t.k === 'run' && t.on && !t.own && full(t.at)) {
    const c = A.claim.get(t), h = A.byPlace(t.at);
    if (h && h.who.length === 1 && h.who[0] === S && c && c.score >= 60 && !c.who.includes(S)) out.runs.push(
      item(t, { by: 'place', at: h.at, score: 100 }, { on: true, when: [], used: [c.who[0].name], warn: [`${c.who[0].name} works with it, and stops without it.`] })
    );
  }
  /* The same with a hidden place: it may be this Java or another one. */
  for (const t of now.things) if (t.k === 'run' && t.on && !t.own && t.hidden && carrying(t.name) && !mine.has(t) && !ofWindows(t, A.win) && [...S.keys, ...S.own, tight(S.W)].includes(tight(words(stem(t.name))).replace(/\d+$/, ''))) {
    const o = A.whose(t); out.perhaps.push(item(t, { by: '' }, { on: true, why: `A program of this name works${o && o !== S ? ` for ${o.name}, which stops without it` : ''}. Its place is hidden without administrator rights, so it may be this one or another.` }));
  }
  /* If only a name is known and not its maker, an updater whose maker has no program here any more is left over from something, perhaps from this. */
  if (S.typed && !S.mk) for (const t of now.things) {
    const m = makerKey(t.maker), c = A.claim.get(t);
    if (!m || m.startsWith('microsoft') || !['run', 'service', 'task', 'start'].includes(t.k) || t.own || !(alive(t) || comes(t)) || (c && c.score >= 60)) continue;
    if (!/updat/i.test(stem(t.at || '') + ' ' + t.name) || A.owners.some((o) => o !== S && !o.dead && sameMaker(o.mk, m))) continue; const maker = t.maker.replace(/\.$/, '');
    out.perhaps.push(
      item(
        t, { by: '' },
        {
          on: alive(t), when: comes(t) ? when(t, now.at) : [],
          why: `It is an updater of ${maker}, and no program of this maker is listed any more. If ${maker} made what you mean, it is left over from it.`
        }
      )
    );
  }
  if (S.folder && extra.there && ![...mine.keys()].some((t) => t.k === 'folder' && low(t.at) === S.homes[0])) out.lies.push(
    {
      key: 'folder|' + S.homes[0], k: 'folder', name: short(S.folder, f), id: '', what: 'The folder itself.', why: '',
      ways: ways({ k: 'folder', name: S.name, at: S.folder, where: 'elsewhere' }), warn: [], pids: [], at: S.folder, where: 'elsewhere'
    }
  );
  if (S.folder && extra.has) for (const t of now.things) if (t.k === 'run' && t.on && !t.own && carrying(t.name) && !mine.has(t)) {
    const u = (t.uses || []).find((p) => !full(p) && carried(p) && extra.has(p));
    if (u) out.perhaps.push(item(t, { by: '' }, { on: true, why: `It carries out ${u}, and a file of this name lies in the folder. From where it was started cannot be seen.` }));
  }
  /* a folder inside a folder that is named already needs no line of its own */
  const deep = [...out.lies, ...out.stays].filter((x) => x.k === 'folder').map((x) => low(x.at));
  for (const l of [out.lies, out.stays]) for (let i = l.length - 1; i >= 0; i--) if (l[i].k === 'folder' && deep.some((p) => p !== low(l[i].at) && within(low(l[i].at), p))) l.splice(i, 1);
  /* what ran for a moment only tells something if nothing of it runs anyway */
  if (out.runs.some((x) => x.k === 'run')) out.perhaps = out.perhaps.filter((x) => !x.brief);
  for (const x of extra.ran || []) out.perhaps.push(
    {
      key: 'second|' + x, k: 'run', name: x, id: '', what: 'A second look with other means of Windows still shows it.', why: 'It goes by the name of a program that belonged here.', ways: {},
      warn: [], pids: [], on: true, when: []
    }
  );
  const living = new Set([...out.runs, ...out.again, ...out.undoing].map((x) => x.key));
  for (const [k, v] of was) if (!living.has(k) && !out.open.some((x) => x.key === k) && !out.perhaps.some((x) => x.key === k) && !out.stays.some((x) => x.key === k)) {
    /* What is alive has not ended, whoever has it now or whatever it is called now. And what cannot be seen without administrator rights is not gone. */
    if (now.things.some((t) => (key(t) === k && (t.k === 'run' || t.k === 'port')) || sameRun(v.t, t) || samePort(v.t, t) || (v.t.k === 'run' && t.k === 'run' && low(t.name) === low(v.t.name) && !carrying(t.name) && (now.admin ? v.t.hidden && !t.hidden : v.high && t.hidden)))) continue;
    if (v.t.k === 'task' && v.high && !now.admin && !present.has(k)) {
      if (comes(v.t) || alive(v.t)) out.perhaps.push(item(v.t, { by: 'known' }, { on: false, when: [], what: 'A planned task that was seen with administrator rights. Without them it cannot be seen now, so nobody can say whether it is still there.', ways: { where: 'Right-click CEASE.bat, choose Run as administrator, and ask again.' }, warn: [] }));
      continue;
    }
    const act = alive(v.t) || comes(v.t) || v.t.k === 'program';
    if (act || !present.has(k)) out.ended.push(
      { key: k, k: v.t.k, name: item(v.t, { by: '' }).name, what: present.has(k) ? 'It is still entered in Windows, but it does nothing any more.' : GONE[v.t.k], last: v.at, active: act }
    );
  }
  out.lies = out.lies.filter((x) => !out.ended.some((e) => e.key === x.key && e.active) || x.k === 'program');
  /* Whoever deletes a folder too early takes the remover away with it, or the file that something still starts. */
  const busy = [...out.runs, ...out.again].map((x) => now.things.find((t) => key(t) === x.key)).filter(Boolean).flatMap((t) => [t.at, t.in, ...(t.uses || [])]).filter(full).map(low), held = out.open.length > 0;
  for (const x of [...out.lies, ...out.stays]) if (x.k === 'folder' && !(x.used || []).length && (held || busy.some((p) => within(p, low(x.at))))) x.ways = {
    where: held ? 'Leave it as long as the program is installed. Its own remover takes away what belongs to it, and that remover may lie in this folder.'
      : 'Something in it is still alive or will start again. End that first, then look again.', see: x.ways.see
  };

  /* Which part keeps the others alive: what starts what, within this scope only. */
  const all = [...mine.keys()], ofKey = new Map(all.map((t) => [key(t), t])), down = (t) => {
    const o = new Set(); if (t.k === 'service' && t.pid) for (const r of all) if (r.k === 'run' && r.pids.includes(t.pid)) o.add(r);
    if ((t.k === 'task' || t.k === 'start') && t.at) for (const r of all) if (r.k === 'run' && r.at && low(r.at) === low(t.at) && (!A.hostOf(t) || works(r) === works(t))) o.add(r);
    if (t.k === 'run') for (const r of all) if (r !== t && ((r.k === 'run' && r.up.some((p) => t.pids.includes(p))) || (r.k === 'port' && r.pids.some((p) => t.pids.includes(p))))) o.add(r);
    if (t.k === 'service') for (const r of all) if (r.k === 'service' && r !== t && (r.needs || []).includes(low(t.name))) o.add(r); return o;
  }, reach = (t) => { const seen = new Set([t]), q = [t]; while (q.length) for (const x of down(q.pop())) if (!seen.has(x)) { seen.add(x); q.push(x); } seen.delete(t); return [...seen]; };
  let lead = null, most = 0;
  for (const x of [...out.runs, ...out.again]) {
    const t = ofKey.get(x.key); if (!t) continue; const r = reach(t).filter((y) => living.has(key(y))); x.holds = r.map(key);
    const weight = r.length + (t.k === 'port' ? 0 : comes(t) ? .5 : 0); if (r.length && weight > most) { most = weight; lead = x; }
  }
  if (lead) lead.lead = true;
  const order = { task: 0, start: 1, service: 2, driver: 3, run: 4, port: 5 }, rank = (x) => (x.lead ? -10 : 0) + order[x.k] - Math.min(5, (x.holds || []).length) / 10;
  out.runs.sort((a, b) => rank(a) - rank(b)); out.again.sort((a, b) => rank(a) - rank(b));

  /* stopped: something of it has ended. That a program closed one of its windows is not yet an end. */
  const bad = (n) => n.some((s) => now.sources[s] && now.sources[s].no), blindNow = bad(['running', 'ports', 'services']),
    blind = blindNow || bad(['tasks', 'starts', 'programs', 'folders', 'stamps']),
    seen = met || was.size > 0 || out.lies.length > 0 || out.stays.some((x) => !(x.used || []).length) || out.open.length > 0, installed = out.open.length > 0,
    V = {
      runs: out.runs.length, undoing: installed ? out.undoing.filter((x) => x.k !== 'pending').length : out.undoing.length, again: out.again.length, open: out.open.length,
      perhaps: out.perhaps.filter((x) => x.on).length, maybe: out.perhaps.filter((x) => !x.on && !x.still).length, blindNow, blind, known: seen
    },
    verdict = judge(V), stopped = out.ended.some((x) => x.active && (!installed || !['run', 'port'].includes(x.k))) || (!installed && !S.folder && !S.self);
  const answer = {
    name: S.name, maker: S.maker || '', way: S.way, at: now.at, verdict, head: verdict === 'partly' && !stopped ? HEAD.none : HEAD[verdict], ...out,
    around: [
      ...new Set(others.filter((o) => !o.part && o.name !== S.name && ((S.mk && !big && sameMaker(o.mk, S.mk)) || (S.own.length && o.W.includes(S.own[0])))).map((o) => o.name))
    ],
    dark: dark(now, A), admin: now.admin, count: V, installed, memory: was.size > 0
  };
  if (verdict === 'ended') {
    /* What lives here and belongs to no program that Cease knows. One of these may be a part of it, and nothing tells so. That is said beside an end, and not hidden.
       That something lies in the folder of Windows, or is carried out by a tool of Windows or by Node.js, does not say whose it is. */
    const strange = S.ids ? [] : now.things.filter((t) => {
      const c = A.claim.get(t), tool = within(low(t.at || ''), A.win) && makerKey(t.maker).startsWith('microsoft') && !carrying(t.at);
      /* what was set up for a device belongs to that device */
      return (['run', 'service', 'task', 'start'].includes(t.k) || (t.k === 'driver' && alive(t) && !!t.maker)) && !A.device(t) && !t.own && !t.hidden && !t.once && (alive(t) || comes(t)) && !ofWindows(t, A.win) && !tool
        && !(c && c.score >= 36 && c.who.length && !c.guest);
    }), called = (l) => [...new Set(l.map((t) => item(t, { by: '' }).name.replace(', ', ' with ')))], names_ = called(strange), one = names_.length === 1;
    if (names_.length) answer.dark.unshift(`${one ? 'One living thing here belongs' : `${names_.length} living things here belong`} to no program that Cease knows: ${some(names_, 8)}. If ${one ? 'it' : 'one of them'} came with ${S.name}, it is not over.`);
    /* the same for what comes from its maker, when that maker has other programs here */
    const left = [...new Set(out.stays.filter((x) => x.guess && x.k !== 'folder' && (x.on || x.when.length)).map((x) => x.name.replace(', ', ' with ')))], whom = some([...kin.map((o) => o.name), ...(out.stays.some((x) => x.guess && (x.used || [])[0] === 'a device of this maker') ? ['a device of this maker'] : [])]);
    if (left.length) answer.dark.unshift(`${left.length === 1 ? 'One living thing here comes' : `${left.length} living things here come`} from the same maker: ${some(left, 8)}. ${S.came && out.stays.some((x) => x.guess && S.came.has(x.key)) ? `${left.length === 1 ? 'It' : 'Some of them'} came together with ${S.name}. Whether ${whom} ${/ and |, /.test(whom) ? 'need' : 'needs'} ${left.length === 1 ? 'it' : 'them'} too is not known.` : `Nothing tells whether ${left.length === 1 ? 'it was' : 'they were'} left over from ${S.name} or ${left.length === 1 ? 'belongs' : 'belong'} to ${whom}.`}`);
    /* What starts from a place that Cease does not look at shows itself after the next start of the computer. */
    const last = Math.max(0, ...[...was.values()].filter((v) => alive(v.t)).map((v) => v.at));
    if (last && now.boot) answer.dark.push(now.boot > last ? 'The computer has been started anew since something of it was last seen alive, and nothing came back.'
      : 'The computer has not been started anew since something of it was last seen alive. To be quite sure, restart it once and look again: what starts from a place that Cease does not look at would then be there.');
  }
  if (inside.length) {
    const l = [...new Set(inside.map((t) => item(t, { by: '' }).name))], one = l.length === 1;
    if (![...out.runs, ...out.again, ...out.undoing, ...out.open, ...out.perhaps].length && !was.size) throw new Error(`Only ${one ? 'a part' : 'parts'} of Windows itself ${one ? 'goes' : 'go'} by the name "${S.name}": ${some(l, 5)}. ${one ? 'It is' : 'They are'} meant to stay, and Cease shows no way to end ${one ? 'it' : 'them'}.`);
    answer.dark.unshift(`${one ? 'A part' : 'Parts'} of Windows itself ${one ? 'goes' : 'go'} by this name too: ${some(l, 5)}. ${one ? 'It is' : 'They are'} not meant here, and ${one ? 'it is' : 'they are'} meant to stay.`);
  }
  answer.line = sentence(answer); answer.advice = advice(answer); for (const t of mine.keys()) if (!t.own) keep(t, now.at, now.admin); answer.parts = [...was.values()]; return answer;
}
const GONE = {
  run: 'It no longer runs.', port: 'It is closed.', service: 'The service is gone.', driver: 'The driver is gone.', task: 'The planned task is gone.', start: 'It no longer starts with you.',
  program: 'Windows no longer lists it as installed.', path: 'The entry is gone.', folder: 'The folder is gone.', pending: 'It is done.'
};
/* what could not be seen, in whole sentences. A: the atlas, by which those are named of which nothing tells whose they are */
function dark(p, A = null) {
  const o = [];
  for (
    const [n, w] of [
      ['stamps', 'who made each program'],
      ['running', 'the running programs'], ['ports', 'the open ports'], ['services', 'the services and drivers'], ['tasks', 'the planned tasks'], ['starts', 'what starts when you sign in'],
      ['programs', 'the installed programs'], ['folders', 'the folders']
    ]
  ) if (p.sources[n] && p.sources[n].no) o.push(`Cease could not read ${w}: ${p.sources[n].no}`);
  const h = p.things.filter((t) => t.k === 'run' && t.hidden && !t.own && !ofWindows(t, placesOf(p.folders).win)), lone = h.filter((t) => { const c = A && A.claim.get(t); return !(c && c.score >= 36 && c.who.length); }), names_ = some([...new Set(lone.map((t) => t.name))], 8);
  if (!p.admin) o.push(`It looked without administrator rights. Planned tasks of other people and of the system may be hidden from it${h.length ? `, and ${many(h.length, 'running program')} did not show ${h.length === 1 ? 'its' : 'their'} place` : ''}${!lone.length ? '.' : lone.length === h.length ? `: ${names_}.` : `. Of ${lone.length === 1 ? 'one' : lone.length} of them nothing tells whose ${lone.length === 1 ? 'it is' : 'they are'}: ${names_}.`}`);
  return o;
}
/* the answer in whole sentences */
function sentence(a) {
  const n = a.name, c = (l, k) => l.filter((x) => k.includes(x.k)).length, o = [], r = a.runs,
    first = [...a.again, ...a.runs].flatMap((x) => (x.when || []).map((w) => ({ ...w, x }))).sort((p, q) => p.rank - q.rank || p.at - q.at)[0];
  if (a.verdict === 'partly') {
    const go = [['run', 'program'], ['service', 'service'], ['task', 'planned task']].filter(([k]) => c(r, [k])).map(([k, w]) => many(c(r, [k]), w)),
      what = [
        go.length && `${list(go)} of it still ${go.length === 1 && /^1 /.test(go[0]) ? 'runs' : 'run'}`,
        c(r, ['driver']) && `${many(c(r, ['driver']), 'driver')} of it ${c(r, ['driver']) === 1 ? 'is' : 'are'} loaded`,
        c(r, ['port']) && `${many(c(r, ['port']), 'port')} ${c(r, ['port']) === 1 ? 'is' : 'are'} open`
      ].filter(Boolean);
    const lent = r.filter((x) => x.k === 'run' && (x.used || []).length), whom = some([...new Set(lent.flatMap((x) => x.used))]);
    if (what.length) o.push(`${what.length > 1 ? `${what.slice(0, -1).join(', ')}, and ${what.at(-1)}` : what[0]}${lent.length && lent.length === r.length ? `, for ${whom}` : ''}.`);
    if (lent.length && lent.length < r.length) o.push(`${lent.length} of them ${lent.length === 1 ? 'works' : 'work'} for ${whom}.`);
    if (a.undoing.length) o.push(
      a.installed ? 'Some of its files wait for the next restart of the computer.' : r.length || a.again.length ? 'The taking apart is not finished either.'
        : 'All of it has stopped except the taking apart itself. That is not finished yet.'
    );
    if (first) o.push(`It is started again ${first.text}, by ${BY[first.x.k]}.`);
  } else if (a.verdict === 'resting') {
    o.push(`Nothing of ${n} runs now, but it is a pause and not an end.`);
    if (first) {
      const more = a.again.length - 1; o.push(`It starts again ${first.text}, by ${BY[first.x.k]}${more > 0 ? `, and in ${many(more, 'other way')}` : ''}.`);
    } else o.push('It is still installed, so it runs again when you or another program opens it.');
  }
  else if (a.verdict === 'ended') o.push(
    `Nothing of ${n} runs, listens or starts by itself any more. That is enough; nothing more has to be done.`,
    ...(
      a.lies.some((x) => x.asked)
        ? [`${many(a.lies.filter((x) => x.asked).length, 'service')} of it ${a.lies.filter((x) => x.asked).length === 1 ? 'is still entered in Windows and starts' : 'are still entered in Windows and start'} only if another program asks for it.`]
        : []
    ),
    ...(a.memory ? [] : ['Cease has no picture from the time when it was alive. It goes by the name and the folders alone.'])
  );
  else if (a.count.perhaps + a.count.maybe) {
    const one = a.count.perhaps + a.count.maybe === 1;
    o.push(`${one ? 'Something' : 'Some things'} that may belong to ${n} ${[a.count.perhaps && (one ? 'is alive' : 'are alive'), a.count.maybe && 'may start again'].filter(Boolean).join(' or ')}. Look at ${one ? 'it' : 'them'} below and decide.`);
  } else if (a.count.blind) o.push(`Nothing of ${n} was found alive, but not everything could be seen.`);
  else o.push(`Nothing by the name of ${n} is alive or lies here, and no earlier picture knows it. So Cease cannot tell whether it has ended or was never here under this name.`);
  if (a.open.length && a.verdict === 'partly') o.push('Windows still lists it as installed.');
  else if (a.verdict !== 'unknown' && !a.open.length && a.way.program && a.lies.every((x) => x.k !== 'program')) o.push('Windows no longer lists it as installed.'); return o;
}
/* Where to begin. Only the order is given; what is done is done by the person. */
function advice(a) {
  const o = [], lead = [...a.runs, ...a.again].find((x) => x.lead), kept = [...a.lies, ...a.stays.filter((x) => !(x.used || []).length)].filter((x) => x.k === 'folder'),
    work = [...a.runs, ...a.again].length;
  if (a.installed && a.verdict !== 'ended') o.push('It is still installed. The right way to end it is its own remover: Settings, Apps, Installed apps. After that, look again.');
  else if (a.runs.length && a.runs.every((x) => (x.used || []).length) && !a.again.length) o.push('It is still needed. End it only together with what works with it.');
  else if (work) {
    if (lead) o.push(`Begin with ${lead.name}. ${many(lead.holds.length, 'other thing')} here ${lead.holds.length === 1 ? 'hangs' : 'hang'} on it.${(lead.when || []).length ? ` If you end only ${lead.holds.length === 1 ? 'that, it comes' : 'those, they come'} back.` : ''}`);
    else if (work > 1) o.push('Begin at the top: first what starts the others, then what runs.');
    o.push('Switch things off first and leave them so for some days. Take away for good only what nobody missed.');
  }
  if (a.undoing.length && !a.installed) o.push('Restart the computer, then look again.');
  if (a.verdict === 'ended' && kept.length) o.push(`${kept.length === 1 ? 'One folder of it still lies' : `${kept.length} folders of it still lie`} there. ${kept.length === 1 ? 'It does' : 'They do'} nothing. Keep or delete ${kept.length === 1 ? 'it' : 'them'} as you like.`);
  if (a.stays.some((x) => (x.used || []).length)) o.push('What others still use is listed apart. Leave that as it is.'); return o;
}

/* ==== what came between two pictures ================================================================================= */

/* Puts together what belongs together: the same program, the same folder, the same maker, the same parent, or the same minutes. */
function groups(facts, pic) {
  const A = atlas(pic), T = facts.map((f) => f.now || f.was), up = T.map((_, i) => i), top = (i) => (up[i] === i ? i : (up[i] = top(up[i]))), why = new Map(), join = (i, j, w) => {
    const a = top(i), b = top(j); if (a !== b) { up[b] = a; } if (!why.has(j)) why.set(j, w); if (!why.has(i)) why.set(i, w);
  }, first = (m, k, i, w) => { if (!k) return; if (m.has(k)) join(m.get(k), i, w); else m.set(k, i); };
  const by = new Map(), folder = new Map(), maker = new Map(), pid = new Map(); T.forEach((t, i) => { if (t.k === 'run') for (const p of t.pids || []) pid.set(p, i); });
  /* a tool that Node.js or Python carries out is a thing of its own, and its settings often lie in a folder called like it */
  const owns = (t) => { const c = A.claim.get(t); return A.lent(t) ? null : A.whose(t) || (c && c.by === 'maker' && c.who.length === 1 ? c.who[0] : null); }, called = (t) => (t.k === 'folder' ? t.name : (t.uses || []).map(tool).find(Boolean) || '');
  T.forEach((t, i) => {
    const o = owns(t), n = o ? '' : tight(words(called(t))); if (o) first(by, o.id, i, 'program'); if (n) first(by, 'tool ' + n, i, 'name');
    for (const p of [A.hostOf(t) ? '' : t.at, t.in, ...(t.uses || [])]) {
      if (!full(p)) continue; const l = lies(p, A.places); if (l.where === 'windows' || !l.first) continue; const h = A.byPlace(p);
      first(folder, h ? h.at : l.where === 'program' && l.second && A.inner.get(l.first)?.length > 1 ? l.second : l.first, i, 'folder');
    }
  });
  T.forEach((t, i) => {
    for (const p of t.pids || (t.pid ? [t.pid] : [])) if (pid.has(p) && pid.get(p) !== i) join(pid.get(p), i, 'parent');
    if (t.k === 'run') for (const p of t.up || []) if (pid.has(p) && pid.get(p) !== i) join(pid.get(p), i, 'parent');
  });
  const mk = (t) => { const m = makerKey(t.maker); return m.startsWith('microsoft') || (A.hostOf(t) && !m) ? '' : m; }; T.forEach((t, i) => first(maker, mk(t), i, 'maker'));
  /* What belongs to no program that is known, but was made in the same two minutes as the things of exactly one that is, goes with that one. */
  const born = (t) => t.made || (t.k === 'run' ? Math.max(0, ...(t.since || [])) : 0), owned = new Set(); T.forEach((t, i) => { if (owns(t)) owned.add(top(i)); }); const lone = new Map();
  T.forEach((t, i) => { if (!owned.has(top(i))) lone.set(top(i), [...(lone.get(top(i)) || []), i]); });
  for (const l of lone.values()) {
    const near = new Set(); for (const i of l) if (born(T[i])) T.forEach((x, j) => { if (owned.has(top(j)) && born(x) && Math.abs(born(x) - born(T[i])) < 12e4) near.add(top(j)); });
    if (near.size === 1) for (const i of l) { why.delete(i); join([...near][0], i, 'moment'); }
  }
  const G = new Map(); facts.forEach((f, i) => { const r = top(i); if (!G.has(r)) G.set(r, []); G.get(r).push({ ...f, tie: why.get(i) || '' }); });
  return [...G.values()].map((l) => {
    const own = l.map((f) => owns(f.now || f.was)).filter(Boolean), p = l.map((f) => f.now || f.was), prog = own[0],
      m = p.find((t) => t.maker && !makerKey(t.maker).startsWith('microsoft')) || p.find((t) => t.maker), named = p.find((t) => t.k === 'program') || null;
    return {
      name: named ? title(named.name) : prog ? prog.name
        : p.filter((t) => t.k === 'run').map(called).find(Boolean) || p.find((t) => t.product && !ofWindows(t, A.win) && !A.lent(t))?.product || p.find((t) => t.k === 'service' && t.says)?.says || (p.find((t) => t.k === 'folder') || p[0]).name.replace(/^\\/, ''),
      maker: (named || prog || m || {}).maker || '', listed: !!named, facts: l
    };
  }).sort((a, b) => b.facts.length - a.facts.length);
}
const TIE = {
  program: 'it belongs to the same program', name: 'it goes by the same name', folder: 'it lies in the same folder', maker: 'it has the same maker', parent: 'one has started the other',
  moment: 'it was made in the same two minutes', '': ''
};
const VERB = {
  service: { on: ['has stopped', 'runs now'], start: null, at: 'lies elsewhere now' }, driver: { on: ['is no longer loaded', 'is loaded now'], start: null, at: 'lies elsewhere now' },
  task: { enabled: ['is switched off', 'is switched on'], at: 'starts something else now', again: 'starts at other times now' },
  start: { enabled: ['is switched off', 'is switched on'], at: 'starts something else now' },
  port: { open: ['can only be reached from this computer now', 'can be reached from other computers now'] }, program: { version: 'has a new version', at: 'lies elsewhere now' },
  run: { at: 'lies elsewhere now' }, path: { dead: ['names a folder that is there again', 'names a folder that is gone'] }, pending: { n: 'has another number of files waiting' }, folder: {}
};
function tell(f, pic) {
  const t = f.now || f.was, n = item(t, pic); if (f.what === 'came') return { ...n, text: say(t, pic) }; if (f.what === 'gone') return { ...n, text: 'It is no longer there.' };
  if (f.what === 'again') return { ...n, text: 'It was started again.' };
  if (f.what === 'moved') return {
    ...n,
    text: {
      moved: `It lay in another place before: ${short(f.was.at || f.was.name, pic.folders)}.`, renamed: `It had another name before: ${shown(f.was.name)}.`,
      'passed on': `${f.was.by || 'Another program'} held it before.`, renewed: t.version ? `A new version. Before it was ${f.was.version || 'another one'}.` : 'The same under a new number.'
    }[f.how]
  };
  return { ...n, text: f.fields.map((x) => {
    const v = VERB[t.k][x];
    return x === 'start'
      ? `It ${{ boot: 'starts with the computer now', system: 'starts with the computer now', auto: 'starts with the computer now', manual: 'is only started when something asks for it now', disabled: 'is switched off now' }[t.start] || 'starts in another way now'}.`
      : `It ${Array.isArray(v) ? v[t[x] ? 1 : 0] : v}.`;
  }).join(' ') };
}
function item(t, pic) {
  const f = pic.folders;
  return {
    key: key(t), k: t.k,
    name: t.k === 'folder' || t.k === 'pending' ? short(t.at, f) : t.k === 'path' ? short(t.at || t.name, f) : t.k === 'port'
      ? `${t.proto.toUpperCase()} port ${some(t.ports.map(String), 3)}${t.by ? `, ${t.by}` : ''}` : t.k === 'service' || t.k === 'driver' ? t.says || t.name : t.k === 'run' ? carrier(t)
      : shown(t.name.replace(/^\\/, ''))
  };
}
function between(a, b, earlier = []) {
  const s = sift(differ(a, b), a, b, earlier), came = s.shown.filter((f) => f.what !== 'gone'), gone = s.shown.filter((f) => f.what === 'gone'),
    old = new Set(a.things.filter((t) => t.k === 'program').map((t) => low(title(t.name)) + makerKey(t.maker))),
    G = (l, p, pic) => groups(l, p).map(
      (g) => (
        {
          name: g.name, maker: g.maker, before: old.has(low(g.name) + makerKey(g.maker)), listed: g.listed, ids: g.facts.map((f) => key(f.now || f.was)),
          things: g.facts.map((f) => ({ ...tell(f, pic), what: f.what, tie: TIE[f.tie] }))
        }
      )
    );
  return {
    from: { id: a.id, at: a.at, name: a.name }, to: { id: b.id, at: b.at, name: b.name }, came: G(came, b, b), gone: G(gone, a, a),
    left: s.left.map((f) => ({ ...item(f.now || f.was, b), what: f.what, why: WHY[f.why], reason: f.why }))
  };
}

/* The whole picture for people: by kind, what is there, who made it, who started it. The parts of Windows are marked, so that they can be left out. */
function whole(p) {
  const A = atlas(p), kinds = {}, n = { programs: 0, services: 0, drivers: 0, ports: 0, starts: 0, windows: 0 };
  for (const t of p.things) {
    if (t.own) continue;
    const w = ofWindows(t, A.win) || (t.k === 'path' && within(low(t.at || ''), A.win)), up = t.k === 'run' ? (t.up || []).map((q) => A.byPid.get(q)).find(Boolean) : null, o = A.whose(t);
    (kinds[t.k] ||= []).push(
      {
        ...item(t, p), what: say(t, p) + (up ? ` ${up.name} has started it.` : ''),
        of: [o && t.k !== 'program' && low(o.name) !== low(t.name) ? o.name : '', t.maker].filter(Boolean).join(', '), windows: w, on: alive(t), back: comes(t),
        when: comes(t) ? when(t, p.at).map((x) => x.text)[0] : ''
      }
    );
    if (w) { n.windows++; continue; } if (t.k === 'run' && t.on) n.programs += t.n; if (t.k === 'service' && t.on) n.services++; if (t.k === 'driver' && t.on) n.drivers++;
    if (t.k === 'port' && t.on) n.ports += t.ports.length; if (comes(t)) n.starts++;
  }
  for (const l of Object.values(kinds)) l.sort((a, b) => a.windows - b.windows || b.on - a.on || b.back - a.back || (low(a.name) < low(b.name) ? -1 : 1));
  return { id: p.id, name: p.name, at: p.at, kinds, n, dark: dark(p, A) };
}

/* ==== the final record ============================================================================================== */

/* One page. The same questions for a program and for anything else: what was meant, what ended, what still has to stop, what rests, what remains and with whom, what is not known.
   parts: [{ text, state: 'ended' | 'runs' | 'undoing' | 'rests' | 'stays' | 'unknown', who, when }] */
const STATES = ['ended', 'runs', 'undoing', 'rests', 'stays', 'unknown'];
function settle(r) {
  const parts = (Array.isArray(r.parts) ? r.parts : []).filter(Boolean).map(
    (p) => (
      {
        text: String(p.text || '').trim().slice(0, 600), state: STATES.includes(p.state) ? p.state : 'unknown', who: String(p.who || '').trim().slice(0, 200),
        when: String(p.when || '').trim().slice(0, 200)
      }
    )
  ).filter((p) => p.text),
    n = (s) => parts.filter((p) => p.state === s).length;
  const verdict = judge({ runs: n('runs'), undoing: n('undoing'), again: n('rests'), perhaps: n('unknown'), known: n('ended') > 0 }), t = (x, k) => String(x || '').trim().slice(0, k);
  return {
    title: t(r.title, 200), not: t(r.not, 600), by: t(r.by, 200), note: t(r.note, 2000), kind: r.kind === 'computer' ? 'computer' : 'other', at: +r.at || Date.now(), parts, verdict,
    head: verdict === 'partly' && !n('ended') ? HEAD.none : HEAD[verdict]
  };
}
function recordOf(a) {
  const p = [],
    put = (l, state, who) => l.forEach(
      (x) => p.push(
        {
          text: `${{ run: 'Program', service: 'Service', driver: 'Driver', task: 'Planned task', start: 'Start at sign-in', port: '', program: 'Installed program', path: 'PATH entry', folder: 'Folder', pending: 'Files in' }[x.k]} ${x.name}`.trim(),
          state, who: typeof who === 'function' ? who(x) : who || '', when: (x.when || [])[0] ? x.when[0].text : ''
        }
      )
    );
  put(a.ended.filter((x) => x.active), 'ended');
  /* Without an earlier picture nothing is named that has stopped, only that Windows does not list it. The record must say the same as the answer. */
  if (!p.length && (a.verdict === 'ended' || a.head === HEAD.partly)) p.push({ text: (a.way || {}).folder ? `What worked in the folder ${a.name}` : `Installed program ${a.name}`, state: 'ended', who: '', when: '' });
  put(a.runs, 'runs'); put(a.undoing, 'undoing', (x) => (x.k === 'run' ? 'it still runs' : 'at the next restart of the computer'));
  put([...a.again, ...a.open], 'rests'); put(a.perhaps, 'unknown');
  put(
    a.stays, 'stays',
    (x) => (
      (x.used || []).length ? `${x.guess ? 'perhaps ' : ''}used by ${some(x.used)}` : { documents: 'your documents', settings: 'your settings', data: 'data, licences and logs', own: 'your own folder' }[x.where] || ''
    )
  );
  put(a.lies, 'stays', 'does nothing');
  return {
    title: a.name, not: a.around.length ? `${some(a.around, 6)}, and Windows itself` : 'the rest of this computer', by: '', note: (a.dark || []).join('\n'), kind: 'computer', at: a.at, parts: p,
    verdict: a.verdict, head: a.head
  };
}

module.exports = {
  differ, sift, whole, atlas, scopeOf, choices, listed, over, judge, between, groups, recordOf, settle, ways, safe, words, title, makerKey, sameMaker, ofWindows, key, short, moment, when, say, list,
  some, many, WHY, HEAD, TRAITS, MARKS, HAND, flat
};
