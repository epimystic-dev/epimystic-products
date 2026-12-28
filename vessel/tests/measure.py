# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Measurements of the rounds.  Run:  python vessel/tests/measure.py [search]

These measurements show that the rounds spread change and lose nothing.
They do not prove that the cipher is secure; nothing run here could.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.dont_write_bytecode = True     # leave no cache folder beside the code
import formation as F

MASK = F.MASK


def rotr(x, n):
    n &= 31
    return ((x >> n) | (x << (32 - n))) & MASK if n else x


def _inv_poly(terms):
    """Inverse of the turn-sum x -> XOR of rotl(x, t) over terms, as a function."""
    # x -> P(x) is linear over 32 bits; solve by building the 32x32 table.
    cols = []
    for bit in range(32):
        v = 0
        for t in terms:
            v ^= F.rotl(1 << bit, t)
        cols.append(v)
    # Gaussian elimination to invert
    rows = [(cols[b], 1 << b) for b in range(32)]
    basis = {}
    for v, tag in rows:
        for piv in sorted(basis, reverse=True):
            if v >> piv & 1:
                v ^= basis[piv][0]
                tag ^= basis[piv][1]
        if v == 0:
            raise ValueError("the turn-sum loses something")
        basis[v.bit_length() - 1] = (v, tag)
    # reduce to identity
    for piv in sorted(basis):
        v, tag = basis[piv]
        for low in sorted(basis):
            if low < piv and v >> low & 1:
                v ^= basis[low][0]
                tag ^= basis[low][1]
        basis[piv] = (v, tag)

    def inv(y):
        x = 0
        for piv, (v, tag) in basis.items():
            if y >> piv & 1:
                x ^= tag
        return x
    return inv


def undo_round(s, r):
    """The undoing of one round.  It exists only here, to show that nothing is
    lost; the cipher itself never runs it."""
    C = F.CELLS
    s = s[C:2 * C] + s[2 * C:] + s[:C]
    for i in range(C):
        s[C + i] = rotr(s[C + i], s[2 * C + i] & 31)
    terms = [0] + [1 + 2 * i for i in range(C)] + [16 + 2 * i for i in range(C)]
    whole_after = 0
    for x in s:
        whole_after ^= x
    whole = _inv_poly(terms)(whole_after)
    for i in range(C):
        s[C + i] ^= F.rotl(whole, 1 + 2 * i)
        s[2 * C + i] ^= F.rotl(whole, 16 + 2 * i)
    for i in range(C):
        a, b, c = s[i], s[C + i], s[2 * C + i]
        b ^= a | c
        a ^= b & c
        c = (c - (a ^ b)) & MASK
        s[i], s[C + i], s[2 * C + i] = a, b, c
    s[2 * C] ^= F.MARKS[r]
    for i in range(C):
        a, b, c = s[i], s[C + i], s[2 * C + i]
        a ^= c
        c ^= b
        b ^= a
        s[i], s[C + i], s[2 * C + i] = a, b, c
    e = s[:C] + [0] * (2 * C)
    for p in (1, 2):
        base = p * C
        for i in range(C):
            e[base + i] = rotr(s[base + (i + F.SHIFT[p]) % C], F.TURN[p])
    s = e
    t = F.STRIDE[r & 1]
    for p in range(F.PARTS):
        base, b = p * C, F.B[p]
        for i in reversed(range(C)):
            s[base + i] ^= F.rotl(s[base + (i + t) % C], b)
    inv1 = _inv_poly([0, F.A1, F.A2])
    return [inv1(x) for x in s]


def random_cells():
    return F._cells(os.urandom(4 * F.WORDS))


def nothing_lost(trials=300):
    for _ in range(trials):
        s = random_cells()
        r = os.urandom(1)[0] % F.ROUNDS
        if undo_round(F.one_round(list(s), r), r) != s:
            return False
    return True


def spread(rounds, samples=6):
    """For every one of the 672 bits: change it, run the rounds, count what changed.
    Returns (average share changed, lowest share for any one bit changed,
    number of (in, out) pairs that never changed)."""
    bits = 32 * F.WORDS
    never = [[True] * bits for _ in range(bits)] if samples >= 6 else None
    total, lowest = 0, 1.0
    for j in range(bits):
        flips = 0
        for _ in range(samples):
            s = random_cells()
            t = list(s)
            t[j // 32] ^= 1 << (j % 32)
            a = F.mix(list(s), rounds)
            b = F.mix(t, rounds)
            for k in range(F.WORDS):
                d = a[k] ^ b[k]
                flips += bin(d).count("1")
                if never is not None:
                    row = never[j]
                    while d:
                        low = d & -d
                        row[k * 32 + low.bit_length() - 1] = False
                        d ^= low
        share = flips / (samples * bits)
        total += share
        lowest = min(lowest, share)
    dead = sum(sum(row) for row in never) if never is not None else -1
    return total / bits, lowest, dead


def quick_spread(rounds, samples=2):
    bits = 32 * F.WORDS
    total, lowest = 0, 1.0
    for j in range(0, bits, 5):
        flips = 0
        for _ in range(samples):
            s = random_cells()
            t = list(s)
            t[j // 32] ^= 1 << (j % 32)
            a = F.mix(list(s), rounds)
            b = F.mix(t, rounds)
            flips += sum(bin(a[k] ^ b[k]).count("1") for k in range(F.WORDS))
        share = flips / (samples * bits)
        total += share
        lowest = min(lowest, share)
    return total / len(range(0, bits, 5)), lowest


def search(tries=60):
    """Try amounts; keep the set that spreads change soonest."""
    import random
    best = None
    for n in range(tries):
        a1, a2 = random.sample(range(1, 32), 2)
        b = tuple(random.sample(range(1, 32), 3))
        turn = (0,) + tuple(random.sample(range(1, 32), 2))
        F.A1, F.A2, F.B, F.TURN = a1, a2, b, turn
        try:
            _inv_poly([0, a1, a2])
        except ValueError:
            continue
        avg2, low2 = quick_spread(2)
        avg3, low3 = quick_spread(3)
        score = (low2 + low3, avg2)
        if best is None or score > best[0]:
            best = (score, (a1, a2), b, turn, (avg2, low2, avg3, low3))
            print(n, best, flush=True)
    return best


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "search":
        search(int(sys.argv[2]) if len(sys.argv) > 2 else 60)
        sys.exit()
    print("amounts", (F.A1, F.A2), F.B, F.STRIDE, F.SHIFT, F.TURN)
    print("marks of the rounds all different:", len(set(F.MARKS)) == F.ROUNDS)
    print("nothing lost (a round can be undone exactly):", nothing_lost())
    for n in (1, 2, 3, 4, 5, 6):
        avg, low, dead = spread(n)
        print(f"rounds {n}: average share changed {avg:.4f}, "
              f"lowest for one bit {low:.4f}, pairs never changed {dead} "
              f"(chance alone gives about {672 * 672 // 64})")
