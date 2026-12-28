# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
# part of test.js: the same count once more, in another language and by another method.
#
# It gets rounds of days as JSON and gives back, for each, what it finds: the seal, the days drawn from the two halves, in
# how many draws the averages lie as far apart, whether the ends of the range are where they were said to be, and what the
# careful count says. read.py uses the same functions to read the sentences of the page back.
#
# Here no draw is visited and nothing is sorted. The sums of all draws are the powers of a polynomial: a day with the sum s is
# the factor 1 + x^s, and multiplying the factors gives how many draws have which sum. The polynomials are kept as very large
# whole numbers, 48 bits for each power. Fractions are exact, and both directions are counted, not one of them twice.
import hashlib, itertools, json, math, sys
from fractions import Fraction

BITS = 48
ONES = (1 << BITS) - 1
SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'


def seal(half):
    h = int.from_bytes(hashlib.sha256(b'avail-seal|' + bytes.fromhex(half)).digest(), 'big') >> (256 - 100)
    s = ''.join(SIGNS[(h >> (95 - 5 * i)) & 31] for i in range(20))
    return ' '.join(s[i:i + 5] for i in range(0, 20, 5))


def lots(root):
    n = 0
    while True:
        h = hashlib.sha256(b'avail-lot|' + root + n.to_bytes(2, 'big')).digest()
        for i in range(0, 32, 4):
            yield int.from_bytes(h[i:i + 4], 'big')
        n += 1


def ways_of(groups):
    """how many of each group are with the change: half, and in odd groups in turn one more and one less"""
    out = []
    for sign in (1, -1):
        k, s = [], sign
        for g in groups:
            if len(g) % 2:
                k.append((len(g) + s) // 2)
                s = -s
            else:
                k.append(len(g) // 2)
        if k not in out:
            out.append(k)
    return out


def draw(c):
    text = '/'.join(map(str, (c['days'], c['each'], c['skip'], '+'.join('.'.join(map(str, g)) for g in c['groups']))))
    source = lots(hashlib.sha256(b'avail-draw|' + bytes.fromhex(c['half']) + f"{text}|{c['first']}|{c['word']}".encode()).digest())

    def below(n):
        while True:
            x = next(source)
            if x < 2 ** 32 - 2 ** 32 % n:
                return x % n
    ways = ways_of(c['groups'])
    k = ways[below(len(ways))]
    w = [0] * (c['days'] // c['each'])
    for g, take in zip(c['groups'], k):
        o = list(g)
        for j in range(len(o) - 1, 0, -1):
            x = below(j + 1)
            o[j], o[x] = o[x], o[j]
        for j in o[:take]:
            w[j] = 1
    return w


def polynomials(c, w):
    """for every number of answered days and of days shared with the real draw: how many draws have which sum"""
    days = [[], []]
    for i, v in enumerate(c['values']):
        if v is not None and i % c['each'] >= c['skip']:
            days[0].append(i // c['each'])
            days[1].append(v)
    unit = math.gcd(*days[1]) or 1
    part = {}
    for p, v in zip(*days):
        m, s = part.get(p, (0, 0))
        part[p] = (m + 1, s + v // unit)
    total, sums = 0, {}
    for k in ways_of(c['groups']):
        state = {(0, 0): 1}
        for g, take in zip(c['groups'], k):
            nxt = {}
            for chosen in itertools.combinations(g, take):
                m = sum(part.get(p, (0, 0))[0] for p in chosen)
                shared = sum(part.get(p, (0, 0))[0] for p in chosen if w[p])
                s = sum(part.get(p, (0, 0))[1] for p in chosen)
                for (a, b), poly in state.items():
                    key = (a + m, b + shared)
                    nxt[key] = nxt.get(key, 0) + (poly << (s * BITS))
            state = nxt
        for key, poly in state.items():
            sums[key] = sums.get(key, 0) + poly
            total += poly % ONES
    M, S = len(days[1]), sum(v // unit for v in days[1])
    m1 = sum(part[p][0] for p in part if w[p])
    s1 = sum(part[p][1] for p in part if w[p])
    return unit, total, sums, M, S, m1, s1


def far(poly, d):
    """in how many draws the averages lie as far apart, if d is what the change adds on every day"""
    unit, total, sums, M, S, m1, s1 = poly
    if m1 in (0, M):
        return None
    d = Fraction(d, unit)
    all_ = S - d * m1
    real = abs((s1 - d * m1) / m1 - (all_ - (s1 - d * m1)) / (M - m1))
    n = 0
    for (m, shared), p in sums.items():
        if m in (0, M):
            n += p % ONES
            continue
        # a / m - (all - a) / (M - m) >= real, with a = s - d * shared, and the same on the other side
        width = Fraction(m * (M - m), M)
        high = math.ceil((real + all_ / (M - m)) * width + d * shared)
        low = math.floor((-real + all_ / (M - m)) * width + d * shared)
        if low >= high:
            n += p % ONES
            continue
        n += (p >> (max(0, high) * BITS)) % ONES
        if low >= 0:
            n += (p & ((1 << ((low + 1) * BITS)) - 1)) % ONES
    return n


def careful(c, w, told):
    """the fair bet: before each day the chance of 'with' is the share of all draws that go on like that"""
    hold, most, past = [1.0, 1.0], 1.0, []
    for t in range(told):
        v = [c['values'][i] for i in range(t * c['each'], (t + 1) * c['each']) if i % c['each'] >= c['skip'] and c['values'][i] is not None]
        if not v:
            continue
        go = [0, 0]
        for k in ways_of(c['groups']):
            for next_ in (0, 1):
                n = 1
                for g, take in zip(c['groups'], k):
                    known = [w[j] for j in g if j < t] + ([next_] if t in g else [])
                    rest = len(g) - len(known)
                    need = take - sum(known)
                    n *= math.comb(rest, need) if 0 <= need <= rest else 0
                go[next_] += n
        p = go[1] / sum(go)
        y = Fraction(sum(v), len(v))
        place = (sum(x < y for x in past) - sum(x > y for x in past)) / (len(past) + 1)
        for i, bold in enumerate((4, -4)):
            e = math.exp(bold * place)
            hold[i] *= (e if w[t] else 1) / (p * e + 1 - p)
        past.append(y)
        most = max(most, sum(hold) / 2)
    return min(1.0, 1 / most)


def main():
    out = []
    for c in json.load(sys.stdin):
        w = draw(c)
        poly = polynomials(c, w)
        r = {'seal': seal(c['half']), 'w': w, 'draws': poly[1], 'far': far(poly, 0), 'careful': careful(c, w, c['told'])}
        if c.get('edges') and r['far'] is not None:                    # the ends do not fit any more, and one step further in they do
            fits = lambda d: far(poly, d) * 20 > poly[1]
            r['ends'] = [not fits(c['edges'][0]), fits(c['edges'][0] + c['step']), not fits(c['edges'][1]), fits(c['edges'][1] - c['step'])]
        out.append(r)
    json.dump(out, sys.stdout)


if __name__ == '__main__':
    main()
