# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""Brings files back with the help of a companion (name.mend) or of pieces (name, place 1.place).

    python heal.py look   <name.mend>                           says what is whole and what is not
    python heal.py heal   <name.mend> [--to <folder>]           writes every damaged or lost file, healed
    python heal.py gather <piece> <piece> ... [--to <folder>]   brings the file or the folder back

Without --to the folder is "<name> healed" or "<name> gathered", beside what was given. A given file is never
changed. This program was written from the description in every companion and piece alone, by someone who had not
seen Mend, so that a companion does not depend on one program. M, K, B, k, S, Q, L, R are the numbers of that text.
It needs Python and nothing else. It holds everything in memory and does not heal the companion itself: Mend does."""
import json, os, struct, sys, zlib
from contextlib import suppress
from hashlib import sha256
from pathlib import Path
from types import SimpleNamespace

# Every value but 0 is a power of 2. So two values are multiplied by adding their exponents.
POWER, EXPONENT, value = [], [0] * 65536, 1
for n in range(65535):
    POWER.append(value)
    EXPONENT[value] = n
    value = value << 1 ^ (value >> 15) * 0x1100B

def times(a, b):
    return POWER[(EXPONENT[a] + EXPONENT[b]) % 65535] if a and b else 0

def combine(columns, count, size):
    """Gives `count` blocks, each the sum of constant * block over all columns. A column is a block and its
    constants. Loops over single values are slow, so a block is one big number, and a constant is taken as
    four digits from 0 to 15: a block is multiplied by 0 to 15 only once, then each digit is one addition."""
    ones = int.from_bytes(b"\1" * size, "little")
    lows = int.from_bytes((b"\xff" * 16 + bytes(16)) * (size // 32), "little")
    def shift(number, n):  # multiplies all values of a block by 2^n at once, for n up to 4
        top = number >> 8 - n & ones * (2 ** n - 1)  # the n highest bits of each byte have to leave it:
        low = top & lows  # from a low half they go to the high half, 16 bytes further on
        high = top ^ low  # from a high half they become x^16 and more, and x^16 is x^12 + x^3 + x + 1
        return (number ^ top << 8 - n) << n ^ low << 128 ^ high << 4 ^ high >> 125 ^ high >> 127 ^ high >> 128
    sums = [[0] * 4 for _ in range(count)]
    for block, constants in columns:
        number, ready = int.from_bytes(block, "little"), [0]
        for _ in range(4):
            ready += [number ^ r for r in ready]
            number = shift(number, 1)
        for digits, c in zip(sums, constants):
            for n in range(4): digits[n] ^= ready[c >> 4 * n & 15]
    for digits in sums:
        total = 0
        for digit in reversed(digits): total = shift(total, 4) ^ digit
        yield total.to_bytes(size, "little")

def unmix(values, k, size):
    """The value at place x is d0 + d1*x + d2*x^2 + ... Takes k places, gives d0, d1, ... one after the other."""
    xs, product, columns = sorted(values)[:k], [1], []
    for x in xs:  # (X + x) multiplied for all x, the lowest power of X first
        product = [a ^ times(x, b) for a, b in zip([0] + product, product + [0])]
    for x in xs:
        part = [1]  # the same without (X + x), the highest power first: it is 0 at all other places
        for p in product[-2:0:-1]: part.append(p ^ times(x, part[-1]))
        own = sum(EXPONENT[x ^ y] for y in xs if y != x)  # what it is at x itself, to divide by
        columns.append((values[x], [POWER[(EXPONENT[p] - own) % 65535] if p else 0 for p in part[::-1]]))
    return b"".join(combine(columns, k, size))

def find(data, letters):
    """Finds whole leaves by their letters, wherever they lie: (place, SHA-256 of the record, nine numbers, content).
    Leaves of something else may have got in, so only those of the record that most of them name are given."""
    found, at = {}, data.find(letters)
    while at >= 0:
        n = struct.unpack("<9I", data[at + 56:at + 92].ljust(36, b"\0"))
        end = at + (n[7] or 96 + n[5])  # pieces have a 0 there, their leaves have 96 + B bytes
        whole = at + 96 <= end <= len(data) and sha256(data[at + 40:end]).digest() == data[at + 8:at + 40]
        if whole and n[8] == 1 and n[0] < n[1] and n[2] < 65536:  # another version may mean other things
            found.setdefault(data[at + 40:at + 56], []).append((at, data[at + 40:at + 56], n, data[at + 96:end]))
        at = data.find(letters, end if whole else at + 1)
    return max(found.values(), key=len, default=[])

def open_record(record, sha, start, K):
    """Takes the record apart. In the row of all contents the first file begins at `start`."""
    if sha256(record).digest()[:16] != sha: raise ValueError("The record did not come back as it was.")
    at = 4 + int.from_bytes(record[:4], "little")
    text, files = json.loads(record[4:at].decode()), []
    for n, (name, size, time) in enumerate(text["files"]):
        sha = record[at + 16 * K + 32 * n:][:32]
        files.append(SimpleNamespace(name=name, start=start, end=start + int(size), time=int(time), sha=sha))
        start += int(size)
    single = text["kind"] == "file"
    name = files[0].name if single else text.get("name", "folder")
    for listed in [name, *text["folders"], *(f.name for f in files)]:  # none may lead out of the folder
        path = os.path.abspath(os.sep + "x") + os.sep + listed.replace("/", os.sep)
        if os.path.abspath(path) != path or "\0" in listed or os.name == "nt" and ":" in listed:
            raise ValueError(f"The record has a name that cannot be used here: {listed}")
    folders = [] if single else [".", *text["folders"]]  # the dot is the folder itself
    return SimpleNamespace(single=single, name=name, files=files, folders=folders, marks=record[at:])

def study(companion):
    """Reads a companion and what lies beside it. `why` says why it cannot be healed, or it is empty."""
    if not os.path.isfile(companion): raise ValueError(f"There is no such file: {companion}")
    s = SimpleNamespace(thing=os.fspath(companion)[:-5], M=0, K=0, leaves=[], blocks=[], bad=[], gone=[], row=None)
    s.whole, s.why = False, "There is no whole leaf in the companion."
    leaves = find(Path(companion).read_bytes(), b"MENDleaf")
    if not leaves: return s
    _, sha, (_, s.M, s.K, s.B, k, S, Q, L, _), _ = leaves[0]
    if s.M + max(s.K, 1) > 65536: raise ValueError("The companion has numbers that cannot be right.")
    leaf = {n[0]: content for _, _, n, content in leaves}
    s.leaves = sorted({*range(s.M)} - {n[0] for at, _, n, _ in leaves if at == 4096 + n[0] * L})
    s.why = f"Whole leaves in the companion: {len(leaf)}. To read the record it takes {k}."
    if len(leaf) < k: return s
    record = open_record(unmix({i + 1: leaf[i][s.B:s.B + S] for i in leaf}, k, S)[:Q], sha, 0, s.K)
    s.row = memoryview(bytearray(s.K * s.B))  # all contents one after the other, zeros where one is missing
    for f in record.files:
        whole, part = False, s.row[f.start:f.end]
        with suppress(OSError), open(s.thing if record.single else Path(s.thing, f.name), "rb") as file:
            whole = file.readinto(part) == len(part) and not file.read(1) and sha256(part).digest() == f.sha
        if not whole: s.bad.append(f)
    s.gone = [name for name in record.folders if not Path(s.thing, name).is_dir()]
    s.here = {i: leaf[i][:s.B] for i in leaf}  # every number that is there, with its block
    for j in range(s.K):
        block = s.row[j * s.B:(j + 1) * s.B]
        mark = zlib.crc32(block).to_bytes(4, "little") + sha256(block).digest()[:12]
        if mark == record.marks[16 * j:16 * j + 16]: s.here[s.M + j] = block
    s.lost = [n for n in range(s.M + s.K) if n not in s.here]
    s.blocks = [n - s.M for n in s.lost if n >= s.M]
    s.why = f"Lost blocks and leaves: {len(s.lost)}. No more than {s.M} can come back." if len(s.lost) > s.M else ""
    s.whole = not (s.lost or s.leaves or s.bad or s.gone)
    return s

def look(companion):
    """`blocks` and `leaves` are those not whole at their place. Without the record no block is known: [] then."""
    s = study(companion)
    return {"whole": s.whole, "blocks": s.blocks, "leaves": s.leaves, "can": not s.why}

def save(out, files, folders, row):
    """Checks all files, then writes all of them or nothing, and never over something that is there."""
    wrong = [f.name for f in files if sha256(row[f.start:f.end]).digest() != f.sha]
    if wrong: raise ValueError(f"Nothing was written, because this did not come back as it was: {', '.join(wrong)}")
    made = []  # what was not there before, to take it away again if something goes wrong
    try:
        for folder in [Path(out, name) for name in folders] + [Path(out, f.name).parent for f in files]:
            made += [path for path in [*reversed(folder.parents), folder] if not os.path.lexists(path)]
            folder.mkdir(parents=True, exist_ok=True)
        for f in files:
            with open(Path(out, f.name), "xb") as file:
                made.append(Path(out, f.name))
                file.write(row[f.start:f.end])
            with suppress(OSError, OverflowError):  # a strange time is no reason to stop
                os.utime(made[-1], ns=(f.time * 10**6, f.time * 10**6))
    except OSError as error:
        for path in reversed(made): path.rmdir() if path.is_dir() else path.unlink(missing_ok=True)
        raise ValueError(f"Nothing was written. Already there, or cannot be made: {error.filename or error}") from None
    return [str(Path(out, f.name)) for f in files]

def heal(companion, out=None):
    """Writes every file that is not as it was, healed, into the folder `out`. Gives the written paths."""
    s = study(companion)
    if s.why: raise ValueError(s.why)
    # The constant of block n for a wanted block e is a product divided by a product: up and down are their exponents.
    want = [(e, sum(EXPONENT[e ^ m] for m in s.lost if m != e)) for e in s.lost if e >= s.M]
    here = ((n, block, sum(EXPONENT[n ^ m] for m in s.lost)) for n, block in s.here.items())
    columns = ((block, [POWER[(up - EXPONENT[n ^ e] - down) % 65535] for e, down in want]) for n, block, up in here)
    for (e, _), block in zip(want, combine(columns, len(want), s.B)):
        s.row[(e - s.M) * s.B:(e - s.M + 1) * s.B] = block
    return save(out or s.thing + " healed", s.bad, s.gone, s.row)

def gather(pieces, out=None):
    """Brings a file or a folder back from its pieces into the folder `out`. Gives its path."""
    leaves = find(b"".join(Path(piece).read_bytes() for piece in pieces if os.path.isfile(piece)), b"MENDpart")
    if not leaves: raise ValueError("There is no whole leaf in these pieces.")
    _, sha, (_, R, _, _, k, B, Q, _, _), _ = leaves[0]
    rows = {}
    for _, _, n, content in leaves: rows.setdefault(n[0], {})[n[2]] = content
    good = sum(len(row) >= k for row in rows.values())
    if good < R: raise ValueError(f"Each row needs whole leaves from {k} places. Only {good} of {R} rows have them.")
    row = memoryview(b"".join(unmix(rows[r], k, B) for r in range(R)))
    record = open_record(bytes(row[:Q]), sha, Q, 0)
    out = Path(out or Path(pieces[0]).parent / (record.name + " gathered"))
    save(out if record.single else out / record.name, record.files, record.folders, row)
    return str(out / record.name)

if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # a strange name must not stop the report
    what, names, out = sys.argv[1:2], sys.argv[2:], None
    if names[-2:-1] == ["--to"]: names, out = names[:-2], names[-1]
    try:
        if what == ["look"] and len(names) == 1:
            s = study(names[0])
            if s.row is not None:  # else the record could not be read, and nothing is known of the files
                print("Not as it was, not there, or not to be read:", *[f.name for f in s.bad] + s.gone or ["nothing"], sep="\n    ")
                blocks, lost = len(s.blocks), len(s.lost) - len(s.blocks)
                print(f"Lost blocks: {blocks} of {s.K}. Lost leaves: {lost} of {s.M}, moved: {len(s.leaves) - lost}.")
            print("All is whole." if s.whole else f"It cannot be healed. {s.why}" if s.why else "It can be healed.")
        elif what == ["heal"] and len(names) == 1:
            print("Healed:", *heal(names[0], out) or ["nothing, every file is as it was"], sep="\n    ")
        elif what == ["gather"] and names and "--to" not in names:
            print("Brought back:", gather(names, out))
        else: print(__doc__)
    except (ValueError, OSError) as error: sys.exit(str(error))
