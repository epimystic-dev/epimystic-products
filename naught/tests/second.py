# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""What Naught reads and counts, checked by a second program that shares no line with it.   python tests/second.py

1  CSV files written by Python's csv module, in many ways, are read by Naught
2  .xlsx files made with zipfile from XML written by hand are read by Naught
3  count, sum, mean and middle of columns with holes, against fractions and statistics
4  what Naught gives back (CSV and .xlsx) is read by csv, zipfile and an XML parser
"""
import csv, datetime, io, json, os, random, shutil, statistics, subprocess, sys, tempfile, zipfile
import xml.etree.ElementTree as ET
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__)); R = random.Random(20261223); good = 0; bad = []
def ok(c, what):
    global good
    if c: good += 1
    else: bad.append(what)
def naught(what, files):
    p = subprocess.run(['node', os.path.join(HERE, 'read.js'), what, *files], capture_output=True, timeout=500)
    if p.returncode: raise SystemExit(p.stderr.decode('utf-8', 'replace')[-2000:])
    return json.loads(p.stdout.decode('utf-8'))
home = tempfile.mkdtemp(prefix='naught-test-')

# ---- 1. text ----
CELLS = ['a', 'Köln', 'मीरा', '東京', '🙂', '5" pipe', 'say "hi"', "l'été", 'a,b', 'c;d', 'e|f', 'g\th', 'two\nlines', 'two\r\nlines', '', '', '1,5', '1.234,56', '-', '0', 'x\\y', '""', '"', '  led', 'tail  ', 'null', 'Привет', 'שלום', 'a\u00a0b']
files, wants = [], []
for i in range(160):
    cols, sep, enc = R.randint(2, 7), R.choice(',;\t|'), R.choice(['utf-8', 'utf-8-sig', 'utf-16', 'utf-16-le', 'utf-16-be', 'utf-8'])
    rows = [[f'Name{c}' for c in range(cols)]] + [[(R.choice(CELLS) or 'k') if not c else R.choice(CELLS) for c in range(cols)] for _ in range(R.randint(4, 40))]
    f = os.path.join(home, f't{i}.csv'); escape = R.random() < .2
    with open(f, 'w', encoding=enc, newline='') as h:
        if escape: rows[1][cols - 1] = 'x"y"'; w = csv.writer(h, delimiter=sep, quoting=csv.QUOTE_ALL, doublequote=False, escapechar='\\', lineterminator=R.choice(['\r\n', '\n']))
        else: w = csv.writer(h, delimiter=sep, quoting=R.choice([csv.QUOTE_MINIMAL, csv.QUOTE_ALL, csv.QUOTE_NONNUMERIC]), lineterminator=R.choice(['\r\n', '\n', '\r']))
        w.writerows(rows)
    files.append(f); wants.append((rows, sep, enc, escape))
for got, (rows, *how) in zip(naught('cells', files), wants): ok(got == rows, f'CSV {how}: {str(got)[:300]} instead of {str(rows)[:300]}')
told = {'csv': len(files)}; print(f'{len(files)} CSV files written by Python in many ways: read as they were written')

# ---- 2. workbooks ----
esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
name = lambda c: (chr(64 + c // 26) if c >= 26 else '') + chr(65 + c % 26)
class Pipe(io.RawIOBase):                                              # cannot be wound back, so zipfile writes the sizes behind the data
    def __init__(self, f): self.f = f
    def writable(self): return True
    def write(self, b): return self.f.write(b)
def workbook(path, rows, kinds):
    x = R.choice(['', '', 'x:']); shared, use, since = [], R.random() < .6, R.random() < .2; first = datetime.date(1904, 1, 1) if since else datetime.date(1899, 12, 30); out = []; places = R.random() < .8
    def cell(r, c, v, k):
        ref = f' r="{name(c)}{r}"' if places else ''
        if v == '': return '' if places else f'<{x}c/>'
        if k == 'n': return f'<{x}c{ref}><{x}v>{v}</{x}v></{x}c>'
        if k == 'd': return f'<{x}c{ref} s="1"><{x}v>{(datetime.date.fromisoformat(v) - first).days}</{x}v></{x}c>'
        if k == 'p': return f"<{x}c{ref} s='2'><{x}v>{float(v[:-1]) / 100!r}</{x}v></{x}c>"
        if k == 'b': return f'<{x}c{ref} t="b"><{x}v>{int(v == "TRUE")}</{x}v></{x}c>'
        if use:
            if v not in shared: shared.append(v)
            return f'<{x}c{ref} t="s"><{x}v>{shared.index(v)}</{x}v></{x}c>'
        if R.random() < .3: return f'<{x}c{ref} t="str"><{x}f>A1&amp;""</{x}f><{x}v>{esc(v)}</{x}v></{x}c>'
        return f'<{x}c{ref} t="inlineStr"><{x}is><{x}t xml:space="preserve">{esc(v)}</{x}t></{x}is></{x}c>'
    for r, row in enumerate(rows, 1): out.append(f'<{x}row' + (f' r="{r}"' if places else '') + '>' + ''.join(cell(r, c, v, 't' if r == 1 else kinds[c]) for c, v in enumerate(row)) + f'</{x}row>')
    M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'; O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'; ns = f'xmlns:x="{M}"' if x else f'xmlns="{M}"'
    si = lambda s: f'<si><t xml:space="preserve">{esc(s)}</t></si>' if R.random() < .7 or len(s) < 2 else f'<si><r><t xml:space="preserve">{esc(s[:1])}</t></r><r><rPr><b/></rPr><t xml:space="preserve">{esc(s[1:])}</t></r></si>'
    parts = {'[Content_Types].xml': '<Types/>', 'xl/workbook.xml': f'<?xml version="1.0" encoding="UTF-8"?>\n<{x}workbook {ns} xmlns:r="{O}"><{x}workbookPr' + (' date1904="1"' if since else '') + f'/><{x}sheets><{x}sheet name="First &amp; only" sheetId="7" r:id="rId3"/></{x}sheets></{x}workbook>',
        'xl/_rels/workbook.xml.rels': f'<Relationships><Relationship Id="rId1" Type="{O}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="{O}/sharedStrings" Target="/xl/sharedStrings.xml"/><Relationship Id="rId3" Type="{O}/worksheet" Target="worksheets/data.xml"/></Relationships>',
        'xl/styles.xml': f'<styleSheet xmlns="{M}"><numFmts><numFmt numFmtId="170" formatCode="[$-407]d\\.\\ mmm\\ yy;@"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="{R.choice([14, 170])}"/><xf numFmtId="10"/></cellXfs></styleSheet>', 'xl/sharedStrings.xml': f'<sst xmlns="{M}">' + ''.join(map(si, shared)) + '</sst>', 'xl/worksheets/data.xml': f'<{x}worksheet {ns}><{x}dimension ref="A1"/><{x}sheetData>' + ('\n' if R.random() < .5 else '').join(out) + f'</{x}sheetData></{x}worksheet>'}
    how = R.choice([zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED]); order = list(parts); R.shuffle(order)
    with open(path, 'wb') as f, zipfile.ZipFile(Pipe(f) if R.random() < .5 else f, 'w', how) as z:
        for p in order: z.writestr(p, parts[p])
files, wants = [], []
for i in range(120):
    cols = R.randint(2, 30 if not i % 10 else 7); kinds = [R.choice('ttnndpb') for _ in range(cols)]; kinds[0] = 't'
    value = {'t': lambda: R.choice([c for c in CELLS if '\r' not in c]), 'n': lambda: R.choice(['', '0', str(R.randint(-9999, 99999)), repr(round(R.uniform(-50, 5000), R.randint(1, 4)))]), 'd': lambda: R.choice(['', (datetime.date(1905, 1, 1) + datetime.timedelta(R.randint(0, 60000))).isoformat()]), 'p': lambda: R.choice(['', f'{R.randint(1, 99)}%', f'{R.randint(1, 99)}.5%']), 'b': lambda: R.choice(['TRUE', 'FALSE', ''])}
    rows = [[f'Col {c}' for c in range(cols)]] + [[value[k]() if c else (value['t']() .strip() or 'k') for c, k in enumerate(kinds)] for _ in range(R.randint(3, 30))]; f = os.path.join(home, f'w{i}.xlsx'); workbook(f, rows, kinds); files.append(f); wants.append(rows)
plain = lambda rows: [[(str(int(float(v))) if v.endswith('.0') and v[:-2].lstrip('-').isdigit() else v) for v in r] for r in rows]
for f, got, rows in zip(files, naught('cells', files), wants): ok(got == plain(rows), f'{f}: {str(got)[:400]} instead of {str(plain(rows))[:400]}')
told['workbooks'] = len(files); print(f'{len(files)} workbooks made with zipfile from hand-made XML (packed or not, sizes before or behind the data, prefixes, shared, rich and inline texts, both calendars): read as they were written')

# ---- 3. figures ----
files, wants = [], []
for i in range(60):
    n, k = R.randint(20, 1500), R.randint(0, 3); vals = [None if R.random() < .12 else Fraction(R.randint(-90000, 900000) if i % 2 else R.randint(1000, 900000), 10 ** k) for _ in range(n)]
    put = lambda v: '' if v is None else (('-' if v < 0 else '') + str(abs(int(v * 10 ** k))).rjust(k + 1, '0')[: -k or None] + ('.' + str(abs(int(v * 10 ** k))).rjust(k + 1, '0')[-k:] if k else ''))
    f = os.path.join(home, f'f{i}.csv'); open(f, 'w', encoding='utf-8', newline='').write('Row,Amount\r\n' + ''.join(f'r{j},{put(v)}\r\n' for j, v in enumerate(vals))); files.append(f); wants.append((vals, k))
for got, (vals, k) in zip(naught('figures', files), wants):
    have = [v for v in vals if v is not None]; lo, hi, u = min(have), max(have), len(vals) - len(have); low, high = have + [lo] * u, have + [hi] * u; [[_, unit, count, total, mean, middle, *skip]] = got; q = lambda v: Fraction(int(v[0]), int(v[1])) / 10 ** unit
    ok([int(count[0][0]), int(count[1][0])] == [len(vals)] * 2, 'count'); ok([q(v) for v in total] == [sum(low), sum(high)], 'sum'); ok([q(v) for v in mean] == [sum(low) / len(low), sum(high) / len(high)], 'mean'); ok([q(v) for v in middle] == [statistics.median(low), statistics.median(high)], 'middle')
    ok(int(skip[0][0]) == len(have) and [q(v) for v in skip[1:]] == [sum(have), sum(have) / len(have), statistics.median(have)], 'what a spreadsheet says')
told['columns'] = len(files); print(f'{len(files)} columns of up to 1500 values with holes: count, sum, mean and middle, least and greatest, equal to fractions and statistics')

# ---- 4. what is given back ----
files = [shutil.copy(os.path.join(HERE, '..', 'examples', f), home) for f in ('club.csv', 'fields.csv', 'shop.csv')]; NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
for f, want in zip(files, naught('back', files)):
    source = open(f, encoding='utf-8', newline='').read(); sep = ';' if ';' in source.split('\n')[0] else ','; old = list(csv.reader(io.StringIO(source, newline=''), delimiter=sep))
    with open(f + '.back.csv', encoding='utf-8-sig', newline='') as h: got = list(csv.reader(h, delimiter=sep))
    ok(got == want, f'{f}: CSV given back'); keep = [i for i, n in enumerate(got[0]) if not n.endswith(': kind')]; ok([[r[i] for i in keep] for r in got] == old, f'{f}: the same cells in the same places'); ok(all(r[i] for r in got for i in range(len(r)) if i not in keep), f'{f}: no empty place in the new columns')
    with zipfile.ZipFile(f + '.back.xlsx') as z: ok(z.testzip() is None, 'the zip is whole'); names = z.namelist(); [ET.fromstring(z.read(p)) for p in names]; sheet = ET.fromstring(z.read('xl/worksheets/sheet1.xml')); styles = ET.fromstring(z.read('xl/styles.xml'))
    formats = [int(x.get('numFmtId')) for x in styles.find('m:cellXfs', NS)]; rows = []
    for r in sheet.find('m:sheetData', NS):
        row = [''] * len(want[0])
        for c in r:
            i = 0
            for l in c.get('r').rstrip('0123456789'): i = i * 26 + ord(l) - 64
            v, t = c.find('m:v', NS), c.find('m:is/m:t', NS); row[i - 1] = t.text if t is not None else (datetime.date(1899, 12, 30) + datetime.timedelta(int(v.text) + (1 if int(v.text) < 60 else 0))) if formats[int(c.get('s') or 0)] == 14 else Fraction(v.text)
        rows.append(row)
    def alike(a, b):                                                   # a: from the workbook, b: the text it had
        if isinstance(a, datetime.date): return a == (datetime.date.fromisoformat(b) if b[4:5] == '-' else datetime.date(*map(int, reversed(b.split('.')))))
        if isinstance(a, Fraction): return a == Fraction(b.replace(',', '.'))
        return a == b
    ok(len(rows) == len(want) and all(alike(a, b) for r, w in zip(rows, want) for a, b in zip(r, w)), f'{f}: workbook given back: ' + str([(a, b) for r, w in zip(rows, want) for a, b in zip(r, w) if not alike(a, b)][:4]))
    kinds = {type(a).__name__ for r in rows for a in r}; ok('Fraction' in kinds and 'date' in kinds, 'numbers are numbers and dates are dates')
print('the three examples given back as CSV and as .xlsx: read by csv, zipfile and an XML parser, the same cells, numbers as numbers, dates as dates')

shutil.rmtree(home, ignore_errors=True)
if not bad: json.dump({**told, 'checks': good}, open(os.path.join(HERE, '..', 'results', 'second.json'), 'w'))
print(f'\n{len(bad)} FAILED, for example:\n' + '\n'.join(bad[:5]) if bad else f'\n{good} checks, all held'); sys.exit(1 if bad else 0)
