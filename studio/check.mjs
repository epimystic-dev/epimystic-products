/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Runs everything the products have to pass and says in one table how it went.
 *
 *   node studio/check.mjs                 all products, one program after the other
 *   node studio/check.mjs kin womb       only these
 *   node studio/check.mjs --quick         only the house rules
 *
 * For each product: every file tests/*.js, *.mjs and *.py that is a test of its own (one of its first five lines may say "part of", then it
 * is a helper or a measurement and left out), and the house rules. What was said in the last full run is written to studio/checked/.
 */
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), args = process.argv.slice(2), quick = args.includes('--quick'), only = args.filter((a) => !a.startsWith('--')), names = only.length ? only : fs.readdirSync(ROOT).filter((n) => fs.existsSync(path.join(ROOT, n, 'tests'))), OUT = path.join(HERE, 'checked'); fs.mkdirSync(OUT, { recursive: true });
/* measurements and helpers are run by hand; the README of each product tells how */
/* Seed and Vessel were made before the workshop and have no page of its kind. These are the tests that say whether they hold */
const PLAIN = { seed: ['drop.js', 'roundtrip.js', 'changed.js'], vessel: ['test_formation.py', 'measure.py', 'attack_mode.js'] };
const NOT = { kin: ['measure.mjs'], mend: ['measure.mjs', 'disk.js'], novel: ['measure.mjs', 'samples.js'], innate: ['words.py'] }, WITH = { 'womb/test.js': [['whole'], ['cut']] };
const run = (cmd, a, ms) => new Promise((ok) => { const t = Date.now(), c = spawn(cmd, a, { cwd: ROOT, windowsHide: true }); let said = ''; const late = setTimeout(() => { said += '\nended after ' + ms / 1000 + ' seconds'; c.kill(); }, ms); c.stdout.on('data', (d) => { said += d; }); c.stderr.on('data', (d) => { said += d; }); c.on('error', (e) => { said += e.message; }); c.on('close', (code) => { clearTimeout(late); ok({ good: code === 0, said: said.trim(), s: Math.round((Date.now() - t) / 1000) }); }); });
let failed = 0;
for (const name of names) {
  const dir = path.join(ROOT, name, 'tests'), jobs = [];
  if (!quick) for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) { if (!/\.(js|mjs|py)$/.test(f) || (NOT[name] || []).includes(f) || (PLAIN[name] && !PLAIN[name].includes(f)) || /part of/.test(fs.readFileSync(path.join(dir, f), 'utf8').split('\n').slice(0, 5).join(' '))) continue; for (const extra of WITH[name + '/' + f] || [[]]) jobs.push([f + (extra.length ? ' ' + extra.join(' ') : ''), f.endsWith('.py') ? (process.platform === 'win32' ? 'python' : 'python3') : process.execPath, [...(f.endsWith('.py') ? ['-B'] : []), path.join(dir, f), ...extra]]); }
  if (!PLAIN[name]) jobs.push(['house rules', process.execPath, [path.join(HERE, 'house.mjs'), name]]);
  const log = [];
  for (const [what, cmd, a] of jobs) { const r = await run(cmd, a, 600000), last = r.said.split('\n').filter(Boolean); if (!r.good) failed++; log.push(`${r.good ? 'held  ' : 'FAILED'}  ${what}  (${r.s} s)\n${r.said}\n`); console.log(`${r.good ? 'held  ' : 'FAILED'} ${name.padEnd(8)} ${what.padEnd(22)} ${String(r.s).padStart(4)} s  ${r.good ? (last.at(-1) || '').slice(0, 150) : '\n      ' + last.slice(-12).join('\n      ')}`); }
  if (!quick) fs.writeFileSync(path.join(OUT, name + '.txt'), log.join('\n'));
}
console.log(failed ? `${failed} FAILED` : 'Everything held.'); process.exit(failed ? 1 : 0);
