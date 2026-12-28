# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
# part of test.js: reads the sentences of the page back, and holds each of them against the days themselves.
#
# It gets rounds as they are kept (the two halves, what was settled, the answers) and the sentences the page says about them. From the
# round alone it works out everything anew: the plan, the days, both averages, the chance, the range, the drift, what was left empty.
# The counting is that of second.py. Whatever a sentence says that is not so, or does not say, comes back as a fault.
import json, math, re, sys
from fractions import Fraction
import second
from second import careful, draw, far, polynomials, seal

SHAPE = {0: (1, 0), 1: (3, 1), 2: (4, 2), 3: (5, 3)}                   # days in a block, and how many of them are not counted


def plan_of(r):
    """the groups in which chance deals: the weeks, and in each week the free days by themselves; blocks lie in one group"""
    each, skip = SHAPE[r['lasts']]
    groups = [list(range(r['days'] // each))]
    if each == 1:
        groups = []
        for week in range(0, r['days'], 7):
            free = [i for i in range(week, week + 7) if (r['first'] + i + 3) % 7 in r['free']]
            groups += [g for g in ([i for i in range(week, week + 7) if i not in free], free) if g]
    return dict(days=r['days'], each=each, skip=skip, groups=groups, first=r['first'], half=r['half'], word=r['word'])


number = lambda s: float(s.replace(',', ''))
minutes = lambda s: sum(int(a) * (60 if b[0] == 'h' else 1) for a, b in re.findall(r'(\d+) (hours?|minutes?)\b', s))
mean = lambda l: sum(l) / len(l)


def amount(r, text, wide):
    """a difference as it is written: its size, its direction, and how far it may be off by rounding"""
    if text in ('no difference', 'hardly any difference'):
        return 0., 0, {'yesno': .005, 'words': .05}.get(r['kind'], .5 if r['unit'] in ('hours', 'o’clock') else max(wide / 50, .001) / 2)
    if r['kind'] == 'words':
        v, end = re.fullmatch(r'([\d.]+) steps? nearer to “(.*)”', text).groups()
        return float(v), 1 if end == r['words'][-1] else -1, .05
    up = 1 if re.search(r'\b(more|later)\b', text) else -1
    if r['kind'] == 'yesno':
        return number(text.split()[0]) / 100, up, .005
    return (minutes(text), up, .5) if r['unit'] in ('hours', 'o’clock') else (number(text.split()[0]), up, max(wide / 50, .001) / 2)


def check(r, say):
    bad = []
    no = lambda c, what: bad.append(what) if c else None
    text = ' '.join(s for s in [say['head'], say['chance'], say['range']] + say['more'] if s)
    c = plan_of(r)
    w = draw(c)
    each, skip = c['each'], c['skip']
    entries = {int(k): e for k, e in r['entries'].items()}
    raw = [entries[i]['v'] if i in entries else None for i in range(r['days'])]
    if r['unit'] == 'o’clock':                                         # the side of midnight that lies nearer to ordinary days
        middle = (r['usual']['lo'] + r['usual']['hi']) / 2
        raw = [None if v is None else min((v + 1440 * k for k in (-1, 0, 1, 2)), key=lambda x: abs(x - middle)) for v in raw]
    counted = [i for i in range(r['days']) if i % each >= skip]
    given = [i for i in counted if raw[i] is not None]
    on, off = ([raw[i] for i in given if w[i // each] == s] for s in (1, 0))
    name = lambda drawn: 'with' if bool(drawn) != r['turned'] else 'without'
    good = -r['way'] if r['turned'] else r['way']                      # in a turned round one looks for what is lost
    no(seal(r['half']) != r['seal'] or w[:len(r['said'])] != r['said'], 'the days or the seal')
    no(re.search(r'undefined|NaN|null|Infinity|\[object|  |(?<![\d.,])1 (days|entries|cases|pages|steps|minutes|hours)\b|\b0 of 0\b', text), 'not a sentence')

    lowest = min((raw[i] for i in given), default=0)
    second.BITS = 48 if r['days'] == 42 and each == 1 else 24           # room for the number of all draws; less room, less work
    second.ONES = (1 << second.BITS) - 1

    def chance(values, early):
        c['values'] = [None if v is None else round((v - lowest) * 1000) for v in values]      # differences do not care where counting begins
        poly = polynomials(c, w)
        n = far(poly, 0)
        return (poly, n, careful(c, w, len(w)) if early else None if n is None else n / poly[1])

    empty = [i for i in counted if i in entries and raw[i] is None]
    last = max(given, default=-1)
    early = 'counted more carefully' in text
    silent = sum(i > last for i in counted)
    if on and off and say['type'] != 'same':
        no(not early and (silent >= 3 or (r['ended'] is not None and any(i not in entries and r['told'][i // each] <= i - skip for i in counted if i // each < len(r['told'])))), 'should be counted more carefully')
        poly, n, p = chance(raw, early)
        said = re.search(r'chance alone would show as much in (up to )?((?:nearly )?every case|fewer than 1 of 1,000 cases|(\d+) of 100 cases)\.', say['chance'])
        no(not said, 'nothing about chance')
        if said:
            most = 1 if said[2].endswith('every case') else .001 if said[2][0] == 'f' else int(said[3]) / 100
            exact = Fraction(n, poly[1]) if not early else p
            no(exact > most + 1e-8 or (said[3] and exact <= most - .01 - 1e-8) or (said[2][0] == 'f' and not exact < Fraction(1, 1000)) or (said[2] == 'every case' and exact < 1 - 1e-8) or (said[2][0] == 'n' and not .99 < exact < 1), f'the chance is {float(exact)}')
            no((say['type'] == 'seen') != (float(exact) <= .05 + 1e-12), 'seen, or not')
        d, wide = mean(on) - mean(off), max(on + off) - min(on + off)
        if r['kind'] == 'yesno':
            m = re.search(r'On the days (\w+) .*?, yes on (\d+) of (\d+)\. On the others, on (\d+) of (\d+)\.', text)
            no(not m or m[1] != name(1) or [int(x) for x in m.groups()[1:]] != [sum(on), len(on), sum(off), len(off)], 'how often yes')
        else:
            m = re.search(r'On the days (\w+) (?:“.*?”|[^,]*), (.*?)\. ', say['head'] + ' ' + say['chance'] + ' ')
            v, up, off_by = amount(r, m[2], wide) if m else (0, 0, -1)
            no(not m or m[1] != name(1) or abs(v - abs(d)) > off_by + 1e-9 or (up and up != (1 if d > 0 else -1)) or (up and not v) or (m[2] == 'no difference') != (abs(d) < 1e-12), f'the difference is {d}')
        # the range: its ends as the text gives them, rounded outward, against the count for these ends
        lo, hi = say['lo'], say['hi']
        if lo is not None:
            low, high = (0, 1) if r['kind'] == 'yesno' else (1, len(r['words'])) if r['kind'] == 'words' else (None, None)
            fits = lambda x: far(poly, Fraction(x).limit_denominator(10 ** 6) * 1000) * 20 > poly[1]
            least, step = 2 * (wide if low is None else high - low) / min(len(on), len(off)), max(1e-3, wide / 4990)
            hard = (-math.inf, math.inf) if low is None else (mean([v - high for v in on] + [low - v for v in off]), mean([v - low for v in on] + [high - v for v in off]))
            for end, way, hard_end in ((lo, -1, hard[0]), (hi, 1, hard[1])):
                stop = hard_end if way < 0 else -hard_end
                zero = say['type'] == 'seen' and d * way < 0
                bound = abs(end - hard_end) < 1e-6 or (zero and end == 0)
                no(not bound and fits(end) and abs(abs(end - d) - least) > 1e-6, f'the range ends too early at {end}')
                no(not bound and abs(abs(end - d) - least) > 1e-6 and not fits(end - way * 2 * step), f'the range ends too late at {end}')
                no(abs(end - d) < least - 1e-6 and not bound, 'the range is too narrow')
            no(say['type'] == 'seen' and lo < 0 < hi, 'seen, and yet the opposite would fit')
            worth = r['worth'] if r['way'] > 0 else -r['worth']
            best, near = (hi, lo) if r['way'] > 0 else (-lo, -hi)
            no((say['type'] == 'small') != (say['type'] != 'seen' and best < r['worth']), 'less than would be worth it, or not')
            no(say['type'] == 'small' and say['head'] != ('If anything is lost without it, then probably less than would matter to you.' if r['turned'] else 'If it helps at all, then probably less than would be worth it to you.'), 'only in the direction hoped for, and only probably')
            m = re.search(r'(?:You wanted at least|You said it would matter from) .*?\. (That was probably reached|That was probably not reached|Whether it is that much stays open)\.', text)
            no(bool(m) != (say['type'] == 'seen') or (m and m[1] != ('That was probably reached' if near >= r['worth'] else 'Whether it is that much stays open' if best >= r['worth'] else 'That was probably not reached')), 'whether it is as much as was wanted')
        # the drift, and whether it disturbs
        parts = {s: ([raw[i] for i in given if w[i // each] == s and i < r['days'] / 2], [raw[i] for i in given if w[i // each] == s and i >= r['days'] / 2]) for s in (0, 1)}
        m = re.search(r'both kinds of days taken together: (.*?)\. (Early and late|The days \w+ it lay (later|earlier))', text)
        if m:
            moves = [mean(b) - mean(a) for a, b in parts.values()]
            v, up, off_by = amount(r, m[1], wide)
            place = [mean([i for i in given if w[i // each] == s]) for s in (0, 1)]
            rest = math.sqrt((sum((x - mean(on)) ** 2 for x in on) + sum((x - mean(off)) ** 2 for x in off)) / max(1, len(given) - 2))
            moved = mean(moves) * (place[1] - place[0]) / (r['days'] / 2)
            no(abs(v - abs(mean(moves))) > off_by + 1e-9 or (up > 0) != (mean(moves) > 0), f'the drift is {mean(moves)}')
            no((m[3] is None) != (abs(moved) < max(abs(d), rest / 2) / 4) and abs(abs(moved) - max(abs(d), rest / 2) / 4) > 1e-9, 'whether the drift disturbs')
            no(m[3] and (m[3] == 'later') != (place[1] > place[0]), 'later or earlier')
        # the empty days, taken as bad ones
        m = re.search(r'(Even if|If) (it|they) had gone as badly as your worst day, it would (?:not )?have been seen\.', text)
        no(bool(m) != bool(say['type'] == 'seen' and empty), 'the empty days taken as bad ones: said or not')
        if m:
            worst = (min if good > 0 else max)(raw[i] for i in given)
            p2 = chance([worst if i in empty else v for i, v in enumerate(raw)], early)[2]
            no((p2 <= .05) != (m[1] == 'Even if') or (m[2] == 'it') != (len(empty) == 1), f'the empty days taken as bad ones: {p2}')
    elif not (on and off):
        no(say['type'] != 'few', 'too few days')
    # that it does more than is seen may only be said as an if, and only where something could be compared
    often = 5 * sum(entries[i].get('did') is False for i in given) >= len(given) and say['type'] not in ('few', 'same')
    no('probably more' in text and not often or ('If it does something, then probably more than is seen here.' in text) != often, 'whether it is probably more than is seen')
    # what stands beside it
    m = re.search(r'(\d+) of (?:the )?(\d+) days?(?: that counts?)? (was|were) entered\.|(No day) was entered\.', text)
    no(not m or (int(m[1] or 0) != len(given)) or (m[3] == 'was') != (len(given) == 1) and not m[4] or (m[2] and int(m[2]) < len(given)), 'how many were entered')
    m = re.search(r'Left empty: (\w+) (\w+) it and (\w+) (\w+) it\.', text)
    left = [sum(w[i // each] == s for i in empty) for s in (1, 0)]
    no(bool(m) != bool(empty) or (m and ([0 if x == 'none' else int(x) for x in (m[1], m[3])] != left or m[2] != name(1) or m[4] != name(0))), 'what was left empty')
    for what, pattern in ((sum(entries[i].get('did') is False for i in given), r'On (one|\d+) of these days you did otherwise'), (sum('was' in entries[i] for i in given), r'(One|\d+) entr(?:y was|ies were) changed later')):
        m = re.search(pattern, text)
        no(bool(m) != bool(what) or (m and (1 if m[1].lower() == 'one' else int(m[1])) != what), pattern)
    return [f'{b}: {text}' for b in bad]


if __name__ == '__main__':
    json.dump([check(j['r'], j['say']) for j in json.load(sys.stdin)], sys.stdout)
