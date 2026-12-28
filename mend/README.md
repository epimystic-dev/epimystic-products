# Epimystic Mend™

A file that can heal.

Files that are kept for years rot. A bit flips on an old disk, a stick is lost, and a photograph does not open any more. Mend lays a small companion beside a file or a folder, for example a tenth of its size. As long as no more is damaged than the companion bears, wherever it lies, also in the companion itself, all of it comes back exactly as it was. And there is a second way: the file is laid into pieces for several places, and enough of them bring it back, whichever they are.

![The page of Mend after a look at a folder. A ring of small strokes is open in four damaged places. Beside it stands: It is damaged. It can be healed. Below is what is wrong: a picture is damaged in two places, a letter is not there, and the companion is damaged in 1 of its 64 leaves, the parts it is made of.](paper/shot.png)

A made-up folder after a look. Each thick stroke of the ring stands for about two blocks of its files, each thin one for about two leaves, the parts a companion is made of. Damage opens the ring, and the other strokes close it again.

[DESIGN.md](DESIGN.md) tells how Mend was formed, what was simply chosen, and what others did before.

## Run it

Double click `MEND.bat`, or drop a file, a folder, a companion or some pieces on it. A page opens in your browser. Everything happens on your computer. Mend needs [Node.js](https://nodejs.org/) 22 or later and nothing else.

The `.bat` file is for Windows, and Mend was tried on Windows only. This command starts the page as well and prints its address. It is typed in the main folder, the one that holds `mend/`:

```sh
node mend/mend.js
```

1. **Protect.** Choose how much may be lost: 5, 10, 25, 50% or all of it. Before anything is made, the page says how large the companion will be and what it bears. From then on the two belong together: where one goes, the other has to go as well.
2. **Look**, once in a while. Mend reads every byte from the disk itself, names what is damaged, and says how much more could be borne. What you changed, threw away or only hold open in another program is told apart from damage: a file that rots keeps its date.
3. **Heal.** The healed file is written beside the damaged one, read again, compared, and only then takes its place. The damaged one is kept until you let it go. What you have changed is left as it is until you ask, also when you save it while Mend is healing: right before each try Mend looks whether the place still holds what it saw.

When a disk can no longer be trusted, all of it can be laid on another one, healed. Then nothing is touched in the old place, and Mend names what did not go along because it is new or was put aside there.

Or **lay it into places**: five pieces for five disks, sticks or relatives, of which any three bring all of it back.

## What it is for

- Photographs, letters, recordings and manuscripts that have to last on disks nobody looks at.
- Two old copies that differ. With a companion Mend knows which blocks are right in each of them, and makes a whole one out of two damaged ones.
- An archive that should survive the loss of any two of five places without five full copies.

## From the command line

As typed in the main folder, the one that holds `mend/`. The program's own help and hints are meant for inside `mend/`: what they call `node mend.js` is `node mend/mend.js` here.

Lay a companion beside a folder:

```sh
node mend/mend.js protect "C:\my\photos" --strength 10
```

Look at everything Mend knows:

```sh
node mend/mend.js look
```

Heal, with the help of another copy, which may be damaged as well:

```sh
node mend/mend.js heal "C:\my\photos" --with "D:\old\photos"
```

Lay all of it somewhere else, healed, and touch nothing here:

```sh
node mend/mend.js heal "C:\my\photos" --to "E:\saved"
```

Make five pieces for five places, any three of which bring it back:

```sh
node mend/mend.js spread "C:\my\photos" --places 5 --need 3 --to "D:\keep;E:\keep;F:\keep;G:\keep;H:\keep"
```

Bring it back from three of them:

```sh
node mend/mend.js gather "D:\keep\photos, place 1.place" "F:\keep\photos, place 3.place" "H:\keep\photos, place 5.place" --to "C:\back"
```

`look` with a name looks only at that. It ends with 0 when all is whole, with 1 when something can be healed, was changed or could not be looked at, and with 2 when something cannot be healed, so the system's own scheduler can use it. A piece that lies alone in its place counts as whole when nothing in it is damaged, although alone it brings nothing back.

`--changed` also brings back files that someone changed, but none that an older companion knows just as it is. `protect --anew` says that it is right as it is now, and names the damage that is taken for right with it. The companion from before is kept: name it to `heal`, and what it knows comes back, and it lies beside the file again.

`release` deletes what was put aside for a file or a folder, and without a name only says what there is. What someone has worked in since, and what has no file in its place any more, is not deleted. `again 2` with some pieces makes piece 2 once more, `list` shows what is protected, `forget` takes something from the list.

What is not understood stops everything: with a mistyped option nothing is done. This tells all of it:

```sh
node mend/mend.js help
```

## What it bears, and how fast it is

| May be damaged or lost | Companion of 1 GB | Damaged blocks, wherever they lie | Or one damage of up to | Making | Healing as much as it bears |
|---|---:|---:|---:|---:|---:|
| 5% | 56 MB | 250 of 201 KB | 49 MB | 405 MB/s | 138 MB/s |
| 10% | 112 MB | 1,952 of 51 KB | 99 MB | 517 MB/s | 159 MB/s |
| 25% | 267 MB | 3,968 of 63 KB | 249 MB | 321 MB/s | 84 MB/s |
| 50% | 537 MB | 4,072 of 123 KB | 500 MB | 208 MB/s | 39 MB/s |
| all of it | 1 GB | 4,072 of 246 KB | 1 GB | 74 MB/s | 26 MB/s |

- The sizes are for a file of 1 GB. What is promised is rounded down.
- The speeds were measured with a file of 96 MB on a real disk, with 4 threads, and are the best of several runs. MB/s are millions of bytes of the protected file in a second. The damage was one bit in each of as many blocks as are borne, spread over the whole file. One single stretch is healed up to a third faster. Looking reached 1,201 MB/s, healing a single changed bit 205, laying into five places 69, gathering 142.
- **The computer was busy with other work.** In the same runs one thread that did nothing but take the SHA-256 of the file reached 763 MB/s.
- A file of 2.5 GB was protected in 12 seconds, looked at in 1.7, and after 228 MB of it had been overwritten, healed in 21. The program took 435 MB of memory.
- The arithmetic alone, in memory, at 10%: 2,225 MB/s with four threads and 756 with one. In plain JavaScript it is 22. Done the plain way, each block of the companion out of each block of the file, with the same instructions and one thread, it is 13. That plain way was written here for this comparison. It is no other program.
- **PAR2 was not run,** and no number above is a comparison with it. From memory, and not looked up: it calculates each of its blocks out of all blocks of the file, so its work grows with the number of blocks that are to be borne, and its newest programs make up for much of that with wider registers of the processor than a WebAssembly can use. Which of the two is faster is not known here.

## What it cannot do

- It heals only what was protected before the damage.
- If more is lost than the companion bears, nothing of what is lost comes back. Then only another copy helps.
- It counts in blocks. A single changed bit takes a whole block with it, and a damage across the border of two blocks takes both. So many tiny damages can be more than it bears. For small files the companion is larger than the share you chose: it takes at least 9 KB.
- A companion on the same disk dies with that disk. It is no substitute for a second copy in another place, or for places.
- It heals back to the day the companion was made. When you change a file, make a new companion. Until then the change uses up what the companion bears, for the whole folder.
- It knows damage by this: the content is different and the date is not. A program that writes to a file and puts the date back looks the same, as some do that keep a locked container. So does another copy that you lay there, for it brings its date along. And a file that was damaged while it was copied without its date looks like a changed one. Mend says what it goes by, and the last word is yours. Only what is, to the last byte, another file that the same companion knows is never called damaged: someone has renamed or copied it, though pictures of one second have the same date. And several companions can know different things of one file: its own, that of its folder, and those that were put aside for either. Then what was known first is right. So the good picture that you lay back from a backup is not called damaged, even when its damage was once taken for right, as long as you have not let the companion from before go.
- Between the last look at a place and the change of places lies an instant, here a few thousandths of a second at most. What someone lays there by renaming in just that instant would be replaced. With what Node.js offers it cannot be closed.
- What was put aside is not protected itself. When the folder is laid into places it stays out as well, and Mend says so. When you go on working in it, it is yours again and counts as new. And what a power cut leaves half done stays when you have worked in it. Mend knows what it put aside only where it was laid: when a stick comes back with another letter, or a folder gets another name, it calls it new, and you delete it yourself. And if you exchange the names of a damaged and a healed file by hand, Mend cannot tell the two apart.
- It finds damage only when you look. Nothing runs by itself.
- A piece is not locked. One cannot read the file from it at a glance, but it is no encryption. Lock secrets first.
- It does not help against someone who changes a file and its companion on purpose.
- Healing needs free room for a second copy of what is healed.
- When you move a folder away and leave a link to it, Mend still looks behind the link at the files it knows. It does not see what is new there, and a new companion protects nothing of it.
- Links, special rights, marks such as *hidden*, and extra streams of Windows files are not protected. A healed file does not have them, the one that is kept still does. Thumbs.db, desktop.ini and .DS_Store are left out, because the system changes them by itself, and so is Mend's own list.
- One Mend waits for the other on one computer. Two computers that heal the same folder in a network do not know of each other.
- Tried on Windows 11 with NTFS and Node.js 26 only, not on a memory stick with FAT. No one outside this project has examined or used it, and it is young. Do not let it be the only thing that stands between you and a loss.

## What was tried

What came back was judged by plain copies, byte by byte, never by the marks Mend itself goes by. The three examinations that are named below were made within this project, each by an AI that had not made Mend and was asked to break it. What was found was mended.

| What | Result |
|---|---|
| The fast way against the definition, with a multiplication done bit by bit (wasm, relaxed) | 15,372 sums closed; 260 times as many blocks missing as there are sums, all healed; all 386 choices of up to 4 of 10 blocks healed |
| 1,100 files and folders made up by chance, damaged by chance in the file, the companion or both (flipped bits, stretches overwritten, ends cut or doubled, bytes cut out or put in, files lost) | 732 within the promise, all healed exactly. 271 beyond it and healed exactly all the same, 97 beyond it and refused with nothing changed. None was healed wrongly. Each of the 20,846 damaged blocks and leaves was named, and no other |
| 900 lives of files made up by chance: damaged, lost, edited, given other names, replaced by older versions, protected anew, on disks of every kind | 545 times healed, 66 refused, 274 with nothing to do. No healing was wrong, no content was gone, and none of the 287 files that a person had changed was called damaged or replaced unasked |
| What a person wrote: saved again, saved every hour on the hour, saved while it was healed, written after a power cut in what lay there, corrected in a damaged file that was kept, protected from a second window, thrown away on purpose, held open | 47 times it was not called damage, was not replaced unasked, and was still there |
| A file of 230 bytes and its companion of 9,216: every single byte changed (of the words at its beginning every sixteenth), every length at which the file can be cut or be too long, stretches from everywhere to everywhere | 5,621 bytes, 1,169 ends, 847 stretches: each named and healed exactly, or beyond the promise and refused |
| Mend taken at its word: as many more damaged blocks as it says it could still bear, by chance and in the worst places, or one stretch of the length it says | 220 times healed exactly, with one more in the worst place refused 110 times. 220 stretches healed exactly |
| The power cut after every single step of protecting, renewing, healing, healing onto another disk, laying into pieces, gathering and making a piece again, on disks with and without second names for a file. What had not been pressed to the disk was lost | 1,144 cuts. Every file was as before or as it should become, what was damaged was still there, and beginning again finished it |
| Places that the disk cannot read, a disk that is full at every possible point, files held by another program | 27 times healed around unreadable places; 72 times too little room, nothing changed; 12 times the held file left alone and healed later |
| Names of up to 255 signs, names that were devices once, files that can only be read, a stick that is pulled out, healing onto another disk | 28 times healed exactly, or said in plain words before anything was made |
| Stopped by hand at every moment at which it can be stopped | 78 times everything was as before |
| Files changed on purpose, moved, new, two damaged copies, a disk that shows damage twice, dates that shift by a time zone, foreign leaves, names that lead out of the folder, empty files and folders | each told apart and answered as it should be |
| 170 files and folders laid into 2 to 9 pieces | 1,088 choices of enough pieces: each brought all of it back. 502 choices of one too few: refused. With all pieces damaged at once 292 came back exactly and 388 were refused. 152 pieces were made again, byte for byte the same |
| The numbers it says: how much is borne at sizes up to 30 GB and seven strengths, what is lost and what can come back, one and many, what lies on one disk, what is in the list | 518 promises, none larger than what is borne. Each sentence was right |
| `heal.py`, a second program in another language. It was written from the description below alone, by an author who never saw the first | 34 damaged files and folders healed exactly, 10 refused, 12 gathered from pieces, 4 refused with too few |
| `tests/judge.mjs`, a third program, written from the description below before Mend was opened. Both are given the same damaged files and pieces | 300 companions are what the description says. 2,892 damaged blocks named alike, 260 healed by both, 20 by Mend alone, which also searches for what has moved, 20 refused by both. 72 gathered by both, 28 by neither |
| A file of 11 MB with and without threads, all at once and in up to 40 strips one after the other | the same companion and pieces, byte for byte, 4 times; all healed |
| The command line, the start file and the server on a real disk: what is mistyped, names like `Tom&Jerry` and `aux.h`, files that can only be read, two windows at once, questions from elsewhere, empty and cut off ones | 129 checks, all held |
| The page in a real browser, with real double clicks, 1320, 390 and 320 wide, by day and by night, and with letters up to twice as large | 51 checks, all held |
| `tests/person.js`, a judge who knows of every content who made it, a person, rot or Mend, and says after each deed what may stand where and what may be said. It was written before its author had opened the other tests. Rows of deeds by chance; then someone who saves, renames, throws away, holds or lays down a file, the power that goes, a call that is refused, a drive that vanishes, each at some call in the middle of a deed | 6,774 deeds one after the other; 1,320 acts of a person, 600 cuts, 600 refused calls and 360 lost drives in the middle of one; 470 rows with pieces. Nothing was lost, nothing was replaced unasked, and nothing untrue was said |
| `tests/buttons.js`: someone who does not read, and only presses the buttons of the page, mostly the largest one, and often twice. The real page, its server and the program behind it run on a disk in memory. In between persons save, rename, go on working in what a power cut has left or what was put aside, lay good copies back from a backup and leave links; files rot; the power goes, calls are refused, and a second window is open. Then the disk is compared, and every sentence is read back | 16,480 presses in 1,800 lives, 7,490 of them disturbed. Nothing that a person had made was lost, rot never took the place of what was right, and each of 19,399 sentences was true |
| `tests/faults.js`: what a second and a third examination had still found broken, each once, most of it on a real disk with other programs that really hold a file | 43 faults of the second and 20 of the third, one of these seen by someone who only tried it. None of them happens any more. In the version before, each of them does. And 3 that a simpler repair would have brought along |
| 100 faults put into copies of Mend on purpose, one at a time: 32 at the first examination, 34 at the second, 34 at the third | each was noticed by the tests of its day. At the third examination six were not at first, and the tests were mended |
| Once, by hand, on a real disk: 29 healings ended by force in the middle, one after the other, five of them by the companion from before, with a person writing in between in what was left; healing, bringing back and laying into places at 42 kinds of places, such as within itself, twice at the same, at a file, or at a link that leads nowhere; 30 states, each with what `look` says and the number it ends with, against a plain comparison | all right in the end, what was written by hand was there, and nothing unfinished was left. Laid under a free name, or refused in words. Each number was right |
| Once, by hand: a file of 4.6 GB on a real disk, damaged around 2 GB, around 4 GB, at its last byte and in its companion; 5,000 small files, 250 of them lost or damaged; the program ended by force 20 times in the middle of its work | all as it was before, or healed exactly |
| Once, by hand: the page with the keyboard alone, a hostile page in the same browser, the windows for choosing a file | all of it can be done, nothing was given out, and difficult names arrive as they are |
| Once, by hand: `person.js` with fifteen times and `buttons.js` with twenty times as many cases, all of them other ones | 102,025 deeds one after the other; 19,800 acts of a person, 9,000 cuts, 9,000 refused calls and 5,400 lost drives in the middle of one; 7,050 rows with pieces. 334,725 presses in 36,000 lives, and 397,719 sentences read back. Nothing was wrong |
| Once, by hand, on a real disk: 14 healings ended by force; five programs at once on one folder; a drive letter that vanished while files changed places, and came back as another one; folders in which one may not write, or not take away; someone who saved, renamed and threw away without a pause in a folder of 2,000 files, while it was looked at and healed | nothing was lost, nothing of theirs was called damaged, and what was left half done was named |

```sh
node mend/tests/test.js
```

```sh
node mend/tests/person.js
```

```sh
node mend/tests/buttons.js
```

```sh
node mend/tests/faults.js
```

```sh
node mend/tests/judge.mjs
```

```sh
node mend/tests/shell.mjs
```

```sh
node mend/tests/page.mjs
```

```sh
node mend/tests/measure.mjs files
```

The first three take a minute or two on a busy computer. The first also needs Python, the seventh needs Chrome or Edge. Another `SEED` in the environment makes other cases. The last one is no test. It measures the speed and keeps the best of all runs in `results/speed.json`, where our numbers stand. Move that file away first if you want only the numbers of your own computer.

The first seven, and the rules that all products share, run one after the other with:

```sh
node studio/check.mjs mend
```

## How a companion and a piece are built

These words stand at the beginning of every companion and every piece, so that none of them depends on Mend. `heal.py` was written from them alone, within this project, by an author who had not seen Mend. What had been unclear to that author is said more clearly since. `tests/judge.mjs` was written from them as they stand here, by whoever examined Mend first, before opening it. Nothing had to be asked.

```text
HOW A COMPANION IS BUILT

Numbers have 4 bytes, the lowest first. SHA-256 and CRC-32 (that of zip) are the common ones.
The file or folder lies beside its companion, under the same name without .mend.

LEAVES. After 4096 bytes of words lie M leaves of L bytes, leaf i at 4096 + i*L. If bytes
were lost or put in, look for the letters MENDleaf. Only a right SHA-256 makes a leaf:
  0 to 7     the letters MENDleaf
  8 to 39    the SHA-256 of the leaf from byte 40 to its end
  40 to 55   the first 16 bytes of the SHA-256 of the record, without filling zeros
  56 to 91   nine numbers: i, which leaf this is, from 0; M, how many leaves; K, how many
             blocks the file has; B, bytes of a block; k, how many leaves give the record
             back; S, bytes of a share; Q, bytes of the record; L; and 1, the version
  92 to 95   zeros
  from 96    a block of B bytes, a share of S bytes, then zeros

VALUES. Blocks and shares are rows of values of 16 bits; B and S are multiples of 32. Every
32 bytes hold 16 values: byte j is the low half and byte 16+j the high half of value j. Two
values are added by exclusive or. They are multiplied like polynomials in z with their bits
as coefficients, reduced by z^16 + z^12 + z^3 + z + 1 (1100B in base 16). The powers of 2
are all values but 0, so one can divide by each of these. x^0 is 1 for every x, also for 0.

THE RECORD has Q bytes. Filled up with zeros it is cut into k parts of S bytes, d0 to d(k-1).
Leaf i holds the share d0 + d1*x + d2*x^2 + ... with x = i+1. Any k whole leaves give d0 to
d(k-1) back: what stands at x goes into dt with the factor of X^t in the product of
(X + y) over the k-1 other places y, divided by the product of (x + y) over them.
The record is
  4 bytes    J, the length of the text
  J bytes    a text in JSON and UTF-8. "kind" is file or folder, "name" its name, "files" a
             list of [path, size, time in milliseconds since 1970] in order, "folders" a
             list of paths. Paths begin within the folder and use /. The rest is for people
  16*K       for each block, the last with its zeros, the CRC-32 and then the first 12 bytes
             of the SHA-256
  32 each    for each file the SHA-256 of its content

BLOCKS. The contents of all files, one after the other as listed, are cut into K blocks of B
bytes, the last one filled up with zeros. If all files are empty, K is 0.

HEALING needs k whole leaves, and no more than M missing blocks. The block in leaf i has the
number i, and block j of the file (from 0) the number M+j, a common sum. A lost leaf is a
missing block as well. At every place of the rows, for every t from 0 to M-1, the sum of
value(n) * n^t over all M+K numbers n is 0. So, with the missing numbers m, the block of a
missing number e is the sum, over all numbers n that are there, of
  value(n) * product of (n + m) over all m but e / product of (e + m) over all m but e
```

VALUES are the same in a piece:

```text
HOW A PIECE IS BUILT

Numbers have 4 bytes, the lowest first. SHA-256 is the common one.

LEAVES. After 4096 bytes of words lie R leaves of 96+B bytes, leaf r at 4096 + r*(96+B). If
bytes were lost or put in, look for the letters MENDpart. Only a right SHA-256 makes a leaf:
  0 to 7     the letters MENDpart
  8 to 39    the SHA-256 of the leaf from byte 40 to its end
  40 to 55   the first 16 bytes of the SHA-256 of the record
  56 to 91   nine numbers: r, which leaf this is, from 0; R, how many leaves; x, which place
             this is, from 1; n, how many places were made; k, how many are needed; B, bytes
             of a block; Q, bytes of the record; 0; and 1, the version
  92 to 95   zeros
  from 96    a block of B bytes

THE WHOLE is one row of bytes: the Q bytes of the record, the contents of all files one after
the other, then zeros. It is cut into R rows of k blocks of B bytes. With d0 to d(k-1) for
the blocks of row r, leaf r of place x holds d0 + d1*x + d2*x^2 + ... Any k places give d0 to
d(k-1) back: what stands at x goes into dt with the factor of X^t in the product of
(X + y) over the k-1 other places y, divided by the product of (x + y) over them.
Each row may take other places.

THE RECORD is
  4 bytes    J, the length of the text
  J bytes    a text in JSON and UTF-8. "kind" is file or folder, "name" its name, "files" a
             list of [path, size, time in milliseconds since 1970] in order, "folders" a
             list of paths. Paths begin within the folder and use /. The rest is for people
  32 each    for each file the SHA-256 of its content
```

## Files

| | |
|---|---|
| `MEND.bat`, `mend.js` | the way in: page and command line |
| `heal.py` | the second program. It looks, heals and gathers, in Python |
| `lib/field.js` | the arithmetic, and the WebAssembly written byte by byte |
| `lib/companion.js`, `lib/mend.js` | the companion; protecting, looking, healing |
| `lib/places.js` | pieces for places |
| `lib/crew.js`, `lib/files.js`, `lib/leaves.js`, `lib/work.js`, `lib/diary.js` | threads, disks, leaves, and what is remembered |
| `lib/words.js`, `lib/say.js`, `lib/hand.js` | the words in each companion, the sentences of the page, the thread behind it |
| `mend.html` | the page, made from `source/` by `node studio/build.mjs mend` |
| `data/list.json` | what is protected, when it was looked at, what was put aside, and which disk has shown damage. A copy lies beside it. It is made when there is something to remember |
| `Mend - Epimystic.pdf`, `paper.mjs` | the paper of the product, and what makes it and the picture above |
| `tests/`, `results/` | the checks named above, and the measurements. `disk.js` and `world.js` are two disks in memory, by two authors. `window.js` is the page without a browser, and `sentences.js` reads back what it says |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
