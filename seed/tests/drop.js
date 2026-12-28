/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/* Files dropped on the two .bat files, as Windows does it: a name without a space comes without quote marks. Nothing in a name
 * may be run as a command, and the right file has to be taken.                                    node seed/tests/drop.js */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
if (process.platform !== 'win32') { console.log('Only Windows has .bat files. Nothing to try here.'); process.exit(0); }
const HERE = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-drop-')), text = 'The garden path leads to the bench by the river. '.repeat(40), bad = [];
const RUN = /Microsoft Windows|^CUT\s*$|is not recognized/im;   // what Windows says when it runs a piece of one of these names
let good = 0; const ok = (c, what) => { if (c) good++; else bad.push(what); };
const drop = (bat, files) => { const r = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', `""${path.join(HERE, bat)}" ${files.map((f) => (f.includes(' ') ? `"${f}"` : f)).join(' ')}"`], { windowsVerbatimArguments: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd: dir, timeout: 60000 }); return r.stdout + r.stderr; };
try {
  for (const name of ['plain.txt', 'two words.txt', 'a&ver&b.txt', 'a & ver & b.txt', 'x&echo.CUT&.txt', 'one,two;three=four.txt', 'up^down.txt', 'a%OS%b.txt', 'wow!such!.txt', 'पत्र.txt', '(1).txt', "it's.txt"]) {
    const file = path.join(dir, name); fs.writeFileSync(file, text); const said = drop('CONDENSE.bat', [file]);
    ok(fs.existsSync(file + '.seed'), `${name}: no seed was made. ${said.trim().slice(0, 200)}`); ok(!RUN.test(said), `${name}: a piece of the name was run`);
    if (!fs.existsSync(file + '.seed')) continue; fs.renameSync(file, file + '.kept'); const back = drop('UNFOLD.bat', [file + '.seed']);
    ok(fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text, `${name}: it did not come back. ${back.trim().slice(0, 200)}`); ok(!RUN.test(back), `${name}: a piece of the name was run while unfolding`);
  }
  ok(/Drag a file onto CONDENSE\.bat/.test(drop('CONDENSE.bat', [])) && /Drag a \.seed file onto UNFOLD\.bat/.test(drop('UNFOLD.bat', [])), 'without a file it says what to do');
  const two = [path.join(dir, 'first one.txt'), path.join(dir, 'second.txt')]; for (const f of two) fs.writeFileSync(f, text); const said = drop('CONDENSE.bat', two); ok(/One file at a time/.test(said) && fs.existsSync(two[0] + '.seed') && !fs.existsSync(two[1] + '.seed'), 'two at once: the first is taken, and it says so');
} finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
console.log(bad.length ? `${bad.length} FAILED\n${bad.join('\n')}` : `${good} checks with dropped files, all held`); process.exit(bad.length ? 1 : 0);
