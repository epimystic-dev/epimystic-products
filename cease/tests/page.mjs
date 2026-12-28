/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * The page, used as a person would use it, with a made-up computer in the place of the real one (stand.js).
 *
 *   node tests/page.mjs [folder for pictures]
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import net from 'node:net'; import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open } from '../../studio/browser.mjs';
const out = process.argv[2], HERE = path.dirname(fileURLToPath(import.meta.url)), top = fs.mkdtempSync(path.join(os.tmpdir(), 'cease-page-')),
  env = { ...process.env, CEASE_DATA: path.join(top, 'data'), CEASE_MADE_UP: path.join(HERE, 'stand.js'), CEASE_STAND: path.join(top, 'deeds.txt') }, begun = Date.now();
let good = 0; const bad = [], ok = (c, what) => { if (c) good++; else bad.push(what); }, deeds = [];
const do_ = (...d) => { deeds.push(...d); fs.writeFileSync(env.CEASE_STAND, deeds.join('\n')); };
if (out) fs.mkdirSync(out, { recursive: true }); do_();
const start = (more = {}, given = []) => new Promise((ok_, no) => {
  const c = spawn(process.execPath, [path.join(HERE, '..', 'cease.js'), '--port', '0', '--quiet', ...given], { env: { ...env, ...more }, stdio: ['ignore', 'pipe', 'inherit'] });
  c.ended = new Promise((r) => c.on('exit', (code) => r(code))); c.stdout.on('data', (d) => { const x = /(http:\/\/127\.0\.0\.1:(\d+)\/\?\S+)/.exec(d); if (x) ok_([c, +x[2], x[1]]); });
  c.on('exit', () => no(new Error('it did not start')));
}), listens = (port) => new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const dropped = path.join(top, 'Old Trial'); fs.mkdirSync(dropped);
const [child, port, address] = await start({}, [dropped]), b = await open(); let second = null, third = null;
try {
  /* nobody else may ask, and the page is only for the one who has the whole address */
  const call = (host, token, url = '/api/state', headers = {}, method = 'POST', body = method === 'GET' ? undefined : '{}') => new Promise((r) => {
    const q = http.request({ agent: false, host: '127.0.0.1', port, method, path: url, headers: { host, ...(token ? { 'x-cease': token } : {}), ...headers } }, (x) => { x.resume(); r(x.statusCode); });
    q.on('error', () => r(0)); q.end(body);
  }), home = '127.0.0.1:' + port, key = address.slice(address.indexOf('?')), show = (k, headers = {}, host = home) => call(host, '', '/' + k, headers, 'GET');
  ok(
    (await show('')) === 403 && (await show('?')) === 403 && (await show('?x')) === 403 && (await show(key + 'x')) === 403 && (await show(key)) === 200,
    'the page only for the one who has the address'
  );
  ok(
    (await show(key, {}, 'evil.example')) === 403 && (await show(key, { 'sec-fetch-site': 'same-site' })) === 403 && (await show(key, { origin: 'https://evil.example' })) === 403,
    'and not for another page that has it'
  );
  ok((await call('127.0.0.1:' + port)) === 403 && (await call('evil.example', 'x')) === 403 && (await call('127.0.0.1:' + port, 'x'.repeat(24))) === 403, 'only its own page may ask');
  ok(
    (await show(key, { 'sec-fetch-site': 'cross-site' })) === 403 && (await call(home, '', '/data/makers.json', {}, 'GET')) === 404,
    'and no other page may show it, and no file is given'
  );

  const p = await b.page(address, { width: 1300, height: 1000 }), text = (id) => p.run((id) => document.getElementById(id).innerText, id),
    click = (id) => p.run((id) => document.getElementById(id).click(), id),
    rest = async (q = p) => { await q.wait(150); await q.until(() => !document.body.classList.contains('works'), 60000); await q.wait(120); },
    shot = async (n, whole) => { if (out) await p.shot(path.join(out, n + '.png'), whole); }, again = async () => { await click('again'); await rest(); },
    body = (q = p) => q.run(() => document.documentElement.scrollWidth - innerWidth), press = (sel, word) => p.run((s, w) => {
    const e = [...document.querySelectorAll(s)].find((x) => x.textContent.includes(w)); if (!e) return false; e.click(); return true;
  }, sel, word);
  const token = await p.run(() => document.querySelector('meta[name=cease]').content), api = (what, x = {}) => p.run(async (w, t, x) => {
    const r = await fetch('/api/' + w, { method: 'POST', headers: { 'x-cease': t }, body: JSON.stringify(x) }); return [r.status, await r.json()];
  }, what, token, x);
  ok(token.length === 24, 'the page has its token');
  /* a request that is empty, broken off or no question does nothing, and ends nothing */
  {
    const pictures = () => { try { return fs.readdirSync(path.join(env.CEASE_DATA, 'pictures')).length; } catch { return 0; } }, before = pictures(), said = [];
    for (const x of ['', ' ', '{', '[]', 'null', '"picture"', '7']) for (
      const w of ['picture', 'programs', 'ask', 'again', 'forget', 'keep', 'example', 'end']
    ) said.push(await call(home, token, '/api/' + w, {}, 'POST', x));
    ok(said.every((s) => s === 400), 'an empty request: ' + [...new Set(said)]);
    for (const w of ['picture', 'end', 'state', 'stay']) for (const text of ['', '{"name":"half']) await new Promise((r) => {
      const s = net.connect(port, '127.0.0.1', () => {
        s.write(`POST /api/${w} HTTP/1.1\r\nHost: ${home}\r\nX-Cease: ${token}\r\nContent-Length: 500\r\n\r\n${text}`); setTimeout(() => { s.destroy(); r(); }, 60);
      });
      s.on('error', r);
    });
    await new Promise((r) => {
      const s = net.connect(port, '127.0.0.1', () => { s.write('\u0000\u0001 nonsense\r\n\r\n'); setTimeout(() => { s.destroy(); r(); }, 60); }); s.on('error', r);
    });
    ok(
      pictures() === before && child.exitCode === null && (await call(home, token)) === 200 && (await call(home, token, '/api/state', { origin: 'https://evil.example' })) === 403,
      'a request that is broken off does nothing, and Cease goes on'
    );
  }
  /* a folder that was dropped on CEASE.bat stands in the field, once */
  ok(
    (await p.until(() => document.getElementById('what').value)) === dropped && (await api('first'))[1].first === '',
    'the dropped folder: ' + (await p.run(() => document.getElementById('what').value))
  );
  await p.run(() => { document.getElementById('what').value = ''; }); await shot('begin');

  /* what it cannot do is longer than the window, and its only button stands at the end. It opens at its beginning all the same */
  const begins = async (s) => { await s.run(() => document.getElementById('openlimits').click()); await s.wait(150); return s.run(() => { const d = document.getElementById('limits'); return d.open && d.scrollTop === 0 && d.scrollHeight > d.clientHeight; }); };
  /* opened as a file, without the program */
  {
    const f = await b.page('cease/cease.html', { width: 900, height: 800 }); await f.wait(300); ok(
      (await f.run(() => document.getElementById('empty').innerText)).includes('double click CEASE.bat') && !f.faults.length, 'the page alone says what to do: ' + f.faults.join('; ')
    ); ok(await begins(f), 'what it cannot do opens at its beginning, in the page alone'); await f.close();
  }

  /* before and after */
  await click('doask'); ok((await text('asknote')).startsWith('Write what should be over'), 'an empty question'); await click('picture'); await rest();
  ok((await text('pictures')).includes('28 things'), 'the first picture: ' + await text('pictures'));
  ok(
    (await text('wline')).startsWith('1 program and no services run, no ports are open, and 1 thing starts') && (await text('wkinds')).includes('Installed programs'),
    'it can be looked at as a whole: ' + await text('wline')
  );
  await press('#wkinds .fold', 'Installed programs');
  ok((await text('wkinds')).includes('Orchid Notes 3.1.4') && !(await text('wkinds')).includes('csrss'), 'by kind, without the parts of Windows');
  await p.run(() => { document.getElementById('wall').click(); const f = document.getElementById('wfilter'); f.value = 'csrss'; f.dispatchEvent(new Event('input')); });
  ok((await text('wkinds')).includes('csrss.exe'), 'and with them'); await shot('whole', true); do_('install'); await click('picture'); await rest();
  ok(
    !(
      await p.run(() => document.getElementById('between').hidden)
    ) && (await text('count')) === '13 things came or changed.' && (await text('groups')).includes('Lumen Sync') && (await text('groups')).includes('48213'),
    'what came with it: ' + await text('count')
  );
  await shot('between', true);
  await press('.group button', 'Is it over?'); await rest();
  ok((await text('verdict')) === 'Not ended' && (await text('advice')).includes('still installed'), 'a program that is there and runs: ' + await text('verdict'));

  /* it is removed; the question is asked by its name */
  do_('remove'); await p.run(() => { document.getElementById('what').value = 'lumen sync'; }); await click('doask'); await rest();
  ok(
    (await text('verdict')) === 'Partly ended' && (await text('line')).includes('1 port is open') && (await text('line')).includes('tomorrow at 03:00')
      || (await text('line')).includes('today at 03:00'),
    'partly ended: ' + await text('line')
  );
  ok(
    (
      await p.run(() => document.querySelectorAll('#figure .d.runs').length)
    ) === 3 && (await p.run(() => document.querySelectorAll('#figure .d.rests').length)) === 1 && (await p.run(() => document.querySelectorAll('#figure .tie').length)) === 2,
    'three dots move, one rests, two lines go out from the leading one'
  );
  const at = () => p.run(() => [...document.querySelectorAll('#figure g[role=button]')].map((g) => g.getAttribute('transform'))), one = await at(); await p.wait(400); const two = await at();
  ok(one.filter((x, i) => x !== two[i]).length === 3, 'only what is alive moves');
  ok((await p.run(() => document.querySelector('#parts li b').textContent)) === 'Lumen Sync Helper', 'the leading part comes first');
  await p.run(() => document.querySelector('#figure g[role=button]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))); await p.wait(200);
  ok(
    (await p.run(() => document.querySelector('#parts .more').innerText)).includes('sc.exe stop "LumenHelper"') && (await p.run(() => document.activeElement.className)) === 'head',
    'a dot opens its line by the keyboard'
  );
  await press('#parts .code button', 'Copy'); await p.wait(200);
  ok(/Copied|Marked/.test(await p.run(() => document.querySelector('#parts .code button').textContent)), 'the command can be copied'); await shot('partly', true); await shot('partly-top');
  ok(
    (
      await p.run(() => [...document.querySelectorAll('#parts section')].find((s) => s.textContent.startsWith('Outlives it')).innerText)
    ).includes('used by Halden Draw')
      && !(await p.run(() => [...document.querySelectorAll('#parts section')].find((s) => s.textContent.startsWith('Lies there')).innerText)).includes('Halden'),
    'what others use is no leftover'
  );
  ok((await text('dark')).includes('without administrator rights') && (await text('around')).includes('Halden Draw'), 'what was not seen, and what is not meant');
  {
    const [c, a] = await api('ask', { text: 'port 48213' }),
    [c2, a2] = await api('ask', { text: '65000' }); ok(
      c === 200 && a.name === 'Lumen Sync' || a.name === 'lumen-helper.exe', `by its port: ${c} ${a.name || a.no}`
    ); ok(c2 === 400 && a2.no === 'Nothing listens on port 65000 now.', 'a port that is closed: ' + a2.no);
  }
  ok(
    (await api('open', { folder: 'C:\\Windows' }))[0] === 400 && (await api('open', { place: 'cmd.exe /c calc' }))[0] === 400 && (await api('open', { place: '__proto__' }))[0] === 400,
    'only known places can be opened'
  );
  ok(
    (await api('asked', { id: '../../x' }))[0] === 400 && (await api('forget', { kind: 'picture', id: '..\\..\\x' }))[0] === 400 && (await api('ask', { text: 'C:\\' }))[0] === 400
      && (await api('nothing'))[0] === 404,
    'wrong names and wide folders are refused'
  );

  /* the person ends one thing after the other */
  do_('service|lumenhelper'); await again();
  ok((await text('verdict')) === 'Only resting' && (await text('line')).includes('a pause and not an end') && (await text('line')).includes('03:00'), 'only resting: ' + await text('line'));
  ok(!(await p.run(() => document.querySelectorAll('#figure .d.runs').length)), 'nothing moves any more'); await shot('resting'); do_('task|\\lumen sync\\nightly'); await again();
  await p.wait(2600); ok((await text('verdict')) === 'Ended' && (await text('line')).includes('That is enough'), 'ended: ' + await text('line'));
  ok(
    (await p.run(() => +document.querySelector('#figure .scope').getAttribute('r'))) === 7 && (await p.run(() => document.querySelectorAll('#figure .d.fallen').length)) === 7,
    'seven dots lie on the line, and the circle is a full stop'
  );
  ok((await text('history')).split('\n').filter(Boolean).length === 4, 'every look is remembered: ' + await text('history')); await shot('ended'); await shot('ended-whole', true);

  /* another eye sees more; then it begins anew */
  fs.writeFileSync(env.CEASE_STAND + '.hidden', ''); await again();
  ok(
    (await text('verdict')) === 'Not enough to tell' && (await text('parts')).includes('A second look with other means of Windows still shows it'),
    'a second look is believed more than an end: ' + await text('verdict')
  );
  fs.rmSync(env.CEASE_STAND + '.hidden'); await again(); ok((await text('verdict')) === 'Ended', 'and without it, it has ended'); do_('revive'); await again();
  ok((await text('verdict')) === 'Partly ended' && (await text('line')).includes('has begun anew since then'), 'a new beginning is not the old one: ' + await text('line'));
  do_('service|lumenhelper'); await again(); ok((await text('verdict')) === 'Ended', 'ended again');

  /* the final record */
  await click('torecord'); await p.until(() => !document.getElementById('record').hidden && document.getElementById('rline').textContent, 20000); await p.wait(500);
  ok(
    (await text('rline')).startsWith('Ended.') && (await p.run(() => document.getElementById('rtitle').value)) === 'Lumen Sync'
      && (await p.run(() => document.getElementById('rnot').value)).includes('Halden Draw'),
    'the record of it: ' + await text('rline')
  );
  await p.run(() => { document.getElementById('rby').value = 'Mira'; });
  const stored = (w) => p.until((w) => document.getElementById('rnote').textContent === 'It is kept.' && document.getElementById('records').innerText.includes(w), 20000, w).catch(() => {});
  await click('keep'); await stored('Lumen Sync'); ok((await text('records')).includes('Lumen Sync') && (await text('rnote')) === 'It is kept.', 'it is kept'); await shot('record', true);
  await p.run(() => { window.print = () => { window.printed = true; }; }); await click('print'); await p.until(() => window.printed, 15000); const pdf = path.join(top, 'record.pdf');
  await p.pdf(pdf); const pages = (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  ok((await p.run(() => window.printed)) && pages === 1, `it is printed on one page: ${pages}`); if (out) fs.copyFileSync(pdf, path.join(out, 'record.pdf'));
  await click('byhand'); await p.wait(300); ok((await text('rline')).startsWith('Fill in'), 'an empty record says nothing yet');
  const type = (state, f, v) => p.run(
    (s, f, v) => { const i = document.querySelector(`#rform [data-state=${s}] input[data-f=${f}]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, state, f, v
  ),
    says = async (w) => {
    await p.wait(400); await p.until((w) => document.getElementById('rline').textContent.startsWith(w), 15000, w).catch(() => {}); const t = await text('rline');
    ok(t.startsWith(w), `the record says: ${t}`);
  };
  await p.run(() => { document.getElementById('rtitle').value = 'The choir <img src=x onerror=alert(1)>'; }); await type('ended', 'text', 'the rehearsals'); await says('Ended.');
  await type('rests', 'text', 'the booking of the hall renews itself'); await says('Only resting.'); await type('runs', 'text', 'the bank fee'); await type('runs', 'who', 'the bank');
  await says('Partly ended.'); await type('runs', 'text', ''); await type('rests', 'text', ''); await type('undoing', 'text', 'handing over the scores'); await says('Partly ended.');
  await type('undoing', 'text', ''); await type('unknown', 'text', 'who has the second key'); await says('Not enough to tell.'); await click('keep'); await stored('The choir');
  ok((await text('records')).includes('<img src=x') && !(await p.run(() => document.querySelectorAll('img').length)), 'what a person writes stays text'); await shot('by-hand', true);

  /* the left out things, the list, the word that fits several */
  do_('noise'); await click('picture'); await rest(); ok((await text('left')).includes('left aside'), 'what changes by itself is left aside: ' + await text('left'));
  await press('#left button', 'left aside'); ok((await text('left')).includes('A part of Windows'), 'and can be looked at'); await click('choose'); await rest();
  ok(await p.run(() => document.getElementById('picker').open && document.getElementById('picks').innerText.includes('no longer installed')), 'the list also knows what was installed once');
  await p.run(() => document.getElementById('picker').close()); await p.run(() => { document.getElementById('what').value = 'halden'; document.getElementById('doask').click(); });
  await rest(); ok(await p.run(() => document.getElementById('picker').open && document.querySelectorAll('#picks li').length === 2), 'a word that fits two programs is asked back');
  await press('#picks button', 'Halden Draw'); await rest();
  ok((await text('name')) === 'Halden Draw' && (await text('verdict')) === 'Only resting', 'and then answered: ' + await text('verdict'));

  /* the example does not touch what is kept */
  await p.until(() => document.getElementById('pictures').innerText.includes('asked about Halden Draw'), 20000); await p.wait(300); const kept = await text('pictures');
  await click('example'); await rest();
  ok(
    (await text('verdict')) === 'Partly ended' && (await text('made')).includes('made up')
      && fs.readdirSync(path.join(env.CEASE_DATA, 'asked')).length === (await api('state'))[1].asked.length,
    'the example'
  );
  await press('#parts button.head', 'Lumen Sync Helper'); await press('#parts button', 'Do this in the example'); await p.wait(300); await again();
  ok((await text('verdict')) === 'Only resting', 'things can be ended in the example'); await click('leave');
  await p.until((k) => document.getElementById('pictures').innerText === k, 15000, kept).catch(() => {});
  ok((await text('pictures')) === kept, 'and nothing of it stays: ' + kept + ' / ' + await text('pictures'));
  { const f = p.faults.filter((x) => !/40[034]|Bad Request|Not Found/.test(x)); ok(!f.length, 'faults: ' + f.join('; ')); }
  /* the question still knows its thing when all pictures are gone */
  {
    const s = (await api('state'))[1],
    q = s.asked.find((x) => x.name === 'Lumen Sync'); for (const x of s.pictures) await api('forget', { kind: 'picture', id: x.id }); const [code, a] = await api('again', { id: q.id }); ok(
      code === 200 && a.verdict === 'ended' && a.ended.filter((x) => x.active).length === 7, `without any picture: ${code} ${a.no || a.head}`
    );
  }

  /* a phone, by night, and without motion */
  await p.run(() => document.getElementById('leave').click()); await p.wait(500); await p.run(() => document.querySelector('#pictures button').click()); await rest();
  ok((await text('wline')).includes('Take another picture later'), 'a single picture says what to do next: ' + await text('wline')); await api('picture', { name: 'one more' });
  const q = await b.page(address, { width: 390, height: 844, dark: true, mobile: true, still: true }); await q.wait(500);
  for (
    const [n, f] of [
      ['begin', () => {}], ['answer', () => document.querySelector('#asked button').click()], ['a whole picture', () => document.querySelector('#pictures button').click()],
      ['between', () => document.getElementById('compare').click()], ['by hand', () => document.getElementById('byhand').click()],
      ['a kept record', () => document.querySelector('#records button').click()]
    ]
  ) {
    await q.run(f); await rest(q); await q.wait(200); ok((await body(q)) <= 0, `${n}: no sideways scrolling on a phone`);
    if (out && n !== 'begin') await q.shot(path.join(out, `phone-${n.replace(/ /g, '-')}.png`), true);
  }
  ok(await begins(q), 'what it cannot do opens at its beginning, on a phone'); if (out) await q.shot(path.join(out, 'phone-limits.png'));
  ok(!q.faults.length, 'faults on the phone: ' + q.faults.join('; ')); await q.close();

  /* names that try to break it: 200 letters without a space, signs of HTML, from right to left; 154 things alive; by keyboard; letters twice as large (the computers are in habits.js) */
  {
    const [c, , url] = await start({ CEASE_MADE_UP: path.join(HERE, 'habits.js'), CEASE_STORY: 'long', CEASE_DATA: path.join(top, 'long') }); third = c; const w = await b.page(url, { width: 1300, height: 900 }), done = () => rest(w), focus = () => w.run(() => { const e = document.activeElement; return e.id || e.className || e.tagName; }),
      key = async (k, n) => { const x = { key: k, windowsVirtualKeyCode: n, ...(k === 'Enter' ? { text: '\r' } : {}) }; await w.send('Input.dispatchKeyEvent', { type: 'keyDown', ...x }); await w.send('Input.dispatchKeyEvent', { type: 'keyUp', ...x }); await w.wait(60); }, wide = (p = w) => p.run(() => document.documentElement.scrollWidth - innerWidth);
    await w.run(() => document.getElementById('what').focus()); await w.send('Input.insertText', { text: 'Einsehrlanger' }); await key('Enter', 13); await done();
    ok(await w.run(() => document.getElementById('picker').open && document.getElementById('picktitle').textContent.startsWith('No program is called exactly "Einsehrlanger"') && !document.getElementById('theword').hidden), 'a near name is asked back'); await key('Escape', 27); ok((await focus()) === 'what', 'closed by Escape, the hand is back in the field: ' + await focus());
    await key('Enter', 13); await done(); await w.run(() => document.querySelector('#picks button').click()); await done(); ok((await w.run(() => document.getElementById('verdict').textContent)) === 'Not ended' && (await focus()) === 'name' && (await w.run(() => document.getElementById('name').getAttribute('aria-describedby').split(' ').map((i) => document.getElementById(i).textContent).join(' '))).startsWith('Not ended 62 programs'), 'a reader of the screen hears the answer with the name');
    ok((await wide()) <= 0 && !(await w.run(() => document.querySelectorAll('#parts img, #parts b b').length)), 'a long name makes the page wider, or HTML in a name is carried out'); const all = () => w.run(() => [...document.querySelectorAll('#parts section')][0].querySelectorAll('li').length), few = await all();
    ok(few === 40 && await w.run(() => { const e = [...document.querySelectorAll('#parts button.quiet')].find((x) => x.textContent === 'Show all 154'); if (!e) return false; e.click(); return document.activeElement.className === 'head'; }) && (await all()) === 154, 'of 154 things 40 are shown, and all of them on demand');
    await w.run(() => document.getElementById('choose').focus()); await key('Enter', 13); await done(); await key('Escape', 27); ok((await focus()) === 'choose', 'after the list the hand is back at its button: ' + await focus()); fs.writeFileSync(env.CEASE_STAND, 'gone'); await w.run(() => document.getElementById('picture').click()); await done();
    ok(await w.run(() => [...document.querySelectorAll('#groups button')].some((x) => /^Show all \d+$/.test(x.textContent))), 'a long group is not cut without a word'); fs.writeFileSync(env.CEASE_STAND, ''); await w.run(() => document.querySelector('#pictures .x').focus()); await key('Enter', 13); await w.wait(700); ok(/x$/.test(await focus()), 'after deleting a picture the hand stays in the list: ' + await focus());
    for (const [n, o, big] of [['a phone', { width: 390, height: 844, mobile: true }], ['a small phone by night', { width: 320, height: 700, mobile: true, dark: true }], ['letters twice as large', { width: 1300, height: 900 }, 1], ['letters twice as large on a phone', { width: 390, height: 844, mobile: true }, 1]]) {
      const s = await b.page(url, o), out_ = []; await s.wait(300); if (big) await s.run(() => { document.documentElement.style.fontSize = '200%'; }); const see = async (what, f) => { await s.run(f); await rest(s); await s.wait(150); const x = await wide(s); if (x > 0) out_.push(`${what} ${x}`); };
      await see('first', () => {}); await see('answer', () => document.querySelector('#asked button').click()); await see('open lines', () => [...document.querySelectorAll('#parts button.head')].slice(0, 3).forEach((x) => x.click())); await see('record', () => document.getElementById('torecord').click()); await see('picture', () => document.querySelector('#pictures button').click()); await see('its parts', () => document.querySelectorAll('.fold').forEach((x) => x.click())); ok(!out_.length, `${n}, too wide by: ${out_}`); await s.close();
    }
    ok(!w.faults.length, 'faults with long names: ' + w.faults.join('; ')); await w.close(); c.kill(); await c.ended;
  }

  /* The folder is carried to another computer. The picture that is taken there is shown, and the older ones are marked. And no list is cut without a word: more than 300 programs, 14 looks, and many pictures */
  {
    const [c, , url] = await start({ CEASE_MADE_UP: path.join(HERE, 'habits.js'), CEASE_STORY: 'many', CEASE_HOME: 'elsewhere', CEASE_DATA: path.join(top, 'long') }); third = c; const w = await b.page(url, { width: 1300, height: 900 }), press = async (id) => { await w.run((i) => document.getElementById(i).click(), id); await rest(w); }, note = () => w.run(() => document.getElementById('asknote').textContent);
    await w.until(() => document.querySelectorAll('#pictures li').length > 0, 20000); await press('picture'); ok(await w.run(() => !document.getElementById('whole').hidden && !document.getElementById('between').offsetParent && /of another computer or person/.test(document.getElementById('pictures').textContent)) && !(await note()), 'the first picture on another computer: ' + await note());
    for (let i = 0; i < 4; i++) await press('picture'); ok(await w.run(() => !document.getElementById('between').hidden) && !(await note()), 'and the next ones are compared with it: ' + await note());
    await w.run(() => [...document.querySelectorAll('#pictures button')].find((x) => /^Show all/.test(x.textContent)).focus()); await w.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await w.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', windowsVirtualKeyCode: 13 }); await w.wait(700);
    ok(await w.run(() => { const e = document.activeElement; return !!e.closest('#pictures') && document.querySelectorAll('#pictures > li').length > 5; }), 'after "Show all" the hand stays in the list'); await press('choose'); ok(await w.run(() => document.getElementById('picks').children.length === 301 && /^and \d\d more\. Write a part of the name above\.$/.test(document.getElementById('picks').lastElementChild.textContent)), 'a list of more than 300 programs is cut without a word'); await w.run(() => document.querySelector('#picker [data-close]').click());
    await w.run(() => { document.getElementById('what').value = 'Zoom Workplace'; document.getElementById('ask').requestSubmit(); }); await rest(w); for (let i = 0; i < 13; i++) await press('again'); ok(await w.run(() => document.querySelectorAll('#history li').length === 13 && document.querySelector('#history li').textContent === '2 earlier looks'), 'of 14 looks 12 are shown, and it is said'); ok(!w.faults.length, 'faults: ' + w.faults.join('; ')); await w.close();
  }

  /* clicked twice: the second one finds the port taken and takes another. Each has a key of its own */
  {
    const [twin, other, where] = await start({}, ['--port', String(port)]); ok(
      other !== port && where.split('?')[1] !== address.split('?')[1] && (await show('?' + where.split('?')[1])) === 403, 'two at once'
    ); twin.kill(); await twin.ended;
  }

  /* Cease itself has to end, really: by its button, and by itself when nobody looks */
  await p.run(() => { document.getElementById('end').click(); }); const code = await Promise.race([child.ended, new Promise((r) => setTimeout(() => r('it still runs'), 15000))]);
  await p.wait(300); ok(code === 0 && !(await listens(port)), `after End Cease nothing runs and nothing listens: ${code}`);
  ok((await text('empty')).includes('Nothing of it runs any more'), 'and the page says so'); await shot('farewell'); await p.close();
  second = (await start({ CEASE_ALONE: '2500' })); const r = await b.page(second[2], { width: 600, height: 500 }); await r.wait(5000);
  ok(await listens(second[1]), 'while a page is open, it stays'); await r.close();
  const alone = await Promise.race([second[0].ended, new Promise((r) => setTimeout(() => r('it still runs'), 25000))]);
  ok(alone === 0 && !(await listens(second[1])), `when nobody looks any more, it ends itself: ${alone}`);
} catch (e) { bad.push(e.stack); } finally {
  await b.close(); for (const c of [child, second && second[0], third]) if (c && c.exitCode === null) { c.kill(); await c.ended; }
  fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
if (!bad.length) fs.writeFileSync(path.join(HERE, '..', 'results', 'page.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), checks: good }, null, 1));
console.log(bad.length ? `${bad.length} FAILED: ${bad.join('\n')}` : `${good} checks, all held, in ${Math.round((Date.now() - begun) / 1000)} seconds`); process.exit(bad.length ? 1 : 0);
