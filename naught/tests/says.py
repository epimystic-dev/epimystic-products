# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Every sentence that Naught says about a table, read back and counted again in the raw cells.   python tests/says.py [tables] [seed]

1  tables made by chance, with holes that follow one or several rules, with exceptions: is every rule, every number of rows and
   every exception true, and is nothing said to be "exactly" so that is not?
2  columns with one or two signs in them (999, -1, 1900-01-01): are the reasons true? "They go from 18 to 87", "Nothing comes
   between 5 and 9", "Below zero there is only -99 beside it."
It shares no line with the program: it knows only the sentences and the cells.
"""
import datetime, json, os, random, re, subprocess, sys, tempfile
from collections import Counter
HERE = os.path.dirname(os.path.abspath(__file__)); n = int(sys.argv[1]) if len(sys.argv) > 1 else 3000; R = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 20261224); bad, seen = {}, Counter()
def no(what, *a): bad.setdefault(what, []).append(a)
def ask(texts):
    with tempfile.TemporaryDirectory(prefix='naught-says-') as d:
        f = os.path.join(d, 'in.json'); json.dump(texts, open(f, 'w', encoding='utf-8')); p = subprocess.run(['node', os.path.join(HERE, 'read.js'), 'says', f], capture_output=True, timeout=600)
    if p.returncode: raise SystemExit(p.stderr.decode('utf-8', 'replace')[-1500:])
    return json.loads(p.stdout.decode('utf-8'))
day = lambda a, k: (datetime.date.fromisoformat(a) + datetime.timedelta(R.randint(0, k))).isoformat(); COUNT = r'([\d\u202f]+|one)'; whole = lambda s: 1 if s in ('one', 'once') else int(s.split()[0].replace('\u202f', '')); bare = lambda s: s.strip('“”')
def val(s):
    s = bare(s)
    if re.fullmatch(r'-?\d+(\.\d+)?', s): return float(s)
    try: return datetime.date.fromisoformat(s).toordinal()
    except ValueError: return None

# ---- 1. rules ----
def column(m):
    few = R.sample(['open', 'closed', 'new', 'left', 'yes', 'no', 'North', 'South', 'pending', 'sold', 'offline'], R.randint(2, 6)); top = R.choice([5, 9, 40, 900])
    return R.choice([lambda: [R.choice(few) for _ in range(m)]] * 2 + [lambda: [str(R.randint(1, top)) for _ in range(m)], lambda: [day('2020-01-01', 2000) for _ in range(m)], lambda: [f'{R.uniform(1, 90):.2f}' for _ in range(m)], lambda: [f'w{R.randint(1, 9999)}' for _ in range(m)]])()
def table():
    m, w = R.randint(12, 130), R.randint(3, 7); T = [column(m) for _ in range(w)]
    for c in range(w):
        how, b = R.randint(0, 9), R.randrange(w); sign = R.choice(['', '', '', '-', 'n/a']); v = R.choice(T[b]); r = R.randrange(m); up = R.random() < .5; edge = sorted(T[b])[r]; some = [x for x in sorted(set(T[b])) if R.random() < .4]
        if b == c or how > 7: continue
        gone = [lambda i: R.random() < .2, lambda i: (T[b][i] == v) == (R.random() > .03), lambda i: (T[b][i] == v) == (R.random() > .03), lambda i: T[b][i] == v and R.random() > .04 or R.random() < .06, lambda i: (i >= r) == up and R.random() > .04, lambda i: T[b][i] >= edge and R.random() > .03, lambda i: T[b][i] != '' and R.random() > .03, lambda i: T[b][i] in some and R.random() > .03][how]
        T[c] = [sign if gone(i) else x for i, x in enumerate(T[c])]
    return '\n'.join(['\t'.join(f'Col{chr(65 + c)}' for c in range(w))] + ['\t'.join(r) for r in zip(*T)])
NIL = {'', '-', 'n/a'}
def holds(s, names, cells, no_):
    """a condition in words, and the rows in which it holds"""
    m = re.fullmatch(r'(?:the row is|from row|up to row) ([\d\u202f]+)(?: or later| or earlier| on)?', s)
    if m: later = s.startswith('from') or s.endswith('later'); return {i for i, q in enumerate(no_) if (q >= whole(m[1]) if later else q <= whole(m[1]))}
    m = re.match(r'(Col[A-Z]) is (.*)', s); col = [r[names.index(m[1])] for r in cells]; w = m[2]
    if w in ('empty', 'filled'): return {i for i, x in enumerate(col) if (x in NIL) == (w == 'empty')}
    if w.startswith('not '): return {i for i, x in enumerate(col) if x != bare(w[4:])}
    m = re.fullmatch(r'(.*) or (more|later|less|earlier)', w)
    if m: v = val(m[1]); return {i for i, x in enumerate(col) if x not in NIL and val(x) is not None and (val(x) >= v if m[2] in ('more', 'later') else val(x) <= v)}
    few = [bare(p) for p in re.split(r', | or ', w)]; return None if ' or another of ' in w else {i for i, x in enumerate(col) if x in few}
jobs = [table() for _ in range(n)]; LOOK = r'(empty|“[^”]*”|\S+)'
for j, t in zip(jobs, ask(jobs)):
    N, C, no_ = t['names'], t['cells'], t['no']
    for g in t['groups']:
        s = g['s']; where = lambda c, x: {i for i, q in enumerate(C) if q[c].strip() == x}; rows = {c: set(q) for c, q in g['rows']}; told = lambda m, k: bare(m[k]).replace('empty', '') if m[k] == 'empty' else bare(m[k])
        def exceptions(c, K, E):                                       # what goes against a rule has to be named, and nothing else
            named = [a for a, (cc, _) in zip(g['against'], g['rows']) if cc == c and a is not None]
            if sorted(K - E) != sorted(named[0] if named else []): no('exceptions', s, sorted(K - E), named)
        m = re.fullmatch(r'(.+?) (?:is|are) ' + LOOK + r' (exactly )?(where .*?|from row \S+ on|up to row \S+?)(?: \(' + COUNT + r' ?(?:rows)?(?: row)?\))?\.', s)
        if m:
            seen['exactly' if m[3] else 'where'] += 1; K = holds(re.sub('^where ', '', m[4]), N, C, no_)
            for name, own in re.findall(r'(Col[A-Z])(?: \(' + COUNT + r' ?(?:rows)?(?: row)?\))?', m[1]):
                c = N.index(name); E = where(c, told(m, 2)); k = whole(m[5] or own) if m[5] or own else None
                if K is None: continue
                if k is not None and len(E & K) != k: no('number of rows', s, name, len(E & K))
                if (E == K) != bool(m[3]) and ' and ' not in m[1]: no('exactly', s, len(E), len(K))
                if m[3] and E != K: no('exactly', s)
                if len(K - E) * 10 > len(K): no('more than one in ten against it', s)
                exceptions(c, K, E)
            continue
        m = re.fullmatch(r'(.+?) (?:is|are) ' + LOOK + r' in (?:' + COUNT + r' )?more rows?(, although | where |, )?(.*)\.', s)
        if m:
            seen['more'] += 1; K = holds(m[5], N, C, no_) if m[5] and m[4] != ', although ' else None
            for c, q in rows.items():
                E = where(c, told(m, 2))
                if not q <= E or m[3] and len(q) != whole(m[3]): no('more rows', s)
                if K is not None: exceptions(c, K, E); no('more rows where', s) if not q <= K else None
                if m[4] == ', although ' and q & holds(m[5].replace(' is not ', ' is ') if ' is not ' in m[5] else re.sub(r' is (?!empty|filled)', ' is not ', m[5]) if not re.search('empty|filled|something|before|after|than', m[5]) else 'the row is 1 or earlier', N, C, no_): no('although', s)
            continue
        m = re.fullmatch(r'(.+?) (?:is|are) ' + LOOK + r' (together )?in ' + COUNT + r'( more)? rows?(?:, and in (?:all|' + COUNT + r') of them (.*))?\.', s)
        if m:
            seen['together' if m[3] else 'in'] += 1; cs = [N.index(x) for x in re.findall('Col[A-Z]', m[1])]; E = set.intersection(*[where(c, told(m, 2)) for c in cs])
            if m[5]: E = set.intersection(*[rows[c] for c in cs])             # some of these places were told of before
            if len(E) != whole(m[4]): no('in n rows', s, len(E))
            K = holds(m[7], N, C, no_) if m[7] else None
            if K is not None and len(E & K) != (whole(m[6]) if m[6] else len(E)): no('of them', s, len(E & K))
            continue
        m = re.fullmatch(r'(?:Here and there a place is (empty)|There are (empty) places in|' + LOOK + r' stands in)(?:: | )(.*)\.', s)
        if m:
            seen['list'] += 1
            for name, k in re.findall(r'(Col[A-Z]) \(' + COUNT + r'\)', m[4]):
                if len(where(N.index(name), '' if m[1] or m[2] else bare(m[3]))) < whole(k) or len(rows[N.index(name)]) != whole(k): no('a list', s)
            continue
        if re.fullmatch(r'.+ (?:is|are) ' + LOOK + r' in every row\.', s): seen['every row'] += 1; continue
        no('a sentence nobody can check', s)
sentences = sum(seen.values()); print(f'{n} tables, {sentences} sentences about their empty places and signs, counted again:', dict(seen))

# ---- 2. reasons ----
g = R.gauss; FORMS = [(lambda: str(round(g(48, 14))), ['999', '-1', '0', '99', '-9', '9999']), (lambda: f'{abs(g(40, 14)):.1f}', ['999', '0', '-1', '-99', '999.9']), (lambda: str(R.randint(1, 5)), ['9', '99', '-1', '0', '8']), (lambda: str(R.randint(1935, 2006)), ['1900', '9999', '0']), (lambda: day('1990-01-01', 12000), ['1900-01-01', '1970-01-01', '9999-12-31', '2000-01-01']), (lambda: str(max(0, round(g(0, 30)))), ['999', '-1']), (lambda: f'{R.uniform(5, 900):.2f}', ['0', '0.00', '999', '-1', '9999'])]
def planted():
    f, signs = R.choice(FORMS); some = R.sample(signs, R.choice([1, 1, 2])); share = R.choice([.01, .05, .2]); return [R.choice(some) if R.random() < share else f() for _ in range(R.choice([20, 60, 200, 600]))]
cols = [planted() for _ in range(2 * n)]; why = Counter()
for c, t in zip(cols, ask(['Row\tV\n' + '\n'.join(f'r{i}\t{x}' for i, x in enumerate(c)) for c in cols])):
    many = Counter(map(val, c))
    for q in t['groups']:
        m, w = re.match(r'V is (\S+) in ' + COUNT, q['s']), q['why']
        if not m or not q['open'] or not w: continue
        x = val(m[1]); out = re.search(r', leaving out (.*?)\.(?: |$)', w); left = {val(v) for v in re.split(r', | and ', out[1])} if out else set(); others = [v for v in many if v != x and v not in left]; w = re.sub(r', leaving out .*?\.(?= |$)', '.', w); say = lambda ok, what: ok or no(what, q['s'], q['why'])
        say(many[x] == whole(m[2]) or ' more row' in q['s'], 'how often'); span = [min(others), max(others)]; far = min(abs(x - v) for v in others)
        if (k := re.match(r'It (lies far|stands apart) from (?:all )?the others\. They go from (\S+) to (\S+)\.', w)): why['far'] += 1; say([val(k[2]), val(k[3])] == span and (k[1] == 'lies far') == (far >= (span[1] - span[0]) / 2), 'far')
        elif w.startswith('Nothing else in this column is below zero'): why['below zero'] += 1; say(min(others) >= 0, 'below zero')
        elif (k := re.match(r'Below zero there (?:is|are) only (.*) beside it\.', w)): why['below zero, two'] += 1; say({v for v in many if v < 0} == {val(v) for v in re.split(r', | and ', k[1])} | {x}, 'only these below zero')
        elif (k := re.match(r'Nothing comes between (\S+) and (\S+)\. The others go from (\S+) to (\S+)\.', w)): why['gap'] += 1; a, b = sorted([val(k[1]), val(k[2])]); say(not any(a < v < b for v in many) and [val(k[3]), val(k[4])] == span, 'a gap')
        elif (k := re.match(r'Nothing comes between it and (\S+), the next larger value\.', w)): why['zero alone'] += 1; say(val(k[1]) == min(v for v in others if v > x), 'the next larger')
        elif (k := re.match(r'(?:It|Zero) stands ([\d\u202f]+) times\. (?:The values next to it stand at most|No small value beside it stands more than) (once|[\d\u202f]+ times)\.', w)):
            why['often'] += 1; asked = {val(z[1]) for y in t['groups'] if y['open'] and (z := re.match(r'V is (\S+) in ', y['s']))}; near = [v for v in sorted(others) if v < x and v not in asked][-1:] + [v for v in sorted(others) if v > x and v not in asked][:1]; say(many[x] == whole(k[1]) and all(many[v] <= whole(k[2]) for v in near), 'the values next to it')
        elif (k := re.match(r'(?:It|Zero) stands ([\d\u202f]+) times\. (?:The values next to it stand nowhere\.)?', w)): why['often'] += 1; say(many[x] == whole(k[1]), 'it stands')
        else: no('a reason nobody can check', q['s'], w)
print(f'{2 * n} columns with signs in them, {sum(why.values())} reasons, counted again:', dict(why))
if not bad: json.dump({'tables': n, 'sentences': sentences, 'columns': 2 * n, 'reasons': sum(why.values())}, open(os.path.join(HERE, '..', 'results', 'says.json'), 'w'))
print('\n' + '\n'.join(f'{len(v)} FALSE: {k}: ' + ' | '.join(str(x)[:300] for x in v[0]) for k, v in bad.items()) if bad else f'\n{sentences + sum(why.values())} sentences, all of them true'); sys.exit(1 if bad else 0)
