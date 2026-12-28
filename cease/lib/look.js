/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The looking. Windows is asked once (look.ps1), and what it says becomes a picture: a plain list of things that are alive or lie there.
 *
 *   gather()   asks Windows and gives the rows as they came, source by source. They stay in memory and are never written down
 *   shape()    makes the picture of them: { at, took, admin, boot, folders, sources, things }. This is what is kept
 *   measure()  how large a folder is. Only names, sizes and dates are asked for, no file is opened
 *
 * Two rules stand behind everything here.
 * Of a command line only the paths of programs and scripts are kept. What else stands there may be a password or a letter's name.
 * A thing is known again by what it is: its file, its name, its place. Never by its number, which Windows gives anew each time.
 */
const fs = require('fs'), path = require('path').win32, crypto = require('crypto'), { spawn } = require('child_process');

const low = (s) => String(s).toLowerCase(), base = (p) => p.slice(p.lastIndexOf('\\') + 1), within = (p, d) => !!d && p.startsWith(d) && (p.length === d.length || p[d.length] === '\\' || d.endsWith('\\'));
/* the tools of Windows are called by their whole path, so that nothing of the same name in another folder can take their place. A Node.js of 32 bits is led to
   other tools there, which do not see half of the programs; for it Windows has a second name for the folder */
const NARROW = !!process.env.PROCESSOR_ARCHITEW6432, SYSTEM = (process.env.SystemRoot || 'C:\\Windows') + (NARROW ? '\\Sysnative\\' : '\\System32\\');
/* Whoever starts this from PowerShell 7 hands on a list of its modules, and Windows PowerShell cannot load them. So it is asked without that list. */
const PLAIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
/* HAND: programs that only carry out what is written in another file. Whose they are is told by that file, or by who started them */
const PROGRAM = /\.(exe|com|scr|dll|sys|drv|cpl|msc|msi|bat|cmd|ps1|psm1|vbs|vbe|js|mjs|cjs|jse|wsf|hta|py|pyw|pyz|jar|war|rb|pl|php|lua|sh|ts|ahk|au3|r|jl|tcl|exs|kts|dart|groovy|node|asar)$/i,
  DOCUMENT = /\.(docx?|docm|dotx?|od[tspg]|rtf|pdf|xlsx?|xlsm|csv|pptx?|pps|pages|numbers|key|te?xt?|md|log|html?|xml|json|ya?ml|eml|msg|pst|ost|epub|mobi|jpe?g|png|gif|bmp|tiff?|webp|hei[cf]|svg|psd|ai|raw|dng|mp[34]|wav|flac|m4[av]|aac|ogg|mkv|avi|mov|wmv|webm|zip|7z|rar|tar|gz|iso|vhdx?|lnk|url|ics|vcf|one|dwg|dxf|blend|ttf|otf|db|sqlite|dat|tmp|bak)$/i,
  HAND = new Set(
    'node python pythonw python3 py java javaw ruby perl php bash sh deno bun dotnet wscript cscript powershell pwsh cmd rundll32 regsvr32 mshta msiexec conhost openconsole nohup nssm winsw electron schtasks svchost autohotkey autohotkeyu autoit'.split(' ')
  ),
  /* the same under the number of a version: python3.12.exe, node20.exe */
  hand = (p) => { const n = low(base(String(p || ''))).replace(/\.(exe|com|bat|cmd)$/, ''); return HAND.has(n) || HAND.has(n.replace(/[\d.]+$/, '')); },
  GUID = /\{[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\}/gi;

/* ---- the folders of this Windows ---------------------------------------------------------------------- */

/* what for, and where. The more exact place stands before the wider one */
function placesOf(f) {
  const p = (n) => low(f[n] || '').replace(/\\$/, ''), local = p('LocalApplicationData'), own = p('UserProfile'), win = p('Windows') || 'c:\\windows';
  const top = [
    ['program', local && local + '\\programs'], ['local', local], ['local', own && own + '\\appdata\\locallow'], ['settings', p('ApplicationData')], ['documents', p('MyDocuments')],
    ['own', own], ['common', p('CommonProgramFiles')], ['common', p('CommonProgramFilesX86')], ['program', p('ProgramFiles')], ['program', p('ProgramFilesX86')],
    ['data', p('CommonApplicationData')], ['windows', win], ['drive', win.slice(0, 2)]
  ].filter((x) => x[1]);
  /* Some folders in these are places themselves: many programs put something there, and it is nobody's own. */
  const more = top.flatMap(
    ([w, t]) => (
      ['windows', 'drive', 'own', 'documents'].includes(w) ? []
        : [
          'microsoft', 'package cache', 'windowsapps', 'packages', 'temp', 'installshield installation information', 'microsoft\\windowsapps', 'microsoft\\winget\\packages',
          'microsoft\\winget\\links'
        ].map((n) => [w, t + '\\' + n])
    )
  ).sort((a, b) => b[1].length - a[1].length);
  return { win, own, list: [...more, ...top] };
}
/* where a path lies: { where, top: the place, first: the folder in it, second: the folder in that } */
function lies(p, places) { const m = (places.known ||= new Map()), had = m.get(p); if (had) return had; const v = lie(low(p), places); if (m.size < 50000) m.set(p, v); return v; }
function lie(p, places) {
  for (const [where, top] of places.list) if (within(p, top)) {
    const s = p.slice(top.length + 1).split('\\').filter(Boolean);
    return { where, top, first: s.length ? top + '\\' + s[0] : '', second: s.length > 1 ? top + '\\' + s[0] + '\\' + s[1] : '' };
  }
  return { where: 'elsewhere', top: p.slice(0, 2), first: p.split('\\').slice(0, 2).join('\\'), second: p.split('\\').length > 2 ? p.split('\\').slice(0, 3).join('\\') : '' };
}

/* one way of writing for one path */
function clean(p, f) {
  p = String(p || '').trim().replace(/^"|"$/g, '').replace(/\//g, '\\').replace(/^\*\d/, '').replace(/^(\\\?\?|\\\\\?|\\\\\.)\\/, '').replace(/^\\?systemroot\\/i, () => f.Windows + '\\').replace(/^system32\\/i, () => f.Windows + '\\System32\\')
    .replace(
      /%([^%\\]+)%/g,
      (m, n) => (
        {
          systemroot: f.Windows, windir: f.Windows, systemdrive: String(f.Windows).slice(0, 2), programfiles: f.ProgramFiles, 'programfiles(x86)': f.ProgramFilesX86,
          programw6432: f.ProgramFiles, commonprogramfiles: f.CommonProgramFiles, 'commonprogramfiles(x86)': f.CommonProgramFilesX86, programdata: f.CommonApplicationData,
          allusersprofile: f.CommonApplicationData, localappdata: f.LocalApplicationData, appdata: f.ApplicationData, userprofile: f.UserProfile
        }[low(n)] ?? m
      )
    )
    .replace(/^([a-z]:)\\progra~1\\/i, () => f.ProgramFiles + '\\').replace(
      /^([a-z]:)\\progra~2\\/i, () => (f.ProgramFilesX86 || f.ProgramFiles) + '\\'
    ).replace(/^([a-z]:)\\progra~3\\/i, () => f.CommonApplicationData + '\\');
  if (!/^[a-z]:\\/i.test(p)) return ''; p = path.normalize(p); return p.length > 3 ? p.replace(/[\\. ]+$/, '') : p;
}
/* The folder in which something begins its work. A task, a service or a shortcut names it (here it stands behind the rest, with \. at its end), or a command goes there first. */
const GOES = /(?:^|[\s"'&|;(])(?:cd|chdir|pushd|sl|set-location|push-location)\s+(?:\/d\s+|-(?:literal)?path\s+)?(?:'([^']+)'|"([^"]+)"|([^"&|;<>\r\n]+))/i;
const begins = (text, f) => { const m = /"([^"]*)\\\."/.exec(text), g = GOES.exec(text); return clean(m && m[1], f) || (g ? clean((g[1] || g[2] || g[3]).trim(), f) : ''); };
/* The programs and scripts named in a command line. A path without quotation marks may hold spaces; it goes on until something in it ends like a program. */
const ENDS = /^(.*?\.(?:exe|com|dll|sys|js|mjs|cjs|py|pyw|ps1|bat|cmd|vbs|jar|war))(?=\s)/i;
function mentions(text, f, places) {
  const out = [], put = (p) => {
    if (p && out.length < 8 && !out.some((x) => low(x) === low(p))) out.push(p);
  }, T = [...String(text || '').replace(/"[^"]*\\\."/g, ' ').replace(/""/g, '"').replace(/\^(?=[ &()^])/g, '').matchAll(/(?:[^\s"]|"[^"]*"?)+/g)].map(
    (m) => ({ quoted: m[0].includes('"'), whole: /^"[^"]*"$/.test(m[0]), t: m[0].replace(/"/g, '') })
  );
  const start = (t) => {
    const m = /(?:^|[^a-z])([a-z]:[\\/](?![\\/]).*|%[a-z()\d]+%\\.*)$/i.exec(t) || /^((?:\\\?\?\\|\\\\\?\\)[a-z]:\\.*|\\systemroot\\.*|system32\\.*)$/i.exec(t); return m ? m[1] : null;
  };
  /* a folder may be called like a script: C:\Program Files\Node.js Tools\run.exe */
  const onward = (p, i) => !/\.(exe|bat|cmd|msi|scr|dll|sys)$/i.test(p) && !!T[i + 1] && !T[i + 1].quoted && /^[^-/].*\\.*\.exe$/i.test(T[i + 1].t) && start(T[i + 1].t) === null;
  for (let i = 0; i < T.length; i++) {
    const { t, quoted } = T[i]; for (const g of t.match(GUID) || []) put(g.toLowerCase());
    /* a whole script may stand in one pair of quotation marks: of it nothing is kept but the path at its beginning */
    let p = start(t);
    /* A path that stands alone in quotation marks is taken as it is, also with a dash in it. An apostrophe is a part of the name, unless the path stood between two of them. */
    if (p !== null && !(T[i].whole && p === t && PROGRAM.test(p) && !ENDS.test(p) && !/[<>|*?\r\n]|.[a-z]:[\\/]/i.test(p))) {
      p = p.split(t[t.length - p.length - 1] === "'" ? /['<>|*?\r\n`]|\s&&|\s[-/]/ : /[<>|*?\r\n`]|\s&&|\s[-/]/)[0]; const cut = ENDS.exec(p); if (cut) p = cut[1];
    }
    if (p === null) {
      if (T[i - 1] && T[i - 1].t === '-m' && /^[\w.]+$/.test(t)) put('-m ' + t);
      else if (i && PROGRAM.test(t) && !/^[-/]|[=:*?<>|'\s&;()$`]/.test(t)) put(t.replace(/\//g, '\\').replace(/^\.\\/, '')); continue;
    }
    if (!quoted && (!PROGRAM.test(p) || onward(p, i))) {
      let q = p;
      for (let j = i + 1; j < Math.min(T.length, i + 9) && !T[j].quoted && !/^[-/]./.test(T[j].t) && start(T[j].t) === null; j++) {
        q += ' ' + T[j].t; const cut = /^(.*?\.(?:exe|dll|js|py|ps1|bat|cmd|jar|vbs|sys))(?:[,;].*)?$/i.exec(q); if (cut && !onward(cut[1], j)) { p = cut[1]; i = j; break; }
      }
    }
    for (const one of p.split(/;(?=[a-z]:)/i)) {
      const c = clean(one.replace(/^(.*?\.(?:exe|dll|ocx|ico|sys)),.*$/i, '$1'), f); if (!c) continue; const at = lies(c, places); if (PROGRAM.test(c)) put(c);
      else if (['program', 'common', 'data', 'local', 'settings'].includes(at.where) && at.second && c.length < 200) put(c);
      /* In a folder of the drive or of the person it may be a letter. Of a document nothing is kept, and of a file with an unknown ending only the folder and the ending, not the name. */
      else if (['drive', 'own'].includes(at.where) && at.second && !DOCUMENT.test(c)) {
        const end = /\.[a-z][a-z0-9]{0,4}$/i.exec(c); if (end) put(c.split('\\').slice(0, at.first.split('\\').length).join('\\') + '\\…' + end[0]);
      }
    }
  }
  return out;
}
/* A path without what changes with every new version and every start, so that a program is known again after it has brought itself up to date. */
const vague = (p) => low(p).replace(GUID, '{#}').replace(/s-1-5-\d+(-\d+)+/g, '#').replace(/\d+(\.\d+){2,}[^\\]*/g, '#').replace(/\\temp\\[^\\]+/g, '\\temp\\#').replace(/\b(?=[0-9a-f]*\d)[0-9a-f]{12,}\b/g, '#');

/* ---- a planned task ------------------------------------------------------------------------------------- */

const undo = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(
  /&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))
).replace(/&amp;/g, '&');
const inner = (x, tag) => { const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(x); return m ? undo(m[1]).trim() : ''; };
/* by what it starts: at a time, at a sign-in, when the computer starts, or when something happens */
const TRIGGER = { TimeTrigger: 'time', CalendarTrigger: 'time', LogonTrigger: 'signin', BootTrigger: 'boot' };
function readTask(xml, now) {
  const by = [];
  for (const m of (/<Triggers>([\s\S]*?)<\/Triggers>/.exec(xml)?.[1] || '').matchAll(/<(\w+Trigger)(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/\1>)/g)) {
    const t = m[2] || ''; if (inner(t, 'Enabled') === 'false') continue; const end = Date.parse(inner(t, 'EndBoundary')); if (end && end < now) continue; const b = TRIGGER[m[1]] || 'event';
    if (!by.includes(b)) by.push(b);
  }
  const does = [...xml.matchAll(/<Exec(?:\s[^>]*)?>([\s\S]*?)<\/Exec>/g)].map((m) => `"${inner(m[1], 'Command').replace(/"/g, '')}" ${inner(m[1], 'Arguments')} ${inner(m[1], 'WorkingDirectory') ? `"${inner(m[1], 'WorkingDirectory')}\\."` : ''}`);
  const says = inner(xml, 'Description'), who = inner(xml, 'Author');
  return { by, does, says: /^\$\(@/.test(says) ? '' : says.slice(0, 300), author: /^\$\(@|\\/.test(who) ? '' : who.slice(0, 80), com: /<ComHandler/.test(xml) };
}

/* ---- the picture ------------------------------------------------------------------------------------------ */

const START = ['boot', 'system', 'auto', 'manual', 'disabled'];
/* A name out of a name for machines: "Contoso.PhotoTool" becomes "Contoso Photo Tool". */
const pretty = (n) => n.replace(/^[0-9A-F]{8}\.|^\d+/i, '').replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').replace(/[._-]+/g, ' ').trim() || n;

/* What comes from outside is brought into form once, here: each row has its fields, and each field is a text, a number or a yes. The first text is the name; without it a row says nothing. */
const FORM = {
  running: 'nnsssn', ports: 'ssnn', services: 'ssnnsnssbbbsbsb', tasks: 'snbnnss', starts: 'sssb', programs: 'sssssssssb', apps: 'sssb', path: 'ss', folders: 'ssnn', pending: 'ss'
},
  NEED = { running: 2, ports: 0, services: 0, tasks: 0, starts: 1, programs: 2, apps: 0, path: 1, folders: 1, pending: 0 };
function formed(n, rows) {
  const f = FORM[n.replace(/2$/, '')], k = NEED[n.replace(/2$/, '')];
  return (Array.isArray(rows) ? rows : []).filter(Array.isArray).map(
    (r) => [...f].map(
      (t, i) => (
        t === 'n' ? (Number.isFinite(+r[i]) && typeof r[i] !== 'object' ? +r[i] : 0) : t === 'b' ? r[i] === true : r[i] === null || r[i] === undefined || typeof r[i] === 'object' ? ''
          : String(r[i])
      )
    )
  ).filter((r) => r[k].trim());
}

function shape(raw) {
  const S = raw.sources, kept = new Map(), rows = (n) => {
    if (n === 'about') return (S[n] && S[n].rows) || []; if (!kept.has(n)) kept.set(n, S[n] ? formed(n, S[n].rows) : []); return kept.get(n);
  }, about = rows('about')[0] || [0, '', '', false, 0, {}], f = about[5], places = placesOf(f), missing = new Set((raw.missing || []).map(low)), away = new Set((raw.away || []).map(low)),
    stamps = new Map(Object.entries(raw.stamps || {}).map(([p, v]) => [low(p), v]));
  const things = new Map(), stamp = (p) => stamps.get(low(p || '')) || ['', '', ''], dead = (p) => !!p && missing.has(low(p)),
    /* far: its drive is not connected now, and nobody can say what is on it. mute: it was looked for a maker in it, and none stands there */
    far = (p) => (away.has(low(p || '')) ? p.slice(0, 2).toUpperCase() : ''), mute = (p) => !!p && stamps.has(low(p)) && !stamps.get(low(p))[0],
    say = (s) => String(s || '').replace(/^@[^;]*;/, '').replace(/^@.*$/, '').trim();
  const add = (t) => {
    for (const k of Object.keys(t)) if (t[k] === '' || t[k] === undefined || t[k] === false || (Array.isArray(t[k]) && !t[k].length)) delete t[k];
    const key = t.k + '|' + t.id, o = things.get(key); if (!o) { things.set(key, t); return t; } return o;
  };
  /* which program file is meant: the first one named. What follows it is what it works with */
  const program = (text) => {
    const m = mentions(text, f, places), i = m.findIndex((x) => PROGRAM.test(x) && /^[a-z]:/i.test(x)); return i < 0 ? ['', m, begins(text, f)] : [m[i], m.filter((_, j) => j !== i), begins(text, f)];
  };

  /* services and drivers first, because they know the path of processes that hide it */
  const served = new Map();
  for (const [name, shown, type, start, image, pid, state, needs, late, waits, goes, dll, oem, work, device] of rows('services')) {
    if ((type & 0x40) && !(type & 0x80)) continue;                             // only a pattern from which Windows makes one for each person
    const driver = !!(type & 0x0b), [at, uses] = program(driver && image && !/[\\/]/.test(image) ? 'System32\\drivers\\' + image : image), lib = dll ? clean(dll, f) : '',
      own = type & 0x80 ? name.replace(/_[0-9a-f]{3,}$/i, '') : name, st = stamp(lib || at);
    const t = add(
      {
        k: driver ? 'driver' : 'service', id: low(own) + (own === name ? '' : '_#'), name, says: say(shown) || st[2], at, uses: lib ? [lib, ...uses] : [...uses, ...mentions(work, f, places)], in: begins(work, f), maker: st[0], product: st[1],
        on: !!state && state !== 'Stopped', state: low(state || 'stopped'), pid, start: START[start] || (start === -1 ? 'unseen' : 'manual'), late: !!late && start === 2,
        waits: !!waits && start !== 4, needs: needs ? needs.split('|').map(low).filter(Boolean) : [], goes: !!goes, dead: dead(lib || at), away: far(lib || at),
        oem: !!oem || mute(lib || at), device: !!device
      }
    );
    if (pid && !driver) { if (!served.has(pid)) served.set(pid, []); served.get(pid).push(t); }
  }
  /* what runs. Two looks are laid over each other; a number and a beginning together make a process */
  const seen = new Map(), last = rows('running2').length ? 'running2' : 'running';
  for (const n of ['running', 'running2']) for (const r of rows(n)) {
    if (!r[0]) continue; const key = r[0] + '|' + r[5], o = seen.get(key); if (o) o.looks.push(n); else seen.set(key, { r, looks: [n] });
  }
  const alive = new Map(); for (const x of seen.values()) if (x.looks.includes(last)) alive.set(x.r[0], x); for (const x of seen.values()) if (!alive.has(x.r[0])) alive.set(x.r[0], x);
  /* the parent is only the parent if it is older: a number is given again after its process has ended */
  const parent = (r) => { const p = alive.get(r[1]); return p && p.r[0] !== r[0] && (!p.r[5] || !r[5] || p.r[5] <= r[5]) ? p.r[0] : 0; };
  const mine = new Set(raw.self || []), isMine = (r) => {
    for (let p = r, n = 0; p && n < 40; n++) { if (mine.has(p[0])) return true; const q = parent(p); p = q ? alive.get(q).r : null; } return false;
  };
  for (const { r, looks } of seen.values()) {
    const [pid, , name, exe, line, since] = r, by = served.get(pid) || [], host = by.find((s) => s.at && !/\\svchost\.exe$/i.test(s.at)), at = clean(exe, f) || (host ? host.at : ''),
      uses = mentions(line, f, places).filter((m) => low(m) !== low(at) && low(base(m)) !== low(name)),
      sv = /^svchost/i.test(name) ? by.map((s) => low(s.name).replace(/_[0-9a-f]{3,}$/, '')).sort() : [];
    /* Of a program that hides its place, or that only carries out something, the one who started it tells which one it is: two services may each run a "python.exe". */
    const st = stamp(at), from = !uses.length && !sv.length && (!at || hand(name)) ? alive.get(parent(r)) : null, lord = from && served.get(from.r[0]),
      t = add(
        {
          k: 'run', id: [vague(at || name), ...uses.map(vague), ...sv].join('|') + (from ? '<' + (lord ? lord.map((s) => low(s.name).replace(/_[0-9a-f]{3,}$/, '')).sort().join() : low(from.r[2])) : ''), name, says: st[2], at, uses, in: begins(line, f), maker: st[0], product: st[1], hidden: !at, mute: mute(at),
          serves: by.map((s) => s.name), n: 0, pids: [], up: [], since: [],
          own: isMine(r) || uses.some((u) => /\\cease\.(bat|js)$/i.test(u) && within(low(u), low(path.join(__dirname, '..'))))
        }
      );
    if (at && t.at && at !== t.at && low(at) > low(t.at)) t.at = at; t.n = (t.n || 0) + 1; (t.pids ||= []).push(pid); (t.up ||= []).push(parent(r)); (t.since ||= []).push(since);
    if (looks.includes(last)) t.on = true; if (looks.length < 2 && last === 'running2') t.once = (t.once || 0) + 1;
  }
  const byPid = new Map(); for (const t of things.values()) if (t.k === 'run') for (const p of t.pids) byPid.set(p, t);
  /* What listens. A number from 49152 upwards is one that Windows gave because the program asked for any; it is no mark to know it by. */
  for (const n of ['ports2', 'ports']) for (const [proto, addr, port, pid] of rows(n)) {
    const by = byPid.get(pid), given = port >= 49152, id = `${proto}|${given ? 'any' : port}|${by ? by.id : pid === 4 ? 'system' : '?'}`, here = /^(127\.|::1$)/.test(addr);
    if (n === 'ports' && rows('ports2').length && things.has('port|' + id)) continue;
    const t = add(
      {
        k: 'port', id, name: `${proto} ${given ? 'any' : port}`, proto, given, by: by ? by.name : pid === 4 ? 'System' : '', at: by ? by.at : '', maker: by ? by.maker : '',
        on: n === 'ports2' || !rows('ports2').length, ports: [], pids: [], own: !!(by && by.own)
      }
    );
    if (!(t.ports ||= []).includes(port)) t.ports.push(port); if (!(t.pids ||= []).includes(pid)) t.pids.push(pid); if (!here) t.open = true;
  }
  for (const t of things.values()) if (t.k === 'port') t.ports.sort((a, b) => a - b);
  for (const [name, state, enabled, next, ran, xml, com] of rows('tasks')) {
    const x = readTask(xml, raw.at), [at, uses, home] = program(x.does.join(' ') + (com ? ` "${com}"` : '')), st = stamp(at),
      by = xml.trim() ? x.by.filter((b) => b !== 'time' || next > 0) : [next > 0 ? 'time' : 'unseen'];
    add(
      {
        k: 'task', id: low(name), name, says: x.says, com: x.com && !at, at, uses, in: home, mute: mute(at), maker: st[0] || (within(low(at), places.win) || !at ? x.author : ''), product: st[1], on: state === 4,
        enabled: enabled && state !== 1, again: by, next, ran, dead: dead(at), away: far(at)
      }
    );
  }
  /* an app from the store starts under a name for machines; people know it by the other one */
  const called = new Map(rows('apps').filter(([, shown]) => shown && !/ms-resource|^@/.test(shown)).map(([full, shown]) => [low(full.split('_')[0]), shown]));
  for (const [where, name, command, on] of rows('starts')) {
    const [who, how] = where.split('|'), app = how === 'App' ? name.split('|')[0].replace(/_[a-z0-9]{13}$/, '') : '', [at, uses, home] = app ? ['', [], ''] : program(command), st = stamp(at);
    add(
      {
        k: 'start', id: low(who + '|' + how + '|' + name), name: app ? called.get(low(app)) || pretty(app) : name.replace(/\.lnk$/i, ''), who, how, family: app ? low(name.split('|')[0]) : '',
        says: st[2], at, uses, in: home, mute: mute(at), maker: st[0], product: st[1], enabled: on, dead: dead(at), away: far(at)
      }
    );
  }
  for (const [where, key, name, maker, version, at, icon, remove, date, part] of rows('programs')) {
    const pic = clean(String(icon).replace(/,\s*-?\d+\s*$/, ''), f), folder = clean(at, f), rem = mentions(remove, f, places).filter((x) => /^[a-z]:/i.test(x)),
      /* a remover may be carried by a tool of Windows: "C:\Windows\System32\RunDll32.exe" "C:\Program Files\Example\remove.dll" */
      un = rem.find((x) => !within(low(x), places.win)) || rem[0] || '',
      /* a picture that is missing says nothing; the program itself, or its folder, does */ main = /\.exe$/i.test(pic) ? pic : '',
      files = (folder || main ? [folder, main] : [un || pic]).filter((p) => p && !within(low(p), places.win));
    add(
      { k: 'program', id: low(where + '|' + key), key: low(key), name, maker, version, at: folder, icon: pic, remove: un, date, part: !!part, dead: files.length > 0 && files.every(dead), away: files.map(far).find(Boolean) }
    );
  }
  for (const [full, shown, at, frame] of rows('apps')) {
    const [name, version, , part, hash] = full.split('_'), folder = clean(at, f); if (frame || part || !hash || within(low(folder), places.win) || /\bsplit\./.test(full)) continue;
    add(
      {
        k: 'program', id: low('store|' + name + '_' + hash), key: low(name + '_' + hash), store: true, name: /ms-resource|^@/.test(shown) || !shown ? pretty(name) : shown,
        /* who made it stands only in this sign; these two are those of Microsoft */ maker: /^(8wekyb3d8bbwe|cw5n1h2txyewy)$/i.test(hash) ? 'Microsoft Corporation' : '',
        version, at: folder
      }
    );
  }
  const families = new Set(rows('apps').map(([full]) => { const p = full.split('_'); return low(p[0] + '_' + p.at(-1)); }));
  for (const t of things.values()) if (t.k === 'start' && t.family && !families.has(t.family)) t.dead = true;
  for (const [who, text] of rows('path')) { const at = clean(text, f); add({ k: 'path', id: who + '|' + low(at || text), name: text, who, at, dead: dead(at) }); }
  for (const [where, at, made, changed] of rows('folders')) add({ k: 'folder', id: low(at), name: base(at), where, at, made, changed });
  for (const [from, to] of rows('pending')) {
    const at = clean(from, f); if (!at) continue;
    const l = lies(at, places), root = l.where === 'windows' ? low(path.dirname(at)) : l.second || l.first || low(at),
      t = add({ k: 'pending', id: vague(root), name: at.slice(0, root.length), at: at.slice(0, root.length), n: 0, goes: !clean(String(to).replace(/^!/, ''), f) });
    t.n = (t.n || 0) + 1;
  }

  const sources = {}; for (const n of ['running', 'ports', 'services', 'tasks', 'starts', 'programs', 'path', 'folders']) if (!S[n]) sources[n] = { ms: 0, n: 0, no: 'there was no answer' };
  for (const [n, s] of Object.entries(S)) sources[n] = { ms: s.ms, n: (s.rows || []).length, ...(s.no ? { no: s.no } : {}) };
  return { v: 1, at: raw.at, took: raw.took, home: raw.home || '', admin: !!about[3], boot: about[0], windows: `${about[1]} ${about[2]}`.trim(), folders: f, sources, things: [...things.values()] };
}

/* ---- asking Windows ----------------------------------------------------------------------------------------- */

const NAMES = {
  about: 'this computer', running: 'the running programs', ports: 'the open ports', services: 'the services and drivers', tasks: 'the planned tasks', starts: 'what starts when you sign in',
  programs: 'the installed programs', apps: 'the apps from the store', path: 'the PATH', folders: 'the folders', pending: 'what waits for the next restart', stamps: 'who made each program'
};
const ORDER = ['about', 'running', 'ports', 'services', 'tasks', 'starts', 'programs', 'apps', 'path', 'folders', 'pending', 'stamps', 'running2', 'ports2'];

/* Program files that are named somewhere. Whether they are still there is asked for all of them, and who made them for those that may not belong to Windows.
   That something lies in the folder of Windows does not make it a part of Windows: others put their services there too. */
function named(S, f, places) {
  const all = new Map(), put = (p, who) => {
    if (p && /^[a-z]:/i.test(p)) { const k = low(p); all.set(k, { p, who: who || all.get(k)?.who || false }); }
  }, first = (t) => mentions(t, f, places).find((x) => PROGRAM.test(x) && /^[a-z]:/i.test(x)), rows = (n) => (S[n] && S[n].rows) || [];
  for (const r of rows('running')) put(clean(r[3], f), true);
  for (const r of rows('services')) {
    const driver = r[2] & 0x0b, p = first(/[\\/]/.test(r[4]) || !driver ? r[4] : 'System32\\drivers\\' + r[4]);
    put(p, p && (!within(low(p), places.win) || r[12] || (driver ? r[6] === 'Running' || r[3] < 3 : !/\\svchost\.exe$/i.test(p)))); if (r[11]) put(clean(r[11], f), true); if (r[13]) put(first(r[13]), true);
  }
  for (const r of rows('tasks')) { const x = readTask(r[5], 0), p = first(x.does.join(' ') + (r[6] ? ` "${r[6]}"` : '')); put(p, p && (!within(low(p), places.win) || !/^\\microsoft\\/i.test(r[0]))); }
  for (const r of rows('starts')) put(first(r[2]), true);
  for (const r of rows('programs')) { put(clean(r[5], f)); put(clean(String(r[6]).replace(/,\s*-?\d+\s*$/, ''), f)); put(first(r[7])); }
  for (const r of rows('path')) put(clean(r[1], f)); return all;
}

/* Older installers name a file by its short name, C:\PROGRA~1\EXAMPL~1\AGENT~1.EXE. It is read with its long one; else nobody would know whose it is. */
const SHORT = /[a-z]:\\(?:[^\\":<>|*?\r\n]+\\)*?[^\\\s":<>|*?,;]*~\d[^\\\s":<>|*?,;]*/gi, long = (s) => {
  for (let i = 0, was = ''; i < 12 && s !== was && /~\d/.test(s); i++) { was = s; s = s.replace(SHORT, (p) => { try { return fs.realpathSync.native(p); } catch { return p; } }); } return s;
};

/* tell(what) is called with the name of what is being looked at. store: { read(), write(v) } keeps what is known of program files from one time to the next. */
function gather({ tell = () => {}, store, limit = 240000, self = [] } = {}) {
  if (process.platform !== 'win32') return Promise.reject(new Error('Cease looks at Windows. On another system it can only show its example.'));
  const at = Date.now(), raw = { at, took: 0, sources: {}, stamps: {}, missing: [], away: [], self: [process.pid, ...self] }, known = (store && store.read()) || {}, drives = new Map(),
    stat = (p) => fs.statSync(NARROW ? p.replace(/\\system32\\/i, '\\Sysnative\\') : p), drive = (p) => {
    const d = p.slice(0, 3); if (!drives.has(d)) { try { fs.statSync(d); drives.set(d, true); } catch { drives.set(d, false); } } return drives.get(d);
  };
  let count = 0, rest = '', wrong = '';
  return new Promise((ok) => {
    /* the script is handed over as text: no rule of Windows for running script files has to be switched off for it */
    const c = spawn(
      SYSTEM + 'WindowsPowerShell\\v1.0\\powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '& ([scriptblock]::Create([IO.File]::ReadAllText($env:CEASE_LOOK)))'],
      { env: { ...PLAIN, CEASE_LOOK: path.join(__dirname, 'look.ps1') }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    ),
      late = setTimeout(() => { wrong = 'it took too long'; c.kill(); }, limit);
    const next = () => tell(NAMES[(ORDER[count] || '').replace(/2$/, '')] || '', count, ORDER.length); next(); c.stdin.on('error', () => {});
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => {
      rest += d; for (let i; (i = rest.indexOf('\n')) >= 0;) { const l = rest.slice(0, i); rest = rest.slice(i + 1); try { hear(JSON.parse(l)); } catch (e) { wrong = wrong || e.message; } }
    });
    c.stderr.setEncoding('utf8'); c.stderr.on('data', (d) => { wrong = (wrong + d).slice(0, 500); });
    function hear(s) {
      if (s.s !== 'stamps') s.rows = s.rows.map((r) => r.map((x) => (typeof x === 'string' ? long(x) : x)));
      raw.sources[raw.sources[s.s] ? s.s + '2' : s.s] = { ms: s.ms, no: s.no, rows: s.rows }; count++; next(); if (s.s === 'about' && s.rows[0]) {
        raw.self.push(s.rows[0][4]); /* by this a picture is known as one of this computer. The number itself is not kept */ if (s.rows[0][6]) raw.home = crypto.createHash('sha256').update(String(s.rows[0][6])).digest('hex').slice(0, 12);
      }
      if (s.s === 'pending') {
        const f = raw.sources.about?.rows[0]?.[5] || {}, ask = [];
        for (const [k, { p, who }] of named(raw.sources, f, placesOf(f))) {
          let st; try { st = stat(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') (drive(p) ? raw.missing : raw.away).push(p); continue; } if (!who || st.isDirectory()) continue;
          const o = known[k]; if (o && o[0] === st.mtimeMs) raw.stamps[k] = o.slice(1); else { ask.push(p); known[k] = [st.mtimeMs, '', '', '']; }
        }
        c.stdin.end(JSON.stringify(ask) + '\n');
      }
      if (s.s === 'stamps') {
        for (const [p, ...v] of s.rows) { const k = low(p), w = v.map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 120)); raw.stamps[k] = w; if (known[k]) known[k] = [known[k][0], ...w]; }
        if (store) store.write(Object.fromEntries(Object.entries(known).filter(([k]) => raw.stamps[k] || !raw.missing.some((m) => low(m) === k))));
      }
    }
    const end = () => {
      clearTimeout(late); for (const n of ORDER) if (!raw.sources[n]) raw.sources[n] = { ms: 0, no: wrong || 'Windows did not answer', rows: [] }; raw.took = Date.now() - at; ok(raw);
    };
    c.on('error', (e) => { wrong = e.message; end(); }); c.on('close', end);
  });
}

/* How large a folder is, and how many files lie in it. It stops when the time is up and then says that it is more. */
async function measure(dir, until = Date.now() + 8000) {
  let size = 0, files = 0, closed = 0, changed = 0; const q = [dir]; for (let turn = 0; q.length; turn++) {
    if (Date.now() > until) return { size, files, closed, changed, more: true }; if (turn % 40 === 39) await new Promise((r) => setImmediate(r));
    const d = q.pop(); let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { closed++; continue; }
    for (const e of l) {
      if (e.isSymbolicLink()) continue; const p = d + '\\' + e.name; if (e.isDirectory()) q.push(p);
      else try { const s = fs.lstatSync(p); size += s.size; files++; if (s.mtimeMs > changed) changed = s.mtimeMs; } catch { closed++; }
    }
  }
  return { size, files, closed, changed };
}

module.exports = { SYSTEM, PROGRAM, HAND, hand, gather, shape, measure, clean, mentions, begins, named, vague, placesOf, lies, readTask, within, low, base, pretty, long, NAMES };
