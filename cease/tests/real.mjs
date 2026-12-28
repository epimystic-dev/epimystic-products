/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*                                                                         part of no quick check: it is run by hand, because it looks at the real computer
 * The real computer: is what Cease sees there what Windows says in other ways?
 *
 *   node tests/real.mjs            one look, held against tasklist, sc query, schtasks and netstat; and a small helper of its own that lives and ends
 *   node tests/real.mjs time 5     takes five looks one after the other and keeps the times in results\look.json. No name of anything is kept
 *
 * It only reads. The one thing it starts and ends is its own helper: a few lines that listen on a port of this computer.
 * Nothing is entered into Windows, and nothing that was running is touched. All files lie in a temporary folder and are removed again.
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), L = require('../lib/look.js'), C = require('../lib/cease.js'), HERE = path.dirname(fileURLToPath(import.meta.url)), HOME = path.join(HERE, '..'),
  top = fs.mkdtempSync(path.join(os.tmpdir(), 'cease-real-')), begun = Date.now();
let good = 0; const bad = [], ok = (c, what) => { if (c) good++; else bad.push(what); }, said = [];
if (process.platform !== 'win32') { console.log('This test needs Windows.'); process.exit(0); }
const run = (f, a) => { const r = spawnSync(f, a, { encoding: 'utf8', maxBuffer: 6e7, windowsHide: true, timeout: 240000 }); return r.stdout || ''; },
  csv = (t) => t.split(/\r?\n/).filter(Boolean).map((l) => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'))),
  store = { v: {}, read() { return this.v; }, write(v) { this.v = v; } }, load = () => {
  const a = os.cpus().map((c) => c.times), idle = (t) => t.idle, all = (t) => t.user + t.nice + t.sys + t.idle + t.irq; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  const b = os.cpus().map((c) => c.times); return Math.round(100 * (1 - b.reduce((s, t, i) => s + idle(t) - idle(a[i]), 0) / b.reduce((s, t, i) => s + all(t) - all(a[i]), 0)));
};

if (process.argv[2] === 'time') {
  const n = +process.argv[3] || 5, looks = [];
  for (let i = 0; i < n; i++) {
    const busy = load(), raw = await L.gather({ store }), t = process.hrtime.bigint(), p = L.shape(raw), silent = Object.entries(p.sources).filter(([, s]) => s.no).map(([k]) => k);
    looks.push({ seconds: +(raw.took / 1000).toFixed(1), shaping: Math.round(Number(process.hrtime.bigint() - t) / 1e6), busy, silent }); void p; console.log(JSON.stringify(looks.at(-1)));
  }
  const f = path.join(HOME, 'results', 'look.json'), s = looks.map((l) => l.seconds).sort((a, b) => a - b); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(
    f,
    JSON.stringify(
      {
        made: new Date().toISOString().slice(0, 10), looks, best: s[0], middle: s[s.length >> 1], first: looks[0].seconds,
        note: 'seconds for one whole look; busy: how much of the processors other programs used in the second before it. The first look also asks each program file for its maker, the later ones know it.'
      },
      null, 1
    )
  );
  fs.rmSync(top, { recursive: true, force: true }); console.log(`best ${s[0]} s, middle ${s[s.length >> 1]} s, first ${looks[0].seconds} s`); process.exit(0);
}

/* the other ways: each is asked before and after the look, and only what stands in both has to be in it */
const states = () => new Map(
  ['service', 'driver'].flatMap(
    (k) => run('sc.exe', ['query', 'type=', k, 'state=', 'all']).split(/SERVICE_NAME: /).slice(1).map(
      (t) => [t.split(/\r?\n/)[0].trim().toLowerCase(), (/STATE\s+:\s+(\d)/.exec(t) || [])[1]]
    )
  )
),
  others = () => ({
  tasks: new Map(csv(run('tasklist.exe', ['/fo', 'csv', '/nh'])).map((r) => [r[1] + '|' + r[0].toLowerCase(), 1])),
  services: states(),
  planned: new Set(csv(run('schtasks.exe', ['/query', '/fo', 'csv', '/nh'])).map((r) => r[0].toLowerCase()).filter((n) => n.startsWith('\\'))),
  ports: new Set(
    run('netstat.exe', ['-ano']).split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter(
      (c) => (c[0] === 'TCP' && /^(0\.0\.0\.0|\[::\]):0$/.test(c[2])) || c[0] === 'UDP'
    ).map((c) => `${c[0].toLowerCase()}|${+c[1].slice(c[1].lastIndexOf(':') + 1)}|${c.at(-1)}`)
  ),
});
try {
  const a = others(), raw = await L.gather({ store }), z = others(), p = L.shape(raw), silent = Object.entries(p.sources).filter(([, s]) => s.no);
  ok(!silent.length, 'not every source could be read: ' + silent.map(([k, s]) => `${k}: ${s.no}`).join('; '));
  const runs = p.things.filter((t) => t.k === 'run'), seen = new Set(runs.flatMap((t) => t.pids.map((q) => q + '|' + t.name.toLowerCase()))),
    both = [...a.tasks.keys()].filter((k) => z.tasks.has(k) && !k.startsWith('0|')), miss = both.filter((k) => !seen.has(k));
  ok(!miss.length, `running programs that tasklist shows before and after, but Cease does not: ${miss.length} of ${both.length}`);
  const extra = [...seen].filter((k) => !a.tasks.has(k) && !z.tasks.has(k)).length;
  said.push(`running programs: ${both.length} stand in tasklist before and after the look, ${both.length - miss.length} of them in the picture (it holds ${seen.size}; ${extra} lived only in between)`);
  const listed = (q) => new Map(q.things.filter((t) => t.k === 'service' || t.k === 'driver').map((t) => [t.name.toLowerCase(), t])),
    differs = (from, to, m) => [...from].filter(([n, s]) => to.get(n) === s && m.has(n) && (s === '1') === !!m.get(n).on).map(([n]) => n), sv = listed(p),
    S = [...a.services].filter(([n, s]) => z.services.get(n) === s), lost = S.filter(([n]) => !sv.has(n));
  let other = differs(a.services, z.services, sv);
  /* A service may run for a moment just while Cease looks. So whoever stands in another state is looked at once more, with less time between; only what is wrong again is wrong. */
  if (other.length) {
    const from = states(), again = listed(L.shape(await L.gather({ store }))), to = states(), wrong = differs(from, to, again);
    said.push(`(${other.length} services had another state only while Cease looked)`); other = other.filter((n) => wrong.includes(n));
  }
  ok(S.length > 100 && !lost.length && !other.length, `services and drivers: ${lost.length} of ${S.length} missing, ${other.length} in another state`);
  said.push(`services and drivers: ${S.length} did not change their state between two askings of sc query, ${S.length - lost.length - other.length} of them stand in the picture with the same state`);
  const T = new Set(p.things.filter((t) => t.k === 'task').map((t) => t.name.toLowerCase())), P = [...a.planned].filter((n) => z.planned.has(n)), gone = P.filter((n) => !T.has(n));
  ok(P.length > 5 && !gone.length, `planned tasks: ${gone.length} of ${P.length} missing`);
  said.push(`planned tasks: ${P.length} in schtasks, ${P.length - gone.length} of them in the picture, which holds ${T.size}`);
  const O = new Set(p.things.filter((t) => t.k === 'port').flatMap((t) => t.ports.flatMap((n) => t.pids.map((q) => `${t.proto}|${n}|${q}`)))), door = (x) => x.slice(0, x.lastIndexOf('|')),
    doors = new Set([...O].map(door)), Q = [...a.ports].filter((n) => z.ports.has(n)), shared = Q.filter((n) => !O.has(n) && n.startsWith('udp') && doors.has(door(n))),
    shut = Q.filter((n) => !O.has(n) && !shared.includes(n));
  ok(Q.length > 3 && !shut.length, `open ports: ${shut.length} of ${Q.length} missing`);
  said.push(`open ports: ${Q.length} in netstat before and after, ${Q.length - shut.length} of them in the picture${shared.length ? ` (${shared.length} times several programs share one UDP port, and Windows names only one of them)` : ''}`);
  const n = (s) => [...s].sort().join();
  ok(Math.abs(a.planned.size - z.planned.size) < 4 && [...a.services.keys()].filter((k) => !z.services.has(k)).length < 4, 'something is entered in Windows that was not there before');
  void n; const text = JSON.stringify(p);
  ok(text.length > 1e5 && !/-token|password=|secret=|apikey/i.test(text.replace(/"(id|at|name|says|product|uses)":/g, '')), 'a secret from a command line');

  /* a planned task that has never run bears a date of 1999 in Windows; and a picture knows its computer */
  ok(!p.things.some((t) => t.k === 'task' && t.ran && t.ran < Date.UTC(2001, 0, 1)) && /^[0-9a-f]{12}$/.test(p.home), 'the date of what has never run, or the mark of the computer');
  /* Asked about each program that is installed here: does any answer show how to end a part of Windows, or its virus scanner? Counted, and nothing is named. */
  {
    const things = new Map(p.things.map((t) => [C.key(t), t])), own = (t) => !!t && t.k !== 'folder' && t.k !== 'program' && /^[a-z]:\\(windows|programdata\\microsoft\\windows defender)\\/i.test(t.at || '') && /^microsoft/i.test(t.maker || '') && !(t.uses || []).some((u) => /^[a-z]:\\(?!windows\\)/i.test(u)), l = p.things.filter((t) => t.k === 'program' && !t.part); let n = 0;
    for (const t of l) { const a = C.over(C.scopeOf({ program: t.id }, [p]), p, []); for (const x of ['runs', 'again', 'perhaps', 'stays', 'lies'].flatMap((k) => a[k])) if (own(things.get(x.key)) && (x.ways.command || x.ways.where)) n++; }
    ok(!n, `${n} times an answer about a program shows how to end a part of Windows`); said.push(`asked about each of the ${l.length} programs in the list: no answer shows how to end a part of Windows or its virus scanner`);
  }
  /* what is shown to see a thing without Cease shows it: one of each kind, and each of these commands only reads */
  {
    const kinds = new Map(); for (const t of p.things) { const k = t.k + (t.how || '') + (t.store ? 's' : '') + (t.k === 'program' ? t.id.split('|')[0] : ''); if (!kinds.has(k) && C.ways(t).see) kinds.set(k, t); }
    const dumb = [...kinds].filter(([, t]) => { const r = spawnSync(L.SYSTEM + 'cmd.exe', ['/d', '/s', '/c', `"${C.ways(t).see}"`], { encoding: 'utf8', windowsVerbatimArguments: true, windowsHide: true, timeout: 60000 }); return r.status !== 0 || /^INFO:/.test(r.stdout); }).map(([k]) => k);
    ok(kinds.size > 8 && !dumb.length, 'a command that shows nothing: ' + dumb); said.push(`${kinds.size} kinds of things, each seen again with the command that is shown for it`);
  }

  /* Is the script that looks really only reading? PowerShell's own reader of scripts takes it apart: every command, every method, every assignment to something outside. */
  const parts = run(
    'powershell.exe',
    [
      '-NoProfile', '-NonInteractive', '-Command',
      `$e=$null;$t=$null;$a=[Management.Automation.Language.Parser]::ParseFile('${path.join(HOME, 'lib', 'look.ps1').replace(/'/g, "''")}',[ref]$t,[ref]$e);"E $($e.Count)";$a.FindAll({param($n)$n -is [Management.Automation.Language.CommandAst]},$true)|%{"C $($_.GetCommandName())"};$a.FindAll({param($n)$n -is [Management.Automation.Language.InvokeMemberExpressionAst]},$true)|%{"M $($_.Member.Extent.Text) $($_.Arguments.Count)"};$a.FindAll({param($n)$n -is [Management.Automation.Language.AssignmentStatementAst] -and $n.Left -is [Management.Automation.Language.MemberExpressionAst]},$true)|%{"A $($_.Left.Extent.Text)"};$a.FindAll({param($n)$n -is [Management.Automation.Language.FileRedirectionAst]},$true)|%{"R $($_.Extent.Text)"}`
    ]
  ).split(/\r?\n/).filter(Boolean),
    of = (k) => [...new Set(parts.filter((l) => l.startsWith(k + ' ')).map((l) => l.slice(2)))];
  const READS = new Set(['Add-Type', 'New-Object', 'Get-CimInstance', 'When', 'Place', 'Source', '']),
    CALLS = new Set(
      'Serialize DeserializeObject OpenStandardOutput GetBytes Write Flush GetFolderPath GetCurrent IsInRole Add OpenSubKey GetSubKeyNames GetValueNames GetValue Close GetDevices Connect Enqueue Dequeue GetFolder GetFolders GetTasks Exists GetFiles GetFileName CreateShortcut Split Trim GetPathRoot GetDirectories ReadLine GetVersionInfo StartNew ToUniversalTime new'.split(' ')
    ),
    odd = [...of('C').filter((c) => !READS.has(c)), ...of('M').map((m) => m.split(' ')[0]).filter((m) => !CALLS.has(m)), ...of('A').filter((x) => x !== '$json.MaxJsonLength'), ...of('R')];
  ok(parts[0] === 'E 0' && of('C').length > 3 && of('M').length > 20, 'the script could not be taken apart: ' + parts.slice(0, 3));
  ok(!odd.length, 'the script does something else than reading: ' + odd.join(', ')); ok(!of('M').some((m) => /^OpenSubKey [2-9]/.test(m)), 'a part of the registry is opened for writing');
  said.push(`the script that looks uses ${of('C').filter(Boolean).length} commands and ${new Set(of('M').map((m) => m.split(' ')[0])).size} methods, all of them reading ones`);

  /* the size of a folder, against robocopy, which only lists */
  const big = path.join(process.env.ProgramFiles, 'Common Files'), m = await L.measure(big, Date.now() + 60000),
    r = (
      /^\s*Bytes\s*:\s*(\d+)/m.exec(run('robocopy.exe', [big, path.join(top, 'nowhere'), '/L', '/S', '/BYTES', '/NJH', '/NFL', '/NDL', '/NC', '/NS', '/NP', '/XJ', '/R:0', '/W:0'])) || []
    )[1];
  ok(r === undefined || m.closed || Math.abs(m.size - r) < 1e6, `the size of a folder: ${m.size}, robocopy says ${r}`); ok(!fs.existsSync(path.join(top, 'nowhere')), 'nothing was copied');
  if (r) said.push(`the size of a real folder is the same as robocopy lists it${Math.abs(m.size - r) ? ', nearly' : ', to the byte'}`);

  /* a helper of our own: it listens, it is seen; it ends, and the answer is another one */
  const lair = path.join(top, 'Quiet Lantern'), script = path.join(lair, 'lantern.js'); fs.mkdirSync(lair);
  fs.writeFileSync(script, "require('net').createServer().listen(0, '127.0.0.1', function () { console.log(this.address().port); });");
  const env = { ...process.env, CEASE_DATA: path.join(top, 'data') }, ask = () => {
    const q = spawnSync(process.execPath, [path.join(HOME, 'cease.js'), 'over', lair], { env, encoding: 'utf8', timeout: 400000 }); return [q.status, q.stdout + q.stderr];
  }, helper = spawn(process.execPath, [script, '--password=hunter2'], { stdio: ['ignore', 'pipe', 'ignore'] }),
    port = +(await new Promise((r) => helper.stdout.on('data', (d) => r(String(d).trim())))), ended = new Promise((r) => helper.on('exit', r));
  try {
    const [s, t] = ask();
    ok(
      s === 1 && /^Not ended\./m.test(t) && t.includes('node.exe, lantern.js') && t.includes(`TCP port ${port}`) && t.includes(`PID eq ${helper.pid}`) && !t.includes('hunter2'),
      'the helper is seen, with its port: ' + t.slice(0, 900)
    );
  } finally { helper.kill(); await ended; }
  const [s2, t2] = ask();
  ok(s2 === 0 && /^Ended\./m.test(t2) && /Has ended\s+[\s\S]*lantern\.js/.test(t2) && !t2.includes('Still alive'), 'after it has ended, the answer is another one: ' + t2.slice(0, 900));
  const kept = fs.readdirSync(path.join(top, 'data', 'pictures')).map((f) => fs.readFileSync(path.join(top, 'data', 'pictures', f), 'utf8')).join('');
  ok(!kept.includes('hunter2') && kept.includes('lantern.js'), 'its password is in no picture');
  said.push('a helper of our own that listened on a port was seen with its number and its port ("Not ended"); after it had ended: "Ended"');
} catch (e) { bad.push(e.stack); } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
/* kept is only that nothing was missing, and nothing about this computer */
if (!bad.length) fs.writeFileSync(
  path.join(HOME, 'results', 'real.json'),
  JSON.stringify({ made: new Date().toISOString().slice(0, 10), checks: good, missing: 0, heldAgainst: ['tasklist', 'sc query', 'schtasks /query', 'netstat -ano'] }, null, 1)
);
for (const s of said) console.log(s);
console.log(bad.length ? `${bad.length} FAILED:\n   ${bad.join('\n   ')}` : `${good} checks, all held, in ${Math.round((Date.now() - begun) / 1000)} seconds`);
process.exit(bad.length ? 1 : 0);
