# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Formation, the cipher of Vessel.

Written from scratch; nothing is imported.  DESIGN.md tells why it is built
as it is.  web/formation.js is the same cipher for the browser, and
tests/test_formation.py compares the two.

The cipher works on 21 cells of 32 bits, in three parts of seven cells:

    shown      This part meets the outside.  What is to be sealed goes in
               here, and what is sealed comes out here.
    working    This part is turned.  It is never shown.
    held       This part says how far the working part is turned.  It is
               never shown either.

A key fills the two hidden parts.

The cells go through round after round.  Every round is the same seven steps
in the same order.  "Combined" means bit by bit, by exclusive or.  "Turned"
means that the bits of a cell move round in a circle.

    1  within     Each cell is combined with two turned copies of itself, so
                  that one changed bit becomes three.
    2  beside     Each cell takes up another cell of its own part, so that a
                  change goes on from cell to cell.
    3  moved      The cells of the two hidden parts change places and are
                  turned.  No bit changes its value, but the next step now
                  joins other cells than it would have joined without this.
    4  joined     Three cells, one from each part, are combined in a ring.
                  The mark of the round goes in as well, so that no two
                  rounds are alike.
    5  mixed      The same three cells are added, "and"-ed and "or"-ed.  This
                  step and the last one keep the cells from being worked out
                  like a set of simple equations.
    6  gathered   All 21 cells are combined into one, and every hidden cell
                  takes that up, so that a change in any one cell reaches
                  all of them.
    7  turned     Each working cell is turned as far as its held cell says.
                  Then the parts change their work: the held part is shown
                  next, the shown part works next, and the working part is
                  held next.

A round loses nothing: two different sets of cells never become the same one.
tests/measure.py shows it by undoing rounds exactly.  The cipher itself never
runs backwards.  Whoever reads makes the same cells again, forward, from the
same key.

This cipher is new and has not been examined by anyone outside this project.
It must not be described as proven.
"""

MASK = 0xFFFFFFFF
CELLS = 7                    # cells in one part
PARTS = 3                    # shown, working, held
WORDS = CELLS * PARTS        # 21 cells in all
BLOCK = CELLS * 4            # 28 bytes: what the shown part holds at a time
KEY = 2 * BLOCK              # 56 bytes: a key fills the two hidden parts
ROUNDS = 21                  # seven steps times three parts; a choice, not a result

# How far cells are turned and moved.  These amounts were chosen here and
# checked by measurement (tests/measure.py), not taken from any table.
A1, A2 = 5, 14               # step 1: the two turns of a cell
B = (1, 9, 20)               # step 2: the turn of the other cell, for each part
STRIDE = (1, 3)              # step 2: how far on the other cell is, in even and in odd rounds
SHIFT = (0, 1, 3)            # step 3: how many places a cell moves, for each part
TURN = (0, 11, 23)           # step 3: how far it is turned, for each part

# What is being made: a mark, a key from a key, or a sealing.  Then the two
# bits that say "all has been taken in" and "now comes the closure".
FORM, DERIVE, SEAL = 1, 2, 3
END, CLOSE = 0x80000000, 0x40000000


def rotl(x, n):
    n &= 31
    return ((x << n) | (x >> (32 - n))) & MASK      # also right when n is 0; no branch on n


def _marks():
    """One mark for each round.  The first is 1.  Each later one is the one
    before it turned by 3, combined with the number of the round, plus 7."""
    out, m = [], 1
    for r in range(ROUNDS):
        if r:
            m = ((rotl(m, 3) ^ r) + 7) & MASK
        out.append(m)
    return out


MARKS = _marks()


def one_round(s, r):
    """The seven steps of round r, counted from 0.  Returns the new cells."""
    # 1 within: each cell with two turned copies of itself
    for j in range(WORDS):
        x = s[j]
        s[j] = x ^ rotl(x, A1) ^ rotl(x, A2)
    # 2 beside: each cell takes up the next one of its part in even rounds,
    #   the third one on in odd rounds
    t = STRIDE[r & 1]
    for p in range(PARTS):
        base, b = p * CELLS, B[p]
        for i in range(CELLS):
            s[base + i] ^= rotl(s[base + (i + t) % CELLS], b)
    # 3 moved: the cells of the hidden parts change places and are turned
    e = s[:CELLS] + [0] * (2 * CELLS)
    for p in (1, 2):
        base = p * CELLS
        for i in range(CELLS):
            e[base + (i + SHIFT[p]) % CELLS] = rotl(s[base + i], TURN[p])
    s = e
    # 4 joined: shown into working, working into held, held into shown; then
    #   the mark of the round into the first held cell
    for i in range(CELLS):
        a, b, c = s[i], s[CELLS + i], s[2 * CELLS + i]
        b ^= a
        c ^= b
        a ^= c
        s[i], s[CELLS + i], s[2 * CELLS + i] = a, b, c
    s[2 * CELLS] ^= MARKS[r]
    # 5 mixed: to the held cell is added where the other two differ; the shown
    #   cell changes where both others have a one, and then the working cell
    #   where at least one of the others has a one
    for i in range(CELLS):
        a, b, c = s[i], s[CELLS + i], s[2 * CELLS + i]
        c = (c + (a ^ b)) & MASK
        a ^= b & c
        b ^= a | c
        s[i], s[CELLS + i], s[2 * CELLS + i] = a, b, c
    # 6 gathered: all 21 cells combined into one, which every hidden cell
    #   takes up, each of them turned by another amount
    whole = 0
    for x in s:
        whole ^= x
    for i in range(CELLS):
        s[CELLS + i] ^= rotl(whole, 1 + 2 * i)
        s[2 * CELLS + i] ^= rotl(whole, 16 + 2 * i)
    # 7 turned: each working cell as far as its held cell says
    for i in range(CELLS):
        s[CELLS + i] = rotl(s[CELLS + i], s[2 * CELLS + i] & 31)
    # then the parts change their work: held is shown next, shown works next,
    # working is held next
    return s[2 * CELLS:] + s[:CELLS] + s[CELLS:2 * CELLS]


def mix(s, rounds=None):
    """All rounds, one after the other.  Only the tests ask for fewer."""
    for r in range(ROUNDS if rounds is None else rounds):
        s = one_round(s, r)
    return s


# ---- bytes and cells -------------------------------------------------------

def _cells(b):
    return [int.from_bytes(b[i:i + 4], "little") for i in range(0, len(b), 4)]


def _shown(s):
    return b"".join(x.to_bytes(4, "little") for x in s[:CELLS])


def _begin(key=None, moment=None):
    """Cells of zero, the moment in the shown part, the key in the hidden
    ones; then all rounds, and the key once more."""
    s = [0] * WORDS
    if moment is not None:
        if len(moment) != BLOCK:
            raise ValueError("a moment is 28 bytes")
        s[:CELLS] = _cells(moment)
    if key is not None:
        if len(key) != KEY:
            raise ValueError("a key is 56 bytes")
        s[CELLS:] = _cells(key)
    s = mix(s)
    if key is not None:
        _add_key(s, key)
    return s


def _add_key(s, key):
    """Combine the key with the hidden parts once more.  Without this, whoever
    had learned the cells could run the rounds backwards to the key."""
    for j, x in enumerate(_cells(key)):
        s[CELLS + j] ^= x


def _take(s, kind, data):
    """Take data in through the shown part, 28 bytes at a time, then end it.
    What is being made goes in first, so no two kinds can begin alike."""
    data = bytes([kind]) + bytes(data)
    n = len(data) - len(data) % BLOCK
    for at in range(0, n, BLOCK):
        for i, x in enumerate(_cells(data[at:at + BLOCK])):
            s[i] ^= x
        s = mix(s)
    last = data[n:] + b"\x01"
    last += bytes(BLOCK - len(last))
    for i, x in enumerate(_cells(last)):
        s[i] ^= x
    s[WORDS - 1] ^= END
    return mix(s)


def _give(s, n):
    """Give out n bytes: what is shown, again and again, all rounds between."""
    out = _shown(s)
    while len(out) < n:
        s = mix(s)
        out += _shown(s)
    return out[:n]


# ---- the four operations ---------------------------------------------------

def form(data, n=KEY):
    """A mark of data: the same data always gives the same mark, and the mark
    is not meant to be read backwards."""
    return _give(_take(_begin(), FORM, data), n)


def derive(key, label, n=KEY):
    """A key made from a key.  Every label gives another one, and none of them
    is meant to lead back to the key it was made from."""
    if isinstance(label, str):
        label = label.encode("utf-8")
    return _give(_take(_begin(key), DERIVE, label), n)


def seal(key, scope, plain, moment):
    """Seal plain under a key, within a scope, at a moment that never repeats.

    Returns moment + sealed form + closure.  The scope says where it belongs.
    It is not part of what comes out: whoever opens has to name the same one.

    This reference version is given its moment, so that it can be held against
    the browser's.  Whoever calls it must never give the same moment twice
    under one key: two sealings at one moment show the difference of their
    words.  The browser's seal() makes its own moment and cannot be given one.
    """
    if isinstance(scope, str):
        scope = scope.encode("utf-8")
    s = _take(_begin(key, moment), SEAL, scope)
    out = bytearray(moment)
    n = len(plain) - len(plain) % BLOCK
    for at in range(0, n, BLOCK):
        p = _cells(plain[at:at + BLOCK])
        for i in range(CELLS):
            s[i] ^= p[i]
        out += _shown(s)
        s = mix(s)
    rest = plain[n:]
    shown = _shown(s)
    out += bytes(a ^ b for a, b in zip(rest, shown))
    last = rest + b"\x01"
    last += bytes(BLOCK - len(last))
    for i, x in enumerate(_cells(last)):
        s[i] ^= x
    out += _close(s, key)
    return bytes(out)


def unseal(key, scope, sealed):
    """Make the same cells again and read; refuse anything that does not close."""
    if isinstance(scope, str):
        scope = scope.encode("utf-8")
    if len(sealed) < 2 * BLOCK:
        raise Unclosed("too short to be a sealed form")
    moment, body, closure = sealed[:BLOCK], sealed[BLOCK:-BLOCK], sealed[-BLOCK:]
    s = _take(_begin(key, moment), SEAL, scope)
    out = bytearray()
    n = len(body) - len(body) % BLOCK
    for at in range(0, n, BLOCK):
        c = _cells(body[at:at + BLOCK])
        for i in range(CELLS):
            out += (s[i] ^ c[i]).to_bytes(4, "little")
            s[i] = c[i]
        s = mix(s)
    rest = body[n:]
    shown = _shown(s)
    plain_rest = bytes(a ^ b for a, b in zip(rest, shown))
    out += plain_rest
    last = plain_rest + b"\x01"
    last += bytes(BLOCK - len(last))
    for i, x in enumerate(_cells(last)):
        s[i] ^= x
    if not same(_close(s, key), closure):
        raise Unclosed("this form does not close")
    return bytes(out)


def _close(s, key):
    """The closure: 28 bytes that nobody is meant to be able to make without
    the key."""
    _add_key(s, key)
    s[WORDS - 1] ^= CLOSE
    return _shown(mix(s))


def same(a, b):
    """Compare without stopping at the first difference, so that the time it
    takes does not tell where that is."""
    if len(a) != len(b):
        return False
    d = 0
    for x, y in zip(a, b):
        d |= x ^ y
    return d == 0


class Unclosed(Exception):
    """A sealed form that was changed, cut, or made under another key."""
