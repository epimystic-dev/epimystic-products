# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Reads the sentences of laws as a person would and judges rows by them.  Written apart from innate.js:
it knows nothing of its code, only the words.  tests/test.js compares both."""
import json, re, sys

NUM = {"no": 0, "one": 1, "two": 2, "three": 3, "four": 4}
WAYS = {"shade": ("dark", "light"), "form": ("round", "square", "pointed"), "size": ("large", "small")}
Q = r"(dark|light|round|square|pointed|large|small)"
W = r"(shade|form|size)"


def way(stone, w): return next(v for v in WAYS[w] if v in stone)


def judge(s, row):
    """One plain sentence, one row.  A stone is a set of three words."""
    s = s.strip().rstrip(".").lower()
    n = lambda q: sum(q in x for x in row)
    m = re.fullmatch
    if g := m(rf"there is at least one {Q} one", s): return n(g[1]) > 0
    if g := m(rf"there is no {Q} one", s): return n(g[1]) == 0
    if g := m(rf"there (?:is|are) exactly (\w+) {Q} ones?", s): return n(g[2]) == NUM[g[1]]
    if g := m(rf"there are at least (\w+) {Q} ones", s): return n(g[2]) >= NUM[g[1]]
    if g := m(rf"there (?:is|are) at most (\w+) {Q} ones?", s): return n(g[2]) <= NUM[g[1]]
    if g := m(rf"the number of {Q} ones is (even|odd)", s): return (n(g[1]) % 2 == 0) == (g[2] == "even")
    if g := m(rf"there are more {Q} ones than {Q} ones", s): return n(g[1]) > n(g[2])
    if g := m(rf"there are as many {Q} ones as {Q} ones", s): return n(g[1]) == n(g[2])
    if g := m(rf"the (first|last) one is {Q}", s): return bool(row) and g[2] in row[0 if g[1] == "first" else -1]
    if g := m(rf"the two ends (are alike|differ) in {W}", s):
        alike = not row or way(row[0], g[2]) == way(row[-1], g[2])
        return alike if g[1] == "are alike" else not alike
    if g := m(rf"(somewhere|no) two neighbours are alike in {W}", s):
        some = any(way(a, g[2]) == way(b, g[2]) for a, b in zip(row, row[1:]))
        return some if g[1] == "somewhere" else not some
    if g := m(rf"every {Q} one has (?:a|another) {Q} one beside it", s):
        return all(g[1] not in x or any(g[2] in row[j] for j in (i - 1, i + 1) if 0 <= j < len(row)) for i, x in enumerate(row))
    if g := m(rf"no two {Q} ones stand side by side", s): return not any(g[1] in a and g[1] in b for a, b in zip(row, row[1:]))
    if g := m(rf"no {Q} one stands beside a {Q} one", s):
        return not any((g[1] in a and g[2] in b) or (g[1] in b and g[2] in a) for a, b in zip(row, row[1:]))
    if g := m(rf"the {Q} ones stand together, with nothing between them", s):
        at = [i for i, x in enumerate(row) if g[1] in x]
        return not at or at[-1] - at[0] + 1 == len(at)
    if g := m(rf"no {Q} one stands anywhere after a {Q} one", s):
        return not any(g[1] in row[j] and g[2] in row[i] for i in range(len(row)) for j in range(i + 1, len(row)))
    if g := m(rf"the row is the same in {W} from both ends", s):
        l = [way(x, g[1]) for x in row]; return l == l[::-1]
    if g := m(rf"all are alike in {W}", s): return len({way(x, g[1]) for x in row}) <= 1
    if g := m(r"the number of stones is (even|odd)", s): return (len(row) % 2 == 0) == (g[1] == "even")
    if g := m(r"there are at least (\w+) stones", s): return len(row) >= NUM[g[1]]
    raise ValueError("I do not understand: " + s)


def flat(s, row):
    """Sentences as they are said up to depth five."""
    t = s.strip().rstrip(".")
    if g := re.fullmatch(rf"[Tt]ake away all but the {Q} ones: (.*)", t): return flat(g[2], [x for x in row if g[1] in x])
    if g := re.fullmatch(r"[Ee]ither (.*), or (.*), or both", t): return judge(g[1], row) or judge(g[2], row)
    if g := re.fullmatch(r"[Ii]f (.*), then (.*)", t): return not judge(g[1], row) or judge(g[2], row)
    try: return judge(t, row)
    except ValueError: pass
    for i in [g.start() for g in re.finditer(", and ", t)]:
        try: return judge(t[:i], row) and judge(t[i + 6:], row)
        except ValueError: pass
    raise ValueError("I do not understand: " + s)


def deep(lines, row):
    """Laws set in lines, each inner one further in."""
    def read(i, d):
        assert lines[i]["deep"] == d, "a line stands at the wrong depth"
        t = lines[i]["text"]
        if g := re.fullmatch(rf"Take away all but the {Q} ones:", t):
            f, i = read(i + 1, d + 1); return (lambda r: f([x for x in r if g[1] in x])), i
        if t == "Both are true:": f, i = read(i + 1, d + 1); h, i = read(i, d + 1); return (lambda r: f(r) and h(r)), i
        if t == "At least one of these is true:": f, i = read(i + 1, d + 1); h, i = read(i, d + 1); return (lambda r: f(r) or h(r)), i
        if t == "If this is true:":
            f, i = read(i + 1, d + 1); assert lines[i] == {"deep": d, "text": "then this is true:"}
            h, i = read(i + 1, d + 1); return (lambda r: not f(r) or h(r)), i
        return (lambda r: judge(t, r)), i + 1
    f, end = read(0, 0); assert end == len(lines)
    return f(row)


out = {"laws": 0, "rows": 0, "wrong": []}
for law in json.load(sys.stdin):
    out["laws"] += 1
    for row, held in law["rows"]:
        r = [set(x) for x in row]; out["rows"] += 1
        got = [deep(law["lines"], r)] + ([flat(law["says"], r)] if law["flat"] else [])
        if any(g != held for g in got) and len(out["wrong"]) < 5: out["wrong"].append([law["says"], row, held])
print(json.dumps(out))
