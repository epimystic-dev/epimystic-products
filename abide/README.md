# Epimystic Abide™

Every moment of a folder, kept whole.

You keep a folder before you change it, or at the end of a day. Its whole state at that moment is kept, and only what is new takes room. Later you go back in time, look at any moment, find a file as it was, see what changed in it, and bring it back. Nothing that you have today is ever written over.

![Ten rings around one centre. The fifth is black and is called moment 5. A line with five marks runs outwards through the rings.](paper/rings.png)

A made-up example, two weeks in a garden. Each ring is a moment, and inwards is back in time. The line is the life of one file: at the full mark it was formed, at the open ones it changed.

[`DESIGN.md`](DESIGN.md) tells how Abide was formed, and what others did before. No one outside this project has examined or used it. Within this project two AIs that had not made it, called the examiners below, tried to break it, one after the other, on 24 and 25 December 2026. The second one looked at what the first had repaired, and found some thirty more faults. What they found is repaired, and has its checks in `tests/`.

## Start

- **Drop a folder on `KEEP.bat`.** Its moment is kept.
- **Double click `ABIDE.bat`** to look at the moments. A page opens in your browser. Each moment is a ring, and inwards is back in time.

Everything happens on this computer. The page has an address with a new key at each start. A website or a program that does not know it can do nothing here. Abide needs Node.js 22.15 or later, which is free at nodejs.org, a browser for the page, and nothing else. It was tried on Windows only, and the two `.bat` files are for Windows.

## What it is for

- Before a big change: keep the folder, and write a word for the moment, for example *before the new chapter*.
- At the end of a day of work.
- A file was overwritten or deleted: find it by its name, look at its life, bring back the state that you want.
- In place of copies named *final*, *final 2* and *final 2 new*.

## How it goes

1. **Keep this moment.** Abide goes through the folder. What it knows already takes no new room. If nothing has changed, it says so and makes no new moment, unless you gave it a word.
2. **Go back in time**, with the slider or by pressing a ring. The rings lie close where little changed and far apart where much did. Where they would run together only some are drawn, and the slider reaches each. The dots on the black ring are the files that changed then, 90 of them at most.
3. **What changed**, **The folder as it was**, **Find a file**. Press a file and you see its life: when it was formed, changed, moved, ended. In a text you see line by line what changed.
4. **Bring it back.** One file, a folder or the whole moment. It comes back to its old place if that is free. If something stands there, it comes beside it, under a name such as `plan (moment 5, 2026-12-15 10.34).md`. If the old place is gone with its disk, you name another one. What came back is read again and compared with what was kept, before Abide says that it is back.
5. **Let it go.** The moment goes, and then only those pieces that no other moment needs. Abide can propose which moments could go: one stays for each day of the last week and one for each week before, the newest, and each that has a word. Nothing goes until you say so.

## Where the store lies

All moments lie in one folder, the *store*. One store for all your folders is best, because what is the same is stored once.

- Abide proposes a place on another disk that is built in, if there is one with enough room. Otherwise it proposes the drive of the folder itself, for example `D:\Abide`, or `C:\Users\you\Abide` on the drive Windows runs from. You can choose another place.
- **A store on the same disk dies with that disk.** It helps when something is overwritten or deleted, and not when the disk breaks. Two drive letters can be two parts of one disk. So Abide asks Windows which disk each drive is on, and tells you.
- The best is a second store on a disk that you unplug: copy the whole folder there from time to time. Each store can then mend the other. If both grew on their own and you put them together, nothing is lost, but two moments may have the same number. Then choose on the page.
- It is never proposed inside the folder of this program. Whoever deletes or replaces the program would delete every moment with it.
- A text in every store describes how it is written, so that the moments can be read without Abide.

## How a moment stays whole

Files are cut into pieces where their own content says so. If something is put in at the beginning, the later pieces stay the same. Each different piece is stored once, under a mark made from its content, and a moment is a list of such marks. New pieces go into new files and are pressed to the disk. Nothing that is there is touched. Last of all the record of the moment gets its name, and only then is the moment there. If the power goes before that, there is no half moment, and the next start takes away what was left over. If the disk refuses anything, the work ends and says so.

A file that looks untouched is not read again. But the new moment hangs on its old pieces, so these are read: up to 250 MB at each keeping, and in a larger store a part that chance decides. If the record of a moment gets lost, it is found again among the lists, where it stands a second time. If it stands nowhere any more, the next moment and the note of the last keeping still know its name. So it is missed, and nothing that it may need is taken away until the store is mended.

*Read everything and check it* reads every byte of the store. If something is damaged, it says exactly which files of which moments are touched. *Mend* then looks for the lost pieces in the folder as it is today and in every other store that Abide knows. It deletes nothing: damaged files, and whatever lies in the place of a file of the store, go into the folder `damaged`. When everything is whole, you can delete that folder. If a moment is found nowhere, it says which one. It is looked for again at each later mending, for example when the disk with the second store is connected.

*Let the store rest* puts the pieces in another order, the old beside the new, and condenses them once more. It often makes the store much smaller, and it takes its time: 20 minutes for 1.2 GB of text.

## What it cannot do

- It keeps a moment only when you ask for it. What happened between two moments is not known. If you go on working while it keeps, a change may be in the moment or not.
- It is a record and not a protection. The store has no password. Whoever can open it can read everything in it.
- A file that another program holds shut cannot be read. It is then named and missing in that moment, and so is one whose name is broken. A file that is being written meanwhile may be a mixture of two states. That is said too, except when a program writes through memory, as some databases do: Windows does not show it. Close databases and mailboxes before you keep them.
- Links are kept as links. Special rights, the hidden sign and hidden extra streams of Windows files are not kept, nor are the times of folders. A second name of the same file comes back as a file of its own, and a file with large empty stretches takes its full room then. A date before 1970 comes back wrong.
- What you let go of is gone for good. Only in the folder `damaged` something of it may be left, and that is said. If a list in the store is damaged or a moment is missing, no room can be freed until it is mended, and the store does not rest. If the note of what was let go is damaged, mend first, then let go. If that note is lost, a moment that you let go may come back from a second store, and a number may be given a second time. If a return is cut off, something stays behind whose name ends in `.unfinished`. You can delete it.
- If the newest moment of a folder is lost together with its lists and its note, nobody can know that it was there. A second store still has it.
- Do not rename or exchange files in the store by hand. Abide sees it and mends it, but until then it may call a file lost that is only in the wrong place.
- Three rare moments: if the power goes within seconds of a letting go while the disk also refuses to write, the moment can still be there. If it goes in the middle of a mending, some files may come back only after mending once more. And if you change a file in the very instant in which its return is finished, and that return then fails, your change to it can be lost.
- What was written just now is read again, but Windows may answer from its memory. What the disk really holds is shown by a check on another day.
- If you rename or move the folder itself, it begins a new row of moments. If two computers use one store, folders with the same path count as one. On a shared drive one waits for the other. Through a cloud they do not see each other: let only one of them work at a time.
- It was tried with 20,000 small files and with a folder of 2.5 GB that holds two files of more than 1 GB. The first keeping took between half a minute and two minutes, a later one a few seconds, and it needed up to 320 MB of memory. Larger folders were not tried.
- Whoever needs a full backup, with a password, other computers or the cloud, should take restic, borg or kopia. [`DESIGN.md`](DESIGN.md) says what they do better.

## What was tried

| What | Result |
|---|---|
| 60 stores made up by chance: folders with names in several writings, files edited, moved, ended and turned into folders, 531 moments kept, 210 let go, 89 rests, in any order | every moment came back exactly, compared with a plain copy; after each letting go the store held what was needed and nothing else |
| The power cut after every single thing done to the disk, 11,710 times, and everything lost that was not pressed to the disk yet, often the last names too | every finished moment was whole; never half a moment; what was said to be kept was there, and nothing was left over after the next start |
| The calls to the disk refused, one after the other, 5,673 times, and each file of a store unreadable for a while, 1,543 times | it was done all the same, or it was said that it was not; no moment was harmed, and none was recorded that is not whole |
| Every byte of two small stores changed, one after the other, 13,816 times. Larger harm, 286 times: files cut short, filled with zeros, taken away | seen each time, and exactly those files were named that could really not be returned; what still stood in the folder or in a second store was mended from there |
| Files of a store missing, exchanged, empty, under a wrong name or held shut, a lock that changes hands, files that move while they are kept. In 34 stores harmed like that the power cut 428 times and 2,277 calls refused | what still lay anywhere in the store was found again, and what was called kept was whole |
| Something put before 300 large files | 1 new piece in 299 of them and 3 new pieces in 1 of them |
| 20,000 small files, and a folder of 2.5 GB with two files of more than 1 GB | every file came back as it was |
| A full disk, a write-protected one, two programs at once, 14 programs killed in the middle, a file held shut, one that never stands still, links | nothing was harmed, and what could not be read was named |
| Two readers in Python, each written only from the text in the store | they read every file of every moment |
| The first examiner's own checking program, on the real disk: 1,227 moments compared with plain copies, some of them kept, let go and rested by the version before and the repaired one in turn; 380 stores harmed by chance; 143 programs killed, one after every step | no difference, and nothing lost that could still be found |
| The second examiner's own checking program, which remembers every byte that was kept: 600 made-up lives of two stores with about 20,000 deeds, half of them with damage by chance before each fourth deed; 6,230 cuts and refused calls, mostly in damaged stores; 4,892 times a person or a second Abide acting at one step of a keeping or a return | nothing was lost that lay anywhere in the store, and nothing that was called kept was missing. What stayed wrong needs the loss of `gone.json` or of a moment with all its traces, and is named above under *What it cannot do* |
| A store and a folder under borrowed drive letters, taken away 16 times in the middle of a keeping | a moment was kept whole or not at all, 11 times it was said that it was not |
| Command line, `KEEP.bat` pressed twice, folders with difficult names, the page, also with large letters and 320 wide | 267 checks, all held |

This runs the first of the tests. It is typed in the main folder, the one that holds `abide/`:

```sh
node abide/tests/test.js
```

`tests/power.js`, `tests/refuse.js`, `tests/damage.js`, `tests/astray.js`, `tests/lost.js`, `tests/real.js`, `tests/page.mjs` and `tests/mixed.mjs` are run in the same way. Each takes about a minute. The last two need Chrome or Edge, and `tests/real.js` runs one of the two Python readers if Python 3.14 or later is there. Another `SEED` in the environment makes other folders. How many cuts, refusals and damages are tried depends on what the computer gets done in the time. For the numbers above, `power.js`, `refuse.js` and `astray.js` had 150 seconds each (`LIMIT=150` in the environment), because other work ran on the computer. What the tests said last stands in `results/tests.txt`. This runs all of them. Without `LIMIT` it took seven to nine minutes here:

```sh
node studio/check.mjs abide
```

The programs of the two examiners, one of the two Python readers, and what was used to try the large folders and the borrowed drive letters are not in this folder. All of it was tried on Windows 11 with Node.js 26.

## Room and time

Three rows of moments, two real and one made up: 20 large web pages before and after an update, about 490 small text files of a website before and after, and a writer's folder over 40 days with a few small changes each day. Its words are the first long lines of enwik8, the text that [Seed](../seed/README.md) is measured with. Measured on 24 December 2026, the writer's folder on 28 December, with git 2.53.0, 7-Zip 26.00 and Node.js 26.13.1, whose Zstandard is 1.5.7 and Brotli 1.2.1.

| | Pages, 2 moments | Small files, 2 moments | Writer, 40 moments | Time for the pages |
|---|---:|---:|---:|---|
| Plain copies | 64.5 MB | 3.24 MB | 37.85 MB | 0.2 s |
| A zip of each moment, strongest | 12.7 MB | 1.32 MB | 15.53 MB | 80 s |
| git, as committed | 17.4 MB | 1.40 MB | 1.48 MB | 2.5 s |
| git, packed with `git gc`, also `--aggressive` | 10.4 MB | 953 KB | 450 KB | and 16 s more |
| **Abide, as kept** | **12.4 MB** | **821 KB** | **1.07 MB** | 2.2 s |
| **Abide, after a rest** | **6.72 MB** | **436 KB** | **402 KB** | and 40 s more |
| One solid 7-Zip archive of all moments, strongest | 5.32 MB | 310 KB | 312 KB | 104 s |

- **Where the others are better.** One 7-Zip archive of everything is smaller than Abide in all three rows, but it has to be made again for each new moment. git packs large files faster than Abide rests. A zip and git give the pages of one moment back in 0.4 s, Abide takes 1.0 s, because it reads everything again and presses it to the disk. The writer's 40 moments took 4.5 s with Abide and 6.7 s with git, but git was started anew for each of them and Abide was not.
- **Order does more than strength.** Laid side by side with its earlier states, the same text needs 36% less in bundles of the same size and with the same setting. The strongest setting without that order saves 16% and takes 35 times as long.
- **Our own condenser [Seed](../seed/) was left out.** It would make a megabyte of old pieces 31% to 46% smaller, but opening that megabyte takes 27 s where Zstandard takes 3 thousandths of a second. Brotli at its strongest saves 9% more than the setting used here and takes 6 times as long.
- Other work ran on the computer while this was measured, and the times changed with it up to fivefold. The best of several runs counts, for all ways alike; Abide and git took turns, and the slowest ways were run once or twice. The numbers of the table are in `results/`: `pages.json`, `translations.json` (the small files) and `diary.json` (the writer). What order and settings do stands in `condensing.json` (pages) and `condensing-small.json` (small files). `tests/measure.mjs` makes them all. Those of the pages and the small files were taken before the last repairs. These left the form of the store and its size as they were, and a keeping takes about 5% longer now. One of the examiners repeated the comparison with 20 other pages, made up by a program, and it came out in the same order. git as committed gets 11% smaller with its strongest setting. Packed git and 7-Zip gained nothing from other settings.

## From the command line

These are typed in the main folder too. The hints that the program itself gives begin with `node abide.js`, and those are typed in the folder `abide`.

```sh
node abide/abide.js keep "C:\my\folder" --word "before the big change"
```

```sh
node abide/abide.js return "C:\my\folder" 3 plan.md
```

`moments`, `see`, `find`, `life`, `changed`, `letgo`, `rest`, `check`, `mend` and `where` are the others. `--help` explains each. `--to E:\back` brings something to another place. A word that is not understood stops everything, and nothing is done. `--leave "node_modules,*.tmp"` leaves something out and is remembered, `--store E:\Abide` names the store, `mend --from E:\Abide` heals a store from another one. The Windows Task Scheduler can run the first line every evening. Write the whole path of `abide.js` into it then, and leave `--word` out: a moment with a word is made even if nothing has changed. The program ends with the number 0 if all that was asked for was done and is whole, and with 1 if not, for example if a file could not be read.

## Files

| | |
|---|---|
| `ABIDE.bat`, `KEEP.bat`, `abide.js` | the ways in: page, dropping, command line |
| `lib/abide.js` | everything Abide does: cutting, keeping, comparing, returning, letting go, resting, checking, mending |
| `lib/places.js` | where a store should lie, and what that means |
| `abide.html` | the page, made from `source/` by `node studio/build.mjs abide` |
| `data/places.json` | which stores are known. It is made when there is one. If nothing can be written there, it lies in `%LOCALAPPDATA%\Epimystic Abide` |
| `tests/` | the checks named above |
| `results/` | what was measured, and what the last tests said |
| `Abide - Epimystic.pdf` | the paper: a few printed pages to hand to someone. `paper.mjs` makes it, and the picture above |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
