/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';                                                            /* part of test.js */
/*
 * Made-up computers. Everything in them is invented; the names of the parts of Windows are public.
 *
 * A world is written down the way installers really behave, with their bad habits: names glued together or cut short, services in a
 * folder for shared parts, tasks that call PowerShell, helpers without a maker, updaters that serve several programs, runtimes that do the
 * work of others, numbers given again after a process has ended, programs with nearly the same name. Whose each thing is, is known from the
 * making (owner), and lib\cease.js never gets to see it. rows() gives the world as lib\look.ps1 would: as rows, source by source.
 */
const chance = (seed) => {
  let x = (seed * 2654435761) >>> 0 || 1; const next = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; for (let i = 0; i < 8; i++) next();
  const R = (n) => Math.floor(next() * n); R.yes = (p) => next() < p; R.of = (l) => l[R(l.length)];
  R.mix = (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  R.hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[R(16)]).join(''); R.guid = () => `{${[8, 4, 4, 4, 12].map((n) => R.hex(n)).join('-').toUpperCase()}}`; return R;
};

const F = {
  Windows: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', ProgramFilesX86: 'C:\\Program Files (x86)', CommonProgramFiles: 'C:\\Program Files\\Common Files',
  CommonProgramFilesX86: 'C:\\Program Files (x86)\\Common Files', CommonApplicationData: 'C:\\ProgramData', LocalApplicationData: 'C:\\Users\\mira\\AppData\\Local',
  ApplicationData: 'C:\\Users\\mira\\AppData\\Roaming', UserProfile: 'C:\\Users\\mira', MyDocuments: 'C:\\Users\\mira\\Documents',
  Startup: 'C:\\Users\\mira\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup', CommonStartup: 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup'
};
const MAKERS = [
  'Halden Works', 'Brightwater Software GmbH', 'Quillon Inc.', 'Marrow & Pine Ltd', 'Tidemark Technologies, Inc.', 'Vesper Labs LLC', 'Ostler Systems AG', 'Nimbus Nine Studios', 'कथा Labs',
  '北風 Studio', 'Grün & Söhne GmbH', 'Palisade Computing Corp.', 'Fennimore', 'Larkspur Interactive', 'The Oakhollow Project', 'Sorrel s.r.o.'
];
const OWN = [
  'Lumen', 'Harrow', 'Tessel', 'Bramblet', 'Coballo', 'Driftel', 'Emberin', 'Fathom', 'Gantrel', 'Hollin', 'Inkwelt', 'Junipra', 'Kelpie', 'Lattix', 'Mistrel', 'Nectaro', 'Orchid',
  'Pylonix', 'Quarrel', 'Rippel', 'Sablen', 'Thickett', 'Umbrio', 'Vellumi', 'Willowby', 'Yarrowe', 'Zephyrus', 'पुल', '橋', 'Ørnulf', 'Go', 'MyTL', '3Tide'
],
  KIND = ['Sync', 'Studio', 'Desktop', 'Player', 'Notes', 'Cloud', 'Draw', 'Mail', 'Backup', 'Reader', 'Server', 'Launcher', 'Tunnel', 'Photos', 'Chat'];
const NOW = Date.UTC(2027, 2, 10, 14, 0, 0), HOUR = 36e5, DAY = 24 * HOUR;

/* ---- Windows itself ---- */

function windows(R) {
  const w = { f: F, now: NOW, boot: NOW - 3 * DAY, pid: 4, items: [], stamps: {}, missing: [], R }, S = 'C:\\Windows\\System32\\';
  const put = (o) => {
    w.items.push({ owner: 'windows', ...o }); return o;
  }, stamp = (p, n, d) => { w.stamps[p] = ['Microsoft Corporation', 'Microsoft® Windows® Operating System', d || n]; };
  w.proc = (o) => { w.pid += 4 * (1 + R(9)); return put({ k: 'proc', pid: w.pid, up: 0, since: w.boot + R(60000), ...o }); };
  put({ k: 'proc', pid: 4, up: 0, name: 'System', exe: '', cmd: '', since: w.boot });
  for (const n of ['smss.exe', 'csrss.exe', 'wininit.exe', 'winlogon.exe', 'lsass.exe', 'fontdrvhost.exe', 'dwm.exe']) w.proc({ name: n, exe: '', cmd: '', up: 4 });
  const sc = w.proc({ name: 'services.exe', exe: '', cmd: '', up: 4 });
  const sv = (name, shown, o = {}) => {
    const run = o.state !== 'Stopped', p = run ? w.proc({ name: 'svchost.exe', exe: '', cmd: '', up: sc.pid }) : null;
    put({ k: 'service', name, shown, type: 32, start: 2, image: `${S}svchost.exe -k netsvcs -p`, pid: p ? p.pid : 0, state: run ? 'Running' : 'Stopped', needs: '', ...o });
  };
  for (
    const [n, d, x] of [
      ['Dhcp', 'DHCP Client'], ['Dnscache', 'DNS Client'], ['EventLog', 'Windows Event Log'], ['Schedule', 'Task Scheduler'], ['Themes', 'Themes'], ['RpcSs', 'Remote Procedure Call (RPC)'],
      ['Winmgmt', 'Windows Management Instrumentation'], ['BITS', 'Background Intelligent Transfer Service', { start: 3, state: 'Stopped' }],
      ['wuauserv', 'Windows Update', { start: 3, waits: true, state: R.yes(.5) ? 'Running' : 'Stopped' }], ['CloudSync_' + R.hex(5), 'Cloud Sync Service_x', { type: 224 }],
      ['PhotoHelper', 'Photo Helper Service', { start: 3, state: 'Stopped' }]
    ]
  ) sv(n, d, x);
  put({ k: 'service', name: 'CloudSync', shown: 'Cloud Sync Service', type: 96, start: 2, image: `${S}svchost.exe -k user`, pid: 0, state: '', needs: '' });
  const sp = w.proc({ name: 'spoolsv.exe', exe: '', cmd: '', up: sc.pid });
  put({ k: 'service', name: 'Spooler', shown: 'Print Spooler', type: 272, start: 2, image: `${S}spoolsv.exe`, pid: sp.pid, state: 'Running', needs: 'RPCSS' });
  stamp(S + 'spoolsv.exe', 'Spooler SubSystem App');
  for (const n of ['ACPI', 'disk', 'Ntfs', 'tcpip', 'AFD', 'kbdclass']) put(
    { k: 'service', name: n, shown: `Microsoft ${n} Driver`, type: 1, start: 0, image: `System32\\drivers\\${n}.sys`, pid: 0, state: 'Running', needs: '' }
  );
  w.shell = w.proc({ name: 'explorer.exe', exe: 'C:\\Windows\\explorer.exe', cmd: 'C:\\Windows\\Explorer.EXE' }); stamp('C:\\Windows\\explorer.exe', 'Windows Explorer');
  for (const n of ['RuntimeBroker.exe', 'sihost.exe', 'taskhostw.exe', 'SearchHost.exe']) {
    w.proc({ name: n, exe: S + n, cmd: `${S}${n} -Embedding`, up: sc.pid }); stamp(S + n, n.replace('.exe', ''));
  }
  for (const n of ['cmd.exe', 'conhost.exe', 'WindowsPowerShell\\v1.0\\powershell.exe', 'rundll32.exe', 'msiexec.exe', 'svchost.exe']) stamp(S + n, 'Windows Command Processor');
  w.items.push(
    { owner: 'windows', k: 'port', proto: 'tcp', addr: '0.0.0.0', port: 135, pid: w.items.find((x) => x.name === 'RpcSs').pid },
    { owner: 'windows', k: 'port', proto: 'tcp', addr: '::', port: 445, pid: 4 },
    { owner: 'windows', k: 'port', proto: 'udp', addr: '0.0.0.0', port: 5353, pid: w.items.find((x) => x.name === 'Dnscache').pid }
  );
  for (
    const [p, d, x] of [
      ['\\Microsoft\\Windows\\Defrag\\ScheduledDefrag', '%windir%\\system32\\defrag.exe', 'CalendarTrigger'],
      ['\\Microsoft\\Windows\\UpdateOrchestrator\\Schedule Scan', '%systemroot%\\system32\\usoclient.exe', 'TimeTrigger'],
      ['\\Microsoft\\Windows\\Cloud\\Photo Sync', '%windir%\\system32\\rundll32.exe', 'LogonTrigger']
    ]
  ) put(
    { k: 'task', path: p, state: 3, enabled: true, next: x === 'LogonTrigger' ? 0 : NOW + (1 + R(40)) * HOUR, ran: NOW - R(40) * HOUR, triggers: [x], exec: [d, '-c'] }
  );
  put({ k: 'start', where: 'machine|Run', name: 'SecurityHealth', command: '%windir%\\system32\\SecurityHealthSystray.exe', on: true });
  put({ k: 'path', who: 'machine', text: '%SystemRoot%\\system32' });
  for (
    const [wh, p] of [
      ['program', 'C:\\Program Files\\Common Files'], ['program', 'C:\\Program Files\\Windows Photo Viewer'], ['data', 'C:\\ProgramData\\Microsoft'],
      ['data', 'C:\\ProgramData\\Microsoft\\Windows'], ['local', F.LocalApplicationData + '\\Microsoft'], ['local', F.LocalApplicationData + '\\Temp'],
      ['local', F.LocalApplicationData + '\\Programs'], ['settings', F.ApplicationData + '\\Microsoft'], ['own', F.UserProfile + '\\Desktop'], ['own', F.UserProfile + '\\Pictures'],
      ['drive', 'C:\\Windows'], ['drive', 'C:\\Users'], ['drive', 'C:\\PerfLogs']
    ]
  ) put({ k: 'folder', where: wh, at: p, made: NOW - 400 * DAY - R(1e7) });
  return w;
}

/* ---- a program and everything it puts on a computer ---- */

const glue = (n) => n.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ''),
  cryptic = (P) => (
    /^[\x20-\x7e]*$/.test(P.name) ? P.name.split(/\s+/).map((x) => x.slice(0, 2)).join('').toLowerCase()
      : 'x' + [...P.name + P.maker].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 46656, 7).toString(36)
  );
function product(w, o = {}) {
  const R = w.R, maker = o.maker || R.of(MAKERS), own = o.own || R.of(OWN), name = o.name || (R.yes(.75) || own.length < 3 ? `${own} ${R.of(KIND)}` : own),
    P = { name, maker, own, id: o.id || name, items: [], at: o.at || w.now - 20 * DAY - R(200) * DAY, tied: [] }, g = glue(name),
    mf = glue(maker.replace(/,? (inc\.|gmbh|ltd|llc|ag|corp\.|s\.r\.o\.)$/i, '')) && maker.replace(/,? (Inc\.|GmbH|Ltd|LLC|AG|Corp\.|s\.r\.o\.)$/, '').replace(/^The /, ''),
    L = F.LocalApplicationData, A = F.ApplicationData;
  const put = (x) => { const y = { owner: P.id, ...x }; P.items.push(y); w.items.push(y); return y; }, fold = (where, at, kind) => {
    if (!w.items.some((x) => x.k === 'folder' && x.at.toLowerCase() === at.toLowerCase())) put({ k: 'folder', where, at, made: P.at + R(4000), kind });
  };
  const lay = o.lay ?? R(7),
    home = P.home = [
      `${F.ProgramFiles}\\${name}`, `${F.ProgramFiles}\\${mf}\\${name}`, `${L}\\Programs\\${name}`, `${L}\\${g}`, `${F.ProgramFilesX86}\\${mf}\\${name}`, `C:\\${g}`,
      `${F.ProgramFiles}\\${g}`
    ][lay],
    where = ['program', 'program', 'program', 'local', 'program', 'drive', 'program'][lay], up = home.slice(0, home.lastIndexOf('\\'));
  if (lay === 1 || lay === 4) { if (!w.items.some((x) => x.k === 'folder' && x.at === up)) w.items.push({ owner: 'maker:' + maker, k: 'folder', where: 'program', at: up, made: P.at }); }
  fold(where, home, 'home');
  const guid = R.guid(), sq = lay === 3 && R.yes(.6), ver = `${1 + R(20)}.${R(30)}.${R(4000)}`, bin = sq ? `${home}\\app-${ver}` : R.yes(.3) ? home + '\\bin' : home, style = R(4),
    exe = P.exe = [`${name}.exe`, `${g}.exe`, `${g.toLowerCase()}.exe`, `${cryptic(P)}64.exe`][style], main = `${bin}\\${exe}`, st = (p, says) => {
    w.stamps[p] = R.yes(.9) ? [maker, name, says || name] : ['', '', '']; return p;
  };
  st(main);
  const key = [name, guid, `${name}_is1`, `${guid}_is1`][R(4)], msi = key === guid && R.yes(.6),
    entry = o.bare ? null : put(
      {
        k: 'program', where: where === 'local' || lay === 2 ? 'person' : R.yes(.3) ? 'machine32' : 'machine', key, name: name + (R.yes(.3) ? ` ${ver}` : '') + (R.yes(.2) ? ' (x64)' : ''),
        maker, version: ver, at: msi && R.yes(.6) ? '' : R.yes(.65) ? home + (R.yes(.4) ? '\\' : '') : '', icon: msi && R.yes(.5) ? '' : R.yes(.75) ? `${main}${R.yes(.3) ? ',0' : ''}` : '',
        remove: msi ? `MsiExec.exe /X${guid}` : sq ? `"${home}\\Update.exe" --uninstall` : R.yes(.8) ? `"${home}\\unins000.exe"`
          : `"${F.CommonApplicationData}\\Package Cache\\${guid}\\setup.exe" /uninstall`,
        date: '20270101', part: false
      }
    );
  P.entry = entry; P.guid = guid; P.open = { name: exe, exe: main }; P.ver = sq ? ver : '';
  if (entry && entry.remove.includes('Package Cache')) fold('data', `${F.CommonApplicationData}\\Package Cache\\${guid}`, 'cache');

  /* what runs: the program itself, its helpers, and what they start */
  const proc = (x) => {
    w.pid += 4 * (1 + R(9)); return put({ k: 'proc', pid: w.pid, up: w.shell.pid, since: w.boot + 6e4 + R(2 * DAY), ...x });
  }, helper = st(`${bin}\\${R.of([g + 'Helper.exe', 'crashpad_handler.exe', 'helper.exe', cryptic(P) + 'hlp.exe'])}`, `${name} Helper`),
    port = (p, x = {}) => put(
      { k: 'port', proto: R.yes(.8) ? 'tcp' : 'udp', addr: R.of(['127.0.0.1', '0.0.0.0', '::']), port: R.yes(.7) ? 1025 + R(40000) : 49200 + R(9000), pid: p.pid, ...x }
    );
  if (R.yes(.7)) { const m = proc({ name: exe, exe: main, cmd: `"${main}"${R.yes(.5) ? ' --secret=hunter2' : ''}` }); P.main = m; for (let i = 0; i < R(3); i++) proc({ name: helper.slice(helper.lastIndexOf('\\') + 1), exe: helper, cmd: `"${helper}" --type=renderer`, up: m.pid, since: m.since + 500 + i }); if (R.yes(.4)) port(m); if (R.yes(.2)) proc({ name: 'conhost.exe', exe: 'C:\\Windows\\System32\\conhost.exe', cmd: '\\??\\C:\\Windows\\system32\\conhost.exe 0x4', tied: true, up: m.pid, since: m.since + 900 });
    if (o.view && R.yes(.8)) for (let i = 0; i < 2; i++) proc(
      { name: 'quillview.exe', exe: o.view, cmd: `"${o.view}" --embedded --user-data-dir="${L}\\${g}\\View"`, tied: true, up: m.pid, since: m.since + 1500 + i }
    );
    }
  if (o.runtime && R.yes(.8)) {
    const s = `${home}\\${R.of(['server.js', 'main.kst', 'app.jar'])}`,
      p = proc({ name: o.runtime.slice(o.runtime.lastIndexOf('\\') + 1), exe: o.runtime, cmd: `"${o.runtime}" "${s}" --key abc` });
    if (R.yes(.6)) port(p);
  }
  /* services: some with a plain name, some cut short, some in a folder for shared parts, some through a wrapper */
  const sc = w.items.find((x) => x.name === 'services.exe'); for (let i = 0; i < [0, 0, 1, 1, 2][R(5)]; i++) {
    const kind = R(5), nm = i ? g + 'Updater' : R.of([g + 'Service', g + 'Svc', `${name} Service`, cryptic(P) + 'svc64', g.toLowerCase()]),
      dir = kind === 1 ? `${F.CommonProgramFiles}\\${mf}\\${name}` : home, file = kind === 2 ? `${home}\\nssm.exe` : `${dir}\\${i ? 'updater' : nm.replace(/\s/g, '')}.exe`;
    if (kind === 1) {
      fold('common', `${F.CommonProgramFiles}\\${mf}\\${name}`, 'common');
      if (!w.items.some((x) => x.k === 'folder' && x.at === `${F.CommonProgramFiles}\\${mf}`)) w.items.push(
        { owner: 'maker:' + maker, k: 'folder', where: 'common', at: `${F.CommonProgramFiles}\\${mf}`, made: P.at }
      );
    }
    if (kind === 2) w.stamps[file] = ['Iain', 'NSSM', 'The service manager']; else st(file, `${name} Service`);
    const run = R.yes(.7), p = run ? proc({ name: file.slice(file.lastIndexOf('\\') + 1), exe: R.yes(.3) ? file : '', cmd: '', up: sc.pid }) : null; if (p && !p.exe) p.cmd = '';
    const s = put(
      {
        k: 'service', name: w.items.some((x) => x.k === 'service' && x.name.toLowerCase() === nm.toLowerCase()) ? nm + '2' : nm,
        shown: R.of([`${name} ${i ? 'Update ' : ''}Service`, `${maker} ${name}`, name]), type: 16, start: R.of([2, 2, 2, 3, 4]),
        image: R.yes(.7) ? `"${file}" --service` : `${file} --run`, pid: p ? p.pid : 0, state: run ? 'Running' : 'Stopped', needs: R.yes(.3) ? 'RpcSs' : '', late: R.yes(.3),
        waits: R.yes(.15), file, proc: p
      }
    );
    if (s.start === 4 && run) s.start = 2; if (p && R.yes(.4)) port(p); P.service = P.service || s;
  }
  if (o.svchost) {
    const dll = `${home}\\${g}.dll`; st(dll); const p = proc({ name: 'svchost.exe', exe: '', cmd: '', up: sc.pid });
    put(
      {
        k: 'service', name: g + 'Host', shown: `${name} Host`, type: 32, start: 2, image: 'C:\\Windows\\System32\\svchost.exe -k ' + g, pid: p.pid, state: 'Running', needs: '', dll,
        file: dll, proc: p
      }
    );
  }
  /* planned tasks */
  for (let i = 0; i < [0, 1, 1, 2][R(4)]; i++) { const kind = R(5), script = `${F.CommonApplicationData}\\${R.yes(.5) ? name : `${mf}\\${name}`}\\nightly.ps1`, upd = st(`${home}\\${R.of([g + 'Update.exe', 'update.exe'])}`, `${name} Update`), path = '\\' + R.of([`${name} Update`, `${mf}\\${name}\\Daily`, `${g}UpdateTaskMachineCore${R.guid()}`, `${cryptic(P)}upd`, `${g}-S-1-5-21-1111-2222-3333-1001`]) + (i ? ' 2' : ''), trig = R.of([['CalendarTrigger'], ['TimeTrigger'], ['LogonTrigger'], ['BootTrigger'], ['EventTrigger'], ['CalendarTrigger', 'LogonTrigger'], []]), timed = trig.some((t) => /Time|Calendar/.test(t)); if (w.items.some((x) => x.k === 'task' && x.path === path)) continue;
    if (kind === 0) {
      const d = script.slice(0, script.lastIndexOf('\\')); fold('data', d, 'data'); const u = d.slice(0, d.lastIndexOf('\\'));
      if (u !== F.CommonApplicationData && !w.items.some((x) => x.k === 'folder' && x.at === u)) w.items.push({ owner: 'maker:' + maker, k: 'folder', where: 'data', at: u, made: P.at });
    }
    put(
      {
        k: 'task', path, state: R.yes(.1) ? 1 : 3, next: timed ? w.now + (1 + R(200)) * HOUR / 2 : 0, ran: R.yes(.8) ? w.now - R(100) * HOUR : 0, triggers: trig,
        exec: kind === 0 ? ['powershell.exe', `-NoProfile -File "${script}" -Token abcdef`] : kind === 1 ? ['cmd', `/c ""${home}\\nightly.bat" quiet"`]
          : [R.yes(.5) ? `"${upd}"` : upd, '/c'],
        file: kind === 0 ? script : kind === 1 ? `${home}\\nightly.bat` : upd, author: R.yes(.3) ? maker : ''
      }
    );
    }
  for (const x of P.items) if (x.k === 'task') x.enabled = x.state !== 1;
  /* what starts with a person */
  for (let i = 0; i < [0, 0, 1, 1, 2][R(5)]; i++) {
    const wh = R.of(['person|Run', 'machine|Run', 'machine|Run32', 'person|Folder', 'person|RunOnce']), nm = (R.yes(.75) ? R.of([name, g, `${name} Tray`]) : cryptic(P)) + (i ? ' b' : '');
    if (w.items.some((x) => x.k === 'start' && x.where === wh && x.name.toLowerCase() === (nm + (wh.endsWith('Folder') ? '.lnk' : '')).toLowerCase())) continue; const up = sq && R.yes(.5);
    put(
      {
        k: 'start', where: wh, name: nm + (wh.endsWith('Folder') ? '.lnk' : ''),
        command: up ? `"${st(home + '\\Update.exe', 'Update')}" --processStart ${exe}` : R.yes(.8) ? `"${main}" --background` : `${main} -silent`, on: wh.endsWith('Once') || R.yes(.8),
        file: up ? home + '\\Update.exe' : main
      }
    );
  }
  if (R.yes(.15)) {
    const n = R.of([g.toLowerCase() + 'drv', cryptic(P) + 'flt', g + 'Tap']), file = `C:\\Windows\\System32\\drivers\\${n}.sys`; st(file, `${name} Driver`);
    put(
      {
        k: 'service', driver: true, name: n, shown: R.of([`${name} Driver`, `@oem12.inf,%desc%;${name} Adapter`, n]), type: 1, start: R.of([1, 2, 3]),
        image: `\\SystemRoot\\System32\\drivers\\${n}.sys`, pid: 0, state: R.yes(.7) ? 'Running' : 'Stopped', needs: '', oem: R.yes(.7), file
      }
    );
  }
  if (R.yes(.2)) put({ k: 'path', who: R.of(['machine', 'person']), text: home + (R.yes(.5) ? '\\bin' : ''), file: home });
  /* a stray: it lies somewhere else under a name that tells nothing. Half of them are signed by the maker, the other half by nobody */
  if (R.yes(.22)) {
    const d = `${F.CommonApplicationData}\\${R.hex(8)}`, n = R.of(['qx', 'zk', 'mlv', 'bhr']) + R.hex(3), file = `${d}\\${n}.exe`, hard = R.yes(.5) ? 'signed' : 'mute', what = R(3);
    w.stamps[file] = hard === 'signed' ? [maker, '', ''] : ['', '', '']; fold('data', d, 'stray'); P.items.at(-1).hard = hard;
    if (what === 0) proc({ name: n + '.exe', exe: file, cmd: `"${file}"`, hard });
    else if (what === 1) put({ k: 'service', name: n, shown: n, type: 16, start: 2, image: file, pid: 0, state: 'Stopped', needs: '', file, hard });
    else put({ k: 'task', path: '\\' + n, state: 3, enabled: true, next: w.now + HOUR, ran: 0, triggers: ['TimeTrigger'], exec: [file, ''], file, hard });
  }
  /* what it keeps: settings, copies, data, documents */
  if (R.yes(.7)) fold('settings', `${A}\\${R.of([name, g, name.toLowerCase()])}`, 'keep');
  else if (R.yes(.6)) {
    const u = `${A}\\${mf}`; if (!w.items.some((x) => x.k === 'folder' && x.at === u)) w.items.push({ owner: 'maker:' + maker, k: 'folder', where: 'settings', at: u, made: P.at });
    fold('settings', `${u}\\${name}`, 'keep');
  }
  if (R.yes(.5) && lay !== 3) fold('local', `${L}\\${R.of([name, g, g.toLowerCase()])}`, 'copies'); if (R.yes(.25)) fold('own', `${F.UserProfile}\\.${g.toLowerCase()}`, 'keep');
  if (R.yes(.2)) fold('documents', `${F.MyDocuments}\\${name}`, 'keep'); return P;
}
/* The updater of a maker serves all programs of that maker. If there is only one, it is that one's. */
function updater(w, maker, only) {
  const R = w.R, mf = maker.replace(/,? (Inc\.|GmbH|Ltd|LLC|AG|Corp\.|s\.r\.o\.)$/, '').replace(/^The /, ''), g = glue(mf),
    dir = R.yes(.5) ? `${F.ProgramFilesX86}\\${mf}\\Update` : `${F.CommonProgramFiles}\\${mf}\\Update`, file = `${dir}\\${g.toLowerCase()}update.exe`,
    owner = only ? only.id : 'maker:' + maker, put = (x) => {
    const y = { owner, ...x }; w.items.push(y); if (only) only.items.push(y); return y;
  };
  w.stamps[file] = [maker, `${mf} Update`, `${mf} Update`]; const up = dir.slice(0, dir.lastIndexOf('\\'));
  if (!w.items.some((x) => x.k === 'folder' && x.at === up)) w.items.push(
    { owner: 'maker:' + maker, k: 'folder', where: dir.includes('Common') ? 'common' : 'program', at: up, made: w.now - 100 * DAY }
  );
  put({ k: 'folder', where: dir.includes('Common') ? 'common' : 'program', at: dir, made: w.now - 100 * DAY, kind: 'home' });
  const run = R.yes(.5),
    p = run ? put(
      { k: 'proc', pid: (w.pid += 8), up: w.items.find((x) => x.name === 'services.exe').pid, name: file.slice(file.lastIndexOf('\\') + 1), exe: '', cmd: '', since: w.boot + 9e4 }
    ) : null;
  put(
    {
      k: 'service', name: g + 'Update', shown: `${mf} Update Service`, type: 16, start: 2, late: true, image: `"${file}" /svc`, pid: p ? p.pid : 0, state: run ? 'Running' : 'Stopped',
      needs: 'RPCSS', file, proc: p
    }
  );
  put({ k: 'task', path: `\\${g}UpdateTaskMachineUA`, state: 3, enabled: true, next: w.now + 3 * HOUR, ran: w.now - HOUR, triggers: ['CalendarTrigger'], exec: [`"${file}"`, '/ua'], file });
}
/* a runtime that does the work of others, and a window that others put into themselves */
function runtime(w) {
  const maker = 'Openfield Foundation', dir = `${F.ProgramFiles}\\Kestrun`, exe = `${dir}\\kestrun.exe`; w.stamps[exe] = [maker, 'Kestrun', 'Kestrun Runtime'];
  w.items.push(
    {
      owner: 'runtime', k: 'program', where: 'machine', key: w.R.guid(), name: 'Kestrun Runtime 8.1.0 (x64)', maker, version: '8.1.0', at: dir, icon: '', remove: '', date: '20270101',
      part: false
    },
    { owner: 'runtime', k: 'folder', where: 'program', at: dir, made: w.now - 300 * DAY, kind: 'home' }, { owner: 'runtime', k: 'path', who: 'machine', text: dir }
  );
  return exe;
}
function viewer(w) {
  const maker = 'Openfield Foundation', dir = `${F.ProgramFilesX86}\\Openfield\\QuillView`, exe = `${dir}\\Application\\144.0.3719.${w.R(90)}\\quillview.exe`;
  w.stamps[exe] = [maker, 'QuillView', 'QuillView'];
  w.items.push(
    {
      owner: 'viewer', k: 'program', where: 'machine32', key: 'QuillView', name: 'QuillView Runtime', maker, version: '144.0.3719', at: `${dir}\\Application`, icon: '', remove: '',
      date: '20270101', part: false
    },
    { owner: 'viewer', k: 'folder', where: 'program', at: dir, made: w.now - 300 * DAY, kind: 'home' },
    { owner: 'maker:' + maker, k: 'folder', where: 'program', at: `${F.ProgramFilesX86}\\Openfield`, made: w.now - 300 * DAY }
  );
  return exe;
}

/* a whole computer with some programs; the first one is the one to be asked for */
function computer(seed, n = 9) {
  const R = chance(seed), w = windows(R), rt = runtime(w), vw = viewer(w), owns = R.mix(OWN), makers = R.mix(MAKERS), P = [], add = (o = {}) => {
    const p = product(w, { own: owns[P.length], maker: makers[P.length % makers.length], runtime: R.yes(.3) ? rt : '', view: R.yes(.3) ? vw : '', svchost: R.yes(.08), ...o }); P.push(p);
    return p;
  }, X = add();
  /* another one of the same maker */
  if (R.yes(.45)) {
    const k = R.of(KIND.filter((q) => !X.name.endsWith(q)));
    add({ maker: X.maker, name: R.yes(.4) && X.own.length > 2 && X.name !== X.own ? `${X.own} ${k}` : `${owns[20]} ${k}`, own: owns[20] });
  }
  if (R.yes(.3) && X.own.length > 3) add({ name: `${X.own}${R.of(['wood', 'mark', 'house', 'field'])} ${R.of(KIND)}`, own: X.own }); // nearly the same name, from somewhere else
  if (R.yes(.2) && X.own.length > 2) { const k = R.of(KIND.filter((q) => !X.name.endsWith(q))); add({ name: `${X.own} ${k}`, own: X.own }); } // the very same first word, from another maker
  if (R.yes(.15)) { const k = `${owns[22]} Connector for ${X.name}`; add({ name: k, own: owns[22] }); } // a program for it, but not of it
  while (P.length < n) add({ id: undefined }); if (new Set(P.map((p) => p.id)).size < P.length) return computer(seed + 1e6, n);
  const by = new Map(); for (const p of P) by.set(p.maker, [...(by.get(p.maker) || []), p]);
  for (const [m, l] of by) if (R.yes(l.length > 1 ? .8 : .25)) updater(w, m, l.length > 1 ? null : l[0]);
  if (X.service && R.yes(.15)) { const o = P.at(-1); if (o.service) o.service.needs = X.service.name; }                                      // another one needs its service
  /* innocent things that touch it: a program that looks after its folder, an editor with one of its files open, a hidden updater of someone else, work of the person that it only started */
  const keep = X.items.find((x) => x.kind === 'keep' || x.kind === 'home'), o = P.at(-1); if (o.main && R.yes(.25)) o.main.cmd += ` --watch "${keep.at}"`;
  if (R.yes(.2)) w.items.push(
    {
      owner: 'windows', k: 'proc', pid: (w.pid += 12), up: w.shell.pid, name: 'notepad.exe', exe: 'C:\\Windows\\System32\\notepad.exe',
      cmd: `"C:\\Windows\\System32\\notepad.exe" "${keep.at}\\settings.ini"`, since: w.now - 9e5
    }
  ),
    (w.stamps['C:\\Windows\\System32\\notepad.exe'] = ['Microsoft Corporation', 'Notepad', 'Notepad']);
  if (R.yes(.25)) w.items.push(
    {
      owner: 'other', k: 'proc', pid: (w.pid += 12), up: w.items.find((x) => x.name === 'services.exe').pid, name: R.of(['updater.exe', 'helper.exe', 'update.exe', 'crashpad_handler.exe']),
      exe: '', cmd: '', since: w.boot + 8e4
    }
  );
  if (X.main && R.yes(.2)) w.items.push(
    {
      owner: 'person', k: 'proc', pid: (w.pid += 12), up: X.main.pid, name: 'node.exe', exe: 'C:\\Program Files\\nodejs\\node.exe', cmd: 'node C:\\dev\\my-site\\server.js',
      since: X.main.since + 7e5
    }
  );
  /* a number is given again: the parent of an innocent process has long ended, and its number now belongs to someone else, who is younger */
  const m = w.items.filter((x) => x.k === 'proc' && x.owner === X.id && x.exe);
  if (m.length) w.items.push(
    { owner: 'windows', k: 'proc', pid: (w.pid += 12), up: m[0].pid, name: 'cmd.exe', exe: 'C:\\Windows\\System32\\cmd.exe', cmd: 'cmd.exe', since: m[0].since - 5000 }
  );
  return { w, P, X, R };
}

/* Some hours pass. Programs are opened, closed and begun anew, Windows starts and ends its helpers, ports get other numbers, one or two programs bring themselves up to date. */
function later(w, P, R, hours = 5) {
  w.now += hours * HOUR;
  const kids = (pid, l = []) => {
    for (const x of w.items) if (x.k === 'proc' && x.up === pid && !l.includes(x) && x.owner !== 'windows') { l.push(x); kids(x.pid, l); } return l;
  }, fresh = () => (w.pid += 4 * (1 + R(9)));
  for (const p of P) { const m = w.items.find((x) => x === p.main); if (m && R.yes(.25)) {
    const l = [m, ...kids(m.pid)]; w.items = w.items.filter((x) => !l.includes(x) && !(x.k === 'port' && l.some((q) => q.pid === x.pid))); p.main = null;
  } else if (m && R.yes(.3)) {
    for (const x of [m, ...kids(m.pid)]) {
      const old = x.pid; x.pid = fresh(); x.since = w.now - R(HOUR);
      for (const y of w.items) { if (y.k === 'proc' && y.up === old) y.up = x.pid; if (y.k === 'port' && y.pid === old) { y.pid = x.pid; if (y.port >= 49152) y.port = 49200 + R(9000); } }
    }
  } else if (!m && p.open && R.yes(.3)) {
    p.main = { owner: p.id, k: 'proc', pid: fresh(), up: w.shell.pid, since: w.now - R(HOUR), name: p.open.name, exe: p.open.exe, cmd: `"${p.open.exe}"` }; w.items.push(p.main);
    if (R.yes(.4)) w.items.push({ owner: p.id, k: 'port', proto: 'tcp', addr: '127.0.0.1', port: 49200 + R(9000), pid: p.main.pid });
  }
    if (p.ver && R.yes(.3)) {
      const to = p.ver.replace(/\d+$/, (n) => +n + 1 + R(9)), swap = (s) => (typeof s === 'string' ? s.split(p.ver).join(to) : s);
      for (const x of w.items) if (x.owner === p.id) for (const k of Object.keys(x)) x[k] = swap(x[k]);
      for (const [a, b] of Object.entries(w.stamps)) if (a.includes(p.ver)) w.stamps[swap(a)] = b; p.open.exe = swap(p.open.exe); p.ver = to;
    }
    }
  const S = 'C:\\Windows\\System32\\', sc = w.items.find((x) => x.name === 'services.exe');
  for (const n of ['BITS', 'wuauserv']) {
    const s = w.items.find((x) => x.k === 'service' && x.name === n); if (R.yes(.5)) continue;
    if (s.state === 'Running') { w.items = w.items.filter((x) => x.pid !== s.pid || x === s); s.state = 'Stopped'; s.pid = 0; } else {
      s.pid = fresh(); s.state = 'Running'; w.items.push({ owner: 'windows', k: 'proc', pid: s.pid, up: sc.pid, since: w.now - 1e5, name: 'svchost.exe', exe: '', cmd: '' });
    }
  }
  w.items = w.items.filter((x) => !x.passing);
  for (const n of ['backgroundTaskHost.exe', 'dllhost.exe', 'SearchProtocolHost.exe']) if (R.yes(.5)) w.items.push(
    { owner: 'windows', passing: true, k: 'proc', pid: fresh(), up: sc.pid, since: w.now - 1e4, name: n, exe: R.yes(.5) ? S + n : '', cmd: '' }
  );
  for (const x of w.items) if (x.k === 'task' && x.next) x.next += 24 * HOUR; return w;
}

/* The program is removed, and badly. Each of its things goes or stays; what stays is what has to be found. */
function remove(w, X, R, keep = .35) {
  const gone = new Set(), stay = (x) => !gone.has(x), live = (x) => x.k === 'proc', at = (x) => (x.file || x.exe || x.at || '').toLowerCase(), home = X.home.toLowerCase();
  if (X.entry && !R.yes(.15)) gone.add(X.entry);
  for (const x of X.items) if (x !== X.entry && x.k !== 'folder' && x.k !== 'port' && !(live(x) && X.items.some((s) => s.k === 'service' && s.proc === x)) && !R.yes(keep)) gone.add(x);
  for (const x of X.items) if (x.k === 'service' && x.proc) { if (gone.has(x)) gone.add(x.proc); else if (!R.yes(.6)) { gone.add(x.proc); x.pid = 0; x.state = 'Stopped'; x.proc = null; } }
  for (const x of X.items) if (live(x) && x.tied && X.items.some((p) => live(p) && p.pid === x.up && gone.has(p))) gone.add(x);
  for (const x of X.items) if (x.k === 'port' && X.items.some((p) => live(p) && p.pid === x.pid && gone.has(p))) gone.add(x);
  /* a file that runs cannot be deleted, so its folder stays; otherwise a folder goes as often as not, and then its files are missing */
  for (const d of X.items.filter((x) => x.k === 'folder')) {
    const p = d.at.toLowerCase() + '\\',
      held = X.items.some((x) => stay(x) && (live(x) || (x.k === 'service' && x.state === 'Running')) && (at(x).startsWith(p) || String(x.cmd || '').toLowerCase().includes(p)));
    if (!held && R.yes(d.kind === 'home' ? .55 : .3)) {
      gone.add(d); for (const x of X.items) if (stay(x) && x.file && x.file.toLowerCase().startsWith(p)) w.missing.push(x.file);
      if (X.entry && stay(X.entry) && p === home + '\\') {
        w.missing.push(
          ...[X.entry.at, X.entry.icon.replace(/,0$/, ''), (/"([^"]+)"/.exec(X.entry.remove) || [])[1]].filter((q) => q && q.toLowerCase().startsWith(home)).map((q) => q.replace(/\\$/, ''))
        );
        X.entry.hollow = !!(X.entry.at || X.entry.icon) || !/MsiExec|Package Cache/.test(X.entry.remove);
      }
    }
  }
  if (R.yes(.12)) { w.items.push(Object.assign({ owner: X.id, k: 'pending', from: `\\??\\${X.home}\\${X.exe}`, to: '' })); X.items.push(w.items.at(-1)); }
  if (R.yes(.05)) {
    const p = {
      owner: X.id, k: 'proc', pid: (w.pid += 8), up: w.shell.pid, name: 'unins000.exe', exe: `${X.home}\\unins000.exe`, cmd: `"${X.home}\\unins000.exe" /SILENT`, since: w.now - 5000,
      undo: true
    };
    w.items.push(p); X.items.push(p); if (gone.has(X.items.find((d) => d.kind === 'home'))) gone.delete(X.items.find((d) => d.kind === 'home'));
  }
  w.items = w.items.filter(stay); X.items = X.items.filter(stay); return gone;
}

/* ---- as Windows would tell it ---- */

const xml = (t) => `<?xml version="1.0" encoding="UTF-16"?>\r\n<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\r\n  <RegistrationInfo>${t.author ? `<Author>${esc(t.author)}</Author>` : ''}<URI>${esc(t.path)}</URI></RegistrationInfo>\r\n  <Triggers>${t.triggers.map((x) => `<${x}><StartBoundary>2026-01-01T03:00:00</StartBoundary>${x === 'CalendarTrigger' ? '<ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay>' : ''}</${x}>`).join('')}</Triggers>\r\n  <Settings><Enabled>${t.enabled}</Enabled></Settings>\r\n  <Actions Context="Author"><Exec><Command>${esc(t.exec[0])}</Command><Arguments>${esc(t.exec[1])}</Arguments></Exec></Actions>\r\n</Task>`,
  esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function rows(w, at = w.now) {
  const of = (k) => w.items.filter((x) => x.k === k), S = {}, src = (n, r) => { S[n] = { ms: 1, no: '', rows: r }; };
  src('about', [[w.boot, 'Microsoft Windows 11 Home', '26100', false, 1, w.f]]); src('running', of('proc').map((p) => [p.pid, p.up, p.name, p.exe, p.cmd, p.since]));
  src('ports', of('port').map((p) => [p.proto, p.addr, p.port, p.pid]));
  src('services', of('service').map((s) => [s.name, s.shown, s.type, s.start, s.image, s.pid, s.state, s.needs, !!s.late, !!s.waits, !!s.goes, s.dll || '', !!s.oem]));
  src('tasks', of('task').map((t) => [t.path, t.state, t.enabled, t.next, t.ran, xml(t), ''])); src('starts', of('start').map((s) => [s.where, s.name, s.command, s.on]));
  src('programs', of('program').map((p) => [p.where, p.key, p.name, p.maker, p.version, p.at, p.icon, p.remove, p.date, p.part])); src('apps', []);
  src('path', of('path').map((p) => [p.who, p.text])); src('folders', of('folder').map((f) => [f.where, f.at, f.made, f.made + 1000]));
  src('pending', of('pending').map((p) => [p.from, p.to])); return { at, took: 1, sources: S, stamps: w.stamps, missing: w.missing, self: [] };
}
/* the item of the world from which a thing in a picture was made */
function origin(w, t) {
  const l = (s) => String(s).toLowerCase(), of = (k) => w.items.filter((x) => x.k === k); switch (t.k) {
    case 'run': return of('proc').filter((p) => t.pids.includes(p.pid));
    case 'port': return of('port').filter((p) => t.pids.includes(p.pid) && t.ports.includes(p.port) && p.proto === t.proto);
    case 'service': case 'driver': return of('service').filter((s) => s.name === t.name); case 'task': return of('task').filter((s) => s.path === t.name);
    case 'start': return of('start').filter((s) => s.name.replace(/\.lnk$/, '') === t.name && s.where === `${t.who}|${t.how}`);
    case 'program': return of('program').filter((p) => l(p.key) === t.key && t.id.startsWith(l(p.where) + '|'));
    case 'path': return of('path').filter((p) => p.text === t.name && p.who === t.who); case 'folder': return of('folder').filter((f) => l(f.at) === l(t.at));
    default: return of('pending').filter((p) => l(p.from).includes(l(t.at))); }
}

module.exports = { chance, windows, product, updater, runtime, viewer, computer, later, remove, rows, origin, F, NOW, HOUR, DAY, MAKERS, OWN, KIND };
