# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Brings back what a set of Sheaf cards holds.  Written separately from sheaf.html, in plain Python,
so that the cards do not depend on one program.

    python restore.py                 asks for the cards, one after the other
    python restore.py a.txt b.txt     reads them from files

It asks for exactly the words on the cards.  It does not mend misread words; sheaf.html does.
Give it one card more than needed if you can: then it also says whether all of them fit together.
"""
import sys, hashlib, re

CON, VOW = "bdfghjklmnprstvz", "aiou"
EXP, LOG, x = [0] * 8190, [0] * 4096, 1
for i in range(4095):                                   # the field: 12 bits, x^12 + x^6 + x^4 + x + 1
    EXP[i] = EXP[i + 4095] = x; LOG[x] = i
    x <<= 1
    if x & 4096: x ^= 0x1053
mul = lambda a, b: EXP[LOG[a] + LOG[b]] if a and b else 0
div = lambda a, b: EXP[LOG[a] + 4095 - LOG[b]] if a else 0


def value(word):                                        # four letters, 12 bits
    a, b, c, d = word
    return CON.index(a) << 8 | VOW.index(b) << 6 | CON.index(c) << 2 | VOW.index(d)


def read(text):
    """Of a saved card only the words are read, not what stands before and after them."""
    own = [part.split("HOW TO BRING IT BACK")[0].split("WORDS")[-1] for part in text.split("EPIMYSTIC SHEAF")]
    v = []
    for n, w in enumerate(re.findall(r"[a-z]{4}|[a-z]+", " ".join(own).lower())):
        if not re.fullmatch("[%s][%s][%s][%s]" % (CON, VOW, CON, VOW), w):
            raise SystemExit('Row %d, word %d: "%s" is no word of a card. Compare it with the card once more.' % (n // 4 + 1, n % 4 + 1, w))
        v.append(value(w))
    if len(v) < 16: raise SystemExit("These are only %d words. A card has at least 16." % len(v))
    for i in range(4):                                  # the four last words make every card zero at these points
        s = 0
        for y in v: s = mul(s, EXP[i]) ^ y
        if s: raise SystemExit("A word on one of these cards is misread. Open sheaf.html, which finds it, or read the card again.")
    return card(v[:-4])


def card(v):
    return {"number": v[0] & 31, "need": (v[0] >> 5 & 15) + 1, "mark": v[1:3], "body": v[3:]}


def restore(cards):
    """Opens every set that is complete.  A set may give a card of another set, which is laid with the rest."""
    done, say = set(), lambda t: print(t, file=sys.stderr)
    while True:
        sets = {}
        for c in cards: sets.setdefault((tuple(c["mark"]), c["need"], len(c["body"])), []).append(c)
        for s in sets.values(): s[:] = [c for i, c in enumerate(s) if c not in s[:i]]           # the same card twice is one card
        count = lambda s: len({c["number"] for c in s})
        ready = [k for k, s in sets.items() if k not in done and count(s) >= k[1]]
        if not ready:
            for (mark, need, _), s in sets.items():
                if count(s) < need: say("One set still lacks %d of the %d cards it needs." % (need - count(s), need))
            raise SystemExit("These cards bring nothing back yet.")
        for k in ready:
            done.add(k)
            first = list({c["number"]: c for c in sets[k]}.values())[:k[1]]
            found = one_set(first)
            if any(curve(first, c["number"]) != c["body"] for c in sets[k]):
                raise SystemExit("Not all of these cards fit together, so at least one is not true. Nothing is shown. Open sheaf.html, which looks for it.")
            if isinstance(found, str): return found
            cards.append(found)


def curve(cards, x):
    """The value at number x, place by place, of the curve through these cards.  At 0 lies what they hold."""
    xs, out = [c["number"] for c in cards], []
    for w in range(len(cards[0]["body"])):
        s = 0
        for i, xi in enumerate(xs):
            p = cards[i]["body"][w]
            for j, xj in enumerate(xs):
                if i != j: p = mul(p, div(x ^ xj, xi ^ xj))
            s ^= p
        out.append(s)
    return out


def one_set(cards):
    body = curve(cards, 0)
    text, end = body[:-4], body[-4:]
    h = hashlib.sha256(b"sheaf-1" + b"".join(v.to_bytes(2, "big") for v in text)).digest()
    if [int.from_bytes(h[2 * i:2 * i + 2], "big") & 4095 for i in range(4)] != end: raise SystemExit("These cards do not pass the check. At least one of them is wrong.")
    bits = "".join(format(v, "012b") for v in text)
    kind, count = int(bits[:4], 2), int(bits[4:17], 2)
    if kind == 15:                                      # not a text but a card of another set, without its four last words
        v = [int(bits[17 + 12 * i:29 + 12 * i], 2) for i in range(count)]
        return card(v)
    digit, up, low = "0123456789", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"
    signs = [None, digit, digit + " -./:#", digit + "abcdef", digit + "ABCDEF", low + " .,-'\n", digit + low + " .-_",
             digit + up + " -", up + low + digit + " -", "".join(map(chr, range(32, 127))) + "\n"][kind]
    base = len(signs) if signs else 256                 # the text is one large number in this base
    number, v = int(bits[17:17 + (base ** count - 1).bit_length()], 2), []
    for _ in range(count): number, d = divmod(number, base); v.insert(0, d)
    return "".join(signs[i] for i in v) if signs else bytes(v).decode("utf-8")


def file(name):                                         # other programs may write two bytes for each letter; the first two tell
    with open(name, "rb") as f: b = f.read()
    return b.decode("utf-16" if b[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        cards = [read(file(f)) for f in sys.argv[1:]]
    else:
        cards = []
        print("Type the words of a card, then an empty line. After the last card, one more empty line.")
        while True:
            lines = []
            while True:
                line = input()
                if not line.strip(): break
                lines.append(line)
            if not lines: break
            cards.append(read(" ".join(lines)))
            print("Card %(number)d is whole. %(need)d of its set are needed." % cards[-1])
    sys.stdout.reconfigure(encoding="utf-8")
    print(restore(cards))
