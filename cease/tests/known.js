/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';                                                            /* part of test.js */
/*
 * Well-known programs, written down from memory as they really install themselves: with the names, the makers, the folders and the habits that
 * they have. This is a second touchstone beside the made-up computers, because no rule of ours made up these names. A detail may be out of date;
 * what counts is the manner. No computer was read for it.
 *
 * Each program: [name, maker, folder, picture, more, things]. A thing: [kind, name, name for people, file, maker of the file, more].
 * %L% is AppData\Local, %R% AppData\Roaming, %U% the folder of the person, %P% Program Files, %X% Program Files (x86), %D% ProgramData.
 * "shared" marks what several programs of one maker live from. It must never be taken as left over from one of them while another is there.
 */
const W = require('./world.js'), G = (n) => `{${String(n).padStart(8, 'A')}-1111-2222-3333-444455556666}`, SID = 'S-1-5-21-1111111111-2222222222-3333333333-1001';
const LIST = [
  ['Google Chrome', 'Google LLC', '%P%\\Google\\Chrome\\Application', '%P%\\Google\\Chrome\\Application\\chrome.exe,0', {}, [
    [
      'service', 'GoogleChromeElevationService', 'Google Chrome Elevation Service (GoogleChromeElevationService)', '%P%\\Google\\Chrome\\Application\\143.0.7499.110\\elevation_service.exe',
      'Google LLC', { start: 3 }
    ],
      ['run', 'chrome.exe', 'Google Chrome', '%P%\\Google\\Chrome\\Application\\chrome.exe', 'Google LLC'], ['folder', '%P%\\Google\\Chrome'], ['folder', '%L%\\Google\\Chrome'],
      ['start', 'GoogleChromeAutoLaunch_0A1B2C3D4E5F60718293A4B5C6D7E8F9', '', '%P%\\Google\\Chrome\\Application\\chrome.exe', 'Google LLC'],
    [
      'service', 'GoogleUpdaterService143.0.7482.0', 'Google Updater Service (GoogleUpdaterService143.0.7482.0)', '%X%\\Google\\GoogleUpdater\\143.0.7482.0\\updater.exe', 'Google LLC',
      { shared: true }
    ],
      ['task', '\\GoogleSystem\\GoogleUpdater\\GoogleUpdaterTaskSystem143.0.7482.0' + G(1), '', '%X%\\Google\\GoogleUpdater\\143.0.7482.0\\updater.exe', 'Google LLC', { shared: true }],
      ['folder', '%X%\\Google\\GoogleUpdater', '', '', '', { shared: true }]]],
  [
    'Google Drive', 'Google LLC', '', '%P%\\Google\\Drive File Stream\\117.0.1.0\\GoogleDriveFS.exe', {},
    [
      ['run', 'GoogleDriveFS.exe', 'Google Drive', '%P%\\Google\\Drive File Stream\\117.0.1.0\\GoogleDriveFS.exe', 'Google, Inc.'],
      ['start', 'GoogleDriveFS', '', '%P%\\Google\\Drive File Stream\\117.0.1.0\\GoogleDriveFS.exe', 'Google, Inc.'], ['folder', '%P%\\Google\\Drive File Stream'],
      ['folder', '%L%\\Google\\DriveFS']
    ]
  ],
  [
    'Mozilla Firefox (x64 en-US)', 'Mozilla', '%P%\\Mozilla Firefox', '%P%\\Mozilla Firefox\\firefox.exe,0', {},
    [
      ['run', 'firefox.exe', 'Firefox', '%P%\\Mozilla Firefox\\firefox.exe', 'Mozilla Corporation'],
      ['task', '\\Mozilla\\Firefox Default Browser Agent 308046B0AF4A39CB', '', '%P%\\Mozilla Firefox\\default-browser-agent.exe', 'Mozilla Foundation'],
      ['task', '\\Mozilla\\Firefox Background Update 308046B0AF4A39CB', '', '%P%\\Mozilla Firefox\\firefox.exe', 'Mozilla Corporation'], ['folder', '%P%\\Mozilla Firefox'],
      ['folder', '%R%\\Mozilla\\Firefox'], ['folder', '%L%\\Mozilla\\Firefox']
    ]
  ],
  [
    'Mozilla Thunderbird (x64 en-US)', 'Mozilla', '%P%\\Mozilla Thunderbird', '%P%\\Mozilla Thunderbird\\thunderbird.exe,0', {},
    [
      ['folder', '%P%\\Mozilla Thunderbird'], ['folder', '%R%\\Thunderbird'], ['folder', '%L%\\Thunderbird'],
      ['start', 'Thunderbird', '', '%P%\\Mozilla Thunderbird\\thunderbird.exe', 'Mozilla Corporation']
    ]
  ],
  [
    'Mozilla Maintenance Service', 'Mozilla', '', '%X%\\Mozilla Maintenance Service\\Uninstall.exe,0', {},
    [
      ['service', 'MozillaMaintenance', 'Mozilla Maintenance Service', '%X%\\Mozilla Maintenance Service\\maintenanceservice.exe', 'Mozilla Foundation', { start: 3 }],
      ['folder', '%X%\\Mozilla Maintenance Service']
    ]
  ],
  [
    'Adobe Acrobat (64-bit)', 'Adobe', '%P%\\Adobe\\Acrobat DC\\', '', { msi: true },
    [
      ['run', 'Acrobat.exe', 'Adobe Acrobat', '%P%\\Adobe\\Acrobat DC\\Acrobat\\Acrobat.exe', 'Adobe Systems Incorporated'],
      ['service', 'AdobeARMservice', 'Adobe Acrobat Update Service', '%X%\\Common Files\\Adobe\\ARM\\1.0\\armsvc.exe', 'Adobe Inc.'],
      ['task', '\\Adobe Acrobat Update Task', '', '%X%\\Common Files\\Adobe\\ARM\\1.0\\AdobeARM.exe', 'Adobe Inc.'], ['folder', '%P%\\Adobe\\Acrobat DC'], ['folder', '%R%\\Adobe\\Acrobat'],
      ['folder', '%L%\\Adobe\\Acrobat']
    ]
  ],
  [
    'Adobe Creative Cloud', 'Adobe Inc.', '%X%\\Adobe\\Adobe Creative Cloud', '', {},
    [
      ['run', 'Creative Cloud.exe', 'Creative Cloud Desktop', '%P%\\Adobe\\Adobe Creative Cloud\\ACC\\Creative Cloud.exe', 'Adobe Inc.'],
      ['start', 'Adobe Creative Cloud', '', '%P%\\Adobe\\Adobe Creative Cloud\\ACC\\Creative Cloud.exe', 'Adobe Inc.'], ['folder', '%P%\\Adobe\\Adobe Creative Cloud'],
      ['service', 'AGSService', 'Adobe Genuine Software Integrity Service', '%X%\\Common Files\\Adobe\\AdobeGCClient\\AGSService.exe', 'Adobe Inc.', { shared: true }]
    ]
  ],
  [
    'Docker Desktop', 'Docker Inc.', '%P%\\Docker\\Docker', '%P%\\Docker\\Docker\\Docker Desktop.exe', {},
    [
      ['service', 'com.docker.service', 'Docker Desktop Service', '%P%\\Docker\\Docker\\com.docker.service', 'Docker Inc.', { start: 3 }],
      ['run', 'com.docker.backend.exe', 'Docker Desktop Backend', '%P%\\Docker\\Docker\\resources\\com.docker.backend.exe', 'Docker Inc.'],
      ['start', 'Docker Desktop', '', '%P%\\Docker\\Docker\\Docker Desktop.exe', 'Docker Inc.'], ['folder', '%P%\\Docker\\Docker'], ['folder', '%D%\\Docker'],
      ['folder', '%D%\\DockerDesktop'], ['folder', '%L%\\Docker'], ['folder', '%R%\\Docker Desktop'], ['folder', '%U%\\.docker'], ['path', '%P%\\Docker\\Docker\\resources\\bin']
    ]
  ],
  [
    'Dropbox', 'Dropbox, Inc.', '%X%\\Dropbox\\Client', '%X%\\Dropbox\\Client\\Dropbox.exe', {},
    [
      ['run', 'Dropbox.exe', 'Dropbox', '%X%\\Dropbox\\Client\\Dropbox.exe', 'Dropbox, Inc.'], ['service', 'DbxSvc', 'DbxSvc', 'C:\\Windows\\System32\\DbxSvc.exe', 'Dropbox, Inc.'],
      ['service', 'dbupdate', 'Dropbox Update Service (dbupdate)', '%X%\\Dropbox\\Update\\DropboxUpdate.exe', 'Dropbox, Inc.'],
      ['task', '\\DropboxUpdateTaskMachineUA', '', '%X%\\Dropbox\\Update\\DropboxUpdate.exe', 'Dropbox, Inc.'], ['folder', '%X%\\Dropbox'], ['folder', '%L%\\Dropbox'],
      ['folder', '%U%\\Dropbox']
    ]
  ],
  [
    'Spotify', 'Spotify AB', '%R%\\Spotify', '%R%\\Spotify\\Spotify.exe', { person: true },
    [['start', 'Spotify', '', '%R%\\Spotify\\Spotify.exe', 'Spotify Ltd'], ['folder', '%R%\\Spotify'], ['folder', '%L%\\Spotify']]
  ],
  [
    'Discord', 'Discord Inc.', '%L%\\Discord', '%L%\\Discord\\app.ico', { person: true },
    [
      ['run', 'Discord.exe', 'Discord', '%L%\\Discord\\app-1.0.9211\\Discord.exe', 'Discord Inc.'], ['start', 'Discord', '', '%L%\\Discord\\Update.exe', 'Discord Inc.'],
      ['folder', '%L%\\Discord'], ['folder', '%R%\\discord']
    ]
  ],
  [
    'Slack', 'Slack Technologies Inc.', '%L%\\slack', '%L%\\slack\\app.ico', { person: true },
    [
      ['run', 'slack.exe', 'Slack', '%L%\\slack\\app-4.41.105\\slack.exe', 'Slack Technologies Inc.'],
      ['start', 'com.squirrel.slack.slack', '', '%L%\\slack\\slack.exe', 'Slack Technologies Inc.'], ['folder', '%L%\\slack'], ['folder', '%R%\\Slack']
    ]
  ],
  [
    'Microsoft Visual Studio Code (User)', 'Microsoft Corporation', '%L%\\Programs\\Microsoft VS Code\\', '%L%\\Programs\\Microsoft VS Code\\Code.exe', { person: true },
    [
      ['run', 'Code.exe', 'Visual Studio Code', '%L%\\Programs\\Microsoft VS Code\\Code.exe', 'Microsoft Corporation'], ['folder', '%L%\\Programs\\Microsoft VS Code'],
      ['folder', '%R%\\Code'], ['folder', '%U%\\.vscode'], ['path', '%L%\\Programs\\Microsoft VS Code\\bin']
    ]
  ],
  [
    'PostgreSQL 17', 'PostgreSQL Global Development Group', '%P%\\PostgreSQL\\17', '%P%\\PostgreSQL\\17\\installer\\server\\pg-postgresql.ico', {},
    [
      ['service', 'postgresql-x64-17', 'postgresql-x64-17 - PostgreSQL Server 17', '%P%\\PostgreSQL\\17\\bin\\pg_ctl.exe', 'PostgreSQL Global Development Group'],
      ['run', 'postgres.exe', 'PostgreSQL Server', '%P%\\PostgreSQL\\17\\bin\\postgres.exe', 'PostgreSQL Global Development Group', { port: 5432 }], ['folder', '%P%\\PostgreSQL'],
      ['folder', '%R%\\postgresql']
    ]
  ],
  [
    'MySQL Server 8.0', 'Oracle Corporation', '%P%\\MySQL\\MySQL Server 8.0\\', '', { msi: true },
    [
      ['service', 'MySQL80', 'MySQL80', '%P%\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe', 'Oracle Corporation'],
      ['run', 'mysqld.exe', '', '%P%\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe', 'Oracle Corporation', { port: 3306, hidden: true }], ['folder', '%P%\\MySQL\\MySQL Server 8.0'],
      ['folder', '%D%\\MySQL\\MySQL Server 8.0']
    ]
  ],
  [
    'Java(TM) SE Development Kit 21.0.5 (64-bit)', 'Oracle Corporation', '%P%\\Java\\jdk-21\\', '', { msi: true },
    [['folder', '%P%\\Java\\jdk-21'], ['folder', '%P%\\Common Files\\Oracle\\Java'], ['path', '%P%\\Common Files\\Oracle\\Java\\javapath']]
  ],
  [
    'Jenkins 2.479.2', 'Jenkins Project', '%P%\\Jenkins\\', '', { msi: true },
    [
      ['service', 'jenkins', 'Jenkins', '%P%\\Jenkins\\jenkins.exe', 'CloudBees, Inc.'],
      [
        'run', 'java.exe', 'Java(TM) Platform SE binary', '%P%\\Java\\jdk-21\\bin\\java.exe', 'Oracle Corporation',
        { port: 8080, args: '-Xmx256m -jar "%P%\\Jenkins\\jenkins.war" --httpPort=8080' }
      ],
      ['folder', '%P%\\Jenkins'], ['folder', '%L%\\Jenkins']
    ]
  ],
  ['Node.js', 'Node.js Foundation', '', '', { msi: true }, [['folder', '%P%\\nodejs'], ['folder', '%R%\\npm'], ['folder', '%L%\\npm-cache'], ['path', '%P%\\nodejs\\']]],
  [
    'Git', 'The Git Development Community', '%P%\\Git\\', '%P%\\Git\\mingw64\\share\\git\\git-for-windows.ico', {},
    [['folder', '%P%\\Git'], ['path', '%P%\\Git\\cmd'], ['run', 'git-credential-manager.exe', 'Git Credential Manager', '%P%\\Git\\mingw64\\bin\\git-credential-manager.exe', 'GitHub, Inc.']]
  ],
  [
    'Oracle VirtualBox 7.1.4', 'Oracle and/or its affiliates', '%P%\\Oracle\\VirtualBox\\', '', { msi: true },
    [
      ['driver', 'VBoxSup', 'VirtualBox Service', 'C:\\Windows\\System32\\drivers\\VBoxSup.sys', 'Oracle and/or its affiliates'],
      ['driver', 'VBoxNetAdp', 'VirtualBox NDIS 6.0 Miniport Service', 'C:\\Windows\\System32\\drivers\\VBoxNetAdp6.sys', 'Oracle and/or its affiliates'],
      ['service', 'VBoxSDS', 'VirtualBox system service', '%P%\\Oracle\\VirtualBox\\VBoxSDS.exe', 'Oracle and/or its affiliates', { start: 3 }], ['folder', '%P%\\Oracle\\VirtualBox'],
      ['folder', '%U%\\.VirtualBox'], ['folder', '%U%\\VirtualBox VMs']
    ]
  ],
  [
    'VMware Workstation', 'VMware, Inc.', '%X%\\VMware\\VMware Workstation\\', '', { msi: true },
    [
      ['service', 'VMAuthdService', 'VMware Authorization Service', '%X%\\VMware\\VMware Workstation\\vmware-authd.exe', 'VMware, Inc.'],
      ['service', 'VMnetDHCP', 'VMware DHCP Service', 'C:\\Windows\\SysWOW64\\vmnetdhcp.exe', 'VMware, Inc.'],
      ['service', 'VMware NAT Service', 'VMware NAT Service', 'C:\\Windows\\SysWOW64\\vmnat.exe', 'VMware, Inc.'],
      ['driver', 'vmx86', 'VMware vmx86', 'C:\\Windows\\System32\\drivers\\vmx86.sys', 'VMware, Inc.'], ['folder', '%X%\\VMware\\VMware Workstation'], ['folder', '%D%\\VMware'],
      ['folder', '%R%\\VMware']
    ]
  ],
  [
    'Tailscale', 'Tailscale Inc.', '%P%\\Tailscale\\', '', { msi: true },
    [
      ['service', 'Tailscale', 'Tailscale', '%P%\\Tailscale\\tailscaled.exe', 'Tailscale Inc.'],
      ['run', 'tailscale-ipn.exe', 'Tailscale', '%P%\\Tailscale\\tailscale-ipn.exe', 'Tailscale Inc.'], ['folder', '%P%\\Tailscale'], ['folder', '%D%\\Tailscale'],
      ['folder', '%L%\\Tailscale']
    ]
  ],
  [
    'Steam', 'Valve Corporation', '', '%X%\\Steam\\uninstall.exe', {},
    [
      ['run', 'steam.exe', 'Steam', '%X%\\Steam\\steam.exe', 'Valve Corporation'],
      ['service', 'Steam Client Service', 'Steam Client Service', '%X%\\Common Files\\Steam\\steamservice.exe', 'Valve Corporation', { start: 3 }],
      ['start', 'Steam', '', '%X%\\Steam\\steam.exe', 'Valve Corporation'], ['folder', '%X%\\Steam'], ['folder', '%X%\\Common Files\\Steam'], ['folder', '%L%\\Steam']
    ]
  ],
  [
    'Logitech G HUB', 'Logitech', '%P%\\LGHUB', '%P%\\LGHUB\\lghub.exe', {},
    [
      ['service', 'LGHUBUpdaterService', 'LGHUB Updater Service', '%P%\\LGHUB\\lghub_updater.exe', 'Logitech, Inc.'],
      ['run', 'lghub_agent.exe', 'LGHUB Agent', '%P%\\LGHUB\\lghub_agent.exe', 'Logitech, Inc.'], ['start', 'LGHUB', '', '%P%\\LGHUB\\system_tray\\lghub_system_tray.exe', 'Logitech, Inc.'],
      ['driver', 'logi_joy_bus_enum', 'Logitech G HUB Virtual Bus Enumerator Driver', 'C:\\Windows\\System32\\drivers\\logi_joy_bus_enum.sys', 'Logitech Inc.'], ['folder', '%P%\\LGHUB'],
      ['folder', '%D%\\LGHUB'], ['folder', '%L%\\LGHUB'], ['folder', '%R%\\LGHUB']
    ]
  ],
  [
    'OBS Studio', 'OBS Project', '%P%\\obs-studio', '%P%\\obs-studio\\bin\\64bit\\obs64.exe', {},
    [['folder', '%P%\\obs-studio'], ['folder', '%R%\\obs-studio'], ['run', 'obs64.exe', 'OBS Studio', '%P%\\obs-studio\\bin\\64bit\\obs64.exe', 'OBS']]
  ],
  [
    'CCleaner', 'Piriform Software Ltd', '%P%\\CCleaner', '%P%\\CCleaner\\CCleaner64.exe', {},
    [
      ['task', '\\CCleanerSkipUAC - mira', '', '%P%\\CCleaner\\CCleaner.exe', 'Piriform Software Ltd'],
      ['task', '\\CCleaner Update', '', '%P%\\CCleaner\\CCUpdate.exe', 'Piriform Software Ltd'],
      ['start', 'CCleaner Smart Cleaning', '', '%P%\\CCleaner\\CCleaner64.exe', 'Piriform Software Ltd'], ['folder', '%P%\\CCleaner']
    ]
  ],
  [
    'Ollama version 0.5.4', 'Ollama', '%L%\\Programs\\Ollama\\', '%L%\\Programs\\Ollama\\app.ico', { person: true },
    [
      ['run', 'ollama app.exe', '', '%L%\\Programs\\Ollama\\ollama app.exe', ''], ['run', 'ollama.exe', '', '%L%\\Programs\\Ollama\\ollama.exe', '', { port: 11434 }],
      ['start', 'Ollama.lnk', '', '%L%\\Programs\\Ollama\\ollama app.exe', ''], ['folder', '%L%\\Programs\\Ollama'], ['folder', '%L%\\Ollama'], ['folder', '%U%\\.ollama'],
      ['path', '%L%\\Programs\\Ollama']
    ]
  ],
  [
    'iTunes', 'Apple Inc.', '%P%\\iTunes\\', '', { msi: true },
    [
      ['start', 'iTunesHelper', '', '%P%\\iTunes\\iTunesHelper.exe', 'Apple Inc.'], ['folder', '%P%\\iTunes'],
      ['service', 'iPod Service', 'iPod Service', '%P%\\iPod\\bin\\iPodService.exe', 'Apple Inc.']
    ]
  ],
  [
    'Bonjour', 'Apple Inc.', '%P%\\Bonjour\\', '', { msi: true },
    [['service', 'Bonjour Service', 'Bonjour Service', '%P%\\Bonjour\\mDNSResponder.exe', 'Apple Inc.'], ['folder', '%P%\\Bonjour']]
  ],
  [
    'Everything 1.4.1.1026 (x64)', 'voidtools', '%P%\\Everything', '%P%\\Everything\\Everything.exe', {},
    [
      ['service', 'Everything', 'Everything', '%P%\\Everything\\Everything.exe', 'voidtools'], ['start', 'Everything', '', '%P%\\Everything\\Everything.exe', 'voidtools'],
      ['folder', '%P%\\Everything'], ['folder', '%R%\\Everything']
    ]
  ],
  [
    'Npcap', 'Nmap Project', '%P%\\Npcap', '%P%\\Npcap\\uninstall.exe', {},
    [
      ['driver', 'npcap', 'Npcap Packet Driver (NPCAP)', 'C:\\Windows\\System32\\drivers\\npcap.sys', 'Insecure.Com LLC.'],
      ['task', '\\npcapwatchdog', '', '%P%\\Npcap\\CheckStatus.bat', ''], ['folder', '%P%\\Npcap']
    ]
  ],
  [
    'Epic Games Launcher', 'Epic Games, Inc.', '%X%\\Epic Games\\', '', { msi: true },
    [
      ['run', 'EpicGamesLauncher.exe', 'EpicGamesLauncher', '%X%\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe', 'Epic Games, Inc.'],
      ['start', 'EpicGamesLauncher', '', '%X%\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe', 'Epic Games, Inc.'], ['folder', '%X%\\Epic Games\\Launcher'],
      ['folder', '%L%\\EpicGamesLauncher']
    ]
  ],
  [
    'Epic Online Services', 'Epic Games, Inc.', '%X%\\Epic Games\\Epic Online Services', '', { msi: true },
    [
      ['service', 'EpicOnlineServices', 'Epic Online Services', '%X%\\Epic Games\\Epic Online Services\\service\\EpicOnlineServicesHost.exe', 'Epic Games, Inc.', { start: 3 }],
      ['folder', '%X%\\Epic Games\\Epic Online Services']
    ]
  ],
  ['WinRAR 7.01 (64-bit)', 'win.rar GmbH', '%P%\\WinRAR\\', '%P%\\WinRAR\\WinRAR.exe', {}, [['folder', '%P%\\WinRAR'], ['folder', '%R%\\WinRAR']]],
  ['VLC media player', 'VideoLAN', '%P%\\VideoLAN\\VLC', '%P%\\VideoLAN\\VLC\\vlc.exe', {}, [['folder', '%P%\\VideoLAN\\VLC'], ['folder', '%R%\\vlc']]],
];

/* All of them on one computer, as rows of a made-up world. Each thing knows whose it is; what is shared belongs to the maker. */
function computer(list = LIST) {
  const F = W.F,
    ex = (s) => String(s).replace(/%L%/g, F.LocalApplicationData).replace(/%R%/g, F.ApplicationData).replace(/%U%/g, F.UserProfile).replace(/%P%/g, F.ProgramFiles).replace(/%X%/g, F.ProgramFilesX86).replace(/%D%/g, F.CommonApplicationData),
    low = (s) => s.toLowerCase(),
    where = (p) => [
      ['local', F.LocalApplicationData], ['settings', F.ApplicationData], ['own', F.UserProfile], ['common', F.CommonProgramFiles], ['common', F.CommonProgramFilesX86],
        ['program', F.ProgramFiles], ['program', F.ProgramFilesX86], ['data', F.CommonApplicationData]
    ].find(([, d]) => low(p).startsWith(low(d) + '\\'))[0],
    R = W.chance(3), w = W.windows(R), P = [], folder = (p) => w.items.some((i) => i.k === 'folder' && low(i.at) === low(p));
  list.forEach(([name, maker, at, icon, more, things], n) => {
    const o = { name, maker, things: [] }, put = (x, shared) => {
      const y = { owner: shared ? 'maker:' + maker : name, ...x }; w.items.push(y); o.things.push(y); return y;
    }, guid = R.guid(), made = w.now - (n + 1) * W.DAY;
    P.push(o);
    o.entry = put(
      {
        k: 'program', where: more.person ? 'person' : 'machine', key: more.msi ? guid : name, name, maker, version: '1.0', at: ex(at), icon: ex(icon),
        remove: more.msi ? `MsiExec.exe /X${guid}` : icon ? `"${ex(icon).replace(/,0$/, '').replace(/[^\\]+$/, 'uninstall.exe')}"` : '', date: '', part: false
      }
    );
    for (const [kind, nm, says, file, by, x = {}] of things) {
      const f = ex(file); if (f && by !== undefined) w.stamps[f] = [by, x.shared || (says && kind !== 'service') ? says || nm : name, says || name];
      if (kind === 'folder') {
        const p = ex(nm), up = p.slice(0, p.lastIndexOf('\\')); if (!folder(p)) put({ k: 'folder', where: where(p), at: p, made }, x.shared);
        if (/\\(Program Files|Program Files \(x86\)|Local|Roaming|ProgramData|Common Files)\\[^\\]+$/.test(up) && !folder(up)) w.items.push(
          { owner: 'maker:' + maker, k: 'folder', where: where(p), at: up, made }
        );
      }
      if (kind === 'run') {
        const p = put({ k: 'proc', pid: (w.pid += 8), up: w.shell.pid, since: w.now - 9e6, name: nm, exe: x.hidden ? '' : f, cmd: x.hidden ? '' : `"${f}" ${ex(x.args || '')}` });
        if (x.port) put({ k: 'port', proto: 'tcp', addr: '0.0.0.0', port: x.port, pid: p.pid });
      }
      if (kind === 'service' || kind === 'driver') put(
        {
          k: 'service', name: nm, shown: says, type: kind === 'driver' ? 1 : 16, start: x.start ?? (kind === 'driver' ? 1 : 2),
          image: kind === 'driver' ? f.replace('C:\\Windows', '\\SystemRoot') : `"${f}"`, pid: 0, state: kind === 'driver' ? 'Running' : 'Stopped', needs: '', oem: kind === 'driver', file: f
        },
        x.shared
      );
      if (kind === 'task') put({ k: 'task', path: nm, state: 3, enabled: true, next: w.now + W.DAY, ran: 0, triggers: ['CalendarTrigger'], exec: [`"${f}"`, '/x'], file: f }, x.shared);
      if (kind === 'start') put({ k: 'start', where: nm.endsWith('.lnk') ? 'person|Folder' : 'person|Run', name: nm, command: `"${f}" --start`, on: true, file: f });
      if (kind === 'path') put({ k: 'path', who: 'machine', text: ex(nm) });
    }
  }); return { w, P };
}
module.exports = { LIST, computer };
