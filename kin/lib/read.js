/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * From a file to its words. Plain text, Markdown, web pages, Word (old and new), OpenDocument, PowerPoint, Excel, EPUB, RTF and PDF.
 * Everything is read with Node's own parts; no program is called and nothing is written.
 *
 *   text(path) -> { text, time, paged } or { why: 'reason it could not be read' }
 *
 * In the text of a PDF or of slides a form feed stands between two pages; paged says what they are called. time is when the file was last changed
 * before it was read. Every loop here ends after a time that grows with the file and not with its square: one broken file must not hold up the rest.
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const PLAIN = new Set('.txt .md .markdown .text .log .tex .rst .csv .tsv .json .srt .vtt .org .adoc'.split(' ')), WEB = new Set(['.html', '.htm', '.xhtml', '.xml']);
const PACKED = { ...kinds('.docx .docm .dotx .dotm', word), ...kinds('.odt .ott .odp .otp .ods .ots', open), ...kinds('.pptx .pptm .ppsx .potx', slides), ...kinds('.xlsx .xlsm .xltx', sheets), '.epub': (z) => z.all(/\.x?html?$/i).map((x) => web(letters(x).replace(/<title\b[^>]*>[^<]*<\/title\s*>/i, ''), true)).join('\n\n') };
const KNOWN = new Set([...PLAIN, ...WEB, ...Object.keys(PACKED), '.pdf', '.rtf', '.doc']);
const MOST = 60e6;                                                     // bytes of one file
class No extends Error {}                                               // a reason that is said as it stands; every other error means that the file is damaged
function kinds(l, how) { return Object.fromEntries(l.split(' ').map((e) => [e, how])); }

/* ---- signs --------------------------------------------------------------------------------------- */

const NAMED = new Map(Object.entries({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', lsaquo: '‹', rsaquo: '›', bull: '•', euro: '€', trade: '™', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ', ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '\u200c', zwj: '\u200d', minus: '−', larr: '←', rarr: '→', le: '≤', ge: '≥', ne: '≠', infin: '∞' }));
for (const [from, l] of [[160, 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'],
  [913, 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho - Sigma Tau Upsilon Phi Chi Psi Omega'], [945, 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega']]) l.split(' ').forEach((n, i) => NAMED.set(n, String.fromCharCode(from + i)));
const decoders = new Map(), from = (table, bytes) => { if (!decoders.has(table)) decoders.set(table, new TextDecoder(table)); return decoders.get(table).decode(bytes); }, west = (c) => from('windows-1252', Uint8Array.of(c));
const signs = (s) => s.replace(/&(?:#(x[0-9a-f]{1,6}|\d{1,7})|([a-z][a-z0-9]{1,15}));/gi, (m, n, e) => { if (e) return NAMED.get(e) ?? NAMED.get(e.toLowerCase()) ?? m; const c = /^x/i.test(n) ? parseInt(n.slice(1), 16) : +n; return c > 127 && c < 160 ? west(c) : c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' '; });

/* bytes to letters: UTF-16 by its mark or its empty bytes, UTF-8 if they are that, then the table the file names itself, otherwise the old Western one */
function letters(b) {
  const wide = utf16(b); if (wide) return from(wide, b); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { /* an older table */ }
  const named = /(?:charset|encoding)\s*=\s*["']?\s*([\w-]{3,20})/i.exec(b.toString('latin1', 0, 2048)); if (named && !/^utf-?8$/i.test(named[1])) { try { return from(named[1].toLowerCase(), b); } catch { /* no such table */ } } return from('windows-1252', b);
}
function utf16(b) { if (b[0] === 0xff && b[1] === 0xfe) return 'utf-16le'; if (b[0] === 0xfe && b[1] === 0xff) return 'utf-16be'; const n = Math.min(b.length & ~1, 4096); if (n < 16) return null; const z = [0, 0]; for (let i = 0; i < n; i++) if (b[i] === 0) z[i & 1]++; return z[1] > n * .2 && z[0] < n * .01 ? 'utf-16le' : z[0] > n * .2 && z[1] < n * .01 ? 'utf-16be' : null; }
const notText = (b) => { const n = Math.min(b.length, 4096); let z = 0; for (let i = 0; i < n; i++) if (b[i] === 0) z++; return z > n * .02 && !utf16(b); };

/* ---- web pages ------------------------------------------------------------------------------------ */

const BLOCK = new Set('p div h1 h2 h3 h4 h5 h6 li tr br hr section article aside main nav header footer blockquote pre table ul ol dl dd dt figure figcaption caption form option body address summary details'.split(' ')), SILENT = new Set(['script', 'style', 'svg', 'template', 'title']);
/* strict: written as XML, where a tag may close itself. data: XML of any kind, where every tag parts words. */
function web(h, strict = false, data = false) {
  let out = '', name = '', i = 0, pre = 0; const say = (s) => { out += signs(pre || data ? s : s.replace(/\s+/g, ' ')); };
  for (;;) {
    const a = h.indexOf('<', i); if (a < 0) { say(h.slice(i)); break; } if (a > i) say(h.slice(i, a)); if (h.startsWith('<!--', a)) { const e = h.indexOf('-->', a + 4); if (e < 0) break; i = e + 3; continue; } if (h.startsWith('<![CDATA[', a)) { const e = h.indexOf(']]>', a); if (e < 0) break; out += h.slice(a + 9, e); i = e + 3; continue; }
    const t = /^<(\/?)([a-z][a-z0-9:-]*)/i.exec(h.slice(a, a + 40)); if (!t && !/^<[!?/]/.test(h.slice(a, a + 2))) { out += '<'; i = a + 1; continue; } let e = h.indexOf('>', a); if (e < 0) break; const quote = /^[^"']*$/.test(h.slice(a, e)) ? '' : (h.slice(a, e).split('"').length % 2 ? '' : '"'); if (quote) { const q = h.indexOf('"', e); if (q > 0 && q - e < 2000) { const x = h.indexOf('>', q); if (x > 0) e = x; } } i = e + 1; if (!t) continue;
    const n = t[2].toLowerCase(), ends = t[1] === '/', self = h[e - 1] === '/'; if (!ends && SILENT.has(n) && !data && !(strict && self)) { const re = new RegExp(`</${n}\\s*>`, 'ig'); re.lastIndex = i; const z = re.exec(h); if (n === 'title' && z && !name) name = signs(h.slice(i, z.index).replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(); if (!z) break; i = z.index + z[0].length; continue; }
    if (n === 'pre') pre = ends ? 0 : 1; if (BLOCK.has(n)) out += '\n'; else if (n === 'td' || n === 'th') out += '\t'; else if (data) out += ' ';
  } const body = out.trimStart(); return name && !body.startsWith(name) ? name + '\n\n' + body : body;
}

/* ---- packed files (zip) ----------------------------------------------------------------------- */

function unpack(b) {
  let e = b.length - 22; const low = Math.max(0, b.length - 65558), list = new Map(); while (e >= low && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < low) throw new No(b.length > 8 && b.readUInt32BE(0) === 0xd0cf11e0 ? 'sealed with a password' : 'damaged');
  let at = b.readUInt32LE(e + 16), n = b.readUInt16LE(e + 10), room = 400e6; while (n-- > 0 && at + 46 <= b.length && b.readUInt32LE(at) === 0x02014b50) { const nl = b.readUInt16LE(at + 28); list.set(b.toString('utf8', at + 46, at + 46 + nl), { how: b.readUInt16LE(at + 10), size: b.readUInt32LE(at + 20), full: b.readUInt32LE(at + 24), start: b.readUInt32LE(at + 42) }); at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32); }
  const get = (name) => { const x = list.get(name); if (!x) return null; const s = x.start + 30 + b.readUInt16LE(x.start + 26) + b.readUInt16LE(x.start + 28), body = b.subarray(s, s + x.size); if ((room -= x.full) < 0) throw new No('too large when unpacked'); return x.how === 0 ? body : x.how === 8 ? zlib.inflateRawSync(body, { maxOutputLength: Math.max(1e6, x.full + 1024) }) : null; };
  const names = (re) => [...list.keys()].filter((x) => re.test(x)).sort((a, c) => a.localeCompare(c, 'en', { numeric: true })), xml = (name) => { const x = get(name); return x ? letters(x) : ''; };
  /* what the parts of an office file call one another: name -> file */
  const rels = (name) => new Map([...xml(name.replace(/([^/]+)$/, '_rels/$1.rels')).matchAll(/<Relationship\b[^>]*>/g)].map(([r]) => [/\bId="([^"]*)"/.exec(r)?.[1], path.posix.normalize(/\bTarget="\//.test(r) ? /\bTarget="\/([^"]*)"/.exec(r)[1] : path.posix.join(path.posix.dirname(name), /\bTarget="([^"]*)"/.exec(r)?.[1] ?? ''))]));
  return { names, xml, rels, all: (re) => names(re).map(get).filter(Boolean) };
}
/* Office files write much beside their text: places of pictures, commands of fields, words that were deleted, a second copy for older programs, the reading of Japanese signs. */
const LEFT = /<(w:instrText|w:delText|mc:Fallback|rPh)\b(?:[^>]*\/>|[^>]*>[\s\S]*?(?:<\/\1>|$))/g;
function office(x) { let out = ''; for (const m of x.replace(LEFT, '').matchAll(/<(?:[wam]:)?t\b[^>]*?(?:\/>|>([^<]*))|<([wa]:tab|w:ptab)\b|<([wa]:br|w:cr)\b|<\/([wa]:p)>|<(w:noBreakHyphen)\b/g)) out += m[1] ?? (m[2] ? '\t' : m[3] || m[4] ? '\n' : m[5] ? '-' : ''); return signs(out); }
const odf = (x) => signs(x.replace(/<text:tab\b[^>]*>/g, '\t').replace(/<text:line-break\b[^>]*>/g, '\n').replace(/<\/text:[ph]>/g, '\n').replace(/<text:s\b[^>]*>/g, ' ').replace(/<(text:tracked-changes|office:annotation|svg:title|svg:desc)\b(?:[^>]*\/>|[^>]*>[\s\S]*?(?:<\/\1>|$))/g, '').replace(/<[^<>]*>/g, ''));
function word(z) { return z.names(/^word\/(document|footnotes|endnotes|comments)\d*\.xml$/).map((n) => office(z.xml(n))).join('\n\n'); }
function open(z, ext) { let x = z.xml('content.xml'); if (/s$/.test(ext)) x = x.replace(/<\/text:p>\s*<text:p\b[^>]*>/g, ' ').replace(/<\/text:p>/g, '').replace(/<\/table:table-cell>/g, '\t').replace(/<\/table:table-row>/g, '\n'); if (/p$/.test(ext)) x = x.replace(/<\/draw:page>/g, '\n\f\n'); return odf(x); }
function slides(z) { const top = 'ppt/presentation.xml', to = z.rels(top), order = [...z.xml(top).matchAll(/<p:sldId\b[^>]*\br:id="([^"]*)"/g)].map((m) => to.get(m[1])).filter(Boolean), l = order.length ? order : z.names(/^ppt\/slides\/[^/]+\.xml$/); return l.map((n) => [n, ...[...z.rels(n).values()].filter((x) => /notesSlides\//.test(x))].map((x) => office(z.xml(x))).join('\n\n')).join('\n\f\n'); }
/* The rows of the sheets as one sees them. Rows of numbers alone say nothing that could be looked for. */
function sheets(z) {
  const top = 'xl/workbook.xml', to = z.rels(top), words = [...z.xml('xl/sharedStrings.xml').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => office(m[1] || '').replace(/\s+/g, ' ')), x = z.xml('xl/styles.xml'), own = new Map([...x.matchAll(/<numFmt\b[^>]*>/g)].map(([f]) => [/numFmtId="(\d+)"/.exec(f)?.[1], /formatCode="([^"]*)"/.exec(f)?.[1] ?? '']));
  const day = [...(/<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(x)?.[0] ?? '').matchAll(/<xf\b[^>]*>/g)].map(([f]) => { const n = /numFmtId="(\d+)"/.exec(f)?.[1]; return (n >= 14 && n <= 17) || +n === 22 || (n >= 27 && n <= 36) || (n >= 50 && n <= 58) || (own.has(n) && /[dy]/i.test(own.get(n).replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''))); });
  let l = [...z.xml(top).matchAll(/<sheet\b[^>]*>/g)].map(([s]) => [signs(/\bname="([^"]*)"/.exec(s)?.[1] ?? ''), to.get(/\br:id="([^"]*)"/.exec(s)?.[1])]).filter((s) => /worksheets\//.test(s[1] || '')); if (!l.length) l = z.names(/^xl\/worksheets\/[^/]+\.xml$/).map((n) => ['', n]);
  return l.map(([name, n]) => { const rows = [name]; for (const [, r] of z.xml(n).matchAll(/<row\b[^>]*?(?<!\/)>([\s\S]*?)<\/row>/g)) { let said = false; const cells = []; for (const [, a, c] of r.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { if (!c) continue; const t = /\bt="(\w+)"/.exec(a)?.[1], v = /<v\b[^>]*>([^<]*)<\/v>/.exec(c)?.[1]; let s = ''; if (t === 's') s = words[+v] ?? ''; else if (t === 'inlineStr') s = office(c).replace(/\s+/g, ' '); else if (t === 'str') s = signs(v ?? ''); else if (!t || t === 'n') { if (v !== undefined && v !== '') cells.push(day[+(/\bs="(\d+)"/.exec(a)?.[1] ?? -1)] && +v > 0 && +v < 2958466 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5).toISOString().slice(0, 10) : String(+(+v).toPrecision(12))); continue; } if (s.trim()) { said = true; cells.push(s.trim()); } } if (said) rows.push(cells.join('\t')); } return rows.length > 1 ? rows.join('\n') : ''; }).filter(Boolean).join('\n\n');
}

/* ---- old Word files --------------------------------------------------------------------------------
   Such a file is a small disk of its own: sectors, chained by a table, hold streams. The stream WordDocument holds the letters, in
   pieces; the list of the pieces lies in a second stream. */

function doc(b) {
  if (b.length < 512 || b.readUInt32BE(0) !== 0xd0cf11e0) { if (b.toString('latin1', 0, 5) === '{\\rtf') return rtf(b.toString('latin1')); if (b.length > 4 && b.readUInt32BE(0) === 0x504b0304) return word(unpack(b)); if (/<html|<!doctype/i.test(b.toString('latin1', 0, 600))) return web(letters(b)); throw new No('damaged'); }      // many a .doc is really one of these
  const big = 1 << b.readUInt16LE(30), END = 0xfffffff0, sector = (n) => b.subarray((n + 1) * big, (n + 2) * big), fat = [], add = (n) => { if (n < END) { const s = sector(n); for (let i = 0; i + 4 <= s.length; i += 4) fat.push(s.readUInt32LE(i)); } }; for (let i = 0; i < 109; i++) add(b.readUInt32LE(76 + 4 * i)); for (let n = b.readUInt32LE(68), k = 0; n < END && k < 1e4; k++) { const s = sector(n); if (s.length < big) break; for (let i = 0; i + 8 <= big; i += 4) add(s.readUInt32LE(i)); n = s.readUInt32LE(big - 4); }
  const chain = (n, table, part) => { const out = [], seen = new Set(); while (n < END && !seen.has(n)) { seen.add(n); out.push(part(n)); n = table[n] ?? END; } return Buffer.concat(out); }, dir = chain(b.readUInt32LE(48), fat, sector), list = new Map(); for (let i = 0; i + 128 <= dir.length; i += 128) { const l = dir.readUInt16LE(i + 64); if (l > 1 && l <= 64) list.set(dir[i + 66] === 5 ? '/' : dir.toString('utf16le', i, i + l - 2), { at: dir.readUInt32LE(i + 116), size: dir.readUInt32LE(i + 120) }); }
  const root = list.get('/'), small = root ? chain(root.at, fat, sector) : Buffer.alloc(0), mini = []; { const t = chain(b.readUInt32LE(60), fat, sector); for (let i = 0; i + 4 <= t.length; i += 4) mini.push(t.readUInt32LE(i)); } const stream = (n) => { const x = list.get(n); return x ? (x.size < b.readUInt32LE(56) ? chain(x.at, mini, (k) => small.subarray(k * 64, k * 64 + 64)) : chain(x.at, fat, sector)).subarray(0, x.size) : null; };
  const w = stream('WordDocument'); if (!w || w.length < 100) throw new No('without text'); const flags = w.readUInt16LE(10); if (flags & 0x100) throw new No('sealed with a password'); const t = stream(flags & 0x200 ? '1Table' : '0Table'); let s = '';
  if (!t || w.length < 0x1aa) s = from('windows-1252', w.subarray(w.readUInt32LE(24), w.readUInt32LE(28)));       // before Word 97 the letters lie in one piece
  else { let p = w.readUInt32LE(0x1a2); const end = p + w.readUInt32LE(0x1a6); while (p < end && t[p] === 1) p += 3 + t.readUInt16LE(p + 1); if (t[p] !== 2) throw new No('damaged'); const n = Math.floor((t.readUInt32LE(p + 1) - 4) / 12); p += 5; for (let i = 0; i < n; i++) { const many = t.readUInt32LE(p + 4 * i + 4) - t.readUInt32LE(p + 4 * i), f = t.readUInt32LE(p + 4 * (n + 1) + 8 * i + 2), at = f & 0x3fffffff; s += f & 0x40000000 ? from('windows-1252', w.subarray(at >> 1, (at >> 1) + many)) : w.toString('utf16le', at, at + 2 * many); } }
  let out = '', hide = 0; const open = []; for (const c of s) { if (c === '\x13') { open.push(hide); hide = 1; } else if (c === '\x14') hide = open.at(-1) ?? 0; else if (c === '\x15') hide = open.pop() ?? 0; else if (!hide) out += c === '\r' || c === '\x0b' || c === '\x0c' ? '\n' : c === '\x07' ? (out.endsWith('\t') ? '\n' : '\t') : c === '\x1e' ? '-' : c < ' ' && c !== '\t' && c !== '\n' ? '' : c; } return out;
}

/* ---- RTF ---------------------------------------------------------------------------------------- */

const TABLE = { 874: 'windows-874', 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 10000: 'macintosh', 65001: 'utf-8' }, SCRIPT = { 77: 10000, 128: 932, 129: 949, 134: 936, 136: 950, 161: 1253, 162: 1254, 163: 1258, 177: 1255, 178: 1256, 186: 1257, 204: 1251, 222: 874, 238: 1250 };
const RTF = { par: '\n', line: '\n', sect: '\n\n', page: '\n', row: '\n', nestrow: '\n', cell: '\t', nestcell: '\t', tab: '\t', emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', bullet: '•', emspace: ' ', enspace: ' ', qmspace: ' ' };
function rtf(s) {
  let out = '', bytes = [], table = '', page = 1252, skip = 0, uc = 1, f = -1, drop = 0; const stack = [], fonts = new Map(), re = /\\'([0-9a-f]{2})|\\([a-z]{1,32})(-?\d{1,10})? ?|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/giy;
  const cp = () => { const n = SCRIPT[fonts.get(f)] ?? page, t = TABLE[n] ?? 'windows-' + n; try { from(t, new Uint8Array(0)); return t; } catch { return 'windows-1252'; } }, flush = () => { if (bytes.length) { out += from(table, Uint8Array.from(bytes)); bytes = []; } }, put = (b) => { const t = cp(); if (t !== table) { flush(); table = t; } bytes.push(b); };
  for (let m; re.lastIndex < s.length && (m = re.exec(s));) {
    if (m[5] === '{') { stack.push([skip, uc, f]); drop = 0; if (/^\{\\(\*|colortbl|stylesheet|info|pict|header|footer|object)/.test(s.substr(m.index, 14))) skip = 1; else if (s.startsWith('{\\fonttbl', m.index)) skip = 2; } else if (m[5]) { flush(); [skip, uc, f] = stack.pop() || [0, 1, -1]; drop = 0; }
    else if (m[1]) { if (drop) drop--; else if (!skip) put(parseInt(m[1], 16)); }
    else if (m[2]) { const w = m[2], n = +m[3]; if (w === 'bin') { re.lastIndex += n || 0; continue; } if (w === 'ansicpg') page = n; else if (w === 'mac') page = 10000; else if (w === 'f') { if (!skip) flush(); f = n; } else if (w === 'fcharset') fonts.set(f, n); else if (w === 'uc') uc = n; if (skip) continue; if (w === 'u' && m[3]) { flush(); out += String.fromCharCode((n + 65536) % 65536); drop = uc; } else if (Object.hasOwn(RTF, w)) { flush(); out += RTF[w]; drop = 0; } }
    else if (m[4]) { if (skip) continue; if ('{}\\'.includes(m[4])) { if (drop) drop--; else put(m[4].charCodeAt(0)); } else if (m[4] === '~') { flush(); out += ' '; } else if (m[4] === '_') { flush(); out += '-'; } else if (m[4] === '\n' || m[4] === '\r') { flush(); out += '\n'; } }
    else if (m[6] && !skip) { const t = m[6].slice(drop); drop = Math.max(0, drop - m[6].length); if (!bytes.length && !/[^\x20-\x7e]/.test(t)) out += t; else for (let i = 0; i < t.length; i++) put(t.charCodeAt(i) & 255); }
  } flush(); return out;
}

/* ---- PDF ------------------------------------------------------------------------------------------
   A PDF holds places of glyphs, not words. This reads its objects, finds for every page the fonts and the tables that turn
   glyphs into letters, follows the pen, and puts a space or a new line where the pen jumps. Scanned pages hold pictures
   only and give nothing. Sealed (encrypted) files are left alone.                                                       */

function pdf(b) {
  const s = b.toString('latin1'); if (s.slice(0, 1100).indexOf('%PDF') < 0) throw new No('not really a PDF'); if (/\/Encrypt\s{0,9}(?:\d{1,10}\s{1,9}\d{1,5}\s{1,9}R|<<)/.test(s)) throw new No('sealed with a password or rights');
  const where = new Map(), objs = new Map(); const re = /(?<!\d)(\d{1,10})[\s\0]{1,9}\d{1,5}[\s\0]{1,9}obj\b/g; let m; while ((m = re.exec(s))) where.set(+m[1], m.index + m[0].length);
  const get = (n) => { if (objs.has(n)) return objs.get(n); let o = null; const at = where.get(n); if (at !== undefined) { objs.set(n, null); o = parse(s, at); if (o instanceof Map) { const after = stop, st = /^[\s\0]*stream\r?\n?/.exec(s.substr(after, 40)); if (st) { const from = after + st[0].length; let len = val(o.get('Length')); if (!(len >= 0) || !/^[\s\0]*endstream/.test(s.substr(from + len, 20))) { const e = s.indexOf('endstream', from); len = (e < 0 ? s.length : e) - from; } o.raw = b.subarray(from, from + len); } } } objs.set(n, o); return o; };
  const val = (v) => { for (let i = 0; i < 20 && v instanceof Ref; i++) v = get(v.n); return v; };
  const data = (o) => {
    if (!o || !o.raw) return null; if (o.data) return o.data; let d = o.raw; const f = [].concat(val(o.get('Filter')) || []).map(val), p = [].concat(val(o.get('DecodeParms')) || []).map(val);
    f.forEach((name, i) => { const q = p[i] instanceof Map ? p[i] : new Map(), pr = val(q.get('Predictor')) || 1; if (name === '/FlateDecode' || name === '/Fl') { d = zlib.inflateSync(d, { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: 300e6 }); if (pr >= 10) d = unpredict(d, val(q.get('Columns')) || 1); } else if (name === '/LZWDecode' || name === '/LZW') { d = lzw(d, val(q.get('EarlyChange')) ?? 1); if (pr >= 10) d = unpredict(d, val(q.get('Columns')) || 1); } else if (name === '/ASCIIHexDecode' || name === '/AHx') d = Buffer.from(d.toString('latin1').replace(/[^0-9a-f]/gi, ''), 'hex'); else if (name === '/ASCII85Decode' || name === '/A85') d = a85(d); else throw new No('packed in a way it does not know'); }); return (o.data = d);
  };
  /* objects packed inside other objects */
  for (const n of [...where.keys()]) { let o = null; try { o = get(n); } catch { continue; } if (o instanceof Map && o.get('Type') === '/ObjStm') { try { const d = data(o).toString('latin1'), first = val(o.get('First')), head = d.slice(0, first).trim().split(/\s+/).map(Number); for (let i = 0; i + 1 < head.length; i += 2) if (!where.has(head[i])) objs.set(head[i], parse(d, first + head[i + 1])); } catch { /* one broken bundle does not end the rest */ } } }
  /* the pages in their order */
  const pages = [], seen = new Set(), walk = (r, res, deep) => { const o = val(r); if (!(o instanceof Map) || seen.has(o) || deep > 60) return; seen.add(o); const own = o.get('Resources') || res; if (o.get('Kids')) for (const k of val(o.get('Kids')) || []) walk(k, own, deep + 1); else pages.push([o, own]); };
  for (const o of objs.values()) if (o instanceof Map && o.get('Type') === '/Catalog') walk(o.get('Pages'), null, 0); if (!pages.length) for (const o of objs.values()) if (o instanceof Map && o.get('Type') === '/Page') pages.push([o, o.get('Resources')]);
  const fonts = new Map(), font = (r) => { const o = val(r); if (!(o instanceof Map)) return null; if (!fonts.has(o)) { fonts.set(o, null); try { fonts.set(o, readFont(o, val, data)); } catch { /* letters of this font are left out */ } } return fonts.get(o); }, H = { val, data, font, mute: 0, room: 60e6 };
  const out = []; for (const [pg, res] of pages) { const c = [].concat(val(pg.get('Contents')) || []).map(val).map((o) => { try { return data(o); } catch { return null; } }).filter(Boolean).map((d) => d.toString('latin1')).join('\n'); let t = ''; try { t = draw(c, val(res), H, 0); } catch { /* one broken page does not end the rest */ } out.push(t); if ((H.room -= t.length) < 0) break; }
  if (!pages.length) throw new No('damaged'); if (H.mute && !/\S/.test(out.join(''))) throw new No('whose letters cannot be read'); return out.join('\n\f\n');
}
class Ref { constructor(n) { this.n = n; } }
/* One value, beginning at i; stop is where it ended. refs: a number may be the first part of a pointer to another object (12 0 R), but not among the commands that draw a page. */
let stop = 0; const SORT = new Uint8Array(256); for (const c of '\0\t\n\f\r ') SORT[c.charCodeAt(0)] = 1; for (const c of '()<>[]{}/%') SORT[c.charCodeAt(0)] = 2;
const REF = /^[\s\0]+(\d+)[\s\0]+R(?![A-Za-z])/, AFTER = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
function parse(s, i, refs = true, deep = 0) {
  if (deep > 200) throw new No('damaged'); const n = s.length, skip = () => { for (;;) { let c = s.charCodeAt(i); if (SORT[c] === 1) i++; else if (c === 37) while (i < n && c !== 10 && c !== 13) c = s.charCodeAt(++i); else return c; } }; const c = skip(); if (i >= n) { stop = n; return undefined; }
  if (c === 47) { let j = i + 1; while (j < n && !SORT[s.charCodeAt(j)]) j++; stop = j; const t = s.slice(i, j); return t.includes('#') ? t.replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) : t; }
  if (c === 40) { let d = 1, t = '', from = ++i; while (i < n) { const k = s.charCodeAt(i); if (k === 92) { t += s.slice(from, i++); const e = s[i++] ?? ''; if (e >= '0' && e <= '7') { let o = e; while (o.length < 3 && s[i] >= '0' && s[i] <= '7') o += s[i++]; t += String.fromCharCode(parseInt(o, 8) & 255); } else if (e === '\r') { if (s[i] === '\n') i++; } else if (e !== '\n') t += AFTER[e] ?? e; from = i; } else { if (k === 40) d++; else if (k === 41 && !--d) break; i++; } } stop = i + 1; return new Str(t + s.slice(from, i)); }
  if (c === 60 && s.charCodeAt(i + 1) !== 60) { const e = s.indexOf('>', i); let h = s.slice(i + 1, e < 0 ? n : e).replace(/[^0-9a-f]/gi, ''); if (h.length % 2) h += '0'; stop = e < 0 ? n : e + 1; return new Str(Buffer.from(h, 'hex').toString('latin1')); }
  if (c === 91) { const a = []; i++; for (;;) { if (skip() === 93 || i >= n) { stop = i + 1; return a; } const v = parse(s, i, refs, deep + 1); i = stop === i ? i + 1 : stop; a.push(v); } }
  if (c === 60) { const o = new Map(); i += 2; for (;;) { const e = skip(); if (i >= n || e === 62) { stop = i + 2; return o; } const k = parse(s, i, true, deep + 1); if (stop === i) { i++; continue; } i = stop; if (typeof k !== 'string' || k[0] !== '/') continue; o.set(k.slice(1), parse(s, i, true, deep + 1)); i = stop; } }
  let j = i; while (j < n && !SORT[s.charCodeAt(j)]) j++; if (j === i) j++; stop = j; const w = s.slice(i, j), x = Number(w); if (x === x) { const r = refs && Number.isInteger(x) ? REF.exec(s.substr(j, 24)) : null; if (r) { stop = j + r[0].length; return new Ref(x); } return x; } return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : new Word(w);
}
class Str { constructor(t) { this.t = t; } } class Word { constructor(w) { this.w = w; } }
function unpredict(d, cols) { const n = cols + 1, rows = Math.floor(d.length / n), out = Buffer.alloc(rows * cols); for (let r = 0; r < rows; r++) { const t = d[r * n]; for (let c = 0; c < cols; c++) { const x = d[r * n + 1 + c], a = c ? out[r * cols + c - 1] : 0, up = r ? out[(r - 1) * cols + c] : 0, ul = c && r ? out[(r - 1) * cols + c - 1] : 0; let p = 0; if (t === 1) p = a; else if (t === 2) p = up; else if (t === 3) p = (a + up) >> 1; else if (t === 4) { const q = a + up - ul, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - ul); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : ul; } out[r * cols + c] = (x + p) & 255; } } return out; }
function a85(d) { const s = d.toString('latin1').replace(/\s/g, '').replace(/~>[\s\S]*$/, ''), out = []; let t = [], n = 0; for (const c of s) { if (c === 'z' && !n) { out.push(0, 0, 0, 0); continue; } t.push(c.charCodeAt(0) - 33); if (++n === 5) { let v = 0; for (const x of t) v = v * 85 + x; out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); t = []; n = 0; } } if (n) { let v = 0; for (let i = 0; i < 5; i++) v = v * 85 + (t[i] ?? 84); const b = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; for (let i = 0; i < n - 1; i++) out.push(b[i]); } return Buffer.from(out); }
function lzw(d, early) { const first = Array.from({ length: 258 }, (_, i) => String.fromCharCode(i & 255)), out = []; let t = first.slice(), bits = 0, n = 0, w = 9, old = '', room = 3e8; for (const x of d) { bits = (bits << 8) | x; n += 8; if (n < w) continue; n -= w; const c = (bits >>> n) & ((1 << w) - 1); bits &= (1 << n) - 1; if (c === 256) { t = first.slice(); w = 9; old = ''; continue; } if (c === 257 || c > t.length || (c === t.length && !old)) break; const s = c < t.length ? t[c] : old + old[0]; out.push(s); if ((room -= s.length) < 0) break; if (old && t.length < 4096) t.push(old + s[0]); old = s; const l = t.length + early; w = l > 2047 ? 12 : l > 1023 ? 11 : l > 511 ? 10 : 9; } return Buffer.from(out.join(''), 'latin1'); }

const GLYPH = { space: ' ', hyphen: '-', period: '.', comma: ',', colon: ':', semicolon: ';', parenleft: '(', parenright: ')', bracketleft: '[', bracketright: ']', quotesingle: "'", quotedbl: '"', quoteleft: '‘', quoteright: '’', quotedblleft: '“', quotedblright: '”', quotesinglbase: '‚', quotedblbase: '„', guillemotleft: '«', guillemotright: '»', guilsinglleft: '‹', guilsinglright: '›', endash: '–', emdash: '—', bullet: '•', ellipsis: '…', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl', slash: '/', ampersand: '&', question: '?', exclam: '!', percent: '%', dollar: '$', numbersign: '#', at: '@', plus: '+', equal: '=', less: '<', greater: '>', underscore: '_', asterisk: '*', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', degree: '°', section: '§', Euro: '€', germandbls: 'ß', oslash: 'ø', Oslash: 'Ø', lslash: 'ł', Lslash: 'Ł', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', dotlessi: 'ı', eth: 'ð', thorn: 'þ', minus: '−', multiply: '×', mu: 'µ' }, MARK = { grave: '\u0300', acute: '\u0301', circumflex: '\u0302', tilde: '\u0303', macron: '\u0304', breve: '\u0306', dotaccent: '\u0307', dieresis: '\u0308', ring: '\u030a', hungarumlaut: '\u030b', caron: '\u030c', cedilla: '\u0327', ogonek: '\u0328' };
const glyph = (name) => name.split('.')[0].split('_').map((n) => { if (n.length === 1) return n; if (Object.hasOwn(GLYPH, n)) return GLYPH[n]; const u = /^(?:uni([0-9A-F]{4})|u([0-9A-F]{4,6}))$/i.exec(n); if (u) { const c = parseInt(u[1] || u[2], 16); return c < 0x110000 ? String.fromCodePoint(c) : ''; } const m = /^([A-Za-z])(\w+)$/.exec(n); return m && Object.hasOwn(MARK, m[2]) ? (m[1] + MARK[m[2]]).normalize('NFC') : ''; }).join('');
const EASTERN = [[/^\/Uni.*(UCS2|UTF16)/, 'utf-16be'], [/^\/GBK|^\/GB-|^\/GBpc/, 'gbk'], [/RKSJ/, 'shift_jis'], [/^\/(ETen|B5pc|HKscs)/, 'big5'], [/^\/KSC/, 'euc-kr'], [/^\/EUC-/, 'euc-jp']];      // codings of East Asian writings that name the letters themselves
const BASE = {}, base = (t) => (BASE[t] ||= Array.from({ length: 256 }, (_, i) => from(t, Uint8Array.of(i))));
function readFont(o, val, data) {
  const f = { two: val(o.get('Subtype')) === '/Type0', map: null, table: null, coded: null, width: () => .5 }; const u = val(o.get('ToUnicode')), by = val(o.get('Encoding')); if (u && u.raw) { try { f.map = cmap(data(u).toString('latin1')); } catch { f.map = null; } }
  if (f.two) { if (by && by.raw) { try { const m = /begincodespacerange\s*<([0-9a-f]+)>/i.exec(data(by).toString('latin1')); if (m && m[1].length < 4) f.two = false; } catch { /* two, as usual */ } } else if (!f.map && typeof by === 'string') f.coded = EASTERN.find(([re]) => re.test(by))?.[1] ?? null; }
  if (val(o.get('Subtype')) !== '/Type0') { const e = by, name = e instanceof Map ? val(e.get('BaseEncoding')) : e; f.table = base(name === '/MacRomanEncoding' ? 'macintosh' : 'windows-1252').slice(); if (e instanceof Map) { let at = 0; for (const x of val(e.get('Differences')) || []) { const v = val(x); if (typeof v === 'number') at = v; else if (typeof v === 'string') { const g = glyph(v.slice(1)); if (g) f.table[at] = g; at++; } } }
    const first = val(o.get('FirstChar')) || 0, w = [].concat(val(o.get('Widths')) || []).map(val), scale = val(o.get('Subtype')) === '/Type3' ? Math.abs(val((val(o.get('FontMatrix')) || [])[0])) || 0 : .001; f.width = (c) => (w[c - first] > 0 && scale ? w[c - first] * scale : .5); }      // a Type 3 typeface has a measure of its own. This is how a browser writes a variable typeface into a PDF
  else { const d = val([].concat(val(o.get('DescendantFonts')) || [])[0]), W = new Map(), a = d instanceof Map ? [].concat(val(d.get('W')) || []).map(val) : [], dw = d instanceof Map ? val(d.get('DW')) : null; for (let i = 0; i < a.length;) { if (Array.isArray(a[i + 1])) { a[i + 1].forEach((x, j) => W.set(a[i] + j, val(x))); i += 2; } else { for (let c = a[i]; c <= a[i + 1] && c < a[i] + 70000; c++) W.set(c, a[i + 2]); i += 3; } } f.width = (c) => (W.get(c) ?? dw ?? 1000) * .001; }
  return f;
}
function cmap(s) {
  const m = new Map(), uni = (h) => { let t = ''; for (let i = 0; i + 3 < h.length; i += 4) t += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return t; };
  for (const b of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const x of b[1].matchAll(/<([0-9a-f\s]+)>\s*<([0-9a-f\s]*)>/gi)) m.set(parseInt(x[1].replace(/\s/g, ''), 16), uni(x[2].replace(/\s/g, '')));
  for (const b of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const x of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f\s]+)>|\[([^\]]*)\])/gi)) { const a = parseInt(x[1], 16), e = Math.min(parseInt(x[2], 16), a + 65535); if (x[3]) { const u = uni(x[3].replace(/\s/g, '')), h = u.slice(0, -1), l = u.charCodeAt(u.length - 1); for (let c = a; c <= e; c++) m.set(c, h + String.fromCharCode(l + c - a)); } else [...x[4].matchAll(/<([0-9a-f\s]+)>/gi)].forEach((y, i) => m.set(a + i, uni(y[1].replace(/\s/g, '')))); }
  return m.size ? m : null;
}
/* Follows the pen over one page. */
function draw(c, res, H, deep) {
  let out = '', tail = '\n', i = 0, size = 1, f = null, lead = 0, cs = 0, ws = 0, sc = 1, Tm = [1, 0, 0, 1, 0, 0], Lm = Tm, ctm = [1, 0, 0, 1, 0, 0], last = null; const stack = [], a = [], mul = (p, q) => [p[0] * q[0] + p[1] * q[2], p[0] * q[1] + p[1] * q[3], p[2] * q[0] + p[3] * q[2], p[2] * q[1] + p[3] * q[3], p[4] * q[0] + p[5] * q[2] + q[4], p[4] * q[1] + p[5] * q[3] + q[5]];
  const fonts = res instanceof Map ? H.val(res.get('Font')) : null, xo = res instanceof Map ? H.val(res.get('XObject')) : null, num = (v) => (typeof v === 'number' ? v : 0);
  const show = (t) => {
    if (!f) return; const M = mul(Tm, ctm), h = Math.hypot(M[2], M[3]) * Math.abs(size) || 1, wide = Math.hypot(M[0], M[1]), ux = M[0] / (wide || 1), uy = M[1] / (wide || 1), x = M[4], y = M[5];
    if (last) { const dx = x - last.x, dy = y - last.y, along = dx * ux + dy * uy, off = Math.abs(-dx * uy + dy * ux); if (off > .45 * Math.max(h, last.h)) { out += off > 1.75 * Math.max(h, last.h) ? '\n\n' : '\n'; tail = '\n'; } else if ((along > .16 * h || along < -.6 * h) && !/\s/.test(tail)) out += tail = ' '; }       // tail: the last sign. To ask the whole page for it would take the square of the time
    let w = 0; if (f.coded) { const g = from(f.coded, Buffer.from(t, 'latin1')); out += g; if (g) tail = g.at(-1); w = t.length / 2 * (size + cs) * sc; } else for (let k = 0; k < t.length; k += f.two ? 2 : 1) { const code = f.two ? (t.charCodeAt(k) << 8) | (t.charCodeAt(k + 1) || 0) : t.charCodeAt(k); let g = f.map ? f.map.get(code) : undefined; if (g === undefined) g = f.table ? f.table[code] : ''; if (g) { out += g; tail = g.at(-1); } else H.mute++; w += (f.width(code) * size + cs + (code === 32 && !f.two ? ws : 0)) * sc; }
    Tm = mul([1, 0, 0, 1, w, 0], Tm); const E = mul(Tm, ctm); last = { x: E[4], y: E[5], h };
  };
  const line = (x, y) => { Lm = mul([1, 0, 0, 1, x, y], Lm); Tm = Lm; };
  while (i < c.length && out.length < H.room) {
    const v = parse(c, i, false); if (v === undefined) break; if (stop <= i) { i++; continue; } i = stop; if (!(v instanceof Word)) { a.push(v); if (a.length > 400) a.shift(); continue; }
    switch (v.w) {
      case 'q': stack.push([ctm, f, size, lead, cs, ws, sc]); break; case 'Q': if (stack.length) [ctm, f, size, lead, cs, ws, sc] = stack.pop(); break; case 'cm': if (a.length >= 6) ctm = mul(a.slice(-6).map(num), ctm); break;
      case 'BT': Tm = Lm = [1, 0, 0, 1, 0, 0]; break; case 'Tf': size = num(a.at(-1)); f = fonts instanceof Map && typeof a.at(-2) === 'string' ? H.font(fonts.get(a.at(-2).slice(1))) : null; break; case 'TL': lead = num(a.at(-1)); break; case 'Tc': cs = num(a.at(-1)); break; case 'Tw': ws = num(a.at(-1)); break; case 'Tz': sc = num(a.at(-1)) / 100 || 1; break;
      case 'Td': line(num(a.at(-2)), num(a.at(-1))); break; case 'TD': lead = -num(a.at(-1)); line(num(a.at(-2)), num(a.at(-1))); break; case 'Tm': if (a.length >= 6) Tm = Lm = a.slice(-6).map(num); break; case 'T*': line(0, -lead); break;
      case 'Tj': if (a.at(-1) instanceof Str) show(a.at(-1).t); break; case "'": line(0, -lead); if (a.at(-1) instanceof Str) show(a.at(-1).t); break; case '"': ws = num(a.at(-3)); cs = num(a.at(-2)); line(0, -lead); if (a.at(-1) instanceof Str) show(a.at(-1).t); break;
      case 'TJ': if (Array.isArray(a.at(-1))) for (const x of a.at(-1)) if (x instanceof Str) show(x.t); else if (typeof x === 'number') Tm = mul([1, 0, 0, 1, -x / 1000 * size * sc, 0], Tm); break;
      case 'Do': { const x = xo instanceof Map && typeof a.at(-1) === 'string' ? H.val(xo.get(a.at(-1).slice(1))) : null; if (x instanceof Map && x.raw && H.val(x.get('Subtype')) === '/Form' && deep < 6) { try { out += '\n' + draw(H.data(x).toString('latin1'), H.val(x.get('Resources')) || res, H, deep + 1) + '\n'; last = null; } catch { /* a form that cannot be read is left out */ } } break; }
      case 'BI': { const e = c.indexOf('EI', i); if (e > 0) { let k = e; while (k > 0 && !(/\s/.test(c[k - 1]) && /[\s]|$/.test(c[k + 2] || ' '))) { k = c.indexOf('EI', k + 2); } i = k > 0 ? k + 2 : c.length; } break; }
    } a.length = 0;
  }
  return out;
}

/* ---- any file ------------------------------------------------------------------------------------- */

const tidy = (t) => t.replace(/\r\n?/g, '\n').replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/[\x00-\x08\x0b\x0e-\x1f\x7f\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^[ \n]+/, '').trimEnd();
/* A file that only a cloud keeps takes no room on the disk. To read it would fetch it over the network. Some drives never tell how much room a file takes; there nothing can be concluded. */
const tells = new Set(), elsewhere = (st) => { if (st.size <= 4096) return false; if (st.blocks > 0) tells.add(st.dev); return !st.blocks && tells.has(st.dev); }; for (const p of [process.execPath, __filename]) { try { elsewhere(fs.statSync(p)); } catch { /* then nothing is known */ } }
function text(file) {
  const ext = path.extname(file).toLowerCase(); if (!KNOWN.has(ext)) return { why: 'of a kind it does not read' };
  try {
    const st = fs.statSync(file); if (st.size > MOST) return { why: 'too large' }; if (elsewhere(st)) return { why: 'kept in a cloud and not on this computer' }; const b = fs.readFileSync(file); let t;
    if (ext === '.pdf') t = pdf(b); else if (ext === '.doc') t = doc(b); else if (PACKED[ext]) t = PACKED[ext](unpack(b), ext); else if (notText(b)) return { why: 'without text' }; else if (WEB.has(ext)) t = web(letters(b), ext !== '.html' && ext !== '.htm', ext === '.xml'); else if (ext === '.rtf') t = rtf(b.toString('latin1')); else t = letters(b);
    t = tidy(t); return /\S/.test(t) ? { text: t, time: st.mtimeMs, paged: ext === '.pdf' ? 'page' : /p$|^\.p[po]/.test(ext) ? 'slide' : null } : { why: ext === '.pdf' ? 'with only pictures of pages' : 'empty' };
  } catch (e) { return { why: e instanceof No ? e.message : ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? 'in use or not allowed' : e.code === 'ENOENT' ? 'no longer there' : 'damaged' }; }
}
module.exports = { text, KNOWN };
