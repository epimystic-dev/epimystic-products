/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * What was asked on the command line, or through CEASE.bat. What is not understood stops everything: a slip must not become another question.
 *
 * CEASE.bat never puts a name on a command line, where a sign such as & would end the line and run what stands behind it. It hands its words over one by
 * one, in variables. A folder that is dropped on it comes without quotation marks, and Windows may have cut its name before CEASE.bat even begins. The whole
 * line, which CEASE.bat hands over too, still has it.
 */
const fs = require('fs'), path = require('path');
/* how many words may stand behind each. A name of several words needs no quotation marks where only one name is meant */
const VERBS = { over: Infinity, record: Infinity, picture: Infinity, between: 2, list: 0 }, HELP = 'node cease.js --help tells what there is.', HOME = 8802;
const no = (text) => { throw new Error(text); }, bare = (s) => s.replace(/[\s,;="]+/g, ' ').trim().toLowerCase();

function given(argv, env) {
  if (env.CEASE_WORDS === undefined) return argv;
  const l = Array.from({ length: Number(env.CEASE_WORDS) || 0 }, (_, i) => env['CEASE_WORD_' + (i + 1)] ?? ''),
    line = (/cease\.bat +(\S.*?)\s*$/is.exec(env.CEASE_LINE || '') || [])[1] || '';
  if (path.isAbsolute(line) && fs.existsSync(line)) return [line];
  if (/[&|<>^]/.test(line) && bare(line) !== bare(l.join(' '))) no('This line was cut at a sign such as &, and nothing was done. Write it with node instead: node cease.js over "the name"');
  return l;
}
/* { what, verb, rest, flag, port }, or an error that says what was not understood */
function understand(argv, env = {}) {
  const l = given(argv, env), words = [], flag = {}; let port = HOME;
  for (let i = 0; i < l.length; i++) {
    const a = l[i], p = /^--port(?:=(.*))?$/s.exec(a); if (a === '--') { words.push(...l.slice(i + 1)); break; }
    if (p) { const v = p[1] ?? l[++i] ?? ''; if (!/^\d{1,5}$/.test(v) || +v > 65535) no('--port needs a number up to 65535 after it.'); port = +v; flag.port = true; }
    else if (/^(--?h(elp)?|\/\?)$/i.test(a) || (!words.length && /^help$/i.test(a))) return { what: '', verb: false, rest: [], flag: { help: true }, port };
    else if (['--quiet', '--all', '--word'].includes(a)) flag[a.slice(2)] = true; else if (a.startsWith('-')) no(`I do not know ${a}. ${HELP}`);
    /* a backslash before the last quotation mark makes the mark a part of the name */
    else words.push(a.replace(/"$/, ''));
  }
  const [what = '', ...rest] = words, verb = Object.hasOwn(VERBS, what), most = verb ? VERBS[what] : 0;
  if (!verb && what && !fs.existsSync(what)) no(/[\\/:]/.test(what) ? `There is no such folder: ${what}` : `I do not know "${what}". ${HELP}`);
  if (flag.all && what !== 'between') no('--all belongs to between.'); if (flag.word && what !== 'over' && what !== 'record') no('--word belongs to over and to record.');
  if (verb && (flag.port || flag.quiet)) no(`${flag.port ? '--port' : '--quiet'} belongs to the page, and not to ${what}.`);
  if (rest.length > most) no(`I do not understand "${rest[most]}". A name with a space in it needs quotation marks.`);
  if ((what === 'over' || what === 'record') && !rest.join(' ').trim()) no('Write what should be over: a program, a word, a folder or a port.');
  return { what, verb, rest, flag, port };
}
module.exports = { understand, VERBS };
