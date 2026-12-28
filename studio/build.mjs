/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * Makes the one-file page of a product from its source folder.
 *
 *   node studio/build.mjs sheaf moment ...      (no name: every product that has source/page.html)
 *
 * source/page.html is the page as written. In it
 *   <link house>                 becomes the house look (studio/house.css) with the typeface inside
 *   <link rel="stylesheet" href="x.css">   becomes the text of source/x.css
 *   <script src="x.js"></script>           becomes the text of source/x.js
 * The result is <product>/<product>.html, which needs nothing else and asks nothing of a network. A page is handed on
 * alone, so the licence note stands in it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');

export const NOTE = (what) => `<!--
  Epimystic ${what}. Copyright 2026 Epimystic. Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0
  Source: https://github.com/epimystic-dev/epimystic-products
  The typeface in this file is Inter, Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter), under the SIL Open Font License 1.1: https://openfontlicense.org
  Its licence asks to be handed on with it. Here it is:

${fs.readFileSync(path.join(HERE, 'inter.LICENSE.txt'), 'utf8').trim()}
-->`;
export const FONT = () => `@font-face { font-family: Inter; src: url("data:font/woff2;base64,${fs.readFileSync(path.join(HERE, 'inter.woff2')).toString('base64')}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: block; }`;
export const NAMES = () => fs.readdirSync(ROOT).filter((n) => fs.existsSync(path.join(ROOT, n, 'source', 'page.html')));

export function make(name) {
  const read = (f) => fs.readFileSync(path.join(ROOT, name, 'source', f), 'utf8');
  let html = read('page.html').replace(/^(<!doctype html>)(?:\n<!-- Copyright[^\n]*-->)?/i, (_, d) => d + '\n' + NOTE(name[0].toUpperCase() + name.slice(1)));
  html = html.replace('<link house>', () => `<style>\n${FONT()}\n${fs.readFileSync(path.join(HERE, 'house.css'), 'utf8')}</style>`);
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${read(f)}</style>`);
  return html.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => {
    const js = read(f);
    if (/<\/script/i.test(js)) throw new Error(f + ' holds the words that would end the script early');
    return `<script>\n${js}</script>`;
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : NAMES()) {
    const out = path.join(ROOT, name, name + '.html'), html = make(name);
    fs.writeFileSync(out, html);
    console.log(`${name}/${name}.html  ${(html.length / 1024).toFixed(0)} KB`);
  }
}
