/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * A made-up computer to try Cease on, before it is turned to a real one. Every name in it is invented, and it lives only in memory.
 *
 * The story: Lumen Sync is installed for a trial and removed again. Its window is gone, its entry too. But the remover forgot a service that
 * holds a port, a task at three in the morning and two gigabytes. A person can end these things here as on a real computer, only that here
 * a button does it. Who ends only the running program will see it come back: its service starts it again.
 *
 * It answers in the same rows as look.ps1, so everything behind it is the real program.
 */
const HOUR = 36e5, DAY = 24 * HOUR,
  F = {
    Windows: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', ProgramFilesX86: 'C:\\Program Files (x86)', CommonProgramFiles: 'C:\\Program Files\\Common Files',
    CommonProgramFilesX86: 'C:\\Program Files (x86)\\Common Files', CommonApplicationData: 'C:\\ProgramData', LocalApplicationData: 'C:\\Users\\you\\AppData\\Local',
    ApplicationData: 'C:\\Users\\you\\AppData\\Roaming', UserProfile: 'C:\\Users\\you', MyDocuments: 'C:\\Users\\you\\Documents'
  };

module.exports = () => {
  const boot = Date.now() - 2 * DAY - 5 * HOUR, S = 'C:\\Windows\\System32\\', PF = 'C:\\Program Files\\', L = F.LocalApplicationData + '\\', A = F.ApplicationData + '\\'; let pid = 1200;
  const next = () => (pid += 4 * (3 + (pid % 7)));
  const night = () => { const d = new Date(); d.setHours(27, 0, 0, 0); return +d - Date.now() > DAY ? +d - DAY : +d; }, day = (n) => Date.now() - n * DAY;
  const stamps = {}, by = (maker, product, ...files) => { for (const f of files) stamps[f] = [maker, product, product]; };
  by('Microsoft Corporation', 'Microsoft Windows', S + 'svchost.exe', 'C:\\Windows\\explorer.exe', S + 'RuntimeBroker.exe');
  by('Halden Works', 'Halden Draw', PF + 'Halden Works\\Halden Draw\\draw.exe'); by('Halden Works', 'Halden Update', PF + 'Halden Works\\Update\\haldenupdate.exe');
  by('Orchid Studio', 'Orchid Notes', PF + 'Orchid Notes\\Orchid Notes.exe');
  by('Halden Works', 'Lumen Sync', PF + 'Lumen Sync\\Lumen Sync.exe', PF + 'Lumen Sync\\bin\\lumen-helper.exe', PF + 'Lumen Sync\\bin\\lumen-nightly.exe');
  /* w: everything that is there. A row is what Windows would say; the rest is for the story */
  const w = { run: [], services: [], tasks: [], starts: [], programs: [], path: [], folders: [], ports: [] }, run = (name, exe, up = 0, since = boot + 6e4, tag = '') => {
    const p = { tag, row: [next(), up, name, exe, exe ? `"${exe}"` : '', since] }; w.run.push(p); return p.row[0];
  }, folder = (where, at, made, tag = '', size = 0) => w.folders.push({ tag, size, row: [where, at, made, made + 6e4] });
  for (const n of ['System', 'csrss.exe', 'wininit.exe', 'lsass.exe', 'dwm.exe']) run(n, ''); const sc = run('services.exe', ''), shell = run('explorer.exe', 'C:\\Windows\\explorer.exe');
  run('RuntimeBroker.exe', S + 'RuntimeBroker.exe', sc);
  const service = (name, shown, image, start, o = {}) => {
    const s = {
      tag: o.tag || '', image, pid: o.pid || 0, row: [name, shown, o.type || 16, start, `"${image}"${o.args || ''}`, 0, 'Stopped', o.needs || '', !!o.late, false, false, '', false]
    };
    w.services.push(s); return s;
  };
  for (const [n, d] of [['Dhcp', 'DHCP Client'], ['Dnscache', 'DNS Client'], ['EventLog', 'Windows Event Log'], ['Schedule', 'Task Scheduler']]) {
    const s = service(n, d, S + 'svchost.exe', 2, { type: 32, args: ' -k netsvcs' }); s.pid = run('svchost.exe', '', sc);
  }
  w.programs.push(
    { row: ['machine', 'Halden Draw', 'Halden Draw', 'Halden Works', '5.2.0', PF + 'Halden Works\\Halden Draw', '', '', '', false] },
    { row: ['machine', 'Orchid Notes', 'Orchid Notes 3.1.4', 'Orchid Studio', '3.1.4', PF + 'Orchid Notes', '', '', '', false] }
  );
  folder('program', PF + 'Halden Works', day(300), '', 5.12e8); folder('program', PF + 'Halden Works\\Halden Draw', day(300)); folder('program', PF + 'Halden Works\\Update', day(300));
  folder('program', PF + 'Orchid Notes', day(120)); folder('settings', A + 'Orchid Notes', day(120)); folder('settings', A + 'Halden Draw', day(300));
  service('HaldenUpdate', 'Halden Update Service', PF + 'Halden Works\\Update\\haldenupdate.exe', 2, { late: true });
  run('Orchid Notes.exe', PF + 'Orchid Notes\\Orchid Notes.exe', shell, Date.now() - 3 * HOUR); w.path.push({ row: ['machine', '%SystemRoot%\\system32'] });
  w.tasks.push({ row: ['\\Microsoft\\Windows\\Defrag\\ScheduledDefrag', 3, true, night() + 2 * DAY, day(6)], does: ['%windir%\\system32\\defrag.exe', '-c'], when: 'CalendarTrigger' });

  const T = 'lumen'; let helper = null;
  const settle = () => {
    if (helper && helper.row[3] === 2 && !w.run.some((p) => p.row[0] === helper.pid)) {
      helper.pid = run('lumen-helper.exe', PF + 'Lumen Sync\\bin\\lumen-helper.exe', sc, Date.now() - 4000, T); w.ports = w.ports.filter((p) => p.tag !== T);
      w.ports.push({ tag: T, row: ['tcp', '0.0.0.0', 48213, helper.pid] });
    }
  };
  const X = {
    install() {
      const t = Date.now();
      w.programs.push(
        {
          tag: T, row: ['machine', '{5B1D7A52-0C1E-4A53-9A57-2F0E8E1C9D11}', 'Lumen Sync 2.4.1', 'Halden Works', '2.4.1', PF + 'Lumen Sync', PF + 'Lumen Sync\\Lumen Sync.exe', '', '', false]
        }
      );
      folder('program', PF + 'Lumen Sync', t - 9e4, T, 184e6); folder('program', PF + 'Lumen Sync\\bin', t - 9e4, T); folder('local', L + 'LumenSync', t - 8e4, T, 2.12e9);
      folder('settings', A + 'Lumen Sync', t - 8e4, T, 4.1e5); folder('documents', F.MyDocuments + '\\Lumen Sync', t - 6e4, T, 6.3e7);
      helper = service('LumenHelper', 'Lumen Sync Helper', PF + 'Lumen Sync\\bin\\lumen-helper.exe', 2, { tag: T }); settle();
      const m = run('Lumen Sync.exe', PF + 'Lumen Sync\\Lumen Sync.exe', shell, t - 5e4, T); run('Lumen Sync.exe', PF + 'Lumen Sync\\Lumen Sync.exe', m, t - 49e3, T);
      w.tasks.push({ tag: T, row: ['\\Lumen Sync\\Nightly', 3, true, 0, 0], does: [`"${PF}Lumen Sync\\bin\\lumen-nightly.exe"`, '/quiet'], when: 'CalendarTrigger', night: true });
      w.starts.push({ tag: T, row: ['person|Run', 'Lumen Sync', `"${PF}Lumen Sync\\Lumen Sync.exe" --tray`, true] }); w.path.push({ tag: T, row: ['machine', PF + 'Lumen Sync\\bin'] });
    },
    /* what its own remover does: the visible part goes */
    remove() { w.programs = w.programs.filter((p) => p.tag !== T); w.starts = w.starts.filter((p) => p.tag !== T); w.run = w.run.filter((p) => p.row[2] !== 'Lumen Sync.exe'); },
    /* somebody sets the service up again: a new beginning after the end */
    revive() { if (helper) { helper.row[3] = 2; settle(); } },
    /* what a person ends. key is that of a line in the answer */
    end(key) {
      const i = String(key).indexOf('|'), k = key.slice(0, i), id = key.slice(i + 1), low = (s) => String(s).toLowerCase(), drop = (l, f) => {
        w[l] = w[l].filter((x) => !(x.tag === T && f(x)));
      };
      if (k === 'service') {
        for (const s of w.services) if (s.tag === T && low(s.row[0]) === id) { s.row[3] = 4; drop('run', (p) => p.row[0] === s.pid); drop('ports', () => true); s.pid = 0; }
      } else if (k === 'run' || k === 'port') { drop('run', () => true); drop('ports', () => true); } else if (k === 'task') {
        for (const t of w.tasks) if (t.tag === T) t.row[1] = 1, t.row[2] = false;
      } else if (k === 'start') drop('starts', () => true);
      else if (k === 'path') drop('path', () => true);
      else if (k === 'folder') {
        const at = low(w.folders.map((f) => f.row[1]).find((p) => low(p) === id) || ''); if (at) drop('folders', (f) => low(f.row[1]) === at || low(f.row[1]).startsWith(at + '\\'));
      }
    },
    async look(tell) {
      settle();
      const S1 = {}, src = (n, r) => { S1[n] = { ms: 1, no: '', rows: r }; },
        xml = (t) => `<Task><Triggers><${t.when}><StartBoundary>2026-01-01T03:00:00</StartBoundary></${t.when}></Triggers><Actions><Exec><Command>${t.does[0].replace(/"/g, '&quot;')}</Command><Arguments>${t.does[1]}</Arguments></Exec></Actions></Task>`;
      let n = 0;
      for (const s of ['the running programs', 'the services and drivers', 'the planned tasks', 'the folders']) { tell(s, (n += 3), 14); await new Promise((r) => setTimeout(r, 90)); }
      /* it says nothing of when it was started, because nobody can start a made-up computer anew */ src('about', [[0, 'A made-up computer', '', false, 1, F]]); src('running', w.run.map((p) => p.row)); src('ports', w.ports.map((p) => p.row));
      src('services', w.services.map((s) => {
        const r = s.row.slice(), on = s.pid && w.run.some((p) => p.row[0] === s.pid); r[5] = on ? s.pid : 0; r[6] = on ? 'Running' : 'Stopped'; return r;
      }));
      src('tasks', w.tasks.map((t) => { const r = t.row.slice(); if (t.night) r[3] = r[2] ? night() : 0; return [...r, xml(t), '']; })); src('starts', w.starts.map((p) => p.row));
      src('programs', w.programs.map((p) => p.row)); src('apps', []); src('path', w.path.map((p) => p.row)); src('folders', w.folders.map((f) => f.row)); src('pending', []);
      const there = (f) => w.folders.some((d) => f.toLowerCase().startsWith(d.row[1].toLowerCase() + '\\'));
      return { at: Date.now(), took: 400, sources: S1, stamps, missing: Object.keys(stamps).filter((f) => f.startsWith(PF) && !there(f)), self: [] };
    },
    sizes(p) {
      const f = w.folders.find((x) => x.row[1].toLowerCase() === String(p).toLowerCase());
      return { size: f ? f.size : 0, files: f ? Math.round(f.size / 4e5) : 0, closed: 0, changed: Date.now() - HOUR };
    },
  };
  return X;
};
