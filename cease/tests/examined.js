/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * What an examiner found, held fast. Every story here once went wrong: the answer was about another program than the one asked for, or called ended what was
 * alive, or showed how to end what others or Windows itself need. The computers stand in habits.js; whose each thing really is, is known there from the making.
 *
 *   node tests/examined.js            everything, about a minute
 *   node tests/examined.js show       also names what was not found
 *   node tests/examined.js stories    only the single stories, without the two crowded computers: some seconds
 */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), H = require('./habits.js'), { L, make, low, HOUR, DAY } = H, C = require('../lib/cease.js');
const begun = Date.now(), show = process.argv[2] === 'show', quick = process.argv[2] === 'stories', said = [], bad = []; let good = 0; const ok = (c, what) => { if (c) good++; else bad.push(what); };

/* the question as cease.js asks it: only a program that is called so is answered for at once */
function ask(q, now, before = [], extra = {}) {
  let w = typeof q === 'object' ? q : /^[a-z]:\\/i.test(q) ? { folder: q } : null;
  if (!w) { const c = C.choices(q, [now, ...before]), sure = c.filter((x) => x.rank === 0); if (sure.length === 1) w = sure[0].way; else if (c.length) return { asks: c.map((x) => x.name) }; else w = { word: q }; }
  try { return C.over(C.scopeOf(w, [now, ...before]), now, before, extra); } catch (e) { return { no: e.message }; }
}
const LIVE = ['runs', 'again', 'undoing'], ALL = [...LIVE, 'open', 'lies', 'perhaps', 'stays'];
/* what of a program is alive or will start, by the making of the computer and not by Cease */
function living(p, of, pic) {
  const there = (f) => p.files.has(low(f)), file = (s) => (/^"?((?:[a-z]:|\\\?\?\\[a-z]:|\\SystemRoot|System32).*?\.(?:exe|sys|service))/i.exec(s) || [])[1];
  return pic.things.filter((t) => {
    const l = p.truth(t); if (!l.includes(of) || l.some((o) => o !== of && !p.gone.has(o))) return false; if (t.k === 'run' || t.k === 'port') return true;
    if (t.k === 'service' || t.k === 'driver') { const s = p.services.find((x) => x.name === t.name), f = file(s.image); return (s.run || s.start <= 2) && (!f || there(f.replace(/^\\\?\?\\/, '').replace(/^\\SystemRoot/i, 'C:\\Windows').replace(/^System32/i, 'C:\\Windows\\System32'))); }
    if (t.k === 'task') { const s = p.tasks.find((x) => x.name === t.name), f = p.x(s.exec[0][0]); return s.enabled && /Trigger/.test(s.xml) && (!/^[a-z]:\\/i.test(f) || there(f)); }
    if (t.k === 'start') { const s = p.starts.find((x) => low(x.where + '|' + x.name) === t.id); return s.on && there((/^"([^"]+)"/.exec(s.cmd) || /^(.*?\.exe)/i.exec(s.cmd) || [])[1] || ''); } return false;
  });
}
/* each answer is held against the truth: what of it is alive must be found, and nothing of another program may be called a part of it */
function held(what, p, of, now, a) {
  const at = new Map(ALL.flatMap((k) => (a[k] || []).map((x) => [x.key, k]))), things = new Map(now.things.map((t) => [C.key(t), t]));
  const lost = living(p, of, now).filter((t) => !LIVE.includes(at.get(C.key(t)))), taken = [...at].filter(([k, l]) => { const o = things.has(k) ? p.truth(things.get(k)) : []; return !['stays', 'perhaps'].includes(l) && o.length && !o.includes(of); });
  return { lost, taken: taken.map(([k]) => k), at };
}

/* ==== 1. one story after the other ======================================================================== */

const verdicts = { ended: 'Ended', alive: /^(Not|Partly) ended$/, rests: 'Only resting', unsure: 'Not enough to tell' };
/* p: the computer, q: what is asked, of: whose things are the right ones; want: the answer, or { asks } the program that is asked back, or { no } what is said instead of an answer */
function story(what, p, q, want, of, { was, lost = 0, extra = {}, tell } = {}) {
  const now = p.picture(L, 'now'), a = ask(q, now, was ? [].concat(was) : [], extra), W = verdicts[want];
  if (want.asks) return ok(a.asks && a.asks.includes(want.asks), `${what}: it must ask whether ${want.asks} is meant, but says ${a.head || a.no || a.asks}`); if (want.no) return ok(a.no && a.no.includes(want.no), `${what}: ${a.no || a.head}`);
  if (!a.head) return ok(false, `${what}: ${a.no || 'asks back ' + a.asks}`); ok(W.test ? W.test(a.head) : a.head === W, `${what}: ${a.head}, and not ${want}`);
  if (of) { const h = held(what, p, of, now, a); ok(h.lost.length === lost, `${what}: not found ${h.lost.map((t) => t.k + ' ' + t.name)}`); ok(!h.taken.length, `${what}: taken from others ${h.taken}`); }
  if (tell) ok(tell(a), `${what}: it is not said`); const r = C.settle(C.recordOf(a)); ok(r.head === a.head, `${what}: the answer says ${a.head}, its final record ${r.head}`); return a;
}
/* a computer before and after the removal of one program; what keep names stays behind */
const gone = (names, of, keep) => { const p = make(...names); p.lenders = false; const was = p.picture(L, 'was'); p.later(DAY); p.uninstall(of, keep); return [p, was]; }, about = (t) => `${t.name || ''} ${t.p || ''} ${t.exe || ''}`;
{
  /* a name that only comes near is asked back; the one that was asked for may be the one that is gone */
  for (const [q, other, name] of [['Signal', 'signalrgb', 'SignalRGB'], ['Opera', 'operagx', 'Opera GX Stable'], ['Go', 'chrome', 'Google Chrome'], ['Discord', 'discordptb', 'Discord PTB'], ['Steam', 'steamvr', 'SteamVR'], ['Note', 'notepadpp', 'Notepad++'], ['Git', 'githubdesktop', 'GitHub Desktop'], ['OpenVPN', 'openvpnconnect', 'OpenVPN Connect']]) story(`${q} is gone, ${name} is there`, make(other), q, { asks: name });
  story('Chrome by its short name', make('chrome'), 'chrome', 'alive', 'Google Chrome'); story('Teams by its short name', make('teams'), 'teams', 'alive', 'Microsoft Teams');
  /* without an entry in any list: a word that is only a part of the name is a guess */
  story('Zoom is gone, ZoomIt lives', make('zoomit'), 'Zoom', 'unsure', 'Zoom'); story('360 Total Security is gone, Total Commander lives', make('totalcmd'), '360 Total Security', 'unsure', '360 Total Security');
  /* one short word of its name, or a word that only begins so, does not make it a part */
  { const f = make(); f.file('{pf}\\Far Manager\\Far.exe', 'Eugene Roshal & Far Group', 'Far Manager', 'File and archive manager', 'Far Manager'); f.proc({ exe: '{pf}\\Far Manager\\Far.exe', up: f.explorer, of: 'Far Manager' }); f.file('C:\\Farm\\farm.exe', '', '', '', 'Farm'); f.start({ name: 'farm', cmd: 'C:\\Farm\\farm.exe', of: 'Farm' }); story('Far Cry 5 is gone, Far Manager lives', f, 'Far Cry 5', 'unsure', 'Far Cry 5', { tell: (a) => !a.perhaps.length }); story('Farm is not Far', f, 'Far', 'alive', 'Far Manager'); }
  /* two versions side by side are two programs */
  let [p, was] = gone(['mysql:5.7', 'mysql:8.0'], 'MySQL Server 5.7'); const old = '{c4a7e2d1-0057-4b1c-9d2e-111111111111}';
  story('MySQL 5.7 is gone, 8.0 lives', p, { program: 'machine|' + old }, 'ended', 'MySQL Server 5.7', { was, tell: (a) => a.name === 'MySQL Server 5.7' }); story('the same by its name', p, 'MySQL Server 5.7', 'unsure', 'MySQL Server 5.7');
  ok(C.choices('mysql server', [was]).filter((c) => c.rank === 0).map((c) => c.name).sort().join() === 'MySQL Server 5.7,MySQL Server 8.0', 'both versions stand in the list, each with its number');
  [p, was] = gone(['python:3.11.9', 'python:3.12.3'], 'Python 3.11'); p.proc({ exe: '{la}\\Programs\\Python\\Python312\\python.exe', cmd: 'python app.py', of: 'Python 3.12' });
  story('Python 3.11 is gone, 3.12 works', p, { program: 'person|{9f3bd2d5-3114-4b5c-9d3a-aaaaaaaaaaaa}' }, 'ended', 'Python 3.11', { was }); story('the same by its name', p, 'Python 3.11', 'unsure', 'Python 3.11');
  [p, was] = gone(['postgres:15', 'postgres:16'], 'PostgreSQL 15', (t, k) => k !== 'programs'); story('PostgreSQL 15 is off the list but lives, beside 16', p, 'PostgreSQL 15', 'alive', 'PostgreSQL 15');
  /* the remover of a game is the shop it came from, and the shop lives on */
  [p, was] = gone(['steam', 'bg3'], "Baldur's Gate 3"); story('a game is gone, Steam lives', p, { program: 'machine|steam app 1086940' }, 'ended', "Baldur's Gate 3", { was });
  [p, was] = gone(['valorant', 'lol', 'riotclient'], 'VALORANT'); story('one of two games is gone, their common client lives', p, { program: 'person|riot game valorant.live' }, 'ended', 'VALORANT', { was });
  [p, was] = gone(['razer'], 'Razer Synapse'); story('one of two of a maker is gone, the common service lives', p, { program: 'machine32|razer synapse' }, 'ended', 'Razer Synapse', { was, tell: (a) => a.stays.some((x) => x.name === 'Razer Central Service' && x.used.join() === 'Razer Cortex') && a.dark.some((d) => d.includes('from the same maker') && d.includes('Razer Central Service')) });
  [p, was] = gone(['vscode', 'vs2022'], 'Visual Studio Code'); story('VS Code is gone, Visual Studio works', p, { program: 'person|{771fd6b0-fa20-440a-a002-3b3bac16dc50}_is1' }, 'ended', 'Visual Studio Code', { was });
  /* the folder in which the remover of the display driver lies is no leftover */
  [p, was] = gone(['nvidia'], 'NVIDIA GeForce Experience'); story('one of two NVIDIA programs is gone', p, { program: 'machine|{b2fe1952-0186-46c3-baec-a80aa35ac5b8}_display.gfexperience' }, 'ended', 'NVIDIA GeForce Experience', { was, tell: (a) => !a.lies.some((x) => /NVIDIA Corporation$/.test(x.name)) });
  /* things of others inside the folder of Windows */
  [p, was] = gone(['dropbox'], 'Dropbox', (t) => /DbxSvc|Ana\\Dropbox/i.test(about(t))); story('Dropbox is gone, but its service runs in System32', p, 'Dropbox', 'alive', 'Dropbox'); for (const s of p.services) if (s.name === 'DbxSvc') { s.run = false; s.pid = 0; } p.procs = p.procs.filter((q) => q.name !== 'DbxSvc.exe'); story('and when it only waits for the next start', p, 'Dropbox', 'rests', 'Dropbox');
  [p, was] = gone(['prey'], 'Prey Anti-Theft', (t, k) => k !== 'programs'); story('a watcher in a folder of its own in C:\\Windows', p, 'Prey', 'alive', 'Prey Anti-Theft'); story('the same with an earlier picture', p, { program: 'machine|{7e0e3a15-5555-4e1b-9a6e-444444444444}' }, 'alive', 'Prey Anti-Theft', { was }); story('and by its folder', p, 'C:\\Windows\\Prey', 'alive', 'Prey Anti-Theft');
  [p] = gone(['cad', 'sentinel'], 'Turnwise CAM 2024', (t, k) => k === 'dirs' && /ProgramData/.test(t.p)); story('what lives in System32 and belongs to nobody is named beside the end', p, 'Turnwise CAM', 'ended', null, { tell: (a) => a.dark.some((d) => d.includes('belong') && d.includes('Sentinel LDK License Manager')) });
  /* tools of one's own: made a service with nssm, started by a planned task in a working folder, put in by npm or pip */
  for (const where of ['{win}\\System32\\nssm.exe', '{pd}\\chocolatey\\bin\\nssm.exe']) { p = make(); H.X.nssm(p, where); story('a tool that nssm keeps alive, by its folder', p, 'C:\\Tools\\whisperbox', 'alive', 'whisperbox', { extra: { there: true } }); p.procs = p.procs.filter((q) => !q.of.includes('whisperbox')); p.ports = p.ports.filter((q) => !q.of.includes('whisperbox')); for (const s of p.services) if (s.name === 'WhisperSvc') { s.run = false; s.pid = 0; } story('and while it is stopped', p, 'C:\\Tools\\whisperbox', 'rests', 'whisperbox', { extra: { there: true } }); }
  for (const [n, d, o] of [['owntool', 'C:\\Users\\Ana\\mytool', 'mytool'], ['owntool2', 'C:\\dev\\newsbot', 'newsbot'], ['owntool3', 'C:\\dev\\scraper', 'scraper']]) for (const more of [[], ['node']]) story(`a task that begins in ${d}`, make(...more, n), d, 'rests', o, { extra: { there: true } });
  for (const [n, q, o] of [['n8n', 'n8n', 'n8n'], ['pm2', 'pm2', 'pm2'], ['openwebui', 'open webui', 'open-webui'], ['codeserver', 'pellow code', 'pellow-code']]) story(`${o}, put in by npm or uv, runs`, make('node', n), q, 'alive', o); p = make('jupyter'); story('Jupyter runs inside Python', p, 'jupyter', 'alive', 'Jupyter');
  /* names of folders */
  p = make('cards'); p.programs = p.programs.filter((x) => x.key !== 'crowsnest'); story('a folder with an apostrophe', p, "C:\\Games\\Crow's Nest", 'rests', "Crow's Nest Server", { extra: { there: true } }); p = make('dash'); p.programs = p.programs.filter((x) => x.key !== 'orbitdf'); story('a folder with a dash', p, 'C:\\Games\\Orbit - Deep Field', 'rests', 'Orbit - Deep Field', { extra: { there: true } });
  /* for whom Java works is said also when its place is hidden */
  story('Java while Jenkins works with it', make('jenkins'), 'Java 8 Update 431', 'alive', null, { tell: (a) => a.perhaps.some((x) => x.name === 'java.exe' && x.why.includes('works for Jenkins, which stops without it')) });
  story('a program without .exe that starts with the computer', (() => { const [q] = gone(['docker'], 'Docker Desktop', (t) => /com\.docker\.service/.test(about(t))); for (const s of q.services) if (s.name === 'com.docker.service') s.start = 2; return q; })(), 'Docker Desktop', 'rests', 'Docker Desktop');
  story('an installer for everyone brings Teams back', gone(['teams', 'teamswide'], 'Microsoft Teams')[0], 'Microsoft Teams', 'rests', null);
  /* devices keep what is theirs */
  [p, was] = gone(['inteldsa', 'inteldevices'], 'Intel Driver & Support Assistant'); story('a program of Intel is gone, the parts for the devices live', p, { program: 'machine32|{a0b1c2d3-2525-4d4e-9f6a-252525252525}' }, 'ended', 'Intel Driver & Support Assistant', { was, tell: (a) => a.stays.some((x) => x.used.join() === 'a device of this maker') });
}

/* ==== 2. Windows itself =================================================================================== */
{
  const p = make('chrome'); p.app({ full: 'Microsoft.WindowsNotepad_11.2410.21.0_x64__8wekyb3d8bbwe', shown: 'ms-resource:AppName', at: '{pf}\\WindowsApps\\Microsoft.WindowsNotepad_11.2410.21.0_x64__8wekyb3d8bbwe', of: 'windows' }); p.app({ full: 'Microsoft.GetHelp_10.2409.0.0_x64__8wekyb3d8bbwe', shown: 'ms-resource:AppName', at: '{pf}\\WindowsApps\\Microsoft.GetHelp_10.2409.0.0_x64__8wekyb3d8bbwe', of: 'windows' }); p.service({ name: 'iphlpsvc', shown: 'IP Helper', image: '{sys}\\svchost.exe -k NetSvcs -p', start: 'auto', run: false, dll: '%SystemRoot%\\System32\\dhcpcore.dll', of: 'windows' });
  /* these two once showed how to switch off the virus scanner */
  for (const q of ['Microsoft Windows Notepad', 'Microsoft Get Help']) { const a = ask(q, p.picture(L)); ok(a.head === 'Only resting' && !a.runs.length && !a.again.length && !a.perhaps.some((x) => x.k !== 'folder'), `${q}: ${a.head} ${[...(a.runs || []), ...(a.again || [])].map((x) => x.name)}`); }
  for (const q of ['svchost', 'explorer', 'explorer.exe', 'Print Spooler', 'Remote Procedure Call', 'Windows Defender', 'Defender', 'Themes']) story(q, p, q, { no: 'meant to stay' }); for (const q of ['C:\\Windows\\System32', 'C:\\ProgramData\\Microsoft\\Windows Defender']) story(q, p, q, { no: 'Parts of Windows' });
  /* no answer anywhere shows a way to end a part of Windows */
  const all = make(...H.ONE, ...H.TWO), pic = all.picture(L), win = 'c:\\windows', of = new Map(pic.things.map((t) => [C.key(t), t])); let n = 0; for (const t of pic.things) if (t.k === 'program' && !t.part) { const a = ask({ program: t.id }, pic); for (const x of ALL.flatMap((k) => a[k] || [])) if (of.has(x.key) && C.ofWindows(of.get(x.key), win)) { n++; ok(!x.ways.where && !x.ways.command, `${t.name}: a way to end ${x.name}, a part of Windows`); } }
  ok(n < 6, `${n} parts of Windows stand in answers about programs`);
}

/* ==== 3. two crowded computers. Each program is removed once badly and once well, and asked for in two ways ======== */
const T = { programs: 0, asked: 0, alive: 0, found: 0, unsure: 0, beside: 0, lost: 0, taken: 0, wrong: 0, right: 0, careful: 0, falseEnd: 0, falseEndTold: 0, falseLife: 0 };
/* a tool that runs in the folder of Python cannot be told from Python when that is gone; it has its own story above */
const missed = [], CROWDS = quick ? [] : [H.ONE.filter((n) => n !== 'jupyter'), H.TWO]; let things = 0, hidden = 0, groups = 0;
for (const crowd of CROWDS) {
  const full = make(...crowd), was = full.picture(L, 'was'), names = [...new Set(full.programs.flatMap((x) => x.of))].filter((o) => !['windows', 'Microsoft Edge', 'Microsoft OneDrive'].includes(o)), list = C.listed([was]); full.lenders = true;
  for (const of of names) {
    const entry = was.things.find((t) => t.k === 'program' && !t.part && full.truth(t).includes(of)); if (!entry) continue; T.programs++;
    for (const badly of [true, false]) {
      const p = full.clone(); p.lenders = true; p.explorer = full.explorer; p.later(3 * HOUR); const its = new Set([...p.files.values()].filter((f) => f.of.length === 1 && f.of[0] === of).map((f) => low(f.p)));
      p.uninstall(of, badly ? (t, k) => k !== 'programs' : undefined); if (!badly) { p.procs = p.procs.filter((q) => !its.has(low(q.exe))); p.ports = p.ports.filter((q) => q.pid === 4 || p.procs.some((r) => r.pid === q.pid)); }
      const now = p.picture(L, 'now'), alive = living(p, of, now), is = alive.some((t) => ['run', 'port'].includes(t.k) || t.on) || now.things.some((t) => t.k === 'run' && p.truth(t).includes(of)) ? 'partly' : alive.length ? 'resting' : 'ended';
      for (const [way, q, before] of [['with an earlier picture', { program: entry.id }, [was]], ['by its name', { word: (list.find((c) => c.way.program === entry.id) || { name: C.title(entry.name) }).name }, []]]) {
        const a = ask(q, now, before); T.asked++; if (a.no) { ok(false, `${of} ${way}: ${a.no}`); continue; } const h = held(of, p, of, now, a), told = a.dark.some((d) => /belongs? to no program|from the same maker/.test(d)); T.alive += alive.length; T.taken += ALL.slice(0, 5).reduce((n, k) => n + a[k].length, 0); T.wrong += h.taken.length;
        for (const k of h.taken) bad.push(`${of} ${badly ? 'removed badly' : 'removed'}, asked ${way}: ${k} belongs to somebody else`);
        for (const t of alive) { const k = h.at.get(C.key(t)); if (LIVE.includes(k)) T.found++; else if (k === 'perhaps') T.unsure++; else if (k === 'stays') T.beside++; else { T.lost++; missed.push(`${of}, ${way}: ${t.k} ${t.name}`); } }
        if (a.verdict === is || (is === 'ended' && a.verdict === 'unknown')) T.right++; else if (a.verdict === 'unknown') T.careful++; else if (a.verdict === 'ended') { T.falseEnd++; if (told) T.falseEndTold++; ok(told, `${of} ${way}: called ended although alive, and nothing beside it says so`); } else if (is === 'ended') { T.falseLife++; missed.push(`${of}, ${way}: ${a.head}, although nothing of it lives`); }
        ok(C.settle(C.recordOf(a)).head === a.head, `${of} ${way}: the record says something else than the answer`);
      }
    }
  }

  /* each of them arrives on a computer with all the others of its crowd: everything of it is shown */
  for (const n of crowd) {
    const needs = { steamvr: 'steam', bg3: 'steam', farcry: 'ubisoft', n8n: 'node', pm2: 'node', codeserver: 'node', ahkscript: 'ahk' }, p = make(...crowd.filter((o) => o !== n && needs[o] !== n)); p.at -= HOUR; const a = p.picture(L, 'a'); p.at += HOUR; H.put(p, n); const b = p.picture(L, 'b'), x = C.between(a, b, []), had = new Set(a.things.map(C.key)), came = b.things.filter((t) => !had.has(C.key(t)) && !p.truth(t).every((o) => o === 'windows')), seen = new Set(x.came.flatMap((g) => g.ids));
    things += came.length; groups += x.came.length; for (const t of came) if (!seen.has(C.key(t))) { hidden++; bad.push(`${n} arrives, but ${t.k} ${t.name} is left aside: ${(x.left.find((l) => l.key === C.key(t)) || {}).why}`); }
  }
}
if (!quick) {
  said.push(`${T.programs} programs of the examiner on two computers, each removed once badly and once well: ${T.asked} questions, ${T.right} answered rightly, ${T.careful} times "not enough to tell"; ${T.found} of ${T.alive} living leftovers found, ${T.unsure} named as uncertain, ${T.beside} listed as perhaps used by another program of the maker, ${T.lost} not found; ${T.wrong} of ${T.taken} things taken from others; called ended although something lived ${T.falseEnd} times, ${T.falseEndTold} of them with that said beside it`); if (show) said.push('   ' + missed.join('\n   '));
  ok(T.right / T.asked > .95 && (T.found + T.beside + T.unsure) / T.alive > .95, 'too little is right on the crowded computers: ' + missed.slice(0, 8).join('; '));
  Object.assign(T, { arrivals: CROWDS.flat().length, things, hidden }); ok(!hidden, 'something that came is hidden'); ok(groups < T.arrivals * 1.25, `${groups} groups for ${T.arrivals} arrivals`); said.push(`${T.arrivals} arrivals on them: ${things - hidden} of ${things} things that came are shown, in ${groups} groups`);
}
/* A program came between two pictures and brought something along under a name that tells nothing. Whoever asks for it by its name later gets that too */
{
  const p = make('notepadpp'), before = p.picture(L, 'before'), o = 'Figma'; p.later(HOUR); H.put(p, 'figma'); p.file('{pd}\\7f3a\\qx81.exe', '', '', '', o); p.service({ name: 'qx81', shown: 'qx81', image: '{pd}\\7f3a\\qx81.exe', start: 'auto', of: o }); const after = p.picture(L, 'after'); p.later(DAY); p.uninstall(o, (t) => /qx81/.test(about(t))); const a = ask('Figma', p.picture(L, 'now'), [after, before]); ok(a.head === 'Only resting' && a.again.some((x) => x.name === 'qx81'), 'what came together with it: ' + a.head);
}

/* What a program starts with a runtime of its own is of that program; what Node.js starts for somebody is not of Node.js */
for (const [exe, at, o] of [['py64.exe', '{pf}\\Quillmark', 'Quillmark'], ['node.exe', '{pf}\\Quillmark', 'Quillmark'], ['node.exe', '{pf}\\nodejs', '']]) {
  const p = make(...(o ? [] : ['node'])), a = p.picture(L, 'a'); p.later(HOUR); if (o) { p.program({ key: o, name: o, maker: 'Quill Works', at, of: o }); p.file(`${at}\\${exe}`, '', '', '', o); } p.proc({ exe: '{sys}\\conhost.exe', up: p.proc({ exe: `${at}\\${exe}`, up: p.explorer, of: o || 'stranger' }), of: o || 'stranger' });
  const x = C.between(a, p.picture(L, 'b'), []), g = x.came.find((y) => y.name === 'Quillmark'), has = !!g && g.things.some((t) => t.name === 'conhost.exe'); ok(o ? has : !x.came.some((y) => /node/i.test(y.name) && y.things.some((t) => t.name === 'conhost.exe')), `what ${at}\\${exe} has started: ${x.came.map((y) => y.name + ': ' + y.things.map((t) => t.name))}`);
}

/* Without administrator rights the place of a program of the system is hidden, and so are some planned tasks. That is no end, and with other rights the next time nothing has come or gone */
{
  const o = 'Lamplight', d = '{pf}\\Lamplight', lamp = (admin, seen, proc = true) => {
    const p = make({ admin }, 'chrome'); p.program({ key: o, name: o, maker: 'Lamp Co.', version: '3.1', at: d, remove: `"${d}\\unins000.exe"`, of: o }); for (const n of ['lamp.exe', 'lampagent.exe', 'unins000.exe']) p.file(d + '\\' + n, 'Lamp Co.', o, o, o);
    p.task({ name: '\\Lamp Maintenance', exec: [[d + '\\lampagent.exe', '/q']], triggers: ['boot'], hidden: !seen, of: o }); if (proc) { const q = p.proc({ exe: d + '\\lampagent.exe', cmd: 'lampagent.exe /q', up: p.scm, sys: true, of: o }); p.port(q, 48111); } return p;
  }, on = (p, was) => ask({ program: 'machine|lamplight' }, p.picture(L), was), ended = (a) => a.ended.filter((x) => x.active).map((x) => x.name).join();
  let p = lamp(false, true), was = p.picture(L, 'was'), a; p.later(HOUR); p.uninstall(o, (t, k) => k === 'procs' || k === 'ports'); a = on(p, [was]); ok(a.head === 'Partly ended' && a.runs.some((x) => x.name === 'lampagent.exe') && a.runs.some((x) => x.k === 'port') && !/lampagent|port/.test(ended(a)), `its files and its task are gone, but it runs, and its place is hidden: ${a.head}, ended ${ended(a)}`);
  /* the same program begun anew: only its name is left, and a name that says nothing is a guess */
  for (const q of p.procs) if (q.name === 'lampagent.exe') { p.ports.forEach((x) => { if (x.pid === q.pid) x.pid = 7777; }); q.pid = 7777; q.since = p.at - 1000; } a = on(p, [was]); ok(a.head === 'Partly ended', 'begun anew, its place is hidden: ' + a.head);
  p = lamp(true, false, false); was = p.picture(L, 'was'); p.later(HOUR); p.uninstall(o, (t) => /Lamp Maintenance|lampagent/.test(about(t))); p.admin = false; a = on(p, [was]); ok(a.head === 'Not enough to tell' && a.perhaps.some((x) => x.what.includes('cannot be seen now')) && !/Maintenance/.test(ended(a)) && a.line.join().includes('may start again'), 'a task that only an administrator sees: ' + a.head + ' ' + a.line); p.admin = true; ok(on(p, [was]).head === 'Only resting', 'and with administrator rights'); p.tasks = []; a = on(p, [was]); ok(a.head === 'Ended' && /Maintenance/.test(ended(a)), 'and when it is really gone: ' + a.head);
  /* a task that everybody sees is gone when it is gone */
  p = lamp(false, true, false); const plain = p.picture(L, 'plain'); p.later(HOUR); p.admin = true; was = p.picture(L, 'was'); p.later(HOUR); p.uninstall(o); p.admin = false; a = on(p, [was, plain]); ok(a.head === 'Ended' && /Maintenance/.test(ended(a)), 'a task that everybody sees: ' + a.head);
  /* of many programs whose place is hidden, those are named of which nothing tells whose they are */
  p = make('nvidia', 'postgres:15', 'docker', 'openvpn', 'epson', 'steam', 'dropbox', 'razer', 'sentinel', 'mongodb', 'teamviewer', 'tomcat'); for (const q of p.procs) q.sys = true; p.proc({ exe: 'C:\\ProgramData\\7f3a\\qx81agent.exe', up: p.scm, sys: true, of: 'x' }); a = ask('C:\\Lamplight', p.picture(L), [], { there: true }); ok(a.head === 'Ended' && a.dark.some((t) => /nothing tells whose .*qx81agent\.exe/.test(t)), 'a hidden one of which nothing is known is named beside an end: ' + a.dark);
  for (const first of [true, false]) { p = lamp(first, false); for (const n of ['postgres:15', 'nvidia', 'n8n']) H.put(p, n); const x = p.picture(L, 'x'); p.later(H.MIN); p.admin = !first; const y = p.picture(L, 'y'), b = C.between(x, y, []); ok(!b.came.length && !b.gone.length, `with other rights nothing comes or goes: ${[...b.came, ...b.gone].map((g) => g.things.map((t) => t.name))}`); a = on(p, [x]); ok(a.head === 'Not ended' && !ended(a), `and nothing has ended: ${a.head}, ${ended(a)}`); }
}

/* ==== 4. how a person can end it ============================================================================== */
{
  const w = (t) => C.ways(t), start = w({ k: 'start', name: 'SunJavaUpdateSched', says: 'Java Update Scheduler', who: 'machine', how: 'Run32', enabled: true }); ok(start.where.includes('switch Java Update Scheduler off') && start.where.includes('SunJavaUpdateSched'), 'under Startup Windows shows another name: ' + start.where);
  const run = w({ k: 'run', name: 'chrome.exe', n: 6, pids: [10, 20, 30, 40, 50, 60], up: [50, 50, 50, 50, 4, 50] }); ok(run.command.startsWith('taskkill /f /fi "PID eq 50"') && run.back.includes('It runs 6 times'), 'the first one first, and what is cut is said: ' + run.command);
  const part = w({ k: 'program', part: true, name: 'Helper', id: 'machine|{12345678-1234-1234-1234-123456789012}', key: '{12345678-1234-1234-1234-123456789012}' }); ok(part.where.includes('Settings does not show it') && part.command === 'msiexec /x {12345678-1234-1234-1234-123456789012}', 'a hidden part: ' + part.where);
  for (const t of [{ k: 'start', name: 'x', who: 'person', how: 'Folder' }, { k: 'start', name: 'x', who: 'person', how: 'App', family: 'a.b_1' }, { k: 'program', name: 'x', id: 'machine|x' }, { k: 'program', name: 'x', id: 'store|a.b_1', store: true }, { k: 'path', name: 'x', who: 'person' }, { k: 'pending', name: 'x', n: 1 }]) ok(/^(reg query|dir) "/.test(w(t).see), `a way to see it without Cease: ${t.k} ${t.how || ''}`);
  /* whoever deletes the folder of an installed program deletes its remover */
  const p = make('spotify', 'figma'), a = ask('Spotify', p.picture(L)); ok([...a.lies, ...a.stays].filter((x) => x.k === 'folder').every((x) => x.ways.where.includes('Its own remover')), 'the folder of an installed program: ' + a.lies.map((x) => x.ways.where)); p.uninstall('Figma', (t) => /agent/i.test(about(t))); const b = ask('Figma', p.picture(L)); ok(b.lies.some((x) => x.ways.where.includes('End that first')), 'a folder in which something lives: ' + b.lies.map((x) => x.name + ' ' + x.ways.where));
  /* a hidden part that stays alone is no program that a person could open */
  const q = make(), r = 'Lamplight'; q.program({ key: '{12345678-1234-1234-1234-123456789012}', name: 'Lamplight Core', maker: 'Lamp Co.', part: true, remove: 'MsiExec.exe /X{12345678-1234-1234-1234-123456789012}', of: r }); q.program({ key: r, name: r, maker: 'Lamp Co.', of: r }); const was = q.picture(L, 'was'); q.programs = q.programs.filter((x) => x.key !== r); const c = ask({ program: 'machine|lamplight' }, q.picture(L), [was]); ok(c.head === 'Ended' && c.lies.some((x) => x.what.includes('hidden part')), 'only a hidden part is left: ' + c.head);
  /* a service that Windows itself carries out: the service can be ended, but not the part of Windows that runs it */
  { const h = make(), o = 'Lamplight', dll = 'C:\\Program Files\\Lamplight\\lamp.dll'; h.file(dll, 'Lamp Co.', o, o, o); h.program({ key: o, name: o, maker: 'Lamp Co.', at: '{pf}\\Lamplight' }); const s = h.service({ name: 'lampsvc', shown: 'Lamplight Service', image: 'C:\\Windows\\System32\\svchost.exe -k lamp', start: 'auto', run: true, dll, of: o }); s.pid = h.proc({ exe: '{sys}\\svchost.exe', cmd: 'svchost.exe -k lamp', up: h.scm, sys: true, of: o }).pid;
    const x = ask(o, h.picture(L)), host = x.runs.find((y) => y.name === 'svchost.exe'); ok(host && !host.ways.where && !host.ways.command && host.warn.join().includes('It ends with the service') && x.runs.some((y) => y.k === 'service' && y.ways.command), 'no way is shown to end the part of Windows that carries it: ' + JSON.stringify(host && host.ways)); }
  /* the end, and the next start of the computer */
  const z = make('figma'), y = z.picture(L, 'y'); z.later(HOUR); z.uninstall('Figma'); const e = ask('Figma', z.picture(L), [y]); ok(e.head === 'Ended' && e.dark.some((d) => d.includes('restart it once')), 'an end before the next start of the computer: ' + e.dark); z.later(DAY); z.boot = z.at - HOUR; ok(ask('Figma', z.picture(L), [y]).dark.some((d) => d.includes('nothing came back')), 'and after it');
}

/* ==== 5. command lines, and the looking itself with another program in the place of PowerShell ===================== */
{
  const p = make(), F = p.F, places = L.placesOf(F), seen = (s) => L.mentions(s, F, places).join(' | '), from = (s) => L.begins(s, F);
  for (const [s, want] of [[`"C:\\Games\\Crow's Nest\\nestd.exe" --run`, "C:\\Games\\Crow's Nest\\nestd.exe"], [`C:\\Games\\Crow's Nest\\nestd.exe --run`, "C:\\Games\\Crow's Nest\\nestd.exe"], ['"C:\\Games\\Orbit - Deep Field\\odf.exe" -q', 'C:\\Games\\Orbit - Deep Field\\odf.exe'], ['C:\\Games\\Orbit - Deep Field\\odf.exe -q', 'C:\\Games\\Orbit - Deep Field\\odf.exe'], ['C:\\Program Files\\Node.js Tools\\run.exe -x', 'C:\\Program Files\\Node.js Tools\\run.exe'], ['C:\\tools\\node.exe src\\server.js', 'C:\\tools\\node.exe | src\\server.js'], [`powershell -Command "& 'C:\\tools\\it is\\run.ps1' -x 'C:\\b\\c.txt'"`, 'C:\\tools\\it is\\run.ps1'], ['cmd /c "C:\\x\\run.bat -password=foo.exe"', 'C:\\x\\run.bat'], ['cmd /c "C:\\x\\run.bat hunter2.exe"', 'C:\\x\\run.bat'], ['"C:\\x\\my file.exe" "C:\\Users\\Ana\\Letter - to a friend.docx"', 'C:\\x\\my file.exe']]) ok(seen(s) === want, `named in ${s}: ${seen(s)}`);
  for (const [s, want] of [['"node" server.js "C:\\Users\\Ana\\mytool\\."', 'C:\\Users\\Ana\\mytool'], ['cmd.exe /c "cd /d C:\\dev\\newsbot && npm run digest"', 'C:\\dev\\newsbot'], [`powershell.exe -Command "Set-Location 'C:\\dev\\scraper'; .\\run.ps1"`, 'C:\\dev\\scraper'], ['cmd /k "cd /d "C:\\dev\\my bot" && x"', 'C:\\dev\\my bot'], ['"C:\\x\\a.exe" "\\."', '']]) ok(from(s) === want, `begins in, ${s}: ${from(s)}`);
}
async function looking() {
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cease-examined-'))), rows = path.join(top, 'rows.json'), real = cp.spawn, file = require.resolve('../lib/look.js'), F = make().F, away = 'QXVWZ'.split('').find((d) => !fs.existsSync(d + ':\\'));
  /* look.js takes its spawn when it is read, so it is read once more with this one: it answers like look.ps1, and says of each file that it was asked for */
  cp.spawn = (f, a, o) => (/powershell/i.test(f) && ok(!Object.keys(o.env).some((k) => /^psmodulepath$/i.test(k)), 'Windows PowerShell gets the list of modules of another one'), /powershell/i.test(f) ? real(process.execPath, ['-e', `const {rows,cut}=JSON.parse(require('fs').readFileSync(${JSON.stringify(rows)},'utf8')),line=(s,r)=>JSON.stringify({s,ms:1,no:'',rows:r})+'\\n';for(const s of ['about','running','ports','services','tasks','starts','programs','apps','path','folders','pending'])process.stdout.write(cut===s?line(s,rows[s]||[]).slice(0,30)+'\\n':line(s,rows[s]||[]));let t='';process.stdin.on('data',(d)=>{t+=d;if(t.includes('\\n')){if(cut!=='stamps')process.stdout.write(line('stamps',JSON.parse(t).map((p)=>[p,'asked','','']))+line('running',rows.running||[])+line('ports',rows.ports||[]));process.exit(0)}});`], o) : real(f, a, o));
  delete require.cache[file]; const G = require(file); cp.spawn = real; const about = [[Date.now() - 1e7, 'Windows', '26100', false, 1, F, 'a-number-of-this-computer']], look = async (r, cut) => { fs.writeFileSync(rows, JSON.stringify({ rows: { about, ...r }, cut })); return G.shape(await G.gather({})); }, xml = (c) => `<Task><Triggers><LogonTrigger></LogonTrigger></Triggers><Actions><Exec><Command>${c}</Command></Exec></Actions></Task>`;
  try {
    if (away) { const p = await look({ starts: [['person|Run', 'Lantern Sync', `"${away}:\\Lantern\\lantern.exe" --tray`, true]], programs: [['machine', 'Lantern', 'Lantern Sync', 'Lantern Co.', '1', `${away}:\\Lantern`, '', '', '', false]] }), a = ask({ word: 'Lantern Sync' }, p); ok(a.head === 'Only resting' && a.again[0].warn.join().includes('is not connected now'), `on a drive that is not connected now: ${a.head}`); ok(p.home && !JSON.stringify(p).includes('a-number-of-this-computer'), 'a picture knows its computer, but does not hold its number'); }
    const s32 = 'C:\\Windows\\System32\\', p = await look({ services: [['A', 'A', 16, 2, s32 + 'spoolsv.exe', 0, 'Stopped', '', false, false, false, '', false], ['B', 'B', 32, 2, s32 + 'svchost.exe -k x', 0, 'Stopped', '', false, false, false, s32 + 'dhcpcore.dll', false]], tasks: [['\\C', 3, true, 0, 0, xml(s32 + 'cmd.exe'), ''], ['\\Microsoft\\D', 3, true, 0, 0, xml(s32 + 'where.exe'), '']], starts: [['person|Run', 'E', s32 + 'nowhere-at-all.exe', true]] }), of = (n) => p.things.find((t) => t.name === n) || {};
    ok(of('A').maker === 'asked' && of('B').maker === 'asked' && of('\\C').maker === 'asked' && !of('\\Microsoft\\D').maker, 'who made a file is also asked in the folder of Windows: ' + p.things.map((t) => t.name + ' ' + t.maker)); ok(of('E').dead, 'what is really gone is gone');
    /* a file that is named by its short name, as older installers do. Not every drive has such names */
    const home = path.join(top, 'Lamplight Works Long Name'), agent = path.join(home, 'lampagent-service.exe'); fs.mkdirSync(home); fs.writeFileSync(agent, ''); const short = cp.execFileSync(L.SYSTEM + 'cmd.exe', ['/d', '/c', `for %A in ("${agent}") do @echo %~sA`], { encoding: 'utf8', windowsVerbatimArguments: true }).trim();
    if (/~\d/.test(short)) { const q = await look({ services: [['qx1', 'Night Work', 16, 2, `${short} -run`, 0, 'Stopped', '', false, false, false, '', false]], starts: [['person|Run', 'qx2', `rundll32.exe ${short},Tray C:\\nothing~1`, true]], tasks: [['\\qx3', 3, true, 0, 0, xml(short), '']] }), a = ask(home, q, [], { there: true }); ok(a.head === 'Only resting' && a.again.length === 3, `named by a short name: ${a.head}, ${a.again && a.again.map((x) => x.name)}`); }
    for (const cut of ['services', 'stamps']) { const q = await look({ folders: [['data', 'C:\\ProgramData\\Lantern', 1.7e12, 1.7e12]] }, cut), a = ask({ word: 'Lantern' }, q); ok(a.head === 'Not enough to tell' && a.dark.some((d) => d.includes('could not read')), `an answer that is cut in the ${cut}: ${a.head}`); }
  } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  /* a task that has never run has a date of 1999 in Windows; look.ps1 must not take it for one */
  const ps = fs.readFileSync(path.join(__dirname, '..', 'lib', 'look.ps1'), 'utf8'); ok(/\$d\.Year -gt 2000/.test(ps), 'the date of what has never run');
  for (const x of ["GetValue('Application')", "GetValue('AppDirectory')", 'WorkingDirectory', "OpenSubKey('Enum')", 'MachineGuid']) ok(ps.includes(x), `look.ps1 no longer asks for ${x}`);
}

/* ==== 6. pictures that are damaged, or of another computer; and a place where nothing can be written ============== */
async function pictures() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'cease-examined-')), env = { ...process.env, CEASE_DATA: path.join(top, 'data'), CEASE_MADE_UP: path.join(__dirname, 'habits.js'), CEASE_STORY: 'dropbox zoom', CEASE_HOME: 'one', CEASE_STAND: '' }, dir = path.join(top, 'data', 'pictures'), cmd = (more, ...a) => { const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'cease.js'), ...a], { env: { ...env, ...more }, encoding: 'utf8', timeout: 120000 }); return { code: r.status, text: r.stdout + r.stderr }; },
    /* the page, asked as a browser would ask it */
    open = async (more, before = []) => {
      const c = cp.spawn(process.execPath, [...before, path.join(__dirname, '..', 'cease.js'), '--quiet', '--port', '0'], { env: { ...env, ...more } }), o = { said: '', url: '', end: () => c.kill() }; for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { o.said += d; });
      for (let i = 0; i < 400 && !o.url && c.exitCode === null; i++) { await new Promise((k) => setTimeout(k, 50)); o.url = (/open at (\S+)/.exec(o.said) || [])[1] || ''; } if (!o.url) return o;
      const at = fs.readFileSync(path.join(__dirname, '..', 'cease.html'), 'utf8').indexOf('%TOKEN%'), key = (await (await fetch(o.url)).text()).slice(at, at + 24); o.ask = async (what, b = {}) => (await fetch(new URL('/api/' + what, o.url), { method: 'POST', headers: { 'x-cease': key }, body: JSON.stringify(b) })).json(); return o;
    };
  try {
    ok(cmd({}, 'picture', 'at home').code === 0, 'the first picture'); const f = path.join(dir, fs.readdirSync(dir)[0]), whole = JSON.parse(fs.readFileSync(f, 'utf8'));
    /* carried to another computer, on which Dropbox never was */
    const other = { CEASE_STORY: 'zoom', CEASE_HOME: 'two' }; let r = cmd(other, 'over', 'Dropbox'); ok(/Not enough to tell/.test(r.text) && !/Has ended/.test(r.text), 'the picture of another computer: ' + r.text); r = cmd(other, 'between', 'at home'); ok(r.code === 1 && /different computers/.test(r.text), 'between two computers: ' + r.text);
    r = cmd({ CEASE_STORY: 'zoom' }, 'over', 'Dropbox'); ok(/^Ended/m.test(r.text) && /Has ended/.test(r.text), 'on its own computer it helps: ' + r.text);
    /* one damaged picture stops no question, and it is said */
    for (const [n, v] of Object.entries({ rubbish: [null, 7, {}], 'a thing without a kind': [...whole.things, { id: 'x' }], 'a kind of later': [...whole.things, { k: 'font', id: 'x', name: 'x' }], 'texts for lists': whole.things.map((t) => ({ ...t, uses: 'x', pids: 'y' })) })) { fs.rmSync(dir, { recursive: true }); fs.mkdirSync(dir); fs.writeFileSync(f, JSON.stringify({ ...whole, things: v })); r = cmd({}, 'over', 'Dropbox'); ok(r.code === 1 && /^Not ended/m.test(r.text), `${n}: ${r.text.slice(0, 200)}`); r = cmd({}, 'list'); ok(/1 picture cannot be read/.test(r.text), `${n}, in the list: ${r.text}`); }
    fs.writeFileSync(f, JSON.stringify({ ...whole, at: 'yesterday' })); ok(!/NaN/.test(cmd({}, 'list').text), 'a picture without a time'); fs.writeFileSync(f, JSON.stringify({ ...whole, v: 9 })); ok(/1 picture cannot be read/.test(cmd({}, 'list').text), 'a picture of a later Cease');
    /* from the command line: a near name, the word itself, parts of Windows, a folder elsewhere */
    r = cmd({ CEASE_STORY: 'signalrgb' }, 'over', 'Signal'); ok(r.code === 2 && /No program is called exactly "Signal"/.test(r.text) && /--word "Signal"/.test(r.text) && !/To end it/.test(r.text), 'a near name: ' + r.text); r = cmd({ CEASE_STORY: 'signalrgb' }, 'over', '--word', 'Signal'); ok(r.code === 1 && /^Signal\r?\nNot enough to tell/m.test(r.text), 'the word itself: ' + r.text);
    r = cmd({}, 'over', 'Print Spooler'); ok(r.code === 1 && /meant to stay/.test(r.text) && !/sc\.exe/.test(r.text), 'a part of Windows: ' + r.text); ok(/lies on another computer/.test(cmd({}, 'over', '\\\\server\\share\\Old').text), 'a folder elsewhere');
    { const home = path.join(top, 'Lamplight Works Long Name'); fs.mkdirSync(home); const short = cp.execFileSync(L.SYSTEM + 'cmd.exe', ['/d', '/c', `for %A in ("${home}") do @echo %~sA`], { encoding: 'utf8', windowsVerbatimArguments: true }).trim(); if (/~\d[^\\]*$/.test(short)) { r = cmd({}, 'over', short); ok(/Lamplight Works Long Name/.test(r.text) && !/LAMPLI~\d/i.test(r.text), 'a folder that is asked for by its short name: ' + r.text); } }
    r = cmd({}, 'record', 'Dropbox'); ok(/To be known as well/.test(r.text) && /administrator rights/.test(r.text), 'the record tells what could not be seen: ' + r.text.slice(-300));
    /* the folder of Cease is carried from one computer to another and back. Until it has looked, the page does not know which one it is on, and says nothing false about it */
    fs.rmSync(dir, { recursive: true }); cmd({}, 'picture', 'at home'); cmd({ CEASE_STORY: 'signalrgb', CEASE_HOME: 'two' }, 'picture', 'at work');
    const s = await open({}); try {
      let v = await s.ask('state'); ok(v.pictures.length === 2 && !v.pictures.some((p) => p.other), 'before a look nothing is said about another computer: ' + JSON.stringify(v.pictures)); v = await s.ask('programs'); ok(v.list.some((p) => p.name === 'Dropbox') && !v.list.some((p) => p.name === 'SignalRGB'), 'the list of programs is the one of this computer');
      v = await s.ask('state'); ok(v.pictures.filter((p) => p.other).map((p) => p.name).join() === 'at work', 'after it the picture from elsewhere is marked: ' + JSON.stringify(v.pictures)); for (const kind of ['toString', '__proto__', 'x', null]) ok((await s.ask('forget', { kind, id: 'x' })).no === 'There is nothing of this kind.', 'a kind that is no kind: ' + kind);
    } finally { s.end(); }
    /* where nothing can be written, that is said in words */
    fs.writeFileSync(path.join(top, 'a file'), ''); for (const a of [['picture', 'x'], ['over', 'Zoom']]) { r = cmd({ CEASE_DATA: path.join(top, 'a file', 'data') }, ...a); ok(r.code === 1 && /^Nothing can be written into .*Put its folder where you may write/.test(r.text) && !/ENOTDIR|EACCES|mkdir/.test(r.text), 'where nothing can be written: ' + r.text); }
    /* Windows keeps some ports for itself, others every day. Then another one is taken */
    fs.writeFileSync(path.join(top, 'kept.js'), `const n=require('net').Server.prototype,l=n.listen;let first=true;n.listen=function(...a){if(!first)return l.apply(this,a);first=false;setImmediate(()=>this.emit('error',Object.assign(new Error('listen EACCES: permission denied'),{code:'EACCES'})));return this}`);
    const t = await open({}, ['-r', path.join(top, 'kept.js')]); ok(!!t.url, 'a port that Windows keeps for itself: ' + t.said); t.end();
  } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

looking().then(pictures).catch((e) => bad.push(e.stack)).then(() => {
  for (const s of said) console.log(s); console.log(bad.length ? `${bad.length} FAILED, for example:\n   ${[...new Set(bad)].slice(0, show ? 400 : 12).join('\n   ')}` : `${good} checks, all held, in ${Math.round((Date.now() - begun) / 1000)} seconds`); process.exitCode = bad.length ? 1 : 0;
  if (!bad.length && !quick) fs.writeFileSync(path.join(__dirname, '..', 'results', 'examined.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), checks: good, ...T }, null, 1));
});
