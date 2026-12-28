/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Drives a real browser (Chrome or Edge, without a window) for the tests of the pages, for the papers and for pictures.
 * Nothing is installed; it speaks to the browser over its own debugging line.
 *
 *   const b = await open();  const p = await b.page('kin/kin.html', { width: 1280, height: 900 });
 *   await p.run(() => document.title);  await p.shot('x.png');  await p.pdf('x.pdf');  await b.close();
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOUND = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Every browser gets a fresh folder of its own and takes it away when it ends. A run that was stopped cannot do that,
 * so each run also takes away up to three folders whose run is no longer there. */
const MARK = 'epimystic-browser-', runs = (id) => { try { process.kill(id, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const away = (dir) => { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 }); return true; } catch { return false; } };
function sweep() {
  let n = 0; for (const name of fs.readdirSync(os.tmpdir())) {
    if (!name.startsWith(MARK)) continue; if (n === 3) return;
    const dir = path.join(os.tmpdir(), name);
    try { const age = Date.now() - fs.statSync(dir).mtimeMs; let owner = 0; try { owner = Number(fs.readFileSync(path.join(dir, 'run.txt'), 'utf8')); } catch {} if (owner ? runs(owner) && age < 4.32e7 : age < 7.2e6) continue; fs.rmSync(dir, { recursive: true, force: true }); n++; } catch {}
  }
}

/* A browser writes its own name into the properties of a PDF. A paper names its maker there. The length stays as it was, so that every place in the file stays right. */
export const signed = (pdf) => Buffer.from(pdf.toString('latin1').replace(/\/(Creator|Producer) \(((?:\\.|[^()\\])*)\)/g, (_, what, by) => `/${what} (${'Epimystic'.slice(0, by.length).padEnd(by.length)})`), 'latin1');

export async function open({ args = [] } = {}) {
  if (!FOUND) throw new Error('Neither Chrome nor Edge was found.');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), MARK)); fs.writeFileSync(path.join(home, 'run.txt'), String(process.pid));
  const child = spawn(FOUND, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + home, '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, no) => {
    let said = ''; const late = setTimeout(() => no(new Error('The browser did not start: ' + said.slice(-300))), 30000);
    child.stderr.on('data', (d) => { said += d; const m = /DevTools listening on (ws:\S+)/.exec(said); if (m) { clearTimeout(late); ok(m[1]); } });
    child.on('exit', (c) => no(new Error('The browser ended with ' + c)));
  });
  const ws = new WebSocket(address); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let next = 1; const waiting = new Map(), hearing = new Set();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); if (d.error) w.no(new Error(d.error.message)); else w.ok(d.result); } else for (const h of hearing) h(d); };
  /* no answer within half a minute is an answer too: a test must end */
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = next++, late = setTimeout(() => { if (waiting.delete(id)) no(new Error('The browser did not answer: ' + method)); }, 30000);
    waiting.set(id, { ok: (v) => { clearTimeout(late); ok(v); }, no: (e) => { clearTimeout(late); no(e); } }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  async function page(where, { width = 1280, height = 900, dark = false, still = false, mobile = false, scale = 1 } = {}) {
    const url = /^(https?|file|about|data):/.test(where) ? where : pathToFileURL(path.resolve(ROOT, where)).href;
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId), faults = [];
    hearing.add((d) => {
      if (d.sessionId !== sessionId) return;
      if (d.method === 'Runtime.exceptionThrown') faults.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') faults.push(d.params.entry.text);
      if (d.method === 'Page.javascriptDialogOpening') s('Page.handleJavaScriptDialog', { accept: true });
    });
    await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Log.enable')]);
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: still ? 'reduce' : 'no-preference' }] });
    const go = async (u) => { const loaded = new Promise((ok) => { const h = (d) => { if (d.sessionId === sessionId && d.method === 'Page.loadEventFired') { hearing.delete(h); ok(); } }; hearing.add(h); }); await s('Page.navigate', { url: u }); await Promise.race([loaded, wait(15000)]); };
    await go(url);
    const run = async (f, ...args) => {
      const r = await s('Runtime.evaluate', { expression: typeof f === 'string' ? f : `(${f})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    return {
      run, go, faults, wait, send: s,
      until: async (f, ms = 8000, ...args) => { const end = Date.now() + ms; for (;;) { const v = await run(f, ...args); if (v) return v; if (Date.now() > end) throw new Error('It did not come: ' + String(f).slice(0, 160)); await wait(60); } },
      shot: async (file, whole = false) => { await s('Page.bringToFront'); const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: whole, ...(whole ? { clip: { x: 0, y: 0, width, height: await run('Math.ceil(document.documentElement.scrollHeight)'), scale: 1 } } : {}) }); fs.writeFileSync(file, Buffer.from(data, 'base64')); return file; },
      pdf: async (file, options = {}) => { await s('Page.bringToFront'); const { data } = await s('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...options }); fs.writeFileSync(file, signed(Buffer.from(data, 'base64'))); return file; },
      close: () => send('Target.closeTarget', { targetId }),
    };
  }
  async function close() {
    try { await Promise.race([send('Browser.close'), wait(2000)]); } catch {}
    await Promise.race([new Promise((ok) => { if (child.exitCode !== null) ok(); else child.on('exit', ok); }), wait(3000)]);
    if (child.exitCode === null) child.kill();
    for (let i = 0; i < 4 && !away(home); i++) await wait(500); sweep();
  }
  return { page, close };
}
