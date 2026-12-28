# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Tests of the cipher.  Run:  python vessel/tests/test_formation.py

They check that the cipher does what it says: reads back what it sealed,
refuses anything changed, and is the same in Python and in the browser.
They do not and cannot prove that it is secure.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
sys.dont_write_bytecode = True     # leave no cache folder beside the code
import formation as F

passed = failed = 0


def check(name, ok, note=""):
    global passed, failed
    if ok:
        passed += 1
    else:
        failed += 1
    print(("  ok    " if ok else "  FAIL  ") + name + (("  " + note) if note else ""))


def fill(n, seed):
    return bytes((i * 37 + seed * 101 + (i >> 3)) & 255 for i in range(n))


key, moment = fill(56, 1), fill(28, 2)

print("reads back what it sealed")
ok = True
for n in list(range(0, 90)) + [200, 1000]:
    data = os.urandom(n)
    sealed = F.seal(key, "s", data, os.urandom(28))
    ok &= len(sealed) == n + 56 and F.unseal(key, "s", sealed) == data
check("every length from 0 to 89, and 200 and 1000 bytes", ok)

print("refuses anything changed")
data = fill(100, 5)
sealed = F.seal(key, "scope", data, moment)
refused = 0
for bit in range(len(sealed) * 8):
    changed = bytearray(sealed)
    changed[bit // 8] ^= 1 << (bit % 8)
    try:
        F.unseal(key, "scope", bytes(changed))
    except F.Unclosed:
        refused += 1
check("one bit changed anywhere", refused == len(sealed) * 8, f"{refused} of {len(sealed) * 8} refused")


def refuses(k, scope, s):
    try:
        F.unseal(k, scope, s)
    except F.Unclosed:
        return True
    return False


check("another scope", refuses(key, "scopf", sealed))
other = bytearray(key)
other[0] ^= 1
check("a key one bit away", refuses(bytes(other), "scope", sealed))
check("cut short", refuses(key, "scope", sealed[:-1]) and refuses(key, "scope", sealed[:60]))
check("lengthened", refuses(key, "scope", sealed + b"\x00"))

print("no two sealings alike")
a = F.seal(key, "scope", data, os.urandom(28))
b = F.seal(key, "scope", data, os.urandom(28))
diff = sum(bin(x ^ y).count("1") for x, y in zip(a[28:], b[28:])) / (8 * (len(a) - 28))
check("the same words sealed twice share nothing", 0.4 < diff < 0.6, f"{diff:.3f} of bits differ")

print("keys made from a key")
made = {F.derive(key, label) for label in ("a", "b", "a ", "", "member:1", "member:2")}
check("every label gives a key of its own", len(made) == 6)
check("it is not the key it was made from", F.derive(key, "a") != key)
k2 = bytes(other)
d = sum(bin(x ^ y).count("1") for x, y in zip(F.derive(key, "a"), F.derive(k2, "a"))) / 448
check("keys one bit apart give unrelated ones", 0.4 < d < 0.6, f"{d:.3f}")
d = sum(bin(x ^ y).count("1") for x, y in zip(F.form(b"a"), F.form(b"b"))) / 448
check("marks of near inputs are unrelated", 0.4 < d < 0.6, f"{d:.3f}")
check("a mark and a key made from a key differ where all else is empty",
      F.form(b"") != F.derive(bytes(56), b""))

print("what a sealed form looks like from outside")
stream = F.seal(key, "scope", bytes(60000), moment)[28:-28]   # sealing of nothing but zeros
ones = sum(bin(x).count("1") for x in stream) / (8 * len(stream))
check("ones and zeros in balance", abs(ones - 0.5) < 0.005, f"{ones:.4f}")
counts = [0] * 256
for x in stream:
    counts[x] += 1
exp = len(stream) / 256
chi = sum((c - exp) ** 2 / exp for c in counts)
check("all byte values equally common", 180 < chi < 340, f"chi-square {chi:.0f} (255 expected)")
runs = sum(1 for i in range(1, len(stream) * 8)
           if (stream[i // 8] >> (i % 8) & 1) != (stream[(i - 1) // 8] >> ((i - 1) % 8) & 1))
check("no pattern in the runs", abs(runs / (len(stream) * 8) - 0.5) < 0.005, f"{runs / (len(stream) * 8):.4f}")

print("the browser cipher is the same cipher")
try:
    got = json.loads(subprocess.run(["node", os.path.join(HERE, "vectors.js")],
                                    capture_output=True, text=True, check=True).stdout)
    same = True
    for n in [0, 1, 27, 28, 29, 55, 56, 57, 200, 1000]:
        d = fill(n, 3)
        same &= got[f"form{n}"] == F.form(d).hex()
        same &= got[f"derive{n}"] == F.derive(key, d).hex()
        same &= got[f"seal{n}"] == F.seal(key, f"scope/{n}", d, moment).hex()
    same &= got["form_long"] == F.form(b"vessel", 100).hex()
    check("30 marks, keys made from a key and sealings agree to the last bit", same)
    import hashlib
    digest = hashlib.sha256()                      # the digest is only a test tool
    for i in range(400):
        k, m = fill(56, i + 10), fill(28, i + 11)
        scope, words = fill((i * 7) % 61, i + 12), fill((i * 13) % 301, i + 13)
        digest.update(F.seal(k, scope, words, m))
        digest.update(F.derive(k, scope, 1 + (i % 120)))
        digest.update(F.form(words, 1 + (i % 120)))
    for i in range(300):
        s = F._cells(fill(84, i + 20))
        if i % 3 == 0:
            s[14:] = [x & ~31 & F.MASK for x in s[14:]]
        if i % 3 == 1:
            s[14:] = [x | 31 for x in s[14:]]
        s = F.mix(s, 1 + (i % 21))
        digest.update(b"".join(x.to_bytes(4, "little") for x in s))
    check("1,200 more cases of every shape, and 300 sets of bare cells at every count of rounds",
          got["many"] == digest.hexdigest())
    print("        browser cipher speed:", got["speed"])
except Exception as err:  # noqa: BLE001
    check("node ran the browser cipher", False, str(err))

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
