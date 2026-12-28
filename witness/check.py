# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Checks a Witness record, or one entry shown alone, without the program that wrote it.  It was written
from the part "How a record is closed" of README.md alone, so that no record depends on one program.
An examiner added later that it sees through other line ends, and that the numbers must run on.

    python check.py record.txt                   does the record hold, and what are its eight words
    python check.py record.txt 17 kimuba ...     do these eight words hold the first 17 entries
    python check.py message.txt 17 kimuba ...    does one entry shown alone hold, and in these words
    python check.py --json                       the same for a list of records and messages, for tests

The number you say is tried first and then every other, which takes about a second for each.
"""
import base64, contextlib, functools, hashlib, io, json, re, sys

EIGHT = "[a-z]{6}(?: [a-z]{6}){7}"
# One entry shown alone, exactly as it must stand.  The lines of an entry begin with three blanks, so that
# nothing written into it can pass for the lines below it.
MESSAGE = re.compile(r"""EPIMYSTIC WITNESS 1, ONE ENTRY
(
([1-9]\d*)  [a-z]+(?: [a-z]+)?  \d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d
(?:   .*\n)*)
Entry ([1-9]\d{0,19}) of ([1-9]\d{0,19}), held in these words:
(%s)

before ([0-9a-f]{64})
((?:beside [0-9a-f]{64}\n)*)""" % EIGHT, re.ASCII)

# The first byte keeps marks (0), tops (1) and heads (2) apart, so that none can pass for another.
sha = lambda *parts: hashlib.sha256(b"".join(parts)).digest()
head = lambda n, top_of_all: sha(b"\2", n.to_bytes(8, "big"), top_of_all)
left = lambda n: 1 << (n - 1).bit_length() - 1          # how many of n marks the left part takes

def top(marks):
    if len(marks) == 1: return marks[0]
    k = left(len(marks))
    return sha(b"\1", top(marks[:k]), top(marks[k:]))

def way(i, n):                                          # from mark i up to the top of n, lowest first: is i on the left
    if n == 1: return []
    k = left(n)
    return way(i, k) + [True] if i <= k else way(i - k, n - k) + [False]

@functools.lru_cache(maxsize=None)                      # slow on purpose, so no head is counted twice
def words(of_head):
    bits = int.from_bytes(hashlib.pbkdf2_hmac("sha256", of_head, b"Epimystic Witness 1", 1 << 20, 18), "big")
    six = [bits >> place & 63 for place in range(138, -1, -6)]
    said = "".join("bdfghjklmnprstvz"[v >> 2] + "aiou"[v & 3] for v in six)
    return " ".join(said[i:i + 6] for i in range(0, 48, 6))

def put_right(data):
    """The same file with one byte 10 at the end of every line and nothing before the first, as Witness
    writes it.  Git and some editors change that, and then nothing holds although no word was touched."""
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"): data = data.decode("utf-16", "replace").encode()
    elif data[:3] == b"\xef\xbb\xbf": data = data[3:]
    return data.replace(b"\r\n", b"\n").replace(b"\r", b"\n").rstrip(b"\n") + b"\n"

def record(data):
    """Gives back whether the first line is exact, which entries hold, their marks, what is left over, and
    the places whose number is another one."""
    first, end, rest = data.partition(b"\n")
    holds, marks, before, at, other = [], [], bytes(32), 0, []
    for line in re.finditer(rb"(?m)^closed .*\n", rest):
        if not rest.startswith(b"\n%d  " % (len(marks) + 1), at): other.append(len(marks) + 1)
        exact = before and b"closed %s\n" % sha(b"\0", before, rest[at:line.start()]).hex().encode()
        holds.append(line[0] == exact)
        # The next entry goes on from the mark that is written here, not from the right one, so that only the
        # entry that was changed is named.  A line that is not exact has no mark to go on from.
        before = bytes.fromhex(line[0][7:71].decode()) if re.fullmatch(rb"closed [0-9a-f]{64}\n", line[0]) else None
        marks.append(before); at = line.end()
    return first + end == b"EPIMYSTIC WITNESS 1\n", holds, marks, rest[at:], other

def message(data):
    """Gives back the place of the entry, the number of entries and the words, or None if anything is wrong."""
    try: found = MESSAGE.fullmatch(data.decode("utf-8"))
    except UnicodeDecodeError: return None
    if not found: return None
    text, place, i, n, said, before, beside = found.groups()
    if place != i or i == "1" and before != "0" * 64: return None
    i, n, beside = int(i), int(n), [bytes.fromhex(side) for side in beside.split()[1::2]]
    if not i <= n < 1 << 64 or len(beside) != len(way(i, n)): return None       # the head has 8 bytes for n
    up = sha(b"\0", bytes.fromhex(before), text.encode("utf-8"))
    for on_left, side in zip(way(i, n), beside): up = sha(b"\1", up, side) if on_left else sha(b"\1", side, up)
    return (i, n, said) if words(head(n, up)) == said else None

def answer(item):
    """One question of a program.  What is not base64 counts as an empty file."""
    try: data = base64.b64decode(item["proof"] if "proof" in item else item["record"])
    except ValueError: data = b""
    if item.get("tell"):                                # what a person would be told about this file
        with contextlib.redirect_stdout(io.StringIO()) as told: good = tell(data, item.get("number"), item.get("said"))
        return {"good": good, "told": told.getvalue()}
    if "proof" in item:
        i, n, said = message(data) or (None, None, None)
        return {"holds": i is not None, "entry": i, "of": n, "words": said}
    exact, holds, marks, rest, other = record(data)
    whole = exact and all(holds) and not rest
    end = head(len(marks), top(marks)) if whole and marks else None
    return {"whole": whole, "entries": len(holds), "holds": holds, "numbers": not other, "head": end and end.hex(),
            "words": words(end) if end and item.get("words") else None}

def tell_message(data, number, said):
    found = message(data)
    if not found:
        print("This message does not hold. Something in it was changed, or it was not copied exactly.")
        return False
    print("This message holds. Entry %d of %d, its marks and these words belong together:\n%s" % found)
    same = not said or said == found[2] and number in (None, found[1])
    if not said: print("The message alone cannot show whether these words were given away earlier.")
    else: print("They are the words you gave." if same else "They are not the number and the words you gave.")
    return same

def tell_record(data, number, said):
    exact, holds, marks, rest, other = record(data)
    bad = [i for i, good in enumerate(holds, 1) if not good]
    whole = exact and not bad and not rest and not other
    print("The first line is exact." if exact else "The first line is not exact.")
    print("Entries: %d." % len(holds), "These do not hold: %s." % ", ".join(map(str, bad)) if bad else "Every entry holds.")
    if other and not bad: print("The numbers do not run on: another one stands at place %s." % ", ".join(map(str, other)))
    print("Something stands after the last closed entry." if rest else "Nothing stands after the last closed entry.")
    print("The record holds." if whole else "The record does not hold.")
    if whole and marks: print(len(marks), words(head(len(marks), top(marks))))
    print("The file alone cannot show whether everything was written anew, or whether entries are missing at the end. "
          "Only words that were given away earlier can.")
    if not said: return whole
    sound = bad[0] - 1 if bad else len(marks)           # words can hold nothing beyond an entry that does not hold
    tries = sorted(range(sound, 0, -1), key=lambda n: n != number)                      # the one that was said comes first
    held = next((n for n in tries if words(head(n, top(marks[:n]))) == said), None)
    if held: print("The words you gave hold entries 1 to %d%s." % (held, "" if number in (None, held) else ", and not 1 to %d" % number))
    elif number and number > len(marks): print("The words you gave are for %d entries, but only %d stand here." % (number, len(marks)))
    else: print("The words you gave hold no part of this record%s." % (" before entry %d" % bad[0] if bad else ""))
    return whole and held is not None

def tell(data, number=None, said=None):
    exact, holds, _, rest, _ = record(data)
    right = put_right(data)
    if right != data and not (exact and all(holds) and not rest or message(data)) and (message(right) or record(right)[0] and record(right)[1]):
        print("Line ends or the first bytes were changed, as git and some editors do. With that put right:"); data = right
    return (tell_message if b"ONE ENTRY" in data.partition(b"\n")[0] else tell_record)(data, number, said)


if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    if sys.argv[1:] == ["--json"]:
        json.dump([answer(item) for item in json.load(sys.stdin.buffer)], sys.stdout); sys.exit()
    try: data = open(sys.argv[1], "rb").read()
    except OSError: sys.exit("This file cannot be read.")
    given = re.fullmatch("(?:([1-9][0-9]{0,18}) )?(%s)" % EIGHT, " ".join(" ".join(sys.argv[2:]).lower().split()))
    if sys.argv[2:] and not given: sys.exit("Give the number and the eight words, or only the words. Each has six letters.")
    number, said = given.groups() if given else (None, None)
    sys.exit(0 if tell(data, number and int(number), said) else 1)
