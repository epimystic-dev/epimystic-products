# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""part of test.js: goes the way back by hand, with nothing but "way back.txt", as a person would, and in another language than Deed.

   python by_hand.py "C:\\...\\way back.txt"

From the bottom to the top, once. A line is left out if nothing is at its first place, if something is at its second place already, or if the second
place lies in a folder of .deed that is not there. Another folder that is gone is made again first. "rename" only changes letters, large or small. An
act is left out if it says further down that it is taken apart.
That is all this program knows."""
import os, re, subprocess, sys

def exactly(p):                                              # is it there, with just these letters, large and small?
    d = os.path.dirname(p)
    return os.path.isdir(d) and os.path.basename(p) in os.listdir(d)

apart, block, lines, moved = set(), [], [], 0
for line in reversed(open(sys.argv[1], encoding='utf-8').read().split('\n')):
    if m := re.match(r'^([\d.]+) is taken apart\.$', line): apart.add(m[1])
    elif m := re.match(r'^([\d.]+)\. ', line):
        if m[1] not in apart: lines += block
        block = []
    elif line.startswith('   '): block.append(line)
for line in lines:
    if m := re.match(r'^   (move|rename) "(.*)" to "(.*)"$', line):
        a, b = ('\\\\?\\' + p if os.name == 'nt' else p for p in (m[2], m[3]))
        home = os.path.dirname(b)
        if os.path.lexists(a) and (exactly(a) if m[1] == 'rename' else not os.path.lexists(b)) and (os.path.isdir(home) or '\\.deed\\' not in b):
            os.makedirs(home, exist_ok=True); os.rename(a, b); moved += 1
    elif m := re.match(r'^   run (.*) in "(.*)"$', line): subprocess.run(m[1], shell=True, cwd=m[2])
print(moved)
