# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""A second reader for a store of Abide, in another language, part of real.js and written only from the READ ME of a store.

   python second.py D:\\Abide              says what every moment holds, as marks of the contents (SHA-256), in JSON
   python second.py D:\\Abide out 3        writes moment number 3 of each folder into the new folder out

It shares no line with Abide and needs Python 3.14 or later, nothing else. It shows that what is kept can be read without Abide.
"""
import hashlib, json, os, sys
try:
    from compression import zstd
except ImportError:
    sys.exit("This reader needs Python 3.14 or later.")

store, pieces = sys.argv[1], {}
mark = lambda b: hashlib.sha256(b).digest()[:20]

for name in os.listdir(os.path.join(store, "pieces")):
    with open(os.path.join(store, "pieces", name), "rb") as f:
        b = f.read()
    if mark(b).hex() != name[:40] or b[:6] != b"ABIDE1":
        print("damaged:", name, file=sys.stderr)
        continue
    number, length = int.from_bytes(b[12:16], "little"), int.from_bytes(b[16:20], "little")
    start = 20 + 24 * number + 20
    body = b[start:start + length]
    if b[6] == 1:
        body = zstd.decompress(body)
    at = 0
    for i in range(number):
        row = b[20 + 24 * i:44 + 24 * i]
        size = int.from_bytes(row[:4], "little")
        piece, at = body[at:at + size], at + size
        if mark(piece) != row[4:]:
            sys.exit("a piece is not what its name says")
        pieces[row[4:]] = piece

def content(depth, names):
    """names: marks of 20 bytes, one after the other"""
    out = []
    for i in range(0, len(names), 20):
        p = pieces[names[i:i + 20]]
        out.append(content(depth - 1, p) if depth else p)
    return b"".join(out)

def walk(at, depth, names, found):
    for line in content(depth, bytes.fromhex(names)).split(b"\n"):
        if not line:
            continue
        e = json.loads(line)
        if e[0] == "d":
            found[at + e[1]] = "folder"
            walk(at + e[1] + "/", e[4], e[5], found)
        elif e[0] in "fm":
            data = content(e[5], bytes.fromhex(e[6]))
            assert len(data) == e[2]
            found[at + e[1]] = data
    return found

everything = {}
for name in os.listdir(os.path.join(store, "moments")):
    with open(os.path.join(store, "moments", name), "rb") as f:
        b = f.read()
    assert mark(b).hex() == name[-45:-5]
    m = json.loads(b)
    found = walk("", m["root"][0], m["root"][1], {})
    if len(sys.argv) > 3 and m["n"] == int(sys.argv[3]):
        for path, data in found.items():
            to = os.path.join(sys.argv[2], mark(m["folder"].encode()).hex()[:8], path)
            os.makedirs(to if data == "folder" else os.path.dirname(to), exist_ok=True)
            if data != "folder":
                with open(to, "xb") as f:
                    f.write(data)
    everything[name[-45:-5]] = {p: d if d == "folder" else hashlib.sha256(d).hexdigest() for p, d in found.items()}
if len(sys.argv) < 3:
    print(json.dumps(everything))
